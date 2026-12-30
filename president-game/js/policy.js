/* Bills, executive orders and events. Pure data.
   Effect keys: approval, capital, unity, standing, growth, infl, unemp, deficit, scandal, legacy.
   own / cross = share of the president's party / the opposition voting yes. */
(function (root) {
  const PG = (root.PG = root.PG || {});

  PG.BILLS = [
    // Democratic agenda
    { id: 'd-health', party: 'D', name: 'Public Health Insurance Option', fiscal: true, own: .92, cross: .02, desc: 'A government plan sold alongside private insurance.', fx: { approval: 3, unity: 8, deficit: .5, legacy: 12 } },
    { id: 'd-climate', party: 'D', name: 'Clean Energy Investment Act', fiscal: true, own: .94, cross: .03, desc: 'Tax credits for clean power, grids and factories.', fx: { approval: 1.5, unity: 6, growth: .3, deficit: .5, standing: 4, legacy: 9 } },
    { id: 'd-tax', party: 'D', name: 'High-Income Tax Increase', fiscal: true, own: .91, cross: .01, desc: 'Higher top and corporate rates to reduce the deficit.', fx: { approval: 1, unity: 5, growth: -.2, deficit: -1, legacy: 7 } },
    { id: 'd-voting', party: 'D', name: 'National Voting Standards Act', fiscal: false, own: .97, cross: .01, desc: 'Federal rules on early voting and redistricting.', fx: { approval: 1.5, unity: 8, legacy: 10 } },
    { id: 'd-guns', party: 'D', name: 'Universal Background Checks', fiscal: false, own: .95, cross: .06, desc: 'Background checks for all firearm sales.', fx: { approval: 2, unity: 5, legacy: 8 } },
    { id: 'd-family', party: 'D', name: 'Paid Leave and Child Care', fiscal: true, own: .95, cross: .03, desc: 'National paid leave and child care subsidies.', fx: { approval: 3, unity: 5, unemp: -.1, deficit: .6, legacy: 9 } },
    // Republican agenda
    { id: 'r-tax', party: 'R', name: 'Income and Business Tax Cuts', fiscal: true, own: .95, cross: .02, desc: 'Lower rates and full expensing for business.', fx: { approval: 2, unity: 8, growth: .4, deficit: 1, legacy: 10 } },
    { id: 'r-energy', party: 'R', name: 'Energy Production Act', fiscal: true, own: .96, cross: .05, desc: 'More oil, gas and nuclear leasing, faster approvals.', fx: { approval: 1.5, unity: 6, infl: -.2, growth: .2, standing: -2, legacy: 8 } },
    { id: 'r-spend', party: 'R', name: 'Federal Spending Reduction Act', fiscal: true, own: .90, cross: .01, desc: 'Cuts to domestic agencies and benefit rules.', fx: { approval: -1, unity: 6, growth: -.1, deficit: -1.2, legacy: 8 } },
    { id: 'r-border', party: 'R', name: 'Border Enforcement Act', fiscal: false, own: .97, cross: .07, desc: 'More barriers, agents and faster removals.', fx: { approval: 2, unity: 8, standing: -1, legacy: 10 } },
    { id: 'r-school', party: 'R', name: 'National School Choice Act', fiscal: true, own: .92, cross: .01, desc: 'Federal tax credits for private and charter schools.', fx: { approval: 1.5, unity: 6, deficit: .3, legacy: 8 } },
    { id: 'r-reg', party: 'R', name: 'Regulatory Review Act', fiscal: false, own: .97, cross: .03, desc: 'Congress must approve major new regulations.', fx: { approval: 1, unity: 6, growth: .2, legacy: 8 } },
    // Bipartisan
    { id: 'b-infra', party: 'B', name: 'Roads, Bridges and Ports', fiscal: true, own: .88, cross: .42, desc: 'A five-year transportation program.', fx: { approval: 2.5, growth: .2, unemp: -.1, deficit: .4, legacy: 7 } },
    { id: 'b-permit', party: 'B', name: 'Permitting Reform', fiscal: false, own: .78, cross: .52, desc: 'Faster approval for transmission lines, pipelines and housing.', fx: { approval: 1, unity: -2, growth: .3, legacy: 6 } },
    { id: 'b-drugs', party: 'B', name: 'Prescription Drug Pricing', fiscal: true, own: .86, cross: .36, desc: 'Caps on out-of-pocket costs and middleman reform.', fx: { approval: 3, infl: -.1, legacy: 7 } },
    { id: 'b-ai', party: 'B', name: 'AI Safety and Competitiveness', fiscal: false, own: .82, cross: .46, desc: 'Testing rules for advanced AI plus research funding.', fx: { approval: 1.5, growth: .1, standing: 4, legacy: 7 } },
    { id: 'b-imm', party: 'B', name: 'Comprehensive Immigration Deal', fiscal: false, own: .70, cross: .36, desc: 'Border security paired with legal status for some immigrants.', fx: { approval: 3, unity: -6, growth: .2, legacy: 14 } },
    { id: 'b-ss', party: 'B', name: 'Social Security Solvency Plan', fiscal: false, own: .66, cross: .38, desc: 'Gradual tax and benefit changes to extend the trust fund.', fx: { approval: -2, unity: -6, deficit: -1, legacy: 16 } }
  ];

  PG.ORDERS = [
    { id: 'o-d-clean', party: 'D', name: 'Tighten emissions rules', risk: .5, fx: { approval: .5, unity: 5, growth: -.05, legacy: 3 } },
    { id: 'o-d-labor', party: 'D', name: 'Raise federal contractor wages', risk: .25, fx: { approval: 1, unity: 4, infl: .05, legacy: 2 } },
    { id: 'o-d-debt', party: 'D', name: 'Expand student debt relief', risk: .7, fx: { approval: 1.5, unity: 7, deficit: .3, legacy: 4 } },
    { id: 'o-r-border', party: 'R', name: 'Tighten asylum rules', risk: .5, fx: { approval: 1, unity: 6, legacy: 3 } },
    { id: 'o-r-dereg', party: 'R', name: 'Freeze new regulations', risk: .25, fx: { approval: .5, unity: 5, growth: .05, legacy: 2 } },
    { id: 'o-r-tariff', party: 'R', name: 'Impose emergency tariffs', risk: .7, fx: { approval: .5, unity: 7, infl: .2, deficit: -.2, standing: -3, legacy: 3 } },
    { id: 'o-b-cyber', party: 'B', name: 'Harden federal cybersecurity', risk: .05, fx: { approval: .5, standing: 3, legacy: 2 } },
    { id: 'o-b-vets', party: 'B', name: 'Speed up veterans’ care', risk: .05, fx: { approval: 1.5, legacy: 2 } }
  ];

  /* Event choices: fx applies at once. risk:{p,fx,text} is a chance of something going wrong.
     vote:{own,cross,rule} puts the choice before Congress; pass/fail give the outcome.
     rule: 'normal' (60 in the Senate while the filibuster stands) or 'majority'. */
  // retired = kept only so that older saves still open. Crises replaced these.
  PG.EVENTS = [
    { id: 'hurricane', retired: true, title: 'Category 5 hurricane hits the Gulf Coast', text: 'Hundreds of thousands are without power and governors are asking for help.', choices: [
      { label: 'Ask Congress for a $60 billion relief package', vote: { own: .97, cross: .62, rule: 'normal' }, pass: { approval: 4, deficit: .2, legacy: 2 }, fail: { approval: -3 } },
      { label: 'Run the response with existing FEMA funds', fx: { approval: 1 }, risk: { p: .35, fx: { approval: -4 }, text: 'Supplies ran short and the coverage was brutal.' } },
      { label: 'Let the states lead', fx: { approval: -2, capital: 3 } }] },
    { id: 'recession', retired: true, title: 'Markets fall sharply on recession fears', text: 'Layoffs are rising and economists are split on what comes next.', fx: { growth: -.8, unemp: .4 }, choices: [
      { label: 'Send Congress a stimulus bill', vote: { own: .92, cross: .16, rule: 'normal' }, pass: { growth: 1, unemp: -.4, deficit: 1.2, infl: .3, approval: 2 }, fail: { approval: -3, growth: -.2 } },
      { label: 'Speed up spending already approved', fx: { growth: .3, deficit: .3, approval: .5 } },
      { label: 'Urge patience and let markets settle', fx: { approval: -3, infl: -.3, capital: 3 } }] },
    { id: 'inflation', title: 'Prices jump for a third straight month', text: 'Groceries and rent lead every newscast.', fx: { infl: 1 }, choices: [
      { label: 'Back the Federal Reserve on rate rises', fx: { infl: -.7, growth: -.4, unemp: .2, approval: -1 } },
      { label: 'Release fuel reserves and cut import barriers', fx: { infl: -.3, approval: 1, unity: -2 } },
      { label: 'Ask Congress for a temporary tax rebate', vote: { own: .85, cross: .3, rule: 'normal' }, pass: { approval: 4, infl: .3, deficit: .7 }, fail: { approval: -2 } }] },
    { id: 'taiwan', retired: true, title: 'Blockade drill around Taiwan', text: 'Shipping insurers are pulling out and allies want to know where you stand.', choices: [
      { label: 'Send a carrier group with allies', fx: { standing: 6, approval: 2 }, risk: { p: .2, fx: { standing: -5, growth: -.4, approval: -3 }, text: 'A collision at sea set off weeks of tension.' } },
      { label: 'Negotiate quietly', fx: { standing: 1, capital: -3 }, risk: { p: .25, fx: { standing: -5, approval: -2 }, text: 'The talks leaked and looked weak.' } },
      { label: 'Impose trade sanctions', fx: { standing: 2, growth: -.3, infl: .2, approval: 1 } }] },
    { id: 'hostages', retired: true, title: 'Americans taken hostage abroad', text: 'Special forces have a location and a narrow window.', choices: [
      { label: 'Approve the raid', fx: { approval: 6, standing: 5 }, risk: { p: .4, fx: { approval: -11, standing: -8 }, text: 'The raid failed and lives were lost.' } },
      { label: 'Trade prisoners for their release', fx: { approval: 1, unity: -4, standing: -2 } },
      { label: 'Keep up diplomatic pressure', fx: { approval: -2, standing: 1 } }] },
    { id: 'aide', title: 'Senior aide investigated over contracts', text: 'A newspaper has emails showing favors for a friend’s company.', fx: { scandal: 8 }, choices: [
      { label: 'Fire the aide and release everything', fx: { approval: -1, scandal: -7, unity: -1 } },
      { label: 'Stand by the aide', fx: { unity: 2, scandal: 8 }, risk: { p: .5, fx: { scandal: 14, approval: -4 }, text: 'More emails surfaced.' } },
      { label: 'Refer it to an independent counsel', fx: { scandal: -3, capital: -5 } }] },
    { id: 'shooting', title: 'Mass shooting at a shopping center', text: 'The country is grieving and both parties are already arguing.', choices: [
      { label: 'Push a narrow bipartisan safety bill', vote: { own: .85, cross: .3, rule: 'normal' }, pass: { approval: 4, legacy: 5 }, fail: { approval: -1, unity: 1 } },
      { label: 'Visit the community and avoid policy', fx: { approval: 1.5 } },
      { label: 'Announce a federal task force', fx: { approval: .5, capital: -2 } }] },
    { id: 'strike', retired: true, title: 'Rail and port workers threaten to strike', text: 'Shutting down freight would cost billions each day.', choices: [
      { label: 'Mediate in person', fx: { approval: 3, capital: -8 }, risk: { p: .3, fx: { approval: -4, growth: -.3 }, text: 'Talks collapsed and the strike went ahead.' } },
      { label: 'Ask Congress to impose a contract', vote: { own: .78, cross: .6, rule: 'normal' }, pass: { approval: 1, unity: -4 }, fail: { approval: -3, growth: -.4 } },
      { label: 'Stay out of it', fx: { growth: -.3, infl: .2, approval: -2 } }] },
    { id: 'cyber', title: 'Cyberattack shuts down hospital networks', text: 'Intelligence agencies blame a foreign government.', choices: [
      { label: 'Retaliate with a cyber operation', fx: { approval: 2, standing: 3 }, risk: { p: .3, fx: { growth: -.3, approval: -3 }, text: 'A counterattack hit the banking system.' } },
      { label: 'Expel diplomats and add sanctions', fx: { approval: 1, standing: 1 } },
      { label: 'Fund emergency upgrades through Congress', vote: { own: .95, cross: .5, rule: 'normal' }, pass: { approval: 2, deficit: .1, legacy: 3 }, fail: { approval: -2 } }] },
    { id: 'court', title: 'Supreme Court strikes down a major federal rule', text: 'Your party’s activists want a fight. Legal scholars urge caution.', choices: [
      { label: 'Accept the ruling and move on', fx: { unity: -4, approval: 1 } },
      { label: 'Campaign openly against the Court', fx: { unity: 5, approval: -1 } },
      { label: 'Ask Congress to rewrite the law', vote: { own: .93, cross: .08, rule: 'normal' }, pass: { approval: 2, unity: 5, legacy: 6 }, fail: { capital: -4, unity: 1 } }] },
    { id: 'ally', title: 'An ally asks for urgent military aid', text: 'Fighting has reached the outskirts of a major city.', choices: [
      { label: 'Request a large aid package from Congress', vote: { own: .82, cross: .46, rule: 'normal' }, pass: { standing: 8, deficit: .2, legacy: 4 }, fail: { standing: -6, approval: -1 } },
      { label: 'Send what you can under existing authority', fx: { standing: 3, unity: -1 } },
      { label: 'Decline and push for a ceasefire', fx: { standing: -3, approval: .5 }, risk: { p: .3, fx: { standing: -5, approval: -2 }, text: 'The city fell and allies blamed Washington.' } }] },
    { id: 'pandemic', retired: true, title: 'New respiratory virus reaches the U.S.', text: 'Early data is uncertain. Health officials want decisions this week.', fx: { growth: -.2 }, choices: [
      { label: 'Fund testing and vaccines through Congress', vote: { own: .95, cross: .4, rule: 'normal' }, pass: { approval: 3, deficit: .3, legacy: 5 }, fail: { approval: -3, growth: -.4 } },
      { label: 'Restrict travel right away', fx: { approval: 1, growth: -.3 } },
      { label: 'Issue guidance and watch closely', fx: { approval: 0 }, risk: { p: .4, fx: { approval: -6, growth: -.6 }, text: 'Cases spread faster than expected.' } }] },
    { id: 'boom', title: 'Productivity surges as new technology spreads', text: 'Growth is beating every forecast, but some workers are being left out.', fx: { growth: .6 }, choices: [
      { label: 'Take the credit', fx: { approval: 2 }, risk: { p: .2, fx: { approval: -2 }, text: 'Laid-off workers heckled your victory lap.' } },
      { label: 'Fund retraining through Congress', vote: { own: .9, cross: .35, rule: 'normal' }, pass: { approval: 2, unemp: -.2, deficit: .2, legacy: 5 }, fail: { approval: -1 } },
      { label: 'Use the extra revenue on the deficit', fx: { deficit: -.6, unity: -2, legacy: 2 } }] }
  ];

  PG.SHUTDOWN = { id: 'budget', title: 'Government funding runs out at midnight', text: 'Congress has not passed a full-year budget. Without a deal, agencies close.', choices: [
    { label: 'Offer a bipartisan stopgap', vote: { own: .86, cross: .6, rule: 'normal' }, pass: { approval: 1, unity: -2 }, fail: { approval: -4, growth: -.3 } },
    { label: 'Demand your party’s budget', vote: { own: .97, cross: .05, rule: 'normal' }, pass: { approval: 2, unity: 6, legacy: 4 }, fail: { approval: -5, growth: -.4, unity: 3 } },
    { label: 'Accept the opposition’s numbers', fx: { unity: -8, approval: 1, capital: -5, deficit: -.1 } }] };

  // Bills an opposition Congress sends to the president's desk, by the party that wrote them.
  PG.OPPOSITION_BILLS = {
    D: [{ name: 'Minimum Wage Increase', fx: { approval: 2, unity: -9, infl: .1 } }, { name: 'Limits on Presidential Emergency Powers', fx: { approval: 1, unity: -7, capital: -10 } }, { name: 'Expanded Health Subsidies', fx: { approval: 2.5, unity: -8, deficit: .4 } }],
    R: [{ name: 'Across-the-Board Tax Cut', fx: { approval: 1.5, unity: -9, growth: .2, deficit: .8 } }, { name: 'Repeal of Environmental Rules', fx: { approval: 0, unity: -10, growth: .1 } }, { name: 'Stricter Border Rules', fx: { approval: 2, unity: -9 } }]
  };

  // What you can offer a rival who quits. base = chance of a yes before fit, polls and grudges.
  PG.OFFERS = [
    { id: 'ask', name: 'Just ask for their support', base: .3, desc: 'Costs nothing and promises nothing.' },
    { id: 'debt', name: 'Help pay off their campaign debt', base: .42, money: 4, desc: 'Costs $4M if they accept.' },
    { id: 'cabinet', name: 'Hint at a cabinet post', base: .62, leak: .25, desc: 'You will be expected to deliver, and it would hurt if word got out.' },
    { id: 'vp', name: 'Offer the vice presidency', base: .8, desc: 'Uses up your running mate choice. Going back on it will cost you in the polls.' }
  ];

  // Campaign-trail events. Effects: momentum (primary) / nat (general, points), money ($M), fav.
  PG.TRAIL = [
    { title: 'Hot mic', text: 'A microphone caught you mocking a local reporter.', choices: [
      { label: 'Apologise the same day', fx: { mom: -1 } }, { label: 'Say it was taken out of context', fx: { mom: 1 }, risk: { p: .55, fx: { mom: -5 }, text: 'The full tape came out. It was worse.' } }] },
    { title: 'A major donor wants a private meeting', text: 'They can raise millions. They also want a favor on trade policy.', choices: [
      { label: 'Take the meeting', fx: { money: 6 }, risk: { p: .35, fx: { mom: -4 }, text: 'The meeting leaked.' } }, { label: 'Decline and tell the press', fx: { mom: 2, money: -1 } }] },
    { title: 'Factory closure in a swing county', text: 'Two thousand workers were laid off this morning.', choices: [
      { label: 'Go there and meet them', fx: { mom: 3, money: -1 } }, { label: 'Release a detailed jobs plan', fx: { mom: 1 } }] },
    { title: 'An old video resurfaces', text: 'You held a very different position twelve years ago.', choices: [
      { label: 'Explain why you changed your mind', fx: { mom: -1 }, risk: { p: .3, fx: { mom: 5 }, text: 'Voters liked the candor. The clip went viral for the right reasons.' } }, { label: 'Ignore it', fx: { mom: -2 } }] },
    { title: 'Staff turmoil', text: 'Your campaign manager and pollster are not speaking to each other.', choices: [
      { label: 'Replace the manager', fx: { mom: -1, money: 3 } }, { label: 'Keep the team together', fx: {}, risk: { p: .5, fx: { mom: -3 }, text: 'The feud spilled into the papers.' } }] },
    { title: 'Late-night invitation', text: 'A popular comedy show has a slot for you tonight.', choices: [
      { label: 'Go on and play along', fx: { mom: 3 }, risk: { p: .3, fx: { mom: -5 }, text: 'The bit flopped.' } }, { label: 'Send regrets and call donors', fx: { money: 3 } }] },
    { title: 'Union and business groups both offer support', text: 'You can only headline one event.', choices: [
      { label: 'Speak to the union', fx: { mom: 2 } }, { label: 'Speak to the business group', fx: { money: 5 } }] }
  ];
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
