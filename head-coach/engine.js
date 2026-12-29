/* Headset engine: league, play resolution, season and offseason. No DOM in here, so it also runs in Node. */
const Engine = (() => {
  // ---------- helpers ----------
  const R = Math.random;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = a => a[Math.floor(R() * a.length)];
  const norm = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.28318 * R());
  const expo = m => -m * Math.log(1 - R());
  const sum = a => a.reduce((x, y) => x + y, 0);
  const avg = a => a.length ? sum(a) / a.length : 50;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const weighted = o => { // {key: weight}
    let r = R() * sum(Object.values(o));
    for (const k in o) if ((r -= o[k]) <= 0) return k;
    return Object.keys(o)[0];
  };

  // ---------- data ----------
  const TEAMS = [
    ['Brooklyn', 'Bridgemen', 'BKN', '#1d1d1f', '#c9ced6', 0], ['Hartford', 'Minutemen', 'HFD', '#1f3f94', '#f4d35e', 0],
    ['Louisville', 'Thoroughbreds', 'LOU', '#8a1538', '#f1e3c6', 0], ['Columbus', 'Aviators', 'COL', '#2a6fb0', '#ffffff', 0],
    ['Birmingham', 'Ironworkers', 'BHM', '#5a5f66', '#ff6b2c', 0], ['Orlando', 'Tropics', 'ORL', '#00857c', '#ff9e5e', 0],
    ['Norfolk', 'Admirals', 'NOR', '#14284f', '#d7b56d', 0], ['Memphis', 'Rivermen', 'MEM', '#5b2a86', '#e9dcf5', 0],
    ['Portland', 'Lumberjacks', 'POR', '#b3261e', '#1b1b1b', 1], ['San Antonio', 'Marshals', 'SAN', '#6b4423', '#e8d2a6', 1],
    ['Salt Lake', 'Summit', 'SLC', '#3c78a8', '#eaf4fb', 1], ['Oklahoma City', 'Twisters', 'OKC', '#e2662a', '#243b53', 1],
    ['Sacramento', 'Prospectors', 'SAC', '#c8961e', '#2b2b2b', 1], ['Albuquerque', 'Roadrunners', 'ABQ', '#b0304f', '#38b6b0', 1],
    ['San Diego', 'Breakers', 'SDG', '#0f7fc4', '#ffe082', 1], ['Omaha', 'Plainsmen', 'OMA', '#a31f34', '#f3e9d2', 1]
  ];
  const CONFS = ['East', 'West'];
  const POS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];
  const TEMPLATE = { QB: 2, RB: 3, WR: 5, TE: 2, OL: 7, DL: 6, LB: 5, CB: 4, S: 3, K: 1 };
  const START = { QB: 1, RB: 1, WR: 3, TE: 1, OL: 5, DL: 4, LB: 3, CB: 2, S: 2, K: 1 };
  const PAY = { QB: 38, RB: 13, WR: 24, TE: 14, OL: 18, DL: 21, LB: 16, CB: 18, S: 14, K: 5 };
  const CAP = 200, MAXROSTER = 44, WEEKS = 15, DRAFT_ROUNDS = 5;
  const FIRST = 'Marcus Tyler DeShawn Cole Andre Jalen Mike Trey Isaiah Brandon Chris Darnell Luke Khalil Ryan Terrell Austin Malik Jordan Eli Devin Cam Xavier Josh Rashad Nate Tavon Will Derrick Hunter Kenny Omar Zach Curtis Dante Ben Julian Reggie Wes Tariq Sam Lamont Grant Amari Troy Vince Kofi Mateo'.split(' ');
  const LAST = 'Walker Hayes Brooks Coleman Okafor Mitchell Reed Sanders Tua Boone Griffin Pryor Vance Dawson Holloway Banks Kowalski Fuller Tate Ramsey Whitfield Crowder Mercer Stokes Bell Navarro Hargrove Pierce Lofton Sizemore Gaines Tillman Beasley Rourke Faleolo Drummond Easley Winslow Cobb Haskins Moreau Ledford Oyelaran Penn Quarles Rivers Shelby Thornton Upshaw Varga Wilkes Yates Zeller Abbott Bishop Corbin Dupree Eubanks Flowers Goodwin'.split(' ');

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

  // ---------- players ----------
  let nid = 1;
  function player(pos, ovr, age) {
    ovr = Math.round(clamp(ovr, 45, 98));
    const pot = Math.round(clamp(ovr + Math.max(0, norm((27 - age) * 1.6, 4)), ovr, 99));
    const p = { id: nid++, n: pick(FIRST) + ' ' + pick(LAST), pos, age, ovr, pot, mor: ri(62, 82), inj: 0, yrs: ri(1, 4), sal: 0, per: pick(['praise', 'push', 'steady']), s: {} };
    p.sal = ask(p);
    return p;
  }
  function ask(p) {
    const x = clamp((p.ovr - 58) / 38, 0, 1);
    const agef = p.age >= 33 ? .6 : p.age >= 30 ? .82 : 1;
    return Math.round((.8 + PAY[p.pos] * Math.pow(x, 1.9) * agef) * 10) / 10;
  }
  const payroll = t => Math.round(sum(t.ros.map(p => p.sal)) * 10) / 10;
  const byPos = (t, pos) => t.ros.filter(p => p.pos === pos);
  const depth = (t, pos) => byPos(t, pos).sort((a, b) => (a.inj > 0) - (b.inj > 0) || (b.pri || 0) - (a.pri || 0) || b.ovr - a.ovr);
  const starters = (t, pos) => depth(t, pos).slice(0, START[pos]);
  const teamOvr = t => {
    const a = pos => avg(starters(t, pos).map(p => p.ovr));
    const o = a('QB') * .3 + a('RB') * .1 + a('WR') * .2 + a('TE') * .07 + a('OL') * .33;
    const d = a('DL') * .33 + a('LB') * .23 + a('CB') * .24 + a('S') * .2;
    return { off: Math.round(o), def: Math.round(d), all: Math.round((o + d) / 2) };
  };
  const value = p => Math.pow(Math.max(0, (p.ovr * .75 + p.pot * .25) - 52), 2) * (p.age > 31 ? .4 : p.age > 28 ? .75 : p.age < 25 ? 1.2 : 1) * Math.sqrt(PAY[p.pos] / 16);

  // ---------- staff ----------
  const JOBS = { oc: 'Offensive coordinator', dc: 'Defensive coordinator', tr: 'Head trainer', sc: 'Scouting director' };
  const staffer = r => ({ n: pick(FIRST) + ' ' + pick(LAST), r: Math.round(clamp(r, 45, 96)) });
  const SKILLS = {
    off: ['Offensive mind', 'Your offense plays above its ratings'], def: ['Defensive mind', 'Your defense plays above its ratings'],
    mot: ['Motivator', 'Sideline talks and meetings land harder'], dev: ['Teacher', 'Young players develop faster'], sco: ['Talent eye', 'Sharper draft grades']
  };

  // ---------- league ----------
  function newLeague(coach, teamId) {
    nid = 1;
    const L = { v: 1, year: 2026, week: 0, phase: 'season', coach: { n: coach, pts: 1, sk: { off: 0, def: 0, mot: 0, dev: 0, sco: 0 }, w: 0, l: 0, t: 0, titles: 0, prog: 0 }, me: teamId, news: [], fa: [], hist: [], plan: ['film', 'off', 'def', 'pads', 'rest'] };
    L.teams = TEAMS.map((a, id) => {
      const q = norm(0, 2.6);
      const t = { id, city: a[0], name: a[1], ab: a[2], c1: a[3], c2: a[4], conf: a[5], ros: [], staff: {}, cond: 85, trust: 55, tend: { run: clamp(norm(.44, .06), .3, .6), deep: clamp(norm(.17, .05), .07, .3), blitz: clamp(norm(.22, .08), .06, .45) } };
      for (const k in JOBS) t.staff[k] = staffer(norm(68, 9));
      for (const pos of POS) for (let i = 0; i < TEMPLATE[pos]; i++) {
        const st = i < START[pos];
        t.ros.push(player(pos, norm(st ? 77 : 65, st ? 6.5 : 4) + q, ri(st ? 23 : 21, st ? 32 : 28)));
      }
      return t;
    });
    for (const pos of POS) for (let i = 0; i < 4; i++) L.fa.push(Object.assign(player(pos, norm(62, 4), ri(24, 32)), { yrs: 1 }));
    startSeason(L);
    return L;
  }
  const blankRec = () => ({ w: 0, l: 0, t: 0, pf: 0, pa: 0, cw: 0, cl: 0 });
  function startSeason(L) {
    L.week = 0; L.phase = 'season'; L.playoffs = null; L.res = []; L.scouted = 0; L.event = null; L.film = 0;
    for (const t of L.teams) { t.rec = blankRec(); t.cond = 90; for (const p of t.ros) { p.s = {}; p.inj = 0; p.mor = clamp(Math.round(p.mor * .6 + 72 * .4), 30, 99); } }
    // Circle-method round robin: everyone plays everyone once.
    const ids = shuffle(L.teams.map(t => t.id)); L.sched = [];
    for (let w = 0; w < WEEKS; w++) {
      const g = [];
      for (let i = 0; i < 8; i++) { const a = ids[i], b = ids[15 - i]; g.push((w + i) % 2 ? [a, b] : [b, a]); }
      L.sched.push(g);
      ids.splice(1, 0, ids.pop());
    }
    const rank = L.teams.slice().sort((a, b) => teamOvr(b).all - teamOvr(a).all).findIndex(t => t.id === L.me);
    L.goal = rank < 4 ? 10 : rank < 9 ? 8 : 6;
    L.news = [`${L.year} season opens. The owner expects at least ${L.goal} wins.`];
  }
  const pct = r => (r.w + r.t / 2) / Math.max(1, r.w + r.l + r.t);
  const standings = (L, conf) => L.teams.filter(t => conf == null || t.conf === conf).sort((a, b) => pct(b.rec) - pct(a.rec) || (b.rec.cw - b.rec.cl) - (a.rec.cw - a.rec.cl) || (b.rec.pf - b.rec.pa) - (a.rec.pf - a.rec.pa));
  const games = L => L.phase === 'playoffs' ? L.playoffs.games : L.phase === 'season' ? L.sched[L.week] : [];
  const myGame = L => games(L).find(g => g.includes(L.me));

  // ---------- game ----------
  // Side 0 is home and side 1 is away. ball counts yards from the offense's own goal line.
  function newGame(L, home, away, playoff) {
    const t = [L.teams[home], L.teams[away]];
    const g = { ids: [home, away], playoff: !!playoff, q: 1, clock: 900, score: [0, 0], to: [3, 3], phase: 'kickoff', poss: ri(0, 1), ball: 35, down: 1, dist: 10, run: 0, form: {}, out: {}, st: {}, ts: [0, 1].map(() => ({ plays: 0, pass: 0, rush: 0, fd: 0, to: 0, top: 0 })), hist: [[], []], lines: [[0], [0]], adj: [{}, {}], log: [], ot: 0 };
    g.open = g.poss;
    g.b = t.map((x, i) => {
      const me = x.id === L.me, c = (x.cond - 85) / 9, h = i === 0 ? .8 : -.2;
      const pr = me && L.prep ? L.prep : { off: 1.6, def: 1.6 };
      return { off: (x.staff.oc.r - 68) / 10 + c + h + pr.off + (me ? L.coach.sk.off * .8 : 0), def: (x.staff.dc.r - 68) / 10 + c + h + pr.def + (me ? L.coach.sk.def * .8 : 0) };
    });
    return g;
  }
  const T = (L, g, s) => L.teams[g.ids[s]];
  const eff = (g, p) => p.ovr + (p.mor - 72) / 10 + (g.form[p.id] || 0);
  const line = (L, g, s, pos, n) => {
    const all = depth(T(L, g, s), pos), up = all.filter(p => !g.out[p.id] && !p.inj);
    return (up.length ? up : all).slice(0, n || START[pos]);
  };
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
    let run = t.tend.run, deep = t.tend.deep;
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
    if (R() < t.tend.blitz) return weighted({ zblitz: 3, blitz: 1.2 });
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
      if (g.ids[o] !== L.me && m < 0 && m >= -11 && g.to[o]) { timeout(g, o); ev.cpuTO = o; ev.txt += ` ${T(L, g, o).name} call timeout.`; }
      else if (g.ids[g.poss] !== L.me && margin(g, g.poss) < 0 && g.clock < 60 && g.to[g.poss]) { const p = g.poss; timeout(g, p); ev.cpuTO = p; ev.txt += ` ${T(L, g, p).name} call timeout.`; }
    }
    delete ev.carrier;
    return note(g, ev);
  }
  function simGame(L, g) { let n = 0; while (g.phase !== 'over' && n++ < 900) step(L, g); return g; }

  // Sideline talk. Returns {d, known}
  const REACT = { praise: { praise: 3, push: 0, chew: -4 }, push: { praise: 0, push: 3, chew: 2 }, steady: { praise: 1, push: 1, chew: -1 } };
  function talk(L, g, p, how) {
    const d = REACT[p.per][how], m = 1 + L.coach.sk.mot * .2, v = d > 0 ? d * m : d;
    g.form[p.id] = clamp((g.form[p.id] || 0) + v, -6, 7); p.mor = clamp(Math.round(p.mor + v), 20, 99); p.known = 1;
    return d;
  }

  // ---------- week flow ----------
  const PLAN = {
    film: ['Film study', 'Shows their tendencies, helps the defense'], off: ['Install offense', 'Offense plays above its ratings on Sunday'], def: ['Install defense', 'Defense plays above its ratings on Sunday'],
    pads: ['Full pads', 'Develops young players, costs condition'], rest: ['Recovery', 'Restores condition'], meet: ['Player meetings', 'Lifts morale'], scout: ['College scouting', 'Sharpens draft grades']
  };
  function applyPlan(L) {
    const t = L.teams[L.me], c = k => L.plan.filter(x => x === k).length, dim = n => n ? 1.3 * (1 - Math.pow(.6, n)) / .4 : 0, out = [];
    L.film = c('film');
    L.prep = { off: dim(c('off')), def: dim(c('def')) + c('film') * .35 };
    t.cond = clamp(t.cond + c('rest') * 6 - c('pads') * 4, 30, 100);
    if (c('meet')) for (const p of t.ros) p.mor = clamp(p.mor + c('meet') * (2 + L.coach.sk.mot * .5), 20, 99);
    L.scouted += c('scout');
    for (let i = 0; i < c('pads'); i++) for (const p of t.ros) if (p.ovr < p.pot && p.age < 28 && !p.inj && R() < .045 + L.coach.sk.dev * .012) { p.ovr++; out.push(`${p.n} (${p.pos}) improves to ${p.ovr} after a strong practice.`); }
    if (R() < c('pads') * .05) { const p = pick(t.ros.filter(x => !x.inj && x.pos !== 'K')); p.inj = ri(1, 3); out.push(`${p.n} (${p.pos}) is hurt in practice. Out ${p.inj} week${p.inj > 1 ? 's' : ''}.`); }
    L.prepped = 1; return out;
  }
  function record(L, g) {
    const [a, b] = [0, 1].map(s => T(L, g, s));
    if (!g.playoff) [[a, b, 0], [b, a, 1]].forEach(([x, y, s]) => {
      const m = margin(g, s), r = x.rec, same = x.conf === y.conf;
      r.pf += g.score[s]; r.pa += g.score[1 - s];
      if (m > 0) { r.w++; if (same) r.cw++; } else if (m < 0) { r.l++; if (same) r.cl++; } else r.t++;
    });
    for (const s of [0, 1]) {
      const t = T(L, g, s), m = margin(g, s);
      for (const p of t.ros) {
        const x = g.st[p.id]; if (x) for (const k in x) p.s[k] = (p.s[k] || 0) + x[k];
        if (g.out[p.id] >= 1) p.inj = g.out[p.id] + 1; // counts down when the week turns
        p.mor = clamp(p.mor + (m > 0 ? 2 : m < 0 ? -2 : 0), 30, 99);
      }
    }
    L.res.push({ w: L.week, po: g.playoff ? 1 : 0, ids: g.ids, sc: g.score.slice() });
  }
  // Called once the user's game is final (or there is none): plays the rest of the slate and turns the week.
  function finishWeek(L, mine) {
    const slate = games(L), po = L.phase === 'playoffs', winners = [];
    L.news = [];
    for (const [h, a] of slate) {
      const g = mine && mine.ids[0] === h && mine.ids[1] === a ? mine : simGame(L, newGame(L, h, a, po));
      record(L, g);
      const w = g.score[0] >= g.score[1] ? 0 : 1; winners.push(g.ids[w]);
      if (g.ids.includes(L.me)) {
        const s = g.ids.indexOf(L.me), m = margin(g, s), c = L.coach, t = L.teams[L.me];
        c[m > 0 ? 'w' : m < 0 ? 'l' : 't']++;
        t.trust = clamp(t.trust + (m > 0 ? 3 : m < 0 ? -3 : 0) + (Math.abs(m) > 20 ? Math.sign(m) * 2 : 0), 0, 100);
        if ((c.prog += m > 0 ? 2 : 1) >= 7) { c.prog -= 7; c.pts++; L.news.push('You earned a coaching point. Spend it under Staff.'); }
        t.cond = clamp(t.cond - 14 + 11.5 + (t.staff.tr.r - 68) / 10, 30, 100);
      }
      L.news.push(`${L.teams[h].name} ${g.score[0]}, ${L.teams[a].name} ${g.score[1]}`);
    }
    for (const t of L.teams) for (const p of t.ros) if (p.inj > 0) p.inj = Math.max(0, p.inj - 1 - (t.staff.tr.r > 80 && R() < .25 ? 1 : 0));
    for (const t of L.teams) if (t.id !== L.me) tidy(L, t, false);
    L.prep = null; L.prepped = 0; L.film = 0; L.week++; L.event = R() < .6 ? pickEvent(L) : null;
    if (!po && L.week >= WEEKS) {
      const seeds = [0, 1].map(c => standings(L, c).slice(0, 4).map(t => t.id));
      L.phase = 'playoffs'; L.playoffs = { round: 0, seeds, games: seeds.flatMap(s => [[s[0], s[3]], [s[1], s[2]]]) };
      L.news.unshift(seeds.flat().includes(L.me) ? 'You are in the playoffs.' : 'You missed the playoffs.');
    } else if (po) {
      const P = L.playoffs, sd = id => P.seeds.flat().indexOf(id) % 4;
      if (P.round === 0) P.games = [[winners[0], winners[1]], [winners[2], winners[3]]].map(x => x.sort((a, b) => sd(a) - sd(b)));
      else if (P.round === 1) P.games = [[winners[0], winners[1]]];
      else { L.champ = winners[0]; L.hist.unshift({ y: L.year, champ: winners[0], me: L.me, rec: { ...L.teams[L.me].rec } }); endSeason(L); return; }
      P.round++;
    }
  }

  // ---------- office events ----------
  const EVENTS = [
    { id: 'late', t: '{p} shows up late to the team meeting. Everyone is looking at you.', o: [['Fine him, move on', { m: -4, all: 1 }], ['Let it slide', { m: 3, all: -2 }], ['Handle it one on one', { m: 1 }]] },
    { id: 'press', t: 'A columnist asks if your job is on the line.', o: [['“Judge us in December.”', { trust: 2 }], ['Defend the locker room', { all: 2, trust: -1 }], ['Walk out', { trust: -4, all: 1 }]] },
    { id: 'touches', t: '{p} wants the ball more and says so in front of the team.', star: ['WR', 'RB', 'TE'], o: [['Promise more touches', { m: 6, all: -1 }], ['“Earn it on Wednesday.”', { m: -3, all: 2 }]] },
    { id: 'owner', t: 'The owner wants to drop in on practice with sponsors.', o: [['Roll out the welcome', { trust: 5, cond: -3 }], ['Closed practice, sorry', { trust: -4, all: 2 }]] },
    { id: 'tired', t: 'Your trainer says the team is running on fumes.', o: [['Cancel a session', { cond: 7, trust: -2 }], ['Push through', { cond: -3, trust: 1 }]] },
    { id: 'leader', t: '{p} asks to run a players-only meeting.', o: [['Give him the room', { m: 4, all: 2 }], ['Not this week', { m: -4 }]] },
    { id: 'fight', t: 'A shoving match breaks out in the trenches. {p} threw the first punch.', star: ['OL', 'DL'], o: [['Send him home', { m: -6, all: 2, trust: 1 }], ['Let them compete', { all: 1, cond: -2 }]] }
  ];
  function pickEvent(L) {
    const e = pick(EVENTS), t = L.teams[L.me], pool = t.ros.filter(p => !p.inj && (!e.star || e.star.includes(p.pos))).sort((a, b) => b.ovr - a.ovr).slice(0, 8);
    const p = pick(pool); return { id: e.id, p: p.id, t: e.t.replace('{p}', `${p.n} (${p.pos})`) };
  }
  const eventOf = L => L.event && { ...L.event, o: EVENTS.find(e => e.id === L.event.id).o };
  function answerEvent(L, i) {
    const e = eventOf(L), x = e.o[i][1], t = L.teams[L.me], p = t.ros.find(q => q.id === e.p);
    if (x.m && p) p.mor = clamp(p.mor + x.m, 20, 99);
    if (x.all) for (const q of t.ros) q.mor = clamp(q.mor + x.all, 20, 99);
    if (x.trust) t.trust = clamp(t.trust + x.trust, 0, 100);
    if (x.cond) t.cond = clamp(t.cond + x.cond, 30, 100);
    L.event = null;
    const sg = v => (v > 0 ? '+' : '') + v;
    return [x.m && p && `${last(p)} morale ${sg(x.m)}`, x.all && `Team morale ${sg(x.all)}`, x.trust && `Owner trust ${sg(x.trust)}`, x.cond && `Condition ${sg(x.cond)}`].filter(Boolean).join(', ');
  }

  // ---------- roster moves ----------
  function release(L, t, p) { t.ros.splice(t.ros.indexOf(p), 1); p.pri = 0; p.yrs = 1; p.sal = ask(p); L.fa.push(p); }
  function sign(L, t, p, yrs) { L.fa.splice(L.fa.indexOf(p), 1); p.sal = ask(p); p.yrs = yrs; t.ros.push(p); }
  const canSign = (L, t, p) => t.ros.length >= MAXROSTER ? `Roster is full (${MAXROSTER})` : payroll(t) + ask(p) > CAP && ask(p) > 1 ? 'Not enough cap room' : '';
  function tidy(L, t, trim = true) { // keep a legal roster
    for (const pos of POS) {
      while (byPos(t, pos).filter(p => !p.inj).length < START[pos] + (pos === 'K' || pos === 'QB' ? 0 : 1) || byPos(t, pos).length < TEMPLATE[pos] - (trim ? 0 : 1)) {
        const f = L.fa.filter(p => p.pos === pos && !p.inj && (ask(p) < 1.2 || payroll(t) + ask(p) < CAP)).sort((a, b) => b.ovr - a.ovr)[0];
        if (f) sign(L, t, f, 1); else t.ros.push(Object.assign(player(pos, norm(58, 3), ri(22, 26)), { yrs: 1 }));
      }
      if (trim) { const d = byPos(t, pos).sort((a, b) => value(b) - value(a)); while (d.length > TEMPLATE[pos] + 1) release(L, t, d.pop()); }
    }
    if (trim) while (payroll(t) > CAP) { const p = t.ros.filter(q => q.sal > 2).sort((a, b) => value(a) / a.sal - value(b) / b.sal)[0]; if (!p) break; release(L, t, p); if (byPos(t, p.pos).length < TEMPLATE[p.pos]) t.ros.push(Object.assign(player(p.pos, norm(60, 3), ri(22, 26)), { yrs: 1 })); }
  }
  const short = t => POS.filter(pos => byPos(t, pos).filter(p => !p.inj).length < START[pos]);
  function trade(L, other, give, get, dry) { // arrays of players
    const me = L.teams[L.me], a = sum(give.map(value)), b = sum(get.map(value));
    // stacking bench players should not buy a star
    const best = x => Math.max(0, ...x.map(value)), need = b * 1.08, ok = a >= need && best(give) >= best(get) * .55;
    const pay = (t, out, inn) => payroll(t) - sum(out.map(p => p.sal)) + sum(inn.map(p => p.sal));
    const leaves = (t, out, inn) => POS.find(pos => byPos(t, pos).length - out.filter(p => p.pos === pos).length + inn.filter(p => p.pos === pos).length < START[pos]);
    let why = !give.length || !get.length ? 'Pick at least one player on each side.' : L.phase === 'playoffs' || (L.phase === 'season' && L.week >= 9) ? 'The trade deadline has passed.' : pay(me, give, get) > CAP && pay(me, give, get) > payroll(me) ? 'You would be over the cap.' : pay(other, get, give) > CAP && pay(other, get, give) > payroll(other) ? 'They cannot fit the salary.' : leaves(me, give, get) ? `You would be short at ${leaves(me, give, get)}.` : leaves(other, get, give) ? `They would be short at ${leaves(other, get, give)}.` : me.ros.length - give.length + get.length > MAXROSTER ? 'Your roster would be too big.' : !ok ? (a > need * .8 ? 'Close. They want a little more.' : 'Not enough for them.') : '';
    if (!why && !dry) { me.ros = me.ros.filter(p => !give.includes(p)).concat(get); other.ros = other.ros.filter(p => !get.includes(p)).concat(give); for (const p of [...give, ...get]) p.pri = 0; }
    return { ok: !why, why: why || 'They would accept this.' };
  }

  // ---------- offseason ----------
  function endSeason(L) {
    const me = L.teams[L.me], r = me.rec, made = L.playoffs.seeds.flat().includes(L.me), won = L.champ === L.me;
    const d = (r.w - L.goal) * 4 + (made ? 8 : 0) + (won ? 30 : 0);
    me.trust = Math.round(clamp(me.trust * .7 + 16 + d, 0, 100));
    if (won) { L.coach.titles++; L.coach.pts += 2; }
    L.order = standings(L).reverse().map(t => t.id); L.order.splice(L.order.indexOf(L.champ), 1); L.order.push(L.champ);
    const up = [], down = [], gone = [];
    for (const t of L.teams) {
      const mine = t.id === L.me;
      for (const p of t.ros.slice()) {
        const o = p.ovr; grow(p, mine ? L.coach.sk.dev * .4 : .3); p.yrs--;
        if (mine) (p.ovr - o >= 3 ? up : o - p.ovr >= 3 ? down : []).push(`${p.n} (${p.pos}) ${o} → ${p.ovr}`);
        if (p.age >= 34 && R() < (p.age - 32) * .16 || p.age > 38) { t.ros.splice(t.ros.indexOf(p), 1); if (mine) gone.push(`${p.n} (${p.pos})`); }
      }
    }
    for (const p of L.fa) grow(p, 0);
    L.fa = L.fa.filter(p => p.age < 34).sort((a, b) => b.ovr - a.ovr).slice(0, 40);
    L.review = { w: r.w, l: r.l, t: r.t, goal: L.goal, made, won, champ: L.champ, d, up, down, gone, fired: me.trust < 18 };
    if (L.review.fired) L.offers = standings(L).filter(t => t.id !== L.me).slice(-3).map(t => t.id);
    L.phase = 'review'; L.event = null;
  }
  function grow(p, b) {
    p.age++; const old = p.pos === 'QB' || p.pos === 'K' ? 34 : p.pos === 'RB' ? 28 : 31;
    if (p.age <= 27 && p.ovr < p.pot) p.ovr += clamp(Math.round(norm((p.pot - p.ovr) * .34 + b, 1.8)), -1, 8);
    else if (p.age >= old) p.ovr -= clamp(Math.round(norm(1.6 + (p.age - old) * .6, 1.5)), 0, 8);
    p.ovr = clamp(p.ovr, 45, 99); p.pot = Math.max(p.pot, p.ovr); if (p.age > 27) p.pot = p.ovr;
  }
  function takeJob(L, id) { L.me = id; L.teams[id].trust = 55; L.review.fired = false; toResign(L); }
  function toResign(L) {
    L.phase = 'resign';
    for (const t of L.teams) if (t.id !== L.me) for (const p of t.ros.filter(q => q.yrs <= 0)) {
      if (R() < (p.ovr > 72 ? .66 : .4) && payroll(t) - p.sal + ask(p) < CAP - 4) { p.sal = ask(p); p.yrs = ri(1, 4); } else release(L, t, p);
    }
  }
  function resign(L, p, yrs) {
    const t = L.teams[L.me], a = ask(p) * (p.mor < 50 ? 1.2 : p.mor > 80 ? .93 : 1);
    if (payroll(t) - p.sal + a > CAP) return 'Not enough cap room';
    if (p.mor < 40) return `${last(p)} wants out and will not sign`;
    p.sal = Math.round(a * 10) / 10; p.yrs = yrs; return '';
  }
  function toFA(L) {
    const t = L.teams[L.me]; for (const p of t.ros.filter(q => q.yrs <= 0)) release(L, t, p);
    L.phase = 'fa'; L.day = 1; L.cands = {}; for (const k in JOBS) L.cands[k] = [0, 1].map(() => staffer(norm(74, 8)));
    for (const x of L.teams) if (x.id !== L.me) for (const k in JOBS) if (R() < .15) x.staff[k] = staffer(norm(69, 9));
  }
  function faDay(L) {
    const out = [];
    for (const t of shuffle(L.teams.filter(x => x.id !== L.me))) for (let i = 0; i < 2; i++) {
      const p = L.fa.filter(q => { const d = depth(t, q.pos), n = d.length, st = d[START[q.pos] - 1]; return (n < TEMPLATE[q.pos] || !st || q.ovr > st.ovr + 1) && payroll(t) + ask(q) < CAP - 3; }).sort((a, b) => value(b) - value(a))[0];
      if (p) { sign(L, t, p, ri(1, 3)); if (p.ovr >= 78) out.push(`${p.n} (${p.pos}, ${p.ovr}) signs with ${t.city}`); }
    }
    L.day++; if (L.day > 3) toDraft(L); else L.news = out;
    return out;
  }
  function toDraft(L) {
    L.phase = 'draft'; L.pick = 0; L.picks = []; const c = [];
    for (let i = 0; i < 110; i++) {
      const pos = weighted({ QB: 7, RB: 9, WR: 15, TE: 6, OL: 19, DL: 16, LB: 13, CB: 12, S: 9, K: 2 }), q = expo(6.5);
      const p = player(pos, Math.min(80, 55 + q + norm(0, 3)), ri(21, 23)); p.pot = Math.round(clamp(p.ovr + Math.abs(norm(9, 6)), p.ovr, 99)); p.noise = norm(); p.noise2 = norm(); p.rookie = 1; c.push(p);
    }
    L.cls = c;
  }
  const sigma = L => clamp(7 - L.coach.sk.sco * .8 - L.scouted * .35 - (L.teams[L.me].staff.sc.r - 60) * .07, 1, 8);
  const grade = (L, p) => { const s = sigma(L); const ovr = Math.round(clamp(p.ovr + p.noise * s * .6, 45, 90)); return { ovr, pot: Math.round(clamp(p.pot + p.noise2 * s, ovr, 99)) }; };
  const onClock = L => L.order[L.pick % 16];
  function draftPick(L, p) {
    const t = L.teams[onClock(L)], r = Math.floor(L.pick / 16);
    L.cls.splice(L.cls.indexOf(p), 1); p.yrs = 4; p.sal = Math.round(clamp(6 - r * 1.3 - (L.pick % 16) * .12, .8, 6) * 10) / 10; if (L.pick < 5) p.sal += 2;
    t.ros.push(p); L.picks.push({ t: t.id, n: p.n, pos: p.pos, k: L.pick }); L.pick++;
    if (L.pick >= 16 * DRAFT_ROUNDS) endDraft(L);
  }
  function cpuPick(L) {
    const t = L.teams[onClock(L)];
    const sc = p => { const st = starters(t, p.pos), have = avg(st.map(q => q.ovr)); return p.ovr * .4 + p.pot * .6 + (78 - have) * .35 + norm(0, 2.5) - (p.pos === 'K' ? 14 : 0) + (p.pos === 'QB' && have < 76 ? 5 : p.pos === 'QB' ? -8 : 0); };
    draftPick(L, L.cls.map(p => [sc(p), p]).sort((a, b) => b[0] - a[0])[0][1]);
  }
  function endDraft(L) { L.phase = 'camp'; for (const p of L.cls) { p.yrs = 1; if (p.ovr > 58) L.fa.push(p); } L.cls = []; }
  function nextSeason(L) {
    for (const t of L.teams) if (t.id !== L.me) tidy(L, t);
    const me = L.teams[L.me]; me.trust = clamp(me.trust, 35, 100);
    tidy(L, me, false); L.fa = L.fa.sort((a, b) => b.ovr - a.ovr).slice(0, 70); L.year++; startSeason(L);
  }
  const setNid = L => { nid = 1 + Math.max(0, ...L.teams.flatMap(t => t.ros.map(p => p.id)), ...L.fa.map(p => p.id), ...(L.cls || []).map(p => p.id)); };

  return { TEAMS, CONFS, POS, START, TEMPLATE, CAP, MAXROSTER, WEEKS, DRAFT_ROUNDS, OFF, DEF, JOBS, SKILLS, PLAN, newLeague, newGame, step, simGame, timeout, talk, pickOff, pickDef, pickTempo, fgDist, fgPct, spot, line, margin, teamOvr, depth, starters, byPos, payroll, ask, value, standings, pct, games, myGame, applyPlan, finishWeek, eventOf, answerEvent, release, sign, canSign, short, trade, takeJob, toResign, resign, toFA, faDay, grade, sigma, onClock, draftPick, cpuPick, nextSeason, setNid, last, clamp, ri, pick };
})();
if (typeof module !== 'undefined') module.exports = Engine;
