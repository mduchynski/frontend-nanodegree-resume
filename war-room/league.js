/* League rules for the GM game: players, contracts, scouting, coaches, trades, draft and the calendar. No DOM in here. */
const League = (() => {
  const S = typeof Sim !== 'undefined' ? Sim : require('./sim.js');
  const { clamp, ri, pick, norm, expo, avg, weighted, START, last } = S, R = Math.random;
  const sum = a => a.reduce((x, y) => x + y, 0), r1 = n => Math.round(n * 10) / 10;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- data ----------
  const TEAMS = [ // city, name, short, color, trim. Four per division, in order.
    ['Hartford', 'Minutemen', 'HFD', '#1f3f94', '#f4d35e'], ['Providence', 'Privateers', 'PRO', '#3d2b56', '#d9c27a'], ['Rochester', 'Lancers', 'ROC', '#0c6b58', '#ffffff'], ['Toronto', 'Sentries', 'TOR', '#c0272d', '#dfe3e8'],
    ['Brooklyn', 'Bridgemen', 'BKN', '#1d1d1f', '#c9ced6'], ['Newark', 'Knights', 'NWK', '#4b5d73', '#f26b38'], ['Norfolk', 'Admirals', 'NOR', '#14284f', '#d7b56d'], ['Richmond', 'Generals', 'RIC', '#5c1f2e', '#e7dcc6'],
    ['Birmingham', 'Ironworkers', 'BHM', '#5a5f66', '#ff6b2c'], ['Charleston', 'Corsairs', 'CHS', '#127a8a', '#f7e7b4'], ['Orlando', 'Tropics', 'ORL', '#00857c', '#ff9e5e'], ['Raleigh', 'Copperheads', 'RAL', '#a4512a', '#1f2a33'],
    ['Columbus', 'Aviators', 'COL', '#2a6fb0', '#ffffff'], ['Knoxville', 'Smokejumpers', 'KNX', '#e07a1f', '#ffffff'], ['Louisville', 'Thoroughbreds', 'LOU', '#8a1538', '#f1e3c6'], ['Memphis', 'Rivermen', 'MEM', '#5b2a86', '#e9dcf5'],
    ['Boise', 'Stags', 'BOI', '#27496d', '#f08a24'], ['Des Moines', 'Harvesters', 'DSM', '#d1a11f', '#2f3b2f'], ['Milwaukee', 'Brewmasters', 'MKE', '#7a5a12', '#f8edcf'], ['Omaha', 'Plainsmen', 'OMA', '#a31f34', '#f3e9d2'],
    ['Austin', 'Nightwings', 'AUS', '#31235e', '#9fd8c4'], ['El Paso', 'Scorpions', 'ELP', '#1f1a17', '#e8b23a'], ['Oklahoma City', 'Twisters', 'OKC', '#e2662a', '#243b53'], ['San Antonio', 'Marshals', 'SAN', '#6b4423', '#e8d2a6'],
    ['Albuquerque', 'Roadrunners', 'ABQ', '#b0304f', '#38b6b0'], ['Salt Lake', 'Summit', 'SLC', '#3c78a8', '#eaf4fb'], ['Spokane', 'Wolfpack', 'SPO', '#4a5560', '#a9d3ee'], ['Tucson', 'Sidewinders', 'TUC', '#b5532c', '#f4dfb8'],
    ['Honolulu', 'Surge', 'HNL', '#0a5fa8', '#ffb3a1'], ['Portland', 'Lumberjacks', 'POR', '#b3261e', '#1b1b1b'], ['Sacramento', 'Prospectors', 'SAC', '#c8961e', '#2b2b2b'], ['San Diego', 'Breakers', 'SDG', '#0f7fc4', '#ffe082']
  ];
  const CONFS = ['Atlantic', 'Pacific'], DIVS = ['Atlantic North', 'Atlantic East', 'Atlantic South', 'Atlantic Central', 'Pacific Plains', 'Pacific South', 'Pacific Mountain', 'Pacific Coast'];
  const POS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];
  const TEMPLATE = { QB: 2, RB: 3, WR: 5, TE: 2, OL: 8, DL: 7, LB: 5, CB: 4, S: 3, K: 1 }; // 40 players
  const SKILLS = { QB: ['Arm', 'Accuracy', 'Processing', 'Mobility'], RB: ['Speed', 'Power', 'Vision', 'Hands'], WR: ['Speed', 'Routes', 'Hands', 'Size'], TE: ['Blocking', 'Routes', 'Hands', 'Speed'], OL: ['Pass block', 'Run block', 'Strength', 'Footwork'], DL: ['Pass rush', 'Run stopping', 'Strength', 'Motor'], LB: ['Tackling', 'Coverage', 'Blitzing', 'Range'], CB: ['Man cover', 'Zone cover', 'Speed', 'Ball skills'], S: ['Range', 'Tackling', 'Coverage', 'Ball skills'], K: ['Leg', 'Accuracy', 'Composure', 'Hang time'] };
  // A scheme leans on one skill per position (index into SKILLS).
  const OFFS = { air: ['Air attack', { QB: 0, RB: 3, WR: 0, TE: 1, OL: 0 }, .37, .24], west: ['West Coast', { QB: 1, RB: 3, WR: 1, TE: 2, OL: 3 }, .43, .12], power: ['Power run', { QB: 2, RB: 1, WR: 3, TE: 0, OL: 1 }, .52, .17], option: ['Spread option', { QB: 3, RB: 0, WR: 2, TE: 3, OL: 3 }, .47, .18] };
  const DEFS = { zone: ['Zone shell', { DL: 3, LB: 1, CB: 1, S: 0 }, .13], man: ['Press man', { DL: 0, LB: 3, CB: 0, S: 2 }, .23], attack: ['Attack front', { DL: 0, LB: 2, CB: 2, S: 3 }, .38], wall: ['Run wall', { DL: 1, LB: 0, CB: 1, S: 1 }, .18] };
  const PAY = { QB: 46, RB: 13, WR: 27, TE: 14, OL: 20, DL: 24, LB: 17, CB: 20, S: 15, K: 5 };
  const WORTH = { QB: 1.7, RB: .75, WR: 1.05, TE: .8, OL: 1.05, DL: 1.1, LB: .9, CB: 1.05, S: .85, K: .15 };
  const CHAR = { leader: ['Captain type', 1.2], worker: ['First in, last out', .8], quiet: ['No concerns', 0], coaster: ['Motor comes and goes', -1.1], trouble: ['Off-field questions', -.8] };
  const REGIONS = { South: ['Gulf State', 'Bayou Tech', 'Magnolia', 'Palmetto State', 'Okefenokee', 'Red Clay State'], Midwest: ['Great Lakes', 'Prairie State', 'Ohio Valley', 'Wabash Tech', 'Northern Plains', 'Iron Range'], West: ['Sierra', 'Cascadia', 'Mesa State', 'Golden Coast', 'High Desert', 'Redwood Tech'], East: ['Chesapeake', 'Hudson', 'Blue Ridge', 'Allegheny State', 'Cape Ann', 'Piedmont'], 'Small schools': ['Millbrook', 'Saint Aldric', 'Harlan Valley', 'Eastfield A&M', 'Tamarack', 'Fort Bell'] };
  const FIRST = 'Marcus Tyler DeShawn Cole Andre Jalen Mike Trey Isaiah Brandon Chris Darnell Luke Khalil Ryan Terrell Austin Malik Jordan Eli Devin Cam Xavier Josh Rashad Nate Tavon Will Derrick Hunter Kenny Omar Zach Curtis Dante Ben Julian Reggie Wes Tariq Sam Lamont Grant Amari Troy Vince Kofi Mateo Damon Cedric Miles Garrett Quincy Rico Silas Theo Uriah Vaughn Wade Zeke'.split(' ');
  const LAST = 'Walker Hayes Brooks Coleman Okafor Mitchell Reed Sanders Boone Griffin Pryor Vance Dawson Holloway Banks Kowalski Fuller Tate Ramsey Whitfield Crowder Mercer Stokes Bell Navarro Hargrove Pierce Lofton Sizemore Gaines Tillman Beasley Rourke Faleolo Drummond Easley Winslow Cobb Haskins Moreau Ledford Oyelaran Penn Quarles Rivers Shelby Thornton Upshaw Varga Wilkes Yates Zeller Abbott Bishop Corbin Dupree Eubanks Flowers Goodwin Aldridge Barlow Chatman Delacroix Easton Farrow Gentry Hollis Ingram Jeffcoat Kendrick Lawson McCray Nash Overton Pettway Rollins Strickland Tolliver Underwood Venable Whitlock Yarbrough'.split(' ');
  const CAP = 218, MAXR = 46, CAMPR = 62, WEEKS = 17, ROUNDS = 7, DEADLINE = 11, BUDGET = 30;
  const name = () => pick(FIRST) + ' ' + pick(LAST);

  // ---------- players ----------
  let nid = 1;
  const setOvr = p => { p.ovr = Math.round(avg(p.sk)); return p; };
  function player(pos, ovr, age) {
    const o = [0, 0, 0, 0].map(() => norm(0, 5.5)), m = avg(o), c = R();
    const p = { id: nid++, n: name(), pos, age, sk: o.map(x => Math.round(clamp(ovr + x - m, 38, 99))), pot: 0, mor: ri(62, 82), inj: 0, frag: r1(clamp(Math.exp(norm(0, .45)), .4, 3)), chr: c < .13 ? 'leader' : c < .36 ? 'worker' : c < .76 ? 'quiet' : c < .91 ? 'coaster' : 'trouble', z: r1(clamp(norm(), -1.6, 1.6)), s: {}, c: null };
    setOvr(p); p.pot = Math.round(clamp(p.ovr + (age < 28 ? Math.max(0, norm((27 - age) * 1.5, 4)) : 0), p.ovr, 99)); return p;
  }
  const bump = (p, d) => { const s = Math.sign(d); for (let i = Math.abs(d) * 4; i > 0; i--) { const k = ri(0, 3); p.sk[k] = clamp(p.sk[k] + s, 35, 99); } setOvr(p); };
  const market = p => { const v = p.age < 26 ? p.ovr + (p.pot - p.ovr) * .2 : p.ovr, old = p.pos === 'QB' || p.pos === 'K' ? 4 : 0, a = p.age - old; return r1(.9 + PAY[p.pos] * Math.pow(clamp((v - 60) / 36, 0, 1), 1.75) * (a >= 33 ? .5 : a >= 30 ? .78 : 1)); };
  const deal = (p, y, s = market(p), g = .4) => { p.c = { s: r1(s), y, g: r1(s * g) }; return p; }; // g = guaranteed dollars per remaining year
  const payroll = t => r1(sum(t.ros.map(p => p.c.s)) + t.dead), room = t => r1(CAP - payroll(t));
  const potView = p => p.age > 27 ? p.ovr : Math.round(clamp(p.pot + p.z * 3, p.ovr, 99));

  // ---------- coaches and scouts ----------
  const ROLE = { hc: 'Head coach', oc: 'Offensive coordinator', dc: 'Defensive coordinator' };
  function coach(role, q) {
    const c = { id: nid++, n: name(), age: ri(36, 64), role, tac: 0, dev: 0, lead: 0, z: [norm(), norm(), norm()].map(v => r1(clamp(v, -1.4, 1.4))), w: 0, l: 0, sch: role === 'oc' ? pick(Object.keys(OFFS)) : role === 'dc' ? pick(Object.keys(DEFS)) : '' };
    for (const k of ['tac', 'dev', 'lead']) c[k] = Math.round(clamp(norm(q, 8), 45, 97));
    c.s = coachPay(c); c.y = ri(2, 4); return c;
  }
  const coachPay = c => { const q = clamp((c.tac * .5 + c.dev * .3 + c.lead * .2 - 55) / 35, 0, 1); return r1(c.role === 'hc' ? 3.5 + 11 * q * q : .9 + 4.2 * q * q); };
  const coachView = (c, known) => ['tac', 'dev', 'lead'].map((k, i) => known || c.k ? c[k] : Math.round(clamp(c[k] + c.z[i] * 7, 45, 97)));
  const scout = q => { const r = Math.round(clamp(norm(q, 10), 45, 97)); return { id: nid++, n: name(), r, s: r1(.4 + 1.5 * Math.pow((r - 45) / 50, 2)), f: { m: 'pos', v: 'All' } }; };
  const staffCost = L => { const f = L.teams[L.me].staff; return r1(f.hc.s + f.oc.s + f.dc.s + sum(L.scouts.map(x => x.s)) + L.buy); };
  const assistant = role => Object.assign(coach(role, 58), { int: 1, y: 1, k: 1 });

  // ---------- ratings ----------
  const fit = (t, p) => { const m = (OFFS[t.staff.oc.sch][1][p.pos] != null ? OFFS[t.staff.oc.sch] : DEFS[t.staff.dc.sch])[1], i = m[p.pos]; return i == null ? 0 : clamp((p.sk[i] - p.ovr) * .3, -3, 3); };
  const today = (t, p) => p.ovr + fit(t, p) + (p.mor - 70) / 14;
  const byPos = (t, pos) => t.ros.filter(p => p.pos === pos);
  const depth = (t, pos) => { const yo = t.plan === 'kids' ? p => p.age < 25 ? 3 : 0 : () => 0; return byPos(t, pos).map(p => [p, (p.inj ? -100 : 0) + today(t, p) + yo(p)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); };
  const starters = (t, pos) => depth(t, pos).slice(0, START[pos]);
  const unit = (t, pos) => avg(starters(t, pos).map(p => p.ovr + fit(t, p)));
  const strength = t => { const u = {}; for (const p of POS) u[p] = unit(t, p); const o = u.QB * .3 + u.RB * .1 + u.WR * .2 + u.TE * .07 + u.OL * .33, d = u.DL * .33 + u.LB * .23 + u.CB * .24 + u.S * .2; return { off: Math.round(o), def: Math.round(d), all: (o + d) / 2 }; };
  const needs = t => POS.filter(p => p !== 'K').map(p => [p, unit(t, p) + (byPos(t, p).length < TEMPLATE[p] ? -3 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);

  // ---------- new league ----------
  function newLeague(gm, me) {
    nid = 1;
    const L = { v: 1, year: 2026, week: 0, phase: 'season', me, gm: { n: gm, w: 0, l: 0, t: 0, titles: 0, yrs: 0 }, news: [], inbox: [], fa: [], pk: [], hist: [], scouts: [66, 70, 74, 62].map(scout), pool: [], spool: [], buy: 0, reports: [], neg: {}, tag: 0 };
    L.teams = TEAMS.map((a, id) => {
      const q = norm(0, 2.6), t = { id, city: a[0], name: a[1], ab: a[2], c1: a[3], c2: a[4], div: Math.floor(id / 4), conf: id < 16 ? 0 : 1, ros: [], dead: 0, dead2: 0, trust: 55, plan: 'normal', staff: { hc: coach('hc', norm(71, 5)), oc: coach('oc', norm(69, 5)), dc: coach('dc', norm(69, 5)) } };
      for (const pos of POS) for (let i = 0; i < TEMPLATE[pos]; i++) { const st = i < START[pos]; const p = player(pos, norm(st ? 76 : 65, st ? 6.5 : 4) + q, ri(st ? 23 : 22, st ? 32 : 28)); t.ros.push(deal(p, ri(1, 4), market(p) * clamp(norm(.92, .12), .6, 1.2))); }
      const pay = payroll(t); if (pay > CAP - 13) for (const p of t.ros) deal(p, p.c.y, Math.max(.9, p.c.s * (CAP - 13) / pay)); else t.dead = r1(Math.max(0, CAP - 28 - pay) * .9); // the last GM's mistakes
      return t;
    });
    for (const c of Object.values(L.teams[me].staff)) c.k = 1;
    for (const pos of POS) for (let i = 0; i < 9; i++) L.fa.push(player(pos, norm(62, 4), ri(24, 32)));
    addPicks(L, L.year + 1); addPicks(L, L.year + 2); for (const t of L.teams) legal(L, t); startSeason(L); return L;
  }
  const addPicks = (L, y) => { for (let r = 1; r <= ROUNDS; r++) for (let t = 0; t < 32; t++) L.pk.push({ id: nid++, y, r, o: t, t }); };
  function startSeason(L) {
    L.week = 0; L.phase = 'season'; L.po = null; L.res = []; L.goalw = 0; L.reports = []; L.reel = null; L.last = null; L.iv = 10; L.wo = 5; L.ci = 5; L.rec = [];
    for (const t of L.teams) { t.rec = { w: 0, l: 0, t: 0, pf: 0, pa: 0, dw: 0, cw: 0 }; for (const p of t.ros) { p.s = {}; p.inj = 0; p.mor = clamp(Math.round(p.mor * .6 + 28), 30, 99); } }
    schedule(L); makeClass(L); refreshPool(L, 3);
    const rank = rankBy(L).indexOf(L.me); L.goal = rank < 6 ? 11 : rank < 13 ? 9 : rank < 22 ? 7 : 5;
    news(L, `The ${L.year} season opens. The owner expects at least ${L.goal} wins.`);
  }
  // Every week is a full slate: 6 division weeks, 4 against another conference division, 4 across, 3 more inside the conference.
  function schedule(L) {
    const D = d => shuffle([0, 1, 2, 3].map(i => d * 4 + i)), RR = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]], wk = Array.from({ length: WEEKS }, () => []);
    for (let d = 0; d < 8; d++) { const t = D(d); RR.forEach((r, i) => { wk[i].push([t[r[0]], t[r[1]]], [t[r[2]], t[r[3]]]); wk[i + 3].push([t[r[1]], t[r[0]]], [t[r[3]], t[r[2]]]); }); }
    const y = L.year, cross = (a, b, w0, n) => { const x = D(a), z = D(b); for (let w = 0; w < n; w++) for (let i = 0; i < 4; i++) wk[w0 + w].push((w + i) % 2 ? [x[i], z[(i + w) % 4]] : [z[(i + w) % 4], x[i]]); };
    const pair = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]], p1 = pair[y % 3], p2 = pair[(y + 1) % 3];
    for (const c of [0, 4]) { for (const [a, b] of p1) cross(a + c, b + c, 6, 4); for (const [a, b] of p2) cross(a + c, b + c, 14, 3); }
    for (let d = 0; d < 4; d++) cross(d, 4 + (d + y) % 4, 10, 4);
    L.sched = shuffle(wk);
  }
  const pct = r => (r.w + r.t / 2) / Math.max(1, r.w + r.l + r.t);
  const cmp = (a, b) => pct(b.rec) - pct(a.rec) || b.rec.dw - a.rec.dw || b.rec.cw - a.rec.cw || (b.rec.pf - b.rec.pa) - (a.rec.pf - a.rec.pa);
  const division = (L, d) => L.teams.filter(t => t.div === d).sort(cmp);
  const rankBy = L => L.teams.map(t => [t.id, strength(t).all + (t.staff.hc.tac - 70) / 14]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const seeds = (L, c) => { const w = [0, 1, 2, 3].map(d => division(L, c * 4 + d)[0]).sort(cmp), o = L.teams.filter(t => t.conf === c && !w.includes(t)).sort(cmp).slice(0, 3); return [...w, ...o].map(t => t.id); };
  const news = (L, s, hot) => { L.news.unshift({ w: L.phase === 'season' ? 'Week ' + Math.min(L.week + 1, WEEKS) : L.phase === 'playoffs' ? 'Playoffs' : 'Offseason', s, hot: hot ? 1 : 0 }); L.news.length = Math.min(L.news.length, 40); };
  const slate = L => L.phase === 'season' ? L.sched[L.week] : L.phase === 'playoffs' ? L.po.games : [];
  const myGame = L => slate(L).find(g => g.includes(L.me));

  // ---------- games ----------
  function side(t) {
    const d = {}, e = {}; for (const pos of POS) d[pos] = depth(t, pos); for (const p of t.ros) e[p.id] = today(t, p) + S.norm(0, 1.2);
    const o = OFFS[t.staff.oc.sch], f = DEFS[t.staff.dc.sch], hc = (t.staff.hc.tac - 70) / 13 + (t.staff.hc.lead - 70) / 40 - (t.plan === 'kids' ? .5 : 0) + (t.plan === 'now' ? .5 : 0);
    return { id: t.id, name: t.name, depth: d, eff: e, off: (t.staff.oc.tac - 70) / 9 + hc, def: (t.staff.dc.tac - 70) / 9 + hc, tend: { run: o[2], deep: o[3], blitz: f[2] } };
  }
  function playGame(L, h, a, po, reel) { return S.play(S.newGame([side(L.teams[h]), side(L.teams[a])], po), reel); }
  function advance(L) { // one week
    const po = L.phase === 'playoffs', won = [], me = L.teams[L.me];
    L.neg = {}; L.inbox = L.inbox.filter(m => m.keep);
    scoutWeek(L);
    for (const [h, a] of slate(L)) {
      const mine = h === L.me || a === L.me, reel = mine ? [] : null, g = playGame(L, h, a, po, reel), t = [L.teams[h], L.teams[a]];
      won.push(g.score[0] >= g.score[1] ? h : a);
      for (const s of [0, 1]) {
        const m = g.score[s] - g.score[1 - s], x = t[s], y = t[1 - s], hc = x.staff.hc;
        if (!po) { const r = x.rec; r.pf += g.score[s]; r.pa += g.score[1 - s]; if (m > 0) { r.w++; if (x.div === y.div) r.dw++; if (x.conf === y.conf) r.cw++; } else if (m < 0) r.l++; else r.t++; }
        if (m > 0) hc.w++; else if (m < 0) hc.l++;
        for (const p of x.ros) {
          const q = g.st[p.id]; if (q) for (const k in q) p.s[k] = (p.s[k] || 0) + q[k];
          if (p.inj) p.inj--; else if (g.out[p.id] >= 1 && R() < .5 + p.frag * .4) p.inj = Math.ceil(g.out[p.id] * (.6 + p.frag * .4));
          p.mor = clamp(p.mor + (m > 0 ? 1 : m < 0 ? -1 : 0) + (R() < Math.abs(hc.lead - 70) / 90 ? Math.sign(hc.lead - 70) : 0), 25, 99);
        }
        for (const pos of POS) for (const p of g.side[s].depth[pos].slice(0, START[pos])) p.s.gs = (p.s.gs || 0) + 1;
      }
      if (mine) {
        const s = h === L.me ? 0 : 1, m = g.score[s] - g.score[1 - s];
        L.gm[m > 0 ? 'w' : m < 0 ? 'l' : 't']++; me.trust = clamp(me.trust + (m > 0 ? 2 : m < 0 ? -2 : 0), 0, 100);
        const st = Object.entries(g.st).map(([id, v]) => [me.ros.find(p => p.id === +id), v]).filter(x => x[0]);
        L.last = { ids: g.ids, sc: g.score, lines: g.lines, ts: g.ts, st: st.map(([p, v]) => ({ id: p.id, v })), hurt: me.ros.filter(p => g.out[p.id] >= 1 && p.inj).map(p => p.id), po: po ? L.po.round : -1 };
        L.reel = highlights(reel, s);
        if (g.st) for (const p of me.ros) if (p.inj && g.out[p.id] >= 1) news(L, `${p.n} (${p.pos}) is hurt. Out ${p.inj} week${p.inj > 1 ? 's' : ''}.`, 1);
        news(L, `${me.name} ${m > 0 ? 'beat' : m < 0 ? 'lose to' : 'tie'} the ${t[1 - s].name} ${g.score[s]}-${g.score[1 - s]}.`, 1);
      }
      L.res.push({ w: L.week, po: po ? 1 : 0, ids: [h, a], sc: g.score });
    }
    if (po) for (const t of L.teams) if (!slate(L).flat().includes(t.id)) for (const p of t.ros) if (p.inj) p.inj--;
    for (const t of L.teams) if (t.id !== L.me) legal(L, t, true);
    L.week++;
    if (!po) { if (L.week >= WEEKS) startPlayoffs(L); else { cpuTrades(L); mail(L); } } else nextRound(L, won);
  }
  function highlights(reel, me) {
    return reel.filter(r => r.ev.k !== 'period' && r.ev.k !== 'flag' && (r.ev.hot || r.ev.k === 'sack')).map(r => ({ r, v: (r.ev.td != null ? 6 : 0) + (r.ev.k === 'int' || r.ev.fum ? 5 : 0) + Math.min(6, Math.abs(r.ev.gain) / 7) + (r.ev.k === 'fg' && r.was.q >= 4 ? 4 : 0) + (r.was.q >= 4 && Math.abs(r.was.score[0] - r.was.score[1]) < 9 ? 4 : 0) + R() }))
      .sort((a, b) => b.v - a.v).slice(0, 6).map(x => x.r).sort((a, b) => a.was.q - b.was.q || b.was.clock - a.was.clock);
  }
  function startPlayoffs(L) {
    L.phase = 'playoffs'; L.po = { round: 0, seeds: [0, 1].map(c => seeds(L, c)), games: [] }; L.po.alive = L.po.seeds.map(s => s.slice()); pairUp(L); L.awards = awards(L);
    news(L, L.po.seeds.flat().includes(L.me) ? 'You are in the playoffs.' : 'You missed the playoffs.', 1);
  }
  function pairUp(L) { // best seed left hosts the worst; odd team out is the top seed's bye
    const P = L.po; P.games = []; P.bye = [];
    if (P.alive[0].length === 1) { P.games = [[P.alive[0][0], P.alive[1][0]]]; return; }
    for (const a of P.alive) { const b = a.slice(); if (b.length % 2) P.bye.push(b.shift()); while (b.length) P.games.push([b.shift(), b.pop()]); }
  }
  function nextRound(L, won) {
    const P = L.po; if (P.alive[0].length === 1 && P.alive[1].length === 1) { L.champ = won[0]; endSeason(L); return; }
    const keep = [...won, ...P.bye]; P.alive = P.alive.map(a => a.filter(id => keep.includes(id))); P.round++; pairUp(L);
  }
  const PTS = { ptd: 6, py: .05, int: -4, ry: .1, rtd: 6, rey: .09, retd: 6, sk: 7, di: 9, tk: .6, dtd: 6 };
  const prod = p => sum(Object.keys(PTS).map(k => (p.s[k] || 0) * PTS[k])) * (p.pos === 'QB' ? .8 : p.pos === 'RB' || p.pos === 'WR' || p.pos === 'TE' ? 1.15 : 1.25);
  function awards(L) {
    const all = L.teams.flatMap(t => t.ros.map(p => ({ p, t, v: prod(p) + pct(t.rec) * 70 }))), top = f => { const x = all.filter(f).sort((a, b) => b.v - a.v)[0]; return x && { n: x.p.n, pos: x.p.pos, t: x.t.id, id: x.p.id }; };
    return { mvp: top(() => true), dpoy: top(x => ['DL', 'LB', 'CB', 'S'].includes(x.p.pos)), roy: top(x => x.p.dr && x.p.dr.y === L.year) };
  }

  // ---------- scouting ----------
  const AVG_SZ = { QB: [75, 222, 4.8], RB: [70, 212, 4.5], WR: [73, 200, 4.46], TE: [77, 250, 4.7], OL: [77, 312, 5.2], DL: [76, 285, 4.85], LB: [74, 236, 4.65], CB: [71, 192, 4.44], S: [72, 204, 4.52], K: [72, 195, 4.95] };
  const FAST = { QB: 3, RB: 0, WR: 0, TE: 3, OL: 3, DL: 3, LB: 3, CB: 2, S: 0, K: 0 };
  const truth = p => p.ovr * .38 + p.pot * .62, SLOT = { QB: 3.5, RB: -2, WR: .5, TE: -1.5, OL: .5, DL: 1, LB: -.5, CB: .5, S: -1, K: -16 };
  function makeClass(L) {
    const c = [], M = { QB: 7, RB: 10, WR: 16, TE: 6, OL: 20, DL: 17, LB: 13, CB: 13, S: 9, K: 2 };
    for (let i = 0; i < 280; i++) {
      const pos = weighted(M), p = player(pos, Math.min(79, 52.5 + expo(6.6) + norm(0, 2.6)), ri(21, 23)); p.pot = Math.round(clamp(p.ovr + Math.abs(norm(7.6, 5.2)), p.ovr + 1, 99));
      const reg = weighted({ South: 30, Midwest: 23, West: 20, East: 17, 'Small schools': 10 }), sm = reg === 'Small schools'; const sz = AVG_SZ[pos];
      Object.assign(p, { reg, col: pick(REGIONS[reg]), con: r1(truth(p) + SLOT[pos] + norm(0, sm ? 5 : 3.5) - (sm ? 2.5 : 0)), nz: [0, 0, 0, 0, 0].map(() => r1(clamp(norm(), -1.5, 1.5))), k: sm ? 4 : 14, adj: 0, star: 0, luck: r1(clamp(norm(1, .16), .6, 1.4)), ht: Math.round(norm(sz[0], 1.4)), wt: Math.round(norm(sz[1], sz[1] * .035)) });
      p.forty = Math.round((sz[2] - (p.sk[FAST[pos]] - 64) * .006 + norm(0, .035)) * 100) / 100; c.push(p);
    }
    c.sort((a, b) => b.con - a.con).forEach((p, i) => { p.rk = i + 1; if (i < 40) p.k += 8; }); L.cls = c;
  }
  const sig = p => 13 * (1 - p.k / 100) + .6;
  function view(p) { // what your staff believes, and how unsure they are
    const s = sig(p), sk = p.sk.map((v, i) => Math.round(clamp(v + p.nz[i] * s, 35, 99))), ovr = Math.round(avg(sk)), pot = Math.round(clamp(Math.max(ovr, p.pot + p.nz[4] * s * .9), 40, 99));
    return { sk, ovr, pot, s: Math.round(s), g: ovr * .38 + pot * .62 + SLOT[p.pos] + p.adj };
  }
  const letter = g => g >= 81 ? 'A+' : g >= 78 ? 'A' : g >= 75 ? 'A-' : g >= 72.5 ? 'B+' : g >= 70 ? 'B' : g >= 67.5 ? 'B-' : g >= 65 ? 'C+' : g >= 62 ? 'C' : g >= 59 ? 'C-' : 'D';
  const learn = (p, n) => { p.k = Math.min(97, Math.round(p.k + (100 - p.k) * n / 100)); };
  function note(p) {
    const v = view(p), hi = v.sk.indexOf(Math.max(...v.sk)), lo = v.sk.indexOf(Math.min(...v.sk)), n = SKILLS[p.pos], up = v.pot - v.ovr;
    return `${pick(['Love the', 'Stands out for his', 'Best trait is his'])} ${n[hi].toLowerCase()} (${v.sk[hi]}). ${pick(['Worried about his', 'Needs work on his', 'Not sold on his'])} ${n[lo].toLowerCase()} (${v.sk[lo]}). ${up > 13 ? 'Raw, with a high ceiling.' : up < 6 ? 'Close to what he will be.' : 'Room to grow.'}${p.k > 55 && p.chr !== 'quiet' ? ' ' + CHAR[p.chr][0] + '.' : ''}`;
  }
  function scoutWeek(L) {
    if (!L.cls || !L.cls.length || L.phase !== 'season') return; const out = [];
    for (const s of L.scouts) {
      const pw = 9 + (s.r - 55) * .42; let pool;
      if (s.f.m === 'p') { const p = L.cls.find(x => x.id === s.f.v); if (p) { learn(p, pw * 2); out.push({ p: p.id, by: s.n, s: note(p) }); if (p.k > 88) s.f = { m: 'pos', v: 'All' }; continue; } s.f = { m: 'pos', v: 'All' }; }
      if (s.f.m === 'star') pool = L.cls.filter(p => p.star); else if (s.f.m === 'reg') pool = L.cls.filter(p => p.reg === s.f.v); else pool = L.cls.filter(p => s.f.v === 'All' ? p.rk <= 230 : p.pos === s.f.v);
      pool = pool.filter(p => p.k < 85).map(p => [p, p.rk * (.5 + R()) + p.k * 1.2]).sort((a, b) => a[1] - b[1]).slice(0, 6).map(x => x[0]);
      pool.forEach(p => learn(p, pw)); const b = pool.sort((x, y) => view(y).g - view(x).g)[0]; if (b) out.push({ p: b.id, by: s.n, s: note(b) });
    }
    L.reports = out.concat(L.reports).slice(0, 16);
  }
  function interview(L, p) { if (L.iv < 1 || p.ivd) return false; L.iv--; p.ivd = 1; learn(p, 18); return true; }
  function workout(L, p) { if (L.wo < 1 || p.wod) return false; L.wo--; p.wod = 1; learn(p, 50); return true; }
  const knowChar = p => p.ivd || p.k > 55 || p.c, knowMed = p => p.wod || p.k > 70 || p.c;
  function college(L, p) { // season line so far, 12 games
    const f = L.phase === 'season' ? Math.min(1, L.week / 13) : 1, l = p.luck, o = p.ovr - 58, n = v => Math.max(0, Math.round(v * l * f));
    switch (p.pos) { case 'QB': return `${n(2300 + o * 62).toLocaleString()} yds, ${n(16 + o * .7)} TD, ${Math.round(Math.max(2, 13 - (p.sk[2] - 60) * .3) * f)} INT`; case 'RB': return `${n(620 + o * 38).toLocaleString()} yds, ${n(5 + o * .4)} TD`; case 'WR': return `${n(38 + o * 1.7)} rec, ${n(480 + o * 30).toLocaleString()} yds, ${n(4 + o * .3)} TD`; case 'TE': return `${n(24 + o)} rec, ${n(270 + o * 17)} yds`; case 'OL': return `${Math.max(0, Math.round((6 - o * .2) * f / l))} sacks allowed`; case 'DL': return `${n(24 + o)} tkl, ${n(3 + o * .32)} sacks`; case 'LB': return `${n(52 + o * 2)} tkl, ${n(2 + o * .15)} sacks`; case 'K': return `${n(13 + o * .2)} of ${Math.round(20 * f)} FG`; default: return `${n(34 + o)} tkl, ${n(1.4 + o * .13)} INT`; }
  }

  // ---------- roster and contracts ----------
  const limit = L => ['season', 'playoffs'].includes(L.phase) ? MAXR : CAMPR;
  function release(L, t, p) {
    t.ros.splice(t.ros.indexOf(p), 1); if (t.id === L.me && p.c.y > 0) { t.dead = r1(t.dead + p.c.g); t.dead2 = r1(t.dead2 + p.c.g * (p.c.y - 1)); }
    p.c = null; p.day = 0; L.fa.push(p);
  }
  const want = (L, p) => r1(Math.max(.9, market(p) * (L.phase === 'fa' ? 1.15 - .08 * (L.day - 1) : ['season', 'playoffs'].includes(L.phase) ? .7 : L.phase === 'resign' ? 1 : .82)));
  const prefers = p => p.age < 28 ? 4 : p.age < 31 ? 3 : p.age < 33 ? 2 : 1;
  // 1.0 or more means he signs.
  function interest(L, p, s, y, g) {
    const t = L.teams[L.me], own = t.ros.includes(p), b = own ? market(p) * (['season', 'playoffs'].includes(L.phase) ? .97 : 1) : want(L, p), w = pct(t.rec);
    let need = b * (own ? p.mor < 45 ? 1.2 : p.mor > 80 ? .93 : 1 : 1) * (w > .6 ? .96 : w < .3 && t.rec.l > 4 ? 1.06 : 1);
    return s / Math.max(.9, need) * (1 - Math.abs(y - prefers(p)) * .035 + (g - .4) * .3);
  }
  function offer(L, p, s, y, g) {
    const t = L.teams[L.me], own = t.ros.includes(p), left = 3 - (L.neg[p.id] || 0);
    if (left <= 0) return { no: `${last(p)}'s agent has stopped taking your calls for now.` };
    if (!own && t.ros.length >= limit(L)) return { no: `Your roster is full (${limit(L)}).` };
    if (payroll(t) - (own ? p.c.s : 0) + s > CAP && s > .9) return { no: 'You do not have the cap room.' };
    if (own && p.mor < 32) return { no: `${last(p)} wants out and will not talk.` };
    const i = interest(L, p, s, y, g);
    if (i < .995) { L.neg[p.id] = (L.neg[p.id] || 0) + 1; if (own && i < .75) p.mor = clamp(p.mor - 5, 20, 99); return { no: i > .93 ? 'Close, but no. They want a little more.' : i > .8 ? 'They were hoping for better.' : 'They hung up.', left: left - 1 }; }
    const inSeason = own && p.c.y > 0; if (!own) { L.fa.splice(L.fa.indexOf(p), 1); t.ros.push(p); }
    p.c = { s: r1(s), y: y + (inSeason && L.phase === 'season' ? 1 : 0), g: r1(s * g) }; p.mor = clamp(p.mor + 6, 20, 99); news(L, `${p.n} (${p.pos}) signs for ${y} year${y > 1 ? 's' : ''}, $${r1(s)}M a year.`, 1); return { ok: 1 };
  }
  const tagCost = p => r1(Math.max(market(p) * 1.22, PAY[p.pos] * .3));
  function useTag(L, p) { const t = L.teams[L.me], s = tagCost(p); if (L.tag) return 'You already used the tag this year.'; if (payroll(t) - p.c.s + s > CAP) return 'You do not have the cap room.'; p.c = { s, y: 1, g: s }; p.mor = clamp(p.mor - 8, 20, 99); L.tag = 1; news(L, `You tag ${p.n} for one year at $${s}M.`, 1); return ''; }
  const cpuSign = (L, t, p, y) => { L.fa.splice(L.fa.indexOf(p), 1); deal(p, y, want(L, p)); t.ros.push(p); };
  function legal(L, t, soft) { // keep a computer team (or a new one) stocked, under the cap and under the roster limit
    for (const pos of POS) {
      const min = TEMPLATE[pos] - (soft ? 1 : 0), ok = () => { const b = byPos(t, pos); return b.length >= min && b.filter(p => !p.inj).length >= START[pos]; };
      while (!ok()) { const f = L.fa.filter(p => p.pos === pos && !p.inj && (want(L, p) < 1.3 || room(t) > want(L, p))).sort((a, b) => b.ovr - a.ovr)[0]; if (f) cpuSign(L, t, f, 1); else t.ros.push(deal(player(pos, norm(57, 3), ri(22, 25)), 1, .9)); }
      if (!soft) { const d = byPos(t, pos).sort((a, b) => keep(b) - keep(a)); while (d.length > TEMPLATE[pos] + 1) release(L, t, d.pop()); }
    }
    while (t.ros.length > MAXR && t.id !== L.me) release(L, t, t.ros.slice().filter(p => byPos(t, p.pos).length > TEMPLATE[p.pos]).sort((a, b) => keep(a) - keep(b))[0]);
    let n = 0; while (payroll(t) > CAP && t.id !== L.me && n++ < 30) { const p = t.ros.filter(q => q.c.s > 2).sort((a, b) => keep(a) / a.c.s - keep(b) / b.c.s)[0]; if (!p) break; release(L, t, p); if (byPos(t, p.pos).length < TEMPLATE[p.pos] || byPos(t, p.pos).filter(q => !q.inj).length < START[p.pos]) t.ros.push(deal(player(p.pos, norm(60, 3), ri(22, 26)), 1, .9)); }
  }
  const keep = p => p.ovr * .7 + p.pot * .3 + (p.dr && p.age < 24 ? 3 : 0);
  const short = t => POS.filter(pos => byPos(t, pos).filter(p => !p.inj).length < START[pos]);
  function autoFill(L) { const t = L.teams[L.me], out = []; for (const pos of short(t)) while (byPos(t, pos).filter(p => !p.inj).length < START[pos]) { if (t.ros.length >= limit(L)) { const c = t.ros.filter(p => byPos(t, p.pos).filter(q => !q.inj).length > START[p.pos] + 1).sort((a, b) => keep(a) - keep(b))[0]; if (!c) break; release(L, t, c); out.push(`Released ${c.n}`); } const f = L.fa.filter(p => p.pos === pos && !p.inj).sort((a, b) => want(L, a) - want(L, b) || b.ovr - a.ovr)[0]; let p = f; if (f) { L.fa.splice(L.fa.indexOf(f), 1); t.ros.push(deal(f, 1, .9, 0)); } else t.ros.push(p = deal(player(pos, 56, 24), 1, .9, 0)); out.push(`Signed ${p.n} (${pos})`); } return out; }

  // ---------- trades. An asset is 'p<player id>' or 'k<pick id>' ----------
  const pv = n => 900 * Math.exp(-n / 31) + 40 * Math.exp(-n / 100);
  function pickNo(L, k) { // overall slot, projected until the order is final
    if (L.d) { const i = L.d.order.indexOf(k.id); if (i >= 0) return i + 1; }
    if (!L.slot || L.slot.w !== L.week + L.phase + L.year) { const s = rankBy(L), wt = L.phase === 'season' ? Math.min(1, L.week / 12) : 1; L.slot = { w: L.week + L.phase + L.year, o: L.order || L.teams.map(t => [t.id, s.indexOf(t.id) * (1 - wt) + (1 - pct(t.rec)) * 31 * wt]).sort((a, b) => b[1] - a[1]).map(x => x[0]) }; if (!L.order && L.phase === 'season') L.slot.o = L.teams.map(t => [t.id, (31 - s.indexOf(t.id)) * (1 - wt) + (1 - pct(t.rec)) * 31 * wt]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
    const own = L.slot.o.indexOf(k.o); return (k.r - 1) * 32 + (k.y > draftYear(L) ? 16 + (own - 16) * .3 : own) + 1;
  }
  const draftYear = L => L.phase === 'camp' ? L.year + 2 : L.year + 1;
  function worth(p) {
    const old = p.pos === 'QB' || p.pos === 'K' ? 4 : 0, a = p.age - old, x = p.age <= 26 ? p.ovr * .5 + p.pot * .5 : p.ovr, y = p.c ? p.c.y : 1;
    const v = Math.pow(Math.max(0, x - 60), 2.1) * WORTH[p.pos] * (a >= 33 ? .22 : a >= 31 ? .45 : a >= 29 ? .72 : p.age <= 24 ? 1.15 : 1) * (.55 + .15 * Math.min(3, Math.max(0, y)));
    return Math.max(-500, v + (p.c ? (market(p) - p.c.s) * Math.min(3, Math.max(1, y)) * 5 : 0)) * (p.inj > 8 ? .6 : 1);
  }
  const asset = (L, a) => a[0] === 'p' ? L.teams.reduce((f, t) => f || t.ros.find(p => p.id === +a.slice(1)), null) : L.pk.find(k => k.id === +a.slice(1));
  function valueTo(L, t, a) { // how a team sees an asset
    const x = asset(L, a); if (!x) return 0; const lose = pct(t.rec) < .35 && t.rec.l > 5;
    if (a[0] === 'k') return pv(pickNo(L, x)) * (x.y > draftYear(L) ? .8 : 1) * (lose ? 1.08 : 1);
    const v = worth(x), n = unit(t, x.pos), up = x.ovr - n; return v <= 0 ? v : v * (1 + clamp((77 - n) * .012, -.12, .15)) * (up > 3 ? 1.06 : 1) * (lose ? x.age > 28 ? .8 : 1.05 : 1);
  }
  const bundle = v => sum(v.sort((a, b) => b - a).map((x, i) => x > 0 ? x * Math.pow(.9, i) : x));
  function judge(L, c, give, get) { // the user gives `give` to team c for `get`
    const inn = bundle(give.map(a => valueTo(L, c, a))), out = sum(get.map(a => Math.max(0, valueTo(L, c, a)))) * 1.06 + 4; return { inn, out, r: inn / Math.max(1, out) };
  }
  function tradeProblem(L, c, give, get) {
    const me = L.teams[L.me], P = l => l.filter(a => a[0] === 'p').map(a => asset(L, a)), a = P(give), b = P(get), sal = x => sum(x.map(p => p.c.s));
    if (!give.length || !get.length) return 'Put something on each side.';
    if (L.phase === 'playoffs' || (L.phase === 'season' && L.week >= DEADLINE)) return 'The trade deadline has passed.';
    if (a.concat(b).some(p => p.c.y < 1)) return 'Expiring contracts cannot be traded right now.';
    if (sal(b) > sal(a) && payroll(me) - sal(a) + sal(b) > CAP) return 'You would be over the cap.';
    if (sal(a) > sal(b) && payroll(c) - sal(b) + sal(a) > CAP) return 'They cannot fit the salary.';
    if (me.ros.length - a.length + b.length > limit(L)) return 'Your roster would be too big.';
    if (['season'].includes(L.phase)) for (const [t, o, i] of [[me, a, b], [c, b, a]]) { const s = POS.find(pos => byPos(t, pos).length - o.filter(p => p.pos === pos).length + i.filter(p => p.pos === pos).length < START[pos]); if (s) return `${t.name} would be short at ${s}.`; }
    return '';
  }
  function verdict(L, c, give, get) { const why = tradeProblem(L, c, give, get); if (why) return { ok: 0, why, r: 0 }; const j = judge(L, c, give, get); return { ok: j.r >= 1, r: j.r, why: j.r >= 1.25 ? 'They would jump at this.' : j.r >= 1 ? 'They would accept this.' : j.r > .88 ? 'Close. They want a little more.' : j.r > .6 ? 'Not enough for them.' : 'They are not interested.' }; }
  function swap(L, c, give, get) {
    const me = L.teams[L.me], mv = (l, f, t) => { for (const a of l) { const x = asset(L, a); if (a[0] === 'k') x.t = t.id; else { f.ros.splice(f.ros.indexOf(x), 1); t.ros.push(x); x.mor = 70; } } };
    const s = `Trade: ${me.name} send ${give.map(a => label(L, a)).join(', ')} to the ${c.name} for ${get.map(a => label(L, a)).join(', ')}.`; mv(give, me, c); mv(get, c, me); news(L, s, 1); L.inbox = L.inbox.filter(m => m.k !== 'trade' || [...m.give, ...m.get].every(a => { const x = asset(L, a), g = m.give.includes(a); return x && (a[0] === 'k' ? x.t === (g ? L.me : m.c) : L.teams[g ? L.me : m.c].ros.includes(x)); })); if (c.id !== L.me && L.phase === 'season') legal(L, c, true);
  }
  const ordn = n => ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th'][n];
  const label = (L, a) => { const x = asset(L, a); return !x ? '' : a[0] === 'p' ? `${x.n} (${x.pos}, ${x.ovr})` : `${x.y} ${ordn(x.r)}${L.d && x.y === draftYear(L) ? ` (#${Math.round(pickNo(L, x))})` : x.o !== x.t ? ` from ${L.teams[x.o].ab}` : ''}`; };
  const picksOf = (L, t) => L.pk.filter(k => k.t === t.id).sort((a, b) => a.y - b.y || pickNo(L, a) - pickNo(L, b));
  function pay(L, c, budget, min = .72, only) { // what team c would part with, worth up to budget
    let as = picksOf(L, c).map(k => 'k' + k.id); if (!only && L.phase !== 'resign') as = as.concat(c.ros.filter(p => p.c.y > 0 && p.ovr < 80).map(p => 'p' + p.id)); let left = budget; const out = [];
    const v = as.map(a => [a, valueTo(L, c, a)]).filter(x => x[1] > 6).sort((a, b) => b[1] - a[1]);
    for (let i = 0; i < 3 && left > budget * .08; i++) { const o = v.filter(x => x[1] <= left && !out.includes(x[0])); if (!o.length) break; const x = o[ri(0, Math.min(i ? 1 : 2, o.length - 1))]; out.push(x[0]); left -= x[1]; }
    return budget - left >= budget * min && out.length ? out : null;
  }
  function shop(L, a) { // offers for one of your assets
    const out = []; for (const c of shuffle(L.teams.filter(t => t.id !== L.me))) { const v = valueTo(L, c, a); if (v < 12) continue; const get = pay(L, c, (v - 5) / 1.07); if (get && !tradeProblem(L, c, [a], get) && judge(L, c, [a], get).r >= 1) out.push({ c: c.id, give: [a], get, v: sum(get.map(x => valueTo(L, L.teams[L.me], x))) }); }
    return out.sort((x, y) => y.v - x.v).slice(0, 5);
  }
  function sweeten(L, c, give, get) { // the least they would add to say yes
    give = give.slice(); const me = L.teams[L.me];
    for (let n = 0; n < 4; n++) {
      if (judge(L, c, give, get).r >= 1) return tradeProblem(L, c, give, get) ? null : give;
      const pool = picksOf(L, me).map(k => 'k' + k.id).concat(me.ros.filter(p => p.c.y > 0).map(p => 'p' + p.id)).filter(a => !give.includes(a)).map(a => [a, valueTo(L, c, a)]).sort((x, y) => x[1] - y[1]);
      const f = pool.find(([a]) => judge(L, c, give.concat(a), get).r >= 1 && !tradeProblem(L, c, give.concat(a), get)); if (f) return give.concat(f[0]);
      const big = pool.filter(x => x[0][0] === 'k').pop(); if (!big) return null; give.push(big[0]);
    }
    return null;
  }
  function cpuTrades(L) {
    if (L.week >= DEADLINE || R() > .4) return; const o = shuffle(L.teams.filter(t => t.id !== L.me)), sell = o.find(t => pct(t.rec) < .4), buy = o.find(t => t !== sell && pct(t.rec) >= .5); if (!sell || !buy) return;
    const p = sell.ros.filter(q => q.age > 27 && q.ovr > unit(buy, q.pos) + 1 && q.ovr > 75 && q.c.s < room(buy) && q.pos !== 'QB').sort((a, b) => worth(b) - worth(a))[0]; if (!p) return;
    const k = L.pk.filter(x => x.t === buy.id).map(x => [x, pv(pickNo(L, x))]).filter(x => x[1] < worth(p) * 1.2).sort((a, b) => b[1] - a[1])[0]; if (!k) return;
    sell.ros.splice(sell.ros.indexOf(p), 1); buy.ros.push(p); k[0].t = sell.id; legal(L, sell, true); legal(L, buy, true); news(L, `Trade: the ${buy.name} get ${p.n} (${p.pos}, ${p.ovr}) from the ${sell.name} for a ${k[0].y} ${ordn(k[0].r)}.`);
  }

  // ---------- inbox ----------
  function mail(L) {
    const me = L.teams[L.me], add = m => L.inbox.push({ id: nid++, ...m });
    if (L.week < DEADLINE && R() < .45) for (const c of shuffle(L.teams.filter(t => t.id !== L.me)).slice(0, 12)) {
      const p = shuffle(me.ros.filter(q => q.ovr >= 73 && q.pos !== 'K' && q.ovr > unit(c, q.pos) - 1 && worth(q) > 40)).sort(() => R() - .5)[0]; if (!p) continue; const a = 'p' + p.id, get = pay(L, c, valueTo(L, c, a) * (.8 + R() * .16)); if (get && !tradeProblem(L, c, [a], get)) { add({ k: 'trade', c: c.id, give: [a], get }); break; }
    }
    const u = me.ros.filter(p => p.ovr >= 78 && p.c.y === 1 && market(p) > p.c.s * 1.25 && !L.neg[p.id]); if (u.length && R() < .3) add({ k: 'extend', p: pick(u).id });
    const mad = me.ros.filter(p => p.mor < 38 && p.ovr > 72); if (mad.length && R() < .4) add({ k: 'mad', p: pick(mad).id });
    if (L.week === DEADLINE - 1) add({ k: 'note', s: 'Trades close after this week. Contenders are buying, and losing teams will sell veterans for picks.' });
    const hc = me.staff.hc; if (me.rec.l - me.rec.w >= 5 && L.week > 7 && R() < .35) add({ k: 'seat', s: `The owner asks how much rope you plan to give ${hc.n}.` });
  }

  // ---------- staff moves ----------
  function refreshPool(L, n) { L.pool = L.pool.filter(() => R() < .35); for (const r in ROLE) while (L.pool.filter(c => c.role === r).length < (r === 'hc' ? n + 2 : n)) L.pool.push(coach(r, norm(r === 'hc' ? 72 : 71, 5))); L.spool = [0, 1, 2, 3].map(() => scout(norm(72, 8))); }
  function fire(L, role) {
    const t = L.teams[L.me], c = t.staff[role]; if (!c.int) { L.buy = r1(L.buy + c.s * Math.max(0, c.y) * .35); if (c.w + c.l < 18 && role === 'hc') t.trust = clamp(t.trust - 7, 0, 100); }
    c.y = 0; if (!c.int) L.pool.push(c); news(L, `You fire ${ROLE[role].toLowerCase()} ${c.n}.`, 1);
    if (role === 'hc') { const up = t.staff.oc.tac >= t.staff.dc.tac ? 'oc' : 'dc', x = t.staff[up]; t.staff.hc = { ...x, role: 'hc', int: 1, tac: x.tac - 3, sch: '', old: up, y: 1 }; t.staff[up] = assistant(up); t.staff[up].sch = x.sch; news(L, `${x.n} takes over as interim head coach.`); }
    else { const s = c.sch; t.staff[role] = assistant(role); t.staff[role].sch = s; }
    for (const p of t.ros) p.mor = clamp(p.mor + ri(-3, 3), 20, 99);
  }
  function meet(L, c) { if (L.ci < 1 || c.k) return false; L.ci--; c.k = 1; return true; }
  function hire(L, c, y = 3) {
    const t = L.teams[L.me], cur = t.staff[c.role], ask = coachPay(c); if (!cur.int) return `Fire ${cur.n} first.`;
    if (staffCost(L) - cur.s + ask > BUDGET) return `Over the $${BUDGET}M staff budget.`;
    L.pool.splice(L.pool.indexOf(c), 1); c.k = 1; c.s = ask; c.y = y; c.w = c.l = 0; delete c.int; t.staff[c.role] = c; news(L, `${c.n} is your new ${ROLE[c.role].toLowerCase()}.`, 1); return '';
  }
  function promote(L, role) { const t = L.teams[L.me], x = t.staff[role]; if (!t.staff.hc.int) return `Fire ${t.staff.hc.n} first.`; if (x.int) return 'An interim cannot be promoted.'; const h = { ...x, role: 'hc', sch: '', w: 0, l: 0, y: 3, k: 1 }; h.s = coachPay(h); if (staffCost(L) - t.staff.hc.s - x.s + h.s + 1 > BUDGET) return `Over the $${BUDGET}M staff budget.`; t.staff.hc = h; const s = x.sch; t.staff[role] = assistant(role); t.staff[role].sch = s; news(L, `You promote ${x.n} to head coach.`, 1); return ''; }
  function keepInterim(L) { const t = L.teams[L.me], h = t.staff.hc; if (!h.int) return ''; const s = coachPay(h); if (staffCost(L) - h.s + s > BUDGET) return 'Over the staff budget.'; delete h.int; h.s = s; h.y = 2; h.w = h.l = 0; news(L, `${h.n} gets the head coaching job for good.`, 1); return ''; }
  function hireScout(L, s) { if (L.scouts.length >= 6) return 'Six scouts is the most you can carry.'; if (staffCost(L) + s.s > BUDGET) return `Over the $${BUDGET}M staff budget.`; L.spool.splice(L.spool.indexOf(s), 1); L.scouts.push(s); return ''; }
  function carousel(L) { // computer teams change coaches
    for (const t of L.teams) if (t.id !== L.me) for (const r in ROLE) {
      const c = t.staff[r], w = pct(t.rec), go = c.y < 1 && R() < .3 || (r === 'hc' ? w < .3 && R() < .6 || w < .42 && R() < .15 : w < .4 && R() < .22); if (!go) { if (c.y < 1) c.y = 3; continue; }
      const n = L.pool.filter(x => x.role === r && x.id !== c.id).sort((a, b) => b.tac + b.dev * .4 + norm(0, 8) - a.tac - a.dev * .4)[0] || coach(r, norm(70, 5)); if (L.pool.includes(n)) L.pool.splice(L.pool.indexOf(n), 1);
      c.y = 0; c.w = c.l = 0; if (R() < .6) L.pool.push(c); n.y = 4; n.w = n.l = 0; n.s = coachPay(n); t.staff[r] = n; if (r === 'hc') news(L, `The ${t.name} hire ${n.n} as head coach.`);
    }
  }

  // ---------- offseason ----------
  function endSeason(L) {
    const me = L.teams[L.me], r = me.rec, P = L.po, made = P.seeds.flat().includes(L.me), won = L.champ === L.me; L.gm.yrs++; if (won) L.gm.titles++;
    const d = (r.w - L.goal) * 4 + (made ? 8 : 0) + (won ? 30 : 0); me.trust = Math.round(clamp(me.trust * .7 + 16 + d, 0, 100));
    const inn = P.seeds.flat(), rest = L.teams.slice().sort(cmp).reverse().map(t => t.id); L.order = rest.filter(i => !inn.includes(i)).concat(rest.filter(i => inn.includes(i) && i !== L.champ), L.champ);
    L.hist.unshift({ y: L.year, champ: L.champ, me: L.me, rec: `${r.w}-${r.l}${r.t ? '-' + r.t : ''}`, made: made ? 1 : 0, mvp: L.awards.mvp }); L.review = { w: r.w, l: r.l, t: r.t, goal: L.goal, made, won, champ: L.champ, fired: me.trust < 18 };
    const line = p => { p.log = [{ y: L.year, t: (L.teams.find(t => t.ros.includes(p)) || { ab: 'FA' }).ab, o: p.ovr, s: p.s }].concat(p.log || []).slice(0, 4); };
    const gone = []; for (const t of L.teams) { t.dead = t.dead2; t.dead2 = 0; for (const p of t.ros.slice()) { line(p); p.age++; p.c.y--; const old = p.pos === 'QB' || p.pos === 'K' ? 37 : 33; if (p.age >= old && R() < (p.age - old + 1) * .22 || p.age > 41 || p.age >= 30 && p.ovr < 62 && R() < .5) { t.ros.splice(t.ros.indexOf(p), 1); if (t.id === L.me || p.ovr > 82) gone.push(`${p.n} (${p.pos}, ${t.ab})`); } } for (const c of Object.values(t.staff)) c.y--; }
    for (const p of L.fa) p.age++; L.fa = L.fa.filter(p => p.age < 34 && p.ovr > 57).sort((a, b) => b.ovr - a.ovr).slice(0, 90);
    L.review.gone = gone; L.phase = 'review'; L.week = 0; L.inbox = []; L.buy = r1(L.buy * .3); L.tag = 0; L.neg = {}; L.iv = 10; L.wo = 5; L.ci = 5; refreshPool(L, 4);
    if (L.review.fired) L.offers = L.teams.filter(t => t.id !== L.me).sort(cmp).slice(-4).map(t => t.id);
    news(L, `The ${L.teams[L.champ].city} ${L.teams[L.champ].name} are champions.`, 1);
  }
  function takeJob(L, id) { L.me = id; L.teams[id].trust = 55; for (const c of Object.values(L.teams[id].staff)) c.k = 1; L.review.fired = false; L.buy = 0; news(L, `You are the new GM of the ${L.teams[id].name}.`, 1); }
  function toResign(L) {
    carousel(L); const me = L.teams[L.me]; for (const r in ROLE) if (me.staff[r].y < 1) { me.staff[r].y = 1; if (!me.staff[r].int) { me.staff[r].y = 2; me.staff[r].s = coachPay(me.staff[r]); } }
    L.phase = 'resign'; for (const t of L.teams) if (t.id !== L.me) for (const p of t.ros.filter(q => q.c.y <= 0).sort((a, b) => b.ovr - a.ovr)) { if (R() < (p.ovr > 82 ? .88 : p.ovr > 72 ? .62 : .35) && payroll(t) - p.c.s + market(p) < CAP - 9) deal(p, ri(1, 4)); else release(L, t, p); }
  }
  function toFA(L) { const t = L.teams[L.me]; for (const p of t.ros.filter(q => q.c.y <= 0)) release(L, t, p); L.phase = 'fa'; L.day = 1; L.neg = {}; }
  function faDay(L) {
    for (let i = 0; i < 5; i++) for (const t of shuffle(L.teams.filter(x => x.id !== L.me))) {
      const p = L.fa.map(q => [q, q.ovr - unit(t, q.pos)]).filter(([q, d]) => (d > 0 || byPos(t, q.pos).length < TEMPLATE[q.pos]) && want(L, q) < room(t) - 3).sort((a, b) => worthFA(b[0]) - worthFA(a[0]))[ri(0, 2)]; if (!p) continue;
      cpuSign(L, t, p[0], ri(1, Math.max(1, prefers(p[0])))); if (p[0].ovr >= 80) news(L, `${p[0].n} (${p[0].pos}, ${p[0].ovr}) signs with ${t.city} for $${p[0].c.s}M a year.`);
    }
    L.neg = {}; if (++L.day > 5) { L.phase = 'combine'; for (const p of L.cls) if (p.rk <= 220) learn(p, 12); news(L, 'The combine is done. Times and measurements are in.'); }
  }
  const worthFA = p => p.ovr * 1.0 + p.pot * .2 + WORTH[p.pos] * 4;
  function toDraft(L) {
    L.phase = 'draft'; const ks = L.pk.filter(k => k.y === L.year + 1).sort((a, b) => a.r - b.r || L.order.indexOf(a.o) - L.order.indexOf(b.o)); L.d = { i: 0, order: ks.map(k => k.id), done: [] }; L.offersIn = [];
  }
  const onClock = L => L.d && L.pk.find(k => k.id === L.d.order[L.d.i]);
  const rookie = n => r1(10.5 * Math.exp(-n / 24) + .95);
  function take(L, p) {
    const k = onClock(L), t = L.teams[k.t], n = L.d.i + 1; L.cls.splice(L.cls.indexOf(p), 1); const v = view(p);
    L.d.done.push({ n, t: t.id, id: p.id, nm: p.n, pos: p.pos, col: p.col, rk: p.rk, g: Math.round(v.g), diff: Math.round(p.rk - n) }); p.dr = { y: L.year + 1, n, r: k.r, t: t.id }; turnPro(p); deal(p, 4, rookie(n), n <= 32 ? .8 : .3); t.ros.push(p); L.d.i++; L.offersIn = [];
    if (L.d.i >= L.d.order.length) endDraft(L);
  }
  const turnPro = p => { for (const k of ['nz', 'k', 'adj', 'star', 'luck', 'con', 'rk', 'ivd', 'wod', 'reg']) delete p[k]; };
  function cpuTake(L) {
    const t = L.teams[onClock(L).t], nd = needs(t), sc = p => p.con + norm(0, 1.4) + Math.max(0, 3.6 - nd.indexOf(p.pos) * .7) + fit(t, p) * .4 - (p.pos === 'QB' && unit(t, 'QB') > 79 ? 9 : 0) - (p.pos === 'K' && nd.length && unit(t, 'K') > 68 ? 12 : 0) - L.d.done.filter(x => x.t === t.id && x.pos === p.pos).length * 3;
    take(L, L.cls.slice(0, 45).map(p => [sc(p), p]).sort((a, b) => b[0] - a[0])[0][1]);
  }
  function myBest(L) { const t = L.teams[L.me], nd = needs(t); return L.cls.map(p => [view(p).g + Math.max(0, 2.5 - nd.indexOf(p.pos) * .5) - (p.pos === 'K' ? 6 : 0), p]).sort((a, b) => b[0] - a[0])[0][1]; }
  function downOffers(L) { // when you are on the clock, teams behind you may call
    const k = onClock(L), a = 'k' + k.id, out = []; if (!k || k.t !== L.me) return [];
    for (const c of shuffle(L.teams.filter(t => t.id !== L.me && t.ros))) { const nx = picksOf(L, c).find(x => x.y === k.y && L.d.order.indexOf(x.id) > L.d.i); if (!nx || L.d.order.indexOf(nx.id) - L.d.i > 26) continue; const v = pv(L.d.i + 1), b = v * (.94 + R() * .14) - valueTo(L, c, 'k' + nx.id); if (b < v * .06 || R() > .4) continue; const more = pay(L, c, b, .75, 1); if (more && !more.includes('k' + nx.id)) out.push({ c: c.id, give: [a], get: ['k' + nx.id, ...more] }); if (out.length > 2) break; }
    return out;
  }
  function endDraft(L) {
    L.phase = 'camp'; const mine = L.d.done.filter(x => x.t === L.me), val = sum(mine.map(x => clamp(-x.diff, -40, 40))) / Math.max(1, mine.length); L.card = { picks: mine, g: !mine.length ? 'No picks' : val > 12 ? 'A' : val > 4 ? 'B+' : val > -4 ? 'B' : val > -12 ? 'C+' : 'C' };
    L.pk = L.pk.filter(k => k.y !== L.year + 1); addPicks(L, L.year + 3); L.d = null; L.order = null; L.slot = null;
    for (const p of L.cls.slice(0, 60)) { turnPro(p); p.c = null; L.fa.push(p); } L.cls = [];
  }
  function grow(L, t, p) {
    const o = p.ovr, st = t && t.staff, dev = st ? (st.hc.dev + (OFFS[st.oc.sch][1][p.pos] != null ? st.oc : st.dc).dev * 1.5) / 2.5 : 60, old = p.pos === 'QB' || p.pos === 'K' ? 35 : p.pos === 'RB' ? 28 : 31, kids = t && t.plan === 'kids' ? .6 : t && t.plan === 'now' ? -.4 : 0, pl = Math.min(1, ((p.log && p.log[0] && p.log[0].s.gs) || 0) / 12);
    if (p.age <= 25) p.pot = Math.round(clamp(p.pot + norm((dev - 70) * .05 + CHAR[p.chr][1] * .5, 1.6), p.ovr, 99));
    if (p.age <= 27 && p.ovr < p.pot) bump(p, clamp(Math.round(norm((p.pot - p.ovr) * .24 + (dev - 70) * .045 + CHAR[p.chr][1] * .7 + kids + pl * .6, 1.6)), -2, 9)); else if (p.age >= old) bump(p, -clamp(Math.round(norm(1.5 + (p.age - old) * .6 - CHAR[p.chr][1] * .2, 1.4)), 0, 8));
    p.pot = p.age > 27 ? p.ovr : Math.max(p.pot, p.ovr); return p.ovr - o;
  }
  function campCheck(L) { const t = L.teams[L.me]; return payroll(t) > CAP ? `You are $${r1(payroll(t) - CAP)}M over the cap.` : t.ros.length > MAXR ? `Cut ${t.ros.length - MAXR} more player${t.ros.length - MAXR > 1 ? 's' : ''} to reach ${MAXR}.` : ''; }
  function nextSeason(L) {
    const up = [], dn = []; for (const t of L.teams) for (const p of t.ros) { const d = grow(L, t, p); if (t.id === L.me && Math.abs(d) >= 2) (d > 0 ? up : dn).push({ id: p.id, d }); } for (const p of L.fa) grow(L, null, p);
    for (const t of L.teams) if (t.id !== L.me) { legal(L, t); t.plan = pct(t.rec) < .3 ? 'kids' : 'normal'; } L.year++; L.d = null; L.order = null; L.slot = null; startSeason(L); L.fa = L.fa.sort((a, b) => b.ovr - a.ovr).slice(0, 110);
    L.camp = { up: up.sort((a, b) => b.d - a.d).slice(0, 8), dn: dn.sort((a, b) => a.d - b.d).slice(0, 8) };
  }
  const draftees = L => L.teams.flatMap(t => t.ros.filter(p => p.dr && p.dr.t === L.me).map(p => ({ p, t }))).concat(L.fa.filter(p => p.dr && p.dr.t === L.me).map(p => ({ p, t: null })));
  const setNid = L => { nid = 1 + Math.max(...L.teams.flatMap(t => t.ros.map(p => p.id).concat(Object.values(t.staff).map(c => c.id))), ...L.fa.map(p => p.id), ...L.cls.map(p => p.id), ...L.pk.map(k => k.id), ...L.pool.map(c => c.id), ...L.spool.map(c => c.id), ...L.scouts.map(c => c.id), ...L.inbox.map(m => m.id)); };

  return { TEAMS, CONFS, DIVS, POS, START, TEMPLATE, SKILLS, OFFS, DEFS, CHAR, REGIONS, ROLE, CAP, MAXR, WEEKS, ROUNDS, DEADLINE, BUDGET, newLeague, player, market, payroll, room, potView, coachView, coachPay, staffCost, fit, byPos, depth, starters, unit, strength, needs, division, seeds, pct, cmp, slate, myGame, playGame, advance, view, letter, sig, knowChar, knowMed, college, interview, workout, limit, release, want, prefers, interest, offer, tagCost, useTag, short, autoFill, asset, valueTo, verdict, judge, tradeProblem, swap, label, picksOf, pickNo, draftYear, shop, sweeten, fire, meet, hire, promote, keepInterim, hireScout, takeJob, toResign, toFA, faDay, toDraft, onClock, take, cpuTake, myBest, downOffers, campCheck, nextSeason, draftees, setNid, news, last, ri, pick, sum };
})();
if (typeof module !== 'undefined') module.exports = League;
