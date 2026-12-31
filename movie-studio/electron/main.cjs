const { app, BrowserWindow, ipcMain, protocol, net, safeStorage, shell } = require('electron');
const path = require('node:path'), fs = require('node:fs/promises'), { pathToFileURL } = require('node:url');
const { generate } = require('./ai.cjs'), { connect } = require('./steam.cjs'), pkg = require('../package.json');
const ROOT = path.join(__dirname, '..', 'game');
if (process.env.BB_USER_DATA) app.setPath('userData', process.env.BB_USER_DATA); // used by the smoke test
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
// Steam has to connect before the window opens. The app ID lives in package.json as steamAppId.
const appId = Number(process.env.BB_STEAM_APP_ID || pkg.steamAppId) || 0, steam = connect(appId), deck = process.env.SteamDeck === '1', tv = process.env.SteamTenfoot === '1';
if (steam.on && app.isPackaged && steam.lib.restartAppIfNecessary(appId)) app.exit(0); // opened outside Steam: let Steam start it instead
if (steam.on && !deck) steam.lib.electronEnableSteamOverlay();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // a controller press doesn't count as a click, and music should still start
let win;
const dir = (d) => path.join(app.getPath('userData'), d); // Steam Auto-Cloud syncs <userData>/saves, see STEAM.md
const safe = (s) => { if (!/^[\w-]{1,60}$/.test(s)) throw new Error('Bad file name'); return s; };
async function write(file, data) { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file + '.tmp', data); await fs.rename(file + '.tmp', file); } // never leaves a half-written save
const read = (f) => fs.readFile(f, 'utf8').catch(() => null);
const handle = (ch, fn) => ipcMain.handle(ch, async (e, ...a) => { if (!e.senderFrame.url.startsWith('app://game/')) return { error: 'Blocked' }; try { return { value: await fn(...a) }; } catch (x) { return { error: x.message }; } });

handle('save', async (slot, text) => { await write(path.join(dir('saves'), `${safe(slot)}.json`), String(text)); return true; });
handle('load', (slot) => read(path.join(dir('saves'), `${safe(slot)}.json`)));
handle('saveArt', async (key, data) => { await write(path.join(dir('art'), `${safe(key)}.txt`), String(data)); return true; });
handle('loadArt', (key) => read(path.join(dir('art'), `${safe(key)}.txt`)));
const namesFile = () => path.join(app.getPath('userData'), 'names.txt'); // players may edit this in any text editor
handle('loadNames', () => read(namesFile()));
handle('saveNames', async (t) => { if (typeof t !== 'string' || t.length > 200000) throw new Error('That file is too big.'); await write(namesFile(), t); return true; });
handle('showNames', () => shell.showItemInFolder(namesFile()));
handle('steam:info', () => ({ on: steam.on, why: steam.why, deck }));
handle('steam:unlock', (ids) => (Array.isArray(ids) ? steam.unlock(ids.filter((x) => /^[A-Z0-9_]{1,40}$/.test(x))) : 0));
handle('quit', () => app.quit());
handle('fullscreen', () => win.setFullScreen(!win.isFullScreen()));

const cfgFile = () => path.join(app.getPath('userData'), 'ai.json');
async function config() { try { return JSON.parse(await read(cfgFile())) || {}; } catch { return {}; } }
let sessionKey = '';
handle('ai:config', async () => { const { secret, ...c } = await config(); return { ...c, hasKey: !!(secret || sessionKey) }; }); // the key itself never goes back to the page
handle('ai:setConfig', async (c) => {
  const old = await config(), next = { provider: ['openai', 'sdwebui', 'proxy'].includes(c.provider) ? c.provider : 'openai', url: String(c.url || ''), model: String(c.model || ''), secret: old.secret };
  if (c.key) { if (safeStorage.isEncryptionAvailable()) next.secret = safeStorage.encryptString(c.key).toString('base64'); else { sessionKey = c.key; next.secret = undefined; } }
  await write(cfgFile(), JSON.stringify(next)); return true;
});
handle('ai:generate', async (prompt) => { const c = await config(); const key = c.secret ? safeStorage.decryptString(Buffer.from(c.secret, 'base64')) : sessionKey; return generate({ provider: 'openai', ...c, key }, String(prompt).slice(0, 4000)); });

// Saves made under the old working title move across the first time the renamed game starts.
async function adoptOldSaves() { if (process.env.BB_USER_DATA) return; const old = path.join(app.getPath('appData'), 'Backlot Barons'); for (const d of ['saves', 'art']) await fs.cp(path.join(old, d), dir(d), { recursive: true, force: false }).catch(() => {}); }
app.whenReady().then(async () => {
  await adoptOldSaves();
  protocol.handle('app', (req) => {
    const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
    if (!p.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(p).toString());
  });
  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 600, fullscreen: deck || tv, backgroundColor: '#240d1d', autoHideMenuBar: true, title: 'Greenlight: Movie Mogul', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.removeMenu?.();
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://game/')) e.preventDefault(); });
  win.loadURL('app://game/index.html');
});
app.on('window-all-closed', () => app.quit());
