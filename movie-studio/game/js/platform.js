// Everything that differs between the desktop build (Electron) and the browser: saves, artwork files, AI calls.
const desk = globalThis.desktop; // exposed by electron/preload.cjs
export const isDesktop = !!desk;
const mem = {}; // fallback when browser storage is blocked
const LS = { get(k) { try { return localStorage.getItem(k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); return true; } catch { return false; } } };

export const save = async (slot, S) => { const text = JSON.stringify(S); return desk ? desk.save(slot, text) : LS.set(`bb-save-${slot}`, text); };
export async function load(slot) { const t = desk ? await desk.load(slot) : LS.get(`bb-save-${slot}`); if (!t) return null; try { const S = JSON.parse(t); return S.v === 1 ? S : null; } catch { return null; } }
export const prefs = { get: (k, d) => { const v = LS.get(`bb-${k}`); return v == null ? d : JSON.parse(v); }, set: (k, v) => LS.set(`bb-${k}`, JSON.stringify(v)) };

/* The names file: names.txt on desktop, browser storage otherwise. */
export const names = { load: async () => (desk ? await desk.loadNames() : LS.get('bb-names')), save: async (t) => (desk ? desk.saveNames(t) : LS.set('bb-names', t)), show: () => desk?.showNames() };

/* Poster artwork: files on desktop, IndexedDB in the browser. */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('backlot-art', 1); r.onupgradeneeded = () => r.result.createObjectStore('art'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const art = new Map();
export async function saveArt(key, dataUrl) { art.set(key, dataUrl); if (desk) return desk.saveArt(key, dataUrl); try { const d = await db(); d.transaction('art', 'readwrite').objectStore('art').put(dataUrl, key); } catch { /* kept in memory for this session */ } }
export async function loadArt(key) { if (art.has(key)) return art.get(key); if (desk) return desk.loadArt(key); try { const d = await db(); return await new Promise((ok) => { const r = d.transaction('art').objectStore('art').get(key); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); } catch { return null; } }

/* AI poster art. Runs in the desktop app's main process so keys never reach the page. */
export const ai = desk ? desk.ai : { config: async () => null, setConfig: async () => {}, generate: async () => { throw new Error('AI painting runs in the desktop version.'); } };
