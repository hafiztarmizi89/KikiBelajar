// Aplikasi desktop Kiki Belajar: menjalankan pelayan terbenam dan membuka aplikasi dalam tetingkap.
// Peranti lain pada WiFi yang sama boleh membuka alamat yang dipaparkan dalam Tetapan perkongsian.
const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('path');
const srv = require('./server.js');

let win = null;
if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

async function boot() {
  let ctl;
  try {
    ctl = await srv.start({ dataDir: path.join(app.getPath('userData'), 'data'), page: path.join(__dirname, 'index.html'), log: () => {} });
  } catch (e) {
    dialog.showErrorBox('Kiki Belajar', 'Pelayan gagal dimulakan: ' + e.message);
    app.quit();
    return;
  }
  win = new BrowserWindow({ width: 1100, height: 800, webPreferences: { contextIsolation: true } });
  win.setMenuBarVisibility(false);
  win.loadURL('http://localhost:' + ctl.port + '/');
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.on('closed', () => { win = null; });
  app.on('before-quit', () => { try { ctl.close(); } catch (e) {} });
}
app.whenReady().then(boot);
app.on('window-all-closed', () => app.quit());
