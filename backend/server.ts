import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { db } from './db';
import { sendAdminOrderNotification, sendCustomerOrderConfirmation, sendAdminStatusUpdateNotification } from './email';

const app = express();

// FIX: Use process.cwd() instead of fileURLToPath for Render/Railway
const __dirname = process.cwd();

// Render/Railway assigns the port dynamically via process.env.PORT
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

// --- Security Middleware ---
interface AdminSession {
  username: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours
const adminSessions = new Map<string, AdminSession>();

// Clear expired sessions
setInterval(() => {
  const now = Date.now();
  for (const [token, session] of adminSessions.entries()) {
    if (session.expiresAt < now) adminSessions.delete(token);
  }
}, 15 * 60 * 1000).unref();

function issueSessionToken(username: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function getSession(token: string | undefined): AdminSession | undefined {
  if (!token) return undefined;
  const session = adminSessions.get(token);
  if (!session) return undefined;
  if (session.expiresAt < Date.now()) {
    adminSessions.delete(token);
    return undefined;
  }
  return session;
}

const requireAdmin = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')? authHeader.split(' ')[1] : undefined;
  const session = getSession(token);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized administrative access.' });
    return;
  }
  next();
};

// --- API ENDPOINTS ---

// 1. Admin Authentication
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username ||!password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }
  try {
    const isValid = await db.validateAdmin(username, password);
    if (isValid) {
      const token = issueSessionToken(username);
      res.json({ token, username });
    } else {
      res.status(401).json({ error: 'Invalid admin username or password.' });
    }
  } catch (err: any) {
    res.status(500).json({ error: 'Internal server error during login.', details: err.message });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')? authHeader.split(' ')[1] : undefined;
  const session = getSession(token);
  if (session) {
    res.json({ username: session.username, authorized: true });
  } else {
    res.status(401).json({ authorized: false });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')? authHeader.split(' ')[1] : undefined;
  if (token) adminSessions.delete(token);
  res.json({ loggedOut: true });
});

// 2. Products Catalog API
app.get('/api/products', async (req, res) => {
  try {
    const products = await db.getProducts();
    res.json(products);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve products.', details: err.message });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const product = await db.getProductById(id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json(product);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve product.', details: err.message });
  }
});

app.post('/api/products', requireAdmin, async (req, res) => {
  const { name, description, price, image_url, is_best_selling, is_discounted, discount_price, category, stock } = req.body;
  if (!name ||!description || price === undefined ||!image_url ||!category || stock === undefined) {
    res.status(400).json({ error: 'All product details are required.' });
    return;
  }
  try {
    const newProduct = await db.addProduct({
      name, description, price: Number(price), image_url,
      is_best_selling:!!is_best_selling, is_discounted:!!is_discounted,
      discount_price: discount_price? Number(discount_price) : undefined,
      category, stock: Number(stock)
    });
    res.status(201).json(newProduct);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to create product.', details: err.message });
  }
});

app.put('/api/products/:id', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, description, price, image_url, is_best_selling, is_discounted, discount_price, category, stock } = req.body;
  try {
    const updated = await db.updateProduct(id, {
      name, description,
      price: price!== undefined? Number(price) : undefined,
      image_url,
      is_best_selling: is_best_selling!== undefined?!!is_best_selling : undefined,
      is_discounted: is_discounted!== undefined?!!is_discounted : undefined,
      discount_price: discount_price!== undefined? (discount_price? Number(discount_price) : null as any) : undefined,
      category,
      stock: stock!== undefined? Number(stock) : undefined
    });
    if (!updated) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to update product.', details: err.message });
  }
});

app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const success = await db.deleteProduct(id);
    if (!success) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ message: 'Product successfully deleted.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to delete product.', details: err.message });
  }
});

// 3. Order Requests API
app.post('/api/orders', async (req, res) => {
  const { customer_name, customer_email, customer_address, payment_method, total_amount, items } = req.body;
  if (!customer_name ||!customer_email ||!customer_address ||!payment_method || total_amount === undefined ||!items ||!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Missing required order fields.' });
    return;
  }
  try {
    const newOrder = await db.createOrder(
      { customer_name, customer_email, customer_address, payment_method, total_amount: Number(total_amount) },
      items.map(item => ({
        product_id: Number(item.product_id),
        product_name: item.product_name,
        quantity: Number(item.quantity),
        price: Number(item.price)
      }))
    );
    await sendAdminOrderNotification(newOrder, newOrder.items || []);
    await sendCustomerOrderConfirmation(newOrder, newOrder.items || []);
    res.status(201).json(newOrder);
  } catch (err: any) {
    console.error('Order request error:', err);
    res.status(500).json({ error: 'Failed to place order request.', details: err.message });
  }
});

app.get('/api/orders', requireAdmin, async (req, res) => {
  try {
    const orders = await db.getOrders();
    res.json(orders);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch orders.', details: err.message });
  }
});

app.put('/api/orders/:id/status', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  const { status } = req.body;
  if (!status) {
    res.status(400).json({ error: 'Status is required.' });
    return;
  }
  try {
    const updated = await db.updateOrderStatus(id, status);
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    await sendAdminStatusUpdateNotification(updated, `Status updated to ${status}`);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to update order status.', details: err.message });
  }
});

// 4. Activity Logs
app.get('/api/activities', requireAdmin, async (req, res) => {
  try {
    const logs = await db.getActivities();
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch activity logs.', details: err.message });
  }
});

// 5. Email preview
app.get('/api/email-preview', requireAdmin, async (req, res) => {
  try {
    const activities = await db.getActivities();
    const emails = activities
     .filter(act => act.type === 'email_sent')
     .map(act => {
        try {
          const parsed = JSON.parse(act.description);
          return { id: act.id, created_at: act.created_at,...parsed };
        } catch {
          return null;
        }
      })
     .filter(e => e!== null);
    res.json(emails);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch email logs.', details: err.message });
  }
});

// --- VITE DEV AND STATICS SETUP ---
async function startServer() {
  if (process.env.NODE_ENV!== 'production') {
    const vite = await createViteServer({
      configFile: path.resolve(__dirname, '..', 'vite.config.ts'), // FIX: go up 1 level for vite.config
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
    console.log('Server is running in development mode with Vite middleware.');
  } else {
    // FIX: We are in /backend so go up 2 levels to reach /dist
    const distPath = path.join(__dirname, '..', '..', 'dist');
    console.log('Serving static files from:', distPath);

    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log('Server is running in production mode serving static frontend build.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start full-stack server:', err);
});
