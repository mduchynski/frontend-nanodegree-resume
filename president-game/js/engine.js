/* Game rules. No DOM access. State is plain JSON, so saves are just JSON.stringify(state).
   All margins are Democratic minus Republican, in points. */
(function (root) {
  const PG = (root.PG = root.PG || {});
  const E = (PG.engine = {});
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const other = p => (p === 'D' ? 'R' : 'D');
  const sgn = p => (p === 'D' ? 1 : -1);
  E.clamp = clamp; E.other = other; E.sgn = sgn;

  /* ---------- randomness (seeded, stored in state) ---------- */
  function rand(s) {
    s.seed = (s.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const normal = (s, sd = 1, mean = 0) => mean + sd * Math.sqrt(-2 * Math.log(1 - rand(s))) * Math.cos(2 * Math.PI * rand(s));
  const pick = (s, a) => a[Math.floor(rand(s) * a.length)];
  E.rand = rand;
  // Normal CDF (Abramowitz-Stegun)
  function cdf(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp(-z * z / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }
  const log = (s, text) => { s.log.unshift(text); s.log.length = Math.min(s.log.length, 60); };

  /* ---------- front pages ----------
     The latest one waits in s.front until it has been read. s.papers keeps the recent ones.
     Headlines report what happened in the game. They never quote anyone. */
  const MONTH = ['March', 'June', 'September', 'December'];
  function front(s, rank, kind, head, deck, extra) {
    const p = s.phase === 'president' || s.phase === 'end' ? s.pres : null, when = p ? `${MONTH[E.quarter(s) - 1]} ${E.presYear(s)}` : (extra && extra.when) || String(s.year);
    // In office: at most one ordinary front page a quarter, though bigger news can replace it.
    const key = p ? `${p.startYear}-${p.q}` : null, last = s.papers && s.papers[0];
    if (key && last && last.key === key) { if (last.rank >= rank) return; s.papers.shift(); }
    const side = [];
    if (p) {
      const e = p.econ, own = PG.PARTY[p.party].noun, h = E.control(s, 'house') === p.party, n = E.control(s, 'senate') === p.party;
      if (kind !== 'poll') side.push([p.approval >= 52 ? 'President popular in new poll' : p.approval >= 42 ? 'Country split on the president' : 'President’s support slips', `${Math.round(p.approval)} percent approve of the job President ${p.name} is doing.`]);
      side.push([e.growth < 0 ? 'Economy shrinks' : e.infl > 3.8 ? 'Prices keep climbing' : e.unemp > 5.5 ? 'Jobs harder to find' : e.growth > 2.6 ? 'Economy picks up speed' : 'Economy holds steady', `Growth is at ${e.growth.toFixed(1)} percent, inflation at ${e.infl.toFixed(1)} and unemployment at ${e.unemp.toFixed(1)}.`]);
      side.push([h && n ? `${own} run Congress` : h || n ? 'Congress divided' : 'President faces hostile Congress', `${own} hold ${E.seats(s.congress, 'house', p.party)} of 435 House seats and ${E.seats(s.congress, 'senate', p.party)} of 100 in the Senate.`]);
    }
    const x = { key, rank, kind, when, head, deck, side: (extra && extra.side) || side, ...(extra && extra.map ? { map: extra.map } : {}) };
    s.papers = [x, ...(s.papers || [])].slice(0, 24); s.front = x;
  }
  E.closeFront = s => { s.front = null; };

  /* ---------- new game ---------- */
  const DIFF = { easy: 3, normal: 0, hard: -3 };
  /* How hard it is to govern. law = capital for a partisan or bipartisan bill, income = capital each quarter,
     back = how often laws go wrong later, mid = midterm swing against the president's party, base = resting approval,
     fatigue = points the party in power loses in the next presidential election. */
  const GOVERN = {
    easy: { law: [18, 12], income: 12, back: 0.5, mid: -3.5, base: 39.5, fatigue: 0 },
    normal: { law: [30, 22], income: 9, back: 1, mid: -5.5, base: 37.5, fatigue: 0.4 },
    hard: { law: [33, 24], income: 8, back: 1.3, mid: -6.5, base: 37, fatigue: 0.8 }
  };
  const rules = s => GOVERN[s.difficulty] || GOVERN.normal;
  function freshCongress() {
    const senate = {};
    [1, 2, 3].forEach(k => {
      senate[k] = {};
      ['D', 'R'].forEach(p => PG.CONGRESS_120.senate[k][p].split(' ').forEach(st => { senate[k][st] = p; }));
    });
    return { number: 120, houseD: PG.CONGRESS_120.houseD, senate };
  }
  // Counted once per Senate: a new Senate is always a new object, never an edited one.
  const senateCount = new WeakMap();
  E.senateD = c => {
    if (!senateCount.has(c.senate)) senateCount.set(c.senate, [1, 2, 3].reduce((n, k) => n + Object.values(c.senate[k]).filter(p => p === 'D').length, 0));
    return senateCount.get(c.senate);
  };
  E.seats = (c, chamber, party) => {
    const d = chamber === 'house' ? c.houseD : E.senateD(c);
    return party === 'D' ? d : (chamber === 'house' ? 435 : 100) - d;
  };
  // Which party runs each chamber. The vice president breaks a 50-50 Senate.
  E.control = (s, chamber) => {
    const d = E.seats(s.congress, chamber, 'D');
    if (chamber === 'house') return d >= 218 ? 'D' : 'R';
    return d > 50 ? 'D' : d < 50 ? 'R' : (s.pres ? s.pres.party : 'R');
  };

  /* ---------- platform ---------- */
  // How strongly a platform lines up with its party decides the candidate's wing.
  E.laneOf = (party, st) => {
    const x = -sgn(party) * PG.ISSUES.reduce((n, i) => n + st[i.id], 0) / PG.ISSUES.length;
    return x >= 0.8 ? 1 : x <= 0.4 ? -1 : 0;
  };
  // A platform for a given wing, used for rivals, computer presidents and older saves.
  E.platformFor = (party, lane) => {
    const st = { ...PG.TYPICAL[party] }, side = -sgn(party);
    if (lane === 1) PG.ISSUES.forEach(i => { st[i.id] = side; });
    if (lane === -1) ['health', 'guns', 'tax', 'foreign'].forEach(i => { st[i] = 0; });
    return st;
  };
  const rival = (party, name) => [...PG.RIVALS[party], ...PG.PAST_RIVALS[party]].find(x => x[0] === name);
  /* ---------- who can run ----------
     The real figures of 2028 are in the running through 2036. Invented newcomers join from 2032, so that a long game
     never runs out of people. s.bench keeps them, with the year they arrived. Former presidents never come back as rivals. */
  const LAST_REAL = 2036, STAY = 12, FIELD = 6;
  const raceYear = s => (s.phase === 'president' ? s.pres.startYear + 3 : s.year); // the election people are getting ready for
  const wasPresident = (s, name) => (s.legacies || []).some(x => x.name === name);
  const invented = (s, name) => (s.bench || []).find(x => x.name === name);
  const row = x => [x.name, x.title, x.home, PG.UNITS[x.home].region, x.lane, x.strength];
  const JOBS = [['Governor', 'governor'], ['Senator', 'senator'], ['Senator', 'senator'], ['Governor', 'governor'], ['Representative', 'organizer'], ['Business leader', 'business'], ['Retired general', 'general']];
  function newcomer(s, party, o = {}) {
    let name = o.name; const last = n => n.split(' ').pop(), used = [...(s.bench || []).filter((x, i, l) => i >= l.length - 6 || (x.party === party && raceYear(s) - x.since < STAY)), ...(s.legacies || []).slice(-3), s.me].map(x => last(x.name)), taken = (n, i) => (i < 60 && used.includes(last(n))) || invented(s, n) || wasPresident(s, n);
    for (let i = 0; !name && i < 99; i++) { const n = `${pick(s, PG.SENATOR_FIRST)} ${pick(s, PG.SENATOR_LAST)}`; if (!taken(n, i)) name = n; }
    const job = pick(s, JOBS), lane = o.lane === undefined ? pick(s, [-1, 0, 0, 1]) : o.lane, stances = E.platformFor(party, lane);
    if (rand(s) < 0.6) stances[pick(s, PG.ISSUES).id] = 0; // most people have a view of their own somewhere
    const x = { name, party, title: o.title || job[0], background: o.background || job[1], home: o.home || pick(s, PG.STATES.filter(c => c !== 'DC')), lane, strength: +(9 + rand(s) * 2.5).toFixed(1), stances, since: raceYear(s) };
    s.bench = [...(s.bench || []).filter(y => y.name !== name), x]; return x;
  }
  const listed = (s, party) => [...(raceYear(s) <= LAST_REAL ? PG.RIVALS[party] : []), ...(s.bench || []).filter(x => x.party === party && raceYear(s) - x.since < STAY).map(row)].filter(r => !wasPresident(s, r[0]));
  function field(s, party, ...names) {
    const l = () => listed(s, party).filter(r => !names.includes(r[0]));
    if (raceYear(s) >= 2032) while (l().length < FIELD - 1) newcomer(s, party);
    return l();
  }
  // Someone's details by name: real, invented for this game, or from an older version.
  const personOf = (s, name) => PG.person(name) || invented(s, name) || null;
  E.rivalStances = (name, s) => {
    if (s && invented(s, name)) return { ...invented(s, name).stances };
    if (PG.person(name)) return { ...PG.person(name).stances };
    const party = PG.PAST_RIVALS.D.some(r => r[0] === name) ? 'D' : 'R', r = rival(party, name);
    return r ? { ...E.platformFor(party, r[4]), ...PG.RIVAL_VIEWS[name] } : null;
  };
  const parent = c => (c[0] === 'M' && /\d/.test(c) ? 'ME' : c[0] === 'N' && /\d/.test(c) ? 'NE' : c); // district -> state
  E.votersWant = c => PG.VOTERS_WANT[parent(c)] || [];
  // 1 = you agree with these voters, -1 = you are on the opposite side, in between otherwise.
  E.agree = (mine, side) => (mine === side ? 1 : side === 0 ? -0.2 : mine === 0 ? 0 : -1);
  const fit = (st, c) => E.votersWant(c).reduce((n, w) => n + E.agree(st[w.issue], w.side), 0);
  const crossings = (st, party) => PG.ISSUES.filter(i => st[i.id] === sgn(party)).length; // positions usually held by the other party
  // November: points gained in a state compared with a typical nominee of the same party, whose
  // positions are already part of how the state votes. Crossing the aisle costs a little base enthusiasm everywhere.
  E.platformPoints = (st, party, c) => (st ? clamp((fit(st, c) - fit(PG.TYPICAL[party], c)) * 0.75, -2, 2) - crossings(st, party) * 0.25 : 0);
  // Primary: the same issues, but a state's wish for the other party's position counts half among your party's voters.
  E.primaryFit = (st, party, c) => E.votersWant(c).reduce((n, w) => n + E.agree(st[w.issue], w.side) * (w.side === sgn(party) ? 1 : 2), 0) - crossings(st, party) * 0.7;
  const candStances = (s, c) => (c.me ? (s.primary.incumbent ? E.stances(s) : s.me.stances) || E.platformFor(s.me.party, s.me.lane) : E.rivalStances(c.name, s));

  E.myStances = s => candStances(s, { me: true }); // during a primary

  E.stances = s => s.pres.stances || E.platformFor(s.pres.party, s.pres.lane);

  // o.candidate = the name of a real candidate. Leave it out to play as someone you made up.
  E.newGame = o => {
    const who = o.candidate ? PG.person(o.candidate) : null;
    if (who) o = { ...o, name: who.name, party: who.party, home: who.home, background: who.background, stances: { ...who.stances } };
    const stances = o.stances || E.platformFor(o.party, +o.lane || 0);
    const s = {
      v: 1, gid: o.seed === undefined ? Date.now() : o.seed, legacies: [], seed: (o.seed === undefined ? Date.now() : o.seed) | 0, year: 2028, log: [], phase: 'primary',
      me: { name: o.name || 'Alex Morgan', party: o.party, home: o.home, background: o.background, lane: who ? who.lane : o.stances ? E.laneOf(o.party, stances) : +o.lane || 0, stances, ...(who ? { title: who.title, national: 5.5 + (who.strength - 9.5) * 0.5 } : {}) },
      difficulty: o.difficulty || 'normal', congress: freshCongress(), court: { ...PG.COURT }, spectator: false, history: []
    };
    // The national mood, unknown at the start. The offset is for balance only: it gives both parties
    // about the same odds in simulated games, given the map, blocs and rivals.
    s.env = normal(s, 2, -0.2);
    if (o.mode === 'office') { startPresidency(s, { name: s.me.name, party: s.me.party, mine: true, lane: s.me.lane, term: 1, stances }); s.year = 2028; } else startPrimary(s);
    return s;
  };

  /* ---------- primary ---------- */
  const fieldFor = s => field(s, s.me.party, s.me.name, s.pres && s.pres.name).slice(0, FIELD);
  // field: the party's candidates to run against. A sitting president faces only their challengers.
  // rows: the rivals to face, when they are already known.
  function startPrimary(s, incumbent, rows) {
    const bg = PG.BACKGROUNDS[s.me.background];
    s.phase = 'primary';
    s.spectator = false;
    const cands = [{ id: 0, name: s.me.name, title: s.me.title || bg.name, home: s.me.home, homeBonus: bg.home, region: PG.UNITS[s.me.home].region, lane: s.me.lane, national: s.me.national || bg.national, mom: 0, delegates: 0, active: true, me: true }];
    let field = rows || fieldFor(s);
    if (incumbent) {
      const p = s.pres, vp = s.general && s.general.vp;
      Object.assign(cands[0], { title: 'President', lane: p.lane, national: 4.5 + (p.approval - 30) * 0.6 });
      field = field.filter(r => !(vp && r[0] === vp.name));
      const n = E.renomination(s).challengers; while (field.length > n) field.splice(Math.floor(rand(s) * field.length), 1);
    }
    field.forEach((r, i) => cands.push({ id: i + 1, name: r[0], title: r[1], home: r[2], homeBonus: 14, region: r[3], lane: r[4], national: r[5] + 3.2 + normal(s, 2) - DIFF[s.difficulty], mom: 0, delegates: 0, active: true }));
    s.primary = { round: 0, hours: 4, prep: bg.debate, money: bg.money, cands, pending: [], deals: { vp: null, cabinet: [], leaks: 0 }, effort: {}, rivalEffort: {}, results: [], event: null, notice: null, incumbent: !!incumbent };
    planPrimary(s); newTeam(s);
    if (incumbent) { s.primary.money += 10; const who = field.map(r => r[0]).join(' and '); s.primary.notice = `${who} ${field.length > 1 ? 'are' : 'is'} challenging you for the nomination.`; log(s, `${who} challenged ${s.me.name} for renomination.`); return; }
    log(s, `${s.me.name} entered the ${s.year} ${PG.PARTY[s.me.party].name} primary.`);
  }
  E.delegates = (party, st) => Math.max(4, Math.round(PG.stateEV(st) * PG.DELEGATES_PER_EV[party]));
  E.delegateTotal = party => PG.CALENDAR[party].reduce((n, r) => n + r.states.reduce((m, st) => m + E.delegates(party, st), 0), 0);
  E.toWin = party => Math.floor(E.delegateTotal(party) / 2) + 1;
  E.rounds = s => PG.CALENDAR[s.me.party];

  /* ---------- campaign staff ----------
     s.staff = the team for this year's race. people[job] = { type, name, mood, from }, where from is the round they start to help.
     Games saved before there were teams have none, and play as they always did. h.did and h.tips belong to the current round. */
  const JOBS_ON_TEAM = Object.keys(PG.STAFF), UPSET = 30, SULK = 40;
  const race = s => (s.phase === 'primary' ? s.primary : s.general);
  const team = s => (!s.spectator && s.staff && s.staff.year === s.year && !s.staff.hiring ? s.staff : null);
  const typeOf = (job, m) => PG.STAFF[job].types[m.type];
  const scale = s => (s.phase === 'primary' ? 1 : PG.STAFF_SCALE);
  E.team = team; E.moodWord = m => (m >= 75 ? 'Happy' : m >= 50 ? 'Content' : m >= UPSET ? 'Restless' : 'Unhappy');
  // What the team adds to one kind of move. People who are fed up do half as much, and new ones need a round to settle in.
  const aid = (s, k) => { const t = team(s); return t ? JOBS_ON_TEAM.reduce((n, j) => { const m = t.people[j]; return m && m.from <= t.clock ? n + (typeOf(j, m).fx[k] || 0) * (m.mood < SULK ? 0.5 : 1) : n; }, 0) : 0; };
  E.staffAid = aid;
  function newTeam(s) { s.staff = { year: s.year, clock: 0, n: 0, people: {}, hiring: true, hire: null, issue: null, feud: null }; race(s).tips = []; race(s).did = {}; }
  E.openTeam = s => { if (!s.staff || s.staff.year !== s.year) { newTeam(s); s.staff.late = true; } };
  /* When you have a team, so do your opponents: how much more each of their moves does. Races from before there were
     teams keep the opponents they started with. */
  E.RIVAL_TEAM = { easy: 1.35, normal: 1.75, hard: 1.8 }; E.RIVAL_PRIMARY = { easy: 1, normal: 1.15, hard: 1.2 };
  const rivalTeam = (s, by) => (team(s) && !s.staff.late ? by[s.difficulty] || by.normal : 1);
  // The jobs that need someone now.
  E.hiringFor = s => { const t = s.staff; return s.spectator || !t || t.year !== s.year ? [] : t.hiring ? JOBS_ON_TEAM : t.hire ? [t.hire] : []; };
  E.staffPool = (s, job) => Object.entries(PG.STAFF[job].types).map(([type, x], i) => {
    // The nine offsets are all different, so names in one line-up never repeat. Move along if one matches a teammate.
    const base = hash(`${s.gid}${s.me.name}${s.year}${s.staff.n}`), at = b => PG.STAFF_LAST[b % PG.STAFF_LAST.length]; let k = 0;
    const clash = () => Object.values(s.staff.people).some(m => m && [0, 7, 14].some(o => m.name.endsWith(at(base + k + o + JOBS_ON_TEAM.indexOf(job) * 3)))); while (k < 22 && clash()) k++;
    const h = base + k + i * 7 + JOBS_ON_TEAM.indexOf(job) * 3;
    return { ...x, type, name: `${PG.STAFF_FIRST[h % PG.STAFF_FIRST.length]} ${PG.STAFF_LAST[h % PG.STAFF_LAST.length]}`, cost: x.cost * scale(s), wage: +(x.wage * scale(s)).toFixed(2) };
  });
  E.hire = (s, picks) => {
    const t = s.staff, h = race(s), jobs = E.hiringFor(s), who = jobs.map(j => [j, E.staffPool(s, j).find(x => x.type === picks[j])]), cost = who.reduce((n, x) => n + (x[1] ? x[1].cost : 0), 0);
    if (!jobs.length || who.some(x => !x[1])) return 'Choose someone for each job.';
    if (cost > h.money) return 'Not enough money.';
    h.money = +(h.money - cost).toFixed(1);
    who.forEach(([j, x]) => { t.people = { ...t.people, [j]: { type: x.type, name: x.name, mood: 65, from: t.hiring ? 0 : t.clock + 1 } }; log(s, `${x.name} joined as ${PG.STAFF[j].name.toLowerCase()}.`); });
    const first = t.hiring; t.hiring = false; t.hire = null; if (first || picks.manager) freshTips(s); return null;
  };
  E.skipHire = s => { if (s.staff && !s.staff.hiring) s.staff.hire = null; };
  E.openHire = (s, job) => { const t = team(s); if (t && !t.people[job]) t.hire = job; };
  const drop = (s, job) => { const t = s.staff; t.people = { ...t.people, [job]: null }; t.n++; t.hire = job; if (job === 'manager') race(s).tips = []; if (t.feud && t.feud.who.includes(job)) t.feud = null; if (t.issue && [t.issue.job, t.issue.with].includes(job)) t.issue = null; };
  E.severance = s => scale(s);
  E.fire = (s, job) => {
    const t = team(s), m = t && t.people[job], h = race(s); if (!m) return 'No one has that job.'; if (h.money < scale(s)) return 'Not enough money.';
    h.money = +(h.money - scale(s)).toFixed(1); drop(s, job); h.notice = `You let ${m.name} go.`; log(s, h.notice); return null;
  };
  const hit = (s, mom) => { if (s.phase === 'primary') s.primary.cands[0].mom += mom; else s.general.nat += sgn(s.me.party) * mom * 0.2; };
  // After every successful move: remember it, and tick off the advice it follows.
  function noteAct(s, act, st) { const h = race(s); if (!team(s)) return; h.did = { ...h.did, [act]: 1 }; const i = (h.tips || []).findIndex(x => !x.done && x.act === act && (!x.st || x.st === st)); if (i >= 0) h.tips = h.tips.map((x, j) => (j === i ? { ...x, done: true } : x)); }
  const boldLine = s => { if (rand(s) >= aid(s, 'flop')) return ''; hit(s, -2); return ` ${team(s).people.speech.name}’s big line went too far, and you spent a day explaining it.`; };

  /* Advice. Sound advice comes from the polls. When the manager is wrong, they fall back on what they like best, and
     sound just as sure of themselves. */
  function freshTips(s) {
    const t = team(s), h = race(s), m = t && t.people.manager; h.did = {}; h.tips = []; if (!m) return;
    const x = typeOf('manager', m), general = s.phase === 'general', round = general ? null : E.rounds(s)[h.round]; if (!general && !round) return;
    const nm = c => PG.UNITS[c].name.replace(' (statewide)', ''), add = (act, st, why) => { if (h.tips.length < 2 && !h.tips.some(y => y.act === act && y.st === st)) h.tips.push({ act, st: st || null, why }); };
    let ranked, all; // states, best use of time first
    if (general) { ranked = battlegrounds(s).map(c => [c, E.margin(s, c) * sgn(s.me.party)]); all = Object.keys(PG.UNITS); }
    else {
      all = round.states;
      ranked = all.map(st => { const l = E.primaryPoll(s, st), me = l.find(y => y.id === 0).share, gap = l[0].id === 0 ? me - (l[1] || { share: 0 }).share : me - l[0].share; return [st, gap, E.delegates(s.me.party, st) * Math.max(0.1, 1 - Math.abs(gap) / 45)]; }).sort((a, b) => b[2] - a[2]);
    }
    const line = ([c, gap]) => (gap < (general ? -5 : -10) ? `You are ${Math.abs(gap).toFixed(general ? 1 : 0)} points behind. ${general ? 'Make them spend money there.' : 'Every point still wins delegates.'}` : gap < -0.5 ? `You are ${Math.abs(gap).toFixed(general ? 1 : 0)} points behind, and it is within reach.` : gap > 0.5 ? `Your lead is ${gap.toFixed(general ? 1 : 0)} points. Lock it down.` : 'It could not be closer.');
    const debate = general ? [2, 3, 4, 5].includes(h.turn) : E.debateThisRound(s), poor = general ? 12 : 2.5;
    let good = 0;
    for (let i = 0; i < 2; i++) {
      if (rand(s) < x.skill + aid(s, 'aim')) {
        if (h.money < poor && !h.tips.some(y => y.act === 'fundraise')) add('fundraise', null, `You have $${h.money.toFixed(1)}M left. We cannot run on that.`);
        else if (debate && h.prep < 2 && !h.tips.some(y => y.act === 'prep')) add('prep', null, 'A debate is coming, and you are not ready.');
        else { const c = ranked[good++] || ranked[0], ad = general ? E.adPrice(s, c[0]) : E.primaryAd(s, c[0]); add(i && h.money > ad * 2.5 ? 'ads' : 'ground', c[0], line(c)); }
      } else if (x.bias === 'big') { const c = [...all].sort((a, b) => PG.stateEV(b) - PG.stateEV(a))[Math.floor(rand(s) * Math.min(3, all.length))]; add('ads', c, 'It is the biggest stage there is. Everyone will see it.'); }
      else if (x.bias === 'small') { const c = [...all].sort((a, b) => PG.stateEV(a) - PG.stateEV(b))[Math.floor(rand(s) * Math.min(4, all.length))]; add('ground', c, 'I know people there. We can knock on every door.'); }
      else if (rand(s) < 0.5) add('media', null, 'People just need to get to know you.'); else { const c = all.includes(s.me.home) ? s.me.home : pick(s, all); add('rally', c, 'You always draw a good crowd there.'); }
    }
  }
  E.followTip = (s, i) => { const h = race(s), x = (h.tips || [])[i]; return !x || x.done ? null : (s.phase === 'primary' ? E.primaryAct : E.generalAct)(s, x.act, x.st || undefined); };
  // Points a move would add in one state. Only the numbers person can tell you.
  E.moveWorth = (s, act, c) => {
    if (!(aid(s, 'aim') > 0) || (s.phase === 'primary' && !s.primary.cands[0].active)) return null;
    if (s.phase === 'general') { const g = s.general, P = s.me.party, bg = PG.BACKGROUNDS[s.me.background]; return { ground: (bg.ground || 1) * perkMult(g, P, 'ground') * (1 + aid(s, 'ground')), rally: 0.8 * perkMult(g, P, 'rally') * (1 + aid(s, 'rally')), ads: 0.65 }[act] / (1 + (g.n[P + c] || 0) * 0.3); }
    const p = s.primary, was = p.effort[c] || 0, share = () => E.primaryPoll(s, c).find(x => x.id === 0).share, before = share();
    p.effort[c] = bump(was, moveSize(s, act)); const after = share(); if (was) p.effort[c] = was; else delete p.effort[c]; return after - before;
  };
  const moveSize = (s, act) => ({ rally: 5 * (1 + aid(s, 'rally')), ads: 3.5, ground: 7 * (PG.BACKGROUNDS[s.me.background].ground || 1) * (1 + aid(s, 'ground')) }[act]);
  E.primaryAd = (s, st) => +(E.adCost(st) * (1 - aid(s, 'ads'))).toFixed(1);

  /* The end of a round: pay everyone, see how they feel, and deal with what that leads to. went is 1, 0 or -1.
     At most one thing goes wrong at a time, and nobody leaks or quits without a warning first. */
  E.payroll = s => { const t = team(s); return t ? +JOBS_ON_TEAM.reduce((n, j) => n + (t.people[j] ? typeOf(j, t.people[j]).wage * scale(s) : 0), 0).toFixed(1) : 0; };
  function staffRound(s, went) {
    const t = team(s), h = race(s); if (!t) return []; if (h.smear) E.answerSmear(s, 'ignore');
    const did = h.did || {}, tips = h.tips || [], pay = E.payroll(s), broke = h.money < pay, news = [];
    h.money = +Math.max(0, h.money - pay).toFixed(1); t.clock++;
    JOBS_ON_TEAM.forEach(j => {
      const m = t.people[j]; if (!m) return; const ego = typeOf(j, m).ego, done = tips.filter(x => x.done).length; let d, why;
      if (j === 'manager') [d, why] = !tips.length ? [0, ''] : done === tips.length ? [4, 'You took their advice.'] : done ? [1, 'You took some of their advice.'] : [-9 * ego, 'You ignored their advice.'];
      else { const ok = j === 'speech' ? did.rally || did.media || did.prep : did.ads || did.attack; [d, why] = ok ? [3, 'You put their work to use.'] : [-7 * ego, j === 'speech' ? 'You gave no speeches or interviews.' : 'You ran no ads or attacks.']; }
      if (m.vow) { if (d < 0) { d -= 14; why = 'You promised to listen, and did not.'; } m.vow = false; }
      if (broke) { d -= 6; why = 'They were not paid in full.'; }
      m.mood = clamp(m.mood + d + (60 - m.mood) * 0.12 + went * 1.5 + normal(s, 2.5), 0, 100); m.why = why; if (m.mood > 50) m.warned = 0;
    });
    const at = j => t.people[j], low = JOBS_ON_TEAM.filter(j => at(j) && at(j).mood < UPSET).sort((a, b) => at(a).mood - at(b).mood);
    if (t.feud && t.clock >= t.feud.at) {
      const [a, b] = t.feud.who.map(at); t.feud = null;
      if (rand(s) < 0.55) { [a, b].forEach(m => { m.mood = clamp(m.mood - 15, 0, 100); }); hit(s, -4); news.push(`The feud between ${a.name} and ${b.name} blew up in the papers.`); } else news.push(`${a.name} and ${b.name} have made up.`);
    } else if (low.length) {
      const j = low.find(x => !at(x).warned), m = at(j || low[0]);
      if (j) { if (!t.issue) { t.issue = { kind: 'upset', job: j }; m.warned = t.clock; } }
      else if (rand(s) < 0.4) {
        if (m.mood < 18) {
          const rival = s.phase === 'primary' ? E.nationalPoll(s).map(x => s.primary.cands[x.id]).find(c => !c.me) : s.general.opp, over = rival && rand(s) < 0.4;
          drop(s, low[0]); news.push(`${m.name} quit${over ? ` and went to work for ${rival.name}` : ''}.`); if (over) { if (s.phase === 'primary') rival.national += 1.5; else s.general.nat -= sgn(s.me.party) * 0.5; }
        } else { hit(s, -2.5); news.push(`Someone on your team is talking to reporters. It sounds a lot like ${m.name}.`); }
      }
    }
    if (t.clock % 3 === 1 && aid(s, 'day')) h.hours += 1;
    freshTips(s); news.forEach(x => log(s, x)); return news;
  }
  /* ---------- attacks ----------
     Now and then an opponent goes after you: a position voters dislike, a broken promise, the state of the country, or a
     disagreement with your running mate. h.smear holds it until you respond. Doing nothing counts as ignoring it. */
  const stanceText = (issue, side) => { const x = PG.ISSUES.find(i => i.id === issue).positions[side]; return x[0].toLowerCase() + x.slice(1); };
  function newSmear(s) {
    const h = race(s), general = s.phase === 'general', t = team(s); if (!t || t.late || t.issue || (h.event !== null && h.event !== undefined) || h.winner !== undefined || h.smear) return;
    const used = h.smears || [], poll = general ? null : E.nationalPoll(s), by = general ? h.opp : (x => x && h.cands[x.id])(poll.find(x => x.id !== 0)); if (!by) return;
    const odds = general ? 0.5 : poll.findIndex(x => x.id === 0) < 2 ? 0.35 : 0.1; if (used.length >= 4 || rand(s) > odds) return;
    const mine = general ? h.me.stances || E.platformFor(h.me.party, h.me.lane) : E.myStances(s), all = [], p = s.pres, me = general ? h.me.name : s.me.name;
    if (general) {
      const b = battlegrounds(s), l = PG.ISSUES.map(i => ({ kind: 'position', issue: i.id, states: b.filter(c => E.votersWant(c).some(w => w.issue === i.id && E.agree(mine[i.id], w.side) < 0)).slice(0, 3) })).filter(x => x.states.length);
      l.sort((a, c) => c.states.length - a.states.length); all.push(...l.slice(0, 2));
      const v = h.vp && E.rivalStances(h.vp.name, s), d = v && PG.ISSUES.filter(i => v[i.id] !== mine[i.id]); if (d && d.length) all.push({ kind: 'mate', issue: pick(s, d).id });
    } else PG.ISSUES.filter(i => mine[i.id] !== PG.TYPICAL[s.me.party][i.id]).forEach(i => all.push({ kind: 'position', issue: i.id }));
    if (p && p.name === me && !p.gone) Object.keys(p.kept || {}).filter(i => p.kept[i] === 'broken').forEach(i => all.push({ kind: 'promise', issue: i }));
    if (p && p.party === s.me.party && (p.name === me || (h.tie && h.tie.id !== 'apart'))) { const e = p.econ, bad = e.infl > 3.2 ? `inflation at ${e.infl.toFixed(1)}%` : e.unemp > 5.3 ? `unemployment at ${e.unemp.toFixed(1)}%` : e.growth < 1.2 ? `growth of only ${e.growth.toFixed(1)}%` : null; if (bad) all.push({ kind: 'record', note: bad }); }
    if (!PG.person(me)) all.push({ kind: 'rookie' });
    const key = x => x.kind + (x.issue || ''), l = all.filter(x => !used.includes(key(x))); if (!l.length) return;
    const x = pick(s, l); h.smear = { ...x, by: by.name }; h.smears = [...used, key(x)];
  }
  const names = l => E.listed(l.map(c => PG.UNITS[c].name.replace(' (statewide)', '')));
  const smearOdds = (s, id) => { const h = race(s); return clamp({ answer: 0.5 + Math.min(h.prep || 0, 3) * 0.06 + aid(s, 'debate') * 2, ignore: 0.35, hit: 0.55 + aid(s, 'attack') * 0.2, mate: 0.55, own: 1 }[id], 0, 0.9); };
  E.smear = s => {
    const h = race(s), x = h && !s.spectator && h.smear; if (!x) return null;
    const issue = x.issue && PG.ISSUES.find(i => i.id === x.issue), low = issue && (issue.id === 'foreign' ? issue.name : issue.name.toLowerCase()), general = s.phase === 'general', mine = general ? h.me.stances || E.platformFor(h.me.party, h.me.lane) : E.myStances(s), pc = n => `${Math.round(n * 100)}% chance`, cash = general ? 5 : 1;
    const text = { position: `Your position is to ${issue ? stanceText(issue.id, mine[issue.id]) : ''}. ${general ? `They are advertising against it in ${x.states ? names(x.states) : 'the closest states'}, where many voters disagree with you.` : 'Many voters in your party see it differently.'}`, promise: `You went back on your word about ${low}, and they are making sure everyone knows.`, record: `They are blaming you for ${x.note}.`, mate: `You and ${h.vp ? h.vp.name : 'your running mate'} disagree about ${low}, and they are asking which of you voters should believe.`, rookie: PG.ROOKIE[s.me.background] }[x.kind];
    const own = x.kind === 'promise' || x.kind === 'record', l = [['answer', 'Make your case', `One campaign day. ${pc(smearOdds(s, 'answer'))} that most of it goes away. Debate practice and a good speechwriter help`], ['hit', 'Hit back harder', `$${cash}M. ${pc(smearOdds(s, 'hit'))} that it hurts them too. If not, it gets worse for you`]];
    if (own) l.push(['own', 'Admit it and move on', 'Free. Costs you about half as much, for certain']); if (x.kind === 'mate') l.push(['mate', 'Let your running mate answer', `Free. ${pc(smearOdds(s, 'mate'))} that they handle it well`]);
    l.push(['ignore', 'Ignore it', `Free. ${pc(smearOdds(s, 'ignore'))} that it fades. Otherwise you take all of it`]);
    return { title: { position: `${x.by} attacks you on ${low}`, promise: `${x.by} brings up a broken promise`, record: `${x.by} attacks your record`, mate: `${x.by} goes after your ticket`, rookie: `${x.by} says you are not ready` }[x.kind], text, choices: l.map(([id, label, desc]) => ({ id, label, desc, off: (id === 'answer' && h.hours < 1) || (id === 'hit' && h.money < cash) })) };
  };
  E.answerSmear = (s, id) => {
    const h = race(s), q = E.smear(s), c = q && q.choices.find(x => x.id === id); if (!c) return null; if (c.off) return id === 'hit' ? 'Not enough money.' : 'No campaign days left.';
    const x = h.smear, general = s.phase === 'general', P = sgn(s.me.party), ok = rand(s) < smearOdds(s, id), k = { answer: ok ? 0.1 : 0.8, ignore: ok ? 0.2 : 1, hit: ok ? 0.5 : 1.25, mate: ok ? 0.25 : 1, own: 0.5 }[id];
    if (id === 'answer') h.hours--; if (id === 'hit') h.money = +(h.money - (general ? 5 : 1)).toFixed(1);
    if (h.did) { if (id === 'answer') h.did.media = 1; if (id === 'hit') h.did.attack = 1; }
    let cost;
    if (!general) { h.cands[0].mom -= 2.4 * k; cost = k > 0.4 ? 'It took the wind out of your campaign.' : 'It barely slowed you down.'; }
    else if (x.states) { x.states.forEach(st => { h.effort[st] = (h.effort[st] || 0) - P * 1.2 * k; }); h.nat -= P * 0.2 * k; cost = `It cost you ${(1.4 * k).toFixed(1)} points in ${names(x.states)}.`; }
    else { h.nat -= P * 0.8 * k; cost = `It cost you ${(0.8 * k).toFixed(1)} points nationally.`; }
    if (id === 'hit' && ok) { if (general) h.nat += P * 0.5; else { const r = h.cands.find(y => y.name === x.by); if (r) { r.national -= 2; r.grudge = (r.grudge || 0) + 1; } } }
    const said = { answer: ok ? 'You made your case, and people listened.' : 'You made your case, and few people heard it.', ignore: ok ? 'The story faded on its own.' : 'You said nothing, and the attack stuck.', hit: ok ? `You hit back, and ${x.by} is on the defensive.` : 'Your counterattack kept the story alive.', mate: ok ? 'Your running mate handled it with ease.' : 'Your running mate’s answer raised new questions.', own: 'You admitted it. Some voters respected that.' }[id];
    h.smear = null; h.notice = `${said} ${cost}`; log(s, `${q.title}. ${said}`); return null;
  };
  // A campaign-trail event. With a team in place, staff turmoil is about two real people on it.
  const TURMOIL = PG.TRAIL.findIndex(e => e.title === 'Staff turmoil');
  function trailEvent(s) {
    const t = team(s), i = Math.floor(rand(s) * PG.TRAIL.length); if (t && t.issue) return null; if (i !== TURMOIL || !t) return i;
    const l = JOBS_ON_TEAM.filter(j => t.people[j]); if (l.length < 2 || t.feud) return (i + 1) % PG.TRAIL.length;
    const a = l.splice(Math.floor(rand(s) * l.length), 1)[0]; t.issue = { kind: 'feud', job: a, with: pick(s, l) }; return null;
  }
  E.staffIssue = s => {
    const t = team(s), q = t && t.issue; if (!q || !t.people[q.job]) return null;
    const m = t.people[q.job], role = j => PG.STAFF[j].name.toLowerCase(), pay = `Costs $${scale(s)}M, and the job is empty until you hire someone`;
    if (q.kind === 'feud') { const b = t.people[q.with]; if (!b) return null; return { title: 'Your team is at war', text: `${m.name}, your ${role(q.job)}, and ${b.name}, your ${role(q.with)}, are not speaking to each other.`, choices: [['Spend a day making peace', 'One campaign day. Both will feel better about you'], [`Let ${m.name} go`, pay], [`Let ${b.name} go`, pay], ['Keep them both and hope', 'Free for now. Better than even odds that it blows up in two rounds']] }; }
    return { title: `${m.name} wants a word`, text: `Your ${role(q.job)} is unhappy. ${m.why ? `${m.why} ` : ''}Things will get worse if nothing changes.`, choices: [['Promise to listen', `Cheers them up now. They ${PG.STAFF[q.job].wants.replace('wants', 'want')}, and will be furious if you forget next round`], ['Remind them who the candidate is', 'Half the time they respect it. Half the time they do not'], ['Let them go', pay]] };
  };
  E.staffChoice = (s, i) => {
    const t = team(s), q = t && t.issue, h = race(s); if (!q || !E.staffIssue(s)) { if (t) t.issue = null; return null; }
    const m = t.people[q.job], b = t.people[q.with], lift = (x, n) => { x.mood = clamp(x.mood + n, 0, 100); };
    if (q.kind === 'feud') {
      if (i === 1 || i === 2) return E.fire(s, i === 1 ? q.job : q.with);
      if (i === 0) { if (h.hours < 1) return 'No campaign days left.'; h.hours--; lift(m, 8); lift(b, 8); h.notice = `${m.name} and ${b.name} shook hands.`; }
      else { t.feud = { who: [q.job, q.with], at: t.clock + 2 }; h.notice = 'You kept them both. Everyone is being very polite.'; }
    } else {
      if (i === 2) return E.fire(s, q.job);
      if (i === 0) { lift(m, 24); m.vow = true; h.notice = `${m.name} is staying, and expects you to listen this round.`; }
      else { const ok = rand(s) < 0.5; lift(m, ok ? 14 : -12); h.notice = ok ? `${m.name} took it well.` : `${m.name} left the room without a word.`; }
    }
    t.issue = null; log(s, h.notice); return null;
  };

  function primaryScore(s, c, st) {
    const u = PG.UNITS[st];
    const tilt = clamp(u.lean * sgn(s.me.party) / 20, -1, 1); // +1 = party's safest states
    let x = c.national + c.mom + c.lane * tilt * 4;
    if (u.region === c.region) x += 3;
    if (st === c.home) x += c.homeBonus;
    x += E.primaryFit(candStances(s, c), s.me.party, st);
    return x + (c.me ? s.primary.effort[st] || 0 : s.primary.rivalEffort[c.id + st] || 0);
  }
  function sharesFrom(list) {
    const w = list.map(([id, x]) => [id, Math.exp(x / 9)]);
    const t = w.reduce((n, a) => n + a[1], 0);
    return w.map(([id, x]) => ({ id, share: 100 * x / t })).sort((a, b) => b.share - a.share);
  }
  E.primaryPoll = (s, st) => sharesFrom(s.primary.cands.filter(c => c.active).map(c => [c.id, primaryScore(s, c, st)]));
  E.nationalPoll = s => sharesFrom(s.primary.cands.filter(c => c.active).map(c => [c.id, c.national + c.mom]));

  E.adCost = (st, general) => general ? +(1 + PG.UNITS[st].ev * 0.3).toFixed(1) : +(0.4 + PG.stateEV(st) * 0.07).toFixed(1);
  const bump = (cur, add) => cur + add * Math.pow(0.85, cur / 4); // diminishing returns

  // Returns an error string, or null on success.
  E.primaryAct = (s, act, st) => {
    const p = s.primary, me = p.cands[0];
    const need = (h, m) => (p.hours < h ? 'No campaign days left this round.' : p.money < m ? 'Not enough money.' : null);
    const cost = { fundraise: [1, 0], rally: [1, 0.3], ads: [0, st && E.primaryAd(s, st)], ground: [1, 1], media: [1, 0], prep: [1, 0], attack: [1, 0.5] }[act];
    const err = need(...cost);
    if (err) return err;
    let raised = 0;
    if (act === 'fundraise') raised = +((3 + Math.max(0, me.national + me.mom) * 0.25 + rand(s) * 2) * (1 + aid(s, 'raise'))).toFixed(1);
    p.hours -= cost[0];
    p.money = +(p.money - cost[1] + raised).toFixed(1);
    if (act === 'fundraise') p.notice = `Raised $${raised}M.`;
    if (act === 'rally') { p.effort[st] = bump(p.effort[st] || 0, moveSize(s, act)); p.notice = `Big crowd in ${PG.UNITS[st].name.replace(' (statewide)', '')}.${boldLine(s)}`; }
    if (act === 'ads') { p.effort[st] = bump(p.effort[st] || 0, 3.5); p.notice = 'Ads are on the air.'; }
    if (act === 'ground') { p.effort[st] = bump(p.effort[st] || 0, moveSize(s, act)); p.notice = 'Field offices opened.'; }
    if (act === 'media') { const d = (0.5 + rand(s) * 2) * (1 + aid(s, 'media')); me.national += d; p.notice = `National interviews: support up ${d.toFixed(1)}.${boldLine(s)}`; }
    if (act === 'prep') { p.prep++; p.notice = 'Debate prep done.'; }
    if (act === 'attack') {
      const lead = E.nationalPoll(s).map(x => p.cands[x.id]).find(c => !c.me);
      if (!lead) return 'No rivals left to attack.';
      const back = rand(s) < 0.3, hard = 1 + aid(s, 'attack');
      lead.grudge = (lead.grudge || 0) + (hard > 1 ? 2 : 1); lead.national -= back ? 0.5 : 2.5 * hard; me.national -= back ? 2 * hard : 0.3;
      p.notice = back ? `The attack on ${lead.name} backfired.` : `The attack on ${lead.name} landed.`;
    }
    noteAct(s, act, st); return null;
  };

  const DEBATES = [0, 2, 4];
  E.debateThisRound = s => DEBATES.includes(s.primary.round) && s.primary.cands.filter(c => c.active).length > 1;

  /* ---------- debates ----------
     Three questions and a closing statement. On each question your rival makes a move, and one kind of reply
     suits it best. Repeating yourself works less well each time. The margin feeds the same result as a rolled debate. */
  const stageOf = s => (s.phase === 'primary' ? s.primary : s.phase === 'general' ? s.general : null);
  E.debateDue = s => {
    const h = stageOf(s); if (!h || s.spectator || h.debate) return false;
    return s.phase === 'primary' ? h.winner === undefined && !E.pendingQuitter(s) && E.debateThisRound(s) && h.debated !== h.round : (h.turn === 3 || h.turn === 5) && h.debated !== h.turn;
  };
  E.startDebate = s => {
    const h = stageOf(s), foe = s.phase === 'primary' ? h.cands[E.nationalPoll(s).find(x => x.id !== 0).id] : h.opp, mine = s.phase === 'primary' ? E.myStances(s) : h.me.stances || E.platformFor(s.me.party, s.me.lane);
    const theirs = (s.phase === 'primary' ? candStances(s, foe) : foe.stances) || E.platformFor(other(s.me.party), 0);
    // Mostly questions where you differ, because those are the ones moderators ask.
    const topics = PG.ISSUES.map(i => [rand(s) + (mine[i.id] !== theirs[i.id] ? 0.6 : 0), i.id]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
    h.debate = { foe: foe.name, topics, moves: topics.map(() => pick(s, Object.keys(PG.MOVES))), mine: topics.map(i => mine[i]), theirs: topics.map(i => theirs[i]), step: 0, me: 0, them: 0, used: {}, log: [], done: false };
  };
  // How much of the room likes your answer on an issue: the party's faithful in a primary, the whole country in November.
  function crowd(s, issue, side) {
    if (s.phase === 'primary') return side === PG.TYPICAL[s.me.party][issue] ? 0.06 : side === sgn(s.me.party) ? -0.12 : 0;
    let n = 0, t = 0; PG.STATES.forEach(st => { const w = E.votersWant(st).find(x => x.issue === issue); if (w) { t += PG.stateEV(st); n += PG.stateEV(st) * E.agree(side, w.side); } });
    return t ? clamp(n / t * 0.12, -0.08, 0.08) : 0;
  }
  E.debateOptions = s => {
    const h = stageOf(s), d = h.debate, last = d.step >= d.topics.length, set = last ? PG.CLOSINGS : PG.REPLIES, move = last ? null : PG.MOVES[d.moves[d.step]], same = !last && d.mine[d.step] === d.theirs[d.step];
    return Object.entries(set).map(([id, x]) => {
      const why = []; let o = x.odds + (x.prep || 0) * Math.min(h.prep, 4) + DIFF[s.difficulty] * 0.012 + aid(s, 'debate') + (last ? 0 : crowd(s, d.topics[d.step], d.mine[d.step]));
      if (move && move.beat === id) { o += 0.2; why.push('Good moment for it'); }
      if (id === 'attack' && same) { o -= 0.2; why.push('You agree with them on this one'); }
      if (!last && d.used[id]) { o -= 0.12 * d.used[id]; why.push(d.used[id] > 1 ? 'You keep doing this' : 'You have done this once already'); }
      if (x.prep) why.push(h.prep ? `Your preparation adds ${Math.round(x.prep * Math.min(h.prep, 4) * 100)}` : 'You have not prepared');
      return { id, label: x.label, odds: clamp(o, 0.06, 0.94), win: x.win, lose: x.lose, why };
    });
  };
  E.debateSay = (s, id) => {
    const d = stageOf(s).debate, o = d && !d.done && E.debateOptions(s).find(x => x.id === id); if (!o) return;
    const last = d.step >= d.topics.length, x = (last ? PG.CLOSINGS : PG.REPLIES)[id], ok = rand(s) < o.odds, foe = +(0.3 + normal(s, 0.45)).toFixed(2);
    d.me = +(d.me + (ok ? o.win : o.lose)).toFixed(2); d.them = +(d.them + foe).toFixed(2); d.used[id] = (d.used[id] || 0) + 1;
    d.log.push({ on: last ? 'Closing statement' : PG.ISSUES.find(i => i.id === d.topics[d.step]).name, said: o.label, ok, text: ok ? x.good : x.bad, foe }); d.step++;
    if (last) d.done = true;
  };
  // skip: your team fills in, and the result is rolled from your preparation as before.
  E.endDebate = (s, skip) => { const h = stageOf(s), d = h.debate; h.debateMargin = skip || !d ? null : +(d.me - d.them).toFixed(2); h.debated = s.phase === 'primary' ? h.round : h.turn; h.debate = null; };

  // Split n delegates among candidates still running, by weight. Whole numbers, none lost.
  function share(list, n, weight) {
    const t = list.reduce((a, c) => a + weight(c), 0), got = {}; let left = n;
    list.forEach((c, i) => { const k = i === list.length - 1 ? left : Math.min(left, Math.round(n * weight(c) / t)); got[c.id] = k; left -= k; });
    return got;
  }
  /* When a candidate quits:
     Democrats - statewide delegates (about 35%) are reallocated among those still running;
       district delegates become free agents, and most follow the endorsement.
     Republicans - it depends on the state. About half stay bound to the quitter through the
       first convention ballot, and the rest are free at once.
     atConvention frees everyone who is left. Returns how many went where, or null. */
  function releaseDelegates(s, c, atConvention) {
    const p = s.primary, run = p.cands.filter(x => x.active), dem = s.me.party === 'D';
    const freed = dem || atConvention ? c.delegates : c.delegates - Math.round(c.delegates / 2);
    if (!freed) return null;
    const heir = run.find(x => x.id === c.endorsed), pool = dem && !atConvention ? Math.round(freed * 0.35) : 0;
    const follow = heir ? Math.round((freed - pool) * 0.8) : 0;
    const got = share(run, freed - follow, x => x.delegates + 1);
    if (heir) got[heir.id] += follow;
    run.forEach(x => { x.delegates += got[x.id]; }); c.delegates -= freed;
    return got;
  }
  const releaseText = (s, c, got) => {
    const who = s.primary.cands.filter(x => got[x.id]).sort((a, b) => got[b.id] - got[a.id]).map(x => `${x.me ? 'you' : x.name} ${got[x.id]}`);
    return `${c.name}'s freed delegates: ${who.join(', ')}.` + (c.delegates ? ` Another ${c.delegates} stay bound until the convention.` : '');
  };

  /* ---------- bargaining with rivals who quit ---------- */
  // Who they would back if you stayed out of it: closest wing first, then the stronger candidate.
  const naturalHeirs = (s, c) => s.primary.cands.filter(x => x.active).sort((a, b) => Math.abs(a.lane - c.lane) - Math.abs(b.lane - c.lane) || b.last - a.last);
  function endorse(s, c, heir, res) {
    if (heir) { c.endorsed = heir.id; heir.national += 1.5; }
    res.notes.push(heir ? `${c.name} endorsed ${heir.me ? 'you' : heir.name}.` : `${c.name} is staying neutral.`);
    const got = releaseDelegates(s, c, false);
    if (got) res.notes.push(releaseText(s, c, got));
  }
  E.pendingQuitter = s => { const q = s.primary.pending; return q && q.length ? s.primary.cands[q[0]] : null; };
  E.offerBlocked = (s, id) => {
    const p = s.primary, o = PG.OFFERS.find(x => x.id === id);
    if (o.money > p.money) return 'Not enough money.';
    if (id === 'vp' && p.deals.vp) return `Already promised to ${p.deals.vp}.`;
    if (id === 'cabinet' && p.deals.cabinet.length >= 2) return 'You have already hinted at two posts.';
    return null;
  };
  E.offerChance = (s, id) => {
    const p = s.primary, c = E.pendingQuitter(s), me = p.cands[0], o = PG.OFFERS.find(x => x.id === id), poll = E.nationalPoll(s);
    const gap = Math.abs(me.lane - c.lane), mine = poll.find(x => x.id === 0).share;
    return clamp(o.base + [0.12, 0, -0.18][gap] + (mine - poll[0].share) * 0.006 + (poll[0].id === 0 ? 0.08 : 0) + (naturalHeirs(s, c)[0].me ? 0.3 : 0) - Math.min(c.grudge || 0, 3) * 0.12, 0.02, 0.95);
  };
  // Settle the first rival in the queue. Returns what happened, as lines of text.
  E.bargain = (s, id) => {
    const p = s.primary, c = E.pendingQuitter(s), o = PG.OFFERS.find(x => x.id === id), res = p.results[p.results.length - 1], from = res.notes.length;
    if (!c || E.offerBlocked(s, id)) return null;
    const yes = rand(s) < E.offerChance(s, id);
    p.pending = p.pending.slice(1);
    res.notes.push(yes ? `${c.name} said yes.` : `${c.name} turned you down.`);
    if (yes) {
      if (o.money) p.money = +(p.money - o.money).toFixed(1);
      if (id === 'vp') p.deals.vp = c.name;
      if (id === 'cabinet') p.deals.cabinet.push(c.name);
    }
    endorse(s, c, yes ? p.cands[0] : rand(s) < 0.5 ? null : naturalHeirs(s, c).find(x => !x.me), res);
    if (o.leak && rand(s) < o.leak) { p.deals.leaks++; p.cands[0].mom -= 3; res.notes.push('Word of the job offer leaked. Your momentum took a hit, and the story will follow you into office.'); }
    log(s, `${c.name} quit and ${c.endorsed === undefined ? 'stayed neutral' : 'endorsed ' + (p.cands[c.endorsed].me ? 'you' : p.cands[c.endorsed].name)}.`);
    if (!p.pending.length) concludeRound(s, res);
    return res.notes.slice(from);
  };
  const unopposed = s => s.primary.cands.filter(c => c.active).length === 1;
  function concludeRound(s, res) {
    const p = s.primary, leader = E.primaryLeader(s);
    if (leader.delegates >= E.toWin(s.me.party) || unopposed(s) || p.round >= E.rounds(s).length) finishPrimary(s, leader, res);
    else { if (rand(s) < 0.45) p.event = trailEvent(s); newSmear(s); }
  }

  // Where each rival will spend this round. Their schedules are public, so you can see them before you spend yours.
  function planPrimary(s) { const p = s.primary, round = E.rounds(s)[p.round]; p.plan = round ? { round: p.round, at: Object.fromEntries(p.cands.filter(c => c.active && !c.me).map(c => [c.id, [0, 1, 2].map(() => pick(s, round.states))])) } : null; }
  E.rivalsIn = (s, st) => { const p = s.primary; return p.plan && p.plan.round === p.round ? p.cands.filter(c => c.active && !c.me && (p.plan.at[c.id] || []).includes(st)) : []; };
  E.primaryVote = s => {
    if (E.pendingQuitter(s)) return null;
    const p = s.primary, party = s.me.party, round = E.rounds(s)[p.round];
    const active = p.cands.filter(c => c.active);
    const res = { date: round.date, label: round.label, states: [], notes: [] };
    if (E.debateThisRound(s)) {
      // If you played it out, your own answers decide your side of it.
      const played = p.debated === p.round && p.debateMargin !== null && p.debateMargin !== undefined;
      const d = active.map(c => [c, c.me && played ? 1.2 + p.debateMargin * 2 : normal(s, 2.2) + (c.me ? p.prep * 1.1 + aid(s, 'debate') * 12 : 1.2)]).sort((a, b) => b[1] - a[1]);
      d[0][0].mom += 2.5; d[d.length - 1][0].mom -= 1.5;
      res.notes.push(`${d[0][0].name} won the debate.`);
      p.prep = Math.max(0, p.prep - 1);
    }
    active.filter(c => !c.me).forEach(c => {
      c.national += normal(s, 0.7, 0.45);
      (((p.plan || {}).round === p.round && p.plan.at[c.id]) || [0, 1, 2].map(() => pick(s, round.states))).forEach(st => { const k = c.id + st; p.rivalEffort[k] = bump(p.rivalEffort[k] || 0, 5 * rivalTeam(s, E.RIVAL_PRIMARY)); });
    });
    const before = Object.fromEntries(E.nationalPoll(s).map(x => [x.id, x.share]));
    const tot = {}; let weight = 0;
    round.states.forEach(st => {
      const sh = sharesFrom(active.map(c => [c.id, primaryScore(s, c, st) + normal(s, 2.2)]));
      const n = E.delegates(party, st), award = {};
      // Democrats: proportional above 15%. Republicans: same before mid-March, then winner-take-all.
      const wta = party === 'R' && round.date >= '03-15';
      let elig = wta ? [sh[0]] : sh.filter(x => x.share >= 15);
      if (!elig.length) elig = [sh[0]];
      const t = elig.reduce((a, x) => a + x.share, 0); let left = n;
      elig.slice(1).forEach(x => { award[x.id] = Math.round(n * x.share / t); left -= award[x.id]; });
      award[elig[0].id] = left;
      Object.entries(award).forEach(([id, d]) => { p.cands[id].delegates += d; });
      sh.forEach(x => { tot[x.id] = (tot[x.id] || 0) + x.share * n; });
      weight += n;
      res.states.push({ st, shares: sh, award });
    });
    active.forEach(c => {
      const avg = tot[c.id] / weight, wins = res.states.filter(x => x.shares[0].id === c.id).length / round.states.length;
      c.mom = clamp(c.mom * 0.55 + (avg - before[c.id]) * 0.12 + wins * 2.5, -8, 8);
      c.last = avg;
    });
    // Weak rivals drop out
    const quit = [], superTuesday = E.rounds(s).findIndex(r => r.label === 'Super Tuesday');
    active.filter(c => !c.me).sort((a, b) => a.last - b.last).forEach(c => {
      const n = p.cands.filter(x => x.active).length, bar = p.round < 1 ? 0 : p.round < 4 ? 9 : p.round < 6 ? 16 : 22;
      // Nobody quits while leading in delegates or close behind the leader.
      const top = Math.max(...p.cands.filter(x => x.active).map(x => x.delegates)), ratio = c.delegates / (top || 1);
      const since = p.round - superTuesday; // rounds since Super Tuesday; negative before it
      // From Super Tuesday on, the delegate gap decides, and the bar rises each round. The last rival holds out longer.
      const cut = since < 0 ? 0.6 : Math.min(0.85, 0.5 + since * 0.08), late = since >= 0 && ratio < cut - (n > 2 ? 0 : 0.15);
      const early = n > 2 && c.last < bar && !(p.round >= 2 && ratio >= cut);
      if (n > 1 && (late ? rand(s) < 0.8 : early && rand(s) < 0.7)) {
        c.active = false;
        res.notes.push(`${c.name} dropped out.`); quit.push(c);
      }
    });
    p.results.push(res); p.round++; p.hours = 4; p.notice = null; planPrimary(s);
    p.money = +(p.money + 1.5 + p.cands[0].last * 0.05).toFixed(1);
    const best = res.states.filter(x => x.shares[0].id === 0).length;
    p.notice = staffRound(s, best * 2 >= res.states.length ? 1 : best ? 0 : -1).join(' ') || null;
    log(s, `${res.label || PG.dateText(res.date)}: you won ${best} of ${res.states.length} contests.`);
    // With the race still open, you get to bargain with each one before they choose.
    if (quit.length && E.primaryLeader(s).delegates < E.toWin(party) && p.cands.filter(c => c.active).length > 1) {
      p.deals = p.deals || { vp: null, cabinet: [], leaks: 0 };
      p.pending = quit.map(c => c.id);
    } else { quit.forEach(c => endorse(s, c, naturalHeirs(s, c)[0], res)); concludeRound(s, res); }
    return res;
  };
  E.primaryLeader = s => s.primary.cands.filter(c => c.active).sort((a, b) => b.delegates - a.delegates)[0];
  function finishPrimary(s, leader, res) {
    const p = s.primary, held = p.cands.filter(c => !c.active && c.delegates > 0);
    if (unopposed(s)) {
      res.notes.push(leader.me ? 'You are the last candidate standing and the presumptive nominee.' : `${leader.name} is the last candidate standing and the presumptive nominee.`);
      p.winner = leader.id; log(s, `${leader.name} is the ${PG.PARTY[s.me.party].name} nominee.`); nomineePaper(s, leader);
      return;
    }
    if (leader.delegates < E.toWin(s.me.party) && held.length) {
      res.notes.push('No one had a majority on the first convention ballot, so delegates bound to former candidates were freed.');
      held.forEach(c => { res.notes.push(releaseText(s, c, releaseDelegates(s, c, true))); });
      leader = E.primaryLeader(s);
    }
    if (leader.delegates < E.toWin(s.me.party)) {
      // Contested convention: only candidates still running, weighted by delegates
      const list = p.cands.filter(c => c.active && c.delegates > 0), t = list.reduce((n, c) => n + c.delegates ** 2, 0);
      let r = rand(s) * t; leader = list.find(c => (r -= c.delegates ** 2) <= 0) || leader;
      res.notes.push(`No one reached a majority. The convention chose ${leader.name}.`);
    } else res.notes.push(`${leader.name} has clinched the nomination.`);
    p.winner = leader.id;
    log(s, `${leader.name} is the ${PG.PARTY[s.me.party].name} nominee.`); nomineePaper(s, leader);
  }
  function nomineePaper(s, w) {
    const p = s.primary, party = PG.PARTY[s.me.party].name, others = p.cands.filter(c => c !== w).sort((a, b) => b.delegates - a.delegates), won = p.results.flatMap(r => r.states).filter(x => x.shares[0].id === w.id).length;
    front(s, 4, 'convention', p.incumbent && !w.me ? 'President ousted by own party' : `${w.name.split(' ').slice(-1)} wins ${party} nomination`, `${w.name} won ${won} contests and ${w.delegates.toLocaleString('en-US')} delegates on the way to November.`, { when: `Summer ${s.year}`, side: [['The field', others.length ? `${others.slice(0, 3).map(c => c.name).join(', ')} fell short.` : 'No one else was left in the race.'], ['What comes next', 'A running mate, a convention, and eight weeks of campaigning in the states that decide it.'], ['The number that counts', 'It takes 270 electoral votes to win in November.']] });
  }
  E.withdraw = s => {
    const p = s.primary; p.cands[0].active = false;
    const w = p.cands.filter(c => !c.me && c.active).sort((a, b) => (b.delegates + b.national * 50) - (a.delegates + a.national * 50))[0];
    p.winner = w.id;
    log(s, `You withdrew. ${w.name} went on to win the nomination.`);
  };
  PG.dateText = d => { const [m, dd] = d.split('-'); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'][m - 1] + ' ' + +dd; };

  /* ---------- general election ---------- */
  E.TURNS = ['Late August', 'Labor Day week', 'Mid-September', 'First debate', 'Early October', 'Second debate', 'Late October', 'Final week'];
  E.afterPrimary = s => {
    const w = s.primary.cands[s.primary.winner];
    s.spectator = !w.me;
    startGeneral(s, { name: w.name, lane: w.lane, home: w.home, homeBonus: w.me ? 4 : 3, stances: candStances(s, w) }, w.me ? s.primary.deals : null);
  };
  // Voters remember promises, up to a point.
  const promiseBonus = s => { const k = E.promises(s); return clamp((k.law + k.inherited) * 0.3 + k.order * 0.1 - k.broken * 0.6 - 1.6, -2.5, 1.2); };
  function startGeneral(s, nominee, deals) {
    const P = s.me.party, O = other(P);
    const inc = s.pres; // set when running for or against a sitting president
    let opp;
    if (inc && inc.party === O && canRun(inc)) opp = { name: inc.name, home: null, lane: inc.lane, stances: inc.stances };
    else { const r = pick(s, field(s, O, nominee.name, inc && inc.name)); opp = { name: r[0], home: r[2], lane: r[4], stances: E.rivalStances(r[0], s) }; }
    let nat = s.env;
    if (inc) nat = sgn(inc.party) * ((inc.approval - 47) * 0.4 + (inc.econ.growth - 2) * 0.6 + ([nominee.name, opp.name].includes(inc.name) ? 1.5 : -1) + promiseBonus(s) - rules(s).fatigue) + normal(s, 1);
    nat += sgn(P) * DIFF[s.difficulty] * 0.8;
    [[P, nominee.name], [O, opp.name]].forEach(([side, n]) => { if (PG.person(n)) nat += sgn(side) * PG.TRIM[side]; });
    s.phase = 'convention';
    s.general = { turn: 0, hours: 5, money: 45, prep: 0, nat, me: { ...nominee, party: P }, opp: { ...opp, party: O }, effort: {}, n: {}, on: {}, event: null, notice: null, vp: null };
    if (s.spectator) s.staff = null; else if (!s.staff || s.staff.year !== s.year) newTeam(s); else { s.general.tips = []; s.general.did = {}; }
    // The nominee of the president's own party decides how close to stand to that record.
    if (inc && inc.party === P && inc.name !== nominee.name && !s.spectator) s.general.tie = { id: 'close', national: sgn(P) * ((inc.approval - 47) * 0.4 + (inc.econ.growth - 2) * 0.6 + promiseBonus(s)), of: inc.name };
    // A record in office plays differently from state to state. It counts for half when someone else is carrying it.
    if (inc) { const k = sgn(inc.party) * ([nominee.name, opp.name].includes(inc.name) ? 1 : 0.5); s.general.record = Object.fromEntries(Object.keys(PG.UNITS).map(c => [c, +(E.groupPull(s, c) * k).toFixed(2)])); }
    if (s.general.tie) { s.general.tie.record = { ...s.general.record }; E.setTie(s, 'some'); s.general.nat += sgn(P) * FRESH; }
    // Running mates come from another state: electors cannot vote for two people from their own.
    const veeps = field(s, P, nominee.name, s.me.name, inc && inc.name).filter(r => r[2] !== nominee.home);
    s.general.veeps = [veeps[0], veeps[1], veeps[veeps.length - 1]].map(r => ({ name: r[0], title: r[1], home: r[2], lane: r[4] }));
    if (deals) {
      s.general.cabinet = [...deals.cabinet]; s.general.leaks = deals.leaks;
      if (deals.vp) {
        const known = personOf(s, deals.vp), r = known ? row(known) : rival(P, deals.vp);
        s.general.veeps = [{ name: r[0], title: r[1], home: r[2], lane: r[4], promised: true }, ...s.general.veeps.filter(v => v.name !== r[0])].slice(0, 3);
      }
    }
    log(s, `${nominee.name} will face ${opp.name} in November.`);
    if (s.spectator) { E.pickVP(s, 0); }
  }
  /* Run on the record, or away from it. share = how much of the president's standing you keep, record = the same for the
     voter groups in each state, flat = what it costs in national points, unity = how your party feels if you win. */
  E.TIES = {
    close: { name: 'Run on the record', share: 1, record: 1.6, flat: 0, unity: 5, text: 'You keep all of the president’s friends, and all of their enemies.' },
    some: { name: 'Be your own person', share: 0.7, record: 1, flat: 0.3, unity: 0, text: 'You praise the big things and stay vague about the rest.' },
    apart: { name: 'Make a clean break', share: 0.3, record: 0.3, flat: 1.4, unity: -8, text: 'You win a hearing from people who had stopped listening. The president’s supporters will remember it.' }
  };
  const FRESH = 2; // a new face is worth something after years of the same one
  const tieWorth = (s, id) => { const x = E.TIES[id]; return s.general.tie.national * x.share - x.flat; };
  E.tieWorth = tieWorth; // national points for you, beyond an open race
  E.setTie = (s, id) => {
    const g = s.general; if (!g.tie || !E.TIES[id]) return;
    g.nat += sgn(g.me.party) * (tieWorth(s, id) - tieWorth(s, g.tie.id)); g.tie.id = id;
    g.record = Object.fromEntries(Object.entries(g.tie.record).map(([c, v]) => [c, +(v * E.TIES[id].record).toFixed(2)]));
  };
  E.pickVP = (s, i) => {
    const g = s.general; g.vp = g.veeps[i];
    const jilted = g.veeps.find(v => v.promised && v !== g.vp);
    if (jilted) { g.nat -= sgn(s.me.party) * 1.5; g.notice = `You passed over ${jilted.name} after promising them the job. You dropped 1.5 points.`; log(s, `You broke your promise to ${jilted.name}.`); }
    if (g.cabinet) g.cabinet = g.cabinet.filter(n => n !== g.vp.name); // a better job settles the debt
    // A running mate from a different wing broadens the ticket.
    g.nat += sgn(s.me.party) * (g.vp.lane !== g.me.lane ? 1 : 0.3);
    s.phase = 'general';
    updateBlocs(s); g.hours = E.generalDays(s); planRival(s); if (team(s)) freshTips(s);
  };
  /* ---------- state blocs ---------- */
  // Who holds each bloc on these margins: 'D', 'R' or null.
  E.blocHolders = lead => Object.fromEntries(PG.BLOCS.map(b => {
    const d = b.states.filter(c => lead(c) > 0).length;
    return [b.id, d >= b.need ? 'D' : b.states.length - d >= b.need ? 'R' : null];
  }));
  const perks = (g, party) => PG.BLOCS.filter(b => (g.blocs || {})[b.id] === party).map(b => b.fx);
  const perkSum = (g, party, k) => perks(g, party).reduce((n, f) => n + (f[k] || 0), 0);
  const perkMult = (g, party, k) => perks(g, party).reduce((n, f) => n * (f[k] || 1), 1);
  const spill = (g, c) => PG.BLOCS.reduce((n, b) => {
    const h = (g.blocs || {})[b.id]; if (!h) return n;
    return n + sgn(h) * ((b.fx.nat || 0) + (b.fx.spill && b.fx.spill[1].split(' ').includes(c) ? b.fx.spill[0] : 0));
  }, 0);
  // Holdings are updated once a turn, so a perk never changes in the middle of your move.
  function updateBlocs(s) {
    const g = s.general, was = g.blocs || {}, now = E.blocHolders(c => E.margin(s, c)), P = s.me.party, news = [];
    PG.BLOCS.forEach(b => {
      if (was[b.id] === now[b.id] || !g.blocs) return;
      if (now[b.id] === P) news.push(`You now hold the ${b.name}: ${b.perk}.`);
      else if (now[b.id]) news.push(`${g.opp.name} now holds the ${b.name}: ${b.perk}.`);
      else news.push(`${was[b.id] === P ? 'You' : g.opp.name} lost hold of the ${b.name}.`);
    });
    g.blocs = now; return news;
  }
  E.adPrice = (s, c) => +(E.adCost(c, true) * perkMult(s.general, s.me.party, 'ads') * (1 - aid(s, 'ads'))).toFixed(1);
  E.generalDays = s => 5 + perkSum(s.general, s.me.party, 'day');
  E.natPoll = s => { const g = s.general; return g.nat + perkSum(g, 'D', 'nat') - perkSum(g, 'R', 'nat'); };

  // Expected margin (D minus R) in one electoral unit.
  E.margin = (s, c) => {
    const g = s.general, u = PG.UNITS[c], hs = x => x && c === x;
    let m = u.lean + g.nat + (g.effort[c] || 0) + spill(g, c) + ((g.record || {})[c] || 0);
    const P = sgn(g.me.party);
    m += P * (E.platformPoints(g.me.stances, g.me.party, c) - E.platformPoints(g.opp.stances, g.opp.party, c));
    if (hs(g.me.home)) m += P * (g.me.homeBonus || 3);
    if (hs(g.opp.home)) m -= P * 3;
    if (g.vp && hs(g.vp.home)) m += P * 2;
    const swing = Math.max(0, 1 - Math.abs(u.lean) / 12);
    m += P * swing * (g.opp.lane - g.me.lane) * 0.7; // moderates do better in swing states, firebrands worse
    return m;
  };
  E.tally = margins => { let d = 0; for (const c in margins) if (margins[c] > 0) d += PG.UNITS[c].ev; return d; };
  // Chance of an electoral-college win for the player's nominee. Uses its own fixed random stream.
  E.winChance = s => {
    const r = { seed: 1234 + s.general.turn }, codes = Object.keys(PG.UNITS), base = codes.map(c => E.margin(s, c));
    const left = 8 - s.general.turn, sd = 1.5 + left * 0.35, P = s.me.party; let w = 0;
    for (let i = 0; i < 400; i++) {
      const n = normal(r, sd); let d = 0;
      codes.forEach((c, j) => { if (base[j] + n + normal(r, 2.2) > 0) d += PG.UNITS[c].ev; });
      if ((P === 'D' ? d : 538 - d) >= 270) w++;
    }
    return w / 400;
  };
  function push(g, c, party, pts) { // campaign effort, with diminishing returns per side and state
    const k = party + c; g.n[k] = (g.n[k] || 0) + 1;
    g.effort[c] = (g.effort[c] || 0) + sgn(party) * pts / (1 + (g.n[k] - 1) * 0.3);
  }
  const met = (g, c) => { g.mine = { ...(g.mine || {}), [c]: 1 }; };
  E.generalAct = (s, act, c) => {
    const g = s.general, P = s.me.party, bg = PG.BACKGROUNDS[s.me.background];
    const cost = { fundraise: [1, 0], rally: [1, 1], ads: [0, c && E.adPrice(s, c)], ground: [1, 3], media: [1, 0], prep: [1, 0], attack: [1, 2] }[act];
    if (g.hours < cost[0]) return 'No campaign days left this turn.';
    if (g.money < cost[1]) return 'Not enough money.';
    g.hours -= cost[0]; g.money -= cost[1];
    if (act === 'fundraise') { const r = (14 + rand(s) * 8) * (1 + aid(s, 'raise')); g.money += r; g.notice = `Raised $${r.toFixed(0)}M.`; }
    if (act === 'rally') { met(g, c); push(g, c, P, 0.8 * perkMult(g, P, 'rally') * (1 + aid(s, 'rally'))); g.notice = `Rally held in ${PG.UNITS[c].name}.${boldLine(s)}`; }
    if (act === 'ads') { push(g, c, P, 0.65); g.notice = `Ads booked in ${PG.UNITS[c].name}.`; }
    if (act === 'ground') { met(g, c); push(g, c, P, (bg.ground || 1) * perkMult(g, P, 'ground') * (1 + aid(s, 'ground'))); g.notice = `Turnout operation expanded in ${PG.UNITS[c].name}.`; }
    if (act === 'media') { const d = (-0.2 + rand(s) * 0.8) * (1 + aid(s, 'media')); g.nat += sgn(P) * d; g.notice = (d < 0 ? 'The interview was a dud.' : `National interviews moved the race ${d.toFixed(1)} points.`) + boldLine(s); }
    if (act === 'prep') { g.prep++; g.notice = 'Debate prep done.'; }
    if (act === 'attack') { const d = (rand(s) < 0.3 ? -0.6 : 0.6) * (1 + aid(s, 'attack')); g.nat += sgn(P) * d; g.notice = d > 0 ? 'The attack drove the news for days.' : 'The attack looked desperate and backfired.'; }
    g.money = +g.money.toFixed(1); noteAct(s, act, c);
    return null;
  };
  function battlegrounds(s) { return Object.keys(PG.UNITS).map(c => [c, Math.abs(E.margin(s, c)) - PG.UNITS[c].ev * 0.06]).sort((a, b) => a[1] - b[1]).slice(0, 9).map(x => x[0]); }
  E.battlegrounds = battlegrounds;
  function aiCampaign(s, party) {
    const g = s.general, b = battlegrounds(s);
    // About what a player can afford: a base effort, plus the same bloc perks turned into extra effort.
    const n = 8 + perkSum(g, party, 'day') + Math.round(perkSum(g, party, 'money') / 6 + (1 - perkMult(g, party, 'ads')) * 5);
    const pts = 0.75 * (party === g.opp.party ? rivalTeam(s, E.RIVAL_TEAM) : 1) * (1 + (perkMult(g, party, 'ground') - 1) * 0.5 + (perkMult(g, party, 'rally') - 1) * 0.3);
    if (party !== g.opp.party) { for (let i = 0; i < n; i++) push(g, pick(s, b), party, pts); g.nat += normal(s, 0.3); return; }
    // The opponent follows the plan everyone could see. Getting to a state first with a rally or turnout work blunts it.
    const plan = g.plan || planRival(s), met = c => (g.mine || {})[c], out = [], was = Object.fromEntries(Object.keys(plan.stops).map(c => [c, E.margin(s, c)]));
    const list = Object.entries(plan.stops).flatMap(([c, k]) => Array(k).fill(c)); while (list.length < n) list.push(pick(s, b));
    list.slice(0, n).forEach(c => push(g, c, party, pts * (met(c) ? E.BLUNT : E.SOLO)));
    Object.keys(plan.stops).forEach(c => out.push([c, E.margin(s, c) - was[c], !!met(c)]));
    out.sort((a, x) => Math.abs(x[1]) - Math.abs(a[1])); g.spent = g.spent || {}; list.slice(0, n).forEach(c => { g.spent[c] = (g.spent[c] || 0) + 1; });
    const name = c => PG.UNITS[c].name, blunted = out.filter(x => x[2]).map(x => name(x[0]));
    g.rivalWeek = `${g.opp.name} worked ${E.listed(out.slice(0, 3).map(x => `${name(x[0])} (${Math.abs(x[1]).toFixed(1)})`))}. The figures are points gained.${blunted.length ? ` You got in the way in ${E.listed(blunted)}.` : ''}`;
    g.nat += normal(s, 0.3); g.plan = null; g.mine = {};
  }
  E.listed = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
  // Set so that a player who answers about a third of the stops faces the same total push as before plans were visible.
  E.BLUNT = 0.55; E.SOLO = 1.1;
  /* The opponent's coming week: four or five states, with the candidate visiting two of them. They go where the race is
     close, defend states you have been working, and return to where they have already invested. */
  function planRival(s) {
    const g = s.general, party = g.opp.party, b = battlegrounds(s), n = 8 + perkSum(g, party, 'day') + Math.round(perkSum(g, party, 'money') / 6 + (1 - perkMult(g, party, 'ads')) * 5);
    const pull = b.map((c, i) => [c, 1.4 - i * 0.05 + ((g.mine || {})[c] ? 0.5 : 0) + rand(s) * 1.6]).sort((x, y) => y[1] - x[1]).slice(0, 4 + Math.floor(rand(s) * 2)).map(x => x[0]);
    const stops = {}; pull.forEach(c => { stops[c] = 1; }); for (let i = pull.length; i < n; i++) stops[pick(s, pull)]++;
    const visits = pull.slice(0, 2), ads = pull.slice(2);
    g.plan = { stops, visits, ads }; return g.plan;
  }
  // Older saves have no plan until the next week starts.
  E.rivalPlan = s => (s.general && s.general.plan) || null;
  // Sensible default moves for the player's side.
  E.autoGeneral = s => {
    const g = s.general;
    if (team(s)) { (g.tips || []).forEach((x, i) => E.followTip(s, i)); if (g.hours > 1 && g.money > 6 && !(g.did || {}).rally) E.generalAct(s, 'rally', battlegrounds(s)[0]); }
    if ([2, 4].includes(g.turn) && g.hours > 1) E.generalAct(s, 'prep');
    let guard = 40;
    while (g.hours > 0 && guard--) {
      const b = battlegrounds(s);
      if (g.money < 18) E.generalAct(s, 'fundraise'); else E.generalAct(s, 'ground', pick(s, b));
    }
    guard = 20;
    while (guard--) { const c = pick(s, battlegrounds(s)); if (g.money - E.adPrice(s, c) < 5) break; E.generalAct(s, 'ads', c); }
  };
  E.endGeneralTurn = s => {
    const g = s.general, P = s.me.party;
    aiCampaign(s, other(P));
    g.nat += normal(s, 0.45);
    g.report = g.rivalWeek ? [g.rivalWeek] : [];
    if (g.turn === 3 || g.turn === 5) {
      const played = g.debated === g.turn && g.debateMargin !== null && g.debateMargin !== undefined;
      const d = clamp((played ? g.debateMargin * 0.75 - 0.4 : normal(s, 1.2) + (Math.min(g.prep, 4) - 0.7) * 0.6 + aid(s, 'debate') * 5) + perkSum(g, P, 'debate') - perkSum(g, other(P), 'debate'), -3, 3); g.nat += sgn(P) * d; g.prep = Math.max(0, g.prep - 2);
      g.report.push(d > 0.4 ? `${g.me.name} won the debate. Polls moved ${d.toFixed(1)} points.` : d < -0.4 ? `${g.opp.name} won the debate. You lost ${(-d).toFixed(1)} points.` : 'The debate was a draw.');
    }
    g.turn++; g.report.push(...updateBlocs(s)); g.hours = E.generalDays(s); g.money = +(g.money + 12 + perkSum(g, P, 'money')).toFixed(1); g.notice = null;
    if (g.turn >= 8) return electionNight(s);
    planRival(s); g.report.push(...staffRound(s, Math.sign(E.natPoll(s) * sgn(P))));
    if (!s.spectator && rand(s) < 0.5) g.event = trailEvent(s);
    newSmear(s);
  };
  E.trailChoice = (s, i) => {
    const h = s.phase === 'primary' ? s.primary : s.general, ev = PG.TRAIL[h.event], ch = ev.choices[i];
    const go = fx => {
      if (fx.money) h.money = Math.max(0, +(h.money + fx.money * (s.phase === 'general' ? 2 : 1)).toFixed(1));
      if (fx.mom) { if (s.phase === 'primary') h.cands[0].mom += fx.mom; else h.nat += sgn(s.me.party) * fx.mom * 0.2; }
    };
    go(ch.fx); let text = ch.label + '.';
    if (ch.risk && rand(s) < ch.risk.p) { go(ch.risk.fx); text += ' ' + ch.risk.text; }
    h.event = null; h.notice = text; log(s, `${ev.title}: ${text}`);
  };

  function electionNight(s) {
    const g = s.general, n = normal(s, 1.4), reg = { NE: normal(s, 0.9), S: normal(s, 0.9), MW: normal(s, 0.9), W: normal(s, 0.9) }, margins = {};
    Object.keys(PG.UNITS).forEach(c => { margins[c] = E.margin(s, c) + n + reg[PG.UNITS[c].region] + normal(s, 1.4); if (margins[c] === 0) margins[c] = 0.01; });
    // Statewide results in ME and NE must agree with their districts.
    margins.ME = (margins.M1 + margins.M2) / 2; margins.NE = (margins.N1 + margins.N2 + margins.N3) / 3;
    const evD = E.tally(margins), pop = E.natPoll(s) + n;
    const old = s.congress;
    s.congress = congressElection(s, pop * 0.75, s.year);
    let winner = evD >= 270 ? 'D' : evD <= 268 ? 'R' : null, contingent = null;
    if (!winner) {
      // 269-269: the new House votes, one vote per state delegation.
      const shift = (s.congress.houseD - 218) / 5;
      const dels = PG.STATES.filter(x => x !== 'DC').filter(x => PG.UNITS[x].lean + shift + normal(s, 3) > 0).length;
      winner = dels > 25 ? 'D' : dels < 25 ? 'R' : g.nat > 0 ? 'D' : 'R'; contingent = dels;
    }
    s.night = { margins, evD, pop, winner, contingent, before: { houseD: old.houseD, senateD: E.senateD(old) } };
    s.phase = 'night';
    const w = winner === g.me.party ? g.me : g.opp;
    s.history.push({ year: s.year, winner: w.name, loser: (w === g.me ? g.opp : g.me).name, party: winner, evD, map: Object.keys(PG.UNITS).map(c => (margins[c] > 0 ? 'D' : 'R')).join('') });
    if (s.pres && !s.pres.gone && s.pres.name !== w.name) recordLegacy(s, [g.me.name, g.opp.name].includes(s.pres.name) ? 'Lost re-election' : 'Not renominated');
    log(s, `${w.name} won the ${s.year} election, ${winner === 'D' ? evD : 538 - evD} electoral votes to ${winner === 'D' ? 538 - evD : evD}.`);
    const l = w === g.me ? g.opp : g.me, wEv = winner === 'D' ? evD : 538 - evD, sur = n => n.split(' ').slice(-1)[0], out = s.pres && s.pres.name === l.name, stay = s.pres && s.pres.name === w.name, vote = winner === 'D' ? pop : -pop;
    const close = Object.keys(margins).filter(c => c !== 'ME' && c !== 'NE').sort((a, b) => Math.abs(margins[a]) - Math.abs(margins[b]))[0], dH = s.congress.houseD - old.houseD;
    front(s, 9, 'election', contingent !== null ? `House picks ${sur(w.name)} after tie` : stay ? `${sur(w.name)} wins second term` : out ? `${sur(w.name)} ousts President ${sur(l.name)}` : wEv > 340 ? `${sur(w.name)} in a landslide` : wEv < 290 ? `${sur(w.name)} wins by a whisker` : `${sur(w.name)} elected president`, `${w.name} defeats ${l.name}, ${wEv} electoral votes to ${538 - wEv}${vote < 0 ? ', while losing the popular vote' : ''}.`, { when: `November ${s.year}`, map: Object.keys(PG.UNITS).map(c => (margins[c] > 0 ? 'D' : 'R')).join(''), side: [['Closest contest', `${PG.UNITS[close].name} was decided by ${Math.abs(margins[close]).toFixed(1)} points.`], ['The House', `Democrats hold ${s.congress.houseD} seats and Republicans ${435 - s.congress.houseD}, ${dH ? `a shift of ${Math.abs(dH)} toward ${dH > 0 ? 'Democrats' : 'Republicans'}` : 'with no net change'}.`], ['The Senate', `Democrats hold ${E.senateD(s.congress)} seats and Republicans ${100 - E.senateD(s.congress)}.`]] });
  }

  /* ---------- the count on election night ----------
     The result is settled in electionNight. This is only how it comes in: polls close in seven waves, early votes can
     mislead, and a state is called once the lead can no longer change. Worked out from the result, so it never varies.
     Time runs in steps. Step 0 is 7 p.m. in Washington. */
  E.nightPlan = n => {
    const plan = {}; let last = 0;
    PG.WAVES.forEach((wave, w) => wave.forEach(c => {
      const m = n.margins[c], a = Math.abs(m), h = hash(c + m.toFixed(3)), close = w * 4, long = 8 + h % 7 + (a < 3 ? 5 : 0) + (a < 1 ? 5 : 0);
      const early = ((h >>> 8) % 1000 / 500 - 1) * (a < 8 ? 7 : 4); // how far off the first votes are
      // Safe states are called as polls close. Close ones wait until the lead is out of reach.
      const needs = a > 12 ? 0 : a > 6 ? 0.25 : a > 3 ? 0.5 : a > 1 ? 0.8 : 0.99, holds = early * m < 0 ? 1 - a / Math.max(a, Math.abs(early)) : 0;
      const part = Math.min(0.99, Math.max(needs, holds + 0.03)), call = close + (needs === 0 && a > 12 ? 0 : Math.ceil(long * part));
      plan[c] = { close, long, early: a > 12 ? 0 : early, call }; last = Math.max(last, call);
    }));
    return { at: plan, last };
  };
  // One state at one step: null before polls close, otherwise the share counted, the lead so far and whether it is called.
  E.nightState = (n, plan, c, t) => {
    const x = plan.at[c]; if (t < x.close) return null;
    const done = Math.min(1, (t - x.close + 0.4) / x.long), called = t >= x.call;
    return { counted: done, lead: n.margins[c] + x.early * (1 - done), called };
  };
  E.nightClock = t => { const m = 19 * 60 + t * 15, h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h >= 12 ? 'p.m.' : 'a.m.'}`; };

  // House and Senate elections. nat = national House margin (D minus R).
  const senateClass = year => ({ 0: 3, 2: 1, 4: 2 }[(year - 2028) % 6]);
  // push: what the midterm campaign added, in points for Democrats: { senate: { state: points }, house: seats }.
  function congressElection(s, nat, year, push) {
    const c = JSON.parse(JSON.stringify(s.congress)); c.number++;
    c.houseD = Math.round(clamp(0.3 * c.houseD + 0.7 * (215 + 4 * nat) + normal(s, 5) + (push ? push.house : 0), 155, 290));
    const cls = senateClass(year);
    c.flips = [];
    Object.entries(c.senate[cls]).forEach(([st, held]) => {
      const m = 0.7 * PG.UNITS[st].lean + nat + sgn(held) * 5 + normal(s, 4.5) + (push ? push.senate[st] || 0 : 0), now = m > 0 ? 'D' : 'R';
      if (now !== held) { c.senate[cls][st] = now; c.flips.push([st, now]); }
    });
    return c;
  }
  E.congressElection = congressElection;

  E.afterNight = s => {
    const g = s.general, mine = s.night.winner === g.me.party, w = mine ? g.me : g.opp, prev = s.pres;
    const again = prev && prev.term === 1 && prev.name === w.name;
    startPresidency(s, { name: w.name, party: s.night.winner, mine: mine && !s.spectator, lane: w.lane, term: again ? 2 : 1, prev, stances: w.stances || null, promises: mine && !s.spectator ? g.cabinet : null, leaks: g.leaks, tie: mine && !s.spectator && g.tie ? g.tie.id : null });
  };

  /* ---------- presidency ---------- */
  E.PER_QUARTER = { law: 2, order: 2, act: 1 };
  E.left = s => s.pres.left || { ...E.PER_QUARTER }; // saves from before the quarterly limits
  const spend = (s, k) => { const l = E.left(s); s.pres.left = { ...l, [k]: l[k] - 1 }; };
  function startPresidency(s, o) {
    const bg = PG.BACKGROUNDS[s.me.background], keep = o.term === 2 ? o.prev : null, past = o.prev, heir = past && !keep && past.party === o.party ? past : null, soon = past ? (past.term - 1) * 16 + past.q : 0, econ = o.prev ? o.prev.econ : { growth: 2, infl: 2.8, unemp: 4.4, deficit: 6 };
    if (past && !keep) shelve(s, past);
    s.phase = 'president';
    s.pres = {
      name: o.name, party: o.party, mine: o.mine, lane: o.lane, term: o.term, q: 1, startYear: s.year + 1, left: { ...E.PER_QUARTER }, rival: null,
      approval: keep ? clamp(keep.approval + 2, 25, 65) : 51, capital: 60 + (o.mine ? bg.cap : 0), unity: 78 - (o.lane === -1 ? 5 : 0) + (o.lane === 1 ? 4 : 0),
      standing: keep ? keep.standing : 50, econ: { ...econ }, scandal: keep ? keep.scandal * 0.5 : 0, legacy: keep ? keep.legacy : 0,
      stances: keep && keep.stances ? keep.stances : o.stances || E.platformFor(o.party, o.lane), kept: keep && keep.kept ? keep.kept : {}, mood: keep && keep.mood ? keep.mood : {}, whip: null,
      passed: keep ? keep.passed : [], cooldown: {}, orders: keep || heir ? { ...past.orders } : {}, blocked: keep ? { ...keep.blocked } : {}, cabinet: keep ? { ...keep.cabinet } : {}, cabTried: {}, forming: true, leaving: [], crisis: past ? past.crisis || null : null, queue: [], crises: past ? past.crises || [] : [], filibuster: o.prev ? o.prev.filibuster : true, reconYear: 0, vacancy: o.prev ? o.prev.vacancy : null, event: null, report: [], seen: keep ? keep.seen : [], trend: [51], scores: [],
      // Trouble does not wait for a new president: laws that will go wrong, and crises that are not over.
      later: keep ? keep.later || [] : past ? (past.later || []).map(x => ({ id: x.id, at: Math.max(2, x.at - soon + 1), old: past.name })) : [], homeCrisis: past ? past.homeCrisis || null : null, hist: keep ? keep.hist || [] : [],
      groups: keep && keep.groups ? keep.groups : heir && heir.groups ? centered(mapGroups(g => usualGaps(o.party)[g.id] + (heir.groups[g.id] - usualGaps(o.party)[g.id]) * 0.5)) : usualGaps(o.party), groupWhy: keep && keep.groupWhy ? keep.groupWhy : {}
    };
    const p = s.pres; if (!keep && wasPresident(s, o.name)) p.final = true;
    if (o.mine) { // the people who got you here want to know what comes next
      if (keep) { const v = s.general && s.general.vp, same = !v || !keep.vp || v.name === keep.vp; p.closest = keep.closest; if (same) { p.vp = keep.vp; p.vpRep = keep.vpRep; p.vpJob = keep.vpJob; } }
      ensureVP(s);
      const t = team(s), m = t && t.people.manager; p.chief = keep && keep.chief ? { ...keep.chief } : null; p.needChief = true; p.manager = m ? { name: m.name, type: m.type, mood: m.mood } : null;
    }
    if (heir) {
      p.heirOf = heir.name; p.approval = clamp(51 + (heir.approval - 47) * 0.2, 46, 56); if (o.tie) p.unity = clamp(p.unity + E.TIES[o.tie].unity, 20, 100);
      // Goals the last president already reached count for you too, though not as your own work.
      PG.ISSUES.forEach(i => { if (PG.BILLS.some(b => b.issue === i.id && b.side === p.stances[i.id] && onBooks(s, b.id))) p.kept[i.id] = 'inherited'; });
    }
    if (o.mine === false) s.spectator = true;
    log(s, `${o.name} was sworn in${o.term === 2 ? ' for a second term' : ''}.`);
    if (keep) secondTermExits(s); else s.capitol = null;
    note(s);
    startQuarter(s);
    if (o.mine && o.leaks) apply(s, { scandal: 8 * o.leaks });
    if (o.promises && o.promises.length) s.pres.promises = [...o.promises]; // settled while forming the cabinet
    front(s, 1, 'oath', keep ? 'Second term begins' : `${o.name.split(' ').slice(-1)} takes the oath`, `President ${o.name} ${keep ? 'returns to office' : 'takes office'} with ${E.unified(s) ? 'both chambers of Congress in friendly hands' : E.control(s, 'house') === o.party || E.control(s, 'senate') === o.party ? 'a divided Congress' : 'the other party running Congress'}.`);
  }
  /* ---------- the statute book ----------
     Laws outlive the president who signed them. s.book[id] = who signed it and when. A law can be proposed again once it
     is repealed, or after sixteen years, when it is due for renewal. */
  function shelve(s, p) { s.book = { ...(s.book || {}) }; p.passed.forEach(id => { s.book[id] = { by: p.name, party: p.party, y: p.startYear }; }); }
  const onBooks = (s, id) => !!(s.book && s.book[id]) && E.presYear(s) - s.book[id].y < 16;
  E.onBooks = onBooks;
  // A president of the other party goes after what came before. Only laws the two parties disagree on are at risk.
  function tryRepeal(s) {
    const p = s.pres; if (p.mine || E.quarter(s) !== 2) return;
    const l = Object.keys(s.book || {}).filter(id => { const b = PG.BILLS.find(x => x.id === id); return b && b.party === other(p.party) && s.book[id].party === b.party && onBooks(s, id); });
    if (!l.length || rand(s) > (E.unified(s) ? 0.55 : 0.1)) return;
    const id = pick(s, l), was = s.book[id]; s.book = { ...s.book }; delete s.book[id]; s.undone = [...(s.undone || []), { id, of: was.by, by: p.name, y: E.presYear(s) }];
    report(s, `${E.lawName(id)} repealed`, `Congress and President ${p.name} undid a law signed by ${was.by}.`, false); front(s, 6, 'law', `Congress repeals ${E.lawName(id)}`, `The law was signed by ${was.by}. President ${p.name} had promised to undo it.`);
  }
  /* ---------- chief of staff ----------
     Your campaign manager can have the job, or someone who knows Washington. A happy manager starts with more goodwill. */
  E.chiefChoices = s => {
    const p = s.pres, m = p.manager, l = [], nm = i => { const h = hash(`${s.gid}${p.name}${p.startYear}${p.chiefN || 0}chief`) + i * 5; return `${PG.STAFF_FIRST[h % PG.STAFF_FIRST.length]} ${PG.STAFF_LAST[h % PG.STAFF_LAST.length]}`; };
    if (p.chief && p.needChief) l.push({ ...PG.CHIEFS[p.chief.type], ...p.chief, id: 'keep', start: {}, title: 'Your chief of staff now' });
    if (m && !(p.chief && p.chief.name === m.name)) { const x = PG.CHIEFS[m.type], bonus = m.mood >= 75 ? 3 : m.mood < SULK ? -4 : 0; l.push({ ...x, id: 'manager', type: m.type, name: m.name, title: `Your campaign manager, ${E.moodWord(m.mood).toLowerCase()}`, start: { capital: Math.max(0, x.start.capital + bonus) } }); }
    ['insider', 'enforcer', 'mayor'].forEach((type, i) => { if (!(p.chief && p.chief.type === type)) l.push({ ...PG.CHIEFS[type], id: type, type, name: nm(i) }); });
    return l;
  };
  E.CHIEF_SWAP = 8;
  E.openChief = s => { if (s.pres.capital < E.CHIEF_SWAP) return `Needs ${E.CHIEF_SWAP} political capital.`; s.pres.swapChief = true; return null; };
  E.closeChief = s => { s.pres.swapChief = false; };
  E.pickChief = (s, id) => {
    const p = s.pres, x = E.chiefChoices(s).find(c => c.id === id), first = !!p.needChief; if (!x) return 'No such person.';
    if (!first) { if (p.capital < E.CHIEF_SWAP) return `Needs ${E.CHIEF_SWAP} political capital.`; p.capital -= E.CHIEF_SWAP; }
    p.needChief = false; p.swapChief = false; p.chiefN = (p.chiefN || 0) + 1; if (id === 'keep') return null;
    const was = p.chief; p.chief = { type: x.type, name: x.name }; apply(s, first ? x.start : {}); log(s, `${x.name} became chief of staff.`);
    if (first && p.manager && id !== 'manager' && !(was && was.name === p.manager.name)) { const u = PG.CHIEFS[p.manager.type].passed; apply(s, { unity: u }); report(s, `${p.manager.name} was passed over`, `Your campaign manager had hoped to be chief of staff.${u < -2 ? ' Their friends in the party are making calls.' : ' They wished you well.'}`, false); }
    if (id === 'manager') p.manager = null; return null;
  };
  const runChief = s => { const c = s.pres.chief; if (c) apply(s, PG.CHIEFS[c.type].fx); };
  /* ---------- the vice president ----------
     Give them a job and it helps a little every quarter. Now and then they do very well or very badly, and that follows them:
     p.vpRep (0-100) decides how much they help in the midterms and how strong they are as your successor. */
  function ensureVP(s) {
    const p = s.pres; if (!p.mine || (p.vp && p.vpRep !== undefined)) return; const g = s.general, v = !p.vp && g && g.me && g.me.name === p.name ? g.vp : null;
    if (!p.vp) p.vp = v && !wasPresident(s, v.name) && (personOf(s, v.name) || rival(p.party, v.name)) ? v.name : newcomer(s, p.party, { title: 'Vice President' }).name; p.vpRep = 50;
  }
  E.vicePresident = s => { const p = s.pres; if (!p.mine || !p.vp || p.vpRep === undefined) return null; const x = personOf(s, p.vp) || {}; return { name: p.vp, home: x.home, background: x.background || 'senator', rep: p.vpRep, job: p.vpJob || null }; };
  E.vpFits = (s, id) => { const v = E.vicePresident(s); return !!v && PG.VP_JOBS[id].fit.includes(v.background); };
  E.vpOdds = (s, id) => (E.vpFits(s, id) ? { good: 0.28, flop: 0.07 } : { good: 0.17, flop: 0.14 });
  E.VP_SWAP = 4;
  E.giveJob = (s, id) => {
    const p = s.pres, v = E.vicePresident(s); if (!v || !PG.VP_JOBS[id]) return 'No such job.'; if (p.vpJob === id) return 'They already do this.';
    if (p.vpJob) { if (p.capital < E.VP_SWAP) return `Needs ${E.VP_SWAP} political capital.`; p.capital -= E.VP_SWAP; }
    p.vpJob = id; log(s, `Vice President ${v.name}: ${PG.VP_JOBS[id].name}.`); return null;
  };
  function runVP(s) {
    const p = s.pres, v = E.vicePresident(s); if (!v) return; const was = p.vpRep;
    if (!v.job) { p.vpRep = clamp(p.vpRep - 1.5, 0, 100); return; }
    const j = PG.VP_JOBS[v.job], o = E.vpOdds(s, v.job), r = rand(s); apply(s, j.fx);
    if (r < o.good) { p.vpRep += 8; apply(s, j.good); report(s, `A good quarter for ${v.name}`, j.win, true); } else if (r > 1 - o.flop) { p.vpRep -= 12; apply(s, j.flop); report(s, `${v.name} stumbles`, j.lose, false); }
    p.vpRep = clamp(p.vpRep, 0, 100); if (p.heirs) p.heirs = p.heirs.map(h => (h.name === v.name ? { ...h, lead: +(h.lead + (p.vpRep - was) * 0.05).toFixed(2) } : h));
  }
  // One point on the charts: the state of things as a quarter opens.
  // Older saves only kept approval, so their other charts begin later.
  E.history = s => { const p = s.pres; return p.hist || p.trend.map((a, i) => ({ y: p.startYear + Math.floor(i / 4), q: i % 4 + 1, a })); };
  function note(s) { const p = s.pres, e = p.econ, f = x => +x.toFixed(2); p.hist = [...(p.hist || E.history(s).slice(0, p.q - 1)), { y: E.presYear(s), q: E.quarter(s), a: f(p.approval), g: f(e.growth), i: f(e.infl), u: f(e.unemp), l: E.score(s) }]; }
  E.presYear = s => s.pres.startYear + Math.floor((s.pres.q - 1) / 4);
  E.quarter = s => ((s.pres.q - 1) % 4) + 1;
  E.chambers = list => list.map(c => (c === 'house' ? 'House' : 'Senate')).join(' and ');
  E.unified = s => E.control(s, 'house') === s.pres.party && E.control(s, 'senate') === s.pres.party;
  const signed = (v, d = 1) => (v > 0 ? '+' : '−') + Math.abs(+v.toFixed(d));
  const LABEL = { approval: 'approval', capital: 'capital', unity: 'party unity', standing: 'world standing', growth: 'growth', infl: 'inflation', unemp: 'unemployment', deficit: 'deficit', scandal: 'scandal', legacy: 'legacy' };
  E.fxText = fx => Object.entries(fx).filter(([, v]) => v).map(([k, v]) => `${LABEL[k]} ${signed(v, 2)}`).join(', ');

  function apply(s, fx) {
    const p = s.pres;
    for (const k in fx) { const v = fx[k]; if (k in p.econ) p.econ[k] += v; else p[k] += v; }
    p.approval = clamp(p.approval, 12, 80); p.capital = clamp(p.capital, 0, 100); p.unity = clamp(p.unity, 20, 100); p.standing = clamp(p.standing, 0, 100); p.scandal = clamp(p.scandal, 0, 100);
    p.econ.unemp = clamp(p.econ.unemp, 2.8, 12); p.econ.growth = clamp(p.econ.growth, -5, 6); p.econ.infl = clamp(p.econ.infl, 0, 10);
  }

  /* ---------- voter groups ----------
     p.groups holds each group's gap from national approval. Weighted by size, the gaps always average zero. */
  const mapGroups = f => Object.fromEntries(PG.GROUPS.map(g => [g.id, f(g)])), SIZE = PG.GROUPS.reduce((n, g) => n + g.size, 0);
  const centered = o => { const mid = PG.GROUPS.reduce((n, g) => n + (o[g.id] || 0) * g.size, 0) / SIZE; return mapGroups(g => (o[g.id] || 0) - mid); };
  const usualGaps = party => centered(mapGroups(g => g.gap * sgn(party)));
  const gaps = p => p.groups || usualGaps(p.party); // older saves start from the usual pattern
  const standingOf = at => (at >= PG.GROUP_LINE.happy ? 'happy' : at <= PG.GROUP_LINE.angry ? 'angry' : '');
  const groupAt = (p, id) => clamp(p.approval + gaps(p)[id], 3, 95);
  E.voters = s => {
    const p = s.pres, now = gaps(p), base = usualGaps(p.party), past = p.groupPast && p.groupPast[0];
    return PG.GROUPS.map(g => { const at = groupAt(p, g.id); return { ...g, at, change: past ? at - past[g.id] : 0, usual: clamp(p.approval + base[g.id], 3, 95), mood: now[g.id] - base[g.id], state: standingOf(at), why: (p.groupWhy || {})[g.id] || [] }; });
  };
  // How a decision moves each group, compared with the country. key is a law, an order, or a choice in a crisis.
  E.tilt = (key, k = 1) => { const x = PG.TILT[key]; return x ? centered(mapGroups(g => (x[g.id] || 0) * k)) : null; };
  // Only groups with a view of their own are named, not those that shift because others feel strongly.
  const cares = (key, k, x, id) => Math.abs(x[id]) >= 1.5 && (PG.TILT[key][id] || 0) * k * x[id] > 0;
  E.reaction = (key, k = 1) => {
    const x = E.tilt(key, k); if (!x) return null; const l = PG.GROUPS.map(g => [g, x[g.id]]).filter(v => cares(key, k, x, v[0].id)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    return { up: l.filter(v => v[1] > 0).map(v => v[0]), down: l.filter(v => v[1] < 0).map(v => v[0]) };
  };
  function moveGroups(p, x, why, noted) {
    const old = gaps(p); p.groups = centered(mapGroups(g => clamp(old[g.id] + x[g.id], -32, 32)));
    if (why) { const w = p.groupWhy || {}; p.groupWhy = mapGroups(g => (noted(g.id) ? [{ t: why, up: x[g.id] > 0 }, ...(w[g.id] || [])].slice(0, 3) : w[g.id] || [])); }
  }
  const sway = (s, key, why, k = 1) => { const x = E.tilt(key, k); if (x) moveGroups(s.pres, x, why, id => cares(key, k, x, id)); };
  const COMPROMISE = 0.6; // meeting in the middle excites and angers people less
  E.tiltScale = strategy => (strategy === 'compromise' ? COMPROMISE : 1);
  // Which entry in PG.TILT a choice in the current event uses.
  E.choiceKey = (s, i) => {
    const e = s.pres.event, ch = E.eventData(s).choices[i]; if (!ch) return null;
    if (e.kind === 'opp') return ch.override !== undefined ? [deskBill(s.pres).id, -0.5] : [ch.law, 1];
    return [e.kind === 'crisis' ? `${e.id}.${e.stage}.${i}` : `${e.id}.${i}`, 1];
  };
  // Feelings fade slowly, and the state of the country moves some groups more than others.
  function quarterForGroups(s) {
    const p = s.pres, e = p.econ, base = usualGaps(p.party), now = gaps(p), was = mapGroups(g => groupAt(p, g.id)), before = p.groupState || {};
    const prices = clamp(e.infl - 2.6, -1, 3), jobs = clamp(e.unemp - 4.5, -1, 3), boom = clamp(e.growth - 1.4, -2, 2.5), push = { s: -prices, r: -prices * 0.6, y: -jobs * 0.7, u: -jobs * 0.9, o: boom * 0.7, m: (p.standing - 50) * 0.02 };
    p.groupPast = [(p.groupPast || []).slice(-1)[0] || was, was];
    moveGroups(p, centered(mapGroups(g => (base[g.id] - now[g.id]) * 0.1 + (push[g.id] || 0))));
    p.groupState = mapGroups(g => {
      const st = standingOf(groupAt(p, g.id)), [text, fx] = st ? g[st === 'happy' ? 'good' : 'bad'] : [];
      if (fx) apply(s, fx);
      if (st && st !== (before[g.id] || '')) report(s, `${g.name} ${st === 'happy' ? 'are behind you' : 'have turned on you'}`, `${text} for as long as this lasts.`, st === 'happy');
      return st;
    });
  }
  const crossHelp = (s, id) => { const st = (s.pres.groupState || {})[id]; return st === 'happy' ? 0.015 : st === 'angry' ? -0.015 : 0; };
  // Points a state moves toward the president's party because of who lives there. Used when a president, or their party, faces the voters.
  E.groupPull = (s, c) => { const m = Object.fromEntries(E.voters(s).map(v => [v.id, v.mood])); return clamp(E.groupsIn(c).reduce((n, g) => n + m[g.id], 0) * 0.12, -3, 3); };
  E.groupsIn = c => PG.GROUPS.filter(g => g.states.split(' ').includes(c));
  E.meetGroup = (s, id) => {
    const g = PG.GROUPS.find(x => x.id === id); if (!g) return 'No such group.';
    if (E.left(s).act < 1) return 'You have used this quarter’s activity.';
    spend(s, 'act'); moveGroups(s.pres, centered({ [id]: 8 }), 'You came to listen', x => x === id); apply(s, { approval: 0.3 });
    report(s, `A week with ${g.name.toLowerCase()}`, 'You listened more than you talked, and they noticed.', true); return null;
  };

  // Yes-vote forecast for one chamber.
  function chamber(s, name, own, cross, need) {
    const p = s.pres, a = E.seats(s.congress, name, p.party), b = E.seats(s.congress, name, other(p.party));
    const mean = a * clamp(own, 0, 1) + b * clamp(cross, 0, 1), sd = name === 'house' ? 5 : 1.6;
    return { yes: Math.round(mean), mean, sd, need, chance: 1 - cdf((need - 0.5 - mean) / sd) };
  }
  // strategy: 'party' | 'compromise' | 'recon' (budget bills only, simple Senate majority, once a year)
  // A president can back the other party's bill: its authors vote for it and most of the president's party does not.
  const crossover = (s, x) => x.party === other(s.pres.party);
  E.forecast = (s, bill, strategy, lobby) => {
    const p = s.pres, bg = p.mine && s.me.background === 'senator' ? 0.01 : 0, flip = crossover(s, bill);
    let own = (flip ? bill.cross + 0.18 : bill.own) + (p.unity - 75) * 0.002 + bg, cross = (flip ? bill.own - 0.08 : bill.cross) + (p.approval - 48) * 0.004;
    if (strategy === 'compromise') { own += flip ? 0.13 : -0.05; cross += flip ? -0.05 : 0.13; }
    if (strategy === 'recon') { own += 0.03; if (!flip) cross = Math.min(cross, 0.02); }
    if (lobby) { own += 0.04; cross += 0.03; }
    const pull = c => leaderPull(s, c, own, strategy === 'recon' && !flip ? 0 : cross), pH = pull('house'), pS = pull('senate');
    if (!flip && strategy !== 'recon') { pH.cross += crossHelp(s, 'b'); pS.cross += crossHelp(s, 'r'); }
    const needS = strategy === 'recon' || bill.rule === 'majority' || !p.filibuster ? 50 : 60;
    const h = chamber(s, 'house', pH.own, Math.min(pH.cross, 0.95), 218), n = chamber(s, 'senate', pS.own, Math.min(pS.cross, 0.95), needS);
    // The majority party controls the floor: leaders bury bills their own members oppose.
    const blocked = ['house', 'senate'].filter(c => (E.control(s, c) === p.party ? own : cross) + (c === 'house' ? pH : pS).floor < 0.2);
    own = clamp(pS.own, 0, 1); cross = clamp(pS.cross, 0, 0.95); // the whip count works from the Senate's numbers
    return { own, cross, house: h, senate: n, blocked, chance: blocked.length ? 0 : h.chance * n.chance };
  };
  function floorVote(s, f) {
    const roll = c => clamp(Math.round(c.mean + normal(s, c.sd)), 0, c === f.house ? 435 : 100);
    const h = roll(f.house), n = roll(f.senate);
    return { h, n, needS: f.senate.need, ok: h >= 218 && n >= f.senate.need, tie: n === 50 && f.senate.need === 50 };
  }
  const voteText = v => (v.h < 218 ? `Failed in the House, ${v.h}–${435 - v.h}.` : `House ${v.h}–${435 - v.h}, Senate ${v.n}–${100 - v.n}` + (v.ok ? (v.tie ? ', with the vice president breaking the tie.' : '.') : `, short of the ${v.needS} needed.`));

  E.billCost = (s, bill, lobby) => rules(s).law[bill.party === 'B' ? 1 : 0] + (lobby ? 12 : 0);
  // The agenda: on the eight issues, only what matches your position. Elsewhere, your party's bills and bipartisan ones.
  // Second-term ideas wait for a second term. Laws and standing orders carry over, so they are never offered twice.
  const suits = (s, x) => ((x.term || 1) <= s.pres.term || !!s.pres.heirOf) && (x.issue ? E.stances(s)[x.issue] === x.side : x.party === s.pres.party || x.party === 'B');
  const onAgenda = (s, x) => suits(s, x) && !onBooks(s, x.id);
  // When a long game leaves little that is new, laws signed by earlier presidents come up for renewal, oldest first.
  const ENOUGH = 8;
  E.bills = s => {
    const p = s.pres, free = b => !p.passed.includes(b.id) && !(p.rival && p.rival.id === b.id), l = PG.BILLS.filter(b => onAgenda(s, b) && free(b)); if (l.length >= ENOUGH || !s.book) return l;
    const old = PG.BILLS.filter(b => suits(s, b) && onBooks(s, b.id) && free(b) && E.presYear(s) - s.book[b.id].y >= 4).sort((a, b) => s.book[a.id].y - s.book[b.id].y);
    return [...l, ...old.slice(0, ENOUGH - l.length)];
  };
  E.orders = s => PG.ORDERS.filter(o => onAgenda(s, o) && !s.pres.orders[o.id] && !((s.pres.blocked || {})[o.id] + 4 > clock(s)));
  const clock = s => (s.pres.term - 1) * 16 + s.pres.q; // quarters in office

  // Effects for this president. Backing the other party's idea angers your own side.
  // Renewing a law earns half the credit of passing it the first time.
  E.effects = (s, x) => { const fx = onBooks(s, x.id) && !s.pres.passed.includes(x.id) ? { ...x.fx, legacy: (x.fx.legacy || 0) / 2 } : x.fx; return crossover(s, x) ? { ...fx, unity: -Math.abs(fx.unity || 3) - 1 } : fx; };
  const report = (s, title, text, good) => { s.pres.report.unshift({ title, text, good }); log(s, `${title}: ${text}`); };

  /* Campaign promises. kept[issue] is 'law', 'order' or 'broken'. */
  function keepPromise(s, x, how) {
    const p = s.pres; p.kept = p.kept || {};
    if (!x.issue || E.stances(s)[x.issue] !== x.side || p.kept[x.issue] === 'law' || p.kept[x.issue] === how) return;
    if (p.kept[x.issue] !== 'broken') apply(s, how === 'law' ? { approval: 1, unity: 2, legacy: 2 } : { approval: 0.3 });
    p.kept[x.issue] = how;
  }
  function breakPromise(s, issue) {
    const p = s.pres; p.kept = p.kept || {};
    if (p.kept[issue] === 'broken') return;
    p.kept[issue] = 'broken'; apply(s, { approval: -2, unity: -4, legacy: -3 });
  }
  E.promises = s => { const v = Object.values(s.pres.kept || {}), n = k => v.filter(x => x === k).length; return { law: n('law'), order: n('order'), broken: n('broken'), inherited: n('inherited') }; };
  E.changeStance = (s, issue, side) => {
    const p = s.pres; p.kept = p.kept || {};
    if (p.kept[issue] === 'broken') return 'You have already gone back on this one.';
    if (p.capital < 10) return 'Needs 10 political capital.';
    p.capital -= 10; p.stances = { ...E.stances(s), [issue]: +side }; breakPromise(s, issue);
    const it = PG.ISSUES.find(i => i.id === issue);
    report(s, `New position on ${it.name.toLowerCase()}`, `You now say: ${it.positions[side].toLowerCase()}. Supporters called it a broken promise.`, false);
    return null;
  };

  // Shared checks for bringing a bill to the floor. Returns an error, or null once it is paid for.
  function floorBill(s, b, strategy, cost) {
    const p = s.pres;
    if (p.whip) return 'Finish the vote in the Senate first.';
    if (E.left(s).law < 1) return 'You have pushed two laws this quarter.';
    if (p.rival && p.rival.id === b.id) return 'This bill is already headed for a vote.';
    if (p.capital < cost) return `Needs ${cost} political capital.`;
    if (p.cooldown[b.id] > p.q) return 'Congress will not take this up again yet.';
    if (strategy === 'recon' && (!b.fiscal || p.reconYear === E.presYear(s))) return 'Reconciliation is not available for this bill.';
    return null;
  }
  // Laws can go wrong months later. A compromise is safer, and a law forced through on party lines is not.
  E.backfireRisk = (s, b, strategy) => clamp((b.party === 'B' ? 0.2 : 0.36) + (strategy === 'compromise' ? -0.13 : strategy === 'recon' ? 0.08 : 0), 0.05, 0.6) * rules(s).back;
  function payForBill(s, strategy, cost) { const p = s.pres; spend(s, 'law'); p.capital -= cost; if (strategy === 'recon') p.reconYear = E.presYear(s); }
  function settleBill(s, b, strategy, v) {
    const p = s.pres; if (v.h === null || v.h >= 218) { const gap = Math.abs(v.n - v.needS); if (!p.closest || gap < p.closest.gap) p.closest = { name: b.name, n: v.n, need: v.needS, ok: v.ok, gap }; }
    if (!v.ok) { triedPromise(s, b); p.cooldown[b.id] = p.q + 4; apply(s, { approval: -1.5, unity: -2 }); report(s, `${b.name} failed`, voteText(v), false); return; }
    const fx = { ...E.effects(s, b) };
    if (strategy === 'compromise') { for (const k in fx) fx[k] *= 0.7; fx.approval = (fx.approval || 0) + 0.8; fx.unity = (fx.unity || 0) - 2; }
    apply(s, fx); sway(s, b.id, b.name, E.tiltScale(strategy)); p.passed = [...p.passed, b.id]; keepPromise(s, b, 'law');
    report(s, `${b.name} signed into law`, voteText(v), true);
    if (rand(s) < E.backfireRisk(s, b, strategy)) p.later = [...(p.later || []), { id: b.id, at: clock(s) + 3 + Math.floor(rand(s) * 5) }];
    leadersOnLaw(s, b, strategy);
    if (p.passed.length === 1 || (b.fx.legacy || 0) >= 10) front(s, (b.fx.legacy || 0) >= 10 ? 3 : 2, 'law', `${b.name} becomes law`, `The House voted ${v.h}–${435 - v.h} and the Senate ${v.n}–${100 - v.n}${p.passed.length === 1 ? ', giving the president a first major win' : ''}.`);
  }

  /* ---------- the leaders of Congress ----------
     Each chamber's leader comes from the party that runs it. rel (0 to 100) is how they feel about you.
     It drifts back toward its starting point, but slowly, and log keeps what you did to each other. */
  const REST = { own: 60, opp: 35 };
  const sideOf = (s, L) => (L.party === s.pres.party ? 'own' : 'opp');
  function makeLeader(s, ch, party) {
    const list = PG.LEADERS[ch][party], i = hash([s.gid, ch, party, s.congress.number].join()) % list.length, st = PG.STYLES[list[i][2]];
    return { ch, party, i, rel: REST[party === s.pres.party ? 'own' : 'opp'] + st.start, owe: null, did: 0, favor: 0, log: [] };
  }
  const nowText = s => `Q${E.quarter(s)} ${E.presYear(s)}`;
  // Reading never changes the game, so older saves get the same leaders until they are stored below.
  const inOffice = (s, ch) => { const party = E.control(s, ch), kept = s.capitol && s.capitol[ch]; return kept && kept.party === party ? kept : makeLeader(s, ch, party); };
  E.leader = (s, ch) => {
    const L = inOffice(s, ch), party = L.party, [name, st, style] = PG.LEADERS[ch][party][L.i];
    return { ...L, name, st, style: PG.STYLES[style], styleId: style, title: PG.LEADER_TITLE[ch], side: sideOf(s, L), want: wantOf(s, ch, L) };
  };
  // The bill a leader would most like to see passed. Leaders of the other party want something both sides can support.
  function wantOf(s, ch, L) {
    if (L.owe && !s.pres.passed.includes(L.owe.id)) return L.owe.id;
    const all = PG.BILLS.filter(b => onAgenda(s, b) && !s.pres.passed.includes(b.id)), own = L.party === s.pres.party;
    const l = all.filter(b => (own ? b.party === L.party : b.party === 'B')), pool = l.length ? l : all.filter(b => b.party === 'B');
    return pool.length ? pool.map(b => [hash(ch + L.party + L.i + b.id), b.id]).sort((a, b) => a[0] - b[0])[0][1] : null;
  }
  function keepLeaders(s) { // store the leaders in office, and announce a change
    const c = s.capitol = { ...(s.capitol || {}) };
    ['house', 'senate'].forEach(ch => {
      const party = E.control(s, ch), old = c[ch]; if (old && old.party === party) return;
      c[ch] = makeLeader(s, ch, party); if (old) { const L = E.leader(s, ch); report(s, `New ${L.title.charAt(0).toLowerCase() + L.title.slice(1)}`, `${L.name} of ${PG.UNITS[L.st].name.replace(' (statewide)', '')} takes over from ${PG.LEADERS[ch][old.party][old.i][0]}.`, L.side === 'own'); }
    });
  }
  function feel(s, ch, d, why) {
    keepLeaders(s); const L = s.capitol[ch]; L.rel = clamp(L.rel + d, 0, 100);
    if (why) L.log = [{ t: nowText(s), why, d: Math.round(d) }, ...L.log].slice(0, 8);
  }
  const feelAll = (s, side, d, why) => ['house', 'senate'].forEach(ch => { if (E.leader(s, ch).side === side) feel(s, ch, d, why); });
  // Share of votes a leader adds or withholds. The other party's members only follow where a deal is thinkable.
  E.FAVOR = 0.05;
  function leaderPull(s, ch, own, cross) {
    const L = inOffice(s, ch), side = sideOf(s, L), d = clamp((L.rel - REST[side]) * 0.0014, -0.05, 0.05) + (L.favor === clock(s) ? E.FAVOR : 0);
    if (side === 'own') return { own: own + d, cross, floor: d };
    return { own, cross: cross + d * clamp(0.2 + cross * 2, 0, 1) * (cross > 0 ? 1 : 0), floor: d * 0.6 };
  }
  E.DEAL = { dinner: 5, favor: 15 };
  E.favorNeeds = L => (L.side === 'own' ? 55 : 45);
  E.threatChance = (s, L) => clamp(0.45 + (s.pres.approval - 45) * 0.015 + L.style.threat - (L.side === 'opp' ? 0.1 : 0), 0.08, 0.85);
  E.dealWith = (s, ch, how) => {
    keepLeaders(s); const p = s.pres, L = E.leader(s, ch), me = s.capitol[ch], first = L.name;
    if (L.did === clock(s)) return `You have already dealt with ${first} this quarter.`;
    if (how === 'dinner') {
      if (p.capital < E.DEAL.dinner) return `Needs ${E.DEAL.dinner} political capital.`;
      p.capital -= E.DEAL.dinner; feel(s, ch, (6 + rand(s) * 3) * L.style.dinner, 'You had them over for dinner.');
      report(s, `Dinner with ${first}`, 'You talked about everything except the thing you disagree on. It helped.', true);
    }
    if (how === 'promise') {
      if (!L.want) return 'There is nothing left to promise.';
      if (L.owe) return 'You already owe them a vote.';
      me.owe = { id: L.want, by: clock(s) + 4 }; feel(s, ch, 10 * L.style.promise, `You promised to pass the ${E.lawName(L.want)}.`);
      report(s, `A promise to ${first}`, `You have a year to pass the ${E.lawName(L.want)}. They will not forget it either way.`, true);
    }
    if (how === 'favor') {
      if (L.rel < E.favorNeeds(L)) return `${first} does not owe you anything.`;
      feel(s, ch, -E.DEAL.favor, 'You called in a favor.'); me.favor = clock(s);
      report(s, `${first} is on board`, `They will lean on their members for you in the ${E.chambers([ch])} until the quarter ends.`, true);
    }
    if (how === 'threat') {
      const ok = rand(s) < E.threatChance(s, L); feel(s, ch, ok ? -10 : -18, ok ? 'You forced their hand in public.' : 'You attacked them in public, and it backfired.');
      if (ok) me.favor = clock(s); else apply(s, { approval: -1.5, ...(L.side === 'own' ? { unity: -3 } : {}) });
      report(s, ok ? `${first} gives way` : `${first} hits back`, ok ? `Voters back home took your side. They will move votes in the ${E.chambers([ch])} until the quarter ends, and resent it.` : 'You went after them on television, and it made you look weak.', ok);
    }
    me.did = clock(s); return null;
  };
  function leadersOnLaw(s, b, strategy) {
    ['house', 'senate'].forEach(ch => {
      const L = E.leader(s, ch);
      if (L.owe && L.owe.id === b.id) { feel(s, ch, 14 * L.style.promise, `You kept your promise on the ${b.name}.`); s.capitol[ch].owe = null; apply(s, { capital: 5 }); }
      else if (L.want === b.id) feel(s, ch, 8, `You passed the ${b.name}, their top priority.`);
      if (L.styleId === 'keeper' && strategy === 'recon') feel(s, ch, -7, `You used reconciliation for the ${b.name}.`);
    });
    if (strategy === 'compromise') { feelAll(s, 'opp', 4, `You compromised on the ${b.name}.`); feelAll(s, 'own', -1); }
    if (strategy !== 'compromise' && b.party === s.pres.party) feelAll(s, 'opp', -4, `You forced through the ${b.name}.`);
  }
  // A failed vote still counts for something: you tried.
  function triedPromise(s, b) { ['house', 'senate'].forEach(ch => { const L = E.leader(s, ch); if (L.owe && L.owe.id === b.id) { feel(s, ch, -5, `The ${b.name} failed, but you tried.`); s.capitol[ch].owe = null; } }); }
  function runLeaders(s) {
    keepLeaders(s);
    ['house', 'senate'].forEach(ch => {
      const L = E.leader(s, ch), me = s.capitol[ch]; me.rel += (REST[L.side] + L.style.start - me.rel) * 0.05;
      if (L.owe && s.pres.passed.includes(L.owe.id)) me.owe = null;
      if (me.owe && clock(s) > me.owe.by) { const name = E.lawName(me.owe.id); me.owe = null; feel(s, ch, -24 * L.style.promise, `You never delivered the ${name}.`); report(s, `${L.name} feels betrayed`, `You promised a vote on the ${name} within a year, and it never came.`, false); }
    });
  }
  const visitor = s => { // a leader with something to say, or null
    const ch = pick(s, ['house', 'senate']), L = E.leader(s, ch), l = PG.LEADER_EVENTS.filter(e => (e.side === 'any' || e.side === L.side) && !(s.pres.seen || []).includes('L' + e.id));
    if (!l.length) return null;
    const e = pick(s, l); s.pres.seen = [...s.pres.seen, 'L' + e.id]; return { kind: 'leader', id: e.id, ch };
  };

  /* ---------- working the Senate ----------
     The whip count splits the chamber into firm votes and eight undecided senators.
     Each undecided senator has a chance of voting yes that you can move before the vote. */
  function hash(t) { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; }
  const roster = new WeakMap(); // the list only changes when an election replaces the Senate
  const listSenators = s => [1, 2, 3].flatMap(k => Object.entries(s.congress.senate[k]).map(([st, party]) => {
    const key = st + k + party, h = hash(key);
    return { key, st, party, name: PG.SENATOR_FIRST[h % 26] + ' ' + PG.SENATOR_LAST[(h >>> 8) % PG.SENATOR_LAST.length], want: PG.SENATOR_WANTS[(h >>> 16) % PG.SENATOR_WANTS.length] };
  }));
  E.senators = s => { const k = s.congress.senate; if (!roster.has(k)) roster.set(k, listSenators(s)); return roster.get(k); };
  function whipCount(s, own, cross, topic) {
    const p = s.pres, all = E.senators(s).map(x => ({ ...x, align: PG.UNITS[x.st].lean * sgn(p.party), jit: (hash(topic + x.key) % 100) / 100 }));
    // Your undecideds come from the other side's states, and theirs from yours.
    const mine = all.filter(x => x.party === p.party).sort((a, b) => a.align + a.jit * 14 - b.align - b.jit * 14);
    const theirs = all.filter(x => x.party !== p.party).sort((a, b) => b.align + b.jit * 14 - a.align - a.jit * 14);
    const nTheirs = Math.min(theirs.length, cross < 0.06 ? 2 : 4), fence = [...mine.slice(0, 8 - nTheirs), ...theirs.slice(0, nTheirs)];
    const list = fence.map(x => ({ key: x.key, st: x.st, party: x.party, name: x.name, want: x.want, align: x.align, used: [], note: '', p: clamp(0.33 + x.jit * 0.28 + ((p.mood || {})[x.key] || 0), 0.1, 0.8) }));
    const mean = E.seats(s.congress, 'senate', p.party) * own + E.seats(s.congress, 'senate', other(p.party)) * cross;
    return { list, firm: clamp(Math.round(mean - list.reduce((n, x) => n + x.p, 0)), 0, 100 - list.length) };
  }
  // Exact chance that firm votes plus the undecided senators reach the number needed.
  // For the other party's bill the count is of senators voting no with you, and either chamber can block it.
  E.whipChance = (s, w = s.pres.whip) => {
    let d = [1];
    w.list.forEach(x => { const n = Array(d.length + 1).fill(0); d.forEach((v, i) => { n[i] += v * (1 - x.p); n[i + 1] += v * x.p; }); d = n; });
    const senate = d.reduce((t, v, i) => t + (w.firm + i >= w.need ? v : 0), 0);
    const house = w.house ? 1 - cdf((217.5 - w.house.mean) / w.house.sd) : 1;
    return { senate, house, both: w.kind === 'rival' ? 1 - (1 - senate) * (1 - house) : senate * house };
  };
  // The most Senate votes a bill could get if every undecided senator came around.
  E.whipCeiling = (s, b, strategy) => { const f = E.forecast(s, b, strategy, false), c = whipCount(s, f.own, f.cross, b.id); return { most: c.firm + c.list.length, need: f.senate.need }; };
  E.startWhip = (s, id, strategy) => {
    const p = s.pres, b = PG.BILLS.find(x => x.id === id), cost = E.billCost(s, b, false), err = floorBill(s, b, strategy, cost);
    if (err) return err;
    const f = E.forecast(s, b, strategy, false);
    if (f.blocked.length) return `Leaders in the ${E.chambers(f.blocked)} will not allow a vote.`;
    const top = E.whipCeiling(s, b, strategy);
    if (top.most < top.need) return `You could reach ${top.most} senators at most, and need ${top.need}.`;
    payForBill(s, strategy, cost);
    p.whip = { kind: 'bill', id, strategy, title: b.name, need: f.senate.need, house: { mean: f.house.mean, sd: f.house.sd }, lobbied: false, done: null, ...whipCount(s, f.own, f.cross, id) };
    return null;
  };
  E.startConfirmation = (s, i) => {
    const p = s.pres, n = E.NOMINEES[i];
    if (p.whip) return 'Finish the vote in the Senate first.';
    if (p.capital < 8) return 'Needs 8 political capital.';
    if (p.nomTried === p.q) return 'The Senate will consider one nominee per quarter.';
    p.capital -= 8; p.nomTried = p.q;
    p.whip = { kind: 'court', id: i, title: 'Supreme Court nominee', need: 50, house: null, done: null, ...whipCount(s, clamp(n.own + (p.unity - 75) * 0.001, 0, 1), n.cross, 'court' + p.q) };
    return null;
  };
  E.SWAY = { call: { cost: 3, name: 'Call' }, deal: { cost: 7, name: 'Fund project' }, press: { cost: 0, name: 'Pressure' } };
  E.pressChance = (s, x) => clamp(0.35 + (s.pres.approval - 45) * 0.015 + x.align * 0.012, 0.1, 0.85);
  E.sway = (s, i, how) => {
    const p = s.pres, w = p.whip, x = w && !w.done && w.list[i], o = E.SWAY[how];
    if (!x || x.used.includes(how)) return 'You have already tried that.';
    if (p.capital < o.cost) return `Needs ${o.cost} political capital.`;
    p.capital -= o.cost; x.used.push(how); p.mood = p.mood || {};
    const mood = d => { p.mood[x.key] = clamp((p.mood[x.key] || 0) + d, -0.3, 0.2); };
    let d = 0;
    if (how === 'call') { d = 0.12 + rand(s) * 0.1; x.note = 'Took your call.'; }
    if (how === 'deal') { d = 0.38; apply(s, { deficit: 0.02 }); mood(0.05); x.note = `You promised ${x.want}.`; }
    if (how === 'press') {
      const ok = rand(s) < E.pressChance(s, x); d = ok ? 0.28 : -0.25; mood(-0.08);
      x.note = ok ? 'Felt the heat from voters back home.' : 'Resented the public pressure.';
      if (x.party === p.party) apply(s, { unity: -1 });
    }
    x.p = clamp(x.p + d, 0.03, 0.97);
    return null;
  };
  E.lobbyHouse = s => {
    const p = s.pres, w = p.whip;
    if (!w || !w.house || w.lobbied || w.done) return 'The House has been worked already.';
    if (p.capital < 8) return 'Needs 8 political capital.';
    p.capital -= 8; w.lobbied = true; w.house.mean += 8; return null;
  };
  E.pullBill = s => {
    const p = s.pres, w = p.whip; if (!w || w.done || w.kind !== 'bill') return 'Nothing to pull.';
    p.cooldown[w.id] = p.q + 2; p.whip = null; apply(s, { unity: -1 }); report(s, w.title, 'You pulled the bill before the vote.', false); return null;
  };
  E.holdVote = s => {
    const p = s.pres, w = p.whip; if (!w || w.done) return;
    const votes = w.list.map(x => rand(s) < x.p), n = w.firm + votes.filter(Boolean).length;
    const h = w.house ? clamp(Math.round(w.house.mean + normal(s, w.house.sd)), 0, 435) : null;
    if (w.kind === 'rival') { w.done = { votes, ok: h >= 218 || n >= w.need, n, h }; settleRival(s, w.done.ok, `House ${435 - h}–${h}, Senate ${100 - n}–${n}.`); return; }
    const v = { h, n, needS: w.need, ok: (h === null || h >= 218) && n >= w.need, tie: n === 50 && w.need === 50 };
    w.done = { votes, ok: v.ok, n, h };
    if (w.kind === 'bill') settleBill(s, PG.BILLS.find(b => b.id === w.id), w.strategy, v); else settleNominee(s, E.NOMINEES[w.id], n);
  };
  /* ---------- the other party's bills ----------
     They bring one to a vote twice a year, or every quarter while they control both chambers.
     You can win over senators against it, have your own leaders bury it, or let it come and use the veto. */
  const rivalBill = id => PG.BILLS.find(b => b.id === id) || [...PG.OPPOSITION_BILLS.D, ...PG.OPPOSITION_BILLS.R].find(b => b.id === id);
  E.lawName = id => rivalBill(id).name;
  // As a choice on your desk: effects, and the position it settles. Someone else's law does less for your legacy.
  const signing = (s, b) => ({ fx: { ...E.effects(s, b), legacy: (b.fx.legacy || 5) * 0.4 }, stance: b.issue ? [b.issue, b.side] : b.stance, binding: true });
  // How warm the other party's leaders are, compared with where they usually stand. A friendly one pushes less.
  const rivalMood = s => { const l = ['house', 'senate'].map(ch => E.leader(s, ch)).filter(L => L.side === 'opp'); return l.length ? l.reduce((n, L) => n + L.rel - REST.opp, 0) / l.length : 0; };
  function scheduleRival(s) {
    const p = s.pres, opp = other(p.party), runs = E.control(s, 'house') === opp && E.control(s, 'senate') === opp;
    p.rival = null;
    if (!runs && E.quarter(s) % 2) return;
    const pool = [...PG.BILLS.filter(b => b.party === opp), ...PG.OPPOSITION_BILLS[opp]].filter(b => !p.passed.includes(b.id) && !onBooks(s, b.id) && !(p.cooldown[b.id] > p.q) && (p.kept || {})[(b.stance || [b.issue])[0]] !== 'law');
    if (!pool.length) return;
    // They write it to be within reach, so it needs more of your party's votes when they hold fewer seats.
    // A popular president with a united party makes that harder.
    const of = (c, x) => E.seats(s.congress, c, x), need = Math.max((218 - of('house', opp) * 0.97) / of('house', p.party), ((p.filibuster ? 60 : 51) - of('senate', opp) * 0.97) / of('senate', p.party));
    p.rival = { id: pick(s, pool).id, cross: clamp(need + 0.006 + clamp((48 - p.approval) * 0.002 + (75 - p.unity) * 0.0007 - rivalMood(s) * 0.0007 + normal(s, 0.015), -0.03, 0.035), 0.04, 0.6) };
  }
  function rivalCount(s) {
    const p = s.pres, r = p.rival, no = 1 - r.cross, of = x => E.seats(s.congress, 'house', x);
    return r.session || { kind: 'rival', id: r.id, title: rivalBill(r.id).name, need: p.filibuster ? 41 : 50, house: { mean: of(p.party) * no + of(other(p.party)) * 0.03, sd: 5 }, lobbied: false, done: null, ...whipCount(s, no, 0.03, 'rival' + r.id + p.q) };
  }
  E.BURY = 20;
  E.rivalInfo = s => {
    const p = s.pres, r = p.rival; if (!r) return null;
    const b = rivalBill(r.id), w = rivalCount(s), c = E.whipChance(s, w), ch = signing(s, b);
    return { b, choice: ch, need: w.need, pass: 1 - c.both, chambers: ['house', 'senate'].filter(x => E.control(s, x) === p.party) };
  };
  E.startRival = s => { const p = s.pres; if (!p.rival) return 'No bill is up for a vote.'; if (p.whip) return 'Finish the vote in the Senate first.'; p.whip = rivalCount(s); return null; };
  E.pauseRival = s => { const p = s.pres; if (p.whip && p.whip.kind === 'rival' && !p.whip.done) { p.rival.session = p.whip; p.whip = null; } };
  E.buryRival = s => {
    const p = s.pres, i = E.rivalInfo(s);
    if (!i) return 'No bill is up for a vote.';
    if (!i.chambers.length) return 'Your party does not control either chamber.';
    if (p.capital < E.BURY) return `Needs ${E.BURY} political capital.`;
    p.capital -= E.BURY; p.cooldown[i.b.id] = p.q + 8; p.rival = null; p.whip = null; apply(s, { approval: -0.5, unity: 1 }); feelAll(s, 'opp', -7, `You had the ${i.b.name} buried.`);
    report(s, i.b.name, `Your leaders in the ${E.chambers(i.chambers.slice(0, 1))} buried it before a vote.`, true); return null;
  };
  function settleRival(s, blocked, text) {
    const p = s.pres, r = p.rival, b = rivalBill(r.id); p.rival = null; p.cooldown[b.id] = p.q + 8;
    if (blocked) { apply(s, { unity: 2 }); report(s, `${b.name} blocked`, text, true); return; }
    p.event = { kind: 'opp', id: b.id, cross: r.cross }; report(s, `${b.name} passed Congress`, text + ' It is on your desk.', false);
  }
  E.closeWhip = s => { if (s.pres.whip && s.pres.whip.done) s.pres.whip = null; };

  // One-step version: your team handles the vote. Also used by computer presidents.
  E.propose = (s, id, strategy, lobby) => {
    const p = s.pres, b = PG.BILLS.find(x => x.id === id), cost = E.billCost(s, b, lobby), err = floorBill(s, b, strategy, cost);
    if (err) return err;
    const f = E.forecast(s, b, strategy, lobby);
    payForBill(s, strategy, cost);
    if (f.blocked.length) {
      p.cooldown[id] = p.q + 4; apply(s, { approval: -0.5, unity: 1 });
      report(s, b.name, `Leaders in the ${E.chambers(f.blocked)} never brought it to a vote.`, false);
      return null;
    }
    settleBill(s, b, strategy, floorVote(s, f));
    return null;
  };
  /* The Supreme Court. What matters is how many more justices your side appointed than the other: a court that leans your
     way lets most orders stand, and one that leans against you blocks far more of them. 1 = an even court. */
  E.courtLean = s => { const mine = s.court[s.pres.party], theirs = s.court[other(s.pres.party)]; return { mine, theirs, lean: (mine - theirs) / Math.max(1, mine + theirs) }; };
  const courtTilt = s => clamp(1 - 1.05 * E.courtLean(s).lean, 0.1, 2.1);
  E.courtTilt = courtTilt;
  E.strikeRisk = (s, o) => clamp(o.risk * (1 - 1.5 * Math.max(0, skill(s, 'justice'))) * 0.85 * courtTilt(s), 0, 0.95);
  E.order = (s, id) => {
    const p = s.pres, o = PG.ORDERS.find(x => x.id === id);
    if (E.left(s).order < 1) return 'You have signed two orders this quarter.';
    if (p.capital < 6) return 'Needs 6 political capital.';
    spend(s, 'order'); p.capital -= 6;
    // A blocked order can be rewritten and tried again after a year.
    const blocked = rand(s) < E.strikeRisk(s, o); if (blocked) p.blocked = { ...p.blocked, [id]: clock(s) }; else p.orders[id] = p.q;
    if (blocked) { apply(s, { approval: -1.5, unity: 2 }); report(s, o.name, 'The courts blocked the order.', false); } else { apply(s, E.effects(s, o)); sway(s, o.id, o.name); keepPromise(s, o, 'order'); report(s, o.name, 'The order is in force.', true); }
    return null;
  };
  E.simple = (s, act) => {
    const p = s.pres;
    if (E.left(s).act < 1) return 'You have used this quarter’s activity.';
    if (act === 'filibuster') {
      if (!p.filibuster) return 'The filibuster is already gone.';
      if (E.control(s, 'senate') !== p.party) return 'Your party must control the Senate.';
      if (p.capital < 30) return 'Needs 30 political capital.';
      const c = chamber(s, 'senate', 0.88 + (p.unity - 75) * 0.003, 0, 50); spend(s, 'act'); p.capital -= 30;
      const n = Math.round(c.mean + normal(s, 1.6));
      if (n >= 50) { p.filibuster = false; apply(s, { approval: -2, unity: 5 }); feelAll(s, 'opp', -20, 'You abolished the filibuster.'); if (E.leader(s, 'senate').styleId === 'keeper') feel(s, 'senate', -12, 'You broke a rule they had defended for decades.'); report(s, 'Filibuster abolished', `${n} senators voted for the change. Bills now need a simple majority.`, true); } else { apply(s, { approval: -1, unity: -4 }); report(s, 'Filibuster survives', `Only ${n} senators backed the change.`, false); }
      return null;
    }
    spend(s, 'act');
    if (act === 'barnstorm') { const d = 0.8 + rand(s) * 1.6; apply(s, { approval: d }); report(s, 'Speaking tour', `Approval rose ${d.toFixed(1)} points.`, true); }
    if (act === 'court') { apply(s, { capital: 14, unity: 2 }); report(s, 'Meetings on Capitol Hill', 'You rebuilt political capital.', true); }
    if (act === 'trip') { const bad = rand(s) < 0.2; apply(s, bad ? { standing: -2, approval: -1 } : { standing: 5, approval: 0.5 }); report(s, 'Foreign trip', bad ? 'A gaffe dominated the coverage.' : 'Allies left reassured.', !bad); }
    return null;
  };
  E.NOMINEES = [
    { id: 'consensus', name: 'A consensus judge', own: 0.93, cross: 0.4, fx: { unity: -5, approval: 1, legacy: 4 } },
    { id: 'mainstream', name: 'A respected judge from your party’s mainstream', own: 0.98, cross: 0.08, fx: { unity: 3, legacy: 8 } },
    { id: 'firebrand', name: 'A favorite of your party’s activists', own: 0.92, cross: 0.0, fx: { unity: 9, approval: -1.5, legacy: 10 } }
  ];
  // Supreme Court confirmations need a simple majority.
  E.confirmChance = (s, n) => chamber(s, 'senate', n.own + (s.pres.unity - 75) * 0.001, n.cross, 50).chance;
  function settleNominee(s, n, y) {
    const p = s.pres;
    if (y >= 50) { s.court[p.party]++; p.vacancy = null; apply(s, n.fx); report(s, 'Supreme Court nominee confirmed', `The Senate voted ${y}–${100 - y}.`, true); front(s, 2, 'court', 'New justice joins Supreme Court', `The Senate confirmed the president’s nominee ${y}–${100 - y}. Republican presidents have now appointed ${s.court.R} justices and Democrats ${s.court.D}.`); } else { apply(s, { approval: -1, unity: -1 }); report(s, 'Supreme Court nominee rejected', `Only ${y} senators voted yes. The seat stays open.`, false); }
  }
  E.nominate = (s, i) => {
    const p = s.pres, n = E.NOMINEES[i];
    if (p.capital < 8) return 'Needs 8 political capital.';
    if (p.nomTried === p.q) return 'The Senate will consider one nominee per quarter.';
    p.capital -= 8; p.nomTried = p.q;
    const c = chamber(s, 'senate', n.own + (p.unity - 75) * 0.001, n.cross, 50), y = clamp(Math.round(c.mean + normal(s, 1.6)), 0, 100);
    settleNominee(s, n, y);
    return null;
  };

  /* events */
  E.eventData = s => {
    const p = s.pres, e = p.event;
    if (!e) return null;
    if (e.kind === 'outcome') return { title: e.title, text: e.text, choices: [{ label: 'Continue' }] };
    if (e.kind === 'crisis') { const c = crisisOf(e.id), st = c.stages[e.stage]; return { title: c.title, text: st.text, lead: e.lead, step: e.step, major: !!c.major, home: !!c.home, choices: st.choices }; }
    if (e.kind === 'leader') { const x = PG.LEADER_EVENTS.find(v => v.id === e.id), L = E.leader(s, e.ch), f = v => v.replaceAll('{L}', L.name); return { title: f(x.title), text: f(x.text), from: `${L.name}, ${L.title}. ${L.style.name}.`, choices: x.choices.map(c => ({ ...c, label: f(c.label) })) }; }
    if (e.kind === 'backfire') {
      const b = rivalBill(e.id), [t, text] = PG.BACKFIRE[b.issue] || PG.BACKFIRE.any;
      return { title: `The ${b.name} ${t}`, text: `${text} ${e.old && e.old !== p.name ? `${e.old} signed this law, but it is your problem now.` : 'You signed this law, and people are looking to you.'}`, choices: [
        { label: 'Ask Congress for a repair bill', fx: { capital: -8 }, vote: { own: 0.92, cross: 0.4, rule: 'majority' }, pass: { approval: 2, unity: -1 }, fail: { approval: -3, legacy: -3 } },
        { label: 'Defend it and wait for it to settle', fx: { unity: 2 }, risk: { p: 0.55, fx: { approval: -4, legacy: -4 }, text: 'It got worse before it got better.' } },
        { label: 'Suspend the worst parts', fx: { approval: 1, unity: -5, legacy: -6 } }] };
    }
    if (e.kind === 'promise') {
      const n = p.promises[0], hostile = E.control(s, 'senate') !== p.party;
      return { title: `${n} expects a cabinet post`, text: `You hinted at a job when ${n} left the primary. ${hostile ? 'The opposition runs the Senate, so confirmation will be a fight.' : 'Your party runs the Senate, so confirmation should be simple.'}`, choices: [
        { label: 'Keep your word', fx: { unity: 4, capital: hostile ? -12 : -5 } }, { label: 'Give the job to someone else', fx: { unity: -9, approval: -1 } }] };
    }
    if (e.kind === 'opp') {
      const b = deskBill(p), who = PG.PARTY[other(p.party)].noun;
      return { title: `Congress sends you the ${b.name}`, text: `${who} wrote it, and it has passed both chambers. It becomes law if you sign it.`, choices: [
        { label: 'Sign it', ...signing(s, b), law: b.id }, { label: 'Veto it', fx: { unity: 4, approval: -1, capital: -3 }, override: overrideChance(s) }] };
    }
    return e.id === 'budget' ? PG.SHUTDOWN : PG.EVENTS.find(x => x.id === e.id);
  };
  // e.i is how saves from before the quarterly limits recorded it.
  const deskBill = p => (p.event.id ? rivalBill(p.event.id) : PG.OPPOSITION_BILLS[other(p.party)][p.event.i]);
  function overrideChance(s) {
    const cross = 0.03 + (s.pres.event.cross || 0) * 0.35 + Math.max(0, 45 - s.pres.approval) * 0.008 + Math.max(0, 70 - s.pres.unity) * 0.004;
    const h = chamber(s, 'house', cross, 0.98, 290), n = chamber(s, 'senate', cross, 0.98, 67);
    return h.chance * n.chance;
  }
  E.choiceForecast = (s, ch) => (ch.vote ? E.forecast(s, ch.vote, 'party', false) : null);
  // How a choice sits with your platform: extra effects and a line of text, or null.
  E.stanceFit = (s, ch) => {
    if (!ch.stance) return null;
    const mine = E.stances(s)[ch.stance[0]], name = PG.ISSUES.find(x => x.id === ch.stance[0]).name.toLowerCase();
    if (mine === ch.stance[1]) return { ok: true, fx: ch.binding ? { approval: 1, unity: 5 } : { approval: 1 }, text: `Fits your position on ${name}` };
    if (mine === -ch.stance[1]) return { ok: false, fx: ch.binding ? {} : { approval: -1, unity: -3 }, text: ch.binding ? `Breaks your promise on ${name}` : `Goes against your position on ${name}` };
    return null;
  };
  E.choose = (s, i) => {
    if (s.pres.event.kind === 'crisis') return crisisChoice(s, i);
    if (s.pres.event.kind === 'outcome') { s.pres.event = nextEvent(s.pres); return; }
    const p = s.pres, ev = E.eventData(s), ch = ev.choices[i], key = E.choiceKey(s, i); let text = ch.label + '.', good = true;
    sway(s, key[0], p.event.kind === 'opp' ? `${ch.law ? 'Signed' : 'Vetoed'}: ${deskBill(p).name}` : ch.label, key[1]);
    if (ch.fx) apply(s, ch.fx);
    if (ch.rel) feel(s, p.event.ch, ch.rel, `${ev.title}: ${ch.label.charAt(0).toLowerCase() + ch.label.slice(1)}.`);
    if (ch.law) { p.passed = [...p.passed, ch.law]; feelAll(s, 'opp', 12, `You signed their ${E.lawName(ch.law)}.`); feelAll(s, 'own', -5, `You signed the other side’s ${E.lawName(ch.law)}.`); }
    if (ch.override !== undefined) feelAll(s, 'opp', -8, `You vetoed the ${deskBill(p).name}.`);
    const fit = E.stanceFit(s, ch);
    if (fit) {
      apply(s, fit.fx); text += ` ${fit.text}.`;
      if (ch.binding && fit.ok) keepPromise(s, { issue: ch.stance[0], side: ch.stance[1] }, 'law');
      if (ch.binding && !fit.ok) breakPromise(s, ch.stance[0]);
    }
    if (ch.vote) {
      const f = E.forecast(s, ch.vote, 'party', false), v = f.blocked.length ? { ok: false } : floorVote(s, f);
      text += ' ' + (f.blocked.length ? `Leaders in the ${E.chambers(f.blocked)} refused to hold a vote.` : voteText(v)); good = v.ok;
      apply(s, v.ok ? ch.pass : ch.fail);
    }
    if (ch.risk && rand(s) < ch.risk.p) { apply(s, ch.risk.fx); text += ' ' + ch.risk.text; good = false; }
    if (ch.override !== undefined && rand(s) < ch.override) {
      const b = deskBill(p), fx = { ...b.fx, legacy: 0, unity: -3, capital: -10, approval: -2 };
      apply(s, fx); sway(s, b.id, b.name, 0.5); p.passed = [...p.passed, b.id]; text += ' Two-thirds of both chambers overrode you.'; good = false; front(s, 3, 'law', 'Congress overrides the president', `Two-thirds of both chambers voted to make the ${b.name} law over a veto.`);
    }
    const more = p.event.kind === 'promise' && p.promises.length > 1;
    if (p.event.kind === 'promise') p.promises = p.promises.slice(1);
    p.event = more ? { kind: 'promise' } : nextEvent(p); report(s, ev.title, text, good);
  };

  /* ---------- foreign crises ---------- */
  const crisisOf = id => PG.CRISES.find(c => c.id === id);
  const nextEvent = p => { const q = p.queue || []; p.queue = q.slice(1); return q[0] || null; };
  function openCrisis(s, id, stage, step, lead) { apply(s, crisisOf(id).stages[stage].fx || {}); return { kind: 'crisis', id, stage, step, lead }; }
  // At home: about two a term, never two at once, and never the quarter a foreign crisis begins.
  function homeDue(s, busy) {
    const p = s.pres, seen = p.crises || [];
    if (p.homeCrisis) { const c = p.homeCrisis; p.homeCrisis = null; return [c.id, c.stage, c.step]; }
    if (busy || p.q < 2 || p.q > 13 || p.q < (p.homeQ || 0) || rand(s) > 0.75) return null;
    const all = PG.CRISES.filter(c => c.home), l = all.filter(c => !seen.includes(c.id)), slump = l.find(c => c.id === 'h-slump');
    const c = slump && p.econ.growth < 1 ? slump : pick(s, l.length ? l : all); p.crises = [...seen, c.id]; p.homeQ = p.q + 4;
    return [c.id, 'start', 1];
  }
  // What happens abroad this quarter: the next step of a running crisis, this term's major one, or a smaller one.
  function foreignDue(s) {
    const p = s.pres, seen = p.crises || [];
    if (p.crisis) { const c = p.crisis; p.crisis = null; return [c.id, c.stage, c.step]; }
    if (p.q < 2) return null;
    const fresh = major => { const all = PG.CRISES.filter(c => !c.home && !!c.major === major), l = all.filter(c => !seen.includes(c.id)); return pick(s, l.length ? l : all); };
    if (!p.majorQ) p.majorQ = Math.max(p.q, 4 + Math.floor(rand(s) * 5));
    const major = !p.majorDone && p.q >= p.majorQ && p.q <= 11;
    if (!major && (p.q > 13 || rand(s) > 0.5)) return null;
    const c = fresh(major); if (major) p.majorDone = true; p.crises = [...seen, c.id];
    return [c.id, 'start', 1];
  }
  E.crisisOdds = (s, ch, home = s.pres.event && s.pres.event.kind === 'crisis' && crisisOf(s.pres.event.id).home) => (ch.vote ? E.forecast(s, ch.vote, 'party', false).chance : clamp(ch.odds + (ch.skill ? skill(s, ch.skill) : 0) + (home ? (s.pres.approval - 46) * 0.003 : (s.pres.standing - 50) * 0.002), 0.08, 0.93));
  // The same words, told from outside the room.
  const asNews = t => t.replace(/\byourself\b/g, 'in person').replace(/\byour\b/g, 'the president’s').replace(/\bYour\b/g, 'The president’s').replace(/\byou were\b/g, 'the president was').replace(/\byou\b/g, 'the president').replace(/\bYou\b/g, 'The president');
  function crisisChoice(s, i) {
    const p = s.pres, e = p.event, c = crisisOf(e.id), ch = c.stages[e.stage].choices[i], fit = E.stanceFit(s, ch);
    const good = ch.then ? null : rand(s) < E.crisisOdds(s, ch), out = ch.then || (good ? ch.win : ch.lose), all = {};
    [ch.fx, out.fx, fit && fit.fx].forEach(f => Object.entries(f || {}).forEach(([k, v]) => { all[k] = (all[k] || 0) + v; }));
    sway(s, E.choiceKey(s, i)[0], ch.label);
    apply(s, all); report(s, c.title, `${ch.label}. ${out.text}`, good === null ? (all.legacy || 0) + (all.standing || 0) >= 0 : good);
    const step = (e.step || 1) + 1;
    if (out.next && out.now) { p.event = openCrisis(s, c.id, out.next, step, out.text); return; }
    if (out.next) p[c.home ? 'homeCrisis' : 'crisis'] = { id: c.id, stage: out.next, step };
    else if (c.major || c.home) front(s, c.major ? 5 : 4, c.home ? 'home' : 'world', (all.legacy || 0) >= 0 ? `${c.head[0]}` : `${c.head[1]}`, asNews(`You chose to ${ch.label.charAt(0).toLowerCase() + ch.label.slice(1)}. ${out.text}`));
    p.event = { kind: 'outcome', title: c.title, text: `${out.text}${E.fxText(all) ? ` Effects: ${E.fxText(all)}.` : ''}${out.next ? ' This is not over.' : ''}` };
  }

  /* ---------- cabinet ---------- */
  const seat = (s, post) => (s.pres.cabinet || {})[post] || null;
  // How much a secretary helps: an empty chair at State or Defense is a handicap.
  const skill = (s, post) => (seat(s, post) ? PG.PICKS[seat(s, post).kind].skill : post === 'justice' ? 0 : -0.06);
  E.NOMINATE = { normal: 3, push: 10 };
  const perkOf = (post, kind) => Object.fromEntries(Object.entries(PG.CABINET.find(c => c.id === post).perk).map(([k, v]) => [k, v * PG.PICKS[kind].perk]));
  E.cabinetSeat = (s, post) => { const c = seat(s, post); return c && { ...c, perk: perkOf(post, c.kind), risk: riskLeft(s, c.kind) }; };
  const riskLeft = (s, kind) => 1 - Math.pow(1 - PG.PICKS[kind].risk, 17 - s.pres.q);
  // The people you could name to a post, with the Senate odds for each. Confirmation needs 50 votes.
  E.cabinetPicks = (s, post) => {
    const p = s.pres, tries = (p.cabTries || {})[post] || 0;
    return ['pro', 'loyal', 'bold', ...((p.promises || []).length ? ['promised'] : [])].map(kind => {
      const k = PG.PICKS[kind], h = hash(p.name + p.startYear + post + kind + tries), jit = (h % 100) / 100 - 0.5;
      const vote = push => chamber(s, 'senate', k.own + (p.unity - 75) * 0.001 + (push ? 0.04 : 0), k.cross + jit * 0.06 + (p.approval - 48) * 0.002 + (push ? 0.1 : 0), 50);
      return { kind, name: kind === 'promised' ? p.promises[0] : PG.SENATOR_FIRST[h % 26] + ' ' + PG.SENATOR_LAST[(h >>> 9) % PG.SENATOR_LAST.length], type: k.name, desc: k.desc, fx: k.fx, perk: perkOf(post, kind), risk: riskLeft(s, kind), skill: k.skill, chance: vote(false).chance, pushed: vote(true).chance, vote };
    });
  };
  E.nominateCabinet = (s, post, kind, push) => {
    const p = s.pres, x = E.cabinetPicks(s, post).find(c => c.kind === kind), cost = push ? E.NOMINATE.push : E.NOMINATE.normal, title = PG.CABINET.find(c => c.id === post).name;
    if (!x) return 'That person is not available.';
    if (seat(s, post)) return 'That post is filled.';
    if ((p.cabTried || {})[post] === p.q) return 'The Senate will consider one nominee per post each quarter.';
    if (p.capital < cost) return `Needs ${cost} political capital.`;
    p.capital -= cost; p.cabTried = { ...p.cabTried, [post]: p.q };
    if (kind === 'promised') { p.promises = p.promises.slice(1); apply(s, { unity: 4 }); }
    const c = x.vote(push), n = clamp(Math.round(c.mean + normal(s, c.sd)), 0, 100), ok = n >= 50;
    if (ok) { p.cabinet = { ...p.cabinet, [post]: { kind, name: x.name } }; if (kind !== 'promised') apply(s, x.fx); } else { p.cabTries = { ...p.cabTries, [post]: ((p.cabTries || {})[post] || 0) + 1 }; apply(s, { approval: -1, capital: -2 }); }
    p.cabVote = { ...p.cabVote, [post]: { name: x.name, n, ok } };
    report(s, `${x.name} ${ok ? 'confirmed' : 'rejected'}`, `${title}. The Senate voted ${n}–${100 - n}.`, ok);
    return null;
  };
  E.cabinetOpen = s => PG.CABINET.filter(c => !seat(s, c.id));
  E.closeForming = s => { s.pres.forming = false; };
  function secondTermExits(s) { // some people always leave after four years
    const p = s.pres, held = PG.CABINET.filter(c => seat(s, c.id));
    for (let i = 0; i < 2 && held.length; i++) { const c = held.splice(Math.floor(rand(s) * held.length), 1)[0]; p.leaving.push(`${seat(s, c.id).name} (${c.name})`); delete p.cabinet[c.id]; }
  }
  // Each quarter: secretaries do their work, and now and then one blows up.
  function runCabinet(s) {
    const p = s.pres; p.forming = false;
    (p.promises || []).forEach(n => { apply(s, { unity: -9, approval: -1 }); report(s, `${n} was passed over`, 'You had hinted at a cabinet job. Word got around that you broke your promise.', false); }); p.promises = [];
    PG.CABINET.forEach(c => {
      const x = seat(s, c.id); if (!x) return;
      apply(s, perkOf(c.id, x.kind));
      if (rand(s) >= PG.PICKS[x.kind].risk) return;
      if (PG.PICKS[x.kind].quits) { // possibly a real person: they leave over policy, never over an invented scandal
        p.cabinet = { ...p.cabinet }; delete p.cabinet[c.id]; apply(s, { unity: -4, approval: -1 });
        report(s, `${x.name} left your cabinet`, `They resigned as ${c.name} over a policy disagreement. The post is open.`, false); return;
      }
      const bad = x.kind === 'pro' ? 0.6 : 1; p.cabinet = { ...p.cabinet }; delete p.cabinet[c.id];
      apply(s, { scandal: 12 * bad, approval: -2.5 * bad }); report(s, `${x.name} resigned`, `${pick(s, ['An ethics inquiry', 'A leaked recording', 'A spending scandal', 'A public feud with the White House'])} forced out your ${c.name}. The post is open.`, false);
    });
  }
  function autoCabinet(s) {
    if (E.vicePresident(s) && !s.pres.vpJob) E.giveJob(s, Object.keys(PG.VP_JOBS).find(j => E.vpFits(s, j)) || 'congress');
    if (s.pres.needChief) E.pickChief(s, E.chiefChoices(s)[0].id);
    const p = s.pres, value = { pro: 4, loyal: 3.5, bold: 5, promised: 14 };
    E.cabinetOpen(s).forEach(c => { if ((p.cabTried || {})[c.id] === p.q || p.capital < 3) return; const x = E.cabinetPicks(s, c.id).sort((a, b) => b.chance * value[b.kind] - a.chance * value[a.kind])[0]; if (x.chance > 0.3 || x.kind === 'promised') E.nominateCabinet(s, c.id, x.kind, false); });
  }

  function startQuarter(s) {
    const p = s.pres; p.left = { ...E.PER_QUARTER }; ensureVP(s); scheduleRival(s);
    if (p.vacancy === null && rand(s) < 0.05) {
      const from = rand(s) < s.court.R / 9 ? 'R' : 'D'; s.court[from]--; p.vacancy = from;
      report(s, 'Supreme Court vacancy', `A justice appointed by a ${PG.PARTY[from].name} president is leaving the Court.`, true);
    }
    runLeaders(s);
    const budget = E.quarter(s) === 4, foreign = foreignDue(s), home = homeDue(s, !!foreign), wait = [];
    if (budget) wait.push({ kind: 'std', id: 'budget' });
    [foreign, home].forEach(c => { if (c) wait.push(openCrisis(s, ...c)); });
    const bad = (p.later || []).find(x => x.at <= clock(s));
    if (bad) { p.later = p.later.filter(x => x !== bad); apply(s, { approval: -2.5 }); wait.push({ kind: 'backfire', id: bad.id, old: bad.old }); }
    p.event = wait[0] || null; p.queue = wait.slice(1);
    if (!wait.length && p.q > 1 && rand(s) < 0.4) p.event = visitor(s);
    if (!p.event && !foreign && !home && rand(s) < 0.75 && p.q > 1) {
      const live = PG.EVENTS.filter(x => !x.retired); if (live.every(x => p.seen.includes(x.id))) p.seen = p.seen.filter(x => x[0] === 'L');
      const e = pick(s, live.filter(x => !p.seen.includes(x.id))); p.seen = [...p.seen, e.id]; p.event = { kind: 'std', id: e.id };
      if (e.fx) apply(s, e.fx);
    }
  }
  E.approvalTarget = s => {
    const p = s.pres, e = p.econ;
    return rules(s).base + (e.growth - 2) * 2.2 - Math.max(0, e.infl - 2.5) * 2.2 - (e.unemp - 4.5) * 1.8 + (p.standing - 50) * 0.06 + (p.unity - 75) * 0.08 - p.scandal * 0.12 - Math.max(0, e.deficit - 7) * 0.6;
  };
  E.endQuarter = s => {
    const p = s.pres, e = p.econ;
    if (p.event) return 'Decide on the event first.';
    if (p.whip) { if (!p.whip.done) return 'Finish the vote in the Senate first.'; p.whip = null; }
    if (p.rival) { // the vote comes before the quarter closes, and a bill that passes needs an answer first
      p.whip = rivalCount(s); E.holdVote(s); p.whip = null;
      if (p.event) return null;
    }
    if (E.midtermDue(s)) { if (!p.mid) openMidterm(s); return null; }
    p.report = []; runCabinet(s); runChief(s); runVP(s); p.needChief = false; p.scores = [...(p.scores || []), E.score(s)];
    e.growth += (2 - e.growth) * 0.25 - Math.max(0, e.deficit - 8) * 0.03 + normal(s, 0.35);
    e.infl += (2.4 - e.infl) * 0.2 + Math.max(0, e.growth - 3) * 0.1 + normal(s, 0.18);
    e.unemp += (4.5 - e.unemp) * 0.12 - (e.growth - 2) * 0.12 + normal(s, 0.08);
    e.deficit += (6 - e.deficit) * 0.03 - (e.growth - 2) * 0.08;
    apply(s, { approval: (E.approvalTarget(s) - p.approval) * 0.3 + normal(s, 1.3), capital: rules(s).income + (p.approval - 42) * 0.3, unity: (75 - p.unity) * (p.unity > 75 ? 0.25 : 0.08), // goodwill fades faster than grudges
      scandal: -1.5 });
    quarterForGroups(s);
    p.trend = [...p.trend, +p.approval.toFixed(1)];
    if (checkImpeachment(s)) return null;
    if (E.quarter(s) === 4 && p.q === 8) midterm(s);
    if (p.q === 15 && !lastTerm(p)) { s.phase = 'reelect'; s.year = p.startYear + 3; if (!p.mine) settleRenomination(s); return null; }
    if (p.q >= 16) { finishTerm(s, 'Completed two terms'); return null; }
    p.q++; tryRepeal(s); heirRace(s); note(s); startQuarter(s);
    return null;
  };
  /* ---------- the midterm campaign ----------
     In the last weeks before the midterms you, your vice president and the party's money can go to the closest Senate races
     and to House districts in each region. A popular president helps wherever they go. An unpopular one can hurt.
     push is in points for your party in the Senate, and in seats for the House. */
  const midBase = s => { const p = s.pres; return sgn(p.party) * ((p.approval - 47) * 0.35 + rules(s).mid + E.midtermTurnout(s)); };
  E.midtermDue = s => { const p = s.pres; return s.phase === 'president' && p.mine && !s.spectator && p.q === 8 && !(p.mid && p.mid.done); };
  function openMidterm(s) {
    const p = s.pres, cls = s.congress.senate[senateClass(p.startYear + 1)], nat = midBase(s), P = sgn(p.party);
    const l = Object.entries(cls).map(([st, held]) => ({ st, held, lead: +(P * (0.7 * PG.UNITS[st].lean + nat + sgn(held) * 5)).toFixed(2) })).sort((a, b) => Math.abs(a.lead) - Math.abs(b.lead)).slice(0, 8);
    p.mid = { days: 5, vp: 3, money: Math.round(24 + p.unity * 0.12), races: l, push: {}, house: {}, n: {}, theirs: [...l].slice(0, 4).map(x => x.st), done: false };
  }
  E.midCost = where => (where in PG.REGIONS ? 8 : 6);
  // What one more visit or payment is worth there. who: 'you', 'vp' or 'money'.
  E.midWorth = (s, who, where) => {
    const p = s.pres, m = p.mid, house = where in PG.REGIONS, lean = house ? 0 : PG.UNITS[where].lean * sgn(p.party), n = m.n[where + (who === 'money' ? '$' : '')] || 0, rep = p.vpRep === undefined ? 50 : p.vpRep;
    const x = who === 'you' ? clamp(1.1 + (p.approval - 45) * 0.14 + lean * 0.03 + (house ? 0 : E.groupPull(s, where) * 0.4), -2, 3) : who === 'vp' ? clamp(0.9 + (rep - 50) * 0.025 + lean * 0.02, 0.2, 2.2) : 1.2;
    return +(x * (house ? 2.5 : 1) / (1 + n * 0.5)).toFixed(2);
  };
  E.midAct = (s, who, where) => {
    const m = s.pres.mid; if (!m || m.done) return 'There is no campaign now.'; if (!(where in PG.REGIONS) && !m.races.some(r => r.st === where)) return 'No such race.';
    if (who === 'you' && m.days < 1) return 'You have no days left.'; if (who === 'vp' && m.vp < 1) return 'Your vice president has no days left.'; if (who === 'money' && m.money < E.midCost(where)) return 'Not enough money.';
    const x = E.midWorth(s, who, where), to = where in PG.REGIONS ? 'house' : 'push', k = where + (who === 'money' ? '$' : '');
    if (who === 'you') m.days--; else if (who === 'vp') m.vp--; else m.money -= E.midCost(where);
    m[to] = { ...m[to], [where]: +((m[to][where] || 0) + x).toFixed(2) }; m.n = { ...m.n, [k]: (m.n[k] || 0) + 1 }; return null;
  };
  E.midLead = (s, r) => r.lead + (s.pres.mid.push[r.st] || 0) - (s.pres.mid.theirs.includes(r.st) ? 1 : 0);
  // Staff fill what is left, sending each person where they do the most good in a race that can still go either way.
  E.midAuto = s => {
    const m = s.pres.mid, spots = () => [...m.races.map(r => [r.st, Math.max(0, 1 - Math.abs(E.midLead(s, r)) / 9)]), ...Object.keys(PG.REGIONS).map(r => [r, 0.3])];
    ['you', 'vp', 'money'].forEach(who => { for (let g = 0; g < 12; g++) { const b = spots().map(([w, k]) => [w, k * E.midWorth(s, who, w)]).sort((a, c) => c[1] - a[1])[0]; if (b[1] <= 0 || E.midAct(s, who, b[0])) break; } });
  };
  E.holdMidterm = s => { if (!s.pres.mid || s.pres.mid.done) return null; s.pres.mid.done = true; return E.endQuarter(s); };
  // Midterm voters are older, more suburban and more likely to own a business than the country.
  E.midtermTurnout = s => { const m = Object.fromEntries(E.voters(s).map(v => [v.id, v.mood])); return clamp((m.s * 0.5 + m.b * 0.3 + m.o * 0.2) * 0.18, -1.5, 1.5); };
  function midterm(s) {
    const p = s.pres, before = [s.congress.houseD, E.senateD(s.congress)];
    const nat = midBase(s) + normal(s, 1.5);
    const m = p.mid && p.mid.done ? p.mid : null, P = sgn(p.party);
    const push = m ? { senate: Object.fromEntries(m.races.map(r => [r.st, P * (E.midLead(s, r) - r.lead)])), house: P * (Object.values(m.house).reduce((a, b) => a + b, 0) - 6) } : null;
    s.congress = congressElection(s, nat, p.startYear + 1, push);
    const me = p.party, h0 = me === 'D' ? before[0] : 435 - before[0], n0 = me === 'D' ? before[1] : 100 - before[1];
    const dh = E.seats(s.congress, 'house', me) - h0, dn = E.seats(s.congress, 'senate', me) - n0;
    const ch = (x) => (x > 0 ? 'gained ' + x : x < 0 ? 'lost ' + -x : 'broke even');
    report(s, 'Midterm elections', `Your party ${ch(dh)} in the House and ${ch(dn)} in the Senate.`, dh >= 0); keepLeaders(s);
    if (m) {
      const cls = s.congress.senate[senateClass(p.startYear + 1)], went = m.races.filter(r => m.n[r.st] || m.n[r.st + '$']), won = went.filter(r => cls[r.st] === me);
      if (went.length) report(s, 'Where you campaigned', `Your side won ${won.length} of the ${went.length} Senate race${went.length > 1 ? 's' : ''} you worked on${won.length ? `: ${names(won.map(r => r.st))}` : ''}.`, won.length * 2 >= went.length);
    }
    p.mid = null; p.midResult = { house: dh, senate: dn };
    const lost = ['house', 'senate'].filter(c => E.control(s, c) !== me && (c === 'house' ? h0 >= 218 : n0 >= 50)), won = ['house', 'senate'].filter(c => E.control(s, c) === me && !(c === 'house' ? h0 >= 218 : n0 >= 50)), them = PG.PARTY[other(me)].noun;
    front(s, 6, 'midterm', won.length ? `${PG.PARTY[me].noun} take the ${E.chambers(won)}` : lost.length ? `${them} take the ${E.chambers(lost)}` : dh < -25 ? 'Voters punish president’s party' : dh >= 0 ? 'President’s party defies history' : 'Voters clip president’s wings', `The president’s party ${ch(dh)}${dh ? ` seat${Math.abs(dh) > 1 ? 's' : ''}` : ''} in the House and ${ch(dn)} in the Senate.`);
  }
  function checkImpeachment(s) {
    const p = s.pres, opp = other(p.party);
    if (p.scandal < 55 || E.control(s, 'house') !== opp || p.impeached === p.term || rand(s) > 0.5) return false;
    p.impeached = p.term;
    const own = clamp((p.scandal - 60) / 60 + (45 - p.approval) / 60, 0, 0.8), y = clamp(Math.round(chamber(s, 'senate', own, 0.98, 67).mean + normal(s, 1.6)), 0, 100);
    if (y >= 67) { report(s, 'Impeached and convicted', `The Senate voted ${y}–${100 - y} to remove the president.`, false); finishTerm(s, 'Removed from office'); return true; }
    apply(s, { approval: -3, capital: -20, unity: 4, legacy: -10 });
    report(s, 'Impeached by the House', `The Senate acquitted, with ${y} of the 67 votes needed to convict.`, false); front(s, 7, 'impeach', 'Impeached, but not removed', `The House impeached President ${p.name}. In the Senate, ${y} voted to convict, short of the 67 needed.`);
    return false;
  }
  /* ---------- renomination ---------- */
  // Judged on the whole numbers shown on screen. The party must be behind you, and an unpopular president draws challengers.
  E.RENOM = { unity: 50, approval: 35, two: 30 };
  E.renomination = s => {
    const u = Math.round(s.pres.unity), a = Math.round(s.pres.approval), R = E.RENOM;
    return { allowed: u > R.unity, challengers: u > R.unity && a < R.approval ? (a < R.two ? 2 : 1) : 0 };
  };
  // Presidents the player does not control: the same rules, with the primary settled by one roll.
  function settleRenomination(s) {
    const p = s.pres, r = E.renomination(s);
    p.renom = !r.allowed ? 'barred' : r.challengers && rand(s) > clamp(0.6 + (p.approval - 30) * 0.04, 0.1, 0.9) ? 'beaten' : 'yes';
    if (p.renom !== 'yes') log(s, `${PG.PARTY[p.party].noun} ${p.renom === 'barred' ? 'refused to renominate' : 'chose a challenger over'} ${p.name}.`);
  }
  const stands = inc => inc.mine || !inc.renom || inc.renom === 'yes';
  // final: they already served a term before losing the office and winning it back.
  const lastTerm = p => p.term === 2 || !!p.final, canRun = p => !lastTerm(p) && !p.gone && stands(p);
  E.lastTerm = s => lastTerm(s.pres);
  E.runAgain = s => {
    const p = s.pres, r = E.renomination(s);
    if (p.mine && !r.allowed) return 'Your party will not renominate you.';
    if (p.mine && r.challengers) return startPrimary(s, true);
    if (p.party === s.me.party && !stands(p)) { const n = pick(s, field(s, p.party, p.name, s.me.name)); startGeneral(s, { name: n[0], lane: n[4], home: n[2], stances: E.rivalStances(n[0], s) }); }
    else if (p.party === s.me.party) startGeneral(s, { name: p.name, lane: p.lane, home: p.mine ? s.me.home : null, homeBonus: 4, stances: E.stances(s) });
    else { const r = pick(s, field(s, s.me.party, s.me.name, p.name)); startGeneral(s, { name: r[0], lane: r[4], home: r[2], stances: E.rivalStances(r[0], s) }); }
  };
  E.challenge = s => startPrimary(s);  // lost last time: run again against the incumbent
  E.retire = s => finishTerm(s, E.renomination(s).allowed ? 'Declined to seek a second term' : 'Denied renomination by their own party');

  /* ---------- the next president ----------
     In a president's last two years the people who want the job line up in p.heirs. lead is how each one is doing.
     Backing someone lifts them, or weighs them down if you are unpopular. Afterwards you can play as any of them. */
  const HEIR_YEAR = 9;
  const surname = n => n.split(' ').pop();
  // Fill l up to four people, chosen at random from the party, no two with the same surname.
  function fill(s, l, rest, add) {
    while (l.length < 4) { const r = rest.length ? rest.splice(Math.floor(rand(s) * rest.length), 1)[0] : row(newcomer(s, s.me.party)); if (!l.some(h => surname(h.name) === surname(r[0]))) add(r); }
  }
  function makeHeirs(s) {
    const p = s.pres, party = p.party, l = [], add = (x, title, extra) => { if (x && x.name !== p.name && !l.some(h => surname(h.name) === surname(x.name))) l.push({ name: x.name, title: title || x.title, home: x.home, lane: x.lane, strength: x.strength, lead: +((x.strength - 10) * 0.8 + extra + normal(s, 0.8)).toFixed(2) }); };
    const g = s.general, vp = g && g.me && (g.me.name === p.name ? g.vp : null), known = vp && (personOf(s, vp.name) || (r => r && { name: r[0], title: r[1], home: r[2], lane: r[4], strength: r[5] })(rival(party, vp.name)));
    p.vp = p.vp || (known && !wasPresident(s, known.name) ? known.name : newcomer(s, party, { title: 'Vice President', background: 'senator' }).name);
    add(known && known.name === p.vp ? known : personOf(s, p.vp), 'Vice President', 1.5 + clamp(((p.vpRep === undefined ? 50 : p.vpRep) - 50) * 0.05, -2, 2.5));
    const posts = PG.CABINET.filter(c => seat(s, c.id) && !wasPresident(s, seat(s, c.id).name)), c = posts.length ? pick(s, posts) : null;
    if (c) { const n = seat(s, c.id).name; add(personOf(s, n) || newcomer(s, party, { name: n, title: c.name, lane: p.lane, background: { defense: 'general', treasury: 'business' }[c.id] || 'senator' }), c.name, 0.3); }
    fill(s, l, field(s, party, p.name, s.me.name, ...l.map(h => h.name)), r => add({ name: r[0], title: r[1], home: r[2], lane: r[4], strength: r[5] }, null, 0));
    return l;
  }
  function heirRace(s) {
    const p = s.pres; if (!p.mine) return;
    if (p.heirs) { p.heirs = p.heirs.map(h => ({ ...h, lead: +(h.lead + normal(s, 0.45)).toFixed(2) })); return; }
    if (!lastTerm(p) || p.q < HEIR_YEAR) return;
    p.heirs = makeHeirs(s); report(s, 'The race to replace you has begun', `${E.listed(p.heirs.map(h => h.name))} are lining up to run in ${p.startYear + 3}. You can back one of them.`, true);
  }
  E.heirShares = l => { const w = l.map(h => Math.exp(h.lead / 2.2)), t = w.reduce((a, b) => a + b, 0); return w.map(x => 100 * x / t); };
  // Issues where someone differs from the president they would follow.
  E.heirBreaks = (s, name) => { const a = E.stances(s), b = E.rivalStances(name, s) || {}; return PG.ISSUES.filter(i => a[i.id] !== b[i.id]).map(i => i.name); };
  // What your word is worth now. Early is worth more, but it costs party unity while you still have to govern.
  E.endorsement = s => { const p = s.pres, over = s.phase !== 'president', early = !over && p.q <= 11; return { boost: +(clamp((p.approval - 38) * 0.18, -1.5, 3) * (over ? 0.6 : early ? 1.3 : 1)).toFixed(1), unity: over ? 0 : early ? -5 : -3 }; };
  E.endorse = (s, i) => {
    const p = s.pres, h = (p.heirs || [])[i]; if (!h) return 'No such candidate.'; if (p.backed) return `You have already backed ${p.backed.name}.`;
    const x = E.endorsement(s), snub = i !== 0 && s.phase === 'president' && p.heirs[0].title === 'Vice President';
    p.backed = { name: h.name, boost: x.boost }; p.heirs = p.heirs.map((y, j) => (j === i ? { ...y, lead: +(y.lead + x.boost).toFixed(2) } : y));
    if (x.unity) apply(s, { unity: x.unity - (snub ? 2 : 0) });
    if (s.phase === 'president') report(s, `You backed ${h.name}`, `${x.boost >= 0 ? 'Donors and volunteers followed.' : 'With your numbers where they are, it did not help.'} ${snub ? 'Your vice president learned about it from the news.' : 'The others were not pleased.'}`, x.boost >= 0);
    else { log(s, `${p.name} backed ${h.name}.`); s.legacies = (s.legacies || []).map(y => (y.name === p.name && y.to >= s.year ? { ...y, backed: h.name } : y)); }
    return null;
  };
  // kind 'heirs': your party holds the office. 'return': someone new runs to win it back.
  E.openHandoff = s => {
    const p = s.pres, ours = p.party === s.me.party, from = s.phase; if (from === 'end') p.gone = true; if (p.gone) s.year = p.startYear + 3;
    if (ours && p.gone) p.heirs = p.heirs || makeHeirs(s);
    s.hand = { kind: ours && p.gone ? 'heirs' : 'return', from };
    if (s.hand.kind === 'return') {
      const l = s.hand.list = []; fill(s, l, field(s, s.me.party, p.name, s.me.name), r => l.push({ name: r[0], title: r[1], home: r[2], lane: r[4], strength: r[5], lead: 0 }));
    }
    s.phase = 'handoff'; s.front = null;
  };
  E.closeHandoff = s => { s.phase = s.hand.from; s.hand = null; };
  E.handList = s => (s.hand.kind === 'heirs' ? s.pres.heirs : s.hand.list);
  // Take over as one of them. The others become your rivals in the primary.
  E.playAs = (s, i) => {
    const p = s.pres, heirs = s.hand.kind === 'heirs', h = E.handList(s)[i]; if (!h) return;
    const l = E.handList(s), who = l[i], full = personOf(s, who.name) || {}, stances = E.rivalStances(who.name, s) || E.platformFor(p.party, who.lane);
    s.me = { name: who.name, party: s.me.party, home: who.home, background: full.background || 'senator', lane: who.lane, stances, title: who.title, national: clamp(5.5 + (who.strength - 9.5) * 0.5 + (heirs ? 1 + who.lead * 0.8 : 0), 3, 12), ...(heirs ? { heirOf: p.name } : {}) };
    const rows = l.filter(x => x !== who).map(x => [x.name, x.title, x.home, PG.UNITS[x.home].region, x.lane, clamp(x.strength + x.lead * 0.6, 7, 13)]), more = field(s, s.me.party, s.me.name, p.name, ...l.map(x => x.name));
    while (rows.length < 5 && more.length) rows.push(more.splice(Math.floor(rand(s) * more.length), 1)[0]);
    s.hand = null; s.end = null; s.front = null; startPrimary(s, false, rows);
    if (heirs && p.backed) s.primary.notice = p.backed.name === who.name ? `President ${p.name} is backing you.` : `President ${p.name} is backing ${p.backed.name}.`;
  };
  // Leave it to them: the party picks a nominee, and you watch.
  E.watchNext = s => {
    const p = s.pres, l = E.handList(s), w = E.heirShares(l); let r = rand(s) * 100, k = w.findIndex(x => (r -= x) <= 0); const h = l[k < 0 ? 0 : k];
    s.hand = null; s.end = null; s.front = null; s.spectator = true; log(s, `${h.name} won the ${PG.PARTY[s.me.party].name} nomination.`);
    startGeneral(s, { name: h.name, lane: h.lane, home: h.home, stances: E.rivalStances(h.name, s) });
  };
  /* The family tree: finished presidencies in order, grouped into unbroken runs by one party.
     A run's total is its legacy scores, less two points for each law that was later repealed. */
  E.lineage = s => {
    const runs = []; [...(s.legacies || [])].sort((a, b) => a.from - b.from).forEach(x => { const last = runs[runs.length - 1]; if (last && last.party === x.party && last.to >= x.from - 1) { last.list.push(x); last.to = x.to; } else runs.push({ party: x.party, list: [x], from: x.from, to: x.to }); });
    runs.forEach(r => { r.list = r.list.map(x => ({ ...x, undone: (s.undone || []).filter(u => u.of === x.name).length })); r.total = r.list.reduce((n, x) => n + x.score - 2 * x.undone, 0); });
    return runs;
  };
  /* ---------- legacy ----------
     Out of 100. Each part below adds or subtracts points, and the total is kept between 0 and 100.
     Achievements are worth up to 45, and each new one adds a little less. */
  E.scoreParts = s => {
    const p = s.pres, e = p.econ, k = E.promises(s), K = 0.65;
    return [
      ['Starting point', 20],
      ['Laws, orders and foreign affairs', 45 * (1 - Math.exp(-p.legacy / 210))],
      ['Campaign promises', (k.law * 1.5 - k.broken * 4) * K],
      ['Approval', (p.approval - 45) * 1.2 * K],
      ['Economy', ((e.growth - 2) * 5 - Math.max(0, e.infl - 2.5) * 4 - (e.unemp - 4.5) * 4) * K],
      ['World standing', (p.standing - 50) * 0.4 * K],
      ['Deficit', -(e.deficit - 6) * 3 * K],
      ['Scandal', -p.scandal * 0.4 * K],
      ['Winning a second term', (p.term - 1) * 6]
    ];
  };
  E.score = s => Math.round(clamp(E.scoreParts(s).reduce((n, x) => n + x[1], 0), 0, 100));
  E.grade = n => { const L = [[97, 'A+'], [93, 'A'], [90, 'A−'], [87, 'B+'], [83, 'B'], [80, 'B−'], [77, 'C+'], [73, 'C'], [70, 'C−'], [67, 'D+'], [63, 'D'], [60, 'D−']]; return (L.find(x => n >= x[0]) || [0, 'F'])[1]; };
  E.verdict = n => (n >= 90 ? 'Among the great presidents' : n >= 80 ? 'Highly regarded' : n >= 70 ? 'A solid presidency' : n >= 60 ? 'A mixed record' : 'A troubled presidency');
  // Where a legacy score would fall among the real presidents. On a tie, the real president stays ahead.
  E.compare = n => {
    const l = PG.PRESIDENTS.filter(x => x.score !== null).sort((a, b) => b.score - a.score), i = l.filter(x => x.score >= n).length;
    return { rank: i + 1, of: l.length + 1, ahead: l[i - 1] || null, behind: l[i] || null };
  };
  // One line per finished presidency, yours and everyone else's.
  /* ---------- the story of a presidency ----------
     Told from what actually happened in this game. Older saves are missing some details, so every part is optional. */
  E.story = (s, how) => {
    const p = s.pres, from = p.startYear - (p.term - 1) * 4, sur = surname(p.name), parts = [], add = (h, l) => { const x = l.filter(Boolean).join(' '); if (x) parts.push([h, x]); }, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    const ran = s.history.filter(x => (x.winner === p.name || x.loser === p.name) && x.year >= from - 1), won = ran.find(x => x.winner === p.name), ev = x => { const w = x.party === 'D' ? x.evD : 538 - x.evD; return `${w} electoral votes to ${538 - w}`; };
    add('How it began', [won ? `${p.name} won the ${won.year} election${won.loser ? ` against ${won.loser}` : ''} with ${ev(won)}, and took office in January ${from}.` : `${p.name} took office in January ${from}.`, p.heirOf ? `They followed President ${p.heirOf}, from the same party.` : '']);
    const laws = p.passed.map(id => rivalBill(id)).filter(Boolean).sort((a, b) => ((b.fx || {}).legacy || 0) - ((a.fx || {}).legacy || 0)), c = p.closest, orders = Object.keys(p.orders || {}).length, blocked = Object.keys(p.blocked || {}).length;
    add('The work', [laws.length ? `${many(laws.length, 'major law')} passed. ${laws.length > 1 ? 'The biggest were' : 'It was'} the ${E.listed(laws.slice(0, 3).map(b => b.name))}.` : 'No major law passed.', c ? `The closest vote was on the ${c.name}, which ${c.ok ? 'passed' : 'failed'} with ${c.n} votes in the Senate when it needed ${c.need}.` : '', orders ? `${many(orders, 'executive order')} stood${blocked ? `, and the courts blocked ${blocked}` : ''}.` : blocked ? `The courts blocked ${many(blocked, 'executive order')}.` : '']);
    const low = i => { const x = PG.ISSUES.find(y => y.id === i); return x.id === 'foreign' ? x.name : x.name.toLowerCase(); }, k = p.kept || {}, of = l => Object.keys(k).filter(i => l.includes(k[i])).map(low), kept = of(['law', 'order']), broke = of(['broken']);
    add('The promises', [kept.length ? `${sur} kept their word on ${E.listed(kept)}.` : '', broke.length ? `They broke it on ${E.listed(broke)}, and people remembered.` : kept.length ? 'They never went back on a position.' : '']);
    const tests = (p.crises || []).map(id => crisisOf(id)).filter(Boolean), hist = E.history(s), best = hist.reduce((a, b) => (b.a > a.a ? b : a), hist[0]), worst = hist.reduce((a, b) => (b.a < a.a ? b : a), hist[0]), when = x => `${MONTH[x.q - 1]} ${x.y}`;
    add('The hard days', [tests.length ? `The crises of these years: ${E.listed(tests.slice(-6).map(x => x.title))}.` : '', best && worst && best !== worst ? `Approval peaked at ${Math.round(best.a)}% in ${when(best)} and hit bottom at ${Math.round(worst.a)}% in ${when(worst)}.` : '', p.impeached ? 'The House voted to impeach them.' : '']);
    const m = p.midResult, side = (n, w) => (n > 0 ? `gained ${n} in the ${w}` : n < 0 ? `lost ${-n} in the ${w}` : `held even in the ${w}`), v = E.vicePresident(s), jobs = v && v.job ? PG.VP_JOBS[v.job].told : null;
    add('The people around them', [v ? `Vice President ${v.name} ${v.rep >= 65 ? 'made a name for themselves' : v.rep <= 35 ? 'had a hard time' : 'served steadily'}${jobs ? `, ${jobs}` : ''}.` : '', p.chief ? `${p.chief.name} ran the White House as chief of staff.` : '', m ? `In the midterms the president’s party ${side(m.house, 'House')} and ${side(m.senate, 'Senate')}.` : '']);
    // How the map changed: from the election before they first won to the last one they ran in.
    const last = ran[ran.length - 1], maps = [], codes = Object.keys(PG.UNITS); let moved = '';
    if (last && last.map) {
      const i = s.history.indexOf(won || last), prev = i > 0 && s.history[i - 1].map ? s.history[i - 1] : from <= 2029 ? { year: 2024, map: codes.map(x => (PG.UNITS[x].m24 > 0 ? 'D' : 'R')).join('') } : null, first = prev || (won !== last && won && won.map ? won : null);
      if (first) { maps.push([first.year, first.map]); const to = P => codes.filter((x, j) => !PG.UNITS[x].district && last.map[j] === P && first.map[j] !== P), say = P => { const l = to(P); return l.length ? `${E.listed([...l.slice(0, 7).map(x => PG.UNITS[x].name.replace(' (statewide)', '')), ...(l.length > 7 ? [`${l.length - 7} more`] : [])])} moved to the ${PG.PARTY[P].noun}.` : ''; }; moved = `Between ${first.year} and ${last.year}: ${[say('D'), say('R')].filter(Boolean).join(' ') || 'no state changed sides.'}`; }
      maps.push([last.year, last.map]);
    }
    add('The map', [won && last && last !== won ? (last.winner === p.name ? `Voters gave ${sur} a second term in ${last.year}, with ${ev(last)}.` : `Voters turned ${sur} out in ${last.year}, with ${ev(last)} for ${last.winner}.`) : '', moved]);
    const sc = E.score(s); add('How it ended', [`${how}.`, `Final approval was ${Math.round(p.approval)}%. History’s grade is ${E.grade(sc)}, with a legacy score of ${sc} out of 100.`]);
    return { title: `The presidency of ${p.name}`, parts, maps };
  };
  function recordLegacy(s, how) {
    const p = s.pres, from = p.startYear - (p.term - 1) * 4, id = `${s.gid || s.me.name}-${from}`;
    s.legacies = (s.legacies || []).filter(x => x.id !== id);
    s.legacies.push({ id, name: p.name, party: p.party, mine: !!p.mine, from, to: how === 'Removed from office' ? E.presYear(s) : p.startYear + 4, score: E.score(s), how, laws: p.passed.length, ...(p.heirOf ? { heirOf: p.heirOf } : {}), ...(p.backed ? { backed: p.backed.name } : {}), ...(p.mine ? { story: E.story(s, how) } : {}) });
  }
  function finishTerm(s, reason) { s.phase = 'end'; s.pres.gone = true; s.end = { reason, score: E.score(s), removed: reason === 'Removed from office' }; recordLegacy(s, reason); log(s, `${s.pres.name}: ${reason.toLowerCase()}.`);
    const n = E.score(s); front(s, 8, s.end.removed ? 'impeach' : 'oath', s.end.removed ? 'President removed from office' : 'A presidency ends', s.end.removed ? `The Senate convicted President ${s.pres.name}, the first ever to be removed.` : `President ${s.pres.name} leaves with ${s.pres.passed.length} major laws and ${Math.round(s.pres.approval)} percent approval. Historians score the presidency ${n} out of 100.`); }

  /* ---------- chief of staff: picks moves from the president's position in Congress ---------- */
  const W = { approval: 1, capital: 0.12, unity: 0.22, standing: 0.25, growth: 5, infl: -4, unemp: -5, deficit: -1.5, scandal: -0.4, legacy: 0.7 };
  const worth = fx => Object.entries(fx || {}).reduce((n, [k, v]) => n + (W[k] || 0) * v, 0);
  E.adviseChoice = s => {
    const ev = E.eventData(s);
    return ev.choices.map((ch, i) => {
      const fit = E.stanceFit(s, ch);
      let v = worth(ch.fx) + (fit ? worth(fit.fx) - (ch.binding && !fit.ok ? 6 : 0) : 0) + (ch.risk ? ch.risk.p * worth(ch.risk.fx) : 0) - (ch.override ? ch.override * 6 : 0);
      // In a first term, staff steer clear of anything that would cost the president renomination.
      const p = s.pres, after = p.unity + ((ch.fx || {}).unity || 0) + (fit ? fit.fx.unity || 0 : 0);
      if (!lastTerm(p) && after < E.RENOM.unity + 8 && after < p.unity) v -= 12;
      if (ch.rel) v += ch.rel * 0.15;
      if (ch.then) v += worth(ch.then.fx) - (ch.then.next ? 1 : 0);
      if (ch.win) { const o = E.crisisOdds(s, ch); v += o * worth(ch.win.fx) + (1 - o) * (worth(ch.lose.fx) - (ch.lose.next ? 3 : 0)); if (ch.win.next) v += o * 4; }
      const f = ch.win ? null : E.choiceForecast(s, ch);
      if (f) v += f.chance * worth(ch.pass) + (1 - f.chance) * worth(ch.fail);
      return { i, v, f };
    }).sort((a, b) => b.v - a.v)[0];
  };
  E.advise = s => {
    const p = s.pres, opts = [];
    const left = E.left(s);
    if (left.law > 0) E.bills(s).filter(b => !(p.cooldown[b.id] > p.q)).forEach(b => ['party', 'compromise', 'recon'].forEach(st => [false, true].forEach(lobby => {
      if (st === 'recon' && (!b.fiscal || p.reconYear === E.presYear(s))) return;
      const cost = E.billCost(s, b, lobby); if (cost > p.capital) return;
      const f = E.forecast(s, b, st, lobby);
      if (f.chance < 0.05) return; // not worth a slot, and rules out bills leaders would block
      if (E.forecast(s, b, st, false).blocked.length) return;
      if (f.chance < 0.6) { const top = E.whipCeiling(s, b, st); if (top.most < top.need) return; }
      opts.push({ type: 'bill', id: b.id, name: b.name, strategy: st, lobby, chance: f.chance, blocked: f.blocked, v: f.chance * (worth(E.effects(s, b)) + (b.issue && !(p.kept || {})[b.issue] ? 3 : 0)) * (st === 'compromise' ? 0.75 : 1) - (1 - f.chance) * 4 - cost * 0.1 });
    })));
    if (left.order > 0 && p.capital >= 6) E.orders(s).forEach(o => { const r = E.strikeRisk(s, o); opts.push({ type: 'order', id: o.id, name: o.name, chance: 1 - r, v: (1 - r) * worth(E.effects(s, o)) - r * 2 - 0.6 }); });
    if (left.act > 0) {
    opts.push({ type: 'simple', id: 'barnstorm', name: 'a speaking tour', v: 1.6 });
    opts.push({ type: 'simple', id: 'trip', name: 'a foreign trip', v: p.standing < 45 ? 1.8 : 1.1 });
    if (p.capital < 40) opts.push({ type: 'simple', id: 'court', name: 'meetings on Capitol Hill', v: 2.1 });
    }
    return opts.filter(o => o.v > 0).sort((a, b) => b.v - a.v)[0] || null;
  };
  E.situation = s => {
    const p = s.pres, h = E.control(s, 'house') === p.party, n = E.control(s, 'senate') === p.party, seats = E.seats(s.congress, 'senate', p.party);
    if (h && n) return seats >= 60 || !p.filibuster ? 'Your party controls both chambers and can pass its own bills outright.' : `Your party controls both chambers, but with ${seats} senators you need ${60 - seats} more votes to beat a filibuster. Use reconciliation for budget bills.`;
    if (h || n) return `Congress is divided. The opposition runs the ${h ? 'Senate' : 'House'}, so only bipartisan bills and compromises can move.`;
    return 'The opposition controls both chambers. Expect hostile bills. Lean on executive orders, vetoes and bipartisan deals.';
  };
  E.doAdvice = (s, a) => (a.type === 'bill' ? E.propose(s, a.id, a.strategy, a.lobby) : a.type === 'order' ? E.order(s, a.id) : E.simple(s, a.id));
  E.autoQuarter = s => {
    const p = s.pres;
    if (p.whip) { E.holdVote(s); p.whip = null; }
    while (p.event) E.choose(s, E.adviseChoice(s).i);
    autoCabinet(s);
    if (p.vacancy && p.capital >= 8 && p.nomTried !== p.q) { const b = E.NOMINEES.map((n, i) => [i, E.confirmChance(s, n) * worth(n.fx)]).sort((a, c) => c[1] - a[1])[0]; E.nominate(s, b[0]); }
    const r = E.rivalInfo(s);
    if (r && r.chambers.length && p.capital >= 70 && worth(r.choice.fx) < 0) E.buryRival(s);
    const cool = ['house', 'senate'].map(ch => E.leader(s, ch)).filter(L => L.rel < REST[L.side] && L.did !== clock(s)).sort((a, c) => a.rel - c.rel)[0];
    if (cool && p.capital > 45) E.dealWith(s, cool.ch, 'dinner');
    for (let a = E.advise(s); a; a = E.advise(s)) if (E.doAdvice(s, a)) break;
    if (p.rival) { p.whip = rivalCount(s); E.holdVote(s); p.whip = null; while (p.event) E.choose(s, E.adviseChoice(s).i); }
    const kept = p.report; E.endQuarter(s); if (p.mid && !p.mid.done) { E.midAuto(s); E.holdMidterm(s); }
    if (s.pres === p) p.report = [...p.report, ...kept];
  };
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
