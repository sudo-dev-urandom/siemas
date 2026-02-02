# ANALISIS APLIKASI TOKO EMAS - ELECTRON JS

## 📋 RINGKASAN SISTEM
Berdasarkan screenshot yang diberikan, ini adalah aplikasi Point of Sale (POS) untuk toko emas dengan fitur:
- Master data barang emas
- Penjualan
- Pembelian
- Laporan laba penjualan
- Faktur penjualan

---

## 🎯 MAPPING FITUR UTAMA

### 1. **MASTER DATA BARANG**
**Fungsi:**
- Mengelola data katalog barang emas
- Input/Edit/Hapus data barang
- Pencarian dan filter barang
- Kategori: Gelang Pantai, Gelang Biasa, Cincin, dll
- Upload gambar produk
- Tracking harga beli dan jual

**Field yang teridentifikasi:**
- Kode barang (auto-generate: BL0001, F10001, dll)
- Nama barang
- Berat (gram)
- Satuan (GR/Gram, dll)
- Kategori (GL PANTAI, GELANG BK, CINCIN, dll)
- Model
- Kelas (S1, W1, F1)
- Kadar (375, 700, dll)
- Acc. Persediaan (kode akuntansi)
- Acc. Penjualan (kode akuntansi)
- Acc. HPP (kode akuntansi)
- Jam input/update
- Foto produk

---

### 2. **PENJUALAN (TRANSAKSI)**
**Fungsi:**
- Input transaksi penjualan
- Pilih barang dari master data
- Hitung total otomatis
- Input diskon
- Generate faktur
- Integrasi pembayaran tunai/non-tunai

**Field yang teridentifikasi:**
- Tanggal transaksi
- No. Faktur (auto-generate)
- Nama pelanggan
- Kategori/Model barang
- Berat (Br. Asli, Br. Jual)
- Satuan (GR, KG) Dropdown
- Harga satuan
- Jumlah item
- Diskon (Rp)
- PPN (%)
- Sub Total (Rp)
- Total Pembayaran (Rp)
- Status pembayaran

---

### 3. **PEMBELIAN**
**Fungsi:**
- Input pembelian barang dari supplier
- Update stok otomatis
- Tracking supplier
- Pencatatan HPP

**Field yang teridentifikasi:**
- Tanggal pembelian
- No. Bukti
- Supplier
- Kode barang
- Nama barang
- Berat
- Kadar
- Kuantitas
- Berat total
- Total cost
- Bal. Nas (Balance)
- Jual Hampir

---

### 4. **LAPORAN LABA PENJUALAN**
**Fungsi:**
- Laporan profit per transaksi
- Filter berdasarkan tanggal
- Rekap penjualan harian/periodik
- Analisis margin keuntungan

**Field yang teridentifikasi:**
- Tanggal transaksi
- No. Faktur
- Kode barang
- Nama barang
- Berat
- Satuan
- Harga jual
- HPP (Harga Pokok Penjualan)
- Margin keuntungan

---

### 5. **FAKTUR/INVOICE**
**Fungsi:**
- Generate faktur untuk customer
- Print/Export PDF
- Informasi lengkap transaksi
- Branding toko

**Field yang teridentifikasi:**
- Tanggal
- No. Faktur
- Pembayaran (Tunai/Transfer)
- Lembar
- Kategori/Model
- Nama barang
- Berat
- Satuan
- Harga
- Diskon
- Jumlah
- Sub Total
- PPN
- Total Pembayaran

---

### 6. **FITUR TAMBAHAN YANG DIREKOMENDASIKAN**
- Dashboard overview (total penjualan, stok, dll)
- Manajemen user/kasir
- Backup & restore database
- Laporan stok barang
- Laporan keuangan
- History transaksi
- Retur/Pengembalian
- Customer database
- Supplier database
- Setting harga emas global
- Multi-toko (jika ada cabang)

---

## 🗄️ SCHEMA DATABASE

### **Tabel: users**
```sql
users
├── id (PK, INT, AUTO_INCREMENT)
├── username (VARCHAR(50), UNIQUE)
├── password (VARCHAR(255), hashed)
├── full_name (VARCHAR(100))
├── role (ENUM: 'admin', 'kasir', 'manager')
├── status (ENUM: 'active', 'inactive')
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

---

### **Tabel: categories**
```sql
categories
├── id (PK, INT, AUTO_INCREMENT)
├── code (VARCHAR(20), UNIQUE)
├── name (VARCHAR(100))
├── description (TEXT)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

---

### **Tabel: products**
```sql
products
├── id (PK, INT, AUTO_INCREMENT)
├── code (VARCHAR(50), UNIQUE, INDEX)
├── name (VARCHAR(200))
├── category_id (FK -> categories.id)
├── weight (DECIMAL(10,2)) // dalam gram
├── unit (VARCHAR(10)) // GR, PCS
├── karat (VARCHAR(10)) // 375, 700, 916, 999
├── model (VARCHAR(100))
├── class (VARCHAR(10)) // S1, W1, F1
├── stock_quantity (INT)
├── buy_price (DECIMAL(15,2))
├── sell_price (DECIMAL(15,2))
├── image_url (VARCHAR(255))
├── acc_inventory (VARCHAR(20)) // kode akuntansi persediaan
├── acc_sales (VARCHAR(20)) // kode akuntansi penjualan
├── acc_cogs (VARCHAR(20)) // kode akuntansi HPP
├── status (ENUM: 'active', 'inactive', 'sold')
├── created_at (TIMESTAMP)
├── updated_at (TIMESTAMP)
└── created_by (FK -> users.id)
```

---

### **Tabel: suppliers**
```sql
suppliers
├── id (PK, INT, AUTO_INCREMENT)
├── code (VARCHAR(20), UNIQUE)
├── name (VARCHAR(100))
├── contact_person (VARCHAR(100))
├── phone (VARCHAR(20))
├── email (VARCHAR(100))
├── address (TEXT)
├── bank_account (VARCHAR(50))
├── status (ENUM: 'active', 'inactive')
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

---

### **Tabel: customers**
```sql
customers
├── id (PK, INT, AUTO_INCREMENT)
├── code (VARCHAR(20), UNIQUE)
├── name (VARCHAR(100))
├── phone (VARCHAR(20))
├── email (VARCHAR(100))
├── address (TEXT)
├── status (ENUM: 'active', 'inactive')
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

---

### **Tabel: purchases**
```sql
purchases
├── id (PK, INT, AUTO_INCREMENT)
├── invoice_number (VARCHAR(50), UNIQUE, INDEX)
├── purchase_date (DATE, INDEX)
├── supplier_id (FK -> suppliers.id)
├── total_weight (DECIMAL(10,2))
├── total_amount (DECIMAL(15,2))
├── discount (DECIMAL(15,2))
├── tax (DECIMAL(15,2))
├── grand_total (DECIMAL(15,2))
├── payment_status (ENUM: 'pending', 'partial', 'paid')
├── payment_method (VARCHAR(50))
├── notes (TEXT)
├── created_by (FK -> users.id)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

---

### **Tabel: purchase_details**
```sql
purchase_details
├── id (PK, INT, AUTO_INCREMENT)
├── purchase_id (FK -> purchases.id, ON DELETE CASCADE)
├── product_id (FK -> products.id)
├── quantity (INT)
├── weight (DECIMAL(10,2))
├── unit_price (DECIMAL(15,2))
├── total_price (DECIMAL(15,2))
└── created_at (TIMESTAMP)
```

---

### **Tabel: sales**
```sql
sales
├── id (PK, INT, AUTO_INCREMENT)
├── invoice_number (VARCHAR(50), UNIQUE, INDEX)
├── sale_date (DATE, INDEX)
├── customer_id (FK -> customers.id, NULLABLE)
├── customer_name (VARCHAR(100)) // untuk walk-in customer
├── total_weight (DECIMAL(10,2))
├── subtotal (DECIMAL(15,2))
├── discount (DECIMAL(15,2))
├── tax (DECIMAL(15,2))
├── grand_total (DECIMAL(15,2))
├── payment_method (ENUM: 'cash', 'transfer', 'card', 'mixed')
├── payment_status (ENUM: 'pending', 'paid')
├── notes (TEXT)
├── created_by (FK -> users.id)
├── created_at (TIMESTAMP)
└── updated_at (TIMESTAMP)
```

---

### **Tabel: sale_details**
```sql
sale_details
├── id (PK, INT, AUTO_INCREMENT)
├── sale_id (FK -> sales.id, ON DELETE CASCADE)
├── product_id (FK -> products.id)
├── product_code (VARCHAR(50)) // snapshot saat transaksi
├── product_name (VARCHAR(200)) // snapshot saat transaksi
├── category (VARCHAR(100)) // snapshot saat transaksi
├── weight_original (DECIMAL(10,2)) // berat asli
├── weight_sold (DECIMAL(10,2)) // berat jual
├── unit (VARCHAR(10))
├── unit_price (DECIMAL(15,2))
├── quantity (INT)
├── subtotal (DECIMAL(15,2))
├── discount (DECIMAL(15,2))
├── total (DECIMAL(15,2))
├── cogs (DECIMAL(15,2)) // HPP per item
└── created_at (TIMESTAMP)
```

---

### **Tabel: stock_movements**
```sql
stock_movements
├── id (PK, INT, AUTO_INCREMENT)
├── product_id (FK -> products.id)
├── movement_type (ENUM: 'in', 'out', 'adjustment')
├── reference_type (ENUM: 'purchase', 'sale', 'adjustment', 'return')
├── reference_id (INT) // ID dari purchase/sale
├── quantity_before (INT)
├── quantity_change (INT)
├── quantity_after (INT)
├── notes (TEXT)
├── created_by (FK -> users.id)
└── created_at (TIMESTAMP)
```

---

### **Tabel: profit_reports** (Optional - untuk cache laporan)
```sql
profit_reports
├── id (PK, INT, AUTO_INCREMENT)
├── sale_id (FK -> sales.id)
├── invoice_number (VARCHAR(50))
├── sale_date (DATE, INDEX)
├── total_sales (DECIMAL(15,2))
├── total_cogs (DECIMAL(15,2))
├── gross_profit (DECIMAL(15,2))
├── profit_margin (DECIMAL(5,2)) // persentase
└── created_at (TIMESTAMP)
```

---

### **Tabel: gold_prices** (Harga emas global)
```sql
gold_prices
├── id (PK, INT, AUTO_INCREMENT)
├── karat (VARCHAR(10)) // 375, 700, 916, 999
├── buy_price (DECIMAL(15,2)) // per gram
├── sell_price (DECIMAL(15,2)) // per gram
├── effective_date (DATE)
├── is_active (BOOLEAN)
├── created_by (FK -> users.id)
└── created_at (TIMESTAMP)
```

---

### **Tabel: settings**
```sql
settings
├── id (PK, INT, AUTO_INCREMENT)
├── key (VARCHAR(100), UNIQUE)
├── value (TEXT)
├── description (TEXT)
├── updated_by (FK -> users.id)
└── updated_at (TIMESTAMP)
```

---

### **Tabel: activity_logs**
```sql
activity_logs
├── id (PK, INT, AUTO_INCREMENT)
├── user_id (FK -> users.id)
├── action (VARCHAR(50)) // CREATE, UPDATE, DELETE, LOGIN, etc.
├── module (VARCHAR(50)) // products, sales, purchases, etc.
├── description (TEXT)
├── ip_address (VARCHAR(45))
└── created_at (TIMESTAMP)
```

---

## 🔗 RELASI DATABASE

```
users (1) ----< (N) products (created_by)
users (1) ----< (N) purchases (created_by)
users (1) ----< (N) sales (created_by)
users (1) ----< (N) activity_logs

categories (1) ----< (N) products

suppliers (1) ----< (N) purchases

customers (1) ----< (N) sales

purchases (1) ----< (N) purchase_details
products (1) ----< (N) purchase_details

sales (1) ----< (N) sale_details
products (1) ----< (N) sale_details

products (1) ----< (N) stock_movements
```

---

## 📝 STEP-BY-STEP PENGERJAAN

### **FASE 1: PERSIAPAN & SETUP (Minggu 1)**

#### 1.1 Requirement Gathering
- [ ] Validasi semua fitur dengan stakeholder
- [ ] Konfirmasi alur bisnis proses
- [ ] Tentukan prioritas fitur (MVP vs Future)
- [ ] Kumpulkan contoh dokumen (faktur, laporan, dll)

#### 1.2 Setup Development Environment
- [ ] Install Node.js (v18+)
- [ ] Install Electron framework
- [ ] Setup database (SQLite/PostgreSQL)
  - SQLite: Untuk standalone app, mudah deploy
  - PostgreSQL: Untuk multi-user, network app
- [ ] Install tools: Git, VS Code, DB Browser

#### 1.3 Project Initialization
- [ ] Create Electron project structure
```
electron-toko-emas/
├── main/               # Main process (backend)
├── renderer/           # Renderer process (frontend)
├── database/           # Database migrations & seeds
├── assets/             # Images, icons, fonts
├── build/              # Build configuration
└── docs/               # Documentation
```
- [ ] Setup package.json dengan dependencies:
  - electron
  - electron-builder (untuk packaging)
  - sequelize / better-sqlite3 (ORM)
  - react / vue / vanilla JS (frontend)
  - electron-store (untuk settings)
  - pdfkit / jspdf (untuk generate PDF)

#### 1.4 Database Setup
- [ ] Create database schema (gunakan migration tools)
- [ ] Buat seed data untuk testing
- [ ] Setup ORM/Query Builder (Sequelize recommended)
- [ ] Test koneksi database

---

### **FASE 2: DEVELOPMENT CORE FEATURES (Minggu 2-4)**

#### 2.1 Authentication & User Management
- [ ] Design login screen
- [ ] Implementasi authentication system
- [ ] Password hashing (bcrypt)
- [ ] Session management
- [ ] Role-based access control (RBAC)
- [ ] User CRUD operations
- [ ] Activity logging

#### 2.2 Master Data - Products
- [ ] Design UI master data barang
- [ ] CRUD operations untuk products
- [ ] Auto-generate kode barang
- [ ] Upload & display product images
- [ ] Kategori management
- [ ] Search & filter functionality
- [ ] Export/import data (Excel/CSV)
- [ ] Validasi input data

#### 2.3 Master Data - Supporting Tables
- [ ] Categories management
- [ ] Suppliers management
- [ ] Customers management (optional di awal)
- [ ] Gold prices management

---

### **FASE 3: TRANSACTION MODULES (Minggu 5-7)**

#### 3.1 Purchase Module (Pembelian)
- [ ] Design purchase form UI
- [ ] Auto-generate invoice number
- [ ] Select supplier dropdown
- [ ] Add multiple items (detail pembelian)
- [ ] Calculate totals automatically
- [ ] Save to database (purchases + purchase_details)
- [ ] Update stock otomatis
- [ ] Print/export purchase order

#### 3.2 Sales Module (Penjualan)
- [ ] Design POS interface
- [ ] Product search (by code/name)
- [ ] Shopping cart functionality
- [ ] Calculate weight, price, discount
- [ ] Payment processing
- [ ] Auto-generate invoice number
- [ ] Save transaction (sales + sale_details)
- [ ] Update stock otomatis
- [ ] Stock movement tracking

#### 3.3 Invoice/Faktur Generation
- [ ] Design invoice template
- [ ] Generate PDF dengan library (pdfkit/jspdf)
- [ ] Include company branding
- [ ] Print functionality
- [ ] Email/WhatsApp integration (future)

---

### **FASE 4: REPORTING & ANALYTICS (Minggu 8-9)**

#### 4.1 Profit Report (Laporan Laba)
- [ ] Design report interface
- [ ] Filter by date range
- [ ] Calculate profit per transaction
- [ ] Show HPP vs Sell Price
- [ ] Export to Excel/PDF
- [ ] Summary statistics (total profit, margin %)

#### 4.2 Other Reports
- [ ] Sales report (daily/monthly/yearly)
- [ ] Purchase report
- [ ] Stock report (current inventory)
- [ ] Best-selling products report
- [ ] Cash flow report

#### 4.3 Dashboard
- [ ] Overview cards (sales today, stock value, dll)
- [ ] Charts (sales trend, profit trend)
- [ ] Recent transactions
- [ ] Low stock alerts
- [ ] Quick actions

---

### **FASE 5: ADDITIONAL FEATURES (Minggu 10-11)**

#### 5.1 Stock Management
- [ ] Stock adjustment form
- [ ] Stock opname/stocktaking
- [ ] Stock movement history
- [ ] Low stock alerts
- [ ] Stock valuation report

#### 5.2 Settings & Configuration
- [ ] Company profile settings
- [ ] Print settings (header, footer, logo)
- [ ] Tax configuration
- [ ] Discount rules
- [ ] Auto-backup settings
- [ ] User preferences

#### 5.3 Backup & Restore
- [ ] Auto-backup schedule
- [ ] Manual backup button
- [ ] Restore from backup
- [ ] Export all data
- [ ] Database optimization

---

### **FASE 6: TESTING & REFINEMENT (Minggu 12-13)**

#### 6.1 Unit Testing
- [ ] Test database operations
- [ ] Test calculations (total, discount, tax)
- [ ] Test auto-increment logic
- [ ] Test stock management

#### 6.2 Integration Testing
- [ ] Test complete workflows:
  - Pembelian → Update stok → Penjualan
  - Penjualan → Laporan laba
  - User management → Activity log
- [ ] Test PDF generation
- [ ] Test export/import

#### 6.3 User Acceptance Testing (UAT)
- [ ] Demo kepada stakeholder
- [ ] Collect feedback
- [ ] Bug fixing
- [ ] UI/UX improvements
- [ ] Performance optimization

#### 6.4 Security Testing
- [ ] SQL injection prevention
- [ ] Authentication bypass attempts
- [ ] Data validation
- [ ] Password strength enforcement

---

### **FASE 7: DEPLOYMENT & TRAINING (Minggu 14)**

#### 7.1 Build & Package
- [ ] Configure electron-builder
- [ ] Build untuk Windows (.exe)
- [ ] Build untuk macOS (.dmg) - optional
- [ ] Build untuk Linux (.AppImage) - optional
- [ ] Create installer dengan auto-update

#### 7.2 Documentation
- [ ] User manual (Bahasa Indonesia)
- [ ] Administrator guide
- [ ] Technical documentation
- [ ] API documentation (jika ada)
- [ ] Video tutorial

#### 7.3 Training & Deployment
- [ ] Training untuk admin
- [ ] Training untuk kasir
- [ ] Install di komputer toko
- [ ] Data migration (dari sistem lama jika ada)
- [ ] Go-live support

#### 7.4 Post-Launch
- [ ] Monitoring & bug tracking
- [ ] User support channel (WhatsApp/Email)
- [ ] Regular updates
- [ ] Feature requests collection

---

## 🛠️ TECHNOLOGY STACK RECOMMENDATIONS

### **Frontend (Renderer Process)**
- **React.js** + Vite (modern & fast)
- **Tailwind CSS** (styling)
- **Ant Design / Material-UI** (component library)
- **Recharts / Chart.js** (untuk grafik)
- **React Router** (navigation)
- **Zustand / Redux** (state management)

### **Backend (Main Process)**
- **Electron** (framework utama)
- **Sequelize** (ORM untuk database)
- **SQLite** atau **PostgreSQL** (database)
- **Bcrypt** (password hashing)
- **PDFKit / jsPDF** (PDF generation)
- **ExcelJS** (Excel export)
- **Electron Store** (local settings)

### **Build & Dev Tools**
- **Electron Forge** / **Electron Builder** (packaging)
- **ESLint** + **Prettier** (code quality)
- **Jest** (testing)
- **Electron DevTools** (debugging)

---

## 💡 BEST PRACTICES

### **1. Database**
- Gunakan transactions untuk operasi multi-table
- Index pada kolom yang sering di-search (code, invoice_number, date)
- Soft delete untuk data penting (tambah field deleted_at)
- Regular backup otomatis

### **2. Security**
- Hash semua password
- Validasi input di frontend DAN backend
- Prepared statements untuk prevent SQL injection
- Role-based access control
- Activity logging untuk audit trail

### **3. Performance**
- Lazy loading untuk data besar
- Pagination untuk tabel
- Cache data yang jarang berubah
- Optimize images (compress, resize)
- Debounce untuk search input

### **4. User Experience**
- Keyboard shortcuts untuk power users
- Auto-save drafts
- Confirmation dialogs untuk delete operations
- Loading indicators
- Error handling yang user-friendly
- Offline mode (jika perlu)

### **5. Code Quality**
- Modular code structure
- Reusable components
- Consistent naming conventions
- Comments untuk logic kompleks
- Version control dengan Git

---

## 📊 ESTIMATED TIMELINE SUMMARY

| Fase | Duration | Deliverables |
|------|----------|--------------|
| Fase 1: Setup | 1 week | Project structure, database schema |
| Fase 2: Core Features | 3 weeks | Auth, master data |
| Fase 3: Transactions | 3 weeks | Purchase, sales, invoice |
| Fase 4: Reports | 2 weeks | Profit report, dashboard |
| Fase 5: Additional | 2 weeks | Stock, settings, backup |
| Fase 6: Testing | 2 weeks | QA, bug fixes |
| Fase 7: Deployment | 1 week | Build, training, go-live |
| **TOTAL** | **14 weeks** | **Full application** |

*Note: Timeline bisa lebih cepat jika full-time atau lebih lambat jika part-time*

---

## 🚀 FUTURE ENHANCEMENTS

### **Short-term (3-6 bulan)**
- Mobile app (React Native)
- Barcode/QR code scanner
- WhatsApp notification untuk customer
- Online payment integration

### **Long-term (6-12 bulan)**
- Multi-branch support
- E-commerce integration
- CRM features
- Advanced analytics & forecasting
- API untuk integrasi pihak ketiga

---

## 📞 SUPPORT & MAINTENANCE

### **Maintenance Plan**
- Bug fixes: 1-2 hari response time
- Minor updates: Monthly
- Major updates: Quarterly
- Security patches: As needed
- Database backup: Daily automatic

### **Support Channels**
- Email support
- WhatsApp support group
- Remote assistance (TeamViewer/AnyDesk)
- On-site visit (jika diperlukan)

---

**Document Version:** 1.0  
**Last Updated:** Januari 2026  
**Author:** Development Team
