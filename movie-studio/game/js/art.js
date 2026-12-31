// Procedural art: poster painter and location scenery. Everything is drawn from the film's own data.
import * as D from './data.js';

export function rng(seed) {
  let s = seed | 0;
  const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + r() * (b - a); r.pick = (a) => a[Math.floor(r() * a.length)]; return r;
}
// sky: top, middle, horizon. far/mid/near: silhouette layers. sun: disc. ink: title colour.
const P = (sky, far, mid, near, sun, ink) => ({ sky, far, mid, near, sun, ink });
const PAL = {
  action:    [P(['#12100e', '#7a1f0c', '#ff7a1a'], '#8c2f12', '#3f130b', '#0d0605', '#ffd27a', '#fff3df'), P(['#04222b', '#0c6470', '#ffb45e'], '#1a5a61', '#0a2e36', '#03110f', '#ffe3ae', '#ffffff')],
  adventure: [P(['#1b6f7a', '#f2b24d', '#fff0b8'], '#c98a3c', '#7d4a20', '#2c170b', '#fffbe6', '#3a1606'), P(['#5b2333', '#e2684a', '#ffd58a'], '#a8483c', '#5a2030', '#1f0a14', '#fff1c9', '#fff4d9')],
  scifi:     [P(['#070414', '#2b1a63', '#e0569b'], '#4a2a86', '#1f1450', '#080418', '#8df5ff', '#eafcff'), P(['#021013', '#07505a', '#8fffe0'], '#0f6f74', '#063a42', '#010c10', '#f4fff9', '#d9fff4')],
  fantasy:   [P(['#0f2a2e', '#3e7d6b', '#f5e3a1'], '#4e8571', '#1f4a45', '#08191a', '#fffbe0', '#fff5cf'), P(['#1d1038', '#7a3f8f', '#ffc3a0'], '#6a3d86', '#35205c', '#110a24', '#fff0dc', '#ffeccb')],
  animation: [P(['#25b7e8', '#8fe3f5', '#fff2b0'], '#5ccf8a', '#23a06c', '#0b5b4b', '#ffdf3a', '#ffffff'), P(['#ff6f91', '#ffa07a', '#ffe08a'], '#ff8f5e', '#c9447a', '#5a1f5c', '#fff6c2', '#ffffff')],
  horror:    [P(['#050505', '#1c0a0a', '#8d0f12'], '#3a0d0d', '#160606', '#000000', '#e8dfd0', '#e9e2d3'), P(['#050b0a', '#13302a', '#8fb08a'], '#1f3e35', '#0b1c18', '#010403', '#e6f0cf', '#d42a1f')],
  comedy:    [P(['#ffd23f', '#ffd23f', '#ffe27a'], '#ff9f1c', '#ee4266', '#540d6e', '#ffffff', '#540d6e'), P(['#ff5d8f', '#ff5d8f', '#ff9bb8'], '#ffffff', '#3a0ca3', '#22075e', '#ffe45e', '#ffffff'), P(['#19c3b2', '#19c3b2', '#8ef0df'], '#ffef9f', '#ff6b35', '#133c55', '#fff8d6', '#ffffff')],
  romance:   [P(['#6b2d5c', '#f0719b', '#ffd6b8'], '#c65f86', '#7d3560', '#321330', '#fff0dd', '#fff4ec'), P(['#f8b9a0', '#ffd9c2', '#fff3e4'], '#e89a93', '#b65a6d', '#5d2340', '#ff7f6b', '#8a1f3d')],
  thriller:  [P(['#e4e0d5', '#e4e0d5', '#cfcabb'], '#a9a596', '#4a4a48', '#111111', '#d62a1e', '#111111'), P(['#04151f', '#0f3d52', '#6fa3ad'], '#1d5266', '#0a2635', '#020a10', '#e9f4ef', '#f2f7f5')],
  drama:     [P(['#2d4356', '#8a9ea7', '#f3d9b1'], '#75848c', '#3d4c57', '#16202a', '#fff3dc', '#fffaf0'), P(['#c9a27a', '#ead2ac', '#fbf1dc'], '#b98e63', '#7a5538', '#2e1c12', '#fffaf0', '#2e1c12')],
  western:   [P(['#7a1d12', '#dd5b1f', '#ffc85c'], '#b0401a', '#6a1e10', '#210806', '#fff0b5', '#ffe9b0'), P(['#e9c78b', '#f0d9a7', '#f9ecc9'], '#c98d4e', '#86421f', '#2f130a', '#c8371b', '#5a1a0c')],
  musical:   [P(['#2a0730', '#a3155f', '#ff9a4d'], '#7d1657', '#420a3f', '#14021a', '#ffe58a', '#ffe9a8'), P(['#041f4a', '#1650a8', '#ffcf5c'], '#1c4c98', '#0a2a66', '#020d26', '#fff3bd', '#fff0b8')],
};
const FONT = { action: 'Anton', adventure: 'Rye', scifi: 'Orbitron', fantasy: 'Cinzel', animation: 'Bangers', horror: 'Creepster', comedy: 'Bangers', romance: 'Lobster', thriller: 'Special Elite', drama: 'Playfair', western: 'Rye', musical: 'Limelight' };
const UPPER = new Set(['action', 'scifi', 'fantasy', 'thriller', 'western', 'horror', 'animation', 'comedy', 'adventure', 'musical']);
FONT.adventure = 'Anton';
const TAG = {
  action: ['No backup. No mercy. No brakes.', 'This time, they picked the wrong night.'], adventure: ['Some maps should stay folded.', 'Fortune favors the lost.'], scifi: ['The signal was never meant for us.', 'Tomorrow has already happened.'], fantasy: ['Every crown has its curse.', 'The old magic is waking.'],
  animation: ['Small hero. Huge mess.', 'Big adventures come in tiny sizes.'], horror: ['It remembers you.', 'Don’t look behind the door.'], comedy: ['What could go wrong? Yes.', 'They had one job.'], romance: ['Some goodbyes take a lifetime.', 'Love never checks the calendar.'],
  thriller: ['Everyone is lying.', 'The truth has a body count.'], drama: ['Home is the hardest place to go.', 'Some things can’t stay buried.'], western: ['The law stops at the river.', 'Every debt comes due at sundown.'], musical: ['Life’s too short to miss a beat.', 'One night. One stage. One chance.'],
};

const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function grad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, k]) => g.addColorStop(o, k)); return g; }
function glow(c, x, y, r, col, a = 0.8) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(col, a)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
function ridge(c, W, H, y, amp, r, col, sharp = 1, step = 40) {
  c.fillStyle = col; c.beginPath(); c.moveTo(0, H); let x = 0; const ph = r() * 9, ph2 = r() * 9;
  c.lineTo(0, y); while (x <= W + step) { const n = Math.sin(x / W * 5 + ph) * 0.5 + Math.sin(x / W * 11 + ph2) * 0.3 + (r() - 0.5) * sharp; c.lineTo(x, y - n * amp); x += step * (0.6 + r() * 0.8); }
  c.lineTo(W, H); c.closePath(); c.fill();
}
function tower(c, x, y, w, h, r, lit, col) {
  c.fillStyle = col; c.fillRect(x, y - h, w, h + 4);
  const t = r(); if (t < 0.25) { c.fillRect(x + w * 0.25, y - h - w * 0.5, w * 0.5, w * 0.5); c.fillRect(x + w * 0.48, y - h - w * 1.3, w * 0.05 + 1, w); } else if (t < 0.4) { c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w / 2, y - h - w); c.lineTo(x + w, y - h); c.fill(); }
  if (lit) for (let i = 4; i < h - 6; i += 9) for (let j = 4; j < w - 5; j += 8) if (r() < 0.32) { c.fillStyle = hexA(lit, 0.35 + r() * 0.6); c.fillRect(x + j, y - h + i, 3.5, 5); }
}
const pine = (c, x, y, h) => { for (let i = 0; i < 4; i++) { const t = i / 4; c.beginPath(); c.moveTo(x, y - h + h * t * 0.7); c.lineTo(x + h * (0.1 + t * 0.14), y - h + h * (t * 0.7 + 0.33)); c.lineTo(x - h * (0.1 + t * 0.14), y - h + h * (t * 0.7 + 0.33)); c.fill(); } c.fillRect(x - h * 0.02, y - h * 0.1, h * 0.04, h * 0.12); };
export function palm(c, x, y, h, lean = 0.1) {
  c.lineWidth = h * 0.035; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); const tx = x + h * lean, ty = y - h; c.quadraticCurveTo(x + h * lean * 0.1, y - h * 0.6, tx, ty); c.stroke();
  for (let i = 0; i < 9; i++) { const a = -Math.PI * (i / 8), l = h * 0.32; const ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l * 0.45 + l * 0.38; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * l * 0.6, ty + Math.sin(a) * l * 0.95 - l * 0.12, ex, ey); c.quadraticCurveTo(tx + Math.cos(a) * l * 0.5, ty + Math.sin(a) * l * 0.55, tx, ty); c.fill(); }
}

/** Paints a location. hy is the horizon as a fraction of height. */
export function scenery(c, scene, W, H, p, r, { hy = 0.66, sun = true, stars } = {}) {
  const Y = H * hy, u = W / 600;
  c.fillStyle = grad(c, 0, 0, 0, Y, [[0, p.sky[0]], [0.55, p.sky[1]], [1, p.sky[2]]]); c.fillRect(0, 0, W, H);
  if (stars) for (let i = 0; i < 150; i++) { c.fillStyle = hexA('#ffffff', r() * 0.8); const s = r() * 2.2 * u; c.fillRect(r() * W, r() * Y * 0.8, s, s); }
  if (sun) { const sx = W * r.range(0.3, 0.7), sy = Y - H * r.range(0.08, 0.2), sr = W * r.range(0.13, 0.22); glow(c, sx, sy, sr * 3, p.sun, 0.55); c.fillStyle = p.sun; c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill(); }
  // cloud streaks
  for (let i = 0; i < 7; i++) { c.fillStyle = hexA(p.sky[2], 0.1 + r() * 0.16); const y = Y * r.range(0.25, 0.9); c.beginPath(); c.ellipse(r() * W, y, W * r.range(0.15, 0.4), H * r.range(0.004, 0.014), 0, 0, 7); c.fill(); }
  const haze = () => { c.fillStyle = grad(c, 0, Y - H * 0.18, 0, Y + 6, [[0, hexA(p.sky[2], 0)], [1, hexA(p.sky[2], 0.45)]]); c.fillRect(0, Y - H * 0.18, W, H * 0.18 + 6); };
  if (scene === 'city' || scene === 'neon') {
    for (let x = -10; x < W;) { const w = r.range(24, 52) * u; tower(c, x, Y, w, H * r.range(0.1, 0.26), r, null, p.far); x += w + 1; } haze();
    for (let x = -10; x < W;) { const w = r.range(34, 72) * u; tower(c, x, Y + H * 0.03, w, H * r.range(0.08, 0.3), r, scene === 'neon' ? r.pick([p.sun, '#ff4fa0', '#4ff0ff']) : p.sun, p.mid); if (scene === 'neon' && r() < 0.5) { c.fillStyle = r.pick(['#ff4fa0', '#4ff0ff', p.sun]); c.fillRect(x + w * 0.4, Y - H * r.range(0.04, 0.16), w * 0.16, H * 0.09); } x += w + r() * 6; }
    c.fillStyle = grad(c, 0, Y, 0, H, [[0, p.mid], [0.4, p.near], [1, p.near]]); c.fillRect(0, Y + H * 0.03, W, H);
    for (let i = 0; i < 26; i++) { c.fillStyle = hexA(scene === 'neon' ? r.pick(['#ff4fa0', '#4ff0ff', p.sun]) : p.sun, 0.05 + r() * 0.14); c.fillRect(r() * W, Y + H * r.range(0.035, 0.24), W * r.range(0.02, 0.14), 2 * u); }
  } else if (scene === 'paris') {
    ridge(c, W, H, Y - H * 0.03, H * 0.02, r, p.far, 0.3); haze();
    const x = W * r.pick([0.27, 0.73]), h = H * 0.34; c.fillStyle = p.mid; c.beginPath(); c.moveTo(x - 1.5 * u, Y - h); c.quadraticCurveTo(x - h * 0.035, Y - h * 0.4, x - h * 0.19, Y); c.lineTo(x - h * 0.11, Y); c.quadraticCurveTo(x, Y - h * 0.3, x + h * 0.11, Y); c.lineTo(x + h * 0.19, Y); c.quadraticCurveTo(x + h * 0.035, Y - h * 0.4, x + 1.5 * u, Y - h); c.fill(); for (const [t, w] of [[0.32, 0.115], [0.58, 0.06]]) c.fillRect(x - h * w, Y - h * t, h * w * 2, h * 0.022);
    for (let q = -10; q < W;) { const w = r.range(40, 80) * u, h2 = H * r.range(0.05, 0.09); c.fillStyle = p.near; c.fillRect(q, Y - h2 + 12, w, h2 + 10); c.beginPath(); c.moveTo(q, Y - h2 + 13); c.lineTo(q + w * 0.12, Y - h2 - 8 * u); c.lineTo(q + w * 0.88, Y - h2 - 8 * u); c.lineTo(q + w, Y - h2 + 13); c.fill(); for (let j = 8; j < w - 6; j += 13 * u) if (r() < 0.6) { c.fillStyle = hexA(p.sun, 0.8); c.fillRect(q + j, Y - h2 + 22, 4 * u, 8 * u); } q += w; }
    c.fillStyle = p.near; c.fillRect(0, Y + 8, W, H);
  } else if (scene === 'forest') {
    ridge(c, W, H, Y - H * 0.1, H * 0.06, r, p.far, 0.5); haze();
    for (const [col, y, a, b, n] of [[p.mid, 0, 0.1, 0.2, 26], [p.near, 0.05, 0.14, 0.34, 17]]) { c.fillStyle = col; for (let i = 0; i < n; i++) pine(c, r() * W, Y + H * y + 4, H * r.range(a, b)); c.fillRect(0, Y + H * y, W, H); if (y === 0) haze(); }
  } else if (scene === 'castle') {
    ridge(c, W, H, Y - H * 0.05, H * 0.07, r, p.far, 0.7); haze();
    const x = W * r.range(0.3, 0.6), s = W * 0.05; ridge(c, W, H, Y - H * 0.01, H * 0.03, r, p.mid, 0.3); c.fillStyle = p.mid;
    for (const [dx, h] of [[-2.6, 2.6], [-1.6, 4.4], [-0.6, 3.4], [0.4, 6.2], [1.5, 3.8], [2.5, 2.8]]) { const X = x + dx * s, h2 = h * s; c.fillStyle = p.mid; c.fillRect(X, Y - h2, s * 0.85, h2 + 20); c.beginPath(); c.moveTo(X - s * 0.12, Y - h2); c.lineTo(X + s * 0.42, Y - h2 - s * 1.7); c.lineTo(X + s * 0.97, Y - h2); c.fill(); c.fillStyle = hexA(p.sun, 0.85); if (r() < 0.8) c.fillRect(X + s * 0.32, Y - h2 + s * 0.6, s * 0.18, s * 0.4); }
    ridge(c, W, H, Y + H * 0.05, H * 0.03, r, p.near, 0.4);
  } else if (scene === 'ice' || scene === 'mountain') {
    const sh = scene === 'ice' ? 1.3 : 1; 
    for (const [col, y, h, n] of [[p.far, 0, 0.3, 5], [p.mid, 0.02, 0.2, 6]]) { for (let i = 0; i < n; i++) { const x = W * (i + r()) / n, hh = H * h * r.range(0.55, 1) * sh, w = hh * r.range(0.6, 0.95); c.fillStyle = col; c.beginPath(); c.moveTo(x - w, Y + H * y + 8); c.lineTo(x - w * 0.35, Y - hh * 0.62); c.lineTo(x, Y - hh); c.lineTo(x + w * 0.4, Y - hh * 0.5); c.lineTo(x + w, Y + H * y + 8); c.fill(); c.fillStyle = hexA(p.sun, col === p.far ? 0.5 : 0.28); c.beginPath(); c.moveTo(x, Y - hh); c.lineTo(x + w * 0.4, Y - hh * 0.5); c.lineTo(x + w * 0.14, Y - hh * 0.62); c.lineTo(x + w * 0.05, Y - hh * 0.5); c.lineTo(x - w * 0.12, Y - hh * 0.72); c.fill(); } haze(); }
    if (scene === 'ice') { c.fillStyle = grad(c, 0, Y, 0, H, [[0, p.sky[2]], [0.25, p.mid], [1, p.near]]); c.fillRect(0, Y, W, H); for (let i = 0; i < 9; i++) { c.fillStyle = hexA(p.sun, 0.3); const x = r() * W, y = Y + H * r.range(0.02, 0.2); c.beginPath(); c.moveTo(x, y); c.lineTo(x + W * 0.12, y - 5); c.lineTo(x + W * 0.17, y + 4); c.lineTo(x + W * 0.04, y + 9); c.fill(); } } else ridge(c, W, H, Y + H * 0.03, H * 0.03, r, p.near, 0.4);
  } else if (scene === 'desert') {
    for (const [col, y, a] of [[p.far, -0.02, 0.035], [p.mid, 0.04, 0.045], [p.near, 0.13, 0.05]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); const ph = r() * 6; for (let x = 0; x <= W; x += 6) c.lineTo(x, Y + H * y - Math.abs(Math.sin(x / W * 4 + ph)) * H * a * 1.6); c.lineTo(W, H); c.fill(); if (col === p.far) { haze(); if (r() < 0.6) { const x = W * r.range(0.15, 0.85); c.fillStyle = p.mid; c.beginPath(); c.moveTo(x, Y - H * 0.16); c.lineTo(x + W * 0.2, Y + 20); c.lineTo(x - W * 0.2, Y + 20); c.fill(); c.fillStyle = hexA(p.sun, 0.22); c.beginPath(); c.moveTo(x, Y - H * 0.16); c.lineTo(x + W * 0.2, Y + 20); c.lineTo(x + W * 0.04, Y + 20); c.fill(); } } }
  } else if (scene === 'mesa') {
    for (const [col, y, n, h] of [[p.far, 0, 3, 0.17], [p.mid, 0.03, 2, 0.21]]) { c.fillStyle = col; c.fillRect(0, Y + H * y, W, H); for (let i = 0; i < n; i++) { const x = W * (i + r.range(0.1, 0.8)) / n, w = W * r.range(0.05, 0.13), hh = H * h * r.range(0.6, 1); c.beginPath(); c.moveTo(x - w * 1.9, Y + H * y + 2); c.lineTo(x - w * 1.05, Y - hh * 0.35); c.lineTo(x - w, Y - hh); c.lineTo(x + w * 0.9, Y - hh * 0.97); c.lineTo(x + w * 1.05, Y - hh * 0.35); c.lineTo(x + w * 2, Y + H * y + 2); c.fill(); } haze(); }
    c.fillStyle = p.near; c.fillRect(0, Y + H * 0.08, W, H); for (let i = 0; i < 3; i++) { const x = W * r(), y = Y + H * 0.09, h = H * r.range(0.05, 0.1), w = h * 0.16; c.fillRect(x, y - h, w, h); c.fillRect(x - w * 1.6, y - h * 0.66, w * 1.7, w * 0.8); c.fillRect(x - w * 1.6, y - h * 0.86, w * 0.8, h * 0.25); c.fillRect(x + w * 0.9, y - h * 0.5, w * 1.7, w * 0.8); c.fillRect(x + w * 1.8, y - h * 0.75, w * 0.8, h * 0.3); }
  } else if (scene === 'sea') {
    c.fillStyle = grad(c, 0, Y, 0, H, [[0, p.sky[2]], [0.12, p.far], [0.5, p.mid], [1, p.near]]); c.fillRect(0, Y, W, H);
    for (let i = 0; i < 60; i++) { const t = r(); c.fillStyle = hexA(p.sun, 0.12 + r() * 0.3); c.fillRect(W * (0.5 + (r() - 0.5) * (0.4 + t)), Y + t * t * (H - Y), W * r.range(0.02, 0.1), (1 + t * 3) * u); }
    c.fillStyle = c.strokeStyle = p.near; c.beginPath(); c.ellipse(W * 0.95, Y + H * 0.02, W * 0.3, H * 0.03, 0, 0, 7); c.fill(); palm(c, W * 0.86, Y, H * 0.22, -0.15); palm(c, W * 0.95, Y, H * 0.17, 0.12);
  } else { // stage
    c.fillStyle = p.mid; c.fillRect(0, 0, W, H); for (let i = 0; i < 12; i++) { const x = W * i / 12; c.fillStyle = grad(c, x, 0, x + W / 12, 0, [[0, p.near], [0.5, p.far], [1, p.near]]); c.fillRect(x, 0, W / 12 + 1, H); }
    glow(c, W / 2, H * 0.38, W * 0.62, p.sun, 0.6); c.fillStyle = grad(c, 0, Y, 0, H, [[0, p.mid], [1, p.near]]); c.fillRect(0, Y + H * 0.05, W, H); c.fillStyle = hexA(p.sun, 0.55); c.beginPath(); c.ellipse(W / 2, Y + H * 0.12, W * 0.36, H * 0.035, 0, 0, 7); c.fill();
  }
}

/* ---------- people as shapes ---------- */
function profile(c, x, y, s, flip, hair) { // head and shoulders facing right, in a box s wide and 1.25s tall
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.beginPath();
  c.moveTo(-0.12, 1.3); c.bezierCurveTo(-0.1, 1.1, 0.1, 1.05, 0.17, 0.98); c.bezierCurveTo(0.22, 0.88, 0.2, 0.8, 0.13, 0.7); c.bezierCurveTo(-0.02, 0.5, 0, 0.03, 0.42, 0); c.bezierCurveTo(0.62, -0.01, 0.76, 0.1, 0.785, 0.27);
  c.bezierCurveTo(0.79, 0.33, 0.8, 0.35, 0.785, 0.39); c.bezierCurveTo(0.79, 0.44, 0.86, 0.5, 0.895, 0.555); c.bezierCurveTo(0.9, 0.59, 0.85, 0.595, 0.825, 0.605); c.bezierCurveTo(0.825, 0.625, 0.865, 0.64, 0.855, 0.665); c.bezierCurveTo(0.85, 0.68, 0.82, 0.68, 0.815, 0.685); c.bezierCurveTo(0.83, 0.695, 0.85, 0.705, 0.84, 0.73); c.bezierCurveTo(0.82, 0.75, 0.805, 0.755, 0.81, 0.78);
  c.bezierCurveTo(0.835, 0.84, 0.79, 0.89, 0.72, 0.89); c.bezierCurveTo(0.64, 0.885, 0.6, 0.88, 0.565, 0.87); c.bezierCurveTo(0.54, 0.95, 0.56, 1.02, 0.66, 1.07); c.bezierCurveTo(0.85, 1.13, 0.95, 1.2, 0.98, 1.3); c.closePath();
  if (hair === 'long') { c.moveTo(0.5, -0.03); c.lineTo(0.3, 0.3); c.lineTo(0.22, 1.1); c.lineTo(-0.1, 1.2); c.bezierCurveTo(-0.2, 1.1, -0.14, 1, -0.12, 0.8); c.bezierCurveTo(-0.1, 0.5, -0.15, -0.08, 0.5, -0.03); c.closePath(); }
  if (hair === 'bun') { c.moveTo(0.12, 0.14); c.arc(0.0, 0.14, 0.13, 0, 7); }
  if (hair === 'hat') { c.moveTo(-0.16, 0.2); c.bezierCurveTo(-0.1, 0.16, 0, 0.16, 0.06, 0.13); c.lineTo(0.16, -0.12); c.bezierCurveTo(0.42, -0.1, 0.5, -0.2, 0.72, -0.13); c.lineTo(0.78, 0.13); c.bezierCurveTo(0.83, 0.17, 0.9, 0.18, 1.02, 0.15); c.lineTo(1.06, 0.2); c.bezierCurveTo(0.7, 0.28, 0.2, 0.3, -0.16, 0.2); c.closePath(); }
  c.restore();
}
function figure(c, x, y, h, col, { coat, dress, hat, prop, wide = 1, stride } = {}) { // standing, feet at y
  const u = h / 100; c.save(); c.translate(x, y); c.scale(u, u); c.fillStyle = c.strokeStyle = col;
  c.beginPath(); c.ellipse(0, -92, 6, 7.5, 0, 0, 7); c.fill(); c.fillRect(-2.5, -87, 5, 7);
  c.beginPath(); c.moveTo(-3, -83); c.quadraticCurveTo(-14 * wide, -81, -14.5 * wide, -73); c.lineTo(-17 * wide, -47); c.lineTo(-12.5 * wide, -46); c.lineTo(-10 * wide, -66); c.lineTo(-8.5, -45); c.lineTo(8.5, -45); c.lineTo(10 * wide, -66); c.lineTo(12.5 * wide, -46); c.lineTo(17 * wide, -47); c.lineTo(14.5 * wide, -73); c.quadraticCurveTo(14 * wide, -81, 3, -83); c.fill();
  if (dress) { c.beginPath(); c.moveTo(-6, -56); c.quadraticCurveTo(-10, -35, -20, -3); c.quadraticCurveTo(0, 2, 20, -3); c.quadraticCurveTo(10, -35, 6, -56); c.fill(); }
  else { const s = stride ? 6 : 2; c.beginPath(); c.moveTo(-8.5, -48); c.lineTo(-8 - s, 0); c.lineTo(-2 - s, 0); c.lineTo(0, -38); c.lineTo(2 + s, 0); c.lineTo(8 + s, 0); c.lineTo(8.5, -48); c.fill(); if (coat) { c.beginPath(); c.moveTo(-9, -66); c.quadraticCurveTo(-13, -30, -17, -12); c.lineTo(-3, -15); c.lineTo(0, -40); c.lineTo(4, -14); c.lineTo(16, -10); c.quadraticCurveTo(12, -34, 9, -66); c.fill(); } }
  if (hat) { c.beginPath(); c.ellipse(0, -96, 13, 2.4, 0, 0, 7); c.fill(); c.fillRect(-6, -104, 12, 8); }
  c.lineWidth = 2; if (prop === 'sword') { c.beginPath(); c.moveTo(15, -48); c.lineTo(27, -4); c.moveTo(10, -44); c.lineTo(20, -50); c.stroke(); } if (prop === 'staff') { c.beginPath(); c.moveTo(18, 0); c.lineTo(17, -106); c.stroke(); c.beginPath(); c.arc(17, -108, 4, 0, 7); c.fill(); } if (prop === 'rifle') { c.beginPath(); c.lineWidth = 2.6; c.moveTo(-15, -46); c.lineTo(20, -60); c.stroke(); } if (prop === 'mic') { c.beginPath(); c.lineWidth = 1.4; c.moveTo(12, 0); c.lineTo(12, -80); c.stroke(); c.beginPath(); c.arc(11, -82, 3, 0, 7); c.fill(); } if (prop === 'case') c.fillRect(11, -48, 13, 10);
  c.restore();
}
const COSTUME = {
  action: [{ prop: 'rifle', wide: 1.1 }, { stride: 1 }, { coat: 1, stride: 1 }], adventure: [{ hat: 1, coat: 1 }, { prop: 'staff', stride: 1 }], scifi: [{ wide: 1.25 }, { coat: 1, wide: 1.1 }], fantasy: [{ coat: 1, prop: 'sword' }, { dress: 1, prop: 'staff' }], animation: [{ wide: 1.3 }], horror: [{ dress: 1 }, {}], comedy: [{ prop: 'case' }, { stride: 1 }],
  romance: [{ dress: 1 }, { coat: 1 }], thriller: [{ coat: 1, hat: 1 }, { coat: 1, prop: 'case' }], drama: [{ coat: 1 }, {}], western: [{ hat: 1, coat: 1, prop: 'rifle' }, { hat: 1, dress: 1 }], musical: [{ dress: 1, prop: 'mic' }, { hat: 1, stride: 1 }],
};

/* ---------- single-object posters ---------- */
const MOTIF = {
  duck(c, p) { c.fillStyle = p.far; c.beginPath(); c.moveTo(-95, 10); c.quadraticCurveTo(-120, -45, -125, -20); c.quadraticCurveTo(-140, 95, 0, 95); c.quadraticCurveTo(110, 95, 95, 5); c.quadraticCurveTo(60, 0, 30, 10); c.fill(); c.beginPath(); c.arc(45, -50, 58, 0, 7); c.fill(); c.fillStyle = p.mid; c.beginPath(); c.moveTo(95, -60); c.quadraticCurveTo(150, -55, 145, -38); c.quadraticCurveTo(120, -22, 92, -35); c.fill(); c.fillStyle = p.near; c.beginPath(); c.arc(62, -66, 8, 0, 7); c.fill(); c.strokeStyle = p.near; c.lineWidth = 7; c.beginPath(); c.arc(-25, 25, 45, 0.3, 2.6); c.stroke(); c.fillStyle = p.near; c.fillRect(5, -122, 80, 12); c.fillRect(20, -172, 50, 52); },
  glasses(c, p) { c.strokeStyle = p.near; c.lineWidth = 17; for (const x of [-72, 72]) { c.fillStyle = p.sun; c.beginPath(); c.arc(x, -40, 54, 0, 7); c.fill(); c.stroke(); c.fillStyle = p.near; c.beginPath(); c.arc(x + 14, -30, 15, 0, 7); c.fill(); } c.beginPath(); c.arc(0, -42, 18, Math.PI, 0); c.stroke(); c.fillStyle = p.far; c.beginPath(); c.ellipse(0, 22, 32, 40, 0, 0, 7); c.fill(); c.fillStyle = p.near; c.beginPath(); c.moveTo(0, 58); c.bezierCurveTo(40, 30, 90, 60, 128, 45); c.bezierCurveTo(110, 115, 40, 110, 0, 82); c.bezierCurveTo(-40, 110, -110, 115, -128, 45); c.bezierCurveTo(-90, 60, -40, 30, 0, 58); c.fill(); for (const x of [-72, 72]) { c.save(); c.translate(x, -122); c.rotate(x > 0 ? 0.18 : -0.3); c.fillRect(-48, -10, 96, 20); c.restore(); } },
  robot(c, p) { c.fillStyle = p.mid; rr(c, -90, 45, 180, 120, 34); rr(c, -130, 60, 34, 90, 17); rr(c, 96, 40, 34, 90, 17); c.fillStyle = p.sun; rr(c, -110, -120, 220, 150, 46); c.fillStyle = p.near; rr(c, -88, -94, 176, 96, 32); for (const x of [-42, 42]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, -48, 27, 0, 7); c.fill(); c.fillStyle = p.near; c.beginPath(); c.arc(x + 6, -44, 12, 0, 7); c.fill(); } c.strokeStyle = p.near; c.lineWidth = 8; c.beginPath(); c.moveTo(0, -120); c.lineTo(0, -160); c.stroke(); c.fillStyle = p.far; c.beginPath(); c.arc(0, -168, 16, 0, 7); c.fill(); c.fillStyle = p.sun; c.beginPath(); c.arc(0, 100, 20, 0, 7); c.fill(); },
  critter(c, p) { c.fillStyle = p.mid; c.beginPath(); c.moveTo(-120, 150); c.bezierCurveTo(-150, -60, -95, -120, 0, -120); c.bezierCurveTo(95, -120, 150, -60, 120, 150); for (let i = 5; i > -5; i--) c.quadraticCurveTo(i * 24 - 12, 185, i * 24 - 24, 150); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 40, -110); c.quadraticCurveTo(s * 80, -200, s * 110, -160); c.quadraticCurveTo(s * 105, -110, s * 88, -85); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -30, 52, 0, 7); c.fill(); c.fillStyle = p.near; c.beginPath(); c.arc(12, -24, 24, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(20, -33, 8, 0, 7); c.fill(); c.fillStyle = p.near; c.beginPath(); c.arc(0, 55, 52, 0, Math.PI); c.fill(); c.fillStyle = '#fff'; for (const x of [-30, 14]) { c.beginPath(); c.moveTo(x, 55); c.lineTo(x + 20, 55); c.lineTo(x + 10, 76); c.fill(); } },
  heart(c, p) { c.fillStyle = p.sun; const h = () => { c.beginPath(); c.moveTo(0, 140); c.bezierCurveTo(-190, 10, -160, -140, -70, -140); c.bezierCurveTo(-20, -140, 0, -105, 0, -80); c.bezierCurveTo(0, -105, 20, -140, 70, -140); c.bezierCurveTo(160, -140, 190, 10, 0, 140); }; h(); c.fill(); c.save(); c.clip(); c.fillStyle = p.mid; profile(c, -170, -120, 178, false, 'bun'); c.fill(); c.fillStyle = p.near; profile(c, 170, -120, 178, true); c.fill(); c.restore(); },
  eye(c, p) { c.fillStyle = p.near; c.beginPath(); c.moveTo(-200, 0); c.quadraticCurveTo(0, -170, 200, 0); c.quadraticCurveTo(0, 170, -200, 0); c.fill(); c.fillStyle = p.sky[2]; c.beginPath(); c.moveTo(-172, 0); c.quadraticCurveTo(0, -132, 172, 0); c.quadraticCurveTo(0, 132, -172, 0); c.fill(); c.fillStyle = p.sun; c.beginPath(); c.arc(0, 0, 64, 0, 7); c.fill(); c.fillStyle = p.near; c.beginPath(); c.arc(0, 0, 40, 0, 7); c.fill(); figure(c, 0, 34, 66, p.sky[2], { coat: 1, hat: 1 }); },
  keyhole(c, p) { c.fillStyle = p.near; c.fillRect(-150, -210, 300, 430); c.fillStyle = p.sun; c.beginPath(); c.arc(0, -60, 78, 0.9, 2.24, true); c.lineTo(-85, 170); c.lineTo(85, 170); c.closePath(); c.fill(); figure(c, 0, 170, 190, p.near, { coat: 1 }); },
  badge(c, p) { c.save(); c.fillStyle = p.sun; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, R = i % 2 ? 72 : 168; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.fill(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; c.beginPath(); c.arc(Math.cos(a) * 172, Math.sin(a) * 172, 17, 0, 7); c.fill(); } c.strokeStyle = p.near; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 52, 0, 7); c.stroke(); c.fillStyle = p.near; for (const [x, y, R] of [[28, -22, 15], [-40, 40, 12]]) { c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); for (let i = 0; i < 7; i++) { c.beginPath(); c.lineWidth = 3; c.moveTo(x, y); c.lineTo(x + Math.cos(i * 0.9) * R * 2.1, y + Math.sin(i * 0.9) * R * 2.1); c.stroke(); } } c.restore(); },
  mic(c, p) { for (let i = 0; i < 24; i++) { c.fillStyle = hexA(p.sun, i % 2 ? 0.28 : 0.08); c.beginPath(); c.moveTo(0, -40); c.arc(0, -40, 520, i * Math.PI / 12, (i + 1) * Math.PI / 12); c.fill(); } c.fillStyle = p.near; c.fillRect(-9, 60, 18, 300); rr(c, -78, -170, 156, 230, 70); c.fillStyle = p.sun; for (let i = 0; i < 6; i++) rr(c, -58, -140 + i * 28, 116, 13, 6); c.fillStyle = p.near; c.fillRect(-10, -160, 20, 200); },
  tree(c, p, r) { c.strokeStyle = p.near; c.lineCap = 'round'; const b = (x, y, a, l, w) => { if (w < 1) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); b(X, Y, a - r.range(0.2, 0.55), l * r.range(0.7, 0.86), w * 0.66); b(X, Y, a + r.range(0.2, 0.55), l * r.range(0.7, 0.86), w * 0.66); }; b(0, 190, -Math.PI / 2, 88, 22); c.fillStyle = p.near; c.beginPath(); c.ellipse(0, 200, 260, 24, 0, 0, 7); c.fill(); figure(c, 95, 188, 74, p.near, { coat: 1 }); },
  door(c, p) { c.fillStyle = p.sun; glow(c, 0, 0, 330, p.sky[2], 0.9); c.fillStyle = p.sky[2]; c.beginPath(); c.moveTo(-70, -190); c.lineTo(70, -190); c.lineTo(70, 200); c.lineTo(240, 420); c.lineTo(-240, 420); c.lineTo(-70, 200); c.fill(); figure(c, 0, 205, 250, p.near, { dress: 1 }); c.fillStyle = p.near; c.beginPath(); c.moveTo(70, -190); c.lineTo(140, -225); c.lineTo(140, 270); c.lineTo(70, 200); c.fill(); },
  hand(c, p) { glow(c, 0, 0, 300, p.sky[2], 0.8); c.fillStyle = p.near; c.strokeStyle = p.near; c.lineCap = 'round'; c.beginPath(); c.ellipse(0, 110, 66, 80, 0, 0, 7); c.fill(); c.fillRect(-44, 140, 88, 320); for (const [a, l, w] of [[-2.3, 175, 26], [-1.85, 260, 27], [-1.55, 280, 27], [-1.25, 255, 26], [-0.7, 170, 28]]) { const mx = Math.cos(a) * l * 0.55, my = 95 + Math.sin(a) * l * 0.55; c.lineWidth = w; c.beginPath(); c.moveTo(Math.cos(a) * 30, 100 + Math.sin(a) * 30); c.lineTo(mx, my); c.lineTo(mx + Math.cos(a + 0.14) * l * 0.42, my + Math.sin(a + 0.14) * l * 0.42); c.stroke(); } },
  planet(c, p) { glow(c, 0, 0, 330, p.sun, 0.35); c.fillStyle = grad(c, -150, -150, 150, 150, [[0, p.sun], [0.5, p.sky[2]], [1, p.near]]); c.beginPath(); c.arc(0, 0, 165, 0, 7); c.fill(); c.strokeStyle = p.sun; for (const [w, k] of [[15, 1], [5, 1.12], [2.5, 1.2]]) { c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, 275 * k, 62 * k, -0.32, -0.35, Math.PI + 0.35); c.stroke(); } c.save(); c.translate(120, 165); c.rotate(0.6); c.fillStyle = p.ink; c.beginPath(); c.moveTo(0, -48); c.quadraticCurveTo(18, -20, 13, 20); c.lineTo(24, 34); c.lineTo(-24, 34); c.lineTo(-13, 20); c.quadraticCurveTo(-18, -20, 0, -48); c.fill(); c.restore(); },
  blade(c, p) { glow(c, 0, 0, 320, p.sun, 0.6); c.fillStyle = grad(c, -30, 0, 30, 0, [[0, p.sun], [0.5, p.sun], [0.51, p.far], [1, p.far]]); c.beginPath(); c.moveTo(0, 270); c.lineTo(-29, 220); c.lineTo(-24, -105); c.lineTo(24, -105); c.lineTo(29, 220); c.fill(); c.fillStyle = p.near; rr(c, -98, -128, 196, 26, 12); c.fillRect(-12, -215, 24, 90); c.beginPath(); c.arc(0, -228, 24, 0, 7); c.fill(); c.fillStyle = p.sun; c.beginPath(); c.arc(0, -115, 11, 0, 7); c.fill(); },
};
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
// Which compositions suit which genre. 'hero', 'twins', 'faces', 'inside', 'slices' or a motif name.
const LAYOUT = {
  action: ['hero', 'slices', 'inside'], adventure: ['hero', 'hero', 'inside'], scifi: ['planet', 'hero', 'inside'], fantasy: ['blade', 'hero', 'inside'], animation: ['robot', 'critter'], horror: ['door', 'hand', 'hero'], comedy: ['duck', 'glasses', 'slices'],
  romance: ['faces', 'twins', 'heart'], thriller: ['eye', 'keyhole', 'inside'], drama: ['tree', 'inside', 'faces'], western: ['badge', 'hero', 'inside'], musical: ['mic', 'twins'],
};

function fitTitle(c, text, font, maxW, maxH, max) {
  const words = text.split(' '); let best = null;
  for (let n = 1; n <= Math.min(4, words.length); n++) {
    const lines = []; let rest = [...words]; const tgt = text.length / n;
    for (let i = 0; i < n; i++) { let l = rest.shift() || ''; while (rest.length > n - i - 1 && (l + ' ' + rest[0]).length <= tgt + 2) l += ' ' + rest.shift(); if (i === n - 1) l = [l, ...rest].join(' ').trim(); if (l) lines.push(l); }
    c.font = `100px ${font}`; const w = Math.max(...lines.map((l) => c.measureText(l).width)); const s = Math.min(max, maxW / w * 100, maxH / lines.length / 1.02);
    if (!best || s > best.s * 1.08) best = { s, lines };
  }
  return best;
}
/** Text layer, also used on top of AI-painted or uploaded art so lettering is always crisp. */
function lettering(c, f, p, W, H, o) {
  const font = FONT[f.genre], up = UPPER.has(f.genre), t = up ? f.title.toUpperCase() : f.title;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const T = fitTitle(c, t, `"${font}", serif`, W * 0.86, H * 0.2, H * 0.13), total = T.s * 1.0 * T.lines.length;
  let y = o.top ? H * 0.115 : H * 0.855 - total;
  if (!o.top) { c.fillStyle = grad(c, 0, y - H * 0.08, 0, H, [[0, hexA(o.shade, 0)], [0.35, hexA(o.shade, 0.72)], [1, hexA(o.shade, 0.95)]]); c.fillRect(0, y - H * 0.08, W, H); }
  c.fillStyle = o.ink; c.font = `${T.s}px "${font}", serif`;
  if (!o.top) { c.shadowColor = hexA(o.shade, 0.8); c.shadowBlur = W * 0.02; }
  T.lines.forEach((l) => { y += T.s * 0.92; c.fillText(l, W / 2, y); y += T.s * 0.08; }); c.shadowBlur = 0;
  const foot = o.foot || o.ink;
  c.fillStyle = o.top ? o.ink : foot; c.font = `600 ${H * 0.0235}px "Barlow Condensed", sans-serif`; try { c.letterSpacing = `${W * 0.005}px`; } catch { /* older engines */ }
  const cast = f.names.cast, names = [cast[0], cast[1]].map((x) => x.toUpperCase());
  c.fillStyle = o.topInk || o.ink; c.fillText(names.join('     '), W / 2, H * 0.06, W * 0.9);
  c.fillStyle = foot; c.font = `400 ${H * 0.0205}px "Barlow Condensed", sans-serif`; c.fillText(o.tag, W / 2, o.top ? y + H * 0.032 : H * 0.888, W * 0.86); try { c.letterSpacing = '0px'; } catch { /* */ }
  c.globalAlpha = 0.85; c.font = `400 ${H * 0.0165}px "Barlow Condensed", sans-serif`;
  c.fillText(`${f.studioName}  presents  a film by ${f.names.dir}   with ${cast.slice(2).join(' and ')}`.toUpperCase(), W / 2, H * 0.922, W * 0.84); c.fillText(`written by ${f.names.writer}   directed by ${f.names.dir}`.toUpperCase(), W / 2, H * 0.942, W * 0.84); c.globalAlpha = 1;
  c.font = `600 ${H * 0.02}px "Barlow Condensed", sans-serif`; c.fillText(f.when || 'COMING SOON', W / 2, H * 0.973);
  if (f.best || f.wins || f.critics >= 85) { const lx = W * 0.5, ly = o.top ? H * 0.8 : H * 0.12; c.fillStyle = c.strokeStyle = o.topInk && !o.top ? o.topInk : foot; laurel(c, lx, ly, H * 0.035, f.best ? ['BEST PICTURE', String(f.best)] : f.wins ? [`${f.wins} AURELIA`, f.wins > 1 ? 'AWARDS' : 'AWARD'] : [`${f.critics}/100`, 'CRITICS']); }
}
function laurel(c, x, y, s, t) { for (const d of [-1, 1]) for (let i = 0; i < 7; i++) { const a = -1.1 + i * 0.36, R = s * 1.9; c.save(); c.translate(x + d * (Math.cos(a) * R * 0.55 + s * 1.5), y + Math.sin(a) * R * 0.6); c.rotate(d * (a + 1.1)); c.beginPath(); c.ellipse(0, 0, s * 0.11, s * 0.3, 0, 0, 7); c.fill(); c.restore(); } c.font = `600 ${s * 0.5}px "Barlow Condensed", sans-serif`; c.fillText(t[0], x, y - s * 0.02, s * 3.2); c.fillText(t[1], x, y + s * 0.52, s * 3); }
let noise; function grain(c, W, H) {
  if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 160; const n = noise.getContext('2d'), d = n.createImageData(160, 160), r = rng(7); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 20; } n.putImageData(d, 0, 0); }
  c.globalCompositeOperation = 'overlay'; c.fillStyle = c.createPattern(noise, 'repeat'); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  const g = c.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.5, H * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.32)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
}

/** f: film with title, genre, loc, art, names, studioName. image: optional AI or uploaded art. */
export function paintPoster(cv, f, image) {
  const W = cv.width, H = cv.height, c = cv.getContext('2d'), fam = f.family || f.art, fr = rng(fam), r = rng(f.art), p = fr.pick(PAL[f.genre]);
  const layout = fr.pick(LAYOUT[f.genre]), scene = D.LOCATIONS.find((l) => l.id === f.loc).scene, tag = r.pick(TAG[f.genre]), dark = p.near;
  c.clearRect(0, 0, W, H); c.save();
  let o = { shade: dark, ink: p.ink, foot: '#fff6ea', tag };
  const lightInk = '#fff6ea'; const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.6 + (n & 255) * 0.1) / 255; };
  if (lum(p.ink) < 0.4) o.ink = lightInk;
  o.topInk = lum(p.sky[0]) > 0.5 ? p.near : lightInk;
  if (image) {
    const s = Math.max(W / image.width, H / image.height), w = image.width * s, h = image.height * s; c.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
    c.fillStyle = grad(c, 0, 0, 0, H * 0.14, [[0, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, W, H * 0.14); o = { shade: '#080406', ink: lightInk, topInk: lightInk, foot: lightInk, tag };
  } else if (layout === 'hero') {
    const sc = scene === 'stage' && f.genre === 'horror' ? 'forest' : scene; scenery(c, sc, W, H, p, r, { hy: 0.56, stars: ['scifi', 'fantasy', 'horror'].includes(f.genre) });
    const k = r.pick(COSTUME[f.genre]), y = H * 0.7, h = H * r.range(0.24, 0.34); c.fillStyle = p.near; c.beginPath(); c.ellipse(W * 0.5, y + H * 0.06, W * 0.62, H * 0.07, 0, 0, 7); c.fill();
    if (f.genre === 'horror') { c.fillStyle = hexA(p.sun, 0.9); for (const x of [0.38, 0.62]) { c.beginPath(); c.ellipse(W * x, H * 0.25, W * 0.07, H * 0.013, x < 0.5 ? 0.28 : -0.28, 0, 7); c.fill(); } }
    figure(c, W * 0.5 - 2.5, y + 4 - 2, h * 1.012, hexA(p.sun, 0.8), k); figure(c, W * 0.5, y + 4, h, p.near, k);
    if (f.scale > 1) { figure(c, W * 0.33, y + H * 0.012, h * 0.82, p.near, COSTUME[f.genre][0]); figure(c, W * 0.67, y + H * 0.012, h * 0.82, p.near, COSTUME[f.genre].at(-1)); }
  } else if (layout === 'inside' || layout === 'faces') {
    c.fillStyle = grad(c, 0, 0, 0, H, [[0, p.sky[2]], [1, p.sun]]); c.fillRect(0, 0, W, H); o.topInk = p.near;
    const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; const t = tmp.getContext('2d'); scenery(t, scene, W, H, p, r, { hy: 0.6, stars: f.genre === 'scifi' }); figure(t, W * 0.47, H * 0.68, H * 0.13, p.near, COSTUME[f.genre][0]); t.fillStyle = grad(t, 0, 0, 0, H * 0.5, [[0, p.near], [1, hexA(p.near, 0)]]); t.fillRect(0, 0, W, H * 0.5);
    const hair = f.genre === 'western' ? 'hat' : r.pick([null, 'long', 'bun']);
    if (layout === 'inside') { const s = W * 0.82, fl = r() < 0.5; c.save(); profile(c, fl ? W * 0.92 : W * 0.08, H * (hair === 'hat' ? 0.17 : 0.11), s, fl, hair); c.clip('nonzero'); c.drawImage(tmp, 0, 0); c.restore(); }
    else { for (const [x, fl, h] of [[-0.12, false, 'bun'], [1.12, true, null]]) { c.save(); profile(c, W * x, H * (fl ? 0.12 : 0.17), W * 0.62, fl, h); c.clip('nonzero'); c.drawImage(tmp, fl ? W * 0.12 : -W * 0.12, 0); c.restore(); } }
  } else if (layout === 'twins') {
    scenery(c, scene, W, H, p, r, { hy: 0.6 }); c.fillStyle = p.near; c.beginPath(); c.ellipse(W * 0.5, H * 0.79, W * 0.7, H * 0.08, 0, 0, 7); c.fill(); figure(c, W * 0.42, H * 0.735, H * 0.34, p.near, COSTUME[f.genre][0]); figure(c, W * 0.6, H * 0.738, H * 0.36, p.near, COSTUME[f.genre][1]);
  } else if (layout === 'slices') {
    c.fillStyle = p.near; c.fillRect(0, 0, W, H); for (let i = 0; i < 3; i++) { const y = H * (0.02 + i * 0.235), h = H * 0.245; c.save(); c.beginPath(); c.moveTo(0, y + H * 0.06); c.lineTo(W, y); c.lineTo(W, y + h - H * 0.012); c.lineTo(0, y + h + H * 0.048); c.clip(); c.translate(0, y); const q = { ...p, sky: i === 1 ? [p.mid, p.far, p.sky[2]] : p.sky }; if (i % 2 && f.genre !== 'comedy') { c.fillStyle = p.sun; c.fillRect(0, 0, W, H); } else scenery(c, i ? 'city' : scene, W, H * 0.36, q, r, { hy: 0.72 }); c.fillStyle = p.near; profile(c, i % 2 ? W * 0.94 : W * 0.06, H * 0.035, H * 0.23, i % 2 === 1, [null, 'long', 'bun'][i]); c.fill(); c.restore(); }
    c.fillStyle = grad(c, 0, 0, 0, H * 0.12, [[0, p.near], [0.5, hexA(p.near, 0.85)], [1, hexA(p.near, 0)]]); c.fillRect(0, 0, W, H * 0.12); o.topInk = lightInk;
  } else {
    const dk = ['horror', 'scifi', 'musical', 'fantasy', 'western'].includes(f.genre); c.fillStyle = grad(c, 0, 0, 0, H, [[0, p.sky[0]], [0.75, dk ? p.sky[1] : p.sky[2]], [1, p.sky[dk ? 1 : 2]]]); c.fillRect(0, 0, W, H);
    if (layout === 'planet') for (let i = 0; i < 190; i++) { c.fillStyle = hexA('#ffffff', r() * 0.9); const s = r() * W * 0.005; c.fillRect(r() * W, r() * H, s, s); }
    if (f.genre === 'comedy' || f.genre === 'animation') { c.fillStyle = hexA(p.sun, 0.35); c.beginPath(); c.arc(W / 2, H * 0.44, W * 0.42, 0, 7); c.fill(); }
    if (f.genre === 'animation') { for (const [col, y] of [[p.far, 0.62], [p.mid, 0.69]]) ridge(c, W, H, H * y, H * 0.035, r, col, 0.1); }
    c.save(); c.translate(W / 2, H * 0.42); const s = W / 600 * (layout === 'eye' ? 1.18 : 1.22); c.scale(s, s); if (['duck', 'glasses', 'robot', 'critter', 'badge'].includes(layout)) c.rotate(r.range(-0.1, 0.1)); MOTIF[layout](c, p, r); c.restore();
  }
  grain(c, W, H); lettering(c, f, p, W, H, o); c.restore();
}

export function aiPrompt(f) {
  const L = D.LOCATIONS.find((l) => l.id === f.loc), mood = { action: 'explosive, high-contrast, kinetic', adventure: 'sweeping, golden, painterly', scifi: 'awe-inspiring, luminous, vast', fantasy: 'mythic, richly detailed, atmospheric', animation: 'bright, rounded 3D-cartoon characters, playful', horror: 'dread-filled, deep shadows, unsettling but not gory', comedy: 'bold flat colors, exaggerated, funny', romance: 'warm, intimate, soft light', thriller: 'cold, minimal, paranoid', drama: 'quiet, naturalistic, emotional', western: 'dusty, sun-bleached, painted', musical: 'theatrical, spotlit, glamorous' }[f.genre];
  const set = L.id === 'backlot' ? 'a stylized studio set' : `scenery inspired by ${L.name}`;
  return `Movie poster illustration for an original fictional ${D.GENRES[f.genre].name.toLowerCase()} film. Story: ${f.logline} Setting: ${set}. Mood: ${mood}. One strong focal image, cinematic lighting, professional key art, vertical 2:3 composition, calmer darker area in the lower third. Original characters only, no resemblance to real people or existing franchises. No text, letters, logos or watermarks.`;
}

/* ---------- portraits ---------- */
export function avatar(p) {
  const r = rng(p.id * 7919), skin = r.pick(['#f6d3b8', '#eebf9a', '#d79f74', '#b87a4e', '#8d5a36', '#603a22']), hair = p.age > 58 ? r.pick(['#d9d4cf', '#a9a29c']) : r.pick(['#1b1311', '#3a2116', '#6d3f1f', '#a86a2a', '#d8b064', '#8c2f1a']), bg = r.pick(['#e8604c', '#3a9a8e', '#e8a13a', '#7c5aa6', '#4a7fb5', '#c45a86']), top = r.pick(['#20131a', '#f3e6da', '#5b2333', '#24453f', '#2f3d63']);
  const hs = p.look === 'f' ? r.pick(['long', 'bob', 'bun', 'curl']) : r.pick(['short', 'side', 'bald', 'curl', 'short']), beard = p.look === 'm' && r() < 0.35, glasses = r() < (p.role === 'actor' ? 0.1 : 0.4);
  const back = { long: `<path d="M19 30Q18 8 40 8T61 30L64 66H16Z" fill="${hair}"/>`, bob: `<path d="M20 30Q18 9 40 9T60 30L61 48H19Z" fill="${hair}"/>`, bun: `<circle cx="40" cy="8" r="8" fill="${hair}"/>`, curl: `<g fill="${hair}"><circle cx="26" cy="20" r="10"/><circle cx="40" cy="14" r="11"/><circle cx="54" cy="20" r="10"/><circle cx="22" cy="31" r="7"/><circle cx="58" cy="31" r="7"/></g>` }[hs] || '';
  const fr = hs === 'bald' ? '' : hs === 'side' ? `<path d="M23 30Q22 12 42 12T57 30Q54 22 44 21 30 24 23 30Z" fill="${hair}"/>` : hs === 'short' ? `<path d="M23 31Q20 11 40 11T57 31Q55 22 50 21H30Q25 22 23 31Z" fill="${hair}"/>` : `<path d="M23 31Q22 12 40 12T57 31Q52 20 38 20 27 22 23 31Z" fill="${hair}"/>`;
  return `<svg class="ava" viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="${bg}"/>${back}<path d="M10 82Q12 62 32 59H48Q68 62 70 82Z" fill="${top}"/><path d="M33 50H47V61Q40 67 33 61Z" fill="${skin}" style="filter:brightness(.86)"/><path d="M23 30Q23 16 40 16T57 30Q58 46 49 53 40 59 31 53 22 46 23 30Z" fill="${skin}"/>${beard ? `<path d="M23 38Q24 50 31 54 40 60 49 54 56 50 57 38 54 45 48 44 40 41 32 44 26 45 23 38Z" fill="${hair}"/>` : ''}${fr}<circle cx="33" cy="35" r="1.9" fill="#1b1311"/><circle cx="47" cy="35" r="1.9" fill="#1b1311"/><path d="M29 30Q33 28 36 30M44 30Q47 28 51 30" stroke="${hair}" stroke-width="1.6" fill="none"/><path d="M35 47Q40 ${r() < 0.6 ? 51 : 47} 45 47" stroke="#7a2e22" stroke-width="1.8" fill="none" stroke-linecap="round"/>${glasses ? '<g fill="none" stroke="#1b1311" stroke-width="1.6"><circle cx="33" cy="35" r="5.5"/><circle cx="47" cy="35" r="5.5"/><path d="M38.5 35H41.5"/></g>' : ''}</svg>`;
}
