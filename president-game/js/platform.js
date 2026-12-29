/* The issues every candidate takes a position on, and the laws and orders each position leads to.
   side: -1, 0 or 1. Any party can take any side. Loaded after policy.js. */
(function (root) {
  const PG = (root.PG = root.PG || {});
  // [id, name, position at -1, position at 0, position at 1]
  PG.ISSUES = [
    ['tax', 'Taxes', 'Raise taxes on high incomes', 'Simplify the code, keep rates', 'Cut income and business taxes'],
    ['health', 'Health care', 'Add a public insurance option', 'Lower drug prices first', 'Expand private plans and choice'],
    ['immig', 'Immigration', 'Create a path to citizenship', 'Pair border security with legal status', 'Tighten the border and step up removals'],
    ['energy', 'Energy and climate', 'Invest in clean energy', 'Speed up permits for all energy', 'Produce more oil, gas and nuclear'],
    ['guns', 'Guns', 'Require universal background checks', 'Fund crisis and mental health programs', 'Expand concealed carry rights'],
    ['abortion', 'Abortion', 'Guarantee access nationwide', 'Leave it to the states', 'Set a national limit'],
    ['trade', 'Trade', 'Open new markets', 'Protect critical industries only', 'Put tariffs on most imports'],
    ['foreign', 'America’s role abroad', 'Strengthen alliances and aid', 'Modernize defense, pick priorities', 'Scale back commitments overseas']
  ].map(([id, name, l, c, r]) => ({ id, name, positions: { '-1': l, 0: c, 1: r } }));

  // Typical positions for each party's mainstream.
  PG.TYPICAL = {
    D: { tax: -1, health: -1, immig: 0, energy: -1, guns: -1, abortion: -1, trade: 0, foreign: -1 },
    R: { tax: 1, health: 0, immig: 1, energy: 1, guns: 1, abortion: 0, trade: 1, foreign: 1 }
  };

  /* What voters in each state care about most: issue -> position -> states. Broad-brush estimates for play.
     Agreeing helps you there, in the primary and in November. */
  const CARE = {
    tax: { '-1': 'MA NY OR VT', 1: 'FL NH NV SD TN TX WY' },
    health: { '-1': 'CA MN NY RI VT WA', 0: 'AZ FL ME PA WV', 1: 'ID TN TX UT' },
    immig: { '-1': 'CA IL NJ NM NY', 0: 'CO NV UT', 1: 'AL AZ FL GA IA TX' },
    energy: { '-1': 'CA DE HI MA OR VT WA', 0: 'CO IA KS NM', 1: 'AK LA ND OK PA TX WV WY' },
    guns: { '-1': 'CT DC IL MA MD NJ', 0: 'ME WI', 1: 'AR ID KY MO MS MT SC WY' },
    abortion: { '-1': 'CA MI NH NV NY OH WA', 0: 'GA KS NC VA', 1: 'AL AR LA MS OK TN' },
    trade: { '-1': 'IA KS MN NE WA', 0: 'AZ NC SC', 1: 'IN MI OH PA WI' },
    foreign: { '-1': 'DC HI MD VA', 0: 'CT ME MS', 1: 'KY MT ND' }
  };
  PG.VOTERS_WANT = {};
  Object.entries(CARE).forEach(([issue, by]) => Object.entries(by).forEach(([side, list]) => list.split(' ').forEach(st => { (PG.VOTERS_WANT[st] = PG.VOTERS_WANT[st] || []).push({ issue, side: +side }); })));

  // Where individual rivals break from the usual platform of their wing.
  PG.RIVAL_VIEWS = {
    'Marisol Quintero': { immig: -1, energy: 0 }, 'Desmond Achterberg': { immig: 0, health: -1 }, 'Priya Raghunathan': { trade: 0 }, 'Caleb Wainscott': { guns: 1, abortion: 0 }, 'Loretta Baines-Okafor': { foreign: 0 },
    'Garrett Thornbury': { foreign: 0 }, 'Annelise Kruger': { trade: -1 }, 'Rafael Montemayor': { trade: 0 }, 'Dale Huckstead': { trade: 0 }, 'Winifred Pell': { abortion: -1, trade: 0 }
  };

  const tag = (list, map) => Object.entries(map).forEach(([id, [issue, side]]) => Object.assign(list.find(x => x.id === id), { issue, side }));
  tag(PG.BILLS, {
    'd-tax': ['tax', -1], 'r-tax': ['tax', 1], 'd-health': ['health', -1], 'b-drugs': ['health', 0], 'r-border': ['immig', 1], 'b-imm': ['immig', 0],
    'd-climate': ['energy', -1], 'b-permit': ['energy', 0], 'r-energy': ['energy', 1], 'd-guns': ['guns', -1]
  });
  PG.BILLS.push(
    { id: 'b-taxcode', issue: 'tax', side: 0, party: 'B', name: 'Tax Simplification Act', fiscal: true, own: .8, cross: .42, desc: 'Fewer deductions and simpler filing, with rates unchanged.', fx: { approval: 1.5, growth: .1, legacy: 7 } },
    { id: 'r-health', issue: 'health', side: 1, party: 'R', name: 'Health Plan Choice Act', fiscal: true, own: .92, cross: .02, desc: 'More private plan types and larger health savings accounts.', fx: { approval: 1.5, unity: 7, deficit: .3, legacy: 10 } },
    { id: 'd-imm', issue: 'immig', side: -1, party: 'D', name: 'Citizenship Pathway Act', fiscal: false, own: .93, cross: .04, desc: 'Legal status and eventual citizenship for long-term residents.', fx: { approval: 1.5, unity: 7, growth: .1, legacy: 11 } },
    { id: 'b-crisis', issue: 'guns', side: 0, party: 'B', name: 'Crisis Intervention Grants', fiscal: false, own: .84, cross: .42, desc: 'Money for mental health care, school safety and crisis teams.', fx: { approval: 2, deficit: .1, legacy: 6 } },
    { id: 'r-guns', issue: 'guns', side: 1, party: 'R', name: 'Concealed Carry Reciprocity Act', fiscal: false, own: .96, cross: .03, desc: 'Every state would honor other states’ carry permits.', fx: { approval: 1, unity: 7, legacy: 8 } },
    { id: 'd-abortion', issue: 'abortion', side: -1, party: 'D', name: 'National Abortion Access Act', fiscal: false, own: .96, cross: .03, desc: 'A federal right to abortion that overrides state bans.', fx: { approval: 2, unity: 8, legacy: 11 } },
    { id: 'b-abortion', issue: 'abortion', side: 0, party: 'B', name: 'Maternal Health and Families Act', fiscal: false, own: .84, cross: .44, desc: 'Leaves abortion law to the states and funds maternal care.', fx: { approval: 1.5, unity: -2, deficit: .1, legacy: 6 } },
    { id: 'r-abortion', issue: 'abortion', side: 1, party: 'R', name: 'National Abortion Limit', fiscal: false, own: .88, cross: .01, desc: 'A federal limit after 15 weeks, with exceptions.', fx: { approval: -2, unity: 9, legacy: 11 } },
    { id: 'd-trade', issue: 'trade', side: -1, party: 'B', name: 'Trade Partnership Act', fiscal: false, own: .72, cross: .46, desc: 'New trade agreements with allies in Asia and Europe.', fx: { approval: .5, unity: -3, growth: .3, infl: -.2, standing: 4, legacy: 8 } },
    { id: 'b-trade', issue: 'trade', side: 0, party: 'B', name: 'Critical Supply Chains Act', fiscal: false, own: .86, cross: .44, desc: 'Backs U.S. production of chips, medicine and minerals.', fx: { approval: 1.5, unemp: -.1, deficit: .2, legacy: 7 } },
    { id: 'r-trade', issue: 'trade', side: 1, party: 'R', name: 'Universal Tariff Act', fiscal: true, own: .84, cross: .05, desc: 'Writes a broad import tariff into law.', fx: { approval: -.5, unity: 5, infl: .4, deficit: -.7, unemp: -.1, standing: -4, legacy: 9 } },
    { id: 'd-foreign', issue: 'foreign', side: -1, party: 'B', name: 'Alliance Security Act', fiscal: false, own: .84, cross: .42, desc: 'Multi-year military and economic aid for allies.', fx: { approval: .5, standing: 8, deficit: .2, legacy: 8 } },
    { id: 'b-foreign', issue: 'foreign', side: 0, party: 'B', name: 'Defense Modernization Act', fiscal: false, own: .86, cross: .5, desc: 'New shipbuilding, drones and base repairs.', fx: { approval: 1, standing: 5, deficit: .3, legacy: 6 } },
    { id: 'r-foreign', issue: 'foreign', side: 1, party: 'R', name: 'Overseas Commitments Reduction Act', fiscal: true, own: .86, cross: .06, desc: 'Cuts foreign aid and brings some forces home.', fx: { approval: 1, unity: 5, standing: -5, deficit: -.4, legacy: 8 } }
  );
  tag(PG.ORDERS, { 'o-d-clean': ['energy', -1], 'o-r-border': ['immig', 1], 'o-r-tariff': ['trade', 1] });
  PG.ORDERS.push(
    { id: 'o-d-health', issue: 'health', side: -1, party: 'D', name: 'Extend insurance enrollment periods', risk: .2, fx: { approval: 1, unity: 3, legacy: 2 } },
    { id: 'o-b-health', issue: 'health', side: 0, party: 'B', name: 'Allow drug imports from Canada', risk: .3, fx: { approval: 1.5, legacy: 2 } },
    { id: 'o-r-health', issue: 'health', side: 1, party: 'R', name: 'Allow longer short-term insurance plans', risk: .35, fx: { approval: .5, unity: 4, legacy: 2 } },
    { id: 'o-d-imm', issue: 'immig', side: -1, party: 'D', name: 'Protect long-term residents from removal', risk: .6, fx: { approval: .5, unity: 6, legacy: 3 } },
    { id: 'o-b-imm', issue: 'immig', side: 0, party: 'B', name: 'Hire more immigration judges', risk: .05, fx: { approval: 1, legacy: 2 } },
    { id: 'o-b-energy', issue: 'energy', side: 0, party: 'B', name: 'Set deadlines for permit reviews', risk: .2, fx: { approval: .5, growth: .05, legacy: 2 } },
    { id: 'o-r-energy', issue: 'energy', side: 1, party: 'R', name: 'Open more federal land to drilling', risk: .4, fx: { approval: .5, unity: 5, infl: -.05, legacy: 3 } },
    { id: 'o-d-guns', issue: 'guns', side: -1, party: 'D', name: 'Tighten rules on gun dealers', risk: .5, fx: { approval: .5, unity: 5, legacy: 3 } },
    { id: 'o-r-guns', issue: 'guns', side: 1, party: 'R', name: 'Roll back federal gun dealer rules', risk: .35, fx: { approval: .5, unity: 5, legacy: 3 } },
    { id: 'o-d-abortion', issue: 'abortion', side: -1, party: 'D', name: 'Protect access to abortion medication', risk: .5, fx: { approval: 1, unity: 6, legacy: 3 } },
    { id: 'o-r-abortion', issue: 'abortion', side: 1, party: 'R', name: 'Restrict federal funds for abortion providers', risk: .4, fx: { approval: -.5, unity: 7, legacy: 3 } },
    { id: 'o-b-trade', issue: 'trade', side: -1, party: 'B', name: 'Lower tariffs on allied goods', risk: .2, fx: { approval: .5, infl: -.1, standing: 2, legacy: 2 } },
    { id: 'o-b-foreign', issue: 'foreign', side: -1, party: 'B', name: 'Convene an allied security summit', risk: .02, fx: { approval: .5, standing: 5, legacy: 2 } },
    { id: 'o-r-foreign', issue: 'foreign', side: 1, party: 'B', name: 'Order a review of overseas deployments', risk: .05, fx: { approval: .5, unity: 3, standing: -2, legacy: 2 } }
  );
  // Event choices and opposition bills that touch one of your positions.
  const on = (id, i, issue, side) => { PG.EVENTS.find(e => e.id === id).choices[i].stance = [issue, side]; };
  on('shooting', 0, 'guns', -1); on('inflation', 1, 'trade', -1); on('taiwan', 0, 'foreign', -1); on('ally', 0, 'foreign', -1); on('ally', 2, 'foreign', 1);
  // More general bills and orders, open to a president of that party whatever their positions (B = either party).
  const bill = (id, party, name, desc, own, cross, fiscal, fx) => PG.BILLS.push({ id, party, name, desc, own, cross, fiscal, fx });
  bill('d-wage', 'D', 'Higher Minimum Wage Act', 'Phases in a higher federal minimum wage.', 0.9, 0.06, false, { approval: 2, unity: 6, infl: 0.1, legacy: 8 });
  bill('d-union', 'D', 'Right to Organize Act', 'Makes it easier to form a union.', 0.9, 0.03, false, { approval: 0.5, unity: 7, legacy: 7 });
  bill('d-housing', 'D', 'Affordable Housing Investment Act', 'Builds and repairs lower-cost homes.', 0.94, 0.08, true, { approval: 1.5, unity: 5, growth: 0.1, deficit: 0.4, legacy: 8 });
  bill('r-welfare', 'R', 'Work Requirements Act', 'Adds work rules to benefit programs.', 0.94, 0.05, true, { approval: 0.5, unity: 6, deficit: -0.3, legacy: 6 });
  bill('r-police', 'R', 'Public Safety Act', 'Longer sentences and more money for police.', 0.96, 0.1, false, { approval: 1.5, unity: 5, deficit: 0.1, legacy: 6 });
  bill('r-voterid', 'R', 'Voter Identification Act', 'Requires photo ID in federal elections.', 0.96, 0.03, false, { approval: 1, unity: 6, legacy: 7 });
  bill('b-vets', 'B', 'Veterans’ Health and Benefits Act', 'Expands care and shortens claim times.', 0.96, 0.66, false, { approval: 2, deficit: 0.2, legacy: 5 });
  bill('b-privacy', 'B', 'Online Privacy and Child Safety Act', 'Limits data collection and protects minors.', 0.84, 0.46, false, { approval: 2, legacy: 6 });
  const order = (id, party, name, risk, fx) => PG.ORDERS.push({ id, party, name, risk, fx });
  order('o-d-overtime', 'D', 'Extend overtime pay', 0.45, { approval: 1, unity: 4, infl: 0.05, legacy: 2 });
  order('o-d-lands', 'D', 'Protect new national monuments', 0.2, { approval: 0.3, unity: 4, legacy: 3 });
  order('o-d-rights', 'D', 'Strengthen civil rights enforcement', 0.3, { unity: 5, legacy: 2 });
  order('o-d-fees', 'D', 'Crack down on hidden fees', 0.35, { approval: 1.5, unity: 2, legacy: 2 });
  order('o-d-prisons', 'D', 'Phase out private federal prisons', 0.2, { unity: 4, legacy: 2 });
  order('o-r-hiring', 'R', 'Freeze federal hiring', 0.15, { approval: 0.3, unity: 4, deficit: -0.05, legacy: 2 });
  order('o-r-civil', 'R', 'Make senior officials easier to dismiss', 0.55, { approval: -0.5, unity: 7, legacy: 3 });
  order('o-r-schools', 'R', 'Give states more say over school funds', 0.35, { approval: 0.5, unity: 4, legacy: 2 });
  order('o-r-police', 'R', 'Send surplus equipment to local police', 0.15, { unity: 4, legacy: 2 });
  order('o-r-faith', 'R', 'Expand religious liberty protections', 0.35, { unity: 5, legacy: 2 });
  order('o-b-opioid', 'B', 'Launch a fentanyl task force', 0.05, { approval: 1, legacy: 2 });
  order('o-b-buy', 'B', 'Tighten Buy American rules', 0.1, { approval: 1, infl: 0.03, legacy: 2 });
  order('o-b-ethics', 'B', 'Set stricter ethics rules for appointees', 0.02, { approval: 0.8, scandal: -4, legacy: 2 });
  order('o-b-permits', 'B', 'Speed up federal permits', 0.15, { growth: 0.05, legacy: 2 });
  order('o-b-space', 'B', 'Set a deadline for a crewed Moon base', 0.02, { approval: 0.5, standing: 2, legacy: 3 });
  order('o-b-disaster', 'B', 'Pre-position disaster supplies', 0.02, { approval: 0.7, legacy: 2 });

  // A second-term agenda: bigger, legacy-minded ideas that only appear once you are re-elected.
  const n = [PG.BILLS.length, PG.ORDERS.length];
  bill('d2-care', 'D', 'Child Care Guarantee Act', 'Caps what families pay for child care.', 0.92, 0.05, true, { approval: 2.5, unity: 6, deficit: 0.5, legacy: 14 });
  bill('d2-college', 'D', 'Tuition-Free Community College Act', 'Two years of college or trade school, free.', 0.93, 0.07, true, { approval: 2, unity: 5, deficit: 0.3, legacy: 12 });
  bill('d2-court', 'D', 'Supreme Court Term Limits Act', 'Sets 18-year terms for justices.', 0.88, 0.03, false, { approval: 1, unity: 7, legacy: 14 });
  bill('d2-grid', 'D', 'National Power Grid Act', 'Builds a coast-to-coast clean grid.', 0.92, 0.09, true, { approval: 1, unity: 4, growth: 0.3, deficit: 0.5, legacy: 13 });
  bill('d2-union', 'D', 'Campaign Money Disclosure Act', 'Ends anonymous political spending.', 0.95, 0.04, false, { approval: 1.5, unity: 5, legacy: 9 });
  bill('r2-flat', 'R', 'Permanent Tax Relief Act', 'Makes tax cuts permanent and simpler.', 0.95, 0.03, true, { approval: 1.5, unity: 7, growth: 0.3, deficit: 0.7, legacy: 14 });
  bill('r2-dept', 'R', 'Return Power to the States Act', 'Closes federal offices and sends the money to states.', 0.89, 0.02, false, { approval: 0.5, unity: 8, deficit: -0.3, legacy: 14 });
  bill('r2-budget', 'R', 'Balanced Budget Act', 'Caps spending until the deficit closes.', 0.9, 0.06, true, { approval: -1, unity: 5, deficit: -1.2, growth: -0.1, legacy: 13 });
  bill('r2-lawsuit', 'R', 'Lawsuit Reform Act', 'Limits damages and frivolous claims.', 0.95, 0.06, false, { approval: 0.3, unity: 4, growth: 0.1, legacy: 8 });
  bill('r2-shield', 'R', 'Missile Shield Act', 'Funds a layered national missile defense.', 0.95, 0.15, true, { approval: 1.5, unity: 4, standing: 3, deficit: 0.5, legacy: 11 });
  bill('b2-cancer', 'B', 'Cancer Research Act', 'Doubles funding for cures.', 0.97, 0.6, false, { approval: 2.5, deficit: 0.2, legacy: 10 });
  bill('b2-service', 'B', 'National Service Act', 'Pays young people for a year of service.', 0.86, 0.45, false, { approval: 1.5, deficit: 0.2, legacy: 10 });
  bill('b2-chips', 'B', 'American Manufacturing Act', 'Brings chip and drug factories home.', 0.9, 0.5, false, { approval: 1.5, growth: 0.2, deficit: 0.3, legacy: 9 });
  bill('b2-ethics', 'B', 'Congressional Stock Trading Ban', 'Members of Congress could no longer trade shares.', 0.75, 0.5, false, { approval: 3, unity: -3, legacy: 9 });
  order('o2-d-climate', 'D', 'Declare a climate emergency', 0.65, { approval: -0.5, unity: 7, legacy: 5 });
  order('o2-d-pardon', 'D', 'Pardon low-level drug offenses', 0.02, { approval: 0.5, unity: 5, legacy: 4 });
  order('o2-d-pay', 'D', 'Require pay reports from large employers', 0.4, { approval: 0.8, unity: 4, legacy: 3 });
  order('o2-d-ocean', 'D', 'Create the largest ocean reserve', 0.15, { approval: 0.5, unity: 3, legacy: 5 });
  order('o2-d-merge', 'D', 'Toughen reviews of big mergers', 0.35, { approval: 1, unity: 3, growth: -0.03, legacy: 3 });
  order('o2-r-agency', 'R', 'Move agencies out of Washington', 0.35, { approval: 0.8, unity: 5, legacy: 4 });
  order('o2-r-union', 'R', 'Limit unions in federal offices', 0.45, { unity: 6, legacy: 3 });
  order('o2-r-pardon', 'R', 'Pardon veterans and police in disputed cases', 0.02, { approval: -0.5, unity: 6, legacy: 3 });
  order('o2-r-rules', 'R', 'Repeal two old rules for each new one', 0.25, { unity: 4, growth: 0.05, legacy: 4 });
  order('o2-r-cartel', 'R', 'Label drug cartels as terrorist groups', 0.2, { approval: 1.5, unity: 3, standing: -1, legacy: 3 });
  order('o2-b-files', 'B', 'Open decades of classified files', 0.05, { approval: 1.5, legacy: 4 });
  order('o2-b-ai', 'B', 'Set AI safety rules for federal agencies', 0.1, { approval: 0.8, standing: 1, legacy: 4 });
  order('o2-b-crisisline', 'B', 'Expand veterans’ crisis lines', 0.02, { approval: 1, legacy: 3 });
  order('o2-b-parks', 'B', 'Restore the national parks', 0.02, { approval: 1, deficit: 0.03, legacy: 4 });
  order('o2-b-transition', 'B', 'Set rules for a smooth handover of power', 0.02, { approval: 0.8, legacy: 5 });
  bill('d2-leave', 'D', 'Paid Family Leave Act', 'Twelve weeks of paid leave for new parents.', 0.93, 0.08, true, { approval: 2, unity: 5, deficit: 0.3, legacy: 11 });
  bill('d2-water', 'D', 'Clean Water for All Act', 'Replaces every remaining lead pipe.', 0.96, 0.14, true, { approval: 1.5, unity: 3, deficit: 0.3, legacy: 9 });
  bill('b2-bridge', 'B', 'High-Speed Rail Act', 'Links a dozen city pairs with fast trains.', 0.88, 0.4, false, { approval: 1, growth: 0.1, deficit: 0.4, legacy: 11 });
  bill('b2-alz', 'B', 'Caring for Seniors Act', 'Helps families pay for home care.', 0.92, 0.48, false, { approval: 2, deficit: 0.3, legacy: 9 });
  order('o2-d-banks', 'D', 'Cap bank overdraft fees', 0.4, { approval: 1.5, unity: 2, legacy: 3 });
  order('o2-d-privacy', 'D', 'Limit government purchase of personal data', 0.15, { approval: 0.8, unity: 2, legacy: 3 });
  order('o2-d-tribes', 'D', 'Return public land to tribal nations', 0.25, { unity: 4, legacy: 4 });
  order('o2-d-transit', 'D', 'Move highway money into transit', 0.35, { approval: -0.3, unity: 4, legacy: 3 });
  order('o2-r-drill', 'R', 'Fast-track pipelines and export terminals', 0.3, { unity: 4, infl: -0.05, legacy: 3 });
  order('o2-r-visa', 'R', 'Favor skills in work visas', 0.4, { approval: 0.5, unity: 4, legacy: 3 });
  order('o2-r-build', 'R', 'Require classical design for federal buildings', 0.05, { unity: 3, legacy: 2 });
  order('o2-r-audit', 'R', 'Audit every federal grant', 0.25, { approval: 0.5, unity: 4, deficit: -0.05, legacy: 3 });
  order('o2-r-farm', 'R', 'Ease rules on family farms', 0.2, { approval: 0.5, unity: 4, legacy: 3 });
  order('o2-b-drones', 'B', 'Protect airports and stadiums from drones', 0.05, { approval: 0.8, legacy: 3 });
  order('o2-b-minerals', 'B', 'Stockpile critical minerals', 0.05, { standing: 1, deficit: 0.03, legacy: 3 });
  order('o2-b-scam', 'B', 'Launch a crackdown on phone scams', 0.05, { approval: 1.5, legacy: 3 });
  order('o2-b-forms', 'B', 'Put every federal form online', 0.02, { approval: 1, legacy: 3 });
  order('o2-b-library', 'B', 'Digitize the national archives', 0.02, { approval: 0.3, legacy: 4 });
  [...PG.BILLS.slice(n[0]), ...PG.ORDERS.slice(n[1])].forEach(x => { x.term = 2; });

  // The other party's own proposals, on top of the bills above.
  Object.entries(PG.OPPOSITION_BILLS).forEach(([party, l]) => l.forEach((b, i) => { b.id = `x-${party}-${i}`; b.party = party; }));
  PG.OPPOSITION_BILLS.D[2].stance = ['health', -1];
  PG.OPPOSITION_BILLS.R[0].stance = ['tax', 1]; PG.OPPOSITION_BILLS.R[1].stance = ['energy', 1]; PG.OPPOSITION_BILLS.R[2].stance = ['immig', 1];

  // Fictional senators: names are assigned to each seat, so they stay put until the seat changes party.
  PG.SENATOR_FIRST = 'Adela Bram Corinne Dashiell Edith Fergus Greta Hollis Imani Jonas Keziah Lowell Maren Nestor Odette Percival Quilla Rufus Sunniva Tobias Ursa Vernon Willa Xavier Yolanda Zeb'.split(' ');
  PG.SENATOR_LAST = 'Abernethwaite Birdsong Castellane Dunmarrow Eastlake Fairweather Gildersleeve Hathersage Ironmonger Jessamine Kittredge Larkspur Merriwell Nightengale Oxenford Pemberwick Quillfeather Ravenhall Stillwater Thistlewood Underhay Vandermolen Winterbourne Yarborough-Voss Zellwood Applewhite Brackenridge Coldstream Drinkwater'.split(' ');
  PG.SENATOR_WANTS = ['a bridge replacement', 'a veterans’ hospital', 'harbor dredging', 'rural broadband', 'upgrades to a military base', 'farm disaster aid', 'a research lab', 'more wildfire crews', 'an airport expansion', 'flood defenses', 'a rail line', 'clean water grants'];
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
