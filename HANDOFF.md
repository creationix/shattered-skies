# Picking Shattered Skies back up

Written on 2026-12-22, when work paused at commit 347b315 ("Fly over the gaps"). Everything up to that commit is on GitHub, on https://shattered-skies.revision.site/play/ and on the test devices, apart from the Pixel (see [Devices](#devices)). Read `AGENTS.md` first, then this file, then `cascade/README.md` for the rules as players see them.

## What the game is now

A pass-and-play strategy game for two to ten players, mostly played on a TV from the couch, also on touch tablets, phones, the web and a Mac. Kingdoms hold floating islands joined by bridges and waterfalls. Players bank points at the end of each turn, and the most points after the last round wins.

Built so far, in order (see `git log`):

1. Rim-to-basin maps, banked scoring, ruins and smarter computer captains.
2. Touch controls of its own, attacks planned with soldiers on the map, several islands attacking together.
3. **Crafts**, a tech tree bought with ore: three branches (Rim, Valley, Hold), now four rows deep. One a turn, no action needed.
4. Island levels with a choice of reward, the Great Engine prize in the basin.
5. A one-screen New match setup, a "point, then choose" control model for remote, gamepad, keyboard and touch, and a ten-page guide.
6. **Peoples**: six, each with a starting craft, a power and its own troop. **Awards** on the final screen.
7. **Special troops**: eleven kinds. **Skyships / Airships**, **Roads** and **Anchors** are the newest (fourth row).

## Where the code lives

All game code is in `cascade/`. The page is packed from these by `node pack.cjs` into `cascade/Kingdoms.html` and `site/play/index.html`.

| File | What it holds |
| --- | --- |
| `routes.mjs` | The rules: matches, moves, `choices`, `preview`, `issue`, scoring. Flights and Roads are `skyways()` |
| `captain.mjs` | Computer players: what each move, craft and troop is worth |
| `crafts.mjs`, `peoples.mjs`, `corps.mjs`, `awards.mjs`, `plots.mjs` | Tech tree, peoples, troop kinds, awards, guard and armor |
| `campaign.js`, `campaign.html` | Screens, input, lists and styles |
| `crossing.js`, `battle.js` | The 3D world, march paths and soldiers |
| `pointing.mjs`, `lobby.mjs`, `craft-menu.js`, `guide.js` | Cursor model, New match, crafts board, guide |
| `balance/crafts.mjs` | Plays computer-only matches and reports balance (used by `tools/balance-lab.sh`) |
| `tv/`, `mac/`, `ipad/` | Native wrappers: `build.sh` scripts and the Xcode project |

A rule change usually touches `routes.mjs` and `captain.mjs`, plus a test in `peoples.test.mjs` or `crafts.test.mjs`. Anything that reads `order.edge` must allow it to be missing: flights and Roads have no crossing.

## How to work on it

- **Keep heavy work off the laptop.** It has 8 GB of RAM. Browser tests, the kingdoms test, storms, routes and balance runs go to the Linux machine named in the owner's global agent instructions (`ryze.local`).
  - `cascade/tools/remote-suite.sh [tests…]` copies the checkout there, packs it and runs every test, or the ones named. Add `PATIENT=1` when that machine is busy. Light tests such as `node crafts.test.mjs` are fine locally.
  - `cascade/tools/balance-lab.sh <name> 50 40 2=2 3=3 4=4 10=10` plays 8,000 computer matches there and prints each people's win rate against a fair share (100), which crafts get learned, troops trained and first moves.
- **Preview:** `npm run preview` in `cascade/` (background), as AGENTS.md says.
- **Before committing:** run the tests, copy back the packed `cascade/Kingdoms.html` and `site/play/index.html` (or pack locally), and run `node code-budget.mjs` from the root. If it fails, first make something smaller; raise it with `--update` only after asking the owner (Revision's practices.md asks for this; it was skipped during the December work, which raised it from 127k to 133k tokens).
- **Release:** `npm run release` in `cascade/`, then `PLAY_URL=https://shattered-skies.revision.site/play/ node web-app-play.cjs` on the remote, then `cascade/tools/install-devices.sh` with the device lists (it explains its settings at the top). The owner's standing wish has been: commit and push to main often, and install on all six devices after each milestone.
- `?test` in the URL turns off saving, so scripts that load a prepared save must leave it out.
- Never run `match-log-play.cjs` against main: it submits synthetic games to the live database.

## Design direction from the owner

- Couch first: one shared screen, pass and play. No fog of war, nothing that needs hidden information or play between turns.
- It should feel like a game that warms up: longer matches, several winning strategies, mechanics that open up over time.
- Measure every rules change in the balance lab, then playtest on the TVs.
- Touch and gamepad both get first-class controls. Keep two-finger pan, zoom and twist as they are. Don't move the camera on its own on touch.
- Say "attack", not "claim". Keep every player color visible while choosing.
- Keep the manual update policy and the save and resume tests (see AGENTS.md).

## Open items

### Check with the owner first

1. **Playtest feedback.** Can new players tell what their people does without help? Does everyone pick the same one? Do the remote's OK tap and OK hold feel right?
2. **Airships in the air.** A flight was played and captured its island in a browser on the TV-sized screen, but no picture caught the Airships mid-flight. Watch one on a real TV and judge the arc (`skyway()` in `crossing.js`) and the gasbag figure (`balloon` in `battle.js`).

### Balance

From the last 8,000-match run (win share against a fair 100, about ±5):

| Players | Outliers |
| --- | --- |
| 2 | Stonefolk 80, Falconers 115, Corsairs 111 |
| 3 | Corsairs 122, Merchants 83 |
| 4 | Within 91–110 |
| 10 | Shepherds 132, Merchants 74, Tinkers 117 |

- **Craft use:** Anchors is almost never learned outside ten-player games, and Roads is rare with three or four players. Both may need cheaper prices or higher values in `captain.mjs`.
- **Airships:** about 0.3 per seat in two-, three- and four-player games, 1.9 in ten-player games.

### Smaller fixes

3. The first player gets no introduction to their people when the match starts. Later players see it on their pass screen.
4. Island labels overlap when fully zoomed out with ten players.
5. Tapping a bridge or waterfall on touch still recenters the camera.
6. Finished matches post to `/_revision/sql/submit-match` from the web only, while "Share finished games" in Settings is on (revision's `/_revision/sharing.js` keeps the choice). Native apps keep them on the device. To send from native apps too, name the action in `cors` in `revision-config.json` (see Revision's config.md and telemetry.md) and give the shells a sharing switch of their own.
7. `submit-match` still follows the older shape: it counts by `$_visitor` and keeps a `rating` column that nothing writes any more. Revision's telemetry.md asks for limits by day and no visitor id. Read the old ratings, back up main, then reshape it.
8. On the Android TVs the feedback note is typed with the on-screen keyboard. Check on a real TV that the box takes focus and the keyboard opens.

## Feedback from players

Notes and ratings go to Tim's one Revision inbox, with no table of the game's own (`feedback.mjs`, and Revision's telemetry.md). "Send feedback" is in Settings, and a 1 to 5 row is on the final score. The website and hand-installed builds send a 2, 3 or 4 on one tap. A 1 or 5 opens the form to ask why. A store build sends only from Send. Tim's answers show in the title menu on the website.

Each native shell says where the game lives and which build it is: the Mac and iPad apps set `globalThis.revisionOrigin` and `revisionChannel` before the page runs, and the Android app adds `&channel=` to the address. The Android app now has the internet permission for this. Browser tests stub the inbox (`feedback-play.cjs`): never send a real note from a test.

### Ideas not built yet

- Crafts that need two branches, or a fifth row.
- More troops that move differently, such as boats on rivers or scouts that cross broken bridges.

## Devices

Six test devices: two Android TVs, a Pixel phone, two iPads and the Mac. Their addresses and IDs are in the owner's Claude Code memory note for this project, not in this public repo. Android addresses move with DHCP: check with `adb mdns services` and `getprop ro.product.model`.

At the pause, the Pixel did not have the latest build. Its install failed with `INSTALL_FAILED_INSUFFICIENT_STORAGE` and it then dropped off the network. Free space on it and run the installer again.
