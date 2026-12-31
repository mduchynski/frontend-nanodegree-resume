/* Music and sound effects, played by the browser from the notes below. No recordings and no downloads.
   Notes are [scale step, beats]: 1 to 7 is the key's own octave, 8 is the next one up, 0 is a rest, and negatives go down. */
(function (root) {
  const PG = (root.PG = root.PG || {});
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const step = (key, scale, n) => { const i = n > 0 ? n - 1 : n; return key + scale[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7); };

  /* chords: one per bar, as scale steps. tune: played over the whole loop. */
  const SCENES = {
    calm: { bpm: 66, key: 60, scale: MAJOR, beats: 4, chords: [[1, 3, 5], [-3, 2, 5], [-2, 1, 3], [-4, 1, 4], [1, 3, 5], [-4, 1, 6], [2, 4, 6], [-3, 2, 4]],
      tune: [[10, 2], [12, 2], [9, 3], [0, 1], [8, 2], [10, 2], [13, 3], [0, 1], [12, 2], [10, 2], [11, 2], [8, 2], [9, 2], [11, 2], [9, 3], [0, 1]], voice: 'bell', bed: 'pad', rest: 2 },
    campaign: { bpm: 112, key: 58, scale: MAJOR, beats: 4, chords: [[1, 3, 5], [1, 3, 5], [-4, 1, 4], [-3, 2, 5], [1, 3, 5], [-2, 1, 3], [2, 4, 6], [1, 3, 5]],
      tune: [[5, 1], [8, 1], [8, .5], [9, .5], [10, 1], [10, 1.5], [9, .5], [8, 2], [11, 1], [10, .5], [9, .5], [8, 1], [6, 1], [9, 3], [0, 1], [5, 1], [8, 1], [8, .5], [9, .5], [10, 1], [6, 1], [8, 1], [10, 2], [9, 1], [8, .5], [7, .5], [6, 1], [7, 1], [8, 3], [0, 1]], voice: 'horn', bed: 'march', rest: 1 },
    night: { bpm: 104, key: 57, scale: MINOR, beats: 4, chords: [[1, 3, 5], [1, 3, 5], [-2, 1, 3], [-2, 1, 3], [-4, 1, 4], [-4, 1, 4], [-1, 2, 4], [-1, 2, 4]],
      tune: [[8, 3], [7, 1], [5, 4], [6, 3], [5, 1], [3, 4], [4, 3], [6, 1], [8, 4], [7, 3], [9, 1], [7, 4]], voice: 'horn', bed: 'pulse', rest: 2 },
    crisis: { bpm: 76, key: 50, scale: MINOR, beats: 4, chords: [[1, 3, 5], [-2, 1, 3], [-4, 1, 4], [-3, 2, 5]], tune: [[8, 4], [6, 4], [4, 2], [6, 2], [5, 4]], voice: 'bell', bed: 'dark', rest: 1 },
    // An original ceremonial march for taking the oath. Plays once, then gives way to the calm theme.
    oath: { bpm: 92, key: 58, scale: MAJOR, beats: 4, chords: [[1, 3, 5], [-4, 1, 4], [-3, 2, 5], [1, 3, 5], [-2, 1, 3], [-4, 1, 4], [-3, 2, 5], [1, 3, 5]],
      tune: [[5, 1.5], [5, .5], [8, 2], [11, 1.5], [10, .5], [8, 2], [9, 1.5], [10, .5], [9, 1], [7, 1], [8, 3], [5, 1], [10, 1.5], [9, .5], [8, 2], [11, 1.5], [10, .5], [11, 2], [12, 2], [9, 1], [7, 1], [8, 4]], voice: 'horn', bed: 'march', rest: 1, then: 'calm' }
  };

  PG.makeSound = (ctx, out) => {
    const music = ctx.createGain(), fx = ctx.createGain(), squash = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), send = ctx.createGain();
    music.gain.value = 0; fx.gain.value = 0.6; send.gain.value = 0.28;
    // A small hall: two seconds of fading noise. A fixed sequence, so it is the same every time.
    const n = ctx.sampleRate * 2, ir = ctx.createBuffer(2, n, ctx.sampleRate); let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = rnd() * Math.pow(1 - i / n, 3); }
    room.buffer = ir; const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = rnd();
    [music, fx].forEach(b => { b.connect(squash); }); send.connect(room); room.connect(squash); squash.connect(out);
    function tone(bus, type, m, t, dur, gain, o = {}) {
      const osc = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = o.attack || 0.01, end = t + dur + (o.release || 0.1);
      osc.type = type; osc.frequency.value = hz(m); if (o.detune) osc.detune.value = o.detune; f.type = 'lowpass'; f.frequency.setValueAtTime(o.cut || 2000, t); if (o.close) f.frequency.exponentialRampToValueAtTime(o.close, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.setTargetAtTime(o.hold === undefined ? gain * 0.7 : gain * o.hold, t + a, o.decay || 0.3); g.gain.setTargetAtTime(0.0001, t + dur, (o.release || 0.1) / 3);
      osc.connect(f); f.connect(g); g.connect(bus); if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(bus === music ? wetMusic : wetFx); }
      osc.start(t); osc.stop(end + 0.3);
    }
    const wetMusic = ctx.createGain(), wetFx = ctx.createGain(); wetMusic.gain.value = 0; wetFx.gain.value = 0.6; wetMusic.connect(send); wetFx.connect(send);
    function noise(bus, t, dur, gain, freq, q = 1, type = 'bandpass') {
      const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = hiss; b.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); b.connect(f); f.connect(g); g.connect(bus); b.start(t, (t * 7.3) % 0.9); b.stop(t + dur + 0.02);
    }
    const VOICE = {
      bell: (bus, m, t, d, v = 1) => { tone(bus, 'sine', m, t, d, 0.17 * v, { hold: 0.15, decay: 0.6, release: 0.8, wet: 0.9 }); tone(bus, 'triangle', m + 12, t, d * 0.5, 0.035 * v, { hold: 0, decay: 0.2, release: 0.4 }); },
      horn: (bus, m, t, d, v = 1) => { [-5, 5].forEach(x => tone(bus, 'sawtooth', m, t, d * 0.9, 0.062 * v, { attack: 0.04, cut: 1700, close: 900, detune: x, release: 0.15, wet: 0.5 })); tone(bus, 'triangle', m, t, d * 0.9, 0.07 * v, { attack: 0.03, release: 0.15 }); }
    };
    const drum = (bus, t, v = 1) => { tone(bus, 'sine', 38, t, 0.12, 0.42 * v, { hold: 0, decay: 0.09, release: 0.2, wet: 0.3 }); noise(bus, t, 0.05, 0.05 * v, 300); };
    const BED = {
      pad: (c, t, b) => { c.forEach(m => tone(music, 'triangle', m, t, 3.7 * b, 0.055, { attack: 0.7, cut: 800, release: 1.2, wet: 0.5 })); tone(music, 'sine', c[0] - 12, t, 3.6 * b, 0.11, { attack: 0.2, release: 0.8 }); [0, 1, 2, 1].forEach((i, k) => VOICE.bell(music, c[i] + 12, t + (k + 0.5) * b, 0.5 * b, 0.22)); },
      march: (c, t, b) => { [0, 2].forEach(k => { tone(music, 'triangle', c[k ? 2 : 0] - 12, t + k * b, 0.4 * b, 0.2, { hold: 0.2, decay: 0.12 }); drum(music, t + k * b, 0.35); }); [1, 3].forEach(k => { c.forEach(m => tone(music, 'sawtooth', m, t + k * b, 0.25 * b, 0.028, { cut: 1100, hold: 0.3, decay: 0.08 })); }); [1, 2.5, 3, 3.5].forEach(k => noise(music, t + k * b, 0.09, k === 1 || k === 3 ? 0.07 : 0.035, 2400, 0.7)); },
      pulse: (c, t, b) => { for (let k = 0; k < 8; k++) tone(music, 'sawtooth', c[0] - 12 + (k % 4 === 3 ? 12 : 0), t + k * b / 2, 0.22 * b, 0.075, { cut: 650, hold: 0.3, decay: 0.08 }); c.forEach(m => tone(music, 'triangle', m, t, 3.8 * b, 0.045, { attack: 0.3, cut: 900, release: 0.6, wet: 0.4 })); drum(music, t, 0.5); drum(music, t + 2.5 * b, 0.25); for (let k = 0; k < 4; k++) noise(music, t + (k + 0.5) * b, 0.04, 0.03, 6000, 0.7); },
      dark: (c, t, b) => { c.forEach(m => tone(music, 'sawtooth', m, t, 3.9 * b, 0.032, { attack: 0.9, cut: 420, release: 1, wet: 0.5 })); tone(music, 'sine', c[0] - 12, t, 3.8 * b, 0.17, { attack: 0.3, release: 0.8 }); drum(music, t, 0.55); drum(music, t + 0.5 * b, 0.3); }
    };
    // Lay down one whole loop of a scene starting at t. Returns its length in seconds.
    function loop(name, t, bar0, bars) {
      const s = SCENES[name], b = 60 / s.bpm, all = s.chords.length;
      for (let i = bar0; i < bar0 + bars; i++) BED[s.bed](s.chords[i % all].map(n => step(s.key, s.scale, n)), t + (i - bar0) * s.beats * b, b);
      // The tune rests every other time round, so it does not wear out its welcome.
      let at = 0; s.tune.forEach(([n, d]) => { const from = bar0 % (all * s.rest) * s.beats, to = from + bars * s.beats; if (n && at >= from && at < to) VOICE[s.voice](music, step(s.key, s.scale, n), t + (at - from) * b, d * b); at += d; });
      return bars * s.beats * b;
    }
    let scene = null, bar = 0, next = 0, vol = 0, timer = null;
    const fade = (v, t = 1.2) => { [music, wetMusic].forEach(g => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(v, ctx.currentTime, t / 3); }); };
    const tick = () => { if (!scene || !vol) return; if (next < ctx.currentTime) next = ctx.currentTime + 0.1; while (next < ctx.currentTime + 1.2) { next += loop(scene, next, bar, 1); bar++; if (SCENES[scene].then && bar >= SCENES[scene].chords.length) { scene = SCENES[scene].then; bar = 0; next += 1; } } };
    const PLAY = {
      call: t => { [72, 79].forEach((m, i) => VOICE.bell(fx, m, t + i * 0.09, 0.3, 1.2)); },
      win: t => { [[60, 0, .18], [60, .2, .18], [60, .4, .18], [65, .6, .5], [69, .6, .5], [72, 1.15, 1.4], [65, 1.15, 1.4], [69, 1.15, 1.4]].forEach(([m, d, l]) => VOICE.horn(fx, m, t + d, l, 1.3)); drum(fx, t + 0.6); drum(fx, t + 1.15, 1.2); },
      lose: t => { [[60, 0], [56, .45], [53, .9], [48, .9]].forEach(([m, d]) => VOICE.horn(fx, m, t + d, d === 0.9 ? 1.5 : 0.4)); },
      gavel: t => { [0, 0.32].forEach(d => { noise(fx, t + d, 0.06, 0.7, 900, 1.5); tone(fx, 'sine', 50, t + d, 0.05, 0.5, { hold: 0, decay: 0.03, release: 0.08, wet: 0.7 }); }); },
      paper: t => { [0, 0.09, 0.2].forEach((d, i) => noise(fx, t + d, 0.13, 0.3 + i * 0.1, 3200 - i * 700, 0.6)); },
      cheer: t => { for (let i = 0; i < 70; i++) { const d = (i / 70) * 1.7; noise(fx, t + d + (rnd() + 1) * 0.03, 0.03, 0.7 * (1 - d / 2), 1500 + rnd() * 600, 1.2); } },
      groan: t => { [45, 48, 52].forEach((m, i) => tone(fx, 'triangle', m, t, 0.6, 0.1, { attack: 0.15, cut: 500, close: 250, detune: i * 9, release: 0.3 })); },
      alarm: t => { drum(fx, t, 1.2); drum(fx, t + 0.45, 1); tone(fx, 'sawtooth', 38, t, 1, 0.12, { attack: 0.1, cut: 400, release: 0.8, wet: 0.5 }); }
    };
    return {
      SCENES, ctx, tick, loop,
      scene(name) { if (name === scene || (scene && SCENES[scene].then && name === SCENES[scene].then)) return; scene = name; bar = 0; next = ctx.currentTime + 0.6; fade(0, 0.5); if (vol && name) setTimeout(() => fade(vol, 1.5), 500); },
      now: () => scene, play(name) { if (fx.gain.value > 0.001) PLAY[name](ctx.currentTime + 0.02); },
      volume(m, f) { const was = vol; vol = m; if (was !== m) fade(m, 0.3); fx.gain.value = f; wetFx.gain.value = f; if (!timer) timer = setInterval(tick, 200); }
    };
  };
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
