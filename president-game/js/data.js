/* Static data: states, Senate seats, calendars, candidates. Edit freely - no logic here. */
(function (root) {
  const PG = (root.PG = root.PG || {});

  // code: [name, electoral votes, 2024 presidential margin (Dem minus Rep, approx.), region, map col, map row]
  const U = {
    AL: ['Alabama', 9, -30.5, 'S', 7, 6], AK: ['Alaska', 3, -13.1, 'W', 0, 0], AZ: ['Arizona', 11, -5.5, 'W', 2, 5],
    AR: ['Arkansas', 6, -30.6, 'S', 5, 5], CA: ['California', 54, 20.1, 'W', 1, 4], CO: ['Colorado', 10, 11.0, 'W', 3, 4],
    CT: ['Connecticut', 7, 14.5, 'NE', 10, 3], DE: ['Delaware', 3, 14.7, 'NE', 10, 4], DC: ['Washington, D.C.', 3, 83.8, 'NE', 9, 5],
    FL: ['Florida', 30, -13.1, 'S', 8, 7], GA: ['Georgia', 16, -2.2, 'S', 8, 6], HI: ['Hawaii', 4, 23.1, 'W', 0, 7],
    ID: ['Idaho', 4, -36.5, 'W', 2, 2], IL: ['Illinois', 19, 10.9, 'MW', 6, 2], IN: ['Indiana', 11, -19.0, 'MW', 6, 3],
    IA: ['Iowa', 6, -13.2, 'MW', 5, 3], KS: ['Kansas', 6, -16.1, 'MW', 4, 5], KY: ['Kentucky', 8, -30.5, 'S', 6, 4],
    LA: ['Louisiana', 8, -22.0, 'S', 5, 6], ME: ['Maine (statewide)', 2, 6.9, 'NE', 11, 0], M1: ['Maine 1st District', 1, 21.5, 'NE', 10, 6],
    M2: ['Maine 2nd District', 1, -9.0, 'NE', 11, 6], MD: ['Maryland', 10, 28.5, 'NE', 9, 4], MA: ['Massachusetts', 11, 25.2, 'NE', 11, 2],
    MI: ['Michigan', 15, -1.4, 'MW', 7, 2], MN: ['Minnesota', 10, 4.2, 'MW', 5, 2], MS: ['Mississippi', 6, -22.9, 'S', 6, 6],
    MO: ['Missouri', 10, -18.4, 'MW', 5, 4], MT: ['Montana', 4, -19.9, 'W', 3, 2], NE: ['Nebraska (statewide)', 2, -20.5, 'MW', 4, 4],
    N1: ['Nebraska 1st District', 1, -13.0, 'MW', 9, 7], N2: ['Nebraska 2nd District', 1, 4.6, 'MW', 10, 7], N3: ['Nebraska 3rd District', 1, -54.0, 'MW', 11, 7],
    NV: ['Nevada', 6, -3.1, 'W', 2, 3], NH: ['New Hampshire', 4, 2.8, 'NE', 11, 1], NJ: ['New Jersey', 14, 5.9, 'NE', 9, 3],
    NM: ['New Mexico', 5, 6.0, 'W', 3, 5], NY: ['New York', 28, 12.6, 'NE', 9, 2], NC: ['North Carolina', 16, -3.2, 'S', 7, 5],
    ND: ['North Dakota', 3, -36.4, 'MW', 4, 2], OH: ['Ohio', 17, -11.2, 'MW', 7, 3], OK: ['Oklahoma', 7, -34.3, 'S', 4, 6],
    OR: ['Oregon', 8, 14.3, 'W', 1, 3], PA: ['Pennsylvania', 19, -1.7, 'NE', 8, 3], RI: ['Rhode Island', 4, 13.8, 'NE', 10, 2],
    SC: ['South Carolina', 9, -17.9, 'S', 8, 5], SD: ['South Dakota', 3, -29.2, 'MW', 4, 3], TN: ['Tennessee', 11, -29.7, 'S', 6, 5],
    TX: ['Texas', 40, -13.7, 'S', 4, 7], UT: ['Utah', 6, -21.6, 'W', 2, 4], VT: ['Vermont', 3, 31.5, 'NE', 10, 1],
    VA: ['Virginia', 13, 5.8, 'S', 8, 4], WA: ['Washington', 12, 18.2, 'W', 1, 2], WV: ['West Virginia', 4, -41.9, 'S', 7, 4],
    WI: ['Wisconsin', 10, -0.9, 'MW', 6, 1], WY: ['Wyoming', 3, -45.8, 'W', 3, 3]
  };
  PG.NATIONAL_2024 = -1.5;
  PG.UNITS = {};
  Object.keys(U).forEach(c => {
    const [name, ev, m24, region, col, row] = U[c];
    PG.UNITS[c] = { code: c, name, ev, m24, lean: m24 - PG.NATIONAL_2024, region, col, row, district: /\d/.test(c) };
  });
  PG.DISPLAY = { M1: 'ME1', M2: 'ME2', N1: 'NE1', N2: 'NE2', N3: 'NE3' };
  PG.STATES = Object.keys(U).filter(c => !/\d/.test(c)); // 50 states + DC
  // Whole-state electoral votes, used to size primary delegations.
  PG.stateEV = c => (c === 'ME' ? 4 : c === 'NE' ? 5 : PG.UNITS[c].ev);

  /* State blocs in the general election. Lead the polls in `need` of the states to hold one.
     Whoever holds it, you or your opponent, gets the perk each turn:
     money ($M), day (campaign days), ads/ground/rally (multipliers), debate and nat (points),
     spill: [points, states] = extra support in nearby states. A state can be in two blocs. */
  PG.BLOCS = [
    { id: 'rust', name: 'Rust Belt', states: 'IL IN MI MN OH PA WI', need: 5, perk: '+0.8 points nationwide', fx: { nat: .8 } },
    { id: 'sun', name: 'Sun Belt', states: 'FL GA NC VA', need: 3, perk: 'Ads cost 20% less', fx: { ads: .8 } },
    { id: 'southwest', name: 'Southwest', states: 'AZ CO NM NV', need: 3, perk: '1 extra campaign day a turn', fx: { day: 1 } },
    { id: 'deep', name: 'Deep South', states: 'AL GA LA MS SC', need: 4, perk: '+0.8 points in FL, GA, NC and VA', fx: { spill: [.8, 'FL GA NC VA'] } },
    { id: 'bible', name: 'Bible Belt', states: 'AR KY MO OK TN WV', need: 5, perk: 'Turnout operations 20% stronger', fx: { ground: 1.2 } },
    { id: 'oil', name: 'Oil Belt', states: 'AK LA ND OK TX WY', need: 5, perk: '+$6M a turn from energy donors', fx: { money: 6 } },
    { id: 'heart', name: 'Heartland', states: 'ID IA KS MT NE SD UT', need: 6, perk: 'Rallies 25% stronger', fx: { rally: 1.25 } },
    { id: 'pacific', name: 'Pacific Coast', states: 'CA HI OR WA', need: 3, perk: '+$8M a turn from tech donors', fx: { money: 8 } },
    { id: 'corridor', name: 'Northeast Corridor', states: 'DC DE MD NJ NY', need: 4, perk: '+0.8 points in PA, VA and NH', fx: { spill: [.8, 'PA VA NH'] } },
    { id: 'newengland', name: 'New England', states: 'CT MA ME NH RI VT', need: 5, perk: '+0.6 points in each debate', fx: { debate: .6 } }
  ].map(b => ({ ...b, states: b.states.split(' ') }));

  // Rough poll-closing waves for election night.
  PG.WAVES = [
    ['KY', 'IN', 'VT', 'SC', 'VA', 'GA'], ['WV', 'NC', 'OH'],
    ['AL', 'CT', 'DE', 'DC', 'FL', 'ME', 'M1', 'M2', 'MD', 'MA', 'MS', 'MO', 'NH', 'NJ', 'OK', 'PA', 'RI', 'TN', 'IL'],
    ['AR', 'KS', 'LA', 'NE', 'N1', 'N2', 'N3', 'SD', 'ND', 'WY', 'TX', 'NY', 'MI', 'MN', 'WI', 'CO', 'NM', 'AZ'],
    ['IA', 'MT', 'NV', 'UT'], ['CA', 'ID', 'OR', 'WA'], ['AK', 'HI']
  ];

  // The 120th Congress, seated January 3, 2027 (results of the November 2026 midterms).
  // Independents who caucus with Democrats (ME, VT) are counted as D.
  // Key = Senate class; the year is the class's next regular election.
  PG.CONGRESS_120 = {
    houseD: 260,
    senate: {
      1: { up: 2030, D: 'AZ CA CT DE HI ME MD MA MI MN NV NJ NM NY RI VT VA WA WI', R: 'FL IN MS MO MT NE ND OH PA TN TX UT WV WY' },
      2: { up: 2032, D: 'AK CO DE GA IL IA KS ME MA MI MN MS NH NJ NM NC OR RI SC TX VA', R: 'AL AR ID KY LA MT NE OK SD TN WV WY' },
      3: { up: 2028, D: 'AZ CA CO CT GA HI IL MD NV NH NY OH OR PA VT WA', R: 'AL AK AR FL ID IN IA KS KY LA MO NC ND OK SC SD UT WI' }
    }
  };
  PG.COURT = { R: 6, D: 3 }; // justices by party of appointing president

  // Primary calendars. confirmed:true = set by the national party; the rest is projected from past cycles.
  const LATE = [
    ['03-21', 'AZ FL IL KS OH'], ['04-04', 'WI LA MO AK WY'], ['04-25', 'PA CT DE MD NY RI'], ['05-09', 'IN WV NE KY OR ND']
  ];
  const cal = rows => rows.map(([date, st, confirmed, label]) => ({ date, states: st.split(' '), confirmed: !!confirmed, label: label || '' }));
  PG.CALENDAR = {
    D: cal([
      ['01-22', 'SC', true], ['02-01', 'NV', true], ['02-08', 'NH', true], ['02-15', 'NM', true], ['02-22', 'MI', true], ['02-29', 'VA', true],
      ['03-07', 'AL AR CA CO ME MA MN NC OK TN TX UT VT', false, 'Super Tuesday'], ['03-14', 'GA MS WA ID HI IA'],
      ...LATE, ['06-06', 'NJ MT SD DC']
    ]),
    R: cal([
      ['01-03', 'IA'], ['01-11', 'NH'], ['02-08', 'NV'], ['02-19', 'SC'],
      ['03-07', 'AL AR CA CO ME MA MN NC OK TN TX UT VT VA', false, 'Super Tuesday'], ['03-14', 'GA MS WA ID HI MI'],
      ...LATE, ['06-06', 'NJ MT SD DC NM']
    ])
  };
  PG.DELEGATES_PER_EV = { D: 7, R: 4.5 }; // approximates each party's total delegate pool

  PG.BACKGROUNDS = {
    governor: { name: 'Governor', desc: 'Executive record and a loyal home state.', national: 6, money: 12, home: 20, debate: 0, cap: 5 },
    senator: { name: 'Senator', desc: 'Knows Congress. Bills are easier to whip.', national: 7, money: 11, home: 15, debate: 1, cap: 10 },
    business: { name: 'Business leader', desc: 'Deep pockets, no voting record.', national: 3, money: 24, home: 9, debate: 0, cap: 0 },
    general: { name: 'Retired general', desc: 'Trusted in a crisis, new to politics.', national: 8, money: 7, home: 9, debate: 0, cap: 0 },
    organizer: { name: 'Activist organizer', desc: 'Small donors and strong field operations.', national: 4, money: 9, home: 12, debate: 1, cap: 0, ground: 1.2 }
  };
  PG.LANES = {
    '-1': { name: 'Moderate', desc: 'Stronger in swing states and with the other party. Weaker with your base.' },
    0: { name: 'Mainstream', desc: 'No big strengths, no big weaknesses.' },
    1: { name: 'Firebrand', desc: 'Stronger in your party’s safest states. Harder to win over the middle.' }
  };

  // Invented rivals, replaced by the real candidates in people.js. [name, title, home, region strength, lane, starting national strength]
  PG.RIVALS = {
    D: [['Marisol Quintero', 'Governor', 'NM', 'W', 0, 14], ['Desmond Achterberg', 'Senator', 'MI', 'MW', -1, 11], ['Priya Raghunathan', 'Senator', 'WA', 'W', 1, 10],
      ['Caleb Wainscott', 'Governor', 'NC', 'S', -1, 7], ['Loretta Baines-Okafor', 'Representative', 'MD', 'NE', 1, 5]],
    R: [['Garrett Thornbury', 'Senator', 'OH', 'MW', 0, 14], ['Annelise Kruger', 'Governor', 'TX', 'S', 1, 11], ['Rafael Montemayor', 'Senator', 'FL', 'S', -1, 10],
      ['Dale Huckstead', 'Representative', 'OK', 'S', 1, 6], ['Winifred Pell', 'Governor', 'NH', 'NE', -1, 6]]
  };
  PG.PARTY = { D: { name: 'Democratic', noun: 'Democrats' }, R: { name: 'Republican', noun: 'Republicans' } };
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
