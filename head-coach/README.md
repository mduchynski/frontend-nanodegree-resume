# Headset

A football head coach game in the browser, in the spirit of the mid-2000s PC coaching sims. All teams and players are fictional.

Open `index.html` in a browser. There is nothing to build or install.

| File | What it does |
| --- | --- |
| `engine.js` | All rules: play resolution, clock, CPU coaches, season, contracts, draft. No DOM. |
| `field.js` | Draws the field and acts out each result the engine returns. |
| `app.js` | Screens and input. |

The playbook is the `OFF` and `DEF` tables at the top of `engine.js`, and teams are in `TEAMS`.

Tests (`ui.test.js` needs Playwright):

    node test/engine.test.js [stats|seasons|plays]
    node test/ui.test.js [desk|phone|career|all] [screenshot folder]

`stats` checks league averages against realistic ranges. `plays` checks that no call dominates and that counters work. Run it after changing the playbook.
