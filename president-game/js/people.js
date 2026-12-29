/* Real public figures you can play as or run against, set in a 2028 race that is made up.
   Positions are simplified from public records and statements, checked in December 2026.
   Where someone falls between the game's three choices, the nearest one is used.
   strength: rough standing in early polls, evened out so that every candidate can win. */
(function (root) {
  const PG = (root.PG = root.PG || {});
  const p = (name, party, title, home, region, lane, strength, background, note, st) => ({
    name, party, title, home, region, lane, strength, background, note,
    stances: Object.fromEntries(['tax', 'health', 'immig', 'energy', 'guns', 'abortion', 'trade', 'foreign'].map((k, i) => [k, st[i]]))
  });
  // The eight numbers: tax, health, immigration, energy, guns, abortion, trade, role abroad (choices are in platform.js).
  PG.PEOPLE = [
    p('Kamala Harris', 'D', 'Former Vice President', 'CA', 'W', 0, 11.5, 'senator', 'The best-known name in the field.', [-1, 0, 0, -1, -1, -1, 0, -1]),
    p('Gavin Newsom', 'D', 'Former Governor', 'CA', 'W', 0, 10.5, 'governor', 'Gun control, clean energy and open trade.', [-1, -1, 0, -1, -1, -1, -1, -1]),
    p('Pete Buttigieg', 'D', 'Former Transportation Secretary', 'MI', 'MW', -1, 9.5, 'senator', 'A public insurance option and a Midwest base.', [-1, -1, 0, -1, -1, -1, 0, -1]),
    p('Alexandria Ocasio-Cortez', 'D', 'Representative', 'NY', 'NE', 1, 10, 'organizer', 'Higher taxes on the wealthy and climate action.', [-1, -1, -1, -1, -1, -1, 0, 0]),
    p('Jon Ossoff', 'D', 'Senator', 'GA', 'S', 0, 10, 'senator', 'Health costs and a win in a swing state.', [-1, -1, 0, -1, -1, -1, -1, 0]),
    p('Josh Shapiro', 'D', 'Governor', 'PA', 'NE', -1, 9.5, 'governor', 'Every kind of energy, and the biggest swing state.', [0, 0, 0, 0, -1, -1, 0, -1]),
    p('JD Vance', 'R', 'Vice President', 'OH', 'MW', 0, 11.5, 'senator', 'Tariffs and fewer commitments abroad.', [1, 0, 1, 1, 1, 0, 1, 1]),
    p('Marco Rubio', 'R', 'Secretary of State', 'FL', 'S', 0, 11, 'senator', 'A strong defense and a hard line on China.', [1, 1, 1, 1, 1, 1, 0, 0]),
    p('Ron DeSantis', 'R', 'Former Governor', 'FL', 'S', 1, 9.5, 'governor', 'Immigration enforcement and abortion limits.', [1, 0, 1, 1, 1, 1, 0, 1]),
    p('Ted Cruz', 'R', 'Senator', 'TX', 'S', 1, 10, 'senator', 'Tax cuts, oil and gas, and freer trade.', [1, 1, 1, 1, 1, 1, -1, 0]),
    p('Nikki Haley', 'R', 'Former UN Ambassador', 'SC', 'S', -1, 9.5, 'governor', 'Strong alliances and opposition to broad tariffs.', [1, 1, 1, 1, 1, 0, -1, -1]),
    p('Brian Kemp', 'R', 'Former Governor', 'GA', 'S', -1, 9.5, 'governor', 'Lower taxes and a win in a swing state.', [1, 1, 1, 0, 1, 0, 0, 0])
  ];
  // Balance only: points added for a real nominee in November, so that both parties' candidates do about equally well.
  PG.TRIM = { D: 0, R: 1.2 };
  PG.person = name => PG.PEOPLE.find(x => x.name === name) || null;
  // The invented candidates of earlier versions, so that games saved with them still work.
  PG.PAST_RIVALS = PG.RIVALS;
  PG.RIVALS = { D: [], R: [] };
  PG.PEOPLE.forEach(x => PG.RIVALS[x.party].push([x.name, x.title, x.home, x.region, x.lane, x.strength]));
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
