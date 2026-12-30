/* The cabinet, and foreign crises that unfold over several decisions. */
(function (root) {
  const PG = (root.PG = root.PG || {});

  /* ---------- cabinet ----------
     perk: effect each quarter from a solid secretary. Skill at State and Defense also changes the odds in a crisis. */
  PG.CABINET = [
    { id: 'state', name: 'Secretary of State', perk: { standing: 0.5 }, helps: 'diplomacy in a crisis' },
    { id: 'defense', name: 'Secretary of Defense', perk: { standing: 0.3 }, helps: 'military action in a crisis' },
    { id: 'treasury', name: 'Secretary of the Treasury', perk: { growth: 0.05 }, helps: 'economic crises at home' },
    { id: 'justice', name: 'Attorney General', perk: { scandal: -0.5 }, helps: 'executive orders in court' },
    { id: 'security', name: 'Secretary of Homeland Security', perk: { approval: 0.15 }, helps: 'disasters at home' }
  ];
  // own / cross = share of your party's and the other party's senators voting yes. risk = chance of a scandal each quarter.
  PG.PICKS = {
    pro: { name: 'Respected professional', desc: 'Safe hands, few surprises.', own: 0.97, cross: 0.15, perk: 1, skill: 0.06, risk: 0.007, fx: { unity: -1 } },
    loyal: { name: 'Party loyalist', desc: 'Your party loves them. The other party does not.', own: 0.885, cross: 0.03, perk: 1, skill: 0, risk: 0.025, fx: { unity: 4 } },
    bold: { name: 'Bold outsider', desc: 'Could be brilliant, could blow up.', own: 0.83, cross: 0.08, perk: 2.2, skill: 0.12, risk: 0.035, fx: { approval: 0.5 } },
    promised: { name: 'Former rival', desc: 'You hinted at a job for them.', own: 0.92, cross: 0.1, perk: 1, skill: 0.03, risk: 0.015, quits: true, fx: { unity: 4 } }
  };

  /* ---------- foreign crises ----------
     A choice either happens for certain (then) or is a gamble (odds, win, lose). skill names the secretary who helps.
     next = the stage it leads to. now = that stage follows at once instead of next quarter. */
  const go = (label, skill, odds, win, lose, fx, stance) => ({ label, skill, odds, win, lose, fx, stance });
  const sure = (label, text, fx, next, now, stance) => ({ label, then: { text, next, now }, fx, stance });
  const r = (text, fx, next, now) => ({ text, fx, next, now });
  PG.CRISES = [
    /* ----- major: one each term ----- */
    { id: 'strait', major: true, head: ['Taiwan crisis ends', 'Defeat in the Taiwan Strait'], title: 'Blockade of Taiwan', stages: {
      start: { fx: { growth: -0.4, infl: 0.3 }, text: 'Chinese warships have closed the sea around Taiwan and are turning back cargo. Its chip factories have fuel for weeks, not months. Markets are falling, and Tokyo and Canberra want to know what you will do.', choices: [
        go('Lead an allied convoy through the blockade', 'defense', 0.5, r('The convoy docked without a shot being fired.', { standing: 7, approval: 4 }, 'talks'), r('A destroyer was hit and 17 sailors were killed.', { standing: -3, approval: -4 }, 'strike', true)),
        go('Build a sanctions coalition', 'state', 0.55, r('Thirty countries joined, and Beijing’s exports collapsed.', { standing: 5, approval: 1 }, 'talks'), r('Several allies refused to join, and the blockade held.', { standing: -3 }, 'siege'), { growth: -0.2 }),
        go('Send a private envoy to Beijing', 'state', 0.45, r('The envoy came back with an offer to talk.', { standing: 2 }, 'talks'), r('The envoy was sent home, and the story leaked.', { approval: -3, standing: -2 }, 'siege'), { capital: -5 })] },
      siege: { fx: { growth: -0.2, infl: 0.2 }, text: 'The blockade is in its third month. Taiwan is rationing power, and factories in Ohio and Texas are idle for lack of chips.', choices: [
        go('Begin an airlift', 'defense', 0.6, r('Cargo planes landed every nine minutes. Beijing blinked.', { standing: 7, approval: 4 }, 'talks'), r('A cargo plane was shot down.', { approval: -4 }, 'strike', true)),
        go('Set a public deadline', 'state', 0.45, r('With a day to spare, Beijing asked for talks.', { standing: 6, approval: 3 }, 'talks'), r('The deadline passed, and shots were fired at an American patrol.', { standing: -4, approval: -2 }, 'strike', true)),
        sure('Tell Taiwan to accept Beijing’s terms', 'Taiwan gave way. Allies across Asia began to rethink their ties with Washington.', { standing: -14, approval: -5, unity: -4, legacy: -10 })] },
      strike: { text: 'American service members are dead. The Joint Chiefs are in the Situation Room and need an answer tonight.', choices: [
        go('Strike the ships enforcing the blockade', 'defense', 0.55, r('The strikes were precise, and the blockade line broke.', { approval: 5, standing: 6 }, 'talks'), r('Missiles hit a base on Guam in reply.', { approval: -5, standing: -4 }, 'war')),
        go('Hold fire and offer a ceasefire', 'state', 0.6, r('Both navies pulled back.', { standing: 3, approval: -1 }, 'talks'), r('The offer was ignored, and critics called it surrender.', { standing: -6, approval: -5 }, 'siege')),
        sure('Commit the full force of the Pacific Fleet', 'The fleet sailed that night. The country rallied, for now.', { approval: 4, unity: 5 }, 'war')] },
      war: { fx: { growth: -1, infl: 0.6, approval: -3 }, text: 'Fighting has spread across the strait. Casualties are rising, and the economy is shrinking. Allies have drafted a ceasefire.', choices: [
        go('Press on for a decisive victory', 'defense', 0.42, r('The invasion fleet was destroyed. Taiwan is free, at a terrible cost.', { standing: 14, approval: 8, legacy: 26, deficit: 0.6 }), r('The offensive stalled, and you accepted a worse peace.', { standing: -14, approval: -11, legacy: -20, deficit: 1 })),
        sure('Accept the allied ceasefire', 'The guns fell silent. Nobody called it a victory.', { standing: 2, approval: -1, legacy: 4, growth: 0.4 })] },
      talks: { text: 'Delegations meet in Singapore. The terms will shape the Pacific for a generation.', choices: [
        go('Hold out for open seas and a security pact', 'state', 0.5, r('Beijing signed. It is the biggest diplomatic win in decades.', { standing: 12, approval: 6, legacy: 24, growth: 0.4 }), r('The talks dragged on and ended with little to show.', { standing: -5, approval: -3, legacy: -3 })),
        sure('Settle for a return to the way things were', 'Ships are moving again. The underlying dispute remains.', { standing: 5, approval: 2, legacy: 10, growth: 0.3 }),
        sure('Trade tariff cuts for a quick deal', 'Prices fell and markets cheered. Hawks in your party did not.', { growth: 0.5, infl: -0.2, standing: -3, unity: -5, legacy: 5 })] } } },

    { id: 'baltic', major: true, head: ['Russia pulls back in Estonia', 'Alliance shaken after Estonia'], title: 'Attack on a NATO ally', stages: {
      start: { fx: { growth: -0.3, infl: 0.3 }, text: 'Russian troops without insignia have seized a border city in Estonia. The treaty says an attack on one is an attack on all. Alliance members are divided over whether this counts.', choices: [
        go('Invoke the treaty and deploy troops', 'defense', 0.55, r('Allied armor surrounded the city within days.', { standing: 7, approval: 3 }, 'standoff'), r('A column was ambushed on the road, and Americans returned fire.', { approval: -3 }, 'clash', true), null, ['foreign', -1]),
        go('Bring every ally on board first', 'state', 0.6, r('All members voted to act together.', { standing: 5 }, 'standoff'), r('Two members blocked a vote while the occupiers dug in.', { standing: -5, approval: -2 }, 'entrenched')),
        sure('Call it a local matter and add sanctions', 'Allies in the east were stunned.', { standing: -9, approval: -2 }, 'entrenched', false, ['foreign', 1])] },
      entrenched: { text: 'The occupiers have staged a referendum and raised a new flag. Two neighboring countries report troops massing on their borders.', choices: [
        go('Retake the city with an allied force', 'defense', 0.5, r('The city was cut off in a day.', { standing: 6, approval: 3 }, 'standoff'), r('Street fighting drew in regular Russian units.', { approval: -4 }, 'clash', true)),
        go('Arm the resistance inside the city', 'defense', 0.5, r('The occupation became too costly to hold.', { standing: 5 }, 'standoff'), r('The resistance was crushed, and the border moved for good.', { standing: -9, approval: -4, legacy: -9 })),
        sure('Accept the new border', 'The alliance survives on paper.', { standing: -15, approval: -5, legacy: -13 })] },
      clash: { text: 'American and Russian soldiers have killed each other for the first time in living memory. Moscow has put its nuclear forces on alert.', choices: [
        go('Call the Kremlin yourself', 'state', 0.6, r('After four hours, both sides agreed to stop shooting.', { standing: 4, approval: 3 }, 'standoff'), r('The line went dead. Launchers were seen moving at dawn.', { standing: -3, approval: -3 }, 'brink', true)),
        go('Destroy the base supplying the attack', 'defense', 0.5, r('The base was hit cleanly, and the attack collapsed.', { standing: 8, approval: 4 }, 'standoff'), r('Moscow said it would answer in kind.', { approval: -3 }, 'brink', true)),
        sure('Pull American troops back', 'The shooting stopped. So did much of the alliance’s trust.', { standing: -12, approval: -5, legacy: -9 })] },
      brink: { text: 'Satellites show warheads being loaded. Your advisers disagree on whether it is a bluff. You have about an hour.', choices: [
        go('Offer a secret deal for both sides to stand down', 'state', 0.65, r('The launchers rolled back into their sheds. Historians will study this hour.', { standing: 7, approval: 6, legacy: 26 }), r('The deal collapsed. A warning detonation over the sea set off global panic.', { standing: -10, approval: -8, growth: -1, legacy: -16 })),
        go('Raise the alert level and hold firm', 'defense', 0.45, r('Moscow backed down completely.', { standing: 15, approval: 9, legacy: 28 }), r('A missile destroyed an empty airfield before both sides stopped.', { standing: -12, approval: -12, growth: -1.5, legacy: -24 })),
        sure('Announce a withdrawal', 'The world breathed out. The ally was lost.', { standing: -14, approval: -5, legacy: -9 })] },
      standoff: { text: 'The occupying force is cut off, and Moscow wants a way out that does not look like defeat.', choices: [
        go('Demand full withdrawal and reparations', 'state', 0.5, r('They left, and paid. The alliance has never looked stronger.', { standing: 12, approval: 6, legacy: 24 }), r('Moscow stalled for months before a quiet exit.', { standing: -4, approval: -2, legacy: 2 })),
        sure('Let them leave and base troops there for good', 'The city is free, with an American brigade up the road.', { standing: 7, approval: 3, deficit: 0.2, legacy: 12 }),
        sure('Trade sanctions relief for a withdrawal', 'It worked, and it left a bad taste.', { standing: 1, growth: 0.3, unity: -4, legacy: 5 })] } } },

    { id: 'korea', major: true, head: ['Korea steps back from chaos', 'Korea crisis ends badly'], title: 'Collapse in North Korea', stages: {
      start: { fx: { growth: -0.3 }, text: 'North Korea’s leadership has vanished after a palace coup. Refugees are crossing both borders, and no one can say who controls its nuclear weapons.', choices: [
        go('Send teams with South Korea to secure the weapons', 'defense', 0.5, r('Most of the warheads were found in the first week.', { standing: 6, approval: 4 }, 'future'), r('Two sites were empty when the teams arrived.', { standing: -2, approval: -3 }, 'warlord')),
        go('Agree on a joint plan with China', 'state', 0.55, r('Washington and Beijing divided up the search.', { standing: 6 }, 'future'), r('While you negotiated, Chinese troops crossed the river.', { standing: -4, approval: -2 }, 'race', true)),
        sure('Wait for the picture to clear', 'The picture did not clear.', { standing: -5, approval: -3 }, 'warlord')] },
      warlord: { text: 'A general has surfaced with three warheads. He wants money and safe passage, and says he has other buyers.', choices: [
        go('Pay him', 'state', 0.65, r('The warheads were handed over at sea.', { standing: 1, approval: -1 }, 'future'), r('He took the money and kept one warhead.', { standing: -6, approval: -6, legacy: -5 }, 'race', true), { unity: -3 }),
        go('Raid his compound', 'defense', 0.5, r('All three were recovered before dawn.', { standing: 8, approval: 7, legacy: 6 }, 'future'), r('The raid failed, and Seoul was shelled for an hour.', { standing: -7, approval: -8, growth: -0.6, legacy: -6 }, 'race', true)),
        go('Turn his officers against him', 'state', 0.5, r('His own guards arrested him.', { standing: 4, approval: 2 }, 'future'), r('The plot was exposed, and he fled with one warhead.', { standing: -4, approval: -3 }, 'race', true), { capital: -5 })] },
      race: { text: 'Chinese and South Korean troops are 20 miles apart and closing on the capital. One mistake could start a much larger war.', choices: [
        go('Broker a line neither side crosses', 'state', 0.6, r('Both armies stopped on your line.', { standing: 6, approval: 3 }, 'future'), r('The line held for a day. Then came a three-week border war.', { standing: -9, approval: -6, growth: -0.8, legacy: -14 })),
        go('Back South Korea’s advance', 'defense', 0.45, r('Seoul’s troops reached the capital first.', { standing: 7, approval: 4, unity: 2 }, 'future'), r('American and Chinese pilots shot at each other before both sides stopped.', { standing: -9, approval: -8, growth: -1, legacy: -16 })),
        sure('Let China take the north', 'The weapons are secure, in Beijing’s hands.', { standing: -11, approval: -4, legacy: -8 })] },
      future: { text: 'The weapons are accounted for. Now 26 million people need food, power and a government.', choices: [
        go('Lead a plan to reunite Korea', 'state', 0.5, r('Families crossed the old border on foot. It is one country again.', { standing: 13, approval: 6, legacy: 28 }), r('The costs spiraled, and unrest spread north and south.', { standing: -4, approval: -4, legacy: -4 }), { deficit: 0.5 }),
        sure('Put the north under United Nations care', 'It is slow and unglamorous, and it is working.', { standing: 6, approval: 1, legacy: 12, deficit: 0.1 }),
        sure('Leave it to Seoul', 'American troops came home. Seoul will remember who paid.', { approval: 2, standing: -4, legacy: 4 }, null, false, ['foreign', 1])] } } },

    /* ----- smaller ones ----- */
    { id: 'raid', title: 'Americans held hostage', stages: {
      start: { text: 'An armed group is holding 14 American aid workers. Special forces have a location and a narrow window.', choices: [
        go('Approve the raid', 'defense', 0.55, r('All 14 are on their way home.', { approval: 6, standing: 4, legacy: 5 }), r('The raid failed, and five hostages were killed.', { approval: -9, standing: -6, legacy: -4 })),
        go('Negotiate through a neighbor', 'state', 0.5, r('They were released at the border.', { approval: 3, standing: 2, legacy: 3 }), r('The talks went nowhere, and the group set a deadline.', { approval: -2 }, 'deadline')),
        sure('Trade prisoners for their release', 'They are home. Critics say you put a price on every American abroad.', { approval: 1, unity: -4, standing: -3 })] },
      deadline: { text: 'The group has released a video and given you 48 hours. The hostages have been moved, and intelligence is thinner now.', choices: [
        go('Launch the raid anyway', 'defense', 0.4, r('Against the odds, they got everyone out.', { approval: 8, standing: 6, legacy: 7 }), r('The building was empty. The hostages were never found.', { approval: -9, standing: -5, legacy: -5 })),
        sure('Pay through a third country', 'They came home, and the payment became public within a week.', { approval: -1, standing: -4, unity: -3, scandal: 4 })] } } },
    { id: 'embassy', title: 'Embassy under siege', stages: {
      start: { text: 'A mob has surrounded the American embassy in a country whose government is close to falling. There are 200 staff inside.', choices: [
        go('Send in the Marines', 'defense', 0.65, r('The Marines held the gate, and the crowd melted away.', { approval: 4, standing: 3 }), r('Shots were fired into the crowd, and it broke through.', { approval: -4, standing: -4 }, 'inside', true)),
        go('Press the government to restore order', 'state', 0.5, r('Police cleared the streets by nightfall.', { standing: 4, approval: 1 }), r('The police went home, and the crowd came over the wall.', { standing: -3, approval: -2 }, 'inside', true)),
        sure('Evacuate by helicopter', 'Everyone got out. The picture of the last helicopter ran everywhere.', { approval: -3, standing: -4 })] },
      inside: { text: 'The crowd is inside the compound, and 40 staff are locked in the vault.', choices: [
        go('Storm the compound', 'defense', 0.55, r('All 40 walked out alive.', { approval: 6, standing: 3, legacy: 4 }), r('Six Americans died in the assault.', { approval: -7, standing: -4, legacy: -4 })),
        go('Offer to recognize the opposition', 'state', 0.6, r('Its leaders called off the crowd and kept their word.', { standing: 1, unity: -2, legacy: 2 }), r('They took the recognition and kept the hostages for a month.', { standing: -7, approval: -5 }))] } } },
    { id: 'lanes', title: 'Missiles close a shipping lane', stages: {
      start: { fx: { infl: 0.3 }, text: 'Militants are firing on cargo ships in a strait that carries an eighth of world trade. Shipping rates have tripled.', choices: [
        go('Escort ships through', 'defense', 0.6, r('Traffic is back to normal.', { infl: -0.3, standing: 5, approval: 2 }), r('A tanker was hit under American escort.', { infl: 0.2, approval: -3, standing: -2 }, 'wider')),
        go('Destroy the launch sites', 'defense', 0.5, r('The firing stopped overnight.', { infl: -0.3, approval: 4, standing: 4, legacy: 3 }), r('Strikes missed the launchers and hit a market.', { standing: -6, approval: -3 }, 'wider')),
        sure('Send ships the long way around', 'It is slower and dearer, but nobody was hurt.', { infl: 0.2, growth: -0.1, standing: -3 }, null, false, ['foreign', 1])] },
      wider: { text: 'The militants’ sponsor has joined in and is threatening oil terminals across the region.', choices: [
        go('Strike the sponsor directly', 'defense', 0.45, r('The sponsor cut the militants loose.', { standing: 8, approval: 4, infl: -0.4, legacy: 7 }), r('Oil terminals burned for a week.', { infl: 0.9, growth: -0.5, approval: -6, standing: -4, legacy: -5 })),
        go('Broker a regional truce', 'state', 0.55, r('The truce is shaky, but ships are moving.', { infl: -0.3, standing: 5, legacy: 5 }), r('The truce lasted four days.', { infl: 0.3, standing: -4, approval: -2 }))] } } },
    { id: 'peace', title: 'Two old enemies ask for your help', stages: {
      start: { text: 'After 40 years of war, two governments have quietly asked whether you would host peace talks.', choices: [
        go('Host them at Camp David', 'state', 0.5, r('After nine days they agreed on a border.', { standing: 5, approval: 2 }, 'treaty'), r('One side walked out on the third day.', { standing: -3, approval: -2 }), { capital: -8 }),
        go('Send your Secretary of State', 'state', 0.4, r('Shuttle diplomacy produced a draft.', { standing: 3 }, 'treaty'), r('The talks faded from the news.', { standing: -1 }), { capital: -3 }),
        sure('Decline politely', 'Another capital offered to host.', { standing: -3, capital: 2 })] },
      treaty: { text: 'The treaty is ready. Both sides will only sign if America guarantees the border.', choices: [
        sure('Send peacekeepers', 'The handshake on the South Lawn will be in the history books.', { standing: 9, approval: 3, legacy: 15, deficit: 0.2, unity: -2 }, null, false, ['foreign', -1]),
        go('Offer aid money but no troops', 'state', 0.5, r('They signed anyway.', { standing: 7, approval: 3, legacy: 13, deficit: 0.1 }), r('They went home, and shelling resumed within a month.', { standing: -4, approval: -1 })),
        sure('Step back and let them finish it', 'The treaty was never signed.', { standing: -4, legacy: -1 })] } } },
    { id: 'outbreak', title: 'Deadly outbreak overseas', stages: {
      start: { text: 'A fast-moving fever has killed thousands in West Africa. No cases have reached the United States yet.', choices: [
        go('Send military medical teams', 'defense', 0.65, r('The outbreak was contained at its source.', { standing: 7, approval: 2, legacy: 7 }), r('Cases reached three American cities.', { approval: -3, standing: 2 }, 'home'), { deficit: 0.1 }),
        go('Fund the World Health Organization’s response', 'state', 0.5, r('It took months, but it worked.', { standing: 4, legacy: 3 }), r('The money arrived late, and the fever spread.', { approval: -2, standing: -2 }, 'home')),
        go('Close the border to the region', null, 0.4, r('No cases got in.', { approval: 3, standing: -4 }), r('Cases came in through other countries.', { approval: -3, standing: -4 }, 'home'), null, ['foreign', 1])] },
      home: { fx: { growth: -0.2 }, text: 'Hospitals in Houston, Atlanta and Newark are treating cases, and schools are asking whether to close.', choices: [
        go('Order a fast vaccine program', null, 0.6, r('Doses were ready in ten weeks.', { approval: 6, legacy: 9, deficit: 0.2 }), r('The first vaccine failed in trials.', { approval: -4, deficit: 0.2 })),
        sure('Quarantine the affected cities', 'It worked, and it was deeply unpopular.', { approval: -3, growth: -0.4, legacy: 2 }),
        sure('Leave it to the states', 'Some states coped, and others did not.', { approval: -5, legacy: -3, capital: 3 })] } } },
    { id: 'coup', title: 'Generals seize an allied capital', stages: {
      start: { text: 'Tanks are in the streets of an allied country that hosts an American air base. Its elected president is hiding in your embassy.', choices: [
        go('Demand that the generals step down', 'state', 0.45, r('Junior officers switched sides, and the coup collapsed.', { standing: 7, approval: 2, legacy: 5 }), r('The generals closed the air base.', { standing: -6 })),
        sure('Work with the generals', 'You kept the base and lost the argument.', { standing: -5, capital: 3, unity: -2 }),
        go('Quietly help loyal troops', 'defense', 0.5, r('The president was back in office within a week.', { standing: 6, legacy: 4 }), r('Your role was exposed.', { standing: -7, scandal: 7 }))] } } },
    { id: 'cables', title: 'Undersea cables cut in the Atlantic', stages: {
      start: { fx: { growth: -0.2 }, text: 'Three data cables to Europe were severed in one night. The Navy tracked a foreign “research ship” above each one.', choices: [
        go('Seize the ship', 'defense', 0.6, r('Cutting gear was found on board.', { standing: 6, approval: 3 }), r('It really was a research ship.', { standing: -7, approval: -3 })),
        go('Publish the evidence and rally allies', 'state', 0.6, r('Forty countries signed a new treaty on undersea cables.', { standing: 6, legacy: 5 }), r('The evidence was not strong enough to convince them.', { standing: -3 })),
        sure('Repair them and say nothing', 'Service is back. The ship is still out there.', { standing: -3, approval: -1 })] } } },
    { id: 'tariff', title: 'Europe threatens steep tariffs', stages: {
      start: { text: 'European leaders say they will tax American cars, farm goods and software within 30 days unless you change course.', choices: [
        go('Negotiate a wider trade deal', 'state', 0.5, r('Both sides cut tariffs, and exports rose.', { growth: 0.4, standing: 5, legacy: 7 }), r('The talks broke down, and the tariffs took effect.', { growth: -0.3, standing: -3 }), { capital: -5 }, ['trade', -1]),
        go('Threaten tariffs of your own', null, 0.45, r('They backed off.', { approval: 3, standing: 2 }), r('It turned into a trade war.', { growth: -0.5, infl: 0.4, standing: -4 }), null, ['trade', 1]),
        sure('Give them most of what they want', 'The threat is gone, and farm-state senators are furious.', { growth: 0.1, unity: -5, approval: -2 })] } } },
    { id: 'spy', title: 'Spy ring uncovered in Washington', stages: {
      start: { text: 'The FBI has arrested six people working for a foreign power. One worked on a Senate committee.', choices: [
        sure('Expel 60 diplomats', 'They expelled 60 of yours.', { approval: 2, standing: 1 }),
        go('Turn one of them into a double agent', 'justice', 0.5, r('The false plans fooled them for a year.', { standing: 6, legacy: 5 }), r('The agent fled with real secrets.', { standing: -5, approval: -4 })),
        go('Trade them for Americans in foreign jails', 'state', 0.65, r('Eleven Americans are home.', { approval: 5, standing: 1, legacy: 3 }), r('Two of the freed spies had been running the ring.', { approval: -3, unity: -2 }))] } } }
  ];
  // Every major crisis also has to be won at home before it can be settled abroad.
  PG.CRISES.filter(c => c.major).forEach(c => {
    const last = { strait: 'talks', baltic: 'standoff', korea: 'future' }[c.id];
    c.stages.start.choices.forEach(ch => [ch.win, ch.lose, ch.then].forEach(o => { if (o && o.next === last) o.next = 'home'; }));
    c.stages.home = { text: 'Your first move worked, and now the fight is in Washington. Some lawmakers say you are acting without Congress. Others say you are doing too little. The other side is watching to see whether the country is behind you.', choices: [
      { label: 'Ask Congress to authorize and fund the mission', vote: { own: 0.93, cross: 0.32, rule: 'normal' }, win: r('Congress backed you, and it strengthened your hand abroad.', { approval: 3, standing: 5, legacy: 6 }, last), lose: r('Congress voted you down while the world watched.', { approval: -4, standing: -6, unity: -2 }, last) },
      go('Make your case in a prime-time address', null, 0.6, r('It was the most-watched speech in years, and the country rallied.', { approval: 6, standing: 2 }, last), r('The speech fell flat.', { approval: -3 }, last)),
      sure('Act on your own authority and say little', 'You kept a free hand, and lawyers began drafting complaints.', { capital: 5, scandal: 6, unity: 1 }, last)] };
  });
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
