// Controller support: moves focus around the page like a console menu. Knows nothing about the game except the handlers it's given.
const REPEAT = [380, 105]; // milliseconds before a held direction repeats, and between repeats
const XBOX = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', menu: 'Menu' };
const SONY = { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', menu: 'Options' };
const NAMES = { 0: 'a', 1: 'b', 2: 'x', 3: 'y', 4: 'lb', 5: 'rb', 6: 'lt', 7: 'rt', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const DIRS = ['up', 'down', 'left', 'right'];
const FOCUS = 'button:not(:disabled),select:not(:disabled),input:not(:disabled):not([type=file]),textarea,[tabindex="0"]';
let H, held = {}, active = false, labels = XBOX, typing = null, shift = true, hint = '';
const $ = (q, r = document) => r.querySelector(q);
export const using = () => active;

const scope = () => $('#osk') || $('.dlg') || document;
const list = () => [...scope().querySelectorAll(FOCUS)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
function go(e) { if (!e) return; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
const current = () => { const e = document.activeElement; return e && e !== document.body && scope().contains(e) ? e : null; };
/** The closest control in a direction, preferring ones straight ahead. */
export function nearest(from, all, dir) {
  const v = dir === 'up' || dir === 'down', fwd = dir === 'down' || dir === 'right', a = v ? ['top', 'bottom', 'left', 'right'] : ['left', 'right', 'top', 'bottom']; let best = -1, score = Infinity;
  all.forEach((r, i) => {
    const gap = fwd ? r[a[0]] - from[a[1]] : from[a[0]] - r[a[1]], mid = (q) => (q[a[0]] + q[a[1]]) / 2; if (gap < -6 || (fwd ? mid(r) <= mid(from) : mid(r) >= mid(from))) return;
    const off = Math.max(0, r[a[2]] - from[a[3]], from[a[2]] - r[a[3]]), drift = Math.abs((r[a[2]] + r[a[3]]) - (from[a[2]] + from[a[3]])) / 2, s = Math.max(0, gap) + off * 2.5 + drift * 0.12; if (s < score) { score = s; best = i; }
  });
  return best;
}
function move(dir) {
  const e = current(), side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  if (e && side && e.type === 'range') { const n = Math.max(1, Math.round((e.max - e.min) / (e.step || 1) / 25)); side > 0 ? e.stepUp(n) : e.stepDown(n); fire(e, 'input'); fire(e, 'change'); return; }
  if (e && side && e.tagName === 'SELECT') return pickNext(e, side);
  const all = list(); if (!e) return go(all.find((x) => x.matches('.go')) || all[0]);
  const other = all.filter((x) => x !== e), i = nearest(e.getBoundingClientRect(), other.map((x) => x.getBoundingClientRect()), dir); if (i >= 0) go(other[i]); else if (!side) scroll(dir === 'up' ? -140 : 140);
}
const fire = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
function pickNext(e, n) { const o = [...e.options], i = (e.selectedIndex + n + o.length) % o.length; e.selectedIndex = i; fire(e, 'change'); }
function scroll(d) { const e = current(), box = e?.closest('.pick,.scroll'), dlg = $('.dlg'); if (box && box.scrollHeight > box.clientHeight + 4) box.scrollTop += d; else if (dlg) dlg.scrollTop += d; else scrollBy(0, d); }

/* ---------- on-screen keyboard, for naming studios and films ---------- */
const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl’', 'zxcvbnm-&.'];
function keyboard(input) {
  typing = input; shift = !input.value || input.value.endsWith(' '); const o = document.createElement('div'); o.id = 'osk'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'On-screen keyboard'); document.body.append(o); draw(); go($('[data-k=q]', o));
  o.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
}
const ch = (c) => (shift ? c.toUpperCase() : c);
function draw() { const o = $('#osk'), at = document.activeElement?.dataset?.k; o.innerHTML = `<div class="box"><output>${typing.value.replace(/[&<]/g, (c) => ({ '&': '&amp;', '<': '&lt;' })[c])}<i></i></output>${ROWS.map((r) => `<div>${[...r].map((c) => `<button type="button" data-k="${c}">${ch(c).replace('&', '&amp;')}</button>`).join('')}</div>`).join('')}<div><button type="button" data-k="shift" aria-pressed="${shift}">Shift</button><button type="button" data-k=" " class="wide">Space</button><button type="button" data-k="back">Delete</button><button type="button" data-k="done" class="go">Done</button></div></div>`; if (at) $(`[data-k="${CSS.escape(at)}"]`, o)?.focus(); }
function press(k) {
  if (k === 'done') return shut(); if (k === 'shift') shift = !shift; else if (k === 'back') { typing.value = typing.value.slice(0, -1); shift = !typing.value; } else { const max = typing.maxLength > 0 ? typing.maxLength : 200; if (typing.value.length < max) typing.value += ch(k); shift = k === ' '; }
  fire(typing, 'input'); draw();
}
function shut() { const t = typing; typing = null; $('#osk')?.remove(); if (t?.isConnected) { fire(t, 'change'); go(t); } }

/* ---------- buttons ---------- */
function down(k) {
  if (DIRS.includes(k)) return move(k);
  if (typing) { if (k === 'a') current()?.click(); else if (k === 'b' || k === 'menu') shut(); else if (k === 'x') press('back'); else if (k === 'y') press(' '); return; }
  const dlg = $('.dlg'), main = dlg && $('.foot .go:not(:disabled)', dlg);
  if (k === 'a') { const e = current(); if (!e) return move('down'); if (e.tagName === 'SELECT') return pickNext(e, 1); if (e.matches('input[type=text],input[type=password],input:not([type])')) return keyboard(e); if (e.tagName === 'TEXTAREA') return H.say('Use a keyboard for this one, or edit the file on a computer.'); if (e.type === 'range') return; return e.click(); }
  if (k === 'b') return H.back(); if (k === 'x' && dlg) return main?.click();
  if ((k === 'lb' || k === 'rb') && dlg) { const s = [...dlg.querySelectorAll('.steps button')], i = s.findIndex((x) => x.getAttribute('aria-current') === 'step'); return s[i + (k === 'rb' ? 1 : -1)]?.click(); }
  if (!dlg) H[k]?.();
}
const key = (k, t) => `<span><kbd>${labels[k]}</kbd> ${t}</span>`;
function hints() {
  let t = ''; if (active) { const d = $('.dlg'), main = d && $('.foot .go:not(:disabled)', d);
    t = typing ? key('a', 'Type') + key('x', 'Delete') + key('y', 'Space') + key('b', 'Done') : d ? key('a', 'Select') + (H.canBack() ? key('b', 'Back') : '') + (main ? key('x', main.textContent.replace(/</g, '')) : '') + ($('.steps', d) ? key('lb', '') + key('rb', 'Steps') : '') : key('a', 'Select') + H.hints().map(([k, l]) => key(k, l)).join(''); }
  if (t === hint) return; hint = t; let e = $('#pad'); if (!e) { e = document.createElement('div'); e.id = 'pad'; e.setAttribute('aria-hidden', 'true'); document.body.append(e); } e.innerHTML = t;
}
function wake(id) { labels = /054c|dualshock|dualsense|playstation/i.test(id) ? SONY : XBOX; if (active) return; active = true; document.body.classList.add('pad'); if (!current()) { const l = list(); go(l.find((x) => x.matches('.go')) || l[0]); } }
function sleep() { if (!active) return; active = false; document.body.classList.remove('pad'); hints(); }
function frame(t) {
  requestAnimationFrame(frame); let pads; try { pads = navigator.getGamepads(); } catch { return; } // some embeds don't allow controllers
  const p = [...pads].find((x) => x?.connected && x.mapping === 'standard') || [...pads].find((x) => x?.connected); if (!p) return sleep();
  const on = {}; p.buttons.forEach((b, i) => { if (NAMES[i] && (b.pressed || b.value > 0.5)) on[NAMES[i]] = 1; });
  const [x = 0, y = 0, , ry = 0] = p.axes; if (Math.abs(x) > 0.55 || Math.abs(y) > 0.55) on[Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down'] = 1;
  if (Math.abs(ry) > 0.2) { wake(p.id); scroll(ry * 22); }
  for (const k in on) { const first = held[k] == null; if (first) { const was = active; wake(p.id); held[k] = t + REPEAT[0]; if (was || !DIRS.includes(k)) down(k); } else if ((DIRS.includes(k) || (typing && k === 'x')) && t >= held[k]) { held[k] = t + REPEAT[1]; down(k); } }
  for (const k in held) if (!on[k]) delete held[k]; hints();
}
/** handlers: back, canBack, say, hints, and one per button: x, y, lb, rb, lt, rt, menu */
export function start(handlers) { H = handlers; for (const e of ['mousemove', 'pointerdown', 'keydown']) addEventListener(e, (x) => { if (x.isTrusted && !(e === 'mousemove' && !x.movementX && !x.movementY)) sleep(); }, true); requestAnimationFrame(frame); }

/* ---------- keeping focus through a redraw ---------- */
const mark = (e) => { const d = e.dataset || {}; return [e.tagName, e.id, d.act, d.id, d.v, d.change, d.input, d.plan].join('|'); };
/** Run a redraw, then put focus back on the same control, or the closest one when using a controller. */
export function keepFocus(redraw) {
  const e = document.activeElement, had = e && e !== document.body ? { m: mark(e), r: e.getBoundingClientRect(), dlg: !!e.closest('.dlg') } : null; redraw(); if (!had || (e.isConnected && document.activeElement === e)) return;
  const all = list(), same = all.find((x) => mark(x) === had.m && !!x.closest('.dlg') === had.dlg); if (same) return same.focus({ preventScroll: true });
  if (active && all.length) { const c = (r) => Math.hypot(r.left + r.width / 2 - had.r.left - had.r.width / 2, r.top + r.height / 2 - had.r.top - had.r.height / 2); all.reduce((a, b) => (c(a.getBoundingClientRect()) <= c(b.getBoundingClientRect()) ? a : b)).focus({ preventScroll: true }); }
}
