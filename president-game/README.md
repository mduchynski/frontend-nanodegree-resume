# Path to the Oval Office

A single-player PC game: win a 2028 primary, win the general election, then govern with the Congress voters elect.

## Play

- **Quickest:** open `index.html` in a browser. No install or internet needed.
- **Desktop window:** `npm install`, then `npm start` (Node 22+). F11 toggles full screen.
- **Windows build:** `npm run build:win` writes a zip to `dist/`. Unzip it and run `Path to the Oval Office.exe`. It is unsigned, so Windows will show a warning.
- **One file, no install:** `npm run build:html` writes `dist/Path to the Oval Office.html`, which opens in any browser.

The game saves after every move, in one of five places. Saves from before there were five become game 1.

## How it works

0. **Your team.** Hire a campaign manager, a speechwriter and a strategist, three choices for each. Better people cost more to sign and to pay. The manager suggests two moves a round and is sometimes wrong. People who are ignored get unhappy, then do less, talk to reporters or quit. If you win, your manager can become chief of staff, or you can choose someone else.
1. **Primary.** Play as one of twelve real public figures, six from each party, or create your own candidate. Their positions are simplified from public records; the events and results are fiction. Spend money and campaign days on each round of states. Democrats award delegates in proportion above 15%. Republicans do too until mid-March, then winner takes all. When a Democrat quits, their delegates are freed: some are reallocated among those still running and most of the rest follow the endorsement. When a Republican quits, about half stay bound until the first convention ballot, because state rules vary. The exact shares are estimates. From Super Tuesday on, rivals who trail badly in delegates quit, and the last one standing is the presumptive nominee. You can bargain with each rival who quits: ask, help with their debt, hint at a cabinet post or offer the vice presidency. Promises come due at the convention and on Inauguration Day. Debates, here and in the general election, are played: three questions and a closing statement, where your preparation, your rival's move and not repeating yourself set the odds. You can skip one and let preparation decide.
2. **General election.** Eight turns, 538 electoral votes, Maine and Nebraska by district. A 269–269 tie goes to the House. Ten state blocs, such as the Rust Belt, Deep South and Oil Belt, give a perk to whichever side leads the polls in enough of their states.
3. **Presidency.** Your positions on eight issues, chosen before the campaign, decide which laws and orders you can push. Keeping promises helps your re-election and breaking them hurts. Each quarter you can push two laws, sign two executive orders and do one activity, plus events. The other party brings a bill of its own to a vote twice a year, or every quarter while it controls both chambers. You can win over senators against it, pay capital to have your leaders bury it, or sign or veto it if it passes. Before each vote you can work eight undecided senators with calls, projects for their states or public pressure. Bills need 218 House votes and 60 in the Senate, or 50 through reconciliation (budget bills, once a year). If the opposition runs a chamber, it can refuse to hold a vote. To run for a second term you need party unity above 50. If your approval is below 35% at that point, one challenger runs against you in a primary, or two if it is below 30%. Computer-run presidents follow the same rules. You start each term by forming a cabinet, with the Senate voting on every pick. Each term brings one major foreign crisis that takes several decisions, plus smaller ones. Laws and orders in force are never offered again, and a second term has its own agenda. Legacy is scored out of 100 with a letter grade, and finished presidencies are kept under Past presidencies on the title screen. Crises at home (a hurricane, a recession, a bank failure, a strike, an outbreak and a blackout) take several decisions too. Laws can go wrong months after they pass, and party-line laws do so more often than compromises. The House and Senate each have an invented leader who likes or dislikes you, wants a bill passed, remembers what you did, and adds or withholds votes. Difficulty changes what laws cost, how much capital you earn, how often laws backfire and how hard the midterms hit. Big moments make the front page of an invented newspaper, and charts track approval, the economy and your legacy score. Midterms, vetoes, court vacancies, shutdowns, impeachment and re-election are included.

4. **Who comes next.** In your last two years, four people line up to follow you. Back one early, late, or not at all. When you leave, play as any of them, watch what happens, or stop. Your successor inherits the economy, Congress, the courts, the laws, any unfinished crisis and half of your standing with each voter group, and chooses how close to stand to your record. A president of the other party may repeal your laws. If your side loses, come back four years later with someone new. The line of presidents adds up each party's run. Invented candidates join from 2032, and the real ones retire after 2036.

- **Attacks.** Opponents go after your positions, broken promises, record and running mate. Make your case, hit back, let your running mate answer, or ignore it.
- **Supreme Court.** The more justices your party has appointed, the less likely the Court is to block your executive orders.
- **Vice president.** Give them one of five jobs. Doing well makes them more help in the midterms and a stronger successor.
- **Midterms.** Choose where you, your vice president and the party's money go. An unpopular president can hurt the candidates they visit.
- **The story.** Every presidency you play ends with a page telling what happened, which you can copy.
- **Real presidents.** Past presidencies ranks your legacy scores among theirs. Their scores are estimates that loosely follow historians' surveys.

If you lose, you can watch the winner govern. Their choices come from the same logic as your chief of staff's advice.

Your positions also matter on the trail. Voters in each state care about two or three issues, and agreeing with them helps in the primary and in November. Holding the other party's usual position can win over some states but costs you with your own party.

## What is real and what is made up

- **Real:** electoral votes; the 120th Congress (260–175 House, 56–44 Senate, seat by seat); the 6–3 Supreme Court; the Democrats' six early primary dates.
- **Approximate:** 2024 state margins, district margins and delegate counts (scaled from electoral votes).
- **Projected:** Republican dates and all contests from March on. The 2028, 2030 and later congressional elections are simulated.
- **Rough estimates:** which issues matter most in each state.
- **Made up:** all candidates and senators' names, and the effects of every policy. These are game-balance numbers, not forecasts.

## Changing the game

| File | Contents |
| --- | --- |
| `js/data.js` | States, blocs, Congress, calendars, candidates |
| `js/policy.js` | Bills, orders, events |
| `js/people.js` | The real candidates and their positions |
| `js/world.js` | Cabinet posts and foreign crises |
| `js/sound.js` | Music and sound effects, written as notes and played by the browser. No recordings |
| `js/campaign.js` | Attacks, the midterm campaign and the vice president’s jobs |
| `js/presidents.js` | Real presidents and their estimated scores, to compare yours with |
| `js/staff.js` | Campaign staff and chiefs of staff |
| `js/voters.js` | The eight voter groups, and how each takes every law, order and crisis decision |
| `audio/` | Optional. Put a recording at `audio/hail-to-the-chief.mp3` to hear it at the inauguration. It is not kept in the repository |
| `js/map.js` | State outlines, made by `tools/make-map.js` from public-domain Census Bureau shapes. The Maine and Nebraska districts follow whole counties, so their lines are approximate |
| `js/home.js` | Crises at home, laws that backfire, leaders of Congress and debates |
| `js/platform.js` | Issues, positions, and the laws and orders tied to them |
| `js/art.js` | Title-screen drawing |
| `js/engine.js` | Rules |
| `js/ui.js`, `css/game.css` | Screens |

`npm test` checks the data and plays 2,000 full games, printing win rates and approval so you can see the effect of balance changes.
