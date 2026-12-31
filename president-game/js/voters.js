/* Voter groups: who they are, where they live, and how they take each decision.
   Every group's approval is the national number plus its own gap, and the gaps always average out to zero.
   So a law's overall effect stays in policy.js, and this file only says who likes it more or less than most. */
(function (root) {
  const PG = (root.PG = root.PG || {});
  // size = weight in the average (people can be in several). gap = usual gap under a Democratic president, reversed for a
  // Republican. states = where they have an outsized say. good and bad = what they do each quarter when happy or angry.
  PG.GROUPS = [
    { id: 'y', name: 'Young voters', size: 16, gap: 6, states: 'UT CO TX GA CA DC AK NV', good: ['Volunteers energize your party', { unity: 1 }], bad: ['Protests divide your party', { unity: -1.5 }] },
    { id: 's', name: 'Seniors', size: 24, gap: -3, states: 'FL ME M1 M2 WV VT PA AZ DE HI MT', good: ['Their calls to Congress help you', { capital: 2 }], bad: ['Their calls to Congress hurt you', { capital: -2 }] },
    { id: 'u', name: 'Union households', size: 16, gap: 5, states: 'MI NY WA HI NV PA OH MN IL NJ WI OR AK', good: ['Labor peace helps growth', { growth: 0.03 }], bad: ['Walkouts slow growth', { growth: -0.05 }] },
    { id: 'o', name: 'Business owners', size: 12, gap: -8, states: 'TX FL UT ID MT WY NH CO', good: ['They hire with confidence', { unemp: -0.03 }], bad: ['They hold off on hiring', { unemp: 0.04 }] },
    { id: 'b', name: 'Suburban voters', size: 50, gap: 1, states: 'GA PA VA NC AZ WI MI NJ N2 MO', good: ['More of the other party votes with you in the House', null], bad: ['Fewer of the other party vote with you in the House', null] },
    { id: 'r', name: 'Rural voters', size: 20, gap: -11, states: 'IA WI ME M2 NC MT ND SD KS WV MS AR KY VT N3', good: ['More of the other party votes with you in the Senate', null], bad: ['Fewer of the other party vote with you in the Senate', null] },
    { id: 'c', name: 'City voters', size: 30, gap: 11, states: 'NV IL NY CA MA DC GA PA AZ N2', good: ['Mayors carry your programs further', { legacy: 0.4 }], bad: ['Mayors drag their feet', { legacy: -0.3 }] },
    { id: 'm', name: 'Military families', size: 14, gap: -7, states: 'VA NC TX AK HI GA CO AZ SC', good: ['Recruiting is up, and allies notice', { standing: 0.6 }], bad: ['Recruiting falls, and allies notice', { standing: -0.6 }] }
  ];
  PG.GROUP_LINE = { happy: 59, angry: 30 };

  // Points each group moves beyond the national effect. Laws, then orders, then choices in a crisis (crisis.stage.choice).
  const T = {
    'd-health': 'y5 u3 c4 o-6 r-2', 'd-climate': 'y7 c4 b1 r-5 o-3 u-2', 'd-tax': 'u4 y3 o-7 b-2', 'd-voting': 'y5 c5 r-4', 'd-guns': 'b4 c4 y2 r-8 m-3', 'd-family': 'y5 b3 u3 o-5 s-2',
    'r-tax': 'o9 b2 u-4 y-3 c-3', 'r-energy': 'r6 o4 u2 y-7 c-4', 'r-spend': 'o6 r1 s-5 c-4 u-3 m-2', 'r-border': 'r6 s3 m3 y-6 c-6', 'r-school': 'b2 r2 u-6 c-2', 'r-reg': 'o8 r3 y-3 u-4',
    'b-infra': 'u5 c3 r3 o3', 'b-permit': 'o5 u3 r2 y-4', 'b-drugs': 's8 u1 o-3', 'b-ai': 'b3 o-2 u2 y1', 'b-imm': 'c4 y4 o3 r-6 m-2', 'b-ss': 's-9 y5 o2 u-4', 'b-taxcode': 'o4 b3',
    'r-health': 'o5 r2 y-2 c-3 s-1', 'd-imm': 'y6 c6 r-7 s-2 m-3', 'b-crisis': 'b3 c2 r-3', 'r-guns': 'r8 m4 b-4 c-6 y-3', 'd-abortion': 'y7 c5 b3 r-7 s-2', 'b-abortion': 'b3 y1 r1', 'r-abortion': 'r8 s2 y-8 b-4 c-6',
    'd-trade': 'o5 c2 u-6 r2', 'b-trade': 'u4 m2 o2', 'r-trade': 'u5 r2 o-5 y-2 c-3', 'd-foreign': 'm4 c2 r-3', 'b-foreign': 'm5 u2 y-3', 'r-foreign': 'r3 y2 m-6 s1',
    'd-wage': 'y6 c4 u5 o-6 r-1', 'd-union': 'u10 y2 o-7', 'd-housing': 'y5 c6 b-3 r-2', 'r-welfare': 'o4 r3 s2 y-5 c-5', 'r-police': 's4 b3 m3 y-6 c-3', 'r-voterid': 's3 r4 y-5 c-5', 'b-vets': 'm6 s2', 'b-privacy': 'b5 s2 y-2 o-3',
    'd2-care': 'y6 b4 s-3 o-4', 'd2-college': 'y8 c2 s-3 o-2', 'd2-court': 'y5 c3 r-5 s-2', 'd2-grid': 'y4 u4 o1 r-4', 'd2-union': 'y4 b2 o-5', 'd2-leave': 'y5 u4 b2 o-6', 'd2-water': 'c5 y2 r2 o-3',
    'r2-flat': 'o8 b2 y-4 u-4 c-3', 'r2-dept': 'r5 o3 c-5 y-3 u-2', 'r2-budget': 'o4 r2 s-7 c-4 m-3', 'r2-lawsuit': 'o7 u-4 y-2', 'r2-shield': 'm5 s2 y-5',
    'b2-cancer': 's6 b1', 'b2-service': 'y4 m2 s1', 'b2-chips': 'u4 o4 r1', 'b2-ethics': 'b2 y3 r1', 'b2-bridge': 'c6 y4 u3 r-5', 'b2-alz': 's9 b1 y-3',
    'x-D-0': 'y6 c4 u5 o-8', 'x-D-1': 'b2 y2 m-3', 'x-D-2': 'y3 c4 s1 o-4', 'x-R-0': 'o9 b2 u-4 y-3', 'x-R-1': 'o5 r5 y-7 c-4', 'x-R-2': 'r6 s3 m3 y-6 c-6',

    'o-d-clean': 'y4 c2 r-4 o-3', 'o-d-labor': 'u5 o-4', 'o-d-debt': 'y8 s-3 u-3 o-2', 'o-r-border': 'r4 s2 y-4 c-4', 'o-r-dereg': 'o5 r1 y-2 u-2', 'o-r-tariff': 'u4 r-2 o-4', 'o-b-cyber': 'm2 o1', 'o-b-vets': 'm4',
    'o-d-health': 'y2 c2 o-2', 'o-b-health': 's5 o-2', 'o-r-health': 'o3 y-1 s-1', 'o-d-imm': 'c4 y4 r-5', 'o-b-imm': 'b2 r1', 'o-b-energy': 'o3 u1 y-2', 'o-r-energy': 'r4 o3 y-5 c-2', 'o-d-guns': 'c3 b2 r-5 m-2', 'o-r-guns': 'r5 m2 b-3 c-4',
    'o-d-abortion': 'y4 c3 b2 r-5', 'o-r-abortion': 'r5 s1 y-5 c-4 b-2', 'o-b-trade': 'o3 r2 u-4', 'o-b-foreign': 'm3', 'o-r-foreign': 'y2 r2 m-3', 'o-d-overtime': 'u4 y3 o-6', 'o-d-lands': 'y3 c2 r-5', 'o-d-rights': 'c4 y3 r-2 o-1',
    'o-d-fees': 'y2 s2 b1 o-3', 'o-d-prisons': 'y3 c2 r-3', 'o-r-hiring': 'o2 r2 u-4 m-2 c-2', 'o-r-civil': 'r3 o1 u-5 c-3 m-1', 'o-r-schools': 'r2 b1 u-3', 'o-r-police': 's2 m2 y-4 c-3', 'o-r-faith': 'r4 s2 y-3 c-3', 'o-b-opioid': 'r3 s1',
    'o-b-buy': 'u5 r2 o-2', 'o-b-ethics': 'b2', 'o-b-permits': 'o4 r1', 'o-b-space': 'y2 m1', 'o-b-disaster': 's2 r1',
    'o2-d-climate': 'y7 c3 r-6 o-4 u-2', 'o2-d-pardon': 'y5 c4 s-3 m-2 r-2', 'o2-d-pay': 'y3 b2 o-5', 'o2-d-ocean': 'y3 c1 r-2', 'o2-d-merge': 'y2 u2 r1 o-2', 'o2-r-agency': 'r5 c-5 u-3', 'o2-r-union': 'o4 u-9', 'o2-r-pardon': 'm3 r3 y-4 c-5',
    'o2-r-rules': 'o6 y-3 u-2', 'o2-r-cartel': 'r3 m3 s2 y-3', 'o2-b-files': 'y2 r1', 'o2-b-ai': 'b2', 'o2-b-crisisline': 'm3 y1', 'o2-b-parks': 'y2 r2 b1', 'o2-b-transition': 'b2', 'o2-d-banks': 'y4 c2 o-2', 'o2-d-privacy': 'y3 s-1 m-1',
    'o2-d-tribes': 'y3 r-3', 'o2-d-transit': 'c6 y3 r-6 b-2', 'o2-r-drill': 'r4 o3 u2 y-5', 'o2-r-visa': 'o3 b1 y-2', 'o2-r-build': 's2 y-1 c-1', 'o2-r-audit': 'o2 r1 c-3', 'o2-r-farm': 'r6 y-1 c-1', 'o2-b-drones': 'm2 b1', 'o2-b-minerals': 'm2 o1',
    'o2-b-scam': 's6', 'o2-b-forms': 'o3 y1 s-2', 'o2-b-library': 'y1 s1',

    'h-storm.start.2': 'r2 s-2 c-2', 'h-storm.stranded.0': 'm2', 'h-storm.relief.1': 'y2 c1 r-2', 'h-storm.relief.2': 'o2 s-2 r-2',
    'h-slump.start.0': 'u4 y3 c3 o-2', 'h-slump.start.2': 'o4 u-5 y-3', 'h-slump.deeper.0': 'u8 o-3 r-1', 'h-slump.deeper.1': 'o4 u2 s-3', 'h-slump.deeper.2': 'u-9 o3', 'h-slump.rebound.0': 'u3 y3 o-2', 'h-slump.rebound.2': 'o4 s1 u-4 y-3',
    'h-bank.start.0': 'o4 s2 y-3 r-1', 'h-bank.start.2': 'y1 r2 o-6', 'h-bank.panic.0': 'o5 s2 y-4 r-4', 'h-bank.panic.1': 'y3 u2 o-5', 'h-bank.blame.0': 'y3 u3 r2 o-4', 'h-bank.blame.1': 'y3 c2 o-5', 'h-bank.blame.2': 'o6 y-4 u-4 r-2',
    'h-strike.start.1': 'o5 r2 u-8', 'h-strike.shortage.0': 'r2 o2 u-3', 'h-strike.shortage.1': 'u9 y2 o-7', 'h-strike.shortage.2': 'o6 r1 u-8', 'h-strike.wildcat.0': 'u6 o-3', 'h-strike.wildcat.1': 'o6 r2 u-10 y-2', 'h-strike.terms.0': 'u2 o2', 'h-strike.terms.1': 'u5 o1',
    'h-outbreak.start.0': 's3 c1', 'h-outbreak.start.1': 's3 r2 c-7', 'h-outbreak.start.2': 'o2 s-4', 'h-outbreak.surge.0': 's5 c3 r-6 o-5', 'h-outbreak.surge.1': 'r5 o4 s-5 c-3', 'h-outbreak.vaccine.2': 's2 y-1',
    'h-grid.dark.0': 'm2', 'h-grid.culprit.0': 'm4 y-2', 'h-grid.culprit.1': 'u4 o1',
    'inflation.0': 'o2 s2 y-3 u-2', 'inflation.1': 'r2 s2 y-1', 'inflation.2': 'y2 u1', 'shooting.0': 'b3 c3 r-3', 'shooting.2': 'b1', 'court.1': 'y3 c2 r-3', 'court.2': 'y1', 'ally.0': 'm3 r-2', 'ally.2': 'y2 r1 m-4', 'boom.1': 'u4 y2', 'boom.2': 'o3 s2 y-2',
    'strait.strike.0': 'm-3', 'strait.war.0': 'm-5 y-4', 'strait.siege.2': 'm-5', 'baltic.start.0': 'm-1 y-2', 'baltic.brink.2': 'm-5 y2', 'baltic.clash.2': 'm-4 y2', 'raid.start.0': 'm3', 'embassy.start.0': 'm3', 'outbreak.start.2': 'r3 s2 c-4 o-2', 'outbreak.home.1': 's2 c-7'
  };
  PG.TILT = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Object.fromEntries(v.split(' ').map(x => [x[0], +x.slice(1)]))]));
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
