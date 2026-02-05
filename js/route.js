const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  login: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
  listCategories: () => ipcRenderer.invoke('categories:list'),
  listProducts: (query) => ipcRenderer.invoke('products:list', { query }),
  createProduct: (payload) => ipcRenderer.invoke('products:create', payload),
  updateProduct: (id, payload) => ipcRenderer.invoke('products:update', { id, payload }),
  deleteProduct: (id) => ipcRenderer.invoke('products:delete', { id }),
  listSales: (query) => ipcRenderer.invoke('sales:list', { query }),
  createSale: (payload) => ipcRenderer.invoke('sales:create', payload),
  updateSale: (id, payload) => ipcRenderer.invoke('sales:update', { id, payload }),
  deleteSale: (id) => ipcRenderer.invoke('sales:delete', { id }),
  reportSalesPreviewPdf: (startDate, endDate) => ipcRenderer.invoke('reports:sales:preview-pdf', { startDate, endDate }),
  reportSalesExportPdf: (startDate, endDate) => ipcRenderer.invoke('reports:sales:export-pdf', { startDate, endDate }),
  reportSalesExportXlsx: (startDate, endDate) => ipcRenderer.invoke('reports:sales:export-xlsx', { startDate, endDate }),
  reportProfitSummary: (startDate, endDate) => ipcRenderer.invoke('reports:profit:summary', { startDate, endDate }),
  pricesList: () => ipcRenderer.invoke('prices:list'),
  crawlAntamPrices: () => ipcRenderer.invoke('prices:crawl:antam'),
  closeApp: () => ipcRenderer.invoke('app:close')
})