// Music and sound, all made in code while you play. No recordings, so nothing to license.
const hz = (m) => 440 * 2 ** ((m - 69) / 12), rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
// Each bar: bass root, keyboard chord, and the notes a melody may use. MIDI numbers.
const BAR = (root, chord, scale) => ({ root, chord, scale });
const Gm9 = BAR(43, [58, 62, 65, 69], [67, 69, 70, 72, 74, 77]), C13 = BAR(36, [58, 62, 64, 69], [67, 69, 70, 72, 74, 76]), Fm9 = BAR(41, [57, 60, 64, 67], [65, 67, 69, 72, 74, 76]), D7 = BAR(38, [54, 60, 63, 66], [66, 69, 70, 72, 74, 75]), Bb9 = BAR(46, [57, 62, 65, 69], [65, 67, 69, 70, 74, 77]), Bbm6 = BAR(46, [58, 61, 65, 67], [65, 67, 68, 70, 73, 77]), Am7 = BAR(45, [55, 60, 64, 67], [64, 67, 69, 72, 74, 76]);
const Dm = BAR(38, [57, 60, 65, 69], [62, 65, 67, 69, 72]), Em7b5 = BAR(40, [58, 62, 64, 67], [64, 67, 70, 74]), A7 = BAR(45, [55, 58, 61, 64], [61, 64, 67, 70]);
export const MOODS = {
  lot: { bpm: 104, swing: 0.62, bars: [Gm9, C13, Fm9, D7, Gm9, C13, Fm9, Fm9, Bb9, Bbm6, Am7, D7, Gm9, C13, Fm9, D7], drums: 1, bass: 'walk', tune: 0.62 },
  trouble: { bpm: 72, swing: 0.62, bars: [Dm, Dm, Em7b5, A7, Dm, Bb9, Em7b5, A7], drums: 0.6, bass: 'two', tune: 0.4 },
  gala: { bpm: 92, swing: 0.5, bars: [Fm9, Am7, Bb9, Gm9, Fm9, D7, Gm9, C13], drums: 0, bass: 'two', tune: 0.75, strings: 1 },
};

export class Band {
  constructor(ctx) {
    this.ctx = ctx; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ctx.destination);
    this.music = ctx.createGain(); this.fx = ctx.createGain(); this.music.connect(comp); this.fx.connect(comp); this.duck = ctx.createGain(); this.duck.connect(this.music);
    const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = n;
    this.mood = null; this.bar = 0; this.at = 0; this.last = 72;
  }
  /* instruments */
  note(m, t, len, vol, { type = 'sine', out = this.bus, attack = 0.008, cut = 0, partial = 0, detune = 0 } = {}) {
    const c = this.ctx, g = c.createGain(); let into = g; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.connect(g); into = f; } g.connect(out);
    for (const [mult, v] of partial ? [[1, 1], [partial, 0.22]] : [[1, 1]]) { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = hz(m) * mult; o.detune.value = detune; a.gain.value = v; o.connect(a).connect(into); o.start(t); o.stop(t + len + 0.02); }
  }
  hiss(t, len, vol, { freq = 7000, type = 'highpass', out = this.bus, attack = 0.002, q = 0.7 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, rand(0, 1.5)); s.stop(t + len + 0.02);
  }
  /** Write one bar of music. Returns its length in seconds. */
  playBar(t, M, i) {
    const b = 60 / M.bpm, B = M.bars[i % M.bars.length], next = M.bars[(i + 1) % M.bars.length], off = b * M.swing, piano = { partial: 4, attack: 0.006 };
    const line = M.bass === 'walk' ? [B.root, B.root + pick([3, 4, 7]), B.root + pick([7, 10, 12]), next.root + pick([-1, 1, 2])] : [B.root, null, B.root + 7, null];
    line.forEach((m, k) => m && this.note(m, t + k * b, b * (M.bass === 'walk' ? 0.95 : 1.8), 0.2, { type: 'triangle', cut: 620, attack: 0.012 }));
    for (const k of M.strings ? [] : pick([[0, 1.5], [0.5, 2], [1, 2.5], [0, 2.5, 3.5], [1.5]])) { const at = t + Math.floor(k) * b + (k % 1 ? off : 0); for (const m of B.chord) this.note(m, at + rand(0, 0.012), b * rand(0.7, 1.6), 0.036, piano); }
    if (M.strings) for (const m of B.chord) for (const de of [-7, 6]) this.note(m, t, b * 4.4, 0.02, { type: 'sawtooth', cut: 1500, attack: b * 0.8, detune: de });
    if (M.strings) for (let k = 0; k < 8; k++) this.note(B.chord[[0, 1, 2, 3, 2, 1, 2, 3][k]] + 12, t + k * b / 2, b * 0.9, 0.026, piano);
    if (M.drums) for (let k = 0; k < 4; k++) { this.hiss(t + k * b, 0.16, 0.026 * M.drums); if (k % 2) { this.hiss(t + k * b + off, 0.09, 0.016 * M.drums); this.hiss(t + k * b, 0.12, 0.04 * M.drums, { freq: 2400, type: 'bandpass', attack: 0.02 }); } }
    if (i % 2 === 0 && Math.random() < M.tune) { // a short phrase that moves mostly by step
      let at = pick([0, 0.5, 1]); while (at < 7) { const S = at < 4 ? B.scale : next.scale, l = [...S].sort((x, y) => Math.abs(x - this.last) - Math.abs(y - this.last)), m = pick(l.slice(0, 3)), len = pick([0.5, 0.5, 1, 1, 1.5, 2]); this.last = m; if (Math.random() < 0.82) this.note(m + 12, t + Math.floor(at) * b + (at % 1 ? off : 0), b * len * 1.3 + 0.25, 0.055, { partial: 3, attack: 0.01 }); at += len; if (Math.random() < 0.14) break; }
    }
    return b * 4;
  }
  play(mood) {
    if (mood === this.mood) return; const t = this.ctx.currentTime, old = this.bus; this.mood = mood; if (old) { old.gain.setTargetAtTime(0, t, 0.35); setTimeout(() => old.disconnect(), 6000); }
    if (!mood) { this.bus = null; return; } this.bus = this.ctx.createGain(); this.bus.gain.setValueAtTime(0, t); this.bus.gain.setTargetAtTime(1, t + 0.2, 0.5); this.bus.connect(this.duck); this.at = t + 0.3; this.bar = 0;
  }
  pump(ahead = 1.2) { const t = this.ctx.currentTime; if (!this.mood) return; if (this.at < t) this.at = t + 0.05; while (this.at < t + ahead) this.at += this.playBar(this.at, MOODS[this.mood], this.bar++); }
  /* effects */
  claps(t, len, vol, n) { const c = this.ctx, b = c.createBuffer(2, Math.ceil(c.sampleRate * len), c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let k = 0; k < n * len; k++) { const at = Math.floor(Math.random() ** 1.25 * (d.length - 1600)), a = rand(0.2, 1), dec = rand(120, 420); for (let j = 0; j < 1500; j++) d[at + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / dec); } for (let j = 0; j < d.length; j++) d[j] = Math.tanh(d[j] * 0.5) * Math.min(1, j / 6000) * Math.min(1, (d.length - j) / (c.sampleRate * 1.2)); }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.5; g.gain.value = vol; s.connect(f).connect(g).connect(this.fx); s.start(t); }
  brass(ms, t, len, vol = 0.05) { for (const m of ms) for (const d of [-5, 5]) this.note(m, t, len, vol, { type: 'sawtooth', cut: 2200, attack: 0.03, detune: d, out: this.fx }); }
  lower(len) { const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.25, t, 0.08); g.setTargetAtTime(1, t + len, 0.6); }
  sfx(kind) {
    const t = this.ctx.currentTime + 0.01, o = { out: this.fx, type: 'triangle' }, seq = (l, v = 0.09) => l.forEach(([m, at, d]) => this.note(m, t + at, d, v, o));
    ({
      click: () => this.note(76, t, 0.05, 0.03, o), cash: () => seq([[81, 0, 0.12], [88, 0.07, 0.25]]), bad: () => seq([[57, 0, 0.25], [52, 0.14, 0.4]]),
      open: () => { this.lower(1.5); seq([[67, 0, 0.2], [72, 0.1, 0.2], [76, 0.2, 0.5]]); }, tick: () => this.note(84, t, 0.07, 0.05, o),
      crowd: () => { this.lower(3); this.hiss(t, 3.4, 0.11, { freq: 520, type: 'bandpass', attack: 1.1, out: this.fx, q: 0.6 }); for (let i = 0; i < 9; i++) this.hiss(t + rand(0.2, 2.6), 0.07, 0.07, { freq: 5200, out: this.fx }); }, // murmuring and camera shutters
      roll: () => { this.lower(1.6); for (let i = 0; i < 46; i++) this.hiss(t + i * 0.032, 0.06, 0.03 + i * 0.0021, { freq: 1500, type: 'bandpass', out: this.fx }); },
      clap: () => { this.lower(2); this.claps(t, 2.6, 0.3, 110); }, ovation: () => { this.lower(4); this.claps(t, 5, 0.42, 260); },
      fanfare: () => { this.lower(3.2); [[[60, 64, 67], 0, 0.22], [[60, 64, 67], 0.2, 0.16], [[60, 64, 67], 0.34, 0.16], [[65, 69, 72], 0.48, 0.45], [[67, 71, 74], 0.86, 0.35], [[72, 76, 79], 1.18, 1.7]].forEach(([m, at, d]) => this.brass(m, t + at, d)); },
      win: () => { this.sfx('fanfare'); this.claps(t + 0.6, 4.5, 0.36, 220); },
    })[kind]?.();
  }
}

/* the one band the game uses */
let band, vol = { music: 0.6, fx: 0.8 }, want = null;
export const level = { music: (v) => v * v * 4.4, fx: (v) => v * v * 3 }; // squared, so the sliders feel even
function start() { if (band || (!vol.music && !vol.fx)) return; try { band = new Band(new AudioContext()); setVolume(vol); band.play(want); setInterval(() => { if (vol.music && band.ctx.state === 'running') band.pump(); }, 300); } catch { band = null; } }
/** Browsers only allow sound after a click or key press. */
export function wake() { start(); if (band?.ctx.state === 'suspended' && !document.hidden) band.ctx.resume().catch(() => {}); }
export function rest(hidden) { if (band) (hidden ? band.ctx.suspend() : band.ctx.resume()).catch(() => {}); }
export function setVolume(v) { vol = { ...vol, ...v }; if (band) { band.music.gain.setTargetAtTime(level.music(vol.music), band.ctx.currentTime, 0.05); band.fx.gain.setTargetAtTime(level.fx(vol.fx), band.ctx.currentTime, 0.02); } }
export function setMood(m) { want = m; band?.play(m); }
export function sfx(kind) { if (vol.fx && band?.ctx.state === 'running') try { band.sfx(kind); } catch { /* no audio device */ } }
export const state = () => ({ on: band?.ctx.state || 'off', mood: band?.mood || null, bars: band?.bar || 0, vol });
