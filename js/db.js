const Database = require('better-sqlite3')
const bcrypt = require('bcryptjs')
const path = require('path')

let db

function init(app) {
  const dbPath = path.join(app.getPath('userData'), 'siemas.db')
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  ensureSchema()
  migrateProductsSchema()
  migrateSalesSchema()
  seedAdmin()
  seedCategories()
}

function ensureSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      full_name TEXT,
      role TEXT CHECK(role IN ('admin','kasir','manager')) NOT NULL DEFAULT 'kasir',
      status TEXT CHECK(status IN ('active','inactive')) NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TRIGGER IF NOT EXISTS users_updated_at
    AFTER UPDATE ON users
    FOR EACH ROW
    BEGIN
      UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TRIGGER IF NOT EXISTS categories_updated_at
    AFTER UPDATE ON categories
    FOR EACH ROW
    BEGIN
      UPDATE categories SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category_id INTEGER,
      weight REAL,
      unit TEXT,
      karat TEXT,
      model TEXT,
      stock_quantity INTEGER,
      buy_price REAL,
      sell_price REAL,
      image_url TEXT,
      status TEXT CHECK(status IN ('active','inactive','sold')) NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER,
      FOREIGN KEY (category_id) REFERENCES categories(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);
    CREATE TRIGGER IF NOT EXISTS products_updated_at
    AFTER UPDATE ON products
    FOR EACH ROW
    BEGIN
      UPDATE products SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;

    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_date TEXT,
      receipt_number TEXT UNIQUE NOT NULL,
      supplier_name TEXT,
      product_code TEXT,
      product_name TEXT,
      weight REAL,
      karat TEXT,
      quantity INTEGER,
      total_weight REAL,
      total_cost REAL,
      balance REAL,
      almost_sell REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_purchases_receipt_number ON purchases(receipt_number);
    CREATE TRIGGER IF NOT EXISTS purchases_updated_at
    AFTER UPDATE ON purchases
    FOR EACH ROW
    BEGIN
      UPDATE purchases SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_date TEXT,
      invoice_number TEXT UNIQUE NOT NULL,
      customer_name TEXT,
      product_id INTEGER,
      weight_original REAL,
      weight_sold REAL,
      unit TEXT,
      unit_price REAL,
      quantity INTEGER,
      discount REAL,
      tax REAL,
      subtotal REAL,
      total_payment REAL,
      payment_status TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_sales_invoice_number ON sales(invoice_number);
    CREATE TRIGGER IF NOT EXISTS sales_updated_at
    AFTER UPDATE ON sales
    FOR EACH ROW
    BEGIN
      UPDATE sales SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;

    CREATE TABLE IF NOT EXISTS gold_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      gramasi TEXT NOT NULL,
      price TEXT NOT NULL,
      updated_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_gold_prices_source_gramasi ON gold_prices(source, gramasi);
  `)
}

function migrateProductsSchema() {
  const cols = db.prepare('PRAGMA table_info(products)').all().map((c) => c.name)
  const needs = cols.includes('class') || cols.includes('acc_inventory') || cols.includes('acc_sales') || cols.includes('acc_cogs')
  if (!needs) return
  db.exec(`
    BEGIN;
    CREATE TABLE IF NOT EXISTS products_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category_id INTEGER,
      weight REAL,
      unit TEXT,
      karat TEXT,
      model TEXT,
      stock_quantity INTEGER,
      buy_price REAL,
      sell_price REAL,
      image_url TEXT,
      status TEXT CHECK(status IN ('active','inactive','sold')) NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER,
      FOREIGN KEY (category_id) REFERENCES categories(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
    INSERT INTO products_new (
      id, code, name, category_id, weight, unit, karat, model, stock_quantity,
      buy_price, sell_price, image_url, status, created_at, updated_at, created_by
    )
    SELECT
      id, code, name, category_id, weight, unit, karat, model, stock_quantity,
      buy_price, sell_price, image_url, status, created_at, updated_at, created_by
    FROM products;
    DROP TABLE products;
    ALTER TABLE products_new RENAME TO products;
    CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);
    CREATE TRIGGER IF NOT EXISTS products_updated_at
    AFTER UPDATE ON products
    FOR EACH ROW
    BEGIN
      UPDATE products SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;
    COMMIT;
  `)
}

function migrateSalesSchema() {
  const info = db.prepare('PRAGMA table_info(sales)').all()
  if (info.length === 0) return
  const cols = info.map((c) => c.name)
  const needs = !cols.includes('product_id') || cols.includes('category_model')
  if (!needs) return
  db.exec(`
    BEGIN;
    CREATE TABLE IF NOT EXISTS sales_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_date TEXT,
      invoice_number TEXT UNIQUE NOT NULL,
      customer_name TEXT,
      product_id INTEGER,
      weight_original REAL,
      weight_sold REAL,
      unit TEXT,
      unit_price REAL,
      quantity INTEGER,
      discount REAL,
      tax REAL,
      subtotal REAL,
      total_payment REAL,
      payment_status TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );
    INSERT INTO sales_new (
      id, sale_date, invoice_number, customer_name, product_id, weight_original, weight_sold, unit,
      unit_price, quantity, discount, tax, subtotal, total_payment, payment_status, created_at, updated_at, created_by
    )
    SELECT
      id, sale_date, invoice_number, customer_name, NULL, weight_original, weight_sold, unit,
      unit_price, quantity, discount, tax, subtotal, total_payment, payment_status, created_at, updated_at, created_by
    FROM sales;
    DROP TABLE sales;
    ALTER TABLE sales_new RENAME TO sales;
    CREATE INDEX IF NOT EXISTS idx_sales_invoice_number ON sales(invoice_number);
    CREATE TRIGGER IF NOT EXISTS sales_updated_at
    AFTER UPDATE ON sales
    FOR EACH ROW
    BEGIN
      UPDATE sales SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;
    COMMIT;
  `)
}

function seedAdmin() {
  const c = db.prepare('SELECT COUNT(*) AS c FROM users').get().c
  if (c === 0) {
    const hash = bcrypt.hashSync('admin123', 10)
    db.prepare('INSERT INTO users (username,password,full_name,role,status) VALUES (?,?,?,?,?)')
      .run('admin', hash, 'Administrator', 'admin', 'active')
  }
}

function seedCategories() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c
  if (count > 0) return
  const stmt = db.prepare('INSERT INTO categories (code, name, description) VALUES (?, ?, ?)')
  const seed = [
    { code: 'GL_PANTAI', name: 'GL PANTAI', description: 'Gelang Pantai' },
    { code: 'GELANG_BK', name: 'GELANG BK', description: 'Gelang BK' },
    { code: 'CINCIN', name: 'CINCIN', description: 'Cincin' }
  ]
  const insertMany = db.transaction((items) => {
    for (const item of items) stmt.run(item.code, item.name, item.description)
  })
  insertMany(seed)
}

function listCategories() {
  return db.prepare('SELECT id, code, name, description FROM categories ORDER BY name ASC').all()
}

function listProducts({ query }) {
  const q = `%${(query || '').trim()}%`
  return db.prepare(`
    SELECT p.id, p.code, p.name, p.category_id, p.weight, p.unit, p.karat, p.model,
           p.stock_quantity, p.buy_price, p.sell_price, p.image_url, p.status, p.created_at, p.updated_at,
           c.name AS category_name
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.code LIKE ? OR p.name LIKE ?
    ORDER BY p.id DESC
  `).all(q, q)
}

function createProduct(payload) {
  const stmt = db.prepare(`
    INSERT INTO products (
      code, name, category_id, weight, unit, karat, model, stock_quantity,
      buy_price, sell_price, image_url, status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const info = stmt.run(
    payload.code,
    payload.name,
    payload.category_id,
    payload.weight,
    payload.unit,
    payload.karat,
    payload.model,
    payload.stock_quantity,
    payload.buy_price,
    payload.sell_price,
    payload.image_url,
    payload.status,
    payload.created_by || null
  )
  return { id: info.lastInsertRowid }
}

function updateProduct(id, payload) {
  const stmt = db.prepare(`
    UPDATE products SET
      code = ?,
      name = ?,
      category_id = ?,
      weight = ?,
      unit = ?,
      karat = ?,
      model = ?,
      stock_quantity = ?,
      buy_price = ?,
      sell_price = ?,
      image_url = ?,
      status = ?
    WHERE id = ?
  `)
  stmt.run(
    payload.code,
    payload.name,
    payload.category_id,
    payload.weight,
    payload.unit,
    payload.karat,
    payload.model,
    payload.stock_quantity,
    payload.buy_price,
    payload.sell_price,
    payload.image_url,
    payload.status,
    id
  )
  return { ok: true }
}

function deleteProduct(id) {
  const row = db.prepare('SELECT image_url FROM products WHERE id = ?').get(id)
  db.prepare('DELETE FROM products WHERE id = ?').run(id)
  return { ok: true, image_url: row ? row.image_url : null }
}

function listPurchases({ query }) {
  const q = `%${(query || '').trim()}%`
  return db.prepare(`
    SELECT id, purchase_date, receipt_number, supplier_name, product_code, product_name,
           weight, karat, quantity, total_weight, total_cost, balance, almost_sell, created_at, updated_at
    FROM purchases
    WHERE receipt_number LIKE ? OR supplier_name LIKE ? OR product_code LIKE ? OR product_name LIKE ?
    ORDER BY id DESC
  `).all(q, q, q, q)
}

function createPurchase(payload) {
  const stmt = db.prepare(`
    INSERT INTO purchases (
      purchase_date, receipt_number, supplier_name, product_code, product_name, weight, karat,
      quantity, total_weight, total_cost, balance, almost_sell, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const info = stmt.run(
    payload.purchase_date,
    payload.receipt_number,
    payload.supplier_name,
    payload.product_code,
    payload.product_name,
    payload.weight,
    payload.karat,
    payload.quantity,
    payload.total_weight,
    payload.total_cost,
    payload.balance,
    payload.almost_sell,
    payload.created_by || null
  )
  return { id: info.lastInsertRowid }
}

function updatePurchase(id, payload) {
  const stmt = db.prepare(`
    UPDATE purchases SET
      purchase_date = ?,
      receipt_number = ?,
      supplier_name = ?,
      product_code = ?,
      product_name = ?,
      weight = ?,
      karat = ?,
      quantity = ?,
      total_weight = ?,
      total_cost = ?,
      balance = ?,
      almost_sell = ?
    WHERE id = ?
  `)
  stmt.run(
    payload.purchase_date,
    payload.receipt_number,
    payload.supplier_name,
    payload.product_code,
    payload.product_name,
    payload.weight,
    payload.karat,
    payload.quantity,
    payload.total_weight,
    payload.total_cost,
    payload.balance,
    payload.almost_sell,
    id
  )
  return { ok: true }
}

function deletePurchase(id) {
  db.prepare('DELETE FROM purchases WHERE id = ?').run(id)
  return { ok: true }
}

function listSales({ query }) {
  const q = `%${(query || '').trim()}%`
  return db.prepare(`
    SELECT s.id, s.sale_date, s.invoice_number, s.customer_name, s.product_id, s.weight_original, s.weight_sold,
           s.unit, s.unit_price, s.quantity, s.discount, s.tax, s.subtotal, s.total_payment, s.payment_status,
           s.created_at, s.updated_at, p.code AS product_code, p.name AS product_name, p.buy_price AS cogs_price
    FROM sales s
    LEFT JOIN products p ON p.id = s.product_id
    WHERE s.invoice_number LIKE ? OR s.customer_name LIKE ? OR p.code LIKE ? OR p.name LIKE ?
    ORDER BY s.id DESC
  `).all(q, q, q, q)
}

function listGoldPrices({ source }) {
  const src = source || 'emasantam'
  const rows = db.prepare('SELECT gramasi, price, updated_at FROM gold_prices WHERE source = ? ORDER BY id ASC').all(src)
  const updatedAt = rows.find((r) => r.updated_at)?.updated_at || null
  return {
    rows: rows.map((r) => ({
      size: r.gramasi,
      buy: r.price,
      sell: r.price
    })),
    updatedAt
  }
}

function replaceGoldPrices({ source, updatedAt, rows }) {
  const deleteStmt = db.prepare('DELETE FROM gold_prices WHERE source = ?')
  const insertStmt = db.prepare('INSERT INTO gold_prices (source, gramasi, price, updated_at) VALUES (?, ?, ?, ?)')
  const tx = db.transaction(() => {
    deleteStmt.run(source)
    for (const row of rows || []) {
      insertStmt.run(source, row.size || '', row.buy || '', updatedAt || null)
    }
  })
  tx()
  return { ok: true }
}

function createSale(payload) {
  const insertStmt = db.prepare(`
    INSERT INTO sales (
      sale_date, invoice_number, customer_name, product_id, weight_original, weight_sold,
      unit, unit_price, quantity, discount, tax, subtotal, total_payment, payment_status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const updateStockStmt = db.prepare(`
    UPDATE products
    SET stock_quantity = COALESCE(stock_quantity, 0) - ?
    WHERE id = ?
  `)
  const qty = Number(payload.quantity) || 0
  const tx = db.transaction(() => {
    const info = insertStmt.run(
      payload.sale_date,
      payload.invoice_number,
      payload.customer_name,
      payload.product_id,
      payload.weight_original,
      payload.weight_sold,
      payload.unit,
      payload.unit_price,
      payload.quantity,
      payload.discount,
      payload.tax,
      payload.subtotal,
      payload.total_payment,
      payload.payment_status,
      payload.created_by || null
    )
    if (payload.product_id && qty > 0) {
      updateStockStmt.run(qty, payload.product_id)
    }
    return { id: info.lastInsertRowid }
  })
  return tx()
}

function updateSale(id, payload) {
  const selectStmt = db.prepare('SELECT product_id, quantity FROM sales WHERE id = ?')
  const updateSaleStmt = db.prepare(`
    UPDATE sales SET
      sale_date = ?,
      invoice_number = ?,
      customer_name = ?,
      product_id = ?,
      weight_original = ?,
      weight_sold = ?,
      unit = ?,
      unit_price = ?,
      quantity = ?,
      discount = ?,
      tax = ?,
      subtotal = ?,
      total_payment = ?,
      payment_status = ?
    WHERE id = ?
  `)
  const addStockStmt = db.prepare(`
    UPDATE products
    SET stock_quantity = COALESCE(stock_quantity, 0) + ?
    WHERE id = ?
  `)
  const reduceStockStmt = db.prepare(`
    UPDATE products
    SET stock_quantity = COALESCE(stock_quantity, 0) - ?
    WHERE id = ?
  `)
  const nextQty = Number(payload.quantity) || 0
  const tx = db.transaction(() => {
    const prev = selectStmt.get(id)
    const prevQty = Number(prev?.quantity) || 0
    const prevProductId = prev?.product_id || null
    updateSaleStmt.run(
      payload.sale_date,
      payload.invoice_number,
      payload.customer_name,
      payload.product_id,
      payload.weight_original,
      payload.weight_sold,
      payload.unit,
      payload.unit_price,
      payload.quantity,
      payload.discount,
      payload.tax,
      payload.subtotal,
      payload.total_payment,
      payload.payment_status,
      id
    )
    if (prevProductId && prevQty > 0) {
      addStockStmt.run(prevQty, prevProductId)
    }
    if (payload.product_id && nextQty > 0) {
      reduceStockStmt.run(nextQty, payload.product_id)
    }
    return { ok: true }
  })
  return tx()
}

function deleteSale(id) {
  const selectStmt = db.prepare('SELECT product_id, quantity FROM sales WHERE id = ?')
  const deleteStmt = db.prepare('DELETE FROM sales WHERE id = ?')
  const addStockStmt = db.prepare(`
    UPDATE products
    SET stock_quantity = COALESCE(stock_quantity, 0) + ?
    WHERE id = ?
  `)
  const tx = db.transaction(() => {
    const prev = selectStmt.get(id)
    const prevQty = Number(prev?.quantity) || 0
    if (prev?.product_id && prevQty > 0) {
      addStockStmt.run(prevQty, prev.product_id)
    }
    deleteStmt.run(id)
    return { ok: true }
  })
  return tx()
}

function login({ username, password }) {
  const user = db.prepare('SELECT id, username, password, full_name, role, status FROM users WHERE username = ?').get(username)
  if (!user) return { ok: false, error: 'User tidak ditemukan' }
  if (user.status !== 'active') return { ok: false, error: 'User tidak aktif' }
  const match = bcrypt.compareSync(password, user.password)
  if (!match) return { ok: false, error: 'Password salah' }
  return { ok: true, user: { id: user.id, username: user.username, full_name: user.full_name, role: user.role } }
}

module.exports = {
  init,
  login,
  listCategories,
  listProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  listPurchases,
  createPurchase,
  updatePurchase,
  deletePurchase,
  listSales,
  createSale,
  updateSale,
  deleteSale,
  replaceGoldPrices,
  listGoldPrices
}