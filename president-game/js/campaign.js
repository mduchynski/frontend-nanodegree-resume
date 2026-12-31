/* Attacks from opponents, the midterm campaign and the vice president's jobs. Data only; the rules are in engine.js.
   Attacks are only ever about positions, promises and results in this game. Real people are never given a scandal or a quote. */
(function (root) {
  const PG = root.PG = root.PG || {};
  // For candidates the player made up. Real people are never described this way.
  PG.ROOKIE = {
    governor: 'They say running one state is no preparation for running the country.', senator: 'They say you have spent years in the Senate and have little to show for it.',
    business: 'They say you know how to run a company, and nothing about government.', general: 'They say you can give orders, but have never had to win a vote.', organizer: 'They say you know how to protest, and not how to govern.'
  };
  /* fx = every quarter. good and flop happen now and then. fit = backgrounds that suit the job. */
  PG.VP_JOBS = {
    congress: { name: 'Work with Congress', told: 'working with Congress', text: 'Counts votes and calms nerves on Capitol Hill.', fx: { capital: 0.8 }, good: { capital: 6, unity: 1 }, flop: { capital: -5, unity: -2 }, fit: ['senator'], win: 'They talked a dozen holdouts round.', lose: 'A round of talks they led went nowhere, and votes slipped away.' },
    states: { name: 'Work with the states', told: 'working with the states', text: 'Handles disasters, the border and thousands of worried mayors.', fx: { approval: 0.15 }, good: { approval: 1.5 }, flop: { approval: -1.8 }, fit: ['governor'], win: 'Governors of both parties thanked them.', lose: 'A relief effort they led ran into delays.' },
    abroad: { name: 'Represent you abroad', told: 'representing the country abroad', text: 'Goes to the meetings you cannot.', fx: { standing: 0.4 }, good: { standing: 4, legacy: 0.5 }, flop: { standing: -4, approval: -0.5 }, fit: ['general'], win: 'A stalled agreement started moving again.', lose: 'An ally walked out of the meeting.' },
    economy: { name: 'Lead on the economy', told: 'leading on the economy', text: 'Sells your plans to business and unions.', fx: { growth: 0.02 }, good: { growth: 0.2, approval: 0.7 }, flop: { approval: -1.2 }, fit: ['business'], win: 'Two big employers announced new plants.', lose: 'Business and unions both turned their plan down.' },
    party: { name: 'Rally the party', told: 'rallying the party', text: 'Speaks at every dinner in the country.', fx: { unity: 0.4 }, good: { unity: 4 }, flop: { unity: -4, approval: -0.4 }, fit: ['organizer'], win: 'Volunteers signed up in every state.', lose: 'A speech aimed at one wing upset the other.' }
  };
  PG.REGIONS = { NE: 'Northeast', S: 'South', MW: 'Midwest', W: 'West' };
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
