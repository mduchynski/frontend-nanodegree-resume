// The studio lot: an isometric view painted from the save. Buildings appear and grow as you buy them.
// World units run x (right and down) and y (left and down); heights are in canvas units.
import { rng } from './art.js';
import * as D from './data.js';
export const W = 1240, H = 640;
const OX = 620, OY = 166, A = 20, B = 10;
const I = (x, y, z = 0) => [OX + (x - y) * A, OY + (x + y) * B - z];
// Click targets, in canvas units, for the facility buttons laid over the scene.
export const MUSEUM = [400, 250, 150, 122];
export const SPOTS = { writers: [205, 340, 185, 125], stages: [420, 275, 440, 345], marketing: [690, 80, 140, 230], vfx: [800, 225, 175, 150], screening: [955, 275, 235, 205] };

const mix = (a, b, t) => { const f = (h, s) => (parseInt(h.slice(1), 16) >> s) & 255; return '#' + [16, 8, 0].map((s) => Math.round(f(a, s) + (f(b, s) - f(a, s)) * t).toString(16).padStart(2, '0')).join(''); };
const SHADE = '#4b2a63', SUN = '#ffe2ae';
let c;
const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); };
const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const lin = (x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach(([o, k]) => g.addColorStop(o, k)); return g; };
const flat = (x, y, w, d, col, z = 0) => poly([I(x, y, z), I(x + w, y, z), I(x + w, y + d, z), I(x, y + d, z)], col);
const shadow = (x, y, w, d, h) => { const s = h / 26; poly([I(x, y), I(x + w, y), I(x + w, y + d), I(x + w - s * 0.25, y + d + s), I(x - s * 0.25, y + d + s), I(x - s * 0.25, y + s)], 'rgba(58,24,72,.34)'); };
/** Draw on a wall or roof in its own flat coordinates (20 units per world step). */
function onFace(kind, x, y, w, d, h, fn) {
  c.save();
  if (kind === 'L') { c.translate(...I(x, y + d, h)); c.transform(1, 0.5, 0, 1, 0, 0); fn(w * A, h); }
  else if (kind === 'R') { c.translate(...I(x + w, y + d, h)); c.transform(1, -0.5, 0, 1, 0, 0); fn(d * A, h); }
  else { c.translate(...I(x, y, h)); c.transform(1, 0.5, -1, 0.5, 0, 0); fn(w * A, d * A); }
  c.restore();
}
function block(x, y, w, d, h, col, { z = 0, roof, noShadow } = {}) { // sun comes from the right, so right walls glow and left walls sit in shade
  if (!noShadow) shadow(x, y, w, d, h);
  const [, y0] = I(x, y + d, h + z), l = mix(col, SHADE, 0.42), r = mix(col, SUN, 0.28);
  poly([I(x, y + d, z), I(x + w, y + d, z), I(x + w, y + d, z + h), I(x, y + d, z + h)], lin(0, y0, 0, y0 + h + w * B, [0, l], [1, mix(l, SHADE, 0.3)]));
  poly([I(x + w, y + d, z), I(x + w, y, z), I(x + w, y, z + h), I(x + w, y + d, z + h)], lin(...I(x + w, y + d), ...I(x + w, y), [0, mix(r, col, 0.5)], [1, r]));
  flat(x, y, w, d, roof || mix(col, SUN, 0.5), h + z);
}
const parapet = (x, y, w, d, h, col) => { const t = 0.16; flat(x + t, y + t, w - 2 * t, d - 2 * t, mix(col, SHADE, 0.28), h); flat(x + t, y + t + 0.12, w - 2 * t - 0.12, d - 2 * t - 0.12, mix(col, SUN, 0.12), h - 2); };
const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const T = (s, x, y, size, col, max, font = '600') => { c.fillStyle = col; c.font = `${font} ${size}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.fillText(s, x, y, max); };

/* ---------- props ---------- */
function palm(x, y, h, r) {
  const [X, Y] = I(x, y), lean = r.range(-0.1, 0.12) * h, tx = X + lean, ty = Y - h;
  c.fillStyle = 'rgba(58,24,72,.3)'; c.beginPath(); c.ellipse(X - h * 0.3, Y + h * 0.15, h * 0.26, h * 0.09, 0.2, 0, 7); c.fill();
  c.lineCap = 'round'; c.strokeStyle = '#7a4a4a'; c.lineWidth = h * 0.055; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X, Y - h * 0.6, tx, ty); c.stroke(); c.strokeStyle = '#e0a071'; c.lineWidth = h * 0.02; c.beginPath(); c.moveTo(X + h * 0.015, Y); c.quadraticCurveTo(X + h * 0.015, Y - h * 0.6, tx + h * 0.012, ty); c.stroke();
  for (let i = 0; i < 11; i++) { const a = -Math.PI * i / 10 + 0.05, l = h * r.range(0.32, 0.42), ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l * 0.4 + l * 0.42; c.fillStyle = mix('#2f6b5a', '#d8c56a', G.clampT(Math.cos(a) * 0.35 + 0.18)); c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * l * 0.55, ty + Math.sin(a) * l * 0.85 - l * 0.16, ex, ey); c.quadraticCurveTo(tx + Math.cos(a) * l * 0.42, ty + Math.sin(a) * l * 0.45, tx, ty); c.fill(); }
}
const G = { clampT: (t) => Math.max(0, Math.min(1, t)) };
function tree(x, y, s) { const [X, Y] = I(x, y); c.fillStyle = 'rgba(58,24,72,.3)'; c.beginPath(); c.ellipse(X - s * 0.7, Y + s * 0.3, s, s * 0.42, 0.25, 0, 7); c.fill(); rect(X - 1.5, Y - s, 3, s, '#6b3f45'); for (const [dx, dy, k, col] of [[0, -1.5, 1, '#356a5c'], [0.14, -1.68, 0.78, '#5d8f5f'], [0.3, -1.85, 0.46, '#b9b765']]) { c.fillStyle = col; c.beginPath(); c.arc(X + dx * s, Y + dy * s, s * k * 0.86, 0, 7); c.fill(); } }
const hedge = (x, y, w, d) => block(x, y, w, d, 7, '#5f8f5e', { roof: '#9bb468', noShadow: true });
function person(x, y, col, r) { const [X, Y] = I(x, y); c.fillStyle = 'rgba(58,24,72,.35)'; c.beginPath(); c.ellipse(X - 4, Y + 1, 5, 1.8, 0.25, 0, 7); c.fill(); rect(X - 2, Y - 6, 4, 6, '#3c2748'); c.fillStyle = col; c.beginPath(); c.roundRect(X - 2.8, Y - 12, 5.6, 7, 2); c.fill(); c.fillStyle = r.pick(['#f0c39c', '#c98d62', '#7c4a30']); c.beginPath(); c.arc(X, Y - 14.2, 2.5, 0, 7); c.fill(); }
function truck(x, y, col = '#fff4e4') { shadow(x, y, 2.9, 1.1, 18); block(x, y, 2.1, 1.1, 15, col, { z: 3, noShadow: true }); block(x + 2.15, y + 0.05, 0.75, 1, 11, '#ff7059', { z: 3, noShadow: true }); onFace('R', x + 2.15, y + 0.05, 0.75, 1, 14, () => rect(3, 2, 14, 6, '#bfe6e2')); c.fillStyle = '#2a1230'; for (const q of [0.45, 1.6, 2.5]) { const [X, Y] = I(x + q, y + 1.1, 2); c.beginPath(); c.ellipse(X, Y, 3, 3.6, 0, 0, 7); c.fill(); } }
function car(x, y, col) { shadow(x, y, 1.7, 0.85, 8); block(x, y, 1.7, 0.85, 5, col, { z: 2, noShadow: true }); block(x + 0.35, y + 0.08, 0.9, 0.7, 5, '#bfe0e2', { z: 7, roof: mix(col, SUN, 0.45), noShadow: true }); }
function lightRig(x, y) { const [X, Y] = I(x, y); c.strokeStyle = '#3c2748'; c.lineWidth = 1.6; for (const d of [-5, 0, 5]) { c.beginPath(); c.moveTo(X, Y - 20); c.lineTo(X + d, Y + Math.abs(d) * 0.2); c.stroke(); } rect(X - 5, Y - 30, 10, 10, '#3c2748'); glow(X + 3, Y - 25, 20, 'rgba(255,240,190,.9)'); c.fillStyle = '#fffbe6'; c.beginPath(); c.arc(X + 3, Y - 25, 4, 0, 7); c.fill(); }
function lamp(x, y) { const [X, Y] = I(x, y); rect(X - 1, Y - 30, 2, 30, '#4a2b52'); glow(X, Y - 32, 17, 'rgba(255,226,150,.75)'); c.fillStyle = '#fff6d2'; c.beginPath(); c.arc(X, Y - 32, 3.2, 0, 7); c.fill(); }

/* ---------- buildings ---------- */
const bulbs = (n, w, y) => { for (let i = 0; i <= n; i++) { c.fillStyle = i % 2 ? '#ffcf4d' : '#fff8d8'; c.beginPath(); c.arc(w * i / n, y, 1.9, 0, 7); c.fill(); } };
function stage(x, y, n, film) {
  const w = 4.7, d = 4.4, h = 46, rise = 25, N = 14, col = '#f2cfa6';
  shadow(x, y, w, d, h + rise); block(x, y, w, d, h, col, { noShadow: true });
  const arc = (t, yy) => I(x + w * t, yy, h + Math.sin(Math.PI * t) * rise);
  for (let i = 0; i < N; i++) { const t = i / N, u = (i + 1) / N; poly([arc(t, y), arc(u, y), arc(u, y + d), arc(t, y + d)], mix('#8c4660', '#ffc890', G.clampT((t + u) / 2 * 1.05))); }
  c.strokeStyle = 'rgba(90,36,72,.28)'; c.lineWidth = 1; for (let q = 1; q < 5; q++) { c.beginPath(); for (let i = 0; i <= N; i++) { const p = arc(i / N, y + d * q / 5); i ? c.lineTo(...p) : c.moveTo(...p); } c.stroke(); }
  poly([...Array(N + 1)].map((_, i) => arc(i / N, y + d)), mix(col, SHADE, 0.4)); c.strokeStyle = '#fff0d6'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= N; i++) { const p = arc(i / N, y + d); i ? c.lineTo(...p) : c.moveTo(...p); } c.stroke();
  onFace('L', x, y, w, d, h, (fw, fh) => { // the great door
    T(n, fw / 2, 8, 27, '#fff4e0'); const a = fw * 0.2, b = fw * 0.6;
    if (film) { rect(a, 13, b, fh - 13, lin(0, 13, 0, fh, [0, '#ffd98a'], [1, '#fff6d0'])); rect(a + 5, 20, b * 0.5, 15, '#ef7a62'); rect(a + 9, 24, 7, 11, '#fff1d6'); c.fillStyle = '#3c2748'; for (const [q, s] of [[0.3, 13], [0.68, 11]]) { c.fillRect(a + b * q, fh - s, 4, s); c.beginPath(); c.arc(a + b * q + 2, fh - s - 2, 3, 0, 7); c.fill(); } c.fillRect(a + b * 0.82, fh - 15, 8, 5); c.fillRect(a + b * 0.88, fh - 10, 1.6, 10); }
    else { rect(a, 13, b, fh - 13, '#6d3b5e'); for (let q = 18; q < fh; q += 6) rect(a, q, b, 1.2, '#8b5273'); rect(a + b / 2 - 0.6, 13, 1.2, fh, '#512a4c'); }
    c.fillStyle = film ? '#ff3b30' : '#8b5273'; c.beginPath(); c.arc(fw * 0.9, 12, 3.2, 0, 7); c.fill();
  });
  if (film) { const [X, Y] = I(x + w * 0.5, y + d + 0.8); glow(X, Y - 8, 44, 'rgba(255,214,130,.55)'); const [rx, ry] = I(x + w * 0.9, y + d, h - 12); glow(rx, ry, 15, 'rgba(255,60,48,.8)'); }
  onFace('R', x, y, w, d, h, (fw, fh) => { rect(0, fh - 9, fw, 9, 'rgba(160,84,84,.45)'); T('STAGE ' + n, fw / 2, 22, 14, '#a4515a'); for (const q of [0.16, 0.78]) rect(fw * q, fh - 18, 8, 18, '#8a4a63'); rect(fw * 0.4, fh - 17, 14, 8, '#fff0c4'); });
}
function lotSign(x, y, w, d, label, cost) {
  flat(x, y, w, d, '#d59a74'); c.strokeStyle = 'rgba(255,240,220,.85)'; c.lineWidth = 1.6; c.setLineDash([7, 5]); c.beginPath(); [I(x, y), I(x + w, y), I(x + w, y + d), I(x, y + d), I(x, y)].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); c.setLineDash([]);
  const [X, Y] = I(x + w / 2, y + d / 2); c.font = '600 15px "Barlow Condensed", sans-serif'; const tw = Math.max(c.measureText(label).width, 54) + 18; rect(X - tw / 2 + 8, Y - 14, 3, 22, '#6b3f45'); rect(X + tw / 2 - 11, Y - 14, 3, 22, '#6b3f45'); c.fillStyle = '#fff4e4'; c.beginPath(); c.roundRect(X - tw / 2, Y - 46, tw, 36, 3); c.fill(); T(label, X, Y - 31, 15, '#4a1838'); T(cost, X, Y - 16, 14, '#b23a4b');
}
function windows(fw, fh, r, { dx = 13, dy = 15, w = 7, h = 8, top = 10, lit = 0.6, on = '#ffe59a', off = '#7a5a94' } = {}) { const n = Math.floor((fw - 8) / dx), pad = (fw - n * dx + dx - w) / 2; for (let v = top; v < fh - 14; v += dy) for (let i = 0; i < n; i++) rect(pad + i * dx, v, w, h, r() < lit ? on : off); }
function bungalow(l, r) {
  const x = 4.2, y = 18, w = 4.6 + l * 0.75, d = 3.2, h = 25, col = '#f6dcb8', o = 0.35, z = h + 22; flat(x - 1, y - 0.8, w + 2.2, d + 2.4, '#93a765');
  shadow(x, y, w, d, h + 14); block(x, y, w, d, h, col, { noShadow: true });
  onFace('L', x, y, w, d, h, (fw, fh) => { const n = 3 + l; for (let i = 0; i < n; i++) { const q = fw * (i + 0.5) / n; if (i === 1) { rect(q - 5, 6, 10, fh - 6, '#c2404e'); c.fillStyle = '#ffd98a'; c.fillRect(q - 3, 9, 6, 5); } else { rect(q - 6, 7, 12, 11, '#fff8e6'); rect(q - 5, 8, 10, 9, '#ffe08a'); rect(q - 0.5, 8, 1, 9, '#fff8e6'); rect(q - 7, 18, 14, 3, '#7fae62'); } } });
  onFace('R', x, y, w, d, h, (fw, fh) => { rect(fw * 0.3, 7, 24, 11, '#fff8e6'); rect(fw * 0.3 + 1, 8, 22, 9, '#ffd27a'); });
  const a = I(x + 1.7, y + d / 2, z), b = I(x + w - 1.7, y + d / 2, z), p = [I(x - o, y - o, h), I(x + w + o, y - o, h), I(x + w + o, y + d + o, h), I(x - o, y + d + o, h)];
  poly([p[0], p[1], b, a], '#f08a62'); poly([p[3], p[2], b, a], '#a8455a'); poly([p[1], p[2], b], '#ff9c6e'); poly([p[0], p[3], a], '#b9505c'); block(x + 1.2, y + 0.9, 0.5, 0.5, 20, '#d98c74', { z: h + 6, noShadow: true });
  hedge(x - 0.9, y + d + 1.1, 2.2, 0.35); hedge(x + 2.4, y + d + 1.1, w - 1.6, 0.35); tree(x + w + 0.7, y + 0.2, 12); tree(x - 0.8, y + 0.3, 10); const [X, Y] = I(x + w + 0.5, y + 2.6); rect(X - 1, Y - 16, 2, 16, '#6b3f45'); poly([[X - 13, Y - 13], [X, Y - 21], [X + 13, Y - 13]], '#ff7059'); person(x + w + 0.8, y + 3.4, '#4fa39a', r);
}
function tower(l, billboard, r) {
  const x = 8.3, y = 0.8, w = 3.5, h = 42 + l * 26, col = '#a56bb5';
  block(x - 0.5, y - 0.5, w + 1, w + 1, 16, '#e6b9a4'); onFace('L', x - 0.5, y - 0.5, w + 1, w + 1, 16, (fw) => { for (let i = 0; i < 6; i++) rect(5 + i * (fw - 10) / 6, 4, 9, 9, '#ffe59a'); });
  block(x, y, w, w, h, col, { z: 16, noShadow: true }); const z = h + 16; onFace('L', x, y, w, w, z, (fw) => windows(fw, h, r, { lit: 0.55 })); onFace('R', x, y, w, w, z, (fw) => { if (billboard) { rect(6, 5, fw - 12, Math.min(h - 8, 82), '#fff4e4'); const ph = Math.min(h - 12, 78), pw = Math.min(fw - 16, ph * 0.667); rect(8, 7, fw - 16, ph, '#2b0f1e'); c.drawImage(billboard, fw / 2 - pw / 2, 7, pw, ph); windows(fw, h - 86, r, { top: 96 }); } else windows(fw, h, r, { lit: 0.45, on: '#fff3c4', off: '#d59aa8' }); });
  parapet(x, y, w, w, z, col); if (l > 1) { block(x + 0.8, y + 0.8, 1.9, 1.9, 14, '#8f57a6', { z: z - 2, noShadow: true }); }
  const [X, Y] = I(x + 1.7, y + 1.7, z + (l > 1 ? 12 : 0)); c.strokeStyle = '#5a3370'; c.lineWidth = 2; c.beginPath(); c.moveTo(X, Y); c.lineTo(X, Y - 26); c.stroke(); glow(X, Y - 27, 11, 'rgba(255,70,60,.9)'); c.fillStyle = '#ff5a48'; c.beginPath(); c.arc(X, Y - 27, 2.4, 0, 7); c.fill();
}
function effects(l, r) {
  const x = 15.2, y = 2.2, w = 5, d = 4.2, h = 26 + l * 11, col = '#5fb7ae'; block(x, y, w, d, h, col);
  onFace('L', x, y, w, d, h, (fw, fh) => { rect(8, 9, fw * 0.6, fh - 14, '#2c5e62'); rect(10, 11, fw * 0.6 - 4, fh - 18, '#36d67c'); c.fillStyle = '#1d4a4a'; c.fillRect(28, fh - 20, 5, 13); c.beginPath(); c.arc(30.5, fh - 23, 3.4, 0, 7); c.fill(); c.beginPath(); c.moveTo(33, fh - 18); c.lineTo(43, fh - 24); c.lineTo(43, fh - 21); c.lineTo(33, fh - 14); c.fill(); rect(fw * 0.76, fh - 20, 14, 20, '#e7fff4'); });
  onFace('R', x, y, w, d, h, (fw, fh) => { for (let v = 9; v < fh - 10; v += 12) rect(6, v, fw - 12, 5.5, '#eafff4'); T('FX', fw - 17, fh - 3, 14, '#1f6460'); });
  parapet(x, y, w, d, h, col); const [X, Y] = I(x + 1.9, y + 2, h), R = 17 + l * 5; c.fillStyle = lin(X - R, 0, X + R, 0, [0, '#47688e'], [0.55, '#a9dcd2'], [1, '#fff0c6']); c.beginPath(); c.ellipse(X, Y, R, R * 0.5, 0, 0, Math.PI); c.arc(X, Y, R, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(40,80,100,.35)'; c.lineWidth = 1; for (const k of [0.35, 0.72]) { c.beginPath(); c.ellipse(X, Y, R * k, R, 0, Math.PI, 0); c.stroke(); }
  if (l > 1) { const [q, v] = I(x + 4, y + 1, h); rect(q - 1, v - 14, 2, 14, '#3a5f6b'); c.fillStyle = '#fff4e4'; c.beginPath(); c.ellipse(q + 3, v - 19, 7, 11, 0.7, 0, 7); c.fill(); c.fillStyle = '#c9a5a8'; c.beginPath(); c.ellipse(q + 4.5, v - 20, 5, 8.5, 0.7, 0, 7); c.fill(); }
}
function cinema(l, title) {
  const x = 23, y = 0.4, w = 5, d = 6, h = 44 + l * 9, col = '#e0525c'; block(x, y, w, d, h, col); block(x + 0.7, y + 0.9, w - 0.7, d - 1.8, 13, '#f07a6a', { z: h, noShadow: true });
  onFace('L', x, y, w, d, h, (fw, fh) => { for (let i = 0; i < 5; i++) rect(8 + i * (fw - 16) / 5, 8, 6, fh - 16, '#b83e62'); });
  onFace('R', x, y, w, d, h, (fw, fh) => { for (let i = 1; i < 12; i++) if (Math.abs(i - 6) > 1) rect(fw * i / 12 - 1, 4, 2, fh - 48, '#ffd27a'); rect(0, 0, fw, 4, '#ffd27a'); rect(fw * 0.16, fh - 22, fw * 0.68, 22, '#ffe9a8'); for (let i = 0; i < 4; i++) rect(fw * (0.2 + i * 0.16), fh - 20, fw * 0.12, 20, i % 2 ? '#c2703e' : '#a8553e'); });
  // marquee sticks out over the pavement
  const mx = x + w, my = y + 0.5; block(mx, my, 1.1, d - 1, 21, '#fff6e4', { z: 22, noShadow: true, roof: '#ffd27a' }); onFace('R', mx, my, 1.1, d - 1, 43, (fw) => { bulbs(16, fw, 0); bulbs(16, fw, 21); T((title || 'Coming soon').toUpperCase(), fw / 2, 15, 13.5, '#3a1230', fw - 8); }); const [gx, gy] = I(mx + 1, my + 2.6, 12); glow(gx, gy + 8, 58, 'rgba(255,222,140,.55)');
  const [X, Y] = I(x + w, y + d * 0.5, h); c.fillStyle = '#7c2348'; c.beginPath(); c.roundRect(X - 10, Y - 62, 20, 92, 8); c.fill(); c.strokeStyle = '#ffd27a'; c.lineWidth = 2; c.stroke(); [...'CINEMA'].forEach((q, i) => T(q, X, Y - 44 + i * 13.5, 14, '#fff3c4'));
}
function waterTower(S) {
  const [X, Y] = I(3, 8.6); c.fillStyle = 'rgba(58,24,72,.3)'; c.beginPath(); c.ellipse(X - 46, Y + 26, 36, 13, 0.3, 0, 7); c.fill(); c.strokeStyle = '#6d4263'; c.lineWidth = 3.4; for (const [a, b] of [[-15, -21], [15, 21], [-5, -7], [6, 8]]) { c.beginPath(); c.moveTo(X + a, Y - 74); c.lineTo(X + b, Y + (Math.abs(a) < 10 ? 5 : 0)); c.stroke(); } c.lineWidth = 1.5; for (const q of [20, 44]) { c.beginPath(); c.moveTo(X - 19, Y - q); c.lineTo(X + 17, Y - q - 22); c.moveTo(X + 19, Y - q); c.lineTo(X - 17, Y - q - 22); c.stroke(); }
  c.fillStyle = lin(X - 26, 0, X + 26, 0, [0, '#a98aa6'], [0.5, '#fff0dc'], [1, '#ffe0a8']); c.beginPath(); c.moveTo(X - 26, Y - 116); c.lineTo(X - 26, Y - 78); c.quadraticCurveTo(X, Y - 62, X + 26, Y - 78); c.lineTo(X + 26, Y - 116); c.fill(); c.fillStyle = lin(X - 28, 0, X + 28, 0, [0, '#93405f'], [1, '#ff8f68']); c.beginPath(); c.moveTo(X - 29, Y - 114); c.quadraticCurveTo(X, Y - 103, X + 29, Y - 114); c.lineTo(X, Y - 138); c.fill(); T(S.player.name.split(/\s+/).map((q) => q[0]).join('').slice(0, 3).toUpperCase(), X, Y - 83, 25, '#c2404e');
}
function gate(S) { // front wall with the studio's name over the entrance
  const y = 25, gx = 7.6, gw = 5.4; block(-6, y, gx + 6, 0.5, 13, '#f2cfa6'); block(gx + gw, y, 9, 0.5, 13, '#f2cfa6');
  for (const q of [gx - 0.5, gx + gw - 0.3]) { block(q, y - 0.15, 0.8, 0.8, 50, '#f6dcb8'); block(q - 0.15, y - 0.3, 1.1, 1.1, 5, '#ff9c6e', { z: 50, noShadow: true }); }
  block(gx - 0.5, y, gw + 1, 0.5, 21, '#c2404e', { z: 40, noShadow: true, roof: '#ffb27a' }); onFace('L', gx - 0.5, y, gw + 1, 0.5, 61, (fw) => { rect(3, 2.5, fw - 6, 16, '#8a2a48'); T(S.player.name.toUpperCase(), fw / 2, 15.5, 14.5, '#fff3c4', fw - 14); bulbs(14, fw, 0.5); });
}

function museum(wins) { // a small temple; a gold statue goes up outside for every few awards
  const x = 2.6, y = 10.8, w = 4.4, d = 2.5, h = 26; block(x - 0.3, y - 0.3, w + 0.6, d + 0.6, 4, '#f3dcc0'); block(x, y, w, d, h, '#f7e6cf', { z: 4, noShadow: true, roof: '#c98479' });
  onFace('L', x, y, w, d, h + 4, (fw, fh) => { for (let i = 0; i < 6; i++) { rect(4 + i * (fw - 13) / 5, 4, 5, fh - 4, '#fff3df'); rect(4 + i * (fw - 13) / 5 + 5, 4, 2, fh - 4, 'rgba(75,42,99,.3)'); } rect(fw / 2 - 6, fh - 17, 12, 17, '#6b2f4d'); });
  onFace('R', x, y, w, d, h + 4, (fw, fh) => { for (let i = 0; i < 4; i++) rect(4 + i * (fw - 12) / 3, 4, 5, fh - 4, '#fffaf0'); });
  const p = [I(x - 0.2, y + d + 0.2, h + 4), I(x + w + 0.2, y + d + 0.2, h + 4), I(x + w / 2, y + d + 0.2, h + 21)]; poly(p, '#d9a58f'); poly([p[1], I(x + w + 0.2, y - 0.2, h + 4), I(x + w / 2, y - 0.2, h + 21), p[2]], '#f2b48c'); const [mx, my] = I(x + w / 2, y + d + 0.2, h + 9); c.fillStyle = '#ffcf4d'; c.beginPath(); c.arc(mx, my, 3.6, 0, 7); c.fill();
  for (let i = 0; i < Math.min(6, Math.ceil(wins / 3)); i++) { const [X, Y] = I(x + 0.2 + i * 0.85, y + d + 0.75); rect(X - 3, Y - 4, 6, 4, '#8a5574'); rect(X - 1.4, Y - 12, 2.8, 8, '#ffc93c'); c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(X, Y - 13.4, 2, 0, 7); c.fill(); }
}
/* ---------- the scene ---------- */
function backdrop(S, r) {
  rect(0, 0, W, H, lin(0, 0, 0, 190, [0, '#51408c'], [0.35, '#c25f8e'], [0.7, '#ff9d74'], [1, '#ffe0a0'])); glow(985, 116, 300, 'rgba(255,240,180,.85)'); c.fillStyle = '#fffbe2'; c.beginPath(); c.arc(985, 112, 30, 0, 7); c.fill();
  for (let i = 0; i < 9; i++) { const X = r() * W, Y = 18 + r() * 62, s = r.range(26, 60); c.fillStyle = `rgba(255,214,190,${r.range(0.3, 0.6)})`; c.beginPath(); for (let q = -2; q < 3; q++) c.ellipse(X + q * s * 0.5, Y - (2 - Math.abs(q)) * s * 0.07, s * 0.5, s * (0.13 - Math.abs(q) * 0.025), 0, 0, 7); c.fill(); }
  const hill = (base, amp, ph, col, col2) => { c.fillStyle = lin(0, base - amp, 0, base + 60, [0, col], [1, col2]); c.beginPath(); c.moveTo(0, 260); for (let x = 0; x <= W; x += 6) c.lineTo(x, base - Math.sin(x / 190 + ph) * amp - Math.sin(x / 67 + ph * 3) * amp * 0.28 - Math.sin(x / 23) * 1.6); c.lineTo(W, 260); c.fill(); };
  hill(120, 26, 5, '#c77a9a', '#f3a88f'); hill(134, 34, 0.1, '#96507f', '#d98283');
  // letters on the hill
  const name = S.player.name.toUpperCase().slice(0, 20); c.font = '600 30px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; let x = 318 - c.measureText(name).width * 0.6; for (const ch of name) { const w = c.measureText(ch).width, y = 128 - Math.sin((x + w / 2) / 190 + 0.1) * 34 - Math.sin((x + w / 2) / 67 + 0.3) * 9.5 + 4; rect(x + w / 2 - 5, y - 6, 1.5, 13, '#6b3a66'); rect(x + w / 2 + 4, y - 6, 1.5, 13, '#6b3a66'); c.fillStyle = '#7a4474'; c.fillText(ch, x + w / 2 + 2, y + 1); c.fillStyle = '#fff8ea'; c.fillText(ch, x + w / 2, y); x += w * 1.22; }
  // city between the hills and the lot, fading with distance
  for (const [base, n, t] of [[160, 60, 0.62], [178, 46, 0.36]]) for (let i = 0; i < n; i++) { const X = W * i / n + r() * 12, w = r.range(12, 26), h = r.range(12, base === 160 ? 52 : 36) * (Math.abs(X - 640) < 230 ? 1.25 : 0.75), col = mix(r.pick(['#8d5a94', '#a8628a', '#7a5a9c']), '#ffc29a', t); rect(X, base - h, w, h + 50, col); rect(X + w * 0.68, base - h, w * 0.32, h + 50, mix(col, '#ffe2ae', 0.4)); for (let v = 5; v < h; v += 7) for (let q = 3; q < w * 0.6; q += 5) if (r() < 0.35) rect(X + q, base - h + v, 2, 3, '#fff0b8'); }
}
const cache = { key: '', cv: null };
export function paintLot(cv, S, billboard, marquee) {
  const shooting = S.projects.filter((p) => p.stage === 'shoot').length, active = S.projects.filter((p) => ['pre', 'shoot', 'post'].includes(p.stage)).length, f = S.player.fac;
  const key = [cv.width, S.seed, S.gid, S.player.name, ...Object.values(f), shooting, active, marquee, S.player.wins].join('|');
  if (cache.key !== key || cache.board !== billboard) { cache.cv ||= document.createElement('canvas'); cache.cv.width = cv.width; cache.cv.height = cv.height; cache.key = key; cache.board = billboard; c = cache.cv.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); scene(S, f, shooting, active, billboard, marquee); }
  cv.getContext('2d').drawImage(cache.cv, 0, 0);
}
function scene(S, f, shooting, active, billboard, marquee) {
  const r = rng(S.seed || 1), cost = (k) => `$${D.FACILITIES[k].cost[f[k]]}M`;
  backdrop(S, r);
  poly([[0, 205], [W, 205], [W, H], [0, H]], lin(0, 150, 0, H, [0, '#f2ab86'], [0.45, '#c98479'], [1, '#8a5574'])); poly([[0, 178], [W, 178], [W, 215], [0, 215]], '#e8a184');
  // neighbourhood: small blocks and trees outside the walls
  const homes = []; for (let x = -16; x < 44; x += 2.7) for (let y = -16; y < 44; y += 2.7) { const [X, Y] = I(x, y); if (X < -60 || X > W + 60 || Y < 190 || Y > H + 40) continue; if (x > -2.5 && x < 33 && y > -2.4 && y < 31) continue; homes.push([x, y]); }
  homes.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y]) => { if (r() < 0.3) { tree(x + 0.8, y + 0.8, r.range(9, 14)); tree(x + 1.9, y + 1.3, r.range(7, 12)); } else { const col = r.pick(['#e9b99a', '#d99a94', '#f0cfa4', '#c98fa6', '#b9a0b8']), h = r.range(12, 32); block(x, y, 1.9, 1.7, h, col, { roof: r.pick(['#e88a6c', '#cf7a78', '#f3c49a']) }); onFace('L', x, y, 1.9, 1.7, h, (fw, fh) => windows(fw, fh + 8, r, { top: 5, dy: 9, h: 5, w: 5, dx: 9, lit: 0.5 })); } });
  // ground of the lot
  flat(0, 0, 32, 27.6, '#eab78f'); flat(-6, 26.4, 46, 3.2, '#7b5a7e'); for (let q = -4; q < 38; q += 2) flat(q, 27.9, 1, 0.12, '#ffe0a8'); flat(29.6, -6, 2.6, 33, '#7b5a7e'); for (let q = -4; q < 26; q += 2) flat(30.85, q, 0.12, 1, '#ffe0a8');
  flat(0, 7.4, 29.6, 1.9, '#a57b8c'); flat(9.1, 7.4, 2.2, 19, '#a57b8c'); flat(0, 14.6, 29.6, 1.4, '#a57b8c'); for (let q = 1; q < 29; q += 1.8) flat(q, 8.3, 0.8, 0.1, '#ffe3b8');
  flat(0.4, 0.4, 7, 6.2, '#93a765'); flat(0.7, 10, 7.6, 4.2, '#93a765'); flat(-1, 16.9, 9.6, 7.2, '#a4b06c');
  { const [X, Y] = I(4.2, 4); for (const [R, col] of [[48, '#f3cfa6'], [39, '#fff0d6'], [34, '#5fb8c0'], [22, '#8fdad6']]) { c.fillStyle = col; c.beginPath(); c.ellipse(X, Y, R, R * 0.5, 0, 0, 7); c.fill(); } c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; for (const d of [-20, -10, 10, 20]) { c.beginPath(); c.moveTo(X, Y - 24); c.quadraticCurveTo(X + d * 0.6, Y - 36, X + d, Y); c.stroke(); } }
  // everything that stands up, drawn back to front
  const L = [], put = (x, y, fn) => L.push([x + y, fn]), sign = (...a) => put(90, 0, () => lotSign(...a)); // signs go on last so nothing hides a price
  put(5, 11, () => waterTower(S)); put(9, 22, () => bungalow(f.writers, r));
  put(6, 12.4, () => museum(S.player.wins));
  put(11, 4, () => (f.marketing ? tower(f.marketing, billboard, r) : 0));
  put(18, 5, () => (f.vfx ? effects(f.vfx, r) : 0));
  put(26, 5, () => (f.screening ? cinema(f.screening, marquee) : 0));
  if (!f.marketing) sign(8, 1, 4.6, 4.6, 'Marketing', cost('marketing')); if (!f.vfx) sign(15.2, 2, 5.2, 4.6, 'Effects house', cost('vfx')); if (!f.screening) sign(23, 1.2, 5.2, 5, 'Screening theater', cost('screening'));
  const open = [2, 3, 4, 6][f.stages], spots = [[11.6, 10], [17.2, 10], [11.6, 16.4], [17.2, 16.4], [22.8, 10], [22.8, 16.4]];
  spots.forEach(([x, y], i) => { if (i < open) put(x + 4.5, y + 4, () => stage(x, y, i + 1, i < shooting)); else if (i === open || (i < [2, 3, 4, 6][Math.min(3, f.stages + 1)])) sign(x, y, 4.7, 4.4, `Stage ${i + 1}`, i === open ? cost('stages') : 'Included'); else { put(x + 2, y + 1, () => flat(x, y, 4.7, 4.4, '#93a765')); put(x + 3, y + 3, () => { tree(x + 1, y + 1, 12); tree(x + 3.4, y + 1.6, 14); tree(x + 1.8, y + 3.2, 11); }); } });
  for (const [x, y, h] of [[1, 6.9, 74], [6.8, 6.9, 80], [14, 6.7, 78], [21.6, 6.8, 82], [28.8, 6.9, 72], [0.4, 14.4, 70], [8.4, 14.6, 66], [28.9, 15.9, 70], [11, 24.2, 62], [16.8, 24.3, 70], [22.8, 24.3, 64], [1, 24.2, 60]]) put(x, y, () => palm(x, y, h * 0.68, r));
  for (const [x, y] of [[11.5, 9.5], [11.5, 16.6], [17.4, 9.5], [23.4, 9.5], [6, 9.6], [28.9, 9.5]]) put(x, y, () => lamp(x, y));
  put(4, 1, () => tree(6.6, 0.8, 13)); put(7, 6, () => tree(6.7, 5.9, 11)); put(1, 5, () => tree(0.8, 5.6, 13));
  const cols = ['#ff7059', '#4fa39a', '#ffe08a', '#f7f0e6', '#8f57a6', '#5a8fd0']; for (let i = 0; i < 12 + active * 5; i++) { const x = r.range(2, 28), y = r.pick([7.9, 8.8, 14.9, 15.7]); put(x, y, () => person(x, y, r.pick(cols), r)); }
  for (let i = 0; i < Math.min(6, active); i++) { const x = 12.8 + i * 2.9 + (i > 1 ? 1 : 0); put(x + 2, 15.6, () => truck(x, 14.8)); }
  for (let i = 0; i < Math.min(open, shooting); i++) { const [x, y] = spots[i]; put(x + 1, y + 5.1, () => { lightRig(x + 0.6, y + 5.1); person(x + 1.7, y + 5, '#ff7059', r); person(x + 2.6, y + 5.2, '#4fa39a', r); }); }
  put(2, 8.6, () => car(2.6, 7.9, '#4fa39a')); put(24, 8.6, () => car(24.6, 8.4, '#ffd27a')); L.sort((a, b) => a[0] - b[0]); L.filter((q) => q[0] < 90).forEach((q) => q[1]());
  gate(S); for (const [x, col] of [[-1.5, '#ff7059'], [5, '#f7f0e6'], [15, '#5a8fd0']]) car(x, 27, col); palm(6.2, 26, 64, r); palm(14.2, 26, 60, r);
  L.filter((q) => q[0] >= 90).forEach((q) => q[1]());
  // warm light over everything
  c.globalCompositeOperation = 'soft-light'; glow(985, 120, 760, 'rgba(255,222,140,.75)'); c.globalCompositeOperation = 'source-over'; rect(0, 0, W, H, lin(0, H - 130, 0, H, [0, 'rgba(36,13,29,0)'], [1, 'rgba(36,13,29,.6)']));
}
