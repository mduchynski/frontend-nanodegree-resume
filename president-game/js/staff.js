/* Campaign staff and the chief of staff. Everyone here is invented. Data only; the rules are in engine.js. */
(function (root) {
  const PG = root.PG = root.PG || {};
  // cost and wage are in $M during a primary. A general election is bigger, so both are four times as much there.
  PG.STAFF_SCALE = 4;
  /* fx, all as shares unless noted: ground, rally and media make those moves stronger; ads makes them cheaper; raise adds to
     fundraising; debate adds to the odds of a good answer; attack makes attacks hit harder, both ways; flop is the chance
     that a bold line goes wrong; day = one extra campaign day every third round.
     skill = how often the manager's advice is sound. ego = how badly they take being ignored. bias = what they push when wrong. */
  PG.STAFF = {
    manager: { name: 'Campaign manager', what: 'Recommends moves every round', wants: 'wants you to take their advice', types: {
      friend: { title: 'Old friend', cost: 0, wage: 0, skill: 0.5, ego: 0.5, bias: 'home', fx: {}, text: 'Has never run anything this big. Often wrong, always loyal, and slow to anger.' },
      pro: { title: 'Field veteran', cost: 1.5, wage: 0.2, skill: 0.75, ego: 1, bias: 'small', fx: { ground: 0.15 }, text: 'Field offices and turnout work do 15% more. Good advice most of the time.' },
      star: { title: 'Star consultant', cost: 4, wage: 0.6, skill: 0.88, ego: 1.6, bias: 'big', fx: { raise: 0.15, day: 1 }, text: 'Raises 15% more and finds an extra campaign day every third round. The best advice, and expects you to take it.' }
    } },
    speech: { name: 'Speechwriter', what: 'Shapes rallies, interviews and debates', wants: 'wants rallies, interviews or debate practice', types: {
      graduate: { title: 'Recent graduate', cost: 0, wage: 0, ego: 0.6, fx: {}, text: 'Eager and cheap. Adds nothing special yet.' },
      steady: { title: 'Steady hand', cost: 1, wage: 0.1, ego: 0.9, fx: { rally: 0.1, media: 0.1, debate: 0.04 }, text: 'Rallies and interviews do 10% more, and debate answers land a little more often. No surprises.' },
      bold: { title: 'Showstopper', cost: 2, wage: 0.3, ego: 1.4, fx: { rally: 0.35, media: 0.2, debate: 0.06, flop: 0.12 }, text: 'Rallies do 35% more, interviews 20% more, and debates go better. About one speech in eight goes too far and costs you.' }
    } },
    strategy: { name: 'Strategist', what: 'Runs ads, attacks and the numbers', wants: 'wants ads or attacks', types: {
      volunteer: { title: 'Party volunteer', cost: 0, wage: 0, ego: 0.6, fx: {}, text: 'Books the ads and prints the polls. Adds nothing special.' },
      numbers: { title: 'Numbers person', cost: 1, wage: 0.1, ego: 0.8, fx: { ads: 0.12, aim: 0.1 }, text: 'Ads cost 12% less. Shows what each move is worth in a state, and makes your manager’s advice better.' },
      brawler: { title: 'Brawler', cost: 2, wage: 0.3, ego: 1.3, fx: { ads: 0.05, attack: 0.5 }, text: 'Attacks hit half as hard again, and hurt half as much more when they backfire. Rivals hold bigger grudges.' }
    } }
  };
  PG.STAFF_FIRST = 'Ansel Bettina Caspian Delphine Emeric Fenella Gideon Harriet Ignatius Junia Kester Lavinia Magnus Nerissa Orson Philippa Quentin Rosalind Silas Thea Ulric Verity Wendell Zora'.split(' ');
  PG.STAFF_LAST = 'Ashgrove Bellweather Copperfield Dovetail Emberly Foxworth Greenhalgh Honeycutt Inglenook Jolliffe Kingsnorth Lockridge Mapplebeck Northcott Oakenshaw Pennywhistle Quickley Rosethorn Summerhayes Tattersall Upchurch Waverley Yellowlees'.split(' ');

  /* Chief of staff. start = once, on the first day. fx = every quarter. passed = party unity if this manager is not chosen. */
  PG.CHIEFS = {
    friend: { start: { capital: 8 }, fx: { scandal: -0.3, capital: -0.4 }, passed: -1, text: 'Protects you above all, and is lost in Congress.' },
    pro: { start: { capital: 5 }, fx: { unity: 0.3, approval: 0.05 }, passed: -1, text: 'Knows every party chair in the country and keeps them happy.' },
    star: { start: { capital: 4 }, fx: { approval: 0.25, scandal: 0.3 }, passed: -4, text: 'Never stops campaigning for you. Talks to reporters more than is wise.' },
    insider: { title: 'Capitol Hill insider', start: {}, fx: { capital: 1, approval: -0.05 }, text: 'Twenty years in Congress, and owed a lot of favors.' },
    enforcer: { title: 'Retired admiral', start: {}, fx: { scandal: -0.6, unity: -0.1 }, text: 'Runs a tight ship. Little leaks out, and your party finds the door closed.' },
    mayor: { title: 'Former mayor', start: { unity: 3 }, fx: { approval: 0.1 }, text: 'Practical, well liked and new to Washington.' }
  };
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
