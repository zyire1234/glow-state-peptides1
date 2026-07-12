import fs from 'fs';
import path from 'path';
import mysql, { Pool } from 'mysql2/promise';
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

export interface DbSchema {
  products: Product[];
  orders: Order[];
  order_items: OrderItem[];
  activities: Activity[];
  admin_users: { id: number; username: string; password_hash: string }[];
}

const DATA_DIR = path.join(process.cwd(), 'backend', 'data');
const JSON_DB_PATH = path.join(DATA_DIR, 'db.json');

// Initial seed data for products
const SEED_PRODUCTS: Omit<Product, 'id' | 'created_at'>[] = [
  {
    name: 'BPC-157 (Body Protection Compound)',
    description: 'High-purity BPC-157 peptide (5mg vial). Renowned for its exceptional regenerative properties, gut health support, ligament and tendon healing, and joint recovery acceleration.',
    price: 110.00,
    image_url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=600',
    is_best_selling: true,
    is_discounted: false,
    category: 'Healing & Recovery',
    stock: 25,
  },
  {
    name: 'TB-500 (Thymosin Beta-4)',
    description: 'Premium Thymosin Beta-4 peptide (5mg vial). Promotes cellular healing, muscle recovery, tissue repair, and supports flexibility and joint inflammation reduction.',
    price: 120.00,
    image_url: 'https://images.unsplash.com/photo-1576086213369-97a306d36557?auto=format&fit=crop&q=80&w=600',
    is_best_selling: true,
    is_discounted: true,
    discount_price: 105.00,
    category: 'Healing & Recovery',
    stock: 18,
  },
  {
    name: 'CJC-1295 + Ipamorelin Blend',
    description: 'Perfect synergy combination vial (5mg/5mg). Highly sought after for its anti-aging properties, natural growth hormone support, metabolic improvement, and enhanced sleep quality.',
    price: 145.00,
    image_url: 'https://images.unsplash.com/photo-1532187863486-abf9d39d66e8?auto=format&fit=crop&q=80&w=600',
    is_best_selling: true,
    is_discounted: false,
    category: 'Anti-Aging & Wellness',
    stock: 30,
  },
  {
    name: 'Melanotan II (Sunsation Peptide)',
    description: 'Ultra-pure Melanotan II (10mg vial). Promotes skin pigmentation tanning, increases melanin production, and provides protective UV defense for fair skin types.',
    price: 95.00,
    image_url: 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&q=80&w=600',
    is_best_selling: false,
    is_discounted: true,
    discount_price: 85.00,
    category: 'Aesthetics',
    stock: 15,
  },
  {
    name: 'Semaglutide Peptide',
    description: 'Advanced metabolic regulator and GLP-1 receptor agonist peptide (5mg vial). Highly requested for blood sugar regulation, healthy metabolic balance, and sustained appetite control.',
    price: 180.00,
    image_url: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&q=80&w=600',
    is_best_selling: true,
    is_discounted: false,
    category: 'Metabolic Support',
    stock: 12,
  },
  {
    name: 'AOD-9604 (Anti-Obesity Drug)',
    description: 'Advanced lipolytic fragment peptide (5mg vial). Stimulates fat metabolism and fat breakdown (lipolysis) without affecting insulin levels or blood sugar.',
    price: 125.00,
    image_url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=600',
    is_best_selling: false,
    is_discounted: false,
    category: 'Metabolic Support',
    stock: 20,
  }
];

class DatabaseService {
  private pool: Pool | null = null;
  private isMySQL = false;
  private localDb: DbSchema = { products: [], orders: [], order_items: [], activities: [], admin_users: [] };

  constructor() {
    this.init();
  }

  private async init() {
    // 1. Check for MySQL Environment variables
    const mysqlHost = process.env.MYSQLHOST || process.env.DB_HOST;
    const mysqlUser = process.env.MYSQLUSER || process.env.DB_USER;
    const mysqlPassword = process.env.MYSQLPASSWORD || process.env.DB_PASSWORD;
    const mysqlDatabase = process.env.MYSQLDATABASE || process.env.DB_NAME;
    const mysqlPort = process.env.MYSQLPORT || process.env.DB_PORT;
    const mysqlUrl = process.env.MYSQL_URL; // Railway style connection URL

    if (mysqlUrl || (mysqlHost && mysqlUser && mysqlDatabase)) {
      try {
        console.log('Attempting to connect to MySQL database...');
        if (mysqlUrl) {
          this.pool = mysql.createPool(mysqlUrl);
        } else {
          this.pool = mysql.createPool({
            host: mysqlHost,
            user: mysqlUser,
            password: mysqlPassword,
            database: mysqlDatabase,
            port: mysqlPort ? parseInt(mysqlPort) : 3306,
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0,
          });
        }
        
        // Test connection
        const conn = await this.pool.getConnection();
        console.log('MySQL Database Connected successfully.');
        conn.release();
        this.isMySQL = true;

        // Setup MySQL tables
        await this.setupMySQLTables();
        return;
      } catch (err) {
        console.error('MySQL connection failed. Falling back to local JSON database.', err);
        this.pool = null;
        this.isMySQL = false;
      }
    } else {
      console.log('No MySQL credentials found. Using local JSON database.');
    }

    // Initialize local JSON DB
    this.initLocalDb();
  }

  private initLocalDb() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (fs.existsSync(JSON_DB_PATH)) {
      try {
        const fileContent = fs.readFileSync(JSON_DB_PATH, 'utf-8');
        this.localDb = JSON.parse(fileContent);
        // Ensure arrays exist
        this.localDb.products = this.localDb.products || [];
        this.localDb.orders = this.localDb.orders || [];
        this.localDb.order_items = this.localDb.order_items || [];
        this.localDb.activities = this.localDb.activities || [];
        this.localDb.admin_users = this.localDb.admin_users || [];
      } catch (err) {
        console.error('Error reading JSON db, resetting to default.', err);
        this.writeLocalDbDefaults();
      }
    } else {
      this.writeLocalDbDefaults();
    }
  }

  private writeLocalDbDefaults() {
    const defaultAdminHash = bcrypt.hashSync('glowstate2026', 10);
    const initialProducts: Product[] = SEED_PRODUCTS.map((p, idx) => ({
      ...p,
      id: idx + 1,
      created_at: new Date().toISOString()
    }));

    this.localDb = {
      products: initialProducts,
      orders: [],
      order_items: [],
      activities: [
        {
          id: 1,
          type: 'system_init',
          description: 'Glow State Peptides database initialized with premium seed products.',
          created_at: new Date().toISOString()
        }
      ],
      admin_users: [
        {
          id: 1,
          username: 'admin',
          password_hash: defaultAdminHash
        }
      ]
    };
    this.saveLocalDb();
  }

  private saveLocalDb() {
    try {
      fs.writeFileSync(JSON_DB_PATH, JSON.stringify(this.localDb, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to write JSON db', err);
    }
  }

  private async setupMySQLTables() {
    if (!this.pool) return;
    const conn = await this.pool.getConnection();
    try {
      // 1. Create Products table
      await conn.query(`
        CREATE TABLE IF NOT EXISTS products (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          image_url TEXT NOT NULL,
          is_best_selling TINYINT(1) DEFAULT 0,
          is_discounted TINYINT(1) DEFAULT 0,
          discount_price DECIMAL(10, 2) DEFAULT NULL,
          category VARCHAR(100) NOT NULL,
          stock INT DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // 2. Create Orders table
      await conn.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id INT AUTO_INCREMENT PRIMARY KEY,
          customer_name VARCHAR(255) NOT NULL,
          customer_email VARCHAR(255) NOT NULL,
          customer_address TEXT NOT NULL,
          payment_method VARCHAR(50) NOT NULL,
          status VARCHAR(50) NOT NULL DEFAULT 'pending',
          total_amount DECIMAL(10, 2) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // 3. Create Order Items table
      await conn.query(`
        CREATE TABLE IF NOT EXISTS order_items (
          id INT AUTO_INCREMENT PRIMARY KEY,
          order_id INT NOT NULL,
          product_id INT NOT NULL,
          product_name VARCHAR(255) NOT NULL,
          quantity INT NOT NULL,
          price DECIMAL(10, 2) NOT NULL,
          FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        )
      `);

      // 4. Create Activities table
      await conn.query(`
        CREATE TABLE IF NOT EXISTS activities (
          id INT AUTO_INCREMENT PRIMARY KEY,
          type VARCHAR(100) NOT NULL,
          description TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // 5. Create Admin Users table
      await conn.query(`
        CREATE TABLE IF NOT EXISTS admin_users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          username VARCHAR(100) NOT NULL UNIQUE,
          password_hash VARCHAR(255) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Seed admin if none exists
      const [admins] = await conn.query('SELECT * FROM admin_users LIMIT 1') as any[];
      if (admins.length === 0) {
        const adminHash = bcrypt.hashSync('glowstate2026', 10);
        await conn.query('INSERT INTO admin_users (username, password_hash) VALUES (?, ?)', ['admin', adminHash]);
        console.log('MySQL Admin account created (username: admin, password: glowstate2026)');
      }

      // Seed products if none exist
      const [products] = await conn.query('SELECT * FROM products LIMIT 1') as any[];
      if (products.length === 0) {
        for (const prod of SEED_PRODUCTS) {
          await conn.query(`
            INSERT INTO products (name, description, price, image_url, is_best_selling, is_discounted, discount_price, category, stock)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [
            prod.name,
            prod.description,
            prod.price,
            prod.image_url,
            prod.is_best_selling ? 1 : 0,
            prod.is_discounted ? 1 : 0,
            prod.discount_price || null,
            prod.category,
            prod.stock
          ]);
        }
        console.log('MySQL Database pre-seeded with peptides.');
        
        await conn.query('INSERT INTO activities (type, description) VALUES (?, ?)', [
          'system_init',
          'MySQL Database successfully initialized with Glow State Peptide seed products.'
        ]);
      }

    } finally {
      conn.release();
    }
  }

  // --- DATABASE OPERATIONS ---

  // Products API
  public async getProducts(): Promise<Product[]> {
    if (this.isMySQL && this.pool) {
      const [rows] = await this.pool.query('SELECT * FROM products ORDER BY id DESC') as any[];
      return rows.map((r: any) => ({
        ...r,
        is_best_selling: !!r.is_best_selling,
        is_discounted: !!r.is_discounted,
        price: Number(r.price),
        discount_price: r.discount_price ? Number(r.discount_price) : undefined,
      }));
    } else {
      return [...this.localDb.products].reverse();
    }
  }

  public async getProductById(id: number): Promise<Product | null> {
    if (this.isMySQL && this.pool) {
      const [rows] = await this.pool.query('SELECT * FROM products WHERE id = ?', [id]) as any[];
      if (rows.length === 0) return null;
      const r = rows[0];
      return {
        ...r,
        is_best_selling: !!r.is_best_selling,
        is_discounted: !!r.is_discounted,
        price: Number(r.price),
        discount_price: r.discount_price ? Number(r.discount_price) : undefined,
      };
    } else {
      const prod = this.localDb.products.find(p => p.id === id);
      return prod ? { ...prod } : null;
    }
  }

  public async addProduct(product: Omit<Product, 'id' | 'created_at'>): Promise<Product> {
    const now = new Date().toISOString();
    if (this.isMySQL && this.pool) {
      const [res] = await this.pool.query(`
        INSERT INTO products (name, description, price, image_url, is_best_selling, is_discounted, discount_price, category, stock)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        product.name,
        product.description,
        product.price,
        product.image_url,
        product.is_best_selling ? 1 : 0,
        product.is_discounted ? 1 : 0,
        product.discount_price || null,
        product.category,
        product.stock
      ]) as any;

      const newId = res.insertId;
      await this.logActivity('product_added', `Admin added new product: ${product.name}`);
      return { ...product, id: newId, created_at: now };
    } else {
      const newId = this.localDb.products.length > 0 ? Math.max(...this.localDb.products.map(p => p.id)) + 1 : 1;
      const newProduct: Product = { ...product, id: newId, created_at: now };
      this.localDb.products.push(newProduct);
      this.saveLocalDb();
      await this.logActivity('product_added', `Admin added new product: ${product.name}`);
      return newProduct;
    }
  }

  public async updateProduct(id: number, product: Partial<Omit<Product, 'id' | 'created_at'>>): Promise<Product | null> {
    if (this.isMySQL && this.pool) {
      const existing = await this.getProductById(id);
      if (!existing) return null;

      const updated = { ...existing, ...product };
      await this.pool.query(`
        UPDATE products 
        SET name = ?, description = ?, price = ?, image_url = ?, is_best_selling = ?, is_discounted = ?, discount_price = ?, category = ?, stock = ?
        WHERE id = ?
      `, [
        updated.name,
        updated.description,
        updated.price,
        updated.image_url,
        updated.is_best_selling ? 1 : 0,
        updated.is_discounted ? 1 : 0,
        updated.discount_price || null,
        updated.category,
        updated.stock,
        id
      ]);

      await this.logActivity('product_updated', `Admin updated product details: ${updated.name}`);
      return updated;
    } else {
      const idx = this.localDb.products.findIndex(p => p.id === id);
      if (idx === -1) return null;

      const updated: Product = { ...this.localDb.products[idx], ...product };
      this.localDb.products[idx] = updated;
      this.saveLocalDb();
      await this.logActivity('product_updated', `Admin updated product details: ${updated.name}`);
      return updated;
    }
  }

  public async deleteProduct(id: number): Promise<boolean> {
    const prodName = (await this.getProductById(id))?.name || `Product ID ${id}`;
    if (this.isMySQL && this.pool) {
      const [res] = await this.pool.query('DELETE FROM products WHERE id = ?', [id]) as any;
      const success = res.affectedRows > 0;
      if (success) {
        await this.logActivity('product_deleted', `Admin deleted product: ${prodName}`);
      }
      return success;
    } else {
      const idx = this.localDb.products.findIndex(p => p.id === id);
      if (idx === -1) return false;

      this.localDb.products.splice(idx, 1);
      this.saveLocalDb();
      await this.logActivity('product_deleted', `Admin deleted product: ${prodName}`);
      return true;
    }
  }

  // Orders API
  public async createOrder(
    order: Omit<Order, 'id' | 'created_at' | 'status' | 'items'>, 
    items: Omit<OrderItem, 'id' | 'order_id'>[]
  ): Promise<Order> {
    const now = new Date().toISOString();
    if (this.isMySQL && this.pool) {
      const conn = await this.pool.getConnection();
      try {
        await conn.beginTransaction();

        // 1. Create Order
        const [orderRes] = await conn.query(`
          INSERT INTO orders (customer_name, customer_email, customer_address, payment_method, status, total_amount)
          VALUES (?, ?, ?, ?, 'pending', ?)
        `, [
          order.customer_name,
          order.customer_email,
          order.customer_address,
          order.payment_method,
          order.total_amount
        ]) as any;

        const orderId = orderRes.insertId;

        // 2. Add Order Items & decrement stock
        const addedItems: OrderItem[] = [];
        for (const item of items) {
          const [itemRes] = await conn.query(`
            INSERT INTO order_items (order_id, product_id, product_name, quantity, price)
            VALUES (?, ?, ?, ?, ?)
          `, [orderId, item.product_id, item.product_name, item.quantity, item.price]) as any;

          // Decrement stock
          await conn.query('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [item.quantity, item.product_id]);

          addedItems.push({
            id: itemRes.insertId,
            order_id: orderId,
            product_id: item.product_id,
            product_name: item.product_name,
            quantity: item.quantity,
            price: Number(item.price)
          });
        }

        await conn.commit();
        await this.logActivity('order_request', `New order request placed by ${order.customer_name} via ${order.payment_method.replace('_', ' ')} (Total: $${order.total_amount.toFixed(2)} AUD).`);

        return {
          id: orderId,
          customer_name: order.customer_name,
          customer_email: order.customer_email,
          customer_address: order.customer_address,
          payment_method: order.payment_method,
          status: 'pending',
          total_amount: order.total_amount,
          created_at: now,
          items: addedItems
        };
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    } else {
      const orderId = this.localDb.orders.length > 0 ? Math.max(...this.localDb.orders.map(o => o.id)) + 1 : 1;
      
      const newOrder: Order = {
        id: orderId,
        customer_name: order.customer_name,
        customer_email: order.customer_email,
        customer_address: order.customer_address,
        payment_method: order.payment_method,
        status: 'pending',
        total_amount: order.total_amount,
        created_at: now,
      };

      const addedItems: OrderItem[] = [];
      let itemId = this.localDb.order_items.length > 0 ? Math.max(...this.localDb.order_items.map(i => i.id)) + 1 : 1;

      for (const item of items) {
        const newItem: OrderItem = {
          id: itemId++,
          order_id: orderId,
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: item.quantity,
          price: item.price
        };
        this.localDb.order_items.push(newItem);
        addedItems.push(newItem);

        // Reduce stock in local memory
        const prod = this.localDb.products.find(p => p.id === item.product_id);
        if (prod) {
          prod.stock = Math.max(0, prod.stock - item.quantity);
        }
      }

      newOrder.items = addedItems;
      this.localDb.orders.push(newOrder);
      this.saveLocalDb();

      await this.logActivity('order_request', `New order request placed by ${order.customer_name} via ${order.payment_method.replace('_', ' ')} (Total: $${order.total_amount.toFixed(2)} AUD).`);
      return newOrder;
    }
  }

  public async getOrders(): Promise<Order[]> {
    if (this.isMySQL && this.pool) {
      const [orders] = await this.pool.query('SELECT * FROM orders ORDER BY id DESC') as any[];
      const fullOrders: Order[] = [];

      for (const order of orders) {
        const [items] = await this.pool.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]) as any[];
        fullOrders.push({
          ...order,
          total_amount: Number(order.total_amount),
          items: items.map((i: any) => ({
            ...i,
            price: Number(i.price)
          }))
        });
      }
      return fullOrders;
    } else {
      return [...this.localDb.orders].reverse().map(order => {
        const items = this.localDb.order_items.filter(i => i.order_id === order.id);
        return { ...order, items };
      });
    }
  }

  public async getOrderById(id: number): Promise<Order | null> {
    if (this.isMySQL && this.pool) {
      const [orders] = await this.pool.query('SELECT * FROM orders WHERE id = ?', [id]) as any[];
      if (orders.length === 0) return null;
      const order = orders[0];
      const [items] = await this.pool.query('SELECT * FROM order_items WHERE order_id = ?', [id]) as any[];
      return {
        ...order,
        total_amount: Number(order.total_amount),
        items: items.map((i: any) => ({
          ...i,
          price: Number(i.price)
        }))
      };
    } else {
      const order = this.localDb.orders.find(o => o.id === id);
      if (!order) return null;
      const items = this.localDb.order_items.filter(i => i.order_id === id);
      return { ...order, items };
    }
  }

  public async updateOrderStatus(id: number, status: Order['status']): Promise<Order | null> {
    if (this.isMySQL && this.pool) {
      const [res] = await this.pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]) as any;
      if (res.affectedRows === 0) return null;

      const updatedOrder = await this.getOrderById(id);
      if (updatedOrder) {
        await this.logActivity('order_updated', `Order ID #${id} status updated to: ${status.replace('_', ' ')}`);
      }
      return updatedOrder;
    } else {
      const idx = this.localDb.orders.findIndex(o => o.id === id);
      if (idx === -1) return null;

      this.localDb.orders[idx].status = status;
      this.saveLocalDb();

      const items = this.localDb.order_items.filter(i => i.order_id === id);
      const updatedOrder = { ...this.localDb.orders[idx], items };
      await this.logActivity('order_updated', `Order ID #${id} status updated to: ${status.replace('_', ' ')}`);
      return updatedOrder;
    }
  }

  // Activities API
  public async getActivities(): Promise<Activity[]> {
    if (this.isMySQL && this.pool) {
      const [rows] = await this.pool.query('SELECT * FROM activities ORDER BY id DESC LIMIT 100') as any[];
      return rows;
    } else {
      return [...this.localDb.activities].reverse().slice(0, 100);
    }
  }

  public async logActivity(type: string, description: string): Promise<Activity> {
    const now = new Date().toISOString();
    if (this.isMySQL && this.pool) {
      const [res] = await this.pool.query('INSERT INTO activities (type, description) VALUES (?, ?)', [type, description]) as any;
      return {
        id: res.insertId,
        type,
        description,
        created_at: now
      };
    } else {
      const newId = this.localDb.activities.length > 0 ? Math.max(...this.localDb.activities.map(a => a.id)) + 1 : 1;
      const newActivity: Activity = {
        id: newId,
        type,
        description,
        created_at: now
      };
      this.localDb.activities.push(newActivity);
      this.saveLocalDb();
      return newActivity;
    }
  }

  // Admin Auth API
  public async validateAdmin(username: string, password_plain: string): Promise<boolean> {
    if (this.isMySQL && this.pool) {
      const [rows] = await this.pool.query('SELECT * FROM admin_users WHERE username = ?', [username]) as any[];
      if (rows.length === 0) return false;
      const success = bcrypt.compareSync(password_plain, rows[0].password_hash);
      if (success) {
        await this.logActivity('admin_login', `Admin user '${username}' successfully authenticated.`);
      }
      return success;
    } else {
      const user = this.localDb.admin_users.find(u => u.username === username);
      if (!user) return false;
      const success = bcrypt.compareSync(password_plain, user.password_hash);
      if (success) {
        await this.logActivity('admin_login', `Admin user '${username}' successfully authenticated.`);
      }
      return success;
    }
  }
}

export const db = new DatabaseService();
