const { app, BrowserWindow } = require('electron/main')
const { screen, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const https = require('https')
const zlib = require('zlib')
const { fileURLToPath } = require('url')
const ExcelJS = require('exceljs')
const PDFDocument = require('pdfkit')
const siemasDB = require('./js/db')
const iconPath = path.join(__dirname, 'assets/logo.png')

function filterSalesByDate(list, startDate, endDate) {
  const hasStart = Boolean(startDate)
  const hasEnd = Boolean(endDate)
  if (!hasStart && !hasEnd) return list
  const s = hasStart ? new Date(startDate) : null
  const e = hasEnd ? new Date(endDate) : null
  return list.filter((it) => {
    if (!it.sale_date) return false
    const d = new Date(it.sale_date)
    if (s && d < s) return false
    if (e && d > e) return false
    return true
  })
}

function filterPurchasesByDate(list, startDate, endDate) {
  const hasStart = Boolean(startDate)
  const hasEnd = Boolean(endDate)
  if (!hasStart && !hasEnd) return list
  const s = hasStart ? new Date(startDate) : null
  const e = hasEnd ? new Date(endDate) : null
  return list.filter((it) => {
    if (!it.purchase_date) return false
    const d = new Date(it.purchase_date)
    if (s && d < s) return false
    if (e && d > e) return false
    return true
  })
}

function parsePriceValue(value) {
  const digits = String(value ?? '').replace(/[^\d]/g, '')
  const n = Number(digits)
  return Number.isFinite(n) ? n : null
}

function parseGoldSize(value) {
  if (value === null || value === undefined) return null
  const str = String(value).replace(',', '.')
  const n = parseFloat(str.replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : null
}

function getGoldPricePerGram(rows) {
  let smallest = null
  for (const row of rows || []) {
    const size = parseGoldSize(row.size)
    const price = parsePriceValue(row.buy ?? row.sell)
    if (!size || !price) continue
    if (size === 1) return price
    if (!smallest || size < smallest.size) smallest = { size, price }
  }
  if (!smallest) return 0
  return smallest.price / smallest.size
}

function toGram(weight, unit) {
  const w = Number(weight)
  if (!Number.isFinite(w)) return 0
  const u = String(unit || '').toUpperCase()
  if (u === 'KG') return w * 1000
  return w
}

function mapSalesRows(list) {
  return list.map((it) => {
    const weight = it.weight_sold ?? it.weight_original ?? null
    const unitPrice = Number(it.unit_price)
    const cogs = Number(it.cogs_price)
    const qty = Number(it.quantity) || 0
    const margin = Number.isFinite(unitPrice) && Number.isFinite(cogs) ? (unitPrice - cogs) * qty : null
    return {
      sale_date: it.sale_date || '',
      invoice_number: it.invoice_number || '',
      product_code: it.product_code || '',
      product_name: it.product_name || '',
      weight,
      unit: it.unit || '',
      unit_price: Number.isFinite(unitPrice) ? unitPrice : null,
      cogs_price: Number.isFinite(cogs) ? cogs : null,
      margin
    }
  })
}

function formatNumber(value) {
  if (value === null || value === undefined || value === '') return ''
  const n = Number(value)
  return Number.isFinite(n) ? n.toFixed(2) : ''
}

function generateSalesPdf(filePath, rows, startDate, endDate) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 })
    const stream = fs.createWriteStream(filePath)
    doc.pipe(stream)

    const title = 'Laporan Penjualan'
    doc.fontSize(14).text(title, { align: 'center' })
    doc.moveDown(0.5)
    const rangeText = startDate || endDate ? `Periode: ${startDate || '-'} s/d ${endDate || '-'}` : 'Periode: Semua'
    doc.fontSize(10).text(rangeText, { align: 'center' })
    doc.moveDown(1)

    const headers = ['Tanggal', 'No. Faktur', 'Kode', 'Nama', 'Berat', 'Satuan', 'Harga', 'HPP', 'Margin']
    const widths = [70, 75, 55, 120, 45, 45, 60, 60, 60]
    const startX = doc.x
    let y = doc.y
    const rowHeight = 14

    function drawRow(values, isHeader = false) {
      let x = startX
      doc.fontSize(isHeader ? 9 : 8)
      for (let i = 0; i < values.length; i += 1) {
        doc.text(String(values[i] ?? ''), x, y, { width: widths[i], align: 'left' })
        x += widths[i]
      }
      y += rowHeight
    }

    drawRow(headers, true)
    doc.moveTo(startX, y - 2).lineTo(startX + widths.reduce((a, b) => a + b, 0), y - 2).stroke()

    for (const r of rows) {
      if (y > doc.page.height - 60) {
        doc.addPage()
        y = doc.y
        drawRow(headers, true)
        doc.moveTo(startX, y - 2).lineTo(startX + widths.reduce((a, b) => a + b, 0), y - 2).stroke()
      }
      drawRow([
        r.sale_date,
        r.invoice_number,
        r.product_code,
        r.product_name,
        r.weight ?? '',
        r.unit,
        formatNumber(r.unit_price),
        formatNumber(r.cogs_price),
        formatNumber(r.margin)
      ])
    }

    doc.end()
    stream.on('finish', resolve)
    stream.on('error', reject)
  })
}

async function generateSalesXlsx(filePath, rows, startDate, endDate) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Laporan Penjualan')

  sheet.addRow(['Laporan Penjualan'])
  sheet.addRow([startDate || endDate ? `Periode: ${startDate || '-'} s/d ${endDate || '-'}` : 'Periode: Semua'])
  sheet.addRow([])

  sheet.columns = [
    { header: 'Tanggal Transaksi', key: 'sale_date', width: 16 },
    { header: 'No. Faktur', key: 'invoice_number', width: 16 },
    { header: 'Kode Barang', key: 'product_code', width: 14 },
    { header: 'Nama Barang', key: 'product_name', width: 24 },
    { header: 'Berat', key: 'weight', width: 10 },
    { header: 'Satuan', key: 'unit', width: 8 },
    { header: 'Harga Jual', key: 'unit_price', width: 14 },
    { header: 'HPP', key: 'cogs_price', width: 12 },
    { header: 'Margin', key: 'margin', width: 12 }
  ]

  for (const r of rows) {
    sheet.addRow({
      sale_date: r.sale_date,
      invoice_number: r.invoice_number,
      product_code: r.product_code,
      product_name: r.product_name,
      weight: r.weight ?? '',
      unit: r.unit,
      unit_price: r.unit_price ?? '',
      cogs_price: r.cogs_price ?? '',
      margin: r.margin ?? ''
    })
  }

  await workbook.xlsx.writeFile(filePath)
}

function fetchHtml(url, redirectsLeft = 3) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Encoding': 'gzip,deflate,br',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        Referer: 'https://emasantam.id/'
      }
    }, (res) => {
      const status = res.statusCode || 0
      if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
        const nextUrl = new URL(res.headers.location, url).toString()
        res.resume()
        resolve(fetchHtml(nextUrl, redirectsLeft - 1))
        return
      }
      if (status < 200 || status >= 300) {
        res.resume()
        const err = new Error(`HTTP_${status}`)
        err.code = `HTTP_${status}`
        reject(err)
        return
      }
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => {
        const buffer = Buffer.concat(chunks)
        const encoding = (res.headers['content-encoding'] || '').toLowerCase()
        const done = (err, data) => {
          if (err) reject(err)
          else resolve(data.toString('utf8'))
        }
        if (encoding === 'gzip') {
          zlib.gunzip(buffer, done)
        } else if (encoding === 'deflate') {
          zlib.inflate(buffer, done)
        } else if (encoding === 'br') {
          zlib.brotliDecompress(buffer, done)
        } else {
          resolve(buffer.toString('utf8'))
        }
      })
    })
    req.on('error', reject)
    req.setTimeout(15000, () => {
      const err = new Error('TIMEOUT')
      err.code = 'ETIMEDOUT'
      req.destroy(err)
    })
    req.end()
  })
}

function decodeHtml(text) {
  if (!text) return ''
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)))
}

function stripTags(text) {
  return decodeHtml(String(text || '').replace(/<[^>]*>/g, '')).trim()
}

function normalizeHeader(value) {
  return stripTags(value).replace(/\s+/g, '').toLowerCase()
}

function extractUpdatedAt(html) {
  const regex = /Last\s*update\s*:\s*([^<\n]+)/gi
  let last = null
  let match
  while ((match = regex.exec(html)) !== null) {
    last = match[1]
  }
  return last ? stripTags(last) : null
}

function parseTableRowsByHeaders(tableHtml) {
  const rows = []
  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  const getCells = (rowHtml) => {
    const cells = []
    const cellRegex = /<t[dh]([^>]*)>([\s\S]*?)<\/t[dh]>/gi
    let cellMatch
    while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
      const attrs = cellMatch[1] || ''
      const text = stripTags(cellMatch[2])
      const colspanMatch = attrs.match(/colspan="(\d+)"/i)
      const colspan = colspanMatch ? Number(colspanMatch[1]) : 1
      const count = Number.isFinite(colspan) && colspan > 0 ? colspan : 1
      for (let i = 0; i < count; i += 1) {
        cells.push(text)
      }
    }
    return cells
  }

  const theadMatch = tableHtml.match(/<thead[\s\S]*?<\/thead>/i)
  const headerRows = []
  if (theadMatch) {
    let headerMatch
    while ((headerMatch = rowRegex.exec(theadMatch[0])) !== null) {
      headerRows.push(getCells(headerMatch[1]))
    }
  }

  let gramIdx = -1
  let gedungIdx = -1
  for (const headerRow of headerRows) {
    const norm = headerRow.map(normalizeHeader)
    if (gramIdx === -1) {
      const idx = norm.indexOf('gramasi')
      if (idx !== -1) gramIdx = idx
    }
    if (gedungIdx === -1) {
      const idx = norm.indexOf('gedungantam')
      if (idx !== -1) gedungIdx = idx
    }
  }

  if (gramIdx === -1) gramIdx = 0
  if (gedungIdx === -1) gedungIdx = gramIdx + 1
  if (gedungIdx === gramIdx) gedungIdx = gramIdx + 1

  const tbodyMatch = tableHtml.match(/<tbody[\s\S]*?<\/tbody>/i)
  const dataHtml = tbodyMatch ? tbodyMatch[0] : tableHtml
  let rowMatch
  while ((rowMatch = rowRegex.exec(dataHtml)) !== null) {
    const cells = getCells(rowMatch[1])
    if (cells.length === 0) continue
    const norm = cells.map(normalizeHeader)
    if (norm.includes('gramasi') || norm.includes('gedungantam')) continue

    let size = cells[gramIdx] || cells[0] || ''
    let price = cells[gedungIdx] || ''
    if (!price || !/[0-9]/.test(price) || price === size) {
      const candidate = cells.find((value, idx) => idx !== gramIdx && value && /rp|[0-9]/i.test(value) && value !== size)
      if (candidate) price = candidate
    }
    if (!size || !/[0-9]/.test(size)) continue
    if (!price || !/[0-9]/.test(price)) continue

    const sizeKey = normalizeHeader(size)
    if (sizeKey && /^[0-9.]+$/.test(sizeKey) && !/gr|gram/.test(sizeKey)) {
      size = `${size} gr`
    }

    rows.push({
      size,
      buy: price,
      sell: price
    })
  }
  return rows
}

function findAntamSection(html) {
  let updatedAt = null
  let scopedHtml = html
  const method1Regex = /<button[^>]*data-brand="LM_1"[^>]*>([\s\S]*?)<\/button>/i
  const method1Match = html.match(method1Regex)
  if (method1Match) {
    updatedAt = (method1Match[0].match(/data-lastupdate="([^"]*)"/i) || [])[1] || null
    const start = html.indexOf(method1Match[0]) + method1Match[0].length
    scopedHtml = html.slice(start)
    return { html: scopedHtml, updatedAt }
  }
  const method2Regex = /<button[^>]*>[\s\S]*?antam[\s\S]*?<\/button>/i
  const method2Match = html.match(method2Regex)
  if (method2Match) {
    updatedAt = (method2Match[0].match(/data-lastupdate="([^"]*)"/i) || [])[1] || null
    const start = html.indexOf(method2Match[0]) + method2Match[0].length
    scopedHtml = html.slice(start)
    return { html: scopedHtml, updatedAt }
  }
  const method3Regex = /<(?:div|section)[^>]*(?:class|id)="[^"]*antam[^"]*"[^>]*>([\s\S]*?)(?:<\/(?:div|section)>)/i
  const method3Match = html.match(method3Regex)
  if (method3Match) {
    scopedHtml = method3Match[1]
    return { html: scopedHtml, updatedAt }
  }
  const lastUpdateMatch = html.match(/Last\s*Update\s*:\s*([^<\n]+)/i)
  if (lastUpdateMatch) {
    updatedAt = stripTags(lastUpdateMatch[1])
  }
  return { html: scopedHtml, updatedAt }
}

function parseAntamTable(html) {
  const tableRegex = /<table[\s\S]*?<\/table>/gi
  const tables = []
  let tableMatch
  while ((tableMatch = tableRegex.exec(html)) !== null) {
    tables.push(tableMatch[0])
  }
  const updatedAt = extractUpdatedAt(html)
  if (tables.length === 0) {
    return { rows: [], updatedAt }
  }
  for (const table of tables) {
    const rows = parseTableRowsByHeaders(table)
    if (rows.length) {
      return { rows: rows.slice(0, 12), updatedAt }
    }
  }
  return { rows: [], updatedAt }
}

async function crawlAntamPrices() {
  const url = `https://emasantam.id/harga-emas-antam-harian/?t=${Date.now()}`
  const html = await fetchHtml(url)
  return parseAntamTable(html)
}

const createWindow = () => {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  const win = new BrowserWindow({
    width,
    height,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'js/route.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  win.loadFile('view/index.html')
  win.center()
  return win
}

app.whenReady().then(() => {
  siemasDB.init(app)
  if (process.platform === 'darwin') {
    app.dock.setIcon(iconPath)
  }
  const win = createWindow()

  ipcMain.handle('app:close', async () => {
    app.quit()
    return { ok: true }
  })

  ipcMain.handle('auth:login', async (event, { username, password }) => {
    return siemasDB.login({ username, password })
  })

  ipcMain.handle('categories:list', async () => {
    return siemasDB.listCategories()
  })

  ipcMain.handle('products:list', async (event, { query }) => {
    return siemasDB.listProducts({ query })
  })

  ipcMain.handle('products:create', async (event, payload) => {
    return siemasDB.createProduct(payload)
  })

  ipcMain.handle('products:update', async (event, { id, payload }) => {
    return siemasDB.updateProduct(id, payload)
  })

  ipcMain.handle('products:delete', async (event, { id }) => {
    const res = siemasDB.deleteProduct(id)
    if (res && res.image_url && !res.image_url.startsWith('data:')) {
      try {
        let filePath = res.image_url
        if (filePath.startsWith('file://')) {
          filePath = fileURLToPath(filePath)
        }
        const userData = app.getPath('userData')
        if (filePath.startsWith(userData)) {
          fs.unlinkSync(filePath)
        }
      } catch (err) {
      }
    }
    return res
  })

  ipcMain.handle('purchases:list', async (event, { query }) => {
    return siemasDB.listPurchases({ query })
  })

  ipcMain.handle('purchases:create', async (event, payload) => {
    return siemasDB.createPurchase(payload)
  })

  ipcMain.handle('purchases:update', async (event, { id, payload }) => {
    return siemasDB.updatePurchase(id, payload)
  })

  ipcMain.handle('purchases:delete', async (event, { id }) => {
    return siemasDB.deletePurchase(id)
  })

  ipcMain.handle('sales:list', async (event, { query }) => {
    return siemasDB.listSales({ query })
  })

  ipcMain.handle('sales:create', async (event, payload) => {
    return siemasDB.createSale(payload)
  })

  ipcMain.handle('sales:update', async (event, { id, payload }) => {
    return siemasDB.updateSale(id, payload)
  })

  ipcMain.handle('sales:delete', async (event, { id }) => {
    return siemasDB.deleteSale(id)
  })

  ipcMain.handle('reports:sales:preview-pdf', async (event, { startDate, endDate }) => {
    const list = siemasDB.listSales({ query: '' })
    const filtered = filterSalesByDate(list, startDate, endDate)
    const rows = mapSalesRows(filtered)
    const filePath = path.join(app.getPath('userData'), 'laporan-penjualan-preview.pdf')
    await generateSalesPdf(filePath, rows, startDate, endDate)
    await shell.openPath(filePath)
    return { ok: true, path: filePath }
  })

  ipcMain.handle('reports:sales:export-pdf', async (event, { startDate, endDate }) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export Laporan Penjualan (PDF)',
      defaultPath: 'laporan-penjualan.pdf',
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    })
    if (canceled || !filePath) return { ok: false }
    const list = siemasDB.listSales({ query: '' })
    const filtered = filterSalesByDate(list, startDate, endDate)
    const rows = mapSalesRows(filtered)
    await generateSalesPdf(filePath, rows, startDate, endDate)
    await shell.openPath(filePath)
    return { ok: true, path: filePath }
  })

  ipcMain.handle('reports:sales:export-xlsx', async (event, { startDate, endDate }) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export Laporan Penjualan (XLSX)',
      defaultPath: 'laporan-penjualan.xlsx',
      filters: [{ name: 'Excel', extensions: ['xlsx'] }]
    })
    if (canceled || !filePath) return { ok: false }
    const list = siemasDB.listSales({ query: '' })
    const filtered = filterSalesByDate(list, startDate, endDate)
    const rows = mapSalesRows(filtered)
    await generateSalesXlsx(filePath, rows, startDate, endDate)
    await shell.openPath(filePath)
    return { ok: true, path: filePath }
  })

  ipcMain.handle('prices:list', async () => {
    try {
      const res = siemasDB.listGoldPrices({ source: 'emasantam' })
      return { ok: true, data: res.rows, updatedAt: res.updatedAt }
    } catch (err) {
      return { ok: false, code: 'DB_ERROR', error: 'Gagal memuat harga emas.' }
    }
  })

  ipcMain.handle('prices:crawl:antam', async () => {
    try {
      const res = await crawlAntamPrices()
      if (!res || !res.rows || res.rows.length === 0) {
        return { ok: false, code: 'NO_DATA', error: 'Data harga Antam tidak ditemukan.' }
      }
      try {
        siemasDB.replaceGoldPrices({
          source: 'emasantam',
          updatedAt: res.updatedAt || null,
          rows: res.rows
        })
      } catch (dbErr) {
        return { ok: false, code: 'DB_ERROR', error: 'Gagal menyimpan harga emas.' }
      }
      return { ok: true, data: res.rows, updatedAt: res.updatedAt }
    } catch (err) {
      const code = err && err.code ? err.code : ''
      const networkErrors = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ETIMEDOUT']
      if (networkErrors.includes(code)) {
        return { ok: false, code: 'NO_INTERNET', error: 'Butuh internet untuk update harga emas hari ini.' }
      }
      if (typeof code === 'string' && code.startsWith('HTTP_')) {
        return { ok: false, code: 'HTTP_ERROR', error: `Gagal mengambil harga (${code.replace('HTTP_', 'HTTP ')})` }
      }
      return { ok: false, code: 'UNKNOWN', error: 'Gagal mengambil harga emas.' }
    }
  })

  ipcMain.handle('reports:profit:summary', async (event, { startDate, endDate }) => {
    const sales = filterSalesByDate(siemasDB.listSales({ query: '' }), startDate, endDate)
    const purchases = (function () {
      const hasStart = Boolean(startDate)
      const hasEnd = Boolean(endDate)
      const s = hasStart ? new Date(startDate) : null
      const e = hasEnd ? new Date(endDate) : null
      const list = siemasDB.listPurchases({ query: '' })
      return list.filter((it) => {
        if (!it.purchase_date) return false
        const d = new Date(it.purchase_date)
        if (s && d < s) return false
        if (e && d > e) return false
        return true
      })
    })()

    let totalSalesRevenue = 0
    let totalSalesDiscount = 0
    let totalSalesTax = 0
    let totalSalesPayment = 0
    let totalCOGS = 0
    for (const s of sales) {
      const price = Number(s.unit_price) || 0
      const qty = Number(s.quantity) || 0
      const disc = Number(s.discount) || 0
      const tax = Number(s.tax) || 0
      const payment = Number(s.total_payment) || (price * qty - disc + tax)
      const cogs = (Number(s.cogs_price) || 0) * qty
      totalSalesRevenue += price * qty
      totalSalesDiscount += disc
      totalSalesTax += tax
      totalSalesPayment += payment
      totalCOGS += cogs
    }

    let totalPurchasesCost = 0
    for (const p of purchases) {
      totalPurchasesCost += Number(p.total_cost) || 0
    }

    const products = siemasDB.listProducts({ query: '' })
    const goldPriceRows = siemasDB.listGoldPrices({ source: 'emasantam' }).rows
    const goldPricePerGram = getGoldPricePerGram(goldPriceRows)
    let goldPriceGain = 0
    if (goldPricePerGram > 0) {
      for (const p of products) {
        const qty = Number(p.stock_quantity) || 0
        if (qty <= 0) continue
        const weightGram = toGram(p.weight, p.unit)
        if (!weightGram) continue
        const buyPrice = Number(p.buy_price) || 0
        const currentValue = qty * weightGram * goldPricePerGram
        const costValue = qty * buyPrice
        goldPriceGain += currentValue - costValue
      }
    }

    const netProfitSales = totalSalesRevenue - totalCOGS
    const netCashFlow = totalSalesPayment - totalPurchasesCost + goldPriceGain

    return {
      ok: true,
      totals: {
        sales_revenue: totalSalesRevenue,
        sales_discount: totalSalesDiscount,
        sales_tax: totalSalesTax,
        sales_payment: totalSalesPayment,
        cogs: totalCOGS,
        net_profit_sales: netProfitSales,
        purchases_cost: totalPurchasesCost,
        gold_price_gain: goldPriceGain,
        net_cash_flow: netCashFlow
      }
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})