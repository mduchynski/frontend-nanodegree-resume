// All tunable content lives here. Edit freely: the engine reads it, never hard-codes it.
export const GAME = {
  title: 'Greenlight: Movie Mogul',
  awards: 'The Aurelia Awards', // fictional on purpose: "Oscar" and "Academy Awards" are trademarks
  awardShort: 'Aurelia',
  startYear: 2027,
  campaignYears: 20,
};

// size: audience pull. intl: overseas box office per domestic dollar. fx: how much budget it needs.
// crit/award: critic and awards bias. fun: audience-score bias.
export const GENRES = {
  action:    { name: 'Action',    size: 1.1, intl: 1.45, fx: 1.25, crit: -3, award: -8, fun: 4 },
  adventure: { name: 'Adventure', size: 1.13, intl: 1.45, fx: 1.3,  crit: 0,  award: -4, fun: 4 },
  scifi:     { name: 'Sci-fi',    size: 1.1,  intl: 1.4, fx: 1.35, crit: 1,  award: -1, fun: 2 },
  fantasy:   { name: 'Fantasy',   size: 1.1,  intl: 1.4, fx: 1.35, crit: 0,  award: -2, fun: 3 },
  animation: { name: 'Animation', size: 1.08, intl: 1.25, fx: 1.1,  crit: 3,  award: -5, fun: 5 },
  horror:    { name: 'Horror',    size: 1.0, intl: 0.85, fx: 0.6,  crit: -4, award: -9, fun: -3 },
  comedy:    { name: 'Comedy',    size: 1.04, intl: 0.7, fx: 0.7,  crit: -2, award: -6, fun: 3 },
  romance:   { name: 'Romance',   size: 0.9,  intl: 0.8, fx: 0.65, crit: 0,  award: 0,  fun: 2 },
  thriller:  { name: 'Thriller',  size: 1.0,  intl: 1.0, fx: 0.8,  crit: 1,  award: 1,  fun: 0 },
  drama:     { name: 'Drama',     size: 0.85, intl: 0.85, fx: 0.7,  crit: 4,  award: 8,  fun: 0 },
  western:   { name: 'Western',   size: 0.98, intl: 0.85, fx: 0.8,  crit: 3,  award: 3,  fun: 0 },
  musical:   { name: 'Musical',   size: 1.02, intl: 0.95, fx: 0.9,  crit: 1,  award: 3,  fun: 3 },
};
export const SCALES = {
  1: { name: 'Indie',       budget: 9,   pull: 0.8, weeks: [3, 6, 6] },
  2: { name: 'Mid-budget',  budget: 36,  pull: 1.7, weeks: [4, 9, 9] },
  3: { name: 'Blockbuster', budget: 120, pull: 3.6, weeks: [6, 13, 14] },
};

// cost: $M per shoot week for a mid-budget crew. scene: which backdrop the painter uses.
export const LOCATIONS = [
  { id: 'backlot',  name: 'Your backlot',      cost: 0.10, look: 48, risk: 0.02, scene: 'stage',    good: ['comedy', 'musical', 'animation', 'horror'], bad: ['western', 'adventure'], note: 'Cheap and controlled. No weather days.' },
  { id: 'vancouver',name: 'Vancouver',         cost: 0.16, look: 60, risk: 0.08, scene: 'forest',   good: ['scifi', 'thriller', 'horror', 'action'], bad: ['western'], credit: 0.12, note: 'Returns 12% of the production budget as a tax credit.' },
  { id: 'newyork',  name: 'New York City',     cost: 0.55, look: 76, risk: 0.08, scene: 'city',     good: ['drama', 'romance', 'comedy', 'thriller', 'musical'], bad: ['fantasy', 'western'], note: 'Every street is a set. Permits are pricey.' },
  { id: 'tokyo',    name: 'Tokyo',             cost: 0.60, look: 82, risk: 0.07, scene: 'neon',     good: ['scifi', 'action', 'thriller', 'animation'], bad: ['western', 'fantasy'], note: 'Neon, rain and scale.' },
  { id: 'paris',    name: 'Paris',             cost: 0.50, look: 80, risk: 0.07, scene: 'paris',    good: ['romance', 'musical', 'drama', 'comedy'], bad: ['western', 'scifi'], note: 'Falls in love with the camera.' },
  { id: 'prague',   name: 'Prague',            cost: 0.26, look: 74, risk: 0.07, scene: 'castle',   good: ['fantasy', 'horror', 'drama', 'thriller'], bad: ['western', 'comedy'], credit: 0.08, note: 'Gothic stone at a fair price. 8% tax credit.' },
  { id: 'iceland',  name: 'Iceland',           cost: 0.52, look: 90, risk: 0.20, scene: 'ice',      good: ['scifi', 'fantasy', 'adventure'], bad: ['comedy', 'musical'], note: 'Looks like another planet. Weather is brutal.' },
  { id: 'nz',       name: 'New Zealand',       cost: 0.58, look: 92, risk: 0.13, scene: 'mountain', good: ['fantasy', 'adventure', 'action', 'western'], bad: ['musical', 'horror'], note: 'Epic scenery in every direction.' },
  { id: 'morocco',  name: 'Morocco',           cost: 0.34, look: 84, risk: 0.13, scene: 'desert',   good: ['adventure', 'action', 'western', 'scifi'], bad: ['comedy', 'animation'], note: 'Endless dunes, extreme heat.' },
  { id: 'utah',     name: 'Monument country',  cost: 0.28, look: 80, risk: 0.09, scene: 'mesa',     good: ['western', 'drama', 'adventure'], bad: ['musical', 'romance', 'animation'], note: 'The home of the western.' },
  { id: 'caribbean',name: 'Caribbean',         cost: 0.48, look: 83, risk: 0.18, scene: 'sea',      good: ['adventure', 'romance', 'comedy', 'action'], bad: ['western'], note: 'Blue water. Mind hurricane season.' },
];

export const TRAITS = {
  none:       { name: '' , note: '' },
  perfection: { name: 'Perfectionist', note: 'Better films, longer shoots' },
  workhorse:  { name: 'Workhorse', note: 'Shoots finish sooner' },
  bankable:   { name: 'Bankable', note: 'Extra pull at the box office' },
  difficult:  { name: 'Difficult', note: 'Gifted, but trouble on set' },
  darling:    { name: 'Critics’ darling', note: 'Reviews run warmer' },
  crowd:      { name: 'Crowd-pleaser', note: 'Audiences score higher' },
  thrifty:    { name: 'Thrifty', note: 'Budget goes 10% further' },
};

export const RIVALS = [
  { name: 'Multiversal',    color: '#5aa9e6', taste: ['action', 'adventure', 'scifi'],     size: 1.0, craft: 60, scales: [2, 4, 3], style: { poach: 2, bid: 1, date: 2 }, about: 'Has the deepest pockets in town. Goes after your stars and your opening weekends.' },
  { name: 'Wanderer Bros.',  color: '#e0a458', taste: ['fantasy', 'action', 'comedy'],      size: 0.95, craft: 58, scales: [2, 5, 3], style: { poach: 1, bid: 1, date: 4 }, about: 'Loves a fight. Likes to drop its films on your opening weekend.' },
  { name: 'Metro Golden Bear',       color: '#c490e4', taste: ['animation', 'musical', 'fantasy'],  size: 1.0, craft: 66, scales: [2, 4, 3], style: { poach: 3, bid: 2, date: 1 }, about: 'Collects talent. Watches who you make famous, then calls their agent.' },
  { name: 'Colombard Pictures',color: '#7bd389', taste: ['thriller', 'drama', 'romance'],     size: 0.8, craft: 64, scales: [3, 5, 1], style: { poach: 2, bid: 3, date: 1 }, about: 'Reads everything. Bids hard for good scripts.' },
  { name: 'Bingeworks',   color: '#ef798a', taste: ['horror', 'thriller', 'scifi'],      size: 0.6, craft: 57, scales: [6, 3, 0], style: { poach: 1, bid: 2, date: 2 }, about: 'Cheap and quick. Snaps up scripts and slips into busy weeks.' },
  { name: 'B25',    color: '#f3de8a', taste: ['drama', 'western', 'romance'],      size: 0.5, craft: 73, scales: [7, 3, 0], style: { poach: 1, bid: 4, date: 0 }, about: 'Chases awards. Will outbid you for a great script, but avoids a box office fight.' },
];

export const FACILITIES = {
  stages:    { name: 'Soundstages',     cost: [12, 30, 70], up: 0.05, note: ['2 films at once', '3 films at once', '4 films at once', '6 films at once'] },
  writers:   { name: 'Writers’ bungalow', cost: [4, 12, 30], up: 0.03, note: ['Rough script quality estimates', 'Closer estimates, better drafts', 'Precise estimates, stronger drafts', 'Near-exact estimates, best drafts'] },
  vfx:       { name: 'Effects house',   cost: [10, 28, 60], up: 0.05, note: ['Outsourced effects', '+4 production value', '+8 production value', '+12 production value'] },
  marketing: { name: 'Marketing tower', cost: [6, 18, 45],  up: 0.04, note: ['Agency campaigns', 'Marketing works 12% harder', 'Marketing works 24% harder', 'Marketing works 36% harder'] },
  screening: { name: 'Screening theater', cost: [3, 9, 22], up: 0.02, note: ['Test screenings at full price', 'Test screenings at half price', 'Accurate tests, better reshoots', 'Awards campaigns 50% stronger too'] },
};

export const ANGLES = {
  star:      { name: 'Sell the stars', note: 'Best with famous leads' },
  spectacle: { name: 'Sell the spectacle', note: 'Best with high production value' },
  story:     { name: 'Sell the story', note: 'Best with a strong script' },
  viral:     { name: 'Go viral', note: 'A gamble: huge or crickets' },
};
export const ROLLOUT = {
  limited: { name: 'Limited', theaters: 600,  cap: 12,   fee: 0.5, note: 'Cheap to run. Good for prestige films that build on reviews.' },
  wide:    { name: 'Wide',    theaters: 3000, cap: 130, fee: 1.5,   note: 'The standard national release.' },
  mega:    { name: 'Saturation', theaters: 4300, cap: 330, fee: 9, note: 'Every screen in the country. Only for true event films.' },
};

export const EVENTS = [
  { id: 'injury', stage: 'shoot', text: '{lead} is injured during a stunt on {title}.', a: { label: 'Shut down for 3 weeks', weeks: 3, cost: 0.05 }, b: { label: 'Use a double and keep rolling', q: -4 } },
  { id: 'weather', stage: 'shoot', outdoor: true, text: 'Storms wash out the {title} set in {loc}.', a: { label: 'Wait it out', weeks: 2, cost: 0.04 }, b: { label: 'Rewrite the scenes for indoors', q: -3 } },
  { id: 'vision', stage: 'shoot', text: '{dir} wants more money for one breathtaking sequence in {title}.', a: { label: 'Approve it', cost: 0.12, q: 5 }, b: { label: 'Hold the line', q: -1 } },
  { id: 'feud', stage: 'shoot', text: '{lead} and {dir} have stopped speaking on the set of {title}.', a: { label: 'Back the director', q: 1, weeks: 1 }, b: { label: 'Back the star', q: -2, star: 4 } },
  { id: 'improv', stage: 'shoot', text: '{second} keeps improvising, and the crew can’t stop laughing.', a: { label: 'Keep it in', gamble: 6 }, b: { label: 'Stick to the script', q: 0 } },
  { id: 'leak', stage: 'post', text: 'Footage of {title} leaks online.', a: { label: 'Lean in and release a teaser', cost: 0.02, hype: 10 }, b: { label: 'Send the lawyers', hype: -4 } },
  { id: 'score', stage: 'post', text: 'A legendary composer offers to score {title}.', a: { label: 'Hire them', cost: 0.07, q: 4 }, b: { label: 'Stay with the current score', q: 0 } },
  { id: 'cut', stage: 'post', text: '{dir} delivers a three-hour cut of {title}.', a: { label: 'Trust the director', gamble: 7 }, b: { label: 'Trim it to two hours', q: 1, weeks: 1 } },
  { id: 'fx', stage: 'post', text: 'The effects shots on {title} look unfinished.', a: { label: 'Pay for another pass', cost: 0.08, weeks: 2, q: 2 }, b: { label: 'Nobody will notice', q: -5 } },
  { id: 'brand', stage: 'pre', text: 'A soda company will pay to appear in {title}.', a: { label: 'Take the money', cost: -0.08, q: -2 }, b: { label: 'Turn it down', q: 0 } },
  { id: 'table', stage: 'pre', text: 'The table read for {title} falls flat in the third act.', a: { label: 'Bring in a script doctor', cost: 0.05, q: 4 }, b: { label: 'Fix it on the day', gamble: 4 } },
];

export const OUTLETS = ['The Daily Reel', 'Cinephile Weekly', 'The Metropolitan Post', 'Popcorn Report', 'Screen & Sound', 'The Evening Ledger', 'Aisle Seat', 'Frame by Frame'];
export const QUOTES = {
  high: { script: 'A script this sharp comes along once in a decade.', dir: '{dir} directs with absolute command.', cast: '{lead} gives the performance of the year.', pv: 'Every frame is worth the ticket price.', loc: '{loc} has never looked like this on screen.', any: 'I walked out and bought a ticket for the next show.' },
  good: { script: 'Smart, well built and surprisingly moving.', dir: '{dir} keeps the whole thing humming.', cast: '{lead} and {second} are great together.', pv: 'Handsome, polished entertainment.', loc: 'Worth seeing for {loc} alone.', any: 'A very good time at the movies.' },
  mid:  { script: 'There is a better film hiding inside this script.', dir: '{dir} never quite finds the tone.', cast: '{lead} works hard to hold it together.', pv: 'Looks fine. That is about all it does.', loc: 'Nice scenery. Shame about the plot.', any: 'You will have forgotten it by the parking lot.' },
  low:  { script: 'I have read parking tickets with better dialogue.', dir: '{dir} appears to have been elsewhere.', cast: 'Even {lead} looks ready to leave.', pv: 'Did they run out of money, or ideas?', loc: 'Someone should apologize to {loc}.', any: 'Two hours I will never get back.' },
};

export const FIRST = {
  f: 'Amara Beatrix Celeste Dalia Elodie Freya Greta Hana Imani Jolene Keiko Lucia Maren Nadia Odessa Priya Quinn Rosalind Saoirse Tamsin Uma Valentina Wren Ximena Yara Zadie Ingrid Marisol Noor Philippa Simone Thandiwe'.split(' '),
  m: 'Adrian Bastian Caspian Dmitri Elias Fionn Gideon Hiroshi Idris Jasper Kofi Leander Mateo Nikolai Omar Pascal Quentin Rafael Soren Tobias Ulises Viktor Wendell Xavier Yusuf Zane Anders Cormac Emeka Lorenzo Ravi Teo'.split(' '),
};
export const LAST = 'Abernathy Alvarado Ashdown Baptiste Bellweather Castellane Chakrabarti Coldwater Delacroix Drummond Eastlake Fairbourne Fontaine Galloway Hashimoto Hawksworth Iwu Jankowski Kingsolver Kowalczyk Lindqvist Lockhart Marchetti Mbeki Montclair Nakagawa Oduya Okonjo Pemberton Quintero Ravenscroft Rosenthal Sandoval Silverlake Sorensen Tanaka Thackeray Underhill Vance Vasquez Villanueva Whitlock Wolfe Yamazaki Yoon Zaleski Zimmer Achterberg Bramwell Carrow Dunmore Esparza'.split(' ');

// {a} {b} pick from the genre lists below
export const TITLES = {
  action:    { a: 'Iron Burning Final Broken Velocity Midnight Kill Steel Zero Rogue'.split(' '), b: 'Protocol Horizon Reckoning Vendetta Overdrive Fury Extraction Strike Hour Directive'.split(' '), p: ['{a} {b}', '{a} {b}', 'The {b} Protocol', 'Maximum {b}'] },
  adventure: { a: 'Lost Emerald Forgotten Sunken Golden Hidden Last Crimson Wandering Ivory'.split(' '), b: 'Compass Temple Expedition Island Crown Atlas River Kingdom Voyage Idol'.split(' '), p: ['The {a} {b}', 'The {a} {b}', 'Beyond the {a} {b}', '{b} of the {a} Sun'] },
  scifi:     { a: 'Quantum Silent Distant Orbital Hollow Synthetic Event Neon Parallel Stellar'.split(' '), b: 'Horizon Signal Colony Eclipse Machine Genesis Drift Paradox Array Dawn'.split(' '), p: ['{a} {b}', '{a} {b}', 'The {b} Paradox', '{b} Nine'] },
  fantasy:   { a: 'Ember Silver Shadow Thorn Winter Raven Storm Moon Elder Glass'.split(' '), b: 'Throne Witch Dragon Oath Kingdom Blade Gate Prophecy Crown Forest'.split(' '), p: ['The {a} {b}', '{a} & {b}', 'The {b} of {a}', '{b} of the {a} King'] },
  animation: { a: 'Tiny Super Pickle Fuzzy Captain Bumble Cosmic Noodle Marvin Sprocket'.split(' '), b: 'Penguins Robot Dragon Wishes Garage Monsters Hedgehog Balloon Bakery Submarine'.split(' '), p: ['{a} {b}', '{a} and the {b}', 'The {a} {b}', 'Oh, {b}!'] },
  horror:    { a: 'Pale Crooked Whispering Hollow Red Black Starving Buried Silent Rotting'.split(' '), b: 'House Orchard Basement Lullaby Harvest Mirror Children Well Attic Season'.split(' '), p: ['The {a} {b}', 'The {a} {b}', 'Don’t Open the {b}', '{b} After Dark'] },
  comedy:    { a: 'Totally Almost Accidentally Barely Mostly Professionally'.split(' '), b: 'Married Famous Retired Royal Grounded Loaded Haunted Divorced Vegan Employed'.split(' '), p: ['{a} {b}', '{a} {b}', 'The {b} Weekend', 'My Ex Is {b}'] },
  romance:   { a: 'Summer September Paris Midnight Letters Autumn Seaside Sunday'.split(' '), b: 'Hearts Promise Goodbye Kisses Rain Encore Waltz Stranger'.split(' '), p: ['{a} {b}', 'The Last {a} {b}', 'Before the {b}', 'One {a} {b}'] },
  thriller:  { a: 'Cold Double Blind Glass Dead Quiet Second Perfect'.split(' '), b: 'Witness Alibi Motive Trespass Suspect Confession Tenant Passenger'.split(' '), p: ['{a} {b}', 'The {b}', 'The {a} {b}', 'No {b}'] },
  drama:     { a: 'Blue Ordinary Quiet Northern Unfinished Common Long Tender'.split(' '), b: 'Grace Winter Fathers Harbor Mercy Daughters Distance Country'.split(' '), p: ['{a} {b}', 'The {a} {b}', 'A {a} {b}', '{b} in {a}'] },
  western:   { a: 'Dusty Bitter Lonesome Copper Dead Widow’s Rattlesnake High'.split(' '), b: 'Creek Gulch Ridge Trail Canyon Justice Junction Spur'.split(' '), p: ['{a} {b}', 'Last Train to {a} {b}', 'The {b} Gang', 'Blood on {a} {b}'] },
  musical:   { a: 'Velvet Dancing Golden Electric Broadway Starlight Cabaret Swing'.split(' '), b: 'Rhapsody Encore Serenade Nights Spotlight Tango Lights Overture'.split(' '), p: ['{a} {b}', '{b}!', 'The {a} {b}', 'All That {b}'] },
};
export const SUBTITLES = ['Resurrection', 'The Next Chapter', 'Homecoming', 'Rising', 'The Long Night', 'Origins', 'Reborn', 'Legacy', 'Endgame Road', 'Unbound', 'The Return', 'Aftermath'];

const heroes = {
  action: ['a disgraced bodyguard', 'a retired getaway driver', 'an ex-commando'], adventure: ['a reckless cartographer', 'a rival treasure hunter', 'a museum night guard'],
  scifi: ['a stranded engineer', 'the last radio operator on Earth', 'a memory detective'], fantasy: ['an exiled princess', 'a blacksmith’s apprentice', 'a witch with no magic'],
  animation: ['a nervous little robot', 'a penguin who hates the cold', 'an overconfident hamster'], horror: ['a grieving family', 'a night-shift nurse', 'a reclusive caretaker'],
  comedy: ['a hopeless wedding planner', 'an unemployed magician', 'a fake doctor'], romance: ['a jaded travel writer', 'a heartbroken baker', 'a widowed pianist'],
  thriller: ['a sleepless prosecutor', 'a hotel night clerk', 'a forensic accountant'], drama: ['a small-town teacher', 'an estranged daughter', 'an aging boxer'],
  western: ['a wanted schoolteacher', 'a one-eyed marshal', 'a widow with a rifle'], musical: ['a washed-up crooner', 'a chorus girl with a secret', 'a subway busker'],
};
const plots = {
  action: ['has one night to cross a hostile city', 'must rescue a sworn enemy', 'steals the wrong briefcase'], adventure: ['follows a map that redraws itself', 'races a storm to a city that should not exist', 'wakes something under the sand'],
  scifi: ['receives a distress call from the future', 'discovers the colony is not alone', 'finds the ship has been rewriting history'], fantasy: ['must bargain with the last dragon', 'inherits a cursed crown', 'opens a door that was sealed for a reason'],
  animation: ['has to save the neighborhood before bedtime', 'accidentally becomes a national hero', 'sets off to find where the balloons go'], horror: ['moves into a house that remembers', 'hears knocking from beneath the floor', 'learns why the town never sleeps'],
  comedy: ['has 48 hours to fake a perfect life', 'gets elected mayor by mistake', 'takes the worst road trip in history'], romance: ['falls for the one person leaving town', 'keeps meeting the same stranger every ten years', 'answers a letter meant for someone else'],
  thriller: ['realizes the star witness is lying', 'finds a familiar name on the list', 'is framed by someone who knows everything'], drama: ['returns home for one last summer', 'has to forgive the unforgivable', 'keeps a promise that costs everything'],
  western: ['rides into a town with no law left', 'has until sundown to settle a debt', 'guards a prisoner everyone wants dead'], musical: ['gets one last shot at opening night', 'falls in love in three-four time', 'saves a crumbling theater one song at a time'],
};
export const LOGLINES = { heroes, plots };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Multi-film deals with actors and directors.
export const TALENT = {
  films: { 2: 1, 3: 0.95, 4: 0.9 }, // films in the deal: share of today's fee they lock in at
  bonus: 0.15,    // signing bonus, as a share of every fee in the deal
  years: 1,       // a deal lasts one year plus this many years per film
  max: 8,         // deals you can hold at once
  sequel: 1.3,    // what returning stars charge for a sequel without a deal
};

// How hard rivals push back, once your first film is out. Chances are per week.
export const FIGHT = {
  level: { easy: 0.6, normal: 1, hard: 1.4 },
  poach: 0.035, poachGap: 26, poachWeeks: 130, counter: 1.2, // counter: extra you pay to keep someone
  bid: 0.07, bidGap: 8, bidWeeks: 3, bidPrice: 1.35,
  date: 0.35, dateGap: 20, // chance that a release you booked gets challenged, and the weeks between clashes
};

export const DEALS = {
  max: 3,          // regulators stop you owning more than this many rivals
  gap: 78,         // weeks between deals
  earliest: 104,   // nobody sells to a studio younger than this
  prestige: 25,    // or to one nobody respects
  resale: 0.3,     // share of the price you get back by selling a folded studio's lot
};

/* ---------- a changing industry ---------- */
// demand: ticket sales. fees: what talent asks. stream: what streamers pay. home: home and streaming income.
// size: ticket sales by film size. hold: what a strike stops ('shoot' or 'write'). weeks: how long it lasts.
export const SHIFTS = [
  { id: 'stream', name: 'Streaming boom', weeks: [45, 75], demand: 0.88, stream: 1.45, home: 1.35, rumor: 'Streaming services are raising fortunes to spend on films.', text: 'Audiences are staying home. Fewer people buy tickets, but streamers will pay a lot for a finished film.' },
  { id: 'actors', name: 'Actors’ strike', weeks: [8, 15], hold: 'shoot', rumor: 'Talks between actors and the studios are going badly.', text: 'No film can start shooting. Films already shooting carry on. Films that are waiting don’t cost you anything until it ends.' },
  { id: 'writers', name: 'Writers’ strike', weeks: [8, 15], hold: 'write', rumor: 'Writers are voting on whether to strike.', text: 'You can’t hire writers, and scripts being written are on hold. You can still buy finished scripts.' },
  { id: 'recession', name: 'Recession', weeks: [35, 60], demand: 0.85, fees: 0.82, stream: 0.9, rumor: 'Economists are warning of a recession.', text: 'People are watching their money. Ticket sales are down, but talent is cheaper to hire.' },
  { id: 'golden', name: 'Moviegoing boom', weeks: [35, 55], demand: 1.14, fees: 1.15, rumor: 'Theaters are reporting their best weekends in years.', text: 'Everyone is going to the movies. Ticket sales are up, and so are the fees talent asks for.' },
  { id: 'premium', name: 'Big-screen craze', weeks: [35, 55], size: [0, 0.9, 1, 1.18], rumor: 'Theaters are fitting giant new screens.', text: 'Audiences want spectacle. Blockbusters sell more tickets, and indie films get squeezed out.' },
];
export const CRAZE = { up: 1.3, down: 0.86, weeks: [30, 50], after: 26 };

/* ---------- streaming ---------- */
export const STREAM = {
  buyer: 4,            // the rival (counting from 0) that buys films: Bingeworks
  other: 'Couchside',  // who buys them if you own that rival
  sameDay: 0.62,       // ticket sales left when a film streams the day it opens
  sameDayFee: 0.45,    // share of the full offer you get for that
  tired: 0.12, tiredWeeks: 26, // each recent sale lowers the next offer
  launch: 400, needFilms: 8, needPrestige: 30, // to open your own service
  fixed: 2.2, perSub: 0.02, price: 0.1, // $M a week: running it, serving a million subscribers, and what a million pay
};

/* ---------- creative choices ---------- */
// q: overall quality. crit / fun: critics and audience score. size: how many people can see it. brand: helps a sequel.
export const CHOICES = {
  tone: { name: 'Tone', opts: {
    crowd:   { name: 'Crowd-pleasing', note: 'Audiences like it more, critics a little less.', fun: 4, crit: -2 },
    dark:    { name: 'Dark and serious', note: 'Critics like it more, audiences less.', crit: 4, fun: -3, fits: ['horror', 'thriller', 'drama', 'western', 'scifi'], clash: ['animation', 'comedy', 'romance', 'musical'] },
    funny:   { name: 'Light and funny', note: 'Audiences like it more.', fun: 3, crit: -1, fits: ['comedy', 'animation', 'adventure', 'romance', 'musical', 'action'], clash: ['horror', 'drama', 'thriller'] },
    strange: { name: 'Strange and personal', note: 'A gamble: critics will love it or hate it.', fun: -1, gamble: 'crit' },
  } },
  rating: { name: 'Age rating', opts: {
    all:   { name: 'All ages', note: 'The biggest possible audience.', size: 1.1, fits: ['animation', 'musical'], clash: ['horror', 'thriller', 'western'] },
    teen:  { name: 'Teens and up', note: 'The safe middle.', size: 1 },
    adult: { name: 'Adults only', note: 'Critics like it more. A smaller audience.', size: 0.86, crit: 3, fits: ['horror', 'thriller', 'drama', 'western'], clash: ['animation', 'musical', 'adventure'] },
  } },
  ending: { name: 'Ending', opts: {
    happy: { name: 'Happy ending', note: 'Audiences like it more, critics a little less.', fun: 4, crit: -2 },
    sad:   { name: 'Heartbreaking', note: 'Critics like it more, audiences less.', crit: 5, fun: -4 },
    twist: { name: 'A big twist', note: 'A gamble: everyone will love it or feel cheated.', gamble: 'both' },
    open:  { name: 'Leave it open', note: 'A little less satisfying, but a sequel gets more pull.', fun: -2, crit: -1, brand: 12 },
  } },
};
export const FOLLOW = 0.5, OVERRULE = 0.5; // quality gained or lost by backing or overruling your director
export const CHOICE_QUOTES = {
  dark: ['The darkness is earned, and it lingers.', 'So grim I needed a walk afterwards.'], funny: ['I haven’t laughed this hard in months.', 'The jokes arrive on time and leave no trace.'],
  crowd: ['It knows exactly what the audience wants.', 'It wants to be liked, badly.'], strange: ['Like nothing else in theaters. A vision.', 'I have no idea what I just watched.'],
  happy: ['I left the theater smiling.', 'The happy ending feels bolted on.'], sad: ['That ending broke me.', 'The misery is laid on with a shovel.'], twist: ['You will not see the ending coming.', 'The twist ruins everything before it.'], open: ['Those last seconds! When is the next one?', 'It doesn’t end. It just stops.'],
};

/* ---------- stars' lives and shared universes ---------- */
export const LIFE = {
  chance: 0.04, gap: 14, feudWeeks: 156, feudCost: 5, // feudCost: quality lost by casting two people who can't stand each other
  bond: 0.03,       // discount per point of loyalty, up to 5 points
  raise: 1.7,       // stars on a deal ask for more once they're worth this many times their fee
  sulk: 8,          // skill lost while a refused star is unhappy
  mild: 'is stuck in a storm of bad publicity', // used for people from the player's names file, who may be real
  scandals: ['is all over the tabloids after a wild night out', 'has been caught in a very public affair', 'insulted fans in a leaked recording', 'walked out of a live interview', 'is being sued by a former assistant'],
};
export const UNIVERSE = { strength: 40, heat: 40, budget: 1.35, gap: 104, maxPull: 165 };

/* ---------- test screenings ---------- */
// cost: $M per step of film size, halved by your own theater. off: how far the score can miss. notes: complaints you get back.
export const SCREENINGS = {
  small: { name: 'Small preview', cost: 0.2, off: 6, notes: 1, note: 'One rough score and the biggest complaint.' },
  full: { name: 'Full test audience', cost: 0.6, off: 2.5, notes: 3, note: 'A reliable score and three complaints.' },
};
// share: price as a share of the film's budget. Fixes happen together, so you wait for the slowest one.
export const NOTES = {
  script: { love: 'They were hooked by the story.', hate: 'People got lost in the middle.', fix: 'Rewrite and reshoot two scenes', share: 0.07, weeks: 3 },
  dir: { love: 'Nobody looked away for a second.', hate: 'It drags. Several people checked the time.', fix: 'Tighten the edit', share: 0.03, weeks: 2 },
  cast: { love: 'They would watch this cast in anything.', hate: 'The performances left them cold.', fix: 'Reshoot the key performances', share: 0.06, weeks: 3 },
  pv: { love: 'They gasped at how good it looks.', hate: 'It looks unfinished.', fix: 'Redo the weakest shots', share: 0.06, weeks: 3 },
  loc: { love: 'They want to visit the place.', hate: 'The setting never feels real.', fix: 'Film extra scenery', share: 0.03, weeks: 2 },
  ending: { love: 'They clapped at the ending.', hate: 'They hated the ending.', fix: 'Shoot a new ending', share: 0.05, weeks: 3 },
};

/* ---------- awards night ---------- */
export const GALA = {
  host: ['Welcome to the longest night in show business.', 'Tonight we celebrate art, craft and very good lighting.', 'Please keep speeches short. The bar closes at midnight.', 'Somebody in this room is about to thank their dentist.'],
  speech: { picture: ['Everyone said not to make this film. Thank you for not listening either.', 'This belongs to every person who worked a night shift on it.'], director: ['I asked for one more take four hundred times. This one is for the crew.', 'I still think the second act is too long.'], script: ['I had a speech, but I cut it. Rewriting is everything.', 'To every writer staring at a blank page: keep staring.'], effects: ['None of it was real. All of it was work.', 'We haven’t seen daylight since spring. Thank you.'], any: ['I didn’t prepare anything, because I didn’t think this would happen.', 'Thank you. I’m going to need a minute.', 'My mother always said to keep it short, so thank you.'] },
  plain: 'Thank you. This means a great deal.', // for people from the player's names file, who may be real
  upset: 'The room gasps. Almost nobody picked that one.', mine: 'Your table is on its feet.', lost: 'Your table claps politely.', other: ['The band strikes up.', 'A long walk to the stage, and a longer hug.', 'The orchestra is already hinting at the time.'],
};

/* ---------- the four parts in every film ---------- */
// In billing order. pay: share of the usual fee. weight: share of the cast's quality. award: the category it competes in.
export const ROLES = [
  { name: 'Lead actor', look: 'm', pay: 1, weight: 0.32, award: 'actor' },
  { name: 'Lead actress', look: 'f', pay: 1, weight: 0.32, award: 'actress' },
  { name: 'Supporting actor', look: 'm', pay: 0.5, weight: 0.18, award: 'supactor' },
  { name: 'Supporting actress', look: 'f', pay: 0.5, weight: 0.18, award: 'supactress' },
];
export const OLD_ROLES = ['Lead', 'Co-lead', 'Supporting']; // films made before the four parts existed
export const ACTORS = 120; // performers in a new game
