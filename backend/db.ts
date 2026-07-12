import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

// Define DB Interfaces
export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  image_url: string;
  is_best_selling: boolean;
  is_discounted: boolean;
  discount_price?: number;
  category: string;
  stock: number;
  created_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: number;
  customer_name: string;
  customer_email: string;
  customer_address: string;
  payment_method: 'bank_transfer' | 'paypal_invoice';
  status: 'pending' | 'invoice_sent' | 'paid' | 'shipped' | 'cancelled';
  total_amount: number;
  created_at: string;
  items?: OrderItem[];
}

export interface Activity {
  id: number;
  type: string;
  description: string;
  created_at: string;
}

// Connect to Postgres using DATABASE_URL from Railway
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export { db };

// --- PRODUCTS API ---
export async function getProducts(): Promise<Product[]> {
  const res = await db.query('SELECT * FROM products ORDER BY id DESC');
  return res.rows.map(r => ({
   ...r,
    price: Number(r.price),
    discount_price: r.discount_price? Number(r.discount_price) : undefined
  }));
}

export async function getProductById(id: number): Promise<Product | null> {
  const res = await db.query('SELECT * FROM products WHERE id = $1', [id]);
  if (res.rows.length === 0) return null;
  const r = res.rows[0];
  return {
   ...r,
    price: Number(r.price),
    discount_price: r.discount_price? Number(r.discount_price) : undefined
  };
}

export async function addProduct(product: Omit<Product, 'id' | 'created_at'>): Promise<Product> {
  const { name, description, price, image_url, is_best_selling, is_discounted, discount_price, category, stock } = product;
  const res = await db.query(
    `INSERT INTO products (name, description, price, image_url, is_best_selling, is_discounted, discount_price, category, stock)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [name, description, price, image_url, is_best_selling, is_discounted, discount_price || null, category, stock]
  );
  await logActivity('product_added', `Admin added new product: ${product.name}`);
  return res.rows[0];
}

export async function updateProduct(id: number, product: Partial<Omit<Product, 'id' | 'created_at'>>): Promise<Product | null> {
  const fields = [];
  const values = [];
  let i = 1;
  for (const key in product) {
    if (product[key as keyof typeof product]!== undefined) {
      fields.push(`${key} = $${i}`);
      values.push(product[key as keyof typeof product]);
      i++;
    }
  }
  if (fields.length === 0) return null;
  values.push(id);
  const res = await db.query(`UPDATE products SET ${fields.join(',')} WHERE id = $${i} RETURNING *`, values);
  if (res.rows.length === 0) return null;
  await logActivity('product_updated', `Admin updated product: ${res.rows[0].name}`);
  return res.rows[0];
}

export async function deleteProduct(id: number): Promise<boolean> {
  const prod = await getProductById(id);
  const res = await db.query('DELETE FROM products WHERE id = $1', [id]);
  if (res.rowCount && res.rowCount > 0) {
    await logActivity('product_deleted', `Admin deleted product: ${prod?.name || id}`);
    return true;
  }
  return false;
}

// --- ORDERS API ---
export async function createOrder(
  order: Omit<Order, 'id' | 'created_at' | 'status' | 'items'>,
  items: Omit<OrderItem, 'id' | 'order_id'>[]
): Promise<Order> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query(
      `INSERT INTO orders (customer_name, customer_email, customer_address, payment_method, total_amount, status)
       VALUES ($1,$2,$3,$4,$5,'pending') RETURNING *`,
      [order.customer_name, order.customer_email, order.customer_address, order.payment_method, order.total_amount]
    );
    const newOrder = res.rows[0];

    const addedItems: OrderItem[] = [];
    for (const item of items) {
      const itemRes = await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, price) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [newOrder.id, item.product_id, item.product_name, item.quantity, item.price]
      );
      addedItems.push(itemRes.rows[0]);
      await client.query('UPDATE products SET stock = GREATEST(0, stock - $1) WHERE id = $2', [item.quantity, item.product_id]);
    }

    await client.query('COMMIT');
    await logActivity('order_request', `New order by ${order.customer_name} - $${order.total_amount}`);
    return {...newOrder, items: addedItems };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export async function getOrders(): Promise<Order[]> {
  const res = await db.query('SELECT * FROM orders ORDER BY id DESC');
  const orders: Order[] = [];
  for (const order of res.rows) {
    const itemsRes = await db.query('SELECT * FROM order_items WHERE order_id = $1', [order.id]);
    orders.push({...order, total_amount: Number(order.total_amount), items: itemsRes.rows });
  }
  return orders;
}

export async function getOrderById(id: number): Promise<Order | null> {
  const res = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
  if (res.rows.length === 0) return null;
  const itemsRes = await db.query('SELECT * FROM order_items WHERE order_id = $1', [id]);
  return {...res.rows[0], total_amount: Number(res.rows[0].total_amount), items: itemsRes.rows };
}

export async function updateOrderStatus(id: number, status: Order['status']): Promise<Order | null> {
  const res = await db.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
  if (res.rows.length === 0) return null;
  await logActivity('order_updated', `Order #${id} status updated to: ${status}`);
  return res.rows[0];
}

// --- ACTIVITIES API ---
export async function getActivities(): Promise<Activity[]> {
  const res = await db.query('SELECT * FROM activities ORDER BY id DESC LIMIT 100');
  return res.rows;
}

export async function logActivity(type: string, description: string): Promise<Activity> {
  const res = await db.query('INSERT INTO activities (type, description) VALUES ($1, $2) RETURNING *', [type, description]);
  return res.rows[0];
}

// --- ADMIN AUTH API ---
export async function validateAdmin(username: string, password_plain: string): Promise<boolean> {
  const res = await db.query('SELECT * FROM admin_users WHERE username = $1', [username]);
  if (res.rows.length === 0) return false;
  const success = bcrypt.compareSync(password_plain, res.rows[0].password_hash);
  if (success) {
    await logActivity('admin_login', `Admin '${username}' logged in`);
  }
  return success;
}
