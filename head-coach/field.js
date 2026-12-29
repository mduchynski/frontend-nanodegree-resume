/* Draws the field and acts out each play the engine resolved. The engine decides the result; this only stages it. */
function FieldView(cv) {
  const x = cv.getContext('2d'), CY = 26.65, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, cam = 60, look = null, act = null, raf = 0, last = 0, crowd = null, speed = 1, ended = 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * clamp(t, 0, 1), rnd = (a, b) => a + Math.random() * (b - a);
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // --- camera: simple one-point perspective from the near sideline ---
  const FAR = 2.75, NEAR = 1.72;
  const pr = (wx, wy, z = 0) => {
    const d = mix(FAR, NEAR, (wy + 5) / 63), s = NEAR / d, top = H * .27, a = 1 / FAR, b = 1 / NEAR, u = Math.max(W / 56, H / 32) * 1.12;
    const t = (1 / d - a) / (b - a);
    return [W / 2 + (wx - cam) * u * s, top + t * (H * .77) - z * u * s, u * s];
  };
  function size() {
    const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; x.setTransform(k, 0, 0, k, 0, 0); crowd = null; draw(performance.now());
  }
  const quad = (x1, y1, x2, y2, c) => { x.fillStyle = c; x.beginPath(); [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].forEach(([a, b], i) => { const p = pr(a, b); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.fill(); };
  const seg = (x1, y1, x2, y2, c, w) => { const a = pr(x1, y1), b = pr(x2, y2); x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); };
  function ground(txt, wx, wy, h, c, font) { // text painted on the turf
    const a = pr(wx, wy), b = pr(wx, wy - h), w = a[2];
    x.save(); x.translate(a[0], a[1]); x.transform(1, 0, (b[0] - a[0]) / (b[1] - a[1]) , (a[1] - b[1]) / (w * h), 0, 0);
    x.fillStyle = c; x.font = `700 ${h * w}px ${font || 'Saira Condensed'}, sans-serif`; x.textAlign = 'center'; x.fillText(txt, 0, 0); x.restore();
  }
  function stands() {
    const c = document.createElement('canvas'); c.width = Math.ceil(W); c.height = Math.ceil(H * .27); const k = c.getContext('2d');
    const g = k.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#20303c'); g.addColorStop(1, '#3a4a52'); k.fillStyle = g; k.fillRect(0, 0, W, c.height);
    const cols = [look.home, look.home, look.c2[0], '#e9e4d8', '#c98f6b', '#7d5a44', look.c[1], '#46545c'], r = Math.max(2, H / 150);
    for (let y = r * 2, row = 0; y < c.height - r * 5; y += r * 2.6, row++) for (let i = (row % 2) * r; i < W; i += r * 2.5) { k.globalAlpha = .45 + .5 * (y / c.height); k.fillStyle = cols[Math.floor(Math.random() * cols.length)]; k.beginPath(); k.arc(i + rnd(-1, 1), y + rnd(-1, 1), r * rnd(.75, 1.05), 0, 7); k.fill(); }
    k.globalAlpha = 1; k.fillStyle = look.home; k.fillRect(0, c.height - r * 5, W, r * 5); k.fillStyle = look.c2[0]; k.fillRect(0, c.height - r * 5, W, r * .7);
    return c;
  }
  function field() {
    crowd = crowd || stands(); x.fillStyle = '#2f6b35'; x.fillRect(0, 0, W, H); x.drawImage(crowd, 0, 0, W, H * .27);
    quad(-15, -5, 135, 58.5, '#35733a');
    for (let i = 0; i < 24; i++) quad(i * 5, 0, i * 5 + 5, 53.3, i % 2 ? '#3f8a44' : '#469650');
    quad(0, 0, 10, 53.3, look.home); quad(110, 0, 120, 53.3, look.home);
    const w = 'rgba(255,255,255,.9)';
    for (let i = 10; i <= 110; i += 5) seg(i, 0, i, 53.3, w, i % 10 ? 1 : 1.8);
    for (let i = 11; i < 110; i++) for (const y of [.6, 23, 30, 52]) seg(i, y, i, y + .7, 'rgba(255,255,255,.55)', 1);
    seg(0, 0, 120, 0, w, 3); seg(0, 53.3, 120, 53.3, w, 5); seg(0, 0, 0, 53.3, w, 3); seg(120, 0, 120, 53.3, w, 3);
    for (let i = 20; i <= 100; i += 10) { const n = i <= 60 ? i - 10 : 110 - i; ground(String(n), i, 47, 4.6, 'rgba(255,255,255,.85)'); ground(String(n), i, 11, 4.2, 'rgba(255,255,255,.7)'); }
  }
  function posts(wx) { const u = 'rgb(250,206,40)', p = (y, z) => pr(wx, y, z); x.strokeStyle = u; x.lineCap = 'round';
    const l = (a, b, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); };
    l(p(CY, 0), p(CY, 3.3), 5); l(p(CY - 3.1, 3.3), p(CY + 3.1, 3.3), 4); l(p(CY - 3.1, 3.3), p(CY - 3.1, 11), 3); l(p(CY + 3.1, 3.3), p(CY + 3.1, 11), 3); }

  function man(p, now) {
    const [sx, sy, u] = pr(p.x, p.y), k = u * (W < 600 ? 1.4 : 1.08), mv = Math.min(1, p.v / 3), c = look.c[p.t], c2 = look.c2[p.t], ph = now / 75 + p.i * 1.7, d = p.f || 1;
    x.fillStyle = 'rgba(10,35,15,.32)'; x.beginPath(); x.ellipse(sx + k * .25, sy, k * .85, k * .24, 0, 0, 7); x.fill();
    x.save(); x.translate(sx, sy); if (p.fall) { x.translate(0, -k * .25); x.rotate(d * 1.35 * p.fall); }
    x.lineCap = 'round'; const sw = Math.sin(ph) * .5 * mv * k, crouch = p.set ? .28 * k : 0, hip = -k * .95 + crouch;
    x.strokeStyle = c2; x.lineWidth = k * .3; x.beginPath(); x.moveTo(-k * .14, hip); x.lineTo(-k * .16 + sw, -k * .1); x.moveTo(k * .14, hip); x.lineTo(k * .16 - sw, -k * .1); x.stroke();
    x.strokeStyle = '#1a1a1a'; x.lineWidth = k * .2; x.beginPath(); x.moveTo(-k * .16 + sw, -k * .06); x.lineTo(-k * .02 + sw + d * k * .08, -k * .04); x.moveTo(k * .16 - sw, -k * .06); x.lineTo(k * .28 - sw + d * k * .04, -k * .04); x.stroke();
    const lean = d * (p.set ? .42 : .16 * mv) * k, ty = hip - k * .78;
    x.fillStyle = c; x.beginPath(); x.moveTo(-k * .27, hip + k * .06); x.lineTo(lean - k * .5, ty + k * .12); x.quadraticCurveTo(lean, ty - k * .14, lean + k * .5, ty + k * .12); x.lineTo(k * .27, hip + k * .06); x.fill();
    x.strokeStyle = c; x.lineWidth = k * .24; x.beginPath(); x.moveTo(lean - k * .42, ty + k * .16); x.lineTo(lean - k * .3 - sw * .7, ty + k * .62); x.moveTo(lean + k * .42, ty + k * .16);
    if (p.up) x.lineTo(lean + k * .5 * d, ty - k * .8); else x.lineTo(lean + k * .32 + sw * .7, ty + k * .62); x.stroke();
    x.fillStyle = c2; x.fillRect(lean - k * .15, ty + k * .22, k * .3, k * .3);
    const hx = lean + d * k * .1, hy = ty - k * .24; x.fillStyle = look.hat[p.t]; x.beginPath(); x.arc(hx, hy, k * .34, 0, 7); x.fill();
    x.strokeStyle = c2; x.lineWidth = k * .11; x.beginPath(); x.arc(hx, hy, k * .29, -2.2, -.9); x.stroke();
    x.strokeStyle = '#e8e8e8'; x.lineWidth = k * .07; x.beginPath(); x.moveTo(hx + d * k * .2, hy + k * .1); x.lineTo(hx + d * k * .42, hy + k * .14); x.moveTo(hx + d * k * .2, hy + k * .22); x.lineTo(hx + d * k * .38, hy + k * .22); x.stroke();
    x.restore();
  }
  function ballAt(b) { const [sx, sy, u] = pr(b.x, b.y, b.z); const g = pr(b.x, b.y); x.fillStyle = 'rgba(10,35,15,.35)'; x.beginPath(); x.ellipse(g[0], g[1], u * .35, u * .12, 0, 0, 7); x.fill();
    x.save(); x.translate(sx, sy); x.rotate(b.r || 0); x.fillStyle = '#7a3e1d'; x.beginPath(); x.ellipse(0, 0, u * .42, u * .26, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = Math.max(1, u * .07); x.beginPath(); x.moveTo(-u * .15, -u * .05); x.lineTo(u * .15, -u * .05); x.stroke(); x.restore(); }

  function draw(now) {
    if (!look || !W) return;
    field();
    if (look.los != null) { quad(look.los - .12, 0, look.los + .12, 53.3, '#1d5fd1'); if (look.first != null) quad(look.first - .14, 0, look.first + .14, 53.3, '#ffe11a'); }
    if (cam < 40) posts(0); if (cam > 80) posts(120);
    const ps = (act ? act.ps : []).slice().sort((a, b) => a.y - b.y), b = act && act.ball;
    let done = !b; for (const p of ps) { if (!done && b.y < p.y) { ballAt(b); done = 1; } man(p, now); } if (!done) ballAt(b);
  }

  // --- staging ---
  function setup(ev) {
    const s = ev.off, dir = s ? -1 : 1, X = b => s ? 110 - b : 10 + b, L = X(ev.from), ps = [], add = (t, r, dx, y, set) => ps.push({ t, r, x: L + dir * dx, y, v: 0, i: ps.length, f: t === s ? dir : -dir, set });
    if (ev.k === 'kickoff' || ev.k === 'punt') {
      const kick = ev.k === 'kickoff';
      if (kick) { for (let i = 0; i < 10; i++) add(s, 'G', -1, 4 + i * 5); add(s, 'K', -7, CY); for (let i = 0; i < 9; i++) add(1 - s, 'B', 14 + (i % 3) * 8, 5 + i * 5.4); }
      else { for (let i = 0; i < 9; i++) add(s, 'G', -1, i < 7 ? 20 + i * 2.2 : i === 7 ? 4 : 49, i < 7); add(s, 'K', -13, CY); for (let i = 0; i < 8; i++) add(1 - s, 'B', 1.2, 18 + i * 2.3, 1); }
      add(1 - s, 'R', Math.min(kick ? 62 : 44, 98 - ev.from + 4), CY);
    } else if (ev.k === 'fg') {
      for (let i = 0; i < 9; i++) add(s, 'OL', -1, CY - 7 + i * 1.75, 1); add(s, 'H', -7.5, CY, 1); add(s, 'K', -10, CY + 2.4); for (let i = 0; i < 9; i++) add(1 - s, 'DL', 1, CY - 7 + i * 1.75, 1);
    } else {
      const under = ['power', 'toss', 'sneak', 'pa', 'kneel'].includes(ev.call), tight = ['sneak', 'kneel'].includes(ev.call) || ev.def === 'goal';
      for (let i = 0; i < 5; i++) add(s, 'OL', -1, CY - 3.6 + i * 1.8, 1);
      add(s, 'QB', under ? -2.2 : -5.5, CY); add(s, 'RB', under ? -7 : -6, CY + (under ? 0 : 2.4)); add(s, 'TE', -1, CY + 5.6, 1);
      add(s, 'WR1', -1, tight ? CY - 9 : 5); add(s, 'WR2', -1.6, tight ? CY + 11 : 48.5); add(s, 'WR3', -1.8, tight ? CY - 6 : 14);
      const D = ev.def || 'c3', hot = D === 'blitz' || D === 'zblitz', box = D === 'stuff' || D === 'goal', deep = { quarters: 13, prevent: 24, c2: 13, c3: 12, nickel: 12, man: 11, zblitz: 11, blitz: 7, stuff: 7, goal: 4 }[D] || 12;
      for (let i = 0; i < 4; i++) add(1 - s, 'DL', 1, CY - 4 + i * 2.7, 1);
      for (let i = 0; i < 3; i++) add(1 - s, 'LB', hot ? 2 : box ? 3 : 4.8, D === 'nickel' && !i ? 14 : CY - 5 + i * 5);
      add(1 - s, 'CB', D === 'man' || D === 'blitz' ? 2 : 6, ps[8].y); add(1 - s, 'CB', D === 'man' || D === 'blitz' ? 2 : 6, ps[9].y);
      add(1 - s, 'S', deep, box ? CY - 6 : 17); add(1 - s, 'S', box ? 6 : deep, box ? CY + 7 : 37);
    }
    return { ps, L, dir, X, s, ball: { x: L, y: CY, z: .3 } };
  }
  const ROUTE = { // [yards downfield, lateral change toward the middle]
    screen: { WR1: [6, 0], WR2: [6, 0], WR3: [8, 2], TE: [5, 1] }, slants: { WR1: [7, 8], WR2: [7, 8], WR3: [7, 7], TE: [5, -6], RB: [2, -8] }, mesh: { WR1: [6, 20], WR2: [12, 6], WR3: [5, 16], TE: [5, 14], RB: [2, -9] },
    curls: { WR1: [12, 1], WR2: [12, 1], WR3: [6, -5], TE: [11, 0], RB: [2, 9] }, flood: { WR1: [24, 3], WR2: [20, 0], WR3: [15, 20], TE: [12, -14], RB: [3, 12] }, pa: { WR1: [27, 13], WR2: [16, 12], WR3: [20, 4], TE: [9, 9] },
    verts: { WR1: [28, 0], WR2: [28, 0], WR3: [26, 2], TE: [25, 2], RB: [4, 4] }, hail: { WR1: [44, 10], WR2: [44, 14], WR3: [44, 8], TE: [30, 0] }
  };
  function stage(ev) {
    const A = setup(ev), { ps, dir, X, L, s } = A, by = r => ps.find(p => p.r === r), qb = by('QB'), go = (p, tx, ty, sp, dt) => { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), m = Math.min(d, sp * dt); if (d > .05) { p.x += dx / d * m; p.y += dy / d * m; if (Math.abs(dx) > .3) p.f = Math.sign(dx); } p.v = m / Math.max(dt, .001); p.set = 0; };
    const defs = ps.filter(p => p.t !== s), offs = ps.filter(p => p.t === s), pass = ['pass', 'inc', 'int'].includes(ev.k), ex = clamp(X(clamp(ev.td != null && ev.td === s ? 103 : ev.end, -6, 104)), 1, 119);
    let end = 2, tick;
    const chase = (car, dt, sp, from) => { for (const p of from) go(p, car.x + (p.i % 3 - 1) * .5, car.y + ((p.i * 7) % 5 - 2) * .4, sp * (p.r === 'DL' ? .78 : p.r === 'LB' ? .92 : 1), dt); };
    const trench = (t, dt, push) => { ps.filter(p => p.r === 'OL').forEach((p, i) => go(p, L + dir * (push + Math.sin(t * 5 + i) * .25), CY - 3.9 + i * 1.95, 3, dt)); ps.filter(p => p.r === 'DL').forEach((p, i) => go(p, L + dir * (push + 1.1), CY - 4.2 + i * 2.8, 3, dt)); };
    const run = (p, x1, y1, t0, t1, a) => t => { const k = clamp((t - t0) / (t1 - t0), 0, 1), nx = mix(a.x, x1, k), ny = mix(a.y, y1, ease(k * 1.5)) + Math.sin(k * 9) * .6 * (1 - k); p.v = k < 1 ? 7 : 0; if (Math.abs(nx - p.x) > .01) p.f = Math.sign(nx - p.x); p.x = nx; p.y = ny; p.set = 0; };
    const carry = (p, dx = .35) => { A.ball.x = p.x + p.f * dx; A.ball.y = p.y + .05; A.ball.z = 1.05; A.ball.r = 0; };
    const fall = (p, t, t0) => { p.fall = clamp((t - t0) * 5, 0, 1); p.v = 0; };
    const air = (a, b, t, t0, t1, hgt) => { const k = clamp((t - t0) / (t1 - t0), 0, 1); A.ball.x = mix(a.x, b.x, k); A.ball.y = mix(a.y, b.y, k); A.ball.z = mix(a.z || 1.6, b.z == null ? 1.5 : b.z, k) + Math.sin(k * Math.PI) * hgt; A.ball.r = -.35 * dir + k * .7 * dir; };

    if (ev.k === 'flag' || ev.k === 'period' || ev.k === 'two' && !ev.ok) { end = .9; tick = () => {}; }
    else if (ev.k === 'spike') { end = 1.1; tick = t => { A.ball.x = qb.x; A.ball.z = t < .5 ? 1.4 : Math.max(.2, 1.4 - (t - .5) * 6); }; }
    else if (ev.k === 'kneel') { end = 1.4; tick = (t, dt) => { trench(t, dt, .1); carry(qb); if (t > .5) qb.set = 1; }; }
    else if (ev.k === 'fg') {
      const h = by('H'), k = by('K'), gx = X(110), gy = ev.ok ? CY + rnd(-1.6, 1.6) : CY + (Math.random() < .5 ? -1 : 1) * rnd(4.4, 6); end = 2.7;
      tick = (t, dt) => { trench(t, dt, 0); if (t < .45) air({ x: L, y: CY, z: .4 }, { x: h.x, y: h.y, z: .3 }, t, 0, .45, 0); else if (t < .9) { A.ball.x = h.x + dir * .4; A.ball.z = .3; go(k, h.x, h.y + .4, 6, dt); } else air({ x: h.x, y: CY, z: .3 }, { x: gx, y: gy, z: 6 }, t, .9, 2.4, 6); };
    }
    else if (ev.k === 'kickoff' || ev.k === 'punt') {
      const k = by('K'), r = by('R'), tb = ev.tb || ev.onside, land = ev.k === 'punt' ? (ev.blocked ? ev.from - 6 : ev.tb ? 101 : clamp(ev.end + 5, ev.from + 5, 99)) : ev.onside ? 47 : ev.tb ? 102 : 96, lx = X(land), t1 = ev.onside || ev.blocked ? 1.5 : 2.5, back = !tb && !ev.blocked, dist = Math.abs(ex - lx); end = back ? t1 + .5 + dist / 13 : t1 + .5;
      const a = { x: lx, y: CY }; const rr = run(r, ex, clamp(CY + rnd(-14, 14), 6, 48), t1, end - .3, a), kk = { x: k.x, y: k.y };
      tick = (t, dt) => { if (t < .5) { go(k, L - dir, CY, 8, dt); if (ev.k === 'punt') air({ x: L, y: CY, z: .4 }, { ...kk, z: 1 }, t, 0, .45, .5); return; }
        air({ x: L - dir * (ev.k === 'punt' ? 12 : 0), y: CY, z: .5 }, { x: lx, y: CY, z: tb ? .2 : 1.2 }, t, .5, t1, ev.onside || ev.blocked ? 1.5 : 11);
        if (t < t1) go(r, lx, CY, 9, dt); else if (back) { rr(t); carry(r); if (ev.td == null) { if (t > end - .3) fall(r, t, end - .3); } }
        chase(t < t1 ? { x: lx, y: CY + 0 } : r, dt, 7.2, offs.filter(p => p.r === 'G')); for (const p of defs) if (p.r === 'B') go(p, mix(p.x, r.x - dir * 6, .5), p.y, 5, dt); };
    }
    else if (!pass && ev.k !== 'two' || ev.k === 'two') {
      const sack = ev.k === 'sack', sneak = ev.call === 'sneak', car = sack || sneak ? qb : by('RB'), t0 = sack ? .1 : sneak ? .15 : ev.call === 'draw' ? .8 : .42, gain = Math.abs(ex - L), side = ev.call === 'toss' ? (Math.random() < .5 ? -1 : 1) * 15 : ev.call === 'power' ? 4 : rnd(-4, 4), ty = clamp(CY + side + (gain > 12 ? rnd(-9, 9) : 0), 3, 50);
      end = sack ? 1.9 : t0 + .55 + Math.abs(ex - car.x) / 7.6 + Math.abs(side) / 14; const st = { x: car.x, y: car.y }; let rr = null; const tk = defs.filter(p => p.r !== 'DL' || sack).sort((a, b) => Math.hypot(a.x - ex, a.y - ty) - Math.hypot(b.x - ex, b.y - ty))[0], tk0 = { x: tk.x, y: tk.y }, td = ev.td === s || ev.ok;
      tick = (t, dt) => {
        trench(t, dt, sack ? -clamp(t * 1.6, 0, 2) : clamp(t * 1.4, 0, 1.8) * (ev.gain > 2 ? 1 : .2));
        if (sack) { go(car, ex, CY + 1, 4.6, dt); carry(car); }
        else { if (t < t0) { if (car !== qb) go(car, mix(st.x, qb.x, ev.call === 'toss' ? 0 : .5), mix(st.y, ty, .12), 5, dt); air({ x: L, y: CY, z: .6 }, { x: qb.x, y: qb.y, z: 1.1 }, t, 0, .16, 0); st.x2 = car.x; st.y2 = car.y; } else { rr = rr || run(car, ex, ty, t0, end - .25, { x: st.x2 ?? st.x, y: st.y2 ?? st.y }); rr(t); carry(car); } }
        for (const p of offs) if (/WR|TE/.test(p.r)) go(p, L + dir * 7, p.y, 4.5, dt);
        chase(car, dt, sack ? 3 : 5.6, defs.filter(p => p !== tk && p.r !== 'DL' && t > .35));
        if (!td || t < end * .7) { const k = ease((t - .3) / (end - .55)); tk.v = 6; tk.set = 0; tk.x = mix(tk0.x, ex + dir * (sack ? -.6 : .7), k); tk.y = mix(tk0.y, sack ? CY + 1 : ty, k); tk.f = Math.sign(car.x - tk.x) || 1; }
        if (!td && t > end - .25) { fall(car, t, end - .25); fall(tk, t, end - .15); if (ev.fum) { A.ball.x = ex - dir * (t - end + .25) * 6; A.ball.y = car.y + (t - end + .25) * 5; A.ball.z = .4; } }
        if (td && t > end - .2) { car.up = 1; car.v = 0; }
      };
    } else {
      const R = ROUTE[ev.call] || ROUTE.curls, tg = by(ev.role) || by('WR1'), scr = ev.call === 'screen', ax = clamp(X(ev.k === 'int' ? Math.min(ev.at, 106) : ev.from + ev.air), 1, 119), tt = scr ? .8 : ev.air < 9 ? .85 : ev.air < 18 ? 1.45 : 2.0, fl = clamp(Math.abs(ax - qb.x) / 26, .35, 1.6), tc = tt + fl;
      const start = new Map(ps.map(p => [p, { x: p.x, y: p.y }])), rt = p => R[p.r] || [1, 0], inn = p => start.get(p).y < CY ? 1 : -1, cy = clamp(scr ? CY + 9 : start.get(tg).y + rt(tg)[1] * inn(tg), 3, 50), miss = ev.k === 'inc' ? { x: ax + dir * rnd(.8, 2.4), y: clamp(cy + rnd(-2.2, 2.2), 1, 52), z: .3 } : { x: ax, y: cy };
      const yac = Math.abs(ex - ax), cat = ev.k === 'pass', pick6 = ev.k === 'int'; end = cat ? tc + .3 + yac / 8 : pick6 ? tc + .5 + yac / 9 : tc + .5; const db = defs.filter(p => p.r === 'CB' || p.r === 'S').sort((a, b) => Math.abs(a.y - cy) - Math.abs(b.y - cy))[0], db0 = { x: db.x, y: db.y }; let rr = null; const fy = clamp(cy + rnd(-8, 8), 3, 50), td = ev.td != null;
      tick = (t, dt) => {
        trench(t, dt, -clamp(t, 0, 1.8)); if (t < tt) { go(qb, L - dir * (ev.air > 9 ? 8 : 6), CY, 4.4, dt); qb.f = dir; if (t < .18) air({ x: L, y: CY, z: .6 }, { x: qb.x, y: CY, z: 1.2 }, t, 0, .18, 0); else carry(qb); } else { qb.v = 0; qb.up = t < tt + .35; }
        for (const p of offs) { if (/OL|QB/.test(p.r) || p === tg) continue; const q = start.get(p), [d, l] = rt(p), k = t / (tt + .5); if (p.r === 'RB' && !R.RB) { go(p, qb.x + dir * 1.5, CY - 2, 3, dt); continue; } go(p, k < .6 && !['mesh', 'slants'].includes(ev.call) ? L + dir * d : L + dir * d * clamp(k * 1.2, .3, 1), k < .5 ? q.y : clamp(q.y + l * inn(p), 2, 51), 7, dt); }
        if (t < tc) { const q = start.get(tg), k = t / tc; const br = ev.call === 'mesh' ? k : ease((k - .45) / .55), nx = mix(q.x, ax, Math.pow(k, .85)); tg.v = 7; tg.set = 0; tg.f = dir; tg.x = nx; tg.y = mix(q.y, cy, br); }
        if (t >= tt && t < tc) air({ x: qb.x, y: CY, z: 2 }, miss, t, tt, tc, clamp(Math.abs(ax - qb.x) / 6.5, .3, 8));
        if (t < tc) for (const p of defs) { if (p.r === 'DL') continue; const man = p.r === 'CB' ? (p.y < CY ? by('WR1') : by('WR2')) : null; if (man && p !== db) go(p, man.x + dir * 2, man.y, 6.6, dt); else if (p === db) { const k = ease(t / tc); p.x = mix(db0.x, ax + dir * (pick6 ? 0 : cat ? (yac > 6 ? 3 : 1.2) : .6), k); p.y = mix(db0.y, cy + (pick6 ? 0 : cat && yac > 6 ? 3 : .9), k); p.v = 6; p.set = 0; } else if (p.r === 'LB' && (ev.def === 'blitz' || ev.def === 'zblitz' && p.i % 2)) go(p, L - dir * 2.5, CY + (p.i % 3 - 1) * 4, 4.4, dt); else if (p.r === 'LB') go(p, L + dir * 8, p.y, 3.4, dt); else go(p, L + dir * (ev.air > 18 ? 24 : 15), p.y, 5.4, dt); }
        else if (cat || pick6) { const c = cat ? tg : db; rr = rr || run(c, ex, fy, tc, end - .25, { x: ax, y: cy }); rr(t); carry(c); chase(c, dt, 6.6, (cat ? defs : offs).filter(p => p.r !== 'DL' && p.r !== 'OL'));
          if (!td && t > end - .3) { const q = (cat ? defs : offs).filter(p => p.r !== 'DL').sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0]; q.x = mix(q.x, c.x + dir * .7, .3); q.y = mix(q.y, c.y, .3); fall(c, t, end - .25); fall(q, t, end - .15); if (ev.fum) { A.ball.x -= dir * (t - end + .25) * 6; A.ball.z = .4; } }
          if (td && t > end - .2) { c.up = 1; c.v = 0; } }
        else { A.ball.z = Math.max(.2, A.ball.z - dt * 3); tg.v = 0; }
      };
    }
    A.tick = tick; A.end = end; A.t = -.35; return A;
  }

  function frame(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000) * speed; last = now;
    if (act && act.tick && !act.done) {
      act.t += dt; if (act.t > 0) act.tick(Math.min(act.t, act.end), act.t < act.end ? dt : 0);
      if (act.t >= act.end) for (const p of act.ps) p.v = 0;
      if (act.t > act.end + .55) { act.done = 1; const f = act.cb; act.cb = null; if (f) f(); }
      const lead = clamp(act.ball.x, 14, 106); cam += (lead - cam) * Math.min(1, dt * 3.2);
    } else if (look && look.cam != null) { const d = look.cam - cam; cam += d * Math.min(1, dt * 5); if (Math.abs(d) < .05) { draw(now); if (!act || act.done || !act.tick) return; } }
    draw(now); wake();
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const scene = (o) => { // o: {c:[..], c2:[..], off, ball, dist, call, def}
    if (!look || look.home !== o.home || look.c2[1] !== o.c2[1]) crowd = null; look = o;
    const X = b => o.off ? 110 - b : 10 + b; look.los = o.plain ? null : X(o.ball); look.first = o.plain || o.ball + o.dist >= 100 ? null : X(o.ball + o.dist); look.cam = clamp(X(o.ball) + (o.off ? -6 : 6), 14, 106);
    act = setup({ off: o.off, from: o.ball, call: o.call, def: o.def, k: o.k || 'line' }); last = performance.now(); if (still || o.snap) cam = look.cam; wake(); draw(last);
  };
  const play = (ev, cb) => {
    if (still || speed > 8) { cb(); return; }
    act = stage(ev); act.cb = cb; if (Math.abs(cam - act.L) > 30) cam = act.L; last = performance.now(); wake();
  };
  const skip = () => { if (act && act.cb) { const f = act.cb; act.cb = null; act.done = 1; f(); } };
  const ro = new ResizeObserver(size); ro.observe(cv);
  return { scene, play, skip, set speed(v) { speed = v; }, stop() { ro.disconnect(); cancelAnimationFrame(raf); act = null; look = null; } };
}
