# War room

A football general manager game in the browser: scout college players, run the draft, trade, manage the cap, and hire and fire coaches. All teams, colleges and players are fictional.

Open `index.html` in a browser. There is nothing to build or install.

| File | What it does |
| --- | --- |
| `league.js` | League rules: players, contracts, scouting, coaches, trades, draft, calendar. No DOM. |
| `sim.js` | Plays one football game snap by snap. No DOM. |
| `field.js` | Draws the field for the highlight film. |
| `app.js` | Screens and input. |

Teams, schemes, pay scales and the cap are constants at the top of `league.js`.

Tests (`ui.test.js` needs Playwright). The parts are independent, so they can run side by side:

    node test/league.test.js [games|seasons|trades]
    node test/ui.test.js [desk|phone|career|all] [screenshot folder]

An earlier version, where you were the head coach calling plays, is in git history under `head-coach/`.
