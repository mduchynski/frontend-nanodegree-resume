/* Play engine: resolves one football game snap by snap. No DOM and no league rules in here. */
const Sim = (() => {
  const R = Math.random;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = a => a[Math.floor(R() * a.length)];
  const norm = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.28318 * R());
  const expo = m => -m * Math.log(1 - R());
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 50;
  const weighted = o => { let r = R() * Object.values(o).reduce((x, y) => x + y, 0); for (const k in o) if ((r -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
  const START = { QB: 1, RB: 1, WR: 3, TE: 1, OL: 5, DL: 4, LB: 3, CB: 2, S: 2, K: 1 };

  // Offensive calls. d = pass depth.
  const OFF = {
    zone:   { n: 'Inside zone', g: 'Run', k: 'run', m: 4.3, sd: 2.8, big: .045, tip: 'Steady yards between the tackles' },
    power:  { n: 'Power right', g: 'Run', k: 'run', m: 3.8, sd: 2.0, big: .03, tip: 'Downhill. Best in short yardage' },
    toss:   { n: 'Toss sweep', g: 'Run', k: 'run', m: 4.4, sd: 4.4, big: .075, tip: 'Boom or bust to the edge' },
    draw:   { n: 'Draw', g: 'Run', k: 'run', m: 3.8, sd: 3.0, big: .05, tip: 'Punishes blitz and pass looks' },
    sneak:  { n: 'QB sneak', g: 'Run', k: 'run', m: 1.6, sd: .8, big: 0, tip: 'One yard, nothing more' },
    screen: { n: 'RB screen', g: 'Short pass', k: 'pass', d: 'screen', tip: 'Beats the blitz' },
    slants: { n: 'Quick slants', g: 'Short pass', k: 'pass', d: 'short', tip: 'Ball out fast' },
    mesh:   { n: 'Mesh', g: 'Short pass', k: 'pass', d: 'short', man: 5, tip: 'Crossers rub off man coverage' },
    curls:  { n: 'Curl flat', g: 'Medium pass', k: 'pass', d: 'mid', man: -2, tip: 'Sits down in zone windows' },
    flood:  { n: 'Flood', g: 'Medium pass', k: 'pass', d: 'mid', tip: 'Three levels to one sideline' },
    pa:     { n: 'Play-action post', g: 'Deep pass', k: 'pass', d: 'deep', pa: 1, tip: 'Needs a run game to sell it' },
    verts:  { n: 'Four verticals', g: 'Deep pass', k: 'pass', d: 'deep', tip: 'Take the top off' },
    hail:   { n: 'Hail Mary', g: 'Deep pass', k: 'pass', d: 'hail', tip: 'Say one' }
  };
  // Defensive calls. Numbers are rating points handed to the offense (negative is good defense).
  const DEF = {
    c2:      { n: 'Cover 2', g: 'Zone', run: 0, screen: -2, short: -5, mid: 1, deep: 0, rush: 0, tip: 'Squats on the short stuff' },
    c3:      { n: 'Cover 3', g: 'Zone', run: -3, screen: 0, short: 3, mid: 0, deep: -5, rush: 0, tip: 'Sound base defense' },
    quarters:{ n: 'Quarters', g: 'Zone', run: 5, screen: 2, short: 4, mid: -3, deep: -9, rush: -1, tip: 'Four deep, soft underneath' },
    nickel:  { n: 'Nickel', g: 'Zone', run: 5, screen: 0, short: -4, mid: -5, deep: -2, rush: 0, tip: 'Extra back for passing downs' },
    man:     { n: 'Cover 1 man', g: 'Man', man: 1, run: -1, screen: 1, short: -3, mid: -3, deep: 4, rush: 1, tip: 'Trust your corners' },
    stuff:   { n: 'Run stuff', g: 'Front', run: -9, screen: 0, short: 2, mid: 4, deep: 7, rush: 0, tip: 'Eight in the box' },
    goal:    { n: 'Goal line', g: 'Front', run: -12, screen: 2, short: 3, mid: 8, deep: 14, rush: 1, tip: 'Sell out for one yard' },
    zblitz:  { n: 'Zone blitz', g: 'Pressure', run: 0, screen: -1, short: -2, mid: 4, deep: 3, rush: 6, tip: 'Heat with cover behind it' },
    blitz:   { n: 'All-out blitz', g: 'Pressure', man: 1, run: -1, screen: 11, short: 2, mid: 5, deep: 11, rush: 14, tip: 'Get there or get beat' },
    prevent: { n: 'Prevent', g: 'Zone', run: 10, screen: 8, short: 12, mid: -3, deep: -18, rush: -4, tip: 'Only for the last heave' }
  };
  const PASS = {
    screen: { c: .80, air: -2, sd: 1, yac: 7.4, big: .035, int: .005, hold: .3 },
    short:  { c: .75, air: 5.6, sd: 2, yac: 3.2, big: .022, int: .015, hold: .6 },
    mid:    { c: .605, air: 10.5, sd: 3, yac: 2.4, big: .025, int: .021, hold: 1.0 },
    deep:   { c: .315, air: 22, sd: 5, yac: 3, big: .05, int: .043, hold: 1.7 },
    hail:   { c: .10, air: 48, sd: 5, yac: 2, big: 0, int: .20, hold: 1.2 }
  };

  // ---------- game ----------
  // sides: [home, away], each {id, name, depth: {pos: [players best first]}, eff: {playerId: rating today}, off, def, tend: {run, deep, blitz}}
  function newGame(sides, playoff) {
    const g = { side: sides, ids: sides.map(s => s.id), playoff: !!playoff, q: 1, clock: 900, score: [0, 0], to: [3, 3], phase: 'kickoff', poss: ri(0, 1), ball: 35, down: 1, dist: 10, run: 0, form: {}, out: {}, st: {}, ts: [0, 1].map(() => ({ plays: 0, pass: 0, rush: 0, fd: 0, to: 0, top: 0 })), hist: [[], []], lines: [[0], [0]], adj: [{}, {}], log: [], ot: 0 };
    g.open = g.poss; g.tend = sides.map(s => s.tend);
    g.b = sides.map((s, i) => ({ off: s.off + (i ? -.2 : .8), def: s.def + (i ? -.2 : .8) }));
    return g;
  }
  const T = (L, g, s) => g.side[s];
  const eff = (g, p) => (g.side[0].eff[p.id] || g.side[1].eff[p.id] || p.ovr) + (g.form[p.id] || 0);
  const line = (L, g, s, pos, n) => { const all = g.side[s].depth[pos], up = all.filter(p => !g.out[p.id]); return (up.length ? up : all).slice(0, n || START[pos]); };
  const rate = (L, g, s, pos, n) => avg(line(L, g, s, pos, n).map(p => eff(g, p)));
  const stat = (g, p, k, v = 1) => { if (p) { const o = g.st[p.id] || (g.st[p.id] = {}); o[k] = (o[k] || 0) + v; } };
  const margin = (g, s) => g.score[s] - g.score[1 - s];
  const fgDist = g => 100 - g.ball + 17;
  const fgPct = (k, d) => clamp(1.02 / (1 + Math.exp((d - 57 - (k - 75) * .28) / 5.2)), 0, .99);
  const spot = b => b === 50 ? 'midfield' : b < 50 ? `own ${Math.max(1, Math.round(b))}` : `opp ${Math.max(1, Math.round(100 - b))}`;
  const last = p => p.n.split(' ').slice(1).join(' ');
  const yd = n => n === 0 ? 'no gain' : n < 0 ? `loss of ${-n}` : `${n} yard${n === 1 ? '' : 's'}`;

  function pickTempo(g) {
    const m = margin(g, g.poss), late = g.q >= 4;
    if (late && m < 0 && g.clock < (m < -8 ? 420 : 240)) return 'hurry';
    if (g.q === 2 && g.clock < 120 && g.ball > 25) return 'hurry';
    if (late && m > 0 && g.clock < 360) return 'milk';
    return 'normal';
  }
  function pickOff(L, g, q = 1) { // q: 0..1 how smart the caller is
    const s = g.poss, m = margin(g, s), k = rate(L, g, s, 'K'), d = fgDist(g), late = g.q >= 4, t = T(L, g, s);
    if (g.phase === 'try') return { off: late && (m === -2 || m === -5 || m === 1 || m === -10) ? 'two' : 'xp' };
    if (g.phase === 'kickoff') return { off: late && m < 0 && g.clock < (m < -8 ? 200 : 100) ? 'onside' : 'kick' };
    const tempo = pickTempo(g), lastPlay = g.clock - (g.run ? 12 : 0) < 12;
    if (late && m > 0 && g.down < 4 && g.clock < (4 - g.down) * 40 - g.to[1 - s] * 38) return { off: 'kneel', tempo: 'milk' };
    if ((g.q === 2 || late) && lastPlay && g.clock < 900) {
      if (d <= 60 && (!late || m >= -3) && !(late && m > 0)) return { off: 'fg', tempo: 'hurry' };
      if (g.ball > 38 && m <= 0) return { off: g.ball > 78 ? 'flood' : 'hail', tempo: 'hurry' };
    }
    if (g.down === 4) {
      const must = late && m < 0 && (g.clock < 150 || (m < -8 && g.clock < 420)) && !(m >= -3 && d < 54);
      if (!must) {
        if (g.dist <= 1 && g.ball > 48 && R() < .5) return { off: R() < .6 ? 'sneak' : 'power', tempo };
        if (g.dist <= 3 && g.ball >= 57 && d > 53 && R() < .6) return { off: 'slants', tempo };
        if (fgPct(k, d) > .52) return { off: 'fg', tempo };
        return { off: 'punt', tempo };
      }
    }
    let run = g.tend[s].run, deep = g.tend[s].deep;
    if (g.down === 2) run += g.dist <= 4 ? .1 : g.dist >= 8 ? -.1 : 0;
    if (g.down >= 3) run = g.dist <= 1 ? .7 : g.dist <= 3 ? .35 : g.dist <= 6 ? .12 : .07;
    if (g.down === 1 && g.ball > 92) run += .1;
    if (tempo === 'hurry') run *= .3;
    if (tempo === 'milk') run = Math.min(.9, run + .3);
    let off;
    if (R() < run) off = g.dist <= 1 && g.down >= 3 ? weighted({ sneak: 4, power: 4, zone: 2 }) : g.down >= 3 && g.dist > 4 ? 'draw' : weighted({ zone: 4, power: g.dist <= 3 ? 5 : 2, toss: 2, draw: 1 });
    else {
      const long = g.dist >= 8 && g.down >= 3;
      if (100 - g.ball < 14) deep = 0;
      off = weighted({ screen: 1.1, slants: long ? .8 : 2.4, mesh: long ? .8 : 2.2, curls: long ? 3.5 : 1.8, flood: long ? 3.5 : 1.8, pa: deep * (g.down < 3 ? 12 : 3), verts: deep * 9 });
    }
    const h = g.hist[s].slice(-6); // a good coordinator avoids repeating himself
    if (R() < q && h.filter(x => x === off).length >= 2 && off !== 'sneak') { const same = Object.keys(OFF).filter(x => OFF[x].k === OFF[off].k && OFF[x].d === OFF[off].d && x !== off && x !== 'sneak'); if (same.length) off = pick(same); }
    return { off, tempo };
  }
  function pickDef(L, g) {
    const s = 1 - g.poss, t = T(L, g, s), h = g.hist[g.poss].slice(-14);
    if ((g.q === 2 || g.q >= 4) && g.clock < 15 && g.ball < 62) return 'prevent';
    if (g.ball > 97 || (g.dist <= 1 && g.down >= 3)) return weighted({ goal: 5, stuff: 4, man: 1 });
    const runSeen = h.length > 4 ? h.filter(x => OFF[x] && OFF[x].k === 'run').length / h.length : .44;
    let run = .5 * runSeen + .22 + (g.down === 1 ? .03 : g.dist <= 3 ? .12 : g.dist >= 7 ? -.2 : 0) - (g.down === 3 && g.dist > 4 ? .3 : 0);
    if (R() < g.tend[s].blitz) return weighted({ zblitz: 3, blitz: 1.2 });
    if (R() < clamp(run, .05, .85)) return weighted({ stuff: 3, c3: 5, c2: 1, man: 1.5 });
    return weighted({ c2: 2.4, c3: 1.6, nickel: 3.6, man: 2, quarters: g.dist > 12 ? 4 : 1.2 });
  }

  function note(g, ev) { g.log.push({ q: ev.q, c: ev.c, s: ev.off, t: ev.txt, sc: g.score.slice(), hot: ev.hot || 0 }); return ev; }
  function points(g, s, n) { g.score[s] += n; g.lines[s][g.q - 1] = (g.lines[s][g.q - 1] || 0) + n; }
  function give(g, s, ball) { // change of possession
    g.ot++; g.poss = s; g.ball = clamp(Math.round(ball), 1, 99); g.down = 1; g.dist = Math.min(10, 100 - g.ball); g.phase = 'play'; g.run = 0;
  }
  function endPeriod(g) {
    g.run = 0; g.clock = 900;
    if (g.q === 1 || g.q === 3) { g.q++; }
    else if (g.q === 2) { g.q = 3; g.to = [3, 3]; g.phase = 'kickoff'; g.poss = 1 - g.open; g.half = 1; }
    else if (g.score[0] !== g.score[1] || (g.q >= 5 && !g.playoff)) { g.phase = 'over'; g.clock = 0; }
    else { g.q++; g.clock = 600; g.to = [2, 2]; if (g.q === 5) { g.phase = 'kickoff'; g.poss = ri(0, 1); g.ot = 0; } }
    for (const s of [0, 1]) while (g.lines[s].length < Math.min(g.q, 9)) g.lines[s].push(0);
  }
  const otDone = g => g.q >= 5 && g.phase !== 'try' && g.score[0] !== g.score[1] && (g.ot >= 2 || g.sudden);

  // Uses a timeout before the next snap: the clock stops where it is.
  function timeout(g, s) { if (g.to[s] > 0 && g.run && g.phase === 'play') { g.to[s]--; g.run = 0; return true; } return false; }

  // Runs one snap. call = {off, def, tempo}; anything missing is chosen by the coordinators.
  function step(L, g, call = {}) {
    if (g.phase === 'over') return null;
    const s = g.poss, o = 1 - s, tm = T(L, g, s), opp = T(L, g, o);
    const auto = pickOff(L, g);
    const off = call.off || auto.off, tempo = call.tempo || auto.tempo || 'normal';
    const kicker = line(L, g, s, 'K')[0];
    const ev = { off: s, from: g.ball, down: g.down, dist: g.dist, call: off, q: g.q, c: g.clock, k: '', gain: 0, txt: '', end: g.ball };
    g.half = 0;

    if (g.phase === 'try') {
      ev.from = off === 'two' ? 98 : 85; ev.end = 100;
      if (off === 'two') {
        const a = (rate(L, g, s, 'QB') + rate(L, g, s, 'OL') - rate(L, g, o, 'DL') - rate(L, g, o, 'CB')) / 2 + g.b[s].off - g.b[o].def;
        const ok = R() < clamp(.48 + a * .01, .25, .7);
        ev.k = 'two'; ev.ok = ok; if (ok) points(g, s, 2);
        ev.txt = ok ? `Two-point try is good for ${tm.name}!` : `Two-point try fails.`;
      } else {
        const ok = R() < fgPct(kicker.ovr, 33) - .03; ev.k = 'fg'; ev.xp = 1; ev.ok = ok; if (ok) points(g, s, 1);
        ev.txt = ok ? 'Extra point is good.' : `${last(kicker)} misses the extra point!`;
      }
      g.phase = 'kickoff'; g.run = 0; g.ot++;
      if (g.clock <= 0) endPeriod(g); else if (otDone(g)) g.phase = 'over';
      return note(g, ev);
    }

    if (g.phase === 'kickoff') {
      ev.from = 35; ev.k = 'kickoff';
      if (off === 'onside') {
        const ok = R() < .11; ev.onside = 1; ev.end = 46; tick(g, s, 4);
        if (ok) { give(g, s, 46); g.ot--; ev.txt = `Onside kick… ${tm.name} recover it!`; ev.hot = 1; }
        else { give(g, o, 54); g.ot--; ev.txt = `Onside kick is covered by ${opp.name}.`; }
      } else if (R() < .55) { ev.end = 100; ev.tb = 1; give(g, o, 30); g.ot--; ev.txt = 'Kickoff through the end zone. Touchback.'; }
      else {
        const rr = R() < .008 ? 100 : clamp(norm(27, 7), 10, 95), ret = line(L, g, o, 'RB', 2).slice(-1)[0];
        ev.end = 100 - rr; tick(g, s, 6);
        if (rr >= 100) { ev.end = 0; ev.td = o; g.poss = o; points(g, o, 6); g.phase = 'try'; g.run = 0; ev.hot = 1; ev.txt = `${last(ret)} takes the kickoff all the way! Touchdown ${opp.name}!`; }
        else { give(g, o, rr); g.ot--; ev.txt = `${last(ret)} returns the kickoff to the ${Math.round(rr)}.`; }
      }
      if (g.clock <= 0 && g.phase !== 'try') endPeriod(g);
      return note(g, ev);
    }

    // Clock that ran between plays
    if (g.run) {
      const burn = tempo === 'hurry' ? 13 : tempo === 'milk' ? 39 : 35;
      const before = g.clock; tick(g, s, burn); g.run = 0;
      if ((g.q === 2 || g.q === 4) && before > 120 && g.clock < 120) g.clock = 120;
      if (g.clock <= 0) {
        const q = g.q; endPeriod(g);
        if (q === 2 || q >= 4) { ev.k = 'period'; ev.txt = g.phase === 'over' ? 'Time expires. That is the game.' : q === 2 ? 'Time runs out on the half.' : 'End of the period.'; return note(g, ev); }
      }
    }
    ev.q = g.q; ev.c = g.clock;
    g.ts[s].plays++;

    if (off === 'fg') {
      const d = fgDist(g), blocked = R() < .012, ok = !blocked && R() < fgPct(kicker.ovr + (g.form[kicker.id] || 0), d);
      ev.k = 'fg'; ev.ok = ok; ev.d = d; ev.end = 100; stat(g, kicker, 'fga'); tick(g, s, 5);
      if (ok) { stat(g, kicker, 'fgm'); points(g, s, 3); g.phase = 'kickoff'; g.run = 0; g.ot++; ev.txt = `${last(kicker)} is good from ${d}.`; ev.hot = 1; }
      else { ev.txt = blocked ? `The ${d}-yard kick is blocked!` : `${last(kicker)} misses from ${d}.`; ev.moment = { p: kicker.id, good: 0 }; give(g, o, Math.max(20, 100 - g.ball + 7)); }
      return finish(L, g, ev, true);
    }
    if (off === 'punt') {
      let net = clamp(norm(42 + (kicker.ovr - 72) * .15, 7), 15, 62), end = g.ball + net; ev.k = 'punt'; tick(g, s, 8);
      if (R() < .006) { ev.blocked = 1; ev.end = g.ball - 8; ev.hot = 1; ev.txt = `The punt is blocked! ${opp.name} take over.`; give(g, o, 100 - Math.max(1, g.ball - 8)); }
      else if (end >= 100) { ev.end = 100; ev.tb = 1; ev.txt = 'Punt into the end zone. Touchback.'; give(g, o, 20); }
      else { ev.end = end; ev.txt = `Punt goes ${Math.round(net)} net yards. ${opp.name} start at their ${Math.round(100 - end)}.`; give(g, o, 100 - end); }
      return finish(L, g, ev, true);
    }
    const qb = line(L, g, s, 'QB')[0];
    if (off === 'kneel' || off === 'spike') {
      ev.k = off; tick(g, s, 2);
      if (off === 'spike') { ev.txt = `${last(qb)} spikes it to stop the clock.`; g.run = 0; advance(L, g, ev, 0); }
      else { ev.gain = -1; stat(g, qb, 'ra'); stat(g, qb, 'ry', -1); g.ts[s].rush--; ev.txt = `${last(qb)} takes a knee.`; g.run = 1; advance(L, g, ev, -1); }
      return finish(L, g, ev);
    }

    // Scrimmage play
    const play = OFF[off], dc = call.def || pickDef(L, g), D = DEF[dc];
    ev.def = dc;
    if (R() < .062) { // flags
      const f = weighted({ fs: 3, hold: 3, offside: 2, dpi: play.d === 'deep' || play.d === 'mid' ? 1.6 : 0 });
      ev.k = 'flag'; ev.flag = f;
      if (f === 'dpi') { const y = Math.min(play.d === 'deep' ? ri(15, 32) : ri(7, 14), 99 - g.ball); g.ball += y; g.down = 1; g.dist = Math.min(10, 100 - g.ball); g.ts[s].fd++; ev.gain = y; ev.txt = `Flag: pass interference on ${opp.name}. ${y} yards and a first down.`; }
      else {
        const y = f === 'offside' ? Math.min(5, Math.ceil((100 - g.ball) / 2)) : -Math.min(f === 'hold' ? 10 : 5, Math.floor(g.ball / 2));
        g.ball += y; g.dist -= y; ev.gain = y;
        if (g.dist <= 0) { g.down = 1; g.dist = Math.min(10, 100 - g.ball); g.ts[s].fd++; }
        ev.txt = `Flag: ${{ fs: 'false start on ' + tm.name, hold: 'holding on ' + tm.name, offside: 'offside on ' + opp.name }[f]}. ${Math.abs(y)} yards.`;
      }
      ev.end = g.ball; g.ts[s].plays--; g.run = 0; tick(g, s, f === 'fs' || f === 'offside' ? 0 : 5);
      return finish(L, g, ev);
    }

    const hist = g.hist[s], rec6 = hist.slice(-6), rep = rec6.filter(x => x === off).length;
    const stale = off === 'sneak' ? 0 : Math.max(0, rep - 1) * 3.5;
    hist.push(off);
    const base = g.b[s].off - g.b[o].def - stale, adjO = g.adj[s], adjD = g.adj[o];
    const room = 100 - g.ball;
    const dl = line(L, g, o, 'DL'), lb = line(L, g, o, 'LB'), cb = line(L, g, o, 'CB'), sf = line(L, g, o, 'S');
    let gain = 0, stop = false, to = null, tackler;

    if (play.k === 'run') {
      const rb = off === 'sneak' ? qb : (R() < .76 ? line(L, g, s, 'RB')[0] : line(L, g, s, 'RB', 2).slice(-1)[0]);
      const a = rate(L, g, s, 'OL') * .5 + eff(g, rb) * .35 + rate(L, g, s, 'TE') * .15 - (avg(dl.map(p => eff(g, p))) * .5 + avg(lb.map(p => eff(g, p))) * .35 + avg(sf.map(p => eff(g, p))) * .15);
      let edge = a + base + D.run + (adjO.run || 0) - (adjD.drun || 0);
      if (off === 'draw') edge += D.rush * .9 + (dc === 'nickel' || dc === 'quarters' || dc === 'prevent' ? 3 : -3);
      if (off === 'power' && g.dist <= 3) edge += 3;
      gain = off === 'sneak' ? norm(play.m + edge * .04, play.sd) : norm(play.m + edge * .13, play.sd);
      if (R() < play.big * Math.exp(edge / 16)) gain = Math.max(gain, 4) + expo(15);
      if (room < 6) gain *= .85;
      gain = clamp(Math.round(gain), -7, 99);
      ev.k = 'run'; ev.p = rb.id; ev.role = off === 'sneak' ? 'QB' : 'RB';
      stat(g, rb, 'ra'); 
      if (R() < .0095) to = 'fum';
      const g2 = Math.min(gain, room); stat(g, rb, 'ry', g2); g.ts[s].rush += g2;
      stop = off === 'toss' ? R() < .3 : R() < .08;
      ev.txt = `${play.n}: ${last(rb)} for ${yd(g2)}.`;
      ev.carrier = rb;
    } else {
      let P = PASS[play.d];
      const rushD = avg(dl.map(p => eff(g, p))) * .8 + avg(lb.map(p => eff(g, p))) * .2, prot = rate(L, g, s, 'OL');
      const heat = rushD - prot + D.rush * 1.5 - base * .5 - (adjO.prot || 0) + (adjD.rush || 0);
      const ps = clamp(.056 * P.hold * Math.exp(heat / 15), .004, .34);
      if (R() < ps) {
        gain = -clamp(Math.round(norm(6.5, 2)), 1, 12); ev.k = 'sack';
        const sk = R() < (D.rush >= 6 ? .45 : .75) ? pick(dl) : pick(lb); ev.tk = sk.id; stat(g, sk, 'sk'); stat(g, sk, 'tk');
        const y = -Math.min(-gain, g.ball); g.ts[s].pass += y; if (R() < .09) to = 'fum';
        ev.txt = `${last(qb)} is sacked by ${last(sk)}, ${yd(y)}.`; ev.carrier = qb; ev.role = 'QB'; ev.p = qb.id;
        ev.moment = { p: qb.id, good: 0 };
      } else {
        const wr = line(L, g, s, 'WR'), te = line(L, g, s, 'TE')[0], rb = line(L, g, s, 'RB')[0];
        const role = play.d === 'screen' ? 'RB' : weighted({ short: { WR1: 25, WR2: 20, WR3: 20, TE: 22, RB: 13 }, mid: { WR1: 32, WR2: 25, WR3: 18, TE: 25 }, deep: { WR1: 42, WR2: 34, WR3: 16, TE: 8 }, hail: { WR1: 40, WR2: 35, WR3: 25 } }[play.d]);
        const tgt = role === 'RB' ? rb : role === 'TE' ? te : wr[+role[2] - 1] || wr[0];
        const cov = play.d === 'screen' ? avg(lb.map(p => eff(g, p))) : avg(cb.map(p => eff(g, p))) * .6 + avg(sf.map(p => eff(g, p))) * .4;
        let adv = eff(g, qb) * .5 + eff(g, tgt) * .5 - cov + base + D[play.d === 'hail' ? 'deep' : play.d] + (D.man ? play.man || 0 : 0) + (adjO.pass || 0) - (adjD.dpass || 0) - (play.d === 'screen' ? 0 : Math.max(0, heat) * .15);
        if (play.pa) adv += (hist.slice(-9, -1).filter(x => OFF[x] && OFF[x].k === 'run').length - 3) * 1.8 + (g.down >= 3 && g.dist > 6 ? -6 : 0);
        let air = Math.round(norm(P.air, P.sd));
        if (air > room + 7) { adv -= Math.min(12, (air - room - 7) * .6); air = room + ri(0, 6); }
        if (room <= 10) adv -= 3;
        ev.role = role; ev.air = air; ev.p = tgt.id; stat(g, qb, 'pa'); stat(g, tgt, 'tg');
        const pc = clamp(P.c + adv * .0105, .04, .93);
        if (R() < pc) {
          let yac = Math.round(expo(Math.max(1, P.yac + adv * (play.d === 'screen' ? .32 : .06)))); if (R() < P.big * Math.exp(adv / 18)) yac += Math.round(expo(18));
          gain = Math.max(air + yac, -6); const g2 = Math.min(gain, room);
          ev.k = 'pass'; stat(g, qb, 'pc'); stat(g, qb, 'py', g2); stat(g, tgt, 'rc'); stat(g, tgt, 'rey', g2); g.ts[s].pass += g2;
          stop = R() < (play.d === 'mid' ? .28 : .16); if (R() < .009) to = 'fum';
          ev.txt = `${play.n}: ${last(qb)} to ${last(tgt)} for ${yd(g2)}.`; ev.carrier = tgt;
        } else if (R() < clamp(P.int * Math.exp(-adv / 16), .003, .3) / (1 - pc)) {
          const db = R() < .55 ? pick(cb) : R() < .6 ? pick(sf) : pick(lb);
          ev.k = 'int'; ev.tk = db.id; stat(g, qb, 'int'); stat(g, db, 'di'); g.ts[s].to++; ev.hot = 1; ev.moment = { p: qb.id, good: 0 }; ev.big = db.id;
          const at = g.ball + air, ret = R() < .09 ? 100 : Math.round(expo(9)); tick(g, s, 8);
          ev.at = at; ev.txt = `Intercepted! ${last(db)} jumps the throw to ${last(tgt)}.`;
          const nb = at >= 100 ? 20 : 100 - at + ret;
          if (nb >= 100) { ev.end = 0; ev.td = o; stat(g, db, 'dtd'); g.sudden = 1; g.ot++; g.poss = o; points(g, o, 6); g.phase = 'try'; g.run = 0; ev.txt += ` And he goes all the way! Touchdown ${opp.name}!`; }
          else { ev.end = 100 - nb; give(g, o, nb); }
          return finish(L, g, ev, true);
        } else {
          ev.k = 'inc'; const drop = R() < .12; ev.txt = `${play.n}: ${last(qb)} ${drop ? 'hits ' + last(tgt) + ' in the hands. Dropped' : 'incomplete to ' + last(tgt)}.`;
          if (drop) ev.moment = { p: tgt.id, good: 0 };
          tick(g, s, 6); g.run = 0; advance(L, g, ev, 0); return finish(L, g, ev);
        }
      }
    }

    // Ball is live and in someone's hands
    tick(g, s, 6);
    if (ev.k !== 'sack') { tackler = pick(gain > 12 ? [...cb, ...sf] : gain < 4 ? [...dl, ...lb, ...lb] : [...lb, ...sf, ...cb]); }
    if (gain >= room) {
      ev.gain = room; ev.end = 100; ev.td = s; ev.hot = 1; points(g, s, 6); g.ts[s].fd++;
      if (ev.k === 'run') stat(g, ev.carrier, 'rtd'); else { stat(g, qb, 'ptd'); stat(g, ev.carrier, 'retd'); }
      ev.txt = ev.txt.replace(/\.$/, '') + `. Touchdown ${tm.name}!`; ev.moment = { p: ev.carrier.id, good: 1 };
      g.phase = 'try'; g.run = 0;
    } else if (g.ball + gain <= 0) {
      ev.gain = -g.ball; ev.end = 0; ev.safety = 1; ev.hot = 1; points(g, o, 2); g.sudden = 1; ev.txt += ` Safety!`; g.phase = 'kickoff'; g.run = 0; g.ot++;
    } else if (to) {
      const at = g.ball + gain, db = tackler || dl[0]; ev.gain = gain; ev.end = at; ev.fum = 1; ev.hot = 1; ev.moment = { p: ev.carrier.id, good: 0 };
      stat(g, ev.carrier, 'fum'); g.ts[s].to++; ev.txt += ` Fumble! ${last(db)} falls on it for ${opp.name}.`; ev.big = db.id;
      give(g, o, 100 - at);
      return finish(L, g, ev, true);
    } else {
      ev.gain = gain; if (tackler) { ev.tk = tackler.id; stat(g, tackler, 'tk'); }
      if (gain >= 20) { ev.hot = 1; ev.moment = { p: ev.carrier.id, good: 1 }; }
      g.run = stop && (g.q === 2 || g.q >= 4) && g.clock < 300 ? 0 : 1;
      advance(L, g, ev, gain);
    }
    // Knocks
    if (R() < .009) {
      const vict = R() < .55 ? ev.carrier : pick([...dl, ...lb, ...cb, ...sf, ...line(L, g, s, 'OL')]);
      if (vict && !g.out[vict.id]) { g.out[vict.id] = R() < .45 ? 0.5 : Math.ceil(expo(3.2)); ev.hurt = vict.id; ev.txt += ` ${last(vict)} is down and leaves the game.`; }
    }
    return finish(L, g, ev);
  }
  function tick(g, s, n) { const u = Math.min(n, g.clock); g.clock -= u; g.ts[s].top += u; }
  function advance(L, g, ev, gain) {
    const s = g.poss; g.ball = clamp(g.ball + gain, 1, 99); g.dist -= gain; ev.end = g.ball;
    if (g.dist <= 0) { g.down = 1; g.dist = Math.min(10, 100 - g.ball); ev.first = 1; g.ts[s].fd++; }
    else if (++g.down > 4) { ev.downs = 1; ev.hot = 1; ev.txt += ` Turnover on downs.`; give(g, 1 - s, 100 - g.ball); }
  }
  function finish(L, g, ev) {
    if (g.clock <= 0 && g.phase !== 'try' && g.phase !== 'over') { ev.txt += g.q === 2 ? ' That ends the half.' : ''; const q = g.q; endPeriod(g); ev.pend = q; }
    if (otDone(g)) g.phase = 'over';
    // the trailing computer coach saves clock
    if (g.phase === 'play' && g.run && g.q === 4 && g.clock < 150) {
      const o = 1 - g.poss, m = margin(g, o);
      if (m < 0 && m >= -11 && g.to[o]) { timeout(g, o); ev.cpuTO = o; ev.txt += ` ${T(L, g, o).name} call timeout.`; }
      else if (margin(g, g.poss) < 0 && g.clock < 60 && g.to[g.poss]) { const p = g.poss; timeout(g, p); ev.cpuTO = p; ev.txt += ` ${T(L, g, p).name} call timeout.`; }
    }
    delete ev.carrier;
    return note(g, ev);
  }
  // With reel set, also returns every snap with the situation before it, for the highlight film.
  function play(g, reel) {
    let n = 0;
    while (g.phase !== 'over' && n++ < 900) {
      const was = reel && { q: g.q, clock: g.clock, score: g.score.slice(), ball: g.ball, dist: g.dist, down: g.down, poss: g.poss, phase: g.phase };
      const ev = step(null, g); if (reel) reel.push({ was, ev, now: g.score.slice() });
    }
    return g;
  }



  return { START, OFF, DEF, newGame, step, play, spot, last, clamp, ri, pick, norm, expo, avg, weighted };
})();
if (typeof module !== 'undefined') module.exports = Sim;
