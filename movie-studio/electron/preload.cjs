const { contextBridge, ipcRenderer } = require('electron');
const call = (ch) => async (...a) => { const r = await ipcRenderer.invoke(ch, ...a); if (r && r.error) throw new Error(r.error); return r && 'value' in r ? r.value : r; };
contextBridge.exposeInMainWorld('desktop', {
  save: call('save'), load: call('load'), saveArt: call('saveArt'), loadArt: call('loadArt'), loadNames: call('loadNames'), saveNames: call('saveNames'), showNames: call('showNames'), quit: call('quit'), fullscreen: call('fullscreen'),
  steam: { info: call('steam:info'), unlock: call('steam:unlock') },
  ai: { config: call('ai:config'), setConfig: call('ai:setConfig'), generate: call('ai:generate') },
});
