# Shattered Skies

[Website](https://shattered-skies.revision.site/) · [Play in a browser](https://shattered-skies.revision.site/play/) · [How to play](cascade/README.md) · [Balance report](https://shattered-skies.revision.site/balance.html) · [Playtest plan](cascade/balance/NEXT.md)

**The Cascades** is a turn-based strategy game for a shared screen. Rival kingdoms fight over a chain of floating islands. Descend waterfalls to claim foundries, invest in the highlands, or ride a rising current back up through the clouds. A lead can disappear when two rivals decide to help each other.

![Aiming across the islands](cascade/pad-aim.png)

## Install and play offline

Open [Shattered Skies](https://shattered-skies.revision.site/play/) online. Choose **Install** in Chrome or **Share → Add to Home Screen** in Safari. Open the installed game online once and check **Settings** for **Ready to play offline** before disconnecting. Saves live on that device in the browser or installed app you played in.

A new release loads automatically at the main title. During a match, choose **Save & update** from the pause menu when you're ready. The game returns to the pause menu with the same turn and controller handoff. Choose **Resume** to continue.

## First game

In Chrome, focus the game and tap a button to wake a standard gamepad. Alternatively, use the arrow keys, Enter and Escape. On Android TV, pass a remote or gamepad between turns. Choose **New match** on the title screen for two to ten players. P1 starts human and the other players start as computer captains. Choose **Continue** to pick up a saved game. Select any seat to set its color, human or computer control and CPU strategy. Choose the combat rule before starting. Try two people, a Raider and a Builder in free-for-all.

Each player starts with two orders. Choose **Extra order** to donate 4 ore to the lowest-scoring active rival. A second extra order costs 6 ore. Both expire at the end of your turn. Set **Rounds** in New match to choose 5–50 turns per player. The highest score after the last round wins. In High Chance combat even a small garrison can hold out. Check the odds before you commit.

## Fly the isles

Choose **Fly the Isles** from the title to tour the saved world or opening scenery without spending a turn. Enable wind, leaves and creaking bridges in **Settings → Island ambience**.

At the final score, press **A**, **OK** or **Enter** to follow the bridges and falls of your finished world. The postgame flight plays [Above the Isles](cascade/sound/victory.mp3) once if **Victory music** is enabled. The flight keeps exploring until you press **B**, **Back** or **Escape**. Left and right adjust speed. Press A or OK in flight to toggle route names. On the score screen, use left or right to switch between the tour and Next world.

## Run locally

Open [cascade/Kingdoms.html](cascade/Kingdoms.html) directly in a WebGL browser. It contains the game and all its assets. [Cascades.html](cascade/Cascades.html) is the terrain editor.

Development uses Node.js and Chrome. From the repository root run

~~~sh
cd cascade
npm install
npm test
~~~

Run `npm run build` from that folder after editing the source. The build writes the game to `site/play/index.html` and the report to `site/balance.html`. Edit the homepage directly in `site/index.html`. The manifest keeps its original ID and opens `/play/` so existing installations and saves stay on the same origin. For Android TV see [device previews](cascade/README.md#device-previews).

## Publish an all-device release

From `cascade/`, run `npm run preview` in a separate terminal to start the Revision Studio agent. After testing and committing the device build and generated pages on main, run `npm run release`. It checks that rebuilding leaves the tree clean, checks the code budget, pushes main to GitHub and Revision, and waits for the web deployment. Repeating the command safely retries an interrupted publish. Check installation and offline play in Chrome with `PLAY_URL=https://shattered-skies.revision.site/play/ node web-app-play.cjs`.

## Test the balance

The [offline lab](cascade/balance/README.md) runs the same terrain, building and combat rules as the game. It records each order type, tracks who loses ground, and compares strategies on the same maps. Open the [interactive report](https://shattered-skies.revision.site/balance.html) to explore 812,000 simulated games and replay selected matches.

The renderer uses [Three.js](cascade/vendor/LICENSE).
