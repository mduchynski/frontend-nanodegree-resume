/* Crises at home, laws that backfire, the leaders of Congress, and debates. Pure data.
   Everyone named here is invented. Loaded after world.js and platform.js. */
(function (root) {
  const PG = (root.PG = root.PG || {});

  /* ---------- crises at home ----------
     Same format as the foreign ones in world.js: a choice is certain (then) or a gamble (odds, win, lose). */
  const go = (label, skill, odds, win, lose, fx, stance) => ({ label, skill, odds, win, lose, fx, stance });
  const sure = (label, text, fx, next, now) => ({ label, then: { text, next, now }, fx });
  const r = (text, fx, next, now) => ({ text, fx, next, now });
  // A choice that needs both chambers.
  const vote = (label, own, cross, rule, win, lose) => ({ label, vote: { own, cross, rule }, win, lose });
  PG.CRISES.push(
    { id: 'h-storm', home: true, head: ['Gulf Coast begins to rebuild', 'Gulf Coast left behind'], title: 'Hurricane on the Gulf Coast', stages: {
      start: { text: 'A Category 5 hurricane will reach the Gulf Coast in two days. Four million people are in its path, and two governors disagree about whether to order everyone out.', choices: [
        go('Press for a full evacuation', 'security', 0.6, r('The roads held, and most people got out in time.', { approval: 3, legacy: 3 }, 'relief'), r('Highways jammed, and thousands were caught in their cars.', { approval: -4 }, 'stranded', true), { capital: -4 }),
        go('Send troops and supplies ahead of the storm', 'security', 0.55, r('Boats and generators were waiting when the wind dropped.', { approval: 3, legacy: 3 }, 'relief'), r('The supplies were parked in a town that flooded.', { approval: -4 }, 'stranded', true), { deficit: 0.05 }),
        sure('Leave the decision to the governors', 'One state emptied its coast. The other waited too long.', { capital: 4, approval: -2 }, 'stranded')] },
      stranded: { fx: { approval: -2, growth: -0.1 }, text: 'Tens of thousands of people are stranded, a hospital has lost power, and the pictures lead every broadcast.', choices: [
        go('Put the military in charge of the rescue', 'security', 0.62, r('Helicopters cleared the rooftops in three days.', { approval: 4, legacy: 5 }, 'relief'), r('Crews and local police got in each other’s way for a week.', { approval: -4, legacy: -3 }, 'relief')),
        go('Fire the emergency director and take over', null, 0.5, r('The new team turned it around, and people noticed.', { approval: 3, legacy: 3 }, 'relief'), r('It looked like blame-shifting in the middle of a disaster.', { approval: -4, scandal: 4 }, 'relief')),
        sure('Ask charities and other states to fill the gap', 'Help arrived slowly, mostly from strangers.', { approval: -3, legacy: -3 }, 'relief')] },
      relief: { text: 'The water is gone. So are 90,000 homes. The coast wants to know whether it will be rebuilt, and how.', choices: [
        vote('Ask Congress for a $60 billion rebuilding bill', 0.97, 0.6, 'normal', r('The bill passed, and construction crews are everywhere.', { approval: 4, deficit: 0.3, growth: 0.1, legacy: 8 }), r('The bill died, and the coast felt forgotten.', { approval: -4, legacy: -4 })),
        go('Rebuild, but only to tougher standards', null, 0.55, r('It cost more, and the next storm did far less damage.', { approval: 2, legacy: 9, deficit: 0.1 }), r('Families waited years for permits.', { approval: -4, legacy: -2 })),
        sure('Fund repairs from existing accounts', 'The basics were fixed. Many people never came back.', { approval: -1, legacy: 2 })] } } },

    { id: 'h-slump', home: true, head: ['Economy turns the corner', 'Recovery falters'], title: 'The economy is shrinking', stages: {
      start: { fx: { growth: -1.6, unemp: 0.5 }, text: 'Two quarters of falling output make it official. Carmakers are cutting shifts, and stores are closing early.', choices: [
        vote('Send Congress a large stimulus', 0.93, 0.18, 'normal', r('Checks went out within a month.', { growth: 1.3, unemp: -0.3, deficit: 1.1, approval: 3, legacy: 5 }, 'rebound'), r('Congress voted it down, and markets fell again.', { approval: -4, growth: -0.4 }, 'deeper', true)),
        go('Speed up spending already approved', 'treasury', 0.55, r('The money moved faster than anyone expected.', { growth: 0.8, deficit: 0.3, approval: 1, legacy: 3 }, 'rebound'), r('It was too little to notice.', { growth: 0.1, approval: -2 }, 'deeper')),
        sure('Let the market find its floor', 'You said recessions end by themselves. Voters were not reassured.', { approval: -4, infl: -0.4, capital: 4 }, 'deeper')] },
      deeper: { fx: { growth: -0.6, unemp: 0.6, approval: -2 }, text: 'Unemployment is still climbing. Two automakers say they will run out of cash this quarter, with 400,000 jobs behind them.', choices: [
        go('Rescue the automakers with strict terms', 'treasury', 0.58, r('Both companies survived and paid most of it back.', { growth: 0.9, unemp: -0.4, deficit: 0.3, approval: 3, legacy: 8 }, 'rebound'), r('One closed anyway, after taking the money.', { approval: -5, deficit: 0.4, legacy: -4 }, 'rebound'), { unity: -2 }),
        vote('Ask Congress for a payroll tax holiday', 0.88, 0.34, 'normal', r('Paychecks grew overnight, and so did spending.', { growth: 1, unemp: -0.3, deficit: 0.8, approval: 3, legacy: 4 }, 'rebound'), r('The bill stalled while layoffs mounted.', { approval: -4, unemp: 0.3 }, 'rebound')),
        sure('Let them go bankrupt', 'The plants closed, and whole towns with them.', { unemp: 0.7, growth: -0.4, approval: -5, deficit: -0.1, legacy: -5 }, 'rebound')] },
      rebound: { text: 'Growth is back above zero, but it is fragile. Your advisers are split on what to do next.', choices: [
        go('Keep the support flowing for another year', 'treasury', 0.55, r('Hiring picked up in every region.', { growth: 0.7, unemp: -0.5, deficit: 0.4, approval: 3, legacy: 6 }), r('Prices took off instead.', { infl: 1.2, deficit: 0.4, approval: -4 })),
        sure('Wind the support down slowly', 'The recovery was dull and steady.', { growth: 0.3, unemp: -0.2, approval: 1, legacy: 4 }),
        sure('Turn to cutting the deficit', 'Lenders cheered. Job seekers did not.', { deficit: -0.6, growth: -0.4, approval: -2, legacy: 2 })] } } },

    { id: 'h-bank', home: true, head: ['Banks steady after panic', 'Bank crisis leaves scars'], title: 'A major bank fails', stages: {
      start: { fx: { growth: -0.4 }, text: 'The country’s ninth-largest bank ran out of cash this afternoon. Lines are forming outside three others, and Asian markets open in five hours.', choices: [
        go('Guarantee every deposit tonight', 'treasury', 0.65, r('The lines were gone by morning.', { approval: 2, deficit: 0.2, legacy: 4 }, 'blame'), r('The guarantee was not believed, and two more banks fell.', { approval: -3, deficit: 0.3 }, 'panic', true), { unity: -2 }),
        go('Push the biggest banks to buy the weak ones', 'treasury', 0.5, r('A deal was signed at 4 a.m., with no public money.', { approval: 3, legacy: 6, capital: -3 }, 'blame'), r('The buyers walked away at midnight.', { approval: -3 }, 'panic', true)),
        sure('Cover only what the law insures', 'Small savers were safe. Thousands of businesses could not make payroll.', { approval: -3, growth: -0.5, unemp: 0.3 }, 'panic')] },
      panic: { fx: { growth: -0.8, unemp: 0.3, approval: -2 }, text: 'Credit has frozen. Companies cannot borrow to pay staff, and the Treasury says it has about a week.', choices: [
        vote('Ask Congress for a $500 billion rescue fund', 0.8, 0.42, 'normal', r('It passed on the second try, and lending restarted.', { growth: 0.8, deficit: 0.7, approval: -1, legacy: 9 }, 'blame'), r('The vote failed, and markets had their worst day in decades.', { growth: -1, unemp: 0.6, approval: -6, legacy: -6 }, 'blame')),
        go('Take over the failing banks for a while', 'treasury', 0.52, r('The banks were cleaned up and sold at a small profit.', { growth: 0.7, approval: 2, legacy: 10 }, 'blame'), r('The government turned out to be a poor banker.', { growth: -0.4, deficit: 0.6, approval: -5, legacy: -4 }, 'blame'), { unity: -4 }),
        sure('Leave it to the Federal Reserve', 'It held, just. The recovery will be slow.', { growth: -0.3, approval: -3, legacy: -2 }, 'blame')] },
      blame: { text: 'The panic is over. The executives who caused it are due their bonuses on Friday.', choices: [
        go('Prosecute the people responsible', 'justice', 0.45, r('Three chief executives were convicted.', { approval: 5, legacy: 6, unity: 2 }), r('Every case fell apart in court.', { approval: -4, legacy: -2 })),
        vote('Send Congress tough new banking rules', 0.92, 0.22, 'normal', r('The rules passed. Banks grumbled and got safer.', { approval: 3, growth: -0.1, legacy: 10 }), r('Lobbyists killed it in committee.', { approval: -2 })),
        sure('Call for calm and move on', 'Markets were grateful. Voters were furious.', { growth: 0.3, approval: -3, scandal: 3 })] } } },

    { id: 'h-strike', home: true, head: ['Trains and ports back to work', 'Strike ends in bitterness'], title: 'Rail and port workers walk out', stages: {
      start: { fx: { growth: -0.3, infl: 0.2 }, text: 'Rail and dock workers have stopped work across the country. Shelves will start to empty in nine days.', choices: [
        go('Bring both sides to the White House', null, 0.5, r('They were still talking at dawn, which was progress.', { approval: 3, capital: -4 }, 'terms'), r('Both sides stormed out in front of the cameras.', { approval: -2 }, 'shortage')),
        vote('Ask Congress to impose a contract', 0.72, 0.5, 'normal', r('Congress ordered them back to work.', { growth: 0.2, approval: 1, unity: -4, legacy: 3 }, 'wildcat'), r('Congress would not touch it.', { approval: -3, unity: -3 }, 'shortage')),
        sure('Stay out of it', 'You said it was between them. The trains stayed parked.', { capital: 4, approval: -2 }, 'shortage')] },
      shortage: { fx: { infl: 0.5, growth: -0.4, approval: -2 }, text: 'Insulin and baby formula are running short in eleven states. Farmers are dumping milk.', choices: [
        go('Use soldiers to move essential goods', 'security', 0.55, r('Convoys kept hospitals supplied and bought time.', { approval: 3, legacy: 3 }, 'terms'), r('Soldiers and strikers clashed at a freight yard.', { approval: -5, legacy: -4 }, 'terms'), { unity: -2 }),
        go('Take the workers’ side in public', null, 0.52, r('The companies folded within a week.', { approval: 3, unity: 3, infl: 0.2, legacy: 5 }), r('The companies dug in and blamed you for the empty shelves.', { approval: -4 }, 'terms')),
        go('Take the companies to court', 'justice', 0.5, r('A judge ordered a sixty-day return to work.', { approval: 1, growth: 0.3, legacy: 2 }, 'terms'), r('The judge refused, and the strike spread.', { approval: -4, growth: -0.3 }, 'terms'))] },
      wildcat: { text: 'The order is law, but a third of the workforce has not come back. Crews in other industries are walking out in sympathy.', choices: [
        go('Offer paid sick leave to end it', null, 0.62, r('It was what they had wanted all along.', { approval: 3, legacy: 5, deficit: 0.05 }), r('Congress refused to pay for it, and the trains ran late for a year.', { approval: -3, growth: -0.2 }), { capital: -6 }),
        go('Fire anyone who stays out', 'justice', 0.42, r('Most returned within days. Unions will not forget it.', { approval: 2, unity: -4, growth: 0.3, legacy: 4 }), r('There was no one trained to replace them.', { approval: -6, growth: -0.6, infl: 0.4, legacy: -6 }))] },
      terms: { text: 'The two sides are close. Pay is settled, and the fight is now over schedules and machines that replace jobs.', choices: [
        go('Hold out for a deal both sides can defend', null, 0.55, r('It was signed in the Rose Garden, with real smiles.', { approval: 4, growth: 0.3, legacy: 8 }), r('The deal fell through, and a weaker one followed months later.', { approval: -3, growth: -0.2 })),
        sure('Pay for part of the raise with public money', 'Everyone signed. Every other union took note.', { approval: 1, deficit: 0.2, infl: 0.3, growth: 0.3, legacy: 3 }),
        sure('Settle for a one-year truce', 'The trains are running. The argument is only postponed.', { growth: 0.2, legacy: 1 })] } } },

    { id: 'h-outbreak', home: true, head: ['Virus in retreat', 'Virus response falls short'], title: 'A new virus spreads', stages: {
      start: { text: 'Hospitals in four cities report the same severe flu. It is a new strain, and the current vaccine does nothing against it.', choices: [
        go('Tell the country everything at once', null, 0.6, r('People were alarmed, then careful.', { approval: 3, growth: -0.2 }, 'vaccine'), r('Panic buying emptied pharmacies in hours.', { approval: -3, growth: -0.4 }, 'surge')),
        go('Seal off the four cities', 'security', 0.45, r('The spread slowed enough to buy a month.', { approval: 1, growth: -0.4, legacy: 4 }, 'vaccine'), r('It had already escaped, and the cities were furious.', { approval: -5, growth: -0.5 }, 'surge')),
        sure('Wait for better data', 'The data arrived with the second wave.', { approval: -1, growth: 0.1 }, 'surge')] },
      surge: { fx: { approval: -3, growth: -0.7, unemp: 0.4 }, text: 'Cases are doubling every five days. Governors want ventilators, schools want instructions, and your own party is divided.', choices: [
        go('Set one national plan and enforce it', 'security', 0.52, r('Cases peaked and fell within weeks.', { approval: 3, growth: -0.2, legacy: 7 }, 'vaccine'), r('Half the governors ignored it.', { approval: -4, unity: -4 }, 'vaccine')),
        sure('Let each state decide', 'Some states did well. Others ran out of beds.', { approval: -2, capital: 3, legacy: -3, growth: 0.2 }, 'vaccine')] },
      vaccine: { text: 'Three laboratories have a vaccine that seems to work. Full testing would take eight more months.', choices: [
        go('Start making all three now, before testing ends', 'treasury', 0.6, r('Two of the three worked, and shots began in the spring.', { approval: 6, growth: 0.7, deficit: 0.3, legacy: 14 }), r('The front-runner failed its trial, and billions were wasted.', { approval: -4, deficit: 0.4, legacy: -3 })),
        sure('Finish every test first', 'It was slow and safe, and people trusted it.', { approval: 1, growth: 0.2, legacy: 5 }),
        go('Approve the most promising one early', null, 0.4, r('The gamble paid off, months ahead of the world.', { approval: 6, growth: 0.8, standing: 4, legacy: 12 }), r('Side effects forced a recall.', { approval: -8, scandal: 6, legacy: -10 }))] } } },

    { id: 'h-grid', home: true, head: ['Power restored, for good', 'Lights on, questions remain'], title: 'The power goes out', stages: {
      start: { fx: { growth: -0.2 }, text: 'Thirty million people from Ohio to New York have lost power. Engineers say someone broke into the control systems.', choices: [
        go('Cut the whole network off and restart it by hand', 'security', 0.58, r('The lights came back region by region over two nights.', { approval: 3, legacy: 4 }, 'culprit'), r('The restart failed and took down two more states.', { approval: -4, growth: -0.4 }, 'dark', true)),
        go('Keep it quiet while the hackers are traced', 'justice', 0.42, r('They were found before they knew you were looking.', { approval: 1, legacy: 5 }, 'culprit'), r('A reporter had the story by morning.', { approval: -4, scandal: 7 }, 'dark')),
        sure('Pay the ransom they are asking for', 'The power came back in an hour. The bill was not only money.', { approval: -2, standing: -4, scandal: 3 }, 'culprit')] },
      dark: { fx: { approval: -2, growth: -0.4 }, text: 'It is the sixth day without power, and the temperature is below freezing. Hospitals are on their last fuel.', choices: [
        go('Fly in generators from military bases', 'defense', 0.65, r('No hospital went dark.', { approval: 4, legacy: 4 }, 'culprit'), r('The generators arrived without fuel.', { approval: -4, legacy: -3 }, 'culprit')),
        go('Order power shared from neighboring states', null, 0.55, r('Rolling cuts kept everyone just warm enough.', { approval: 2, legacy: 3 }, 'culprit'), r('Governors refused, and the case went to court.', { approval: -4 }, 'culprit'), { capital: -5 })] },
      culprit: { text: 'The trail leads to a criminal gang, and the gang’s hosts are a foreign intelligence service.', choices: [
        go('Name the country and hit back in kind', 'defense', 0.5, r('Their systems went down for a day. The message was received.', { approval: 4, standing: 5, legacy: 8 }), r('They answered with a second attack.', { approval: -5, standing: -4, growth: -0.4 })),
        vote('Ask Congress to pay for rebuilding the grid', 0.93, 0.44, 'normal', r('It is the biggest upgrade to the network in fifty years.', { approval: 3, growth: 0.2, deficit: 0.3, legacy: 11 }), r('The bill stalled once the lights were back on.', { approval: -2, legacy: -1 })),
        sure('Quietly tighten security', 'Few people noticed. The next attempt failed.', { legacy: 5, approval: -1 })] } } }
  );

  /* ---------- laws that go wrong ---------- by issue, or for any other law */
  PG.BACKFIRE = {
    tax: ['is costing more than planned', 'Accountants have found a loophole in the new tax law the size of a small country.'],
    health: ['is off to a rough start', 'Premiums have jumped in nine states, and the sign-up website keeps crashing.'],
    immig: ['is stuck in the courts', 'Case files are piled to the ceiling, and families have been separated by mistake.'],
    energy: ['is pushing up bills', 'Power prices rose sharply this winter, and voters are blaming your law.'],
    guns: ['has a paperwork problem', 'A backlog is delaying thousands of lawful sales, and a case that should have been caught was missed.'],
    abortion: ['is causing confusion', 'Hospitals say they do not know what the law allows, and a patient’s story is on every channel.'],
    trade: ['is hurting exporters', 'Farmers and factories say the new trade rules have cost them their best customers.'],
    foreign: ['has a waste problem', 'Auditors cannot account for two billion dollars spent under the new law.'],
    any: ['is not working as planned', 'Costs are up, deadlines have slipped, and the inspector general has written a harsh report.']
  };

  /* ---------- leaders of Congress ---------- all invented
     style decides how they start out and what moves them. */
  PG.STYLES = {
    dealer: { name: 'Dealmaker', desc: 'Respects a kept promise and hates a broken one.', start: 6, dinner: 1, promise: 1.3, threat: -0.05 },
    fighter: { name: 'Fighter', desc: 'Slow to warm up, and pushes back hard when pushed.', start: -6, dinner: 0.7, promise: 1, threat: -0.15 },
    keeper: { name: 'Guardian of the rules', desc: 'Cares about process. Dislikes shortcuts such as reconciliation.', start: 0, dinner: 1, promise: 1, threat: 0 },
    star: { name: 'Media star', desc: 'Loves an invitation, and worries about bad headlines.', start: 0, dinner: 1.5, promise: 0.8, threat: 0.15 }
  };
  PG.LEADERS = {
    house: {
      D: [['Rosalind Achterby', 'IL', 'dealer'], ['Marcus Delacourt-Hayes', 'GA', 'star'], ['Teodora Villaseca', 'CA', 'fighter']],
      R: [['Dale Hargreave-Stitt', 'TN', 'fighter'], ['Lorna Pettibrook', 'OH', 'dealer'], ['Wade Carrothers-Bell', 'TX', 'star']]
    },
    senate: {
      D: [['Miriam Castellane', 'NM', 'keeper'], ['Walter Lindqvist-Shaw', 'MN', 'dealer'], ['Ignatius Farraday', 'MA', 'fighter']],
      R: [['Tully Boonewright', 'KY', 'keeper'], ['Judith Kesslering', 'IA', 'dealer'], ['Harlan Stovepike', 'SC', 'fighter']]
    }
  };
  PG.LEADER_TITLE = { house: 'Speaker of the House', senate: 'Senate majority leader' };

  /* Visits from a leader. side: own or opp. rel changes how that leader feels about you. {L} is their name. */
  PG.LEADER_EVENTS = [
    { id: 'fund', side: 'own', title: '{L} wants help back home', text: '{L} is asking you to headline fundraisers for members in tight races. It would take most of a week.', choices: [
      { label: 'Do every event', fx: { approval: -1, unity: 3 }, rel: 10 }, { label: 'Do one, and send the vice president to the rest', fx: { unity: 1 }, rel: 2 }, { label: 'Say you are too busy', fx: { approval: 0.5 }, rel: -9 }] },
    { id: 'judge', side: 'own', title: '{L} has a name for you', text: '{L} wants a longtime friend made a federal judge. The friend is qualified, barely.', choices: [
      { label: 'Appoint the friend', fx: { scandal: 5 }, rel: 11 }, { label: 'Offer an ambassador’s post instead', fx: { standing: -1.5 }, rel: 4 }, { label: 'Refuse', fx: { approval: 0.5 }, rel: -8 }] },
    { id: 'revolt', side: 'own', title: 'A revolt against {L}', text: 'A group of members wants to replace {L}, and both sides are asking where you stand.', choices: [
      { label: 'Back {L} in public', fx: { unity: -3, capital: -5 }, rel: 14 }, { label: 'Stay out of it', fx: {}, rel: -6 }, { label: 'Quietly help the rebels', fx: { unity: 3, capital: 6 }, rel: -20 }] },
    { id: 'credit', side: 'any', title: '{L} wants the credit', text: 'Good jobs numbers are out. {L} is planning a tour to claim them, and expects you not to argue.', choices: [
      { label: 'Share the stage', fx: { approval: 0.5 }, rel: 7 }, { label: 'Claim the numbers yourself', fx: { approval: 2 }, rel: -8 }] },
    { id: 'probe', side: 'opp', title: '{L} opens an investigation', text: '{L} has asked for ten years of White House emails. Your lawyers say most of it is a fishing trip.', choices: [
      { label: 'Hand over everything', fx: { approval: 0.5, capital: -4 }, rel: 6, risk: { p: 0.35, fx: { scandal: 9, approval: -1.5 }, text: 'They found something embarrassing.' } }, { label: 'Fight it in court', fx: { scandal: 4, unity: 2 }, rel: -8 }, { label: 'Offer a private briefing', fx: { capital: -6 }, rel: 2 }] },
    { id: 'golf', side: 'opp', title: 'An invitation from {L}', text: '{L} suggests a quiet weekend with no staff and no press. Your own party will not like it if it gets out.', choices: [
      { label: 'Go', fx: { unity: -2 }, rel: 12, risk: { p: 0.3, fx: { unity: -4 }, text: 'A photo leaked, and your own side was furious.' } }, { label: 'Suggest a phone call', fx: {}, rel: 2 }, { label: 'Turn it down in public', fx: { unity: 3 }, rel: -11 }] },
    { id: 'insult', side: 'opp', title: '{L} calls you a failure', text: '{L} went on television and called your presidency a failure. Reporters are waiting on the lawn.', choices: [
      { label: 'Hit back twice as hard', fx: { unity: 4, approval: -1 }, rel: -12 }, { label: 'Laugh it off', fx: { approval: 1, unity: -1 }, rel: 2 }, { label: 'Call them privately and clear the air', fx: { capital: -4 }, rel: 9 }] }
  ];

  /* ---------- debates ----------
     Your rival makes a move on each question, and one kind of reply suits it best. */
  PG.MOVES = {
    attack: { text: '{O} goes straight at your record on {I}.', tip: 'Facts take the sting out of an attack.', beat: 'detail' },
    dodge: { text: '{O} talks around the question on {I} without answering it.', tip: 'A dodge leaves them open to a challenge.', beat: 'attack' },
    wonk: { text: '{O} gives a long, technical answer on {I}, and the room drifts.', tip: 'After a lecture, people want something human.', beat: 'story' }
  };
  PG.REPLIES = {
    story: { label: 'Tell a story about real people', odds: 0.52, win: 1.1, lose: -0.7, good: 'The hall went quiet, then applauded.', bad: 'It sounded rehearsed.' },
    detail: { label: 'Walk through your plan', odds: 0.4, win: 1.2, lose: -0.6, prep: 0.08, good: 'You had the numbers, and they checked out.', bad: 'You mixed up two figures, and the moderator noticed.' },
    attack: { label: 'Go after their record', odds: 0.43, win: 1.7, lose: -1.5, good: 'It landed, and your rival had no reply.', bad: 'It came across as mean, and the crowd groaned.' },
    safe: { label: 'Give a short, safe answer', odds: 0.78, win: 0.35, lose: -0.4, good: 'It was solid and forgettable.', bad: 'The silence afterwards said it all.' }
  };
  PG.CLOSINGS = {
    script: { label: 'Stick to the closing you practiced', odds: 0.75, win: 0.5, lose: -0.4, prep: 0.03, good: 'It was clean and confident.', bad: 'You lost your place halfway through.' },
    heart: { label: 'Put the notes down and speak from the heart', odds: 0.5, win: 1.5, lose: -0.9, good: 'It was the clip everyone shared.', bad: 'You ran out of time in the middle of a sentence.' },
    attack: { label: 'Use the last word on your rival', odds: 0.42, win: 1.8, lose: -1.5, good: 'They had no time left to answer.', bad: 'It was a sour note to end on.' }
  };
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
