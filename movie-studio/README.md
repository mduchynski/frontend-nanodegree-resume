# Greenlight: Movie Mogul

A movie studio management game. Take a loan, buy or commission scripts, hire talent, film, market, release, win awards, build franchises and out-gross six rival studios.

## Buying rivals

`offer()`, `buyStudio()` and `foldStudio()` in `sim.js` hold the rules, and `DEALS` in `data.js` holds the limits. `npm run balance` plays with and without buyouts (`mogul` and `smart`).

## The world around you

- **Industry:** strikes, recessions, booms and genre crazes come and go, with a warning in the news first. None arrive before your first film is out.
- **Streaming:** sell a finished film, open it in theaters and online the same day, or launch your own service late in the game.
- **Creative calls:** pick each film's tone, age rating and ending, or let the director decide.
- **Stars:** scandals, feuds, comebacks, breakouts, loyalty and demands for raises.
- **Shared universes:** link strong franchises, build buzz, then make a crossover.
- **Museum:** trophies, records and a yearly history, in the small temple on the lot.

The numbers are at the end of `game/js/data.js` and the rules are in `game/js/world.js`.

## The first film, music and big nights

- **Guide:** Dot, your producer, walks new players through one film. Her picks come from `game/js/coach.js`. Rivals, scandals and industry shifts wait until the guide ends.
- **Music and sound:** `game/js/audio.js` plays everything live from code, so there are no recordings to license. Volumes are in Settings.
- **Test screenings:** an optional paid step on a finished film. The audience's complaints can be fixed for a price.
- **Controller, text size, achievements and Steam:** the whole game can be played with a controller (`game/js/pad.js`), text comes in three sizes, and there are 30 achievements (`game/js/achievements.js`). See `STEAM.md` for what to set up on Steam.
- **Scenarios:** three shorter challenges on the title screen, each with a goal, a deadline and gold, silver and bronze medals for speed. They live in `game/js/scenarios.js`. `node tools/scenarios.mjs 60` shows how often a careful computer player earns each medal.
- **Four parts in every film:** lead actor, lead actress, supporting actor and supporting actress. Each competes for its own award, and supporting parts cost half the usual fee. Change the pay and weights under `ROLES` in `game/js/data.js`.
- **Opening weekend and awards night:** both play out step by step and can be skipped. People who ask their system for reduced motion go straight to the results.

## Changing names

Players can rename the studios and list their own actors, actresses, directors and writers under Menu, then Edit names. On desktop this is a plain text file, `names.txt`, in the game's data folder, and it can be edited in any text editor. Only made-up names ship with the game. The code is in `game/js/names.js`.

## Deals and rivals

`TALENT` and `FIGHT` in `data.js` set the terms of multi-film deals and how often rivals bid, poach and move dates. Each rival's habits are its `style` in `RIVALS`.

## Play

```
npm install
npm start          # desktop app
npm run web        # or in a browser at http://localhost:5173
npm test           # simulation tests
npm run test:desktop  # starts the real app and checks saving and AI posters
npm run balance    # simulated players, to check the economy after changing numbers
npm run dist       # unpacked desktop build in dist/
```

## Where things are

- `game/js/data.js`: genres, locations, rivals, events, names, prices. Change the game's title and awards name here.
- `game/js/sim.js`: all the rules. No interface code, seeded randomness, runs without a browser.
- `game/js/art.js`, `backlot.js`: posters, scenery, portraits and the studio lot, all drawn by code.
- `game/js/main.js`: the interface. `platform.js`: saves and AI calls, desktop versus browser.
- `electron/ai.cjs`: AI poster services.

## AI posters

Menu, Settings in the desktop app. Three choices: OpenAI (or a compatible service) with the player's own key, a local Stable Diffusion WebUI started with `--api`, or your own server.

**Never ship your own API key inside the game**, because players can extract it. To include AI posters in the price, run a small server that holds the key, checks the player's Steam ticket, limits posters per player and filters prompts. It receives `POST {"prompt","width","height"}` and returns `{"image":"<base64>"}`.

## Before selling it

1. Run a trademark search on the title. Change `appId` in `package.json`. Keep `productName` as `Greenlight`: it names the save folder, and file names can't contain a colon.
2. Keep the awards fictional. "Oscar" and "Academy Awards" are trademarks.
3. Fill in Steam's AI disclosure. Posters made while playing count as live-generated, so describe the safeguards against illegal content. Players can edit the prompt, so filter it on your server.
4. Add Steamworks (achievements, overlay) and point Steam Auto-Cloud at the `saves` folder in the app's user data.
5. Add music, code signing, app icons, controller support and Steam Deck testing.
