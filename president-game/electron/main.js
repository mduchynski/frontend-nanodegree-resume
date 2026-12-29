// Desktop window for the game. Everything runs offline from local files.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1360, height: 860, minWidth: 900, minHeight: 640, backgroundColor: '#1c2430', title: 'Executive Branch', webPreferences: { sandbox: true, spellcheck: false } });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
