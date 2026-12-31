// The studio lot on the home screen. It is painted from the save: buildings appear as you buy them.
import { rng, palm } from './art.js';
import * as D from './data.js';
export const W = 1240, H = 430;
// Click targets, in canvas units, for the facility buttons laid over the scene.
export const SPOTS = { writers: [30, 262, 170, 120], stages: [215, 205, 460, 180], vfx: [690, 235, 150, 150], marketing: [862, 95, 110, 290], screening: [990, 220, 225, 165] };
const box = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
export function paintLot(cv, S, billboard, marquee) {
  const c = cv.getContext('2d'), r = rng(S.seed || 1), f = S.player.fac, G = 372;
  c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  let g = c.createLinearGradient(0, 0, 0, G); [[0, '#2a1a4a'], [0.4, '#8f2f63'], [0.72, '#f26a52'], [1, '#ffc27a']].forEach((s) => g.addColorStop(...s)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,240,230,${r() * 0.7})`; c.fillRect(r() * W, r() * 120, 1.6, 1.6); }
  g = c.createRadialGradient(470, 270, 10, 470, 270, 268); g.addColorStop(0, 'rgba(255,236,180,.95)'); g.addColorStop(0.2, 'rgba(255,214,140,.6)'); g.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(470, 262, 44, 0, 7); c.fill();
  for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(255,205,170,${0.12 + r() * 0.2})`; c.beginPath(); c.ellipse(r() * W, 90 + r() * 110, 90 + r() * 130, 3 + r() * 7, 0, 0, 7); c.fill(); }
  const hill = (x) => 246 - Math.sin(x / 210 - 1.75) * 42 - Math.sin(x / 71) * 5;
  // hills with the studio's name standing on them
  c.fillStyle = '#a13f5c'; c.beginPath(); c.moveTo(0, G); for (let x = 0; x <= W; x += 10) c.lineTo(x, hill(x)); c.lineTo(W, G); c.fill();
  c.fillStyle = '#7b2c4f'; c.beginPath(); c.moveTo(0, G); for (let x = 0; x <= W; x += 10) c.lineTo(x, 286 - Math.sin(x / 260 + 3.4) * 34 - Math.sin(x / 90) * 7); c.lineTo(W, G); c.fill();
  const name = S.player.name.toUpperCase().slice(0, 20); c.textAlign = 'center'; c.font = '600 34px "Barlow Condensed", sans-serif'; let x = 690 - c.measureText(name).width * 0.62; for (const ch of name) { const w = c.measureText(ch).width; const y = hill(x + w / 2) - 5 + (r() - 0.5) * 3; c.fillStyle = '#4d1838'; c.fillRect(x + w / 2 - 1, y - 2, 2, 12); c.fillStyle = '#fff1e2'; c.fillText(ch, x + w / 2, y); x += w * 1.24; }
  // skyline
  c.fillStyle = '#5c2044'; for (let q = 0; q < W; q += 14 + r() * 22) { const h = 18 + r() * 46; c.fillRect(q, 330 - h, 10 + r() * 18, h + 50); }
  box(c, 0, 326, W, 60, '#4a1838'); c.fillStyle = c.strokeStyle = '#3a1230'; [[14, 130], [205, 170], [686, 96], [848, 150], [980, 165], [1226, 190]].forEach(([q, h], i) => palm(c, q, G, h, i % 2 ? 0.07 : -0.06));
  // ground
  g = c.createLinearGradient(0, G, 0, H); g.addColorStop(0, '#6a2a3d'); g.addColorStop(1, '#2b0f1e'); c.fillStyle = g; c.fillRect(0, G, W, H - G); for (let q = 20; q < W; q += 74) box(c, q, 404, 36, 3, '#ffcf9a55');
  const empty = (x, w, label) => { c.strokeStyle = '#ffd9b577'; c.setLineDash([7, 6]); c.lineWidth = 2; c.strokeRect(x, G - 66, w, 66); c.setLineDash([]); c.fillStyle = '#ffe3c8'; c.font = '600 15px "Barlow Condensed", sans-serif'; c.fillText(label, x + w / 2, G - 28); };
  // writers' bungalow
  { const l = f.writers, w = 92 + l * 18, x = 40; box(c, x, G - 48, w, 48, '#e9b08a'); box(c, x, G - 48, w, 5, '#c98666'); c.fillStyle = '#8f3328'; c.beginPath(); c.moveTo(x - 9, G - 46); c.lineTo(x + 16, G - 78); c.lineTo(x + w - 16, G - 78); c.lineTo(x + w + 9, G - 46); c.fill(); for (let q = 12; q < w - 14; q += 27) { box(c, x + q, G - 36, 16, 17, '#ffe9a3'); box(c, x + q + 7, G - 36, 2, 17, '#8f3328'); } box(c, x + w - 24, G - 30, 14, 30, '#5c2230'); }
  // soundstages
  const n = [2, 3, 4, 6][f.stages], busy = S.projects.filter((p) => p.stage === 'shoot').length, sw = 452 / Math.max(3, n);
  for (let i = 0; i < Math.max(3, n); i++) { const x = 220 + i * sw, w = sw - 10, h = 92; if (i >= n) { empty(x, w, 'Room to grow'); continue; }
    g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#f7d0a8'); g.addColorStop(1, '#c98067'); c.fillStyle = g; c.fillRect(x, G - h, w, h); c.beginPath(); c.moveTo(x - 3, G - h + 1); c.quadraticCurveTo(x + w / 2, G - h - 44, x + w + 3, G - h + 1); c.fillStyle = '#a4503f'; c.fill(); c.strokeStyle = '#7e372f'; c.lineWidth = 1.5; for (let q = 1; q < 5; q++) { c.beginPath(); c.moveTo(x + w * q / 5, G - h); c.lineTo(x + w * q / 5, G - h - 21 + Math.abs(q - 2.5) * 5); c.stroke(); }
    box(c, x + w * 0.2, G - 52, w * 0.6, 52, i < busy ? '#ffe08a' : '#6a3036'); if (i < busy) { c.fillStyle = '#3a1230'; c.fillRect(x + w * 0.42, G - 30, 5, 30); c.beginPath(); c.arc(x + w * 0.42 + 2, G - 34, 5, 0, 7); c.fill(); c.fillRect(x + w * 0.56, G - 24, 14, 10); c.fillRect(x + w * 0.56 + 5, G - 14, 3, 14); } else for (let q = 0; q < 5; q++) box(c, x + w * 0.2, G - 50 + q * 10, w * 0.6, 1.5, '#52222c');
    c.fillStyle = '#5c2230'; c.font = `600 ${Math.min(32, w * 0.3)}px "Barlow Condensed", sans-serif`; c.fillText(i + 1, x + w / 2, G - 61); c.fillStyle = i < busy ? '#ff3b30' : '#7e372f'; c.beginPath(); c.arc(x + w - 11, G - h + 13, 5, 0, 7); c.fill(); }
  // effects house
  if (!f.vfx) empty(700, 130, 'Effects house'); else { const h = 52 + f.vfx * 16; box(c, 700, G - h, 130, h, '#3b7f7c'); box(c, 700, G - h, 130, 6, '#7fd1bf'); c.fillStyle = '#2b5f63'; c.beginPath(); c.arc(765, G - h, 22 + f.vfx * 5, Math.PI, 0); c.fill(); box(c, 712, G - h + 16, 62, 40, '#3ddc84'); c.fillStyle = '#1c4348'; c.fillRect(740, G - h + 34, 5, 22); c.beginPath(); c.arc(742, G - h + 31, 5, 0, 7); c.fill(); for (let q = 0; q < h - 24; q += 15) box(c, 786, G - h + 16 + q, 32, 7, '#d8fff0'); }
  // marketing tower and billboard
  { const h = f.marketing ? 110 + f.marketing * 52 : 0; if (!h) empty(866, 104, 'Marketing'); else { g = c.createLinearGradient(866, 0, 966, 0); g.addColorStop(0, '#8a4a8f'); g.addColorStop(1, '#4b2560'); c.fillStyle = g; c.fillRect(866, G - h, 100, h); for (let y = 12; y < h - 12; y += 15) for (let q = 8; q < 90; q += 15) if (r() < 0.62) box(c, 866 + q, G - h + y, 8, 8, '#ffd98f'); if (billboard) { c.fillStyle = '#fff1e2'; c.fillRect(885, G - h + 8, 62, 92); c.drawImage(billboard, 887, G - h + 10, 58, 88); } } }
  // screening theater with a live marquee
  { const l = f.screening; if (!l) empty(1000, 190, 'Screening theater'); else { const h = 84 + l * 12; box(c, 1000, G - h, 195, h, '#c2404e'); for (let q = 0; q < 6; q++) box(c, 1004 + q * 33, G - h + 5, 3, h, '#9c2c3f'); box(c, 990, G - 62, 215, 36, '#fff1e2'); c.fillStyle = '#2b0f1e'; c.font = '600 21px "Barlow Condensed", sans-serif'; c.fillText((marquee || 'Coming soon').toUpperCase(), 1097, G - 37, 200); for (let q = 0; q < 22; q++) { c.fillStyle = q % 2 ? '#ffd24a' : '#fff6cf'; for (const y of [G - 65, G - 23]) { c.beginPath(); c.arc(993 + q * 10, y, 2.6, 0, 7); c.fill(); } } box(c, 1042, G - 20, 110, 20, '#ffdf9a'); box(c, 1085, G - h - 58, 25, 64, '#8a2438'); c.fillStyle = '#ffdf9a'; c.font = '600 17px "Barlow Condensed", sans-serif'; ['F', 'I', 'L', 'M'].forEach((t, i) => c.fillText(t, 1097, G - h - 42 + i * 14.5)); } }
  // water tower
  { const x = 188; c.strokeStyle = '#3a1230'; c.lineWidth = 4; for (const d of [-20, -7, 7, 20]) { c.beginPath(); c.moveTo(x + d * 0.75, 226); c.lineTo(x + d * 1.25, G); c.stroke(); } c.lineWidth = 2; c.beginPath(); c.moveTo(x - 20, 300); c.lineTo(x + 20, 270); c.moveTo(x + 20, 300); c.lineTo(x - 20, 270); c.stroke(); c.fillStyle = '#fff1e2'; c.fillRect(x - 31, 184, 62, 44); c.fillStyle = '#d9a58f'; c.fillRect(x + 14, 184, 17, 44); c.fillStyle = '#d14b3f'; c.beginPath(); c.moveTo(x - 36, 185); c.lineTo(x, 158); c.lineTo(x + 36, 185); c.fill(); c.font = '600 26px "Barlow Condensed", sans-serif'; c.fillText(S.player.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase(), x - 3, 215); }
  // foreground: trucks for each film in production
  S.projects.filter((p) => ['pre', 'shoot', 'post'].includes(p.stage)).slice(0, 6).forEach((p, i) => { const x = 250 + i * 96; box(c, x, 374, 50, 22, '#fff1e2'); box(c, x + 51, 380, 15, 16, '#e8604c'); box(c, x + 57, 382, 7, 7, '#7fd1bf'); c.fillStyle = '#1b0912'; for (const q of [12, 40, 58]) { c.beginPath(); c.arc(x + q, 397, 5, 0, 7); c.fill(); } });
}
