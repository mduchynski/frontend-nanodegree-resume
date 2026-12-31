# Putting the game on Steam

The game already talks to Steam. It stays switched off until you have an app ID, and it plays normally when Steam isn't running.

## 1. App ID
Put the number Steam gives you in `package.json` as `"steamAppId"`, then run `npm run dist`. To try it without changing the file, start the game with `BB_STEAM_APP_ID=<number> npm start` while Steam is open.

## 2. Achievements
`steam/achievements/` holds a coloured and a locked icon for each of the 30 achievements, and `list.csv` has the names and descriptions. In Steamworks, add one achievement per row and copy the **API name** exactly. Rebuild the folder with `npm run icons` after changing `game/js/achievements.js`. Once the game is out, don't change an API name: players would lose that achievement.

Steam limits new games to 100 achievements. Anything earned while offline is sent the next time the game starts through Steam.

## 3. Cloud saves (Steam Auto-Cloud)
No code is involved. Everything worth syncing is in one folder, `saves`: the autosave, three save slots, and `profile.json` with medals and achievements. In Steamworks, open the Cloud settings and add:

| System | Where the folder is | Likely root name |
|---|---|---|
| Windows | `%APPDATA%/Greenlight/saves` | WinAppDataRoaming |
| Mac | `~/Library/Application Support/Greenlight/saves` | MacAppSupport |
| Linux and Steam Deck | `~/.config/Greenlight/saves` | LinuxXdgConfigHome |

Use subdirectory `Greenlight/saves` and pattern `*.json`. Make one Windows entry that applies to all systems, then add root overrides for Mac and Linux, so the same save follows a player everywhere. Allow 100 MB and 20 files per player.

**Check the root names against the list in Steam's form.** They were written from memory because the Steamworks site couldn't be reached when this was made.

`names.txt` and AI posters are not synced. A poster missing on the second computer falls back to the drawn one.

## 4. Steam Deck
On a Deck the game starts full screen with large text. Everything can be done with the controls, including typing names. In Steamworks, choose the standard gamepad template as the default controller layout. Deck Verified is Valve's decision, and needs a test on a real Deck.

## 5. Before release
- Test on real Windows and Mac computers: sign in to Steam, earn an achievement, and move a save between two machines.
- Set your own `appId` under `build` in `package.json` in place of `com.example.greenlight`.
- Declare AI-made images in the content survey if AI posters stay in.
