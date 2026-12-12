# The Cascades

## River Kingdoms

Open [Kingdoms.html](Kingdoms.html) in a desktop browser or launch The Cascades on Android TV. The offline game uses Three.js and WebGL. The TV app runs it in a WebView. Two to four players share the controls. The default match starts with four. Back opens the menu with player count, lighting, a new world, a restart, and two short demos. A demo uses a temporary board and returns to your match. The game saves locally after each confirmed order. A restart or new game replaces the save.

The first launch opens the [story](guide-0.png). Choose How to play for the six-page illustrated guide. Left and right change pages. A or OK advances and B or Back leaves the guide. Reopen it anytime from the board menu. The first button press starts the original music. Music and Sound effects can be switched off independently in that menu. Settings persist on the device.

You have two orders per turn. Take the last opposing island to win early or hold the most points at the end of round ten. A foundry island is worth three, a starting keep is worth two and other islands are worth one. Buildings transfer with ownership, including any extra points.

- Left and right switch between your islands. Up and down cycle through orders. Press OK to review, choose troop numbers with the arrows, then OK to commit. Back cancels. Hold OK for the map and use up and down to filter by elevation.
- Bridges go both ways. Waterfalls carry troops down. Spend three ore on a lift at a marked pass or waterfall for two-way travel. Both sides gain access. Leave one troop behind. Each defender cancels one attacker, and a tie keeps the defending flag.
- Beginning in round two you get one ore plus one per mine. Farm islands and starting keeps each gain a troop locally. Recruit three troops for two ore.
- From the first order press Up once, then OK for construction. Choose a design with left and right. Press OK to position it, use the arrows to move, hold OK to rotate about the white square and tap OK to build. Red squares are blocked. Back returns to the plans. On a keyboard use B to open plans, R to rotate, M for the map, Enter to confirm and Escape to go back.

### Playing with computer opponents

Highlight a match in **Play with CPUs** and press **Right** to [choose captains](captains.png). Up and down select a captain or the combat setting. Left and right change it. Press A to return and A again to start. Each captain defaults to Adaptive. The game shows the captain's current aim during its turn.

Raider attacks early. Builder invests in production. Warden protects exposed land. Patient avoids attacking rivals through round five. Opportunist can break that waiting period to counter a threat or take exposed land. Classic uses the original priorities. The modern captains can independently target a dangerous leader or give just enough aid to keep a valuable island out of the leader's hands. They reconsider after each order.

In new games, rival starting Keeps are protected through round two. The first side in duels and two-versus-two starts with one extra ore per player to offset the advantage of playing last. These changes do not reassign existing saves.

**B → Combat → Left or Right** changes combat in the current match without spending an order. Predictable is the default. In High Chance, [review the percentage](chance-preview.png) before committing. Three attackers against one defender have an 84% chance, one against three about 16%, and equal strength gives 50%. Armories add two to defending strength. Surprising victories get a [battle report](chance-upset.png). Press A to continue or wait eight seconds.

See the [interactive tournament results](balance/Results.html) and [offline simulation instructions](balance/README.md).

From the board, press **B → Play with CPUs**. The first new game is a free-for-all with two people and two computer captains. Other choices include three people and one CPU, two people and one CPU, solo games, and two fixed team games. Press **A** during a CPU turn to speed up the remaining computer orders until a human plays.

In a free-for-all, each color scores separately. Make deals out loud. Choose **Send troops**, aim at another player's island, and press **A** to review. Use **X** to switch between an attack and giving troops. On the remote, hold OK during review. Check the number, then press **A** or tap OK to confirm. A gift costs one order. The recipient keeps the troops and nobody is bound by a truce. Computer captains can receive gifts, but they make their own decisions each turn.

Fixed teams share points and can reinforce each other. To separate the scores mid-game, choose **Play with CPUs → Switch this match to free-for-all**. This keeps the map, troops, buildings, ore and remaining orders. Restoring fixed teams requires starting a new match.

### Android TV gamepad

One controller can be passed around. The app switches button hints as you switch between the controller and remote. Point the left stick at an adjacent island to preview its route. The gold ring follows your aim as you rotate the camera. Use D-pad up and down for the complete order list, including recruiting, ending your turn and building a lift alongside an existing waterfall. D-pad left and right select a destination for the highlighted order. A confirms, B cancels and Start opens the menu from the board. The button names follow Android's standard controller layout.

| Screen | X or Y | LB and RB |
| --- | --- | --- |
| Board | X opens building plans. Y opens the world map. | Previous or next owned island |
| World map | Y returns without changing islands. | Filter by height |
| Building plans | | Previous or next design |
| Placement | | Rotate counterclockwise or clockwise |

Use the right stick to orbit and tilt on the board, or to pan on the world map and construction grid. Squeeze RT to zoom in or LT to zoom out. Click the right stick to restore the default view. The amount of stick or trigger travel controls speed.

On the world map, point toward a holding and press A to jump to it. B returns to the original island. In construction, select a design with A, move diagonally with the left stick or step with the D-pad, then press A again to build. [Aiming](pad-aim.png) · [Map controls](pad-map.png) · [Rotating a building](pad-place.png)

### Building costs

| Building | Footprint | Ore | Benefit |
| --- | --- | ---: | --- |
| Depot | 1 × 2 | 1 | 1 point |
| Farm | Three-square L | 2 | 1 local troop each turn |
| Factory | Four-square L | 3 | 1 ore each turn |
| Armory | Four-square T | 2 | Absorbs two attackers per attack |
| Keep | 2 × 2 | 3 | 2 points |

All designs cost one order. Each model uses a continuous foundation traced around the occupied squares. The renderer batches structures and foliage together per island. Rivers, cliffs, flags, original settlements and transport landings limit where a building fits. Small outlying islands may have no spare land.

[World map](atlas.png) · [Factory](blueprint.png) · [Placement](position.png) · [Rotation](rotate.png)

## Original map editor

Open [Cascades.html](Cascades.html) directly in a WebGL-capable desktop browser. Everything is bundled. Start with **Tour** for an 18-second orbit, then try building in the shade beneath the highest island.

### Four-player territory preview

The starting position has 19 islands. Each player owns four, with three neutral islands. A colored rim follows the coastline, leaving the waterfall outlet open. Flag markings count from one to four and match the player numbers on the scoreboard. Neutral islands have bare edges.

Use 7 (Claim) and click a plot to cycle the entire island to the next player. Z undoes the change. On TV, hold OK to cycle the central island. A short press still runs the tour. Ownership updates the rim, standard, buildings and island counts together. This is a visual capture test without combat or turn restrictions. The middle islands have bridges. The high and low waterfall islands still need inter-level travel rules.

### Editor controls

- Drag to orbit. Right-drag or Shift-drag to pan. Scroll over a site to zoom in. Space restores the opening view.
- F plays the camera tour. Click or press Escape to stop. H hides the interface.
- T moves overhead. The height button cycles through all islands, the middle and low terraces, and the lowest terrace alone. G toggles the construction grid in Explore.
- Select a tool, then click a site or use the arrow keys and Enter. 0 explores, 1 builds a keep, 2 a factory, 3 an armory, 4 a farm, 5 a bridge 6 clears and 7 changes ownership. Buildings replace existing buildings.
- For a bridge choose two gold landings. After the first choice only matching destinations remain highlighted. Clear either end to remove a bridge. Z undoes the last edit.
- Click Sunrise to cycle through three lighting studies. N or the world button generates a new seed and discards edits. Reload to return to world 724.

### Editor design notes

The geography and the construction grid serve different purposes. A field of heights and irregular shorelines forms each mesh. A square plot is available where its corners have enough land and its center clears the river and steep hills. Empty plots retain vegetation until developed. A shadowed cliff can overlap the land below because a plot belongs to a specific island. The orthographic camera preserves the size of a plot at every height. A separate perspective skybox follows yaw and pitch while ignoring panning and zooming. The shader bakes the six cube faces on startup and on lighting changes. Cloud fields use world directions for continuity across face edges. The overhead view looks down through the lower clouds.

The three main islands use fixed anchors to register the river outlets with the next pool. Seed changes affect their contours, river bends, vegetation, settlements and the positions and sizes of the satellite islands. Water follows a curved ribbon with animated shader highlights and instanced spray. This is a visual model. Water has no resource effects or fluid simulation. Bridges require compatible rows or columns at one elevation. Some seeds have isolated satellites. The editor has no turn rules, persistence, AI, economy or gamepad support.

For a strategy trial, start with two islands competing for a shared outlet. Give the upstream player the choice to divert water to a factory for one turn or let it feed two downstream farms. Make the downstream player the owner of the quickest bridge to the next neutral island. Preview both consequences on the map before confirming. This tests whether elevation creates bargaining power without making high ground an automatic win.

## Development

The scene uses the vendored Three.js module and its [MIT license](vendor/LICENSE). No generated bitmaps or network calls are used. Run npm install once for local development, then npm run build to regenerate the HTML. With Chrome installed, npm test checks 100 seeded maps and construction rules, bundles both modes, then runs editor and campaign controls, placement, persistence and demo checks in headless Chrome.

[Overview](overview.png) · [Falls](falls.png) · [Construction view](plan.png) · [Dusk](dusk.png)

## Device previews

Run `node mac-check.cjs` with the development dependencies installed to measure animation callbacks during a full tour in a temporary Chrome window. The test uses a 1197 × 768 viewport at 2× device scale, with the canvas scale capped at 1.6. Callback rates are a measure of animation scheduling, not a count of frames presented by the display.

Run `npm run build` followed by `bash tv/build.sh` to package the offline WebView viewer with the local Android SDK. The separate Android application ID is `studio.roama.cascades`. On TV the scene uses a 1080p drawing buffer, Lambert lighting with per-face normals, a skybox converted to display colors at bake time and a smaller shadow map. The APK opens River Kingdoms by default. To run the old editor, add `--ez editor true` to the launch command. In that editor, left and right orbit, Up cycles light, Down cycles zoom, OK toggles the tour, and Back returns home before exiting. The TV controls support viewing and a central island capture preview. The full construction controls above are available in River Kingdoms on both desktop and TV.

## Profiling Big TV

Run the installed build with the following activity extras on the intended TV. Leave the remote idle during the test. The first run hides layers in turn, including a blank background pass. The second compares alternate shaders. Each run returns to the device defaults. The full baseline uses the previous standard material. The combined case matches the TV defaults. To start normally, omit the extras.

```sh
adb -s "$TV" shell am start -S -n studio.roama.cascades/.Main --ez profile true
# Wait for PROF done in the Cascades log before starting the second run.
adb -s "$TV" shell am start -S -n studio.roama.cascades/.Main --ez profile true --ez compare true
adb -s "$TV" logcat -d -s Cascades:I | grep PROF
```

The fixed cameras use world 724 at home and 0.48 zoom scale. Each sample skips ten warm-up frames and runs for at least 1.85 seconds and 25 intervals. The JSON fields record callback count, rate, mean and p95 interval in milliseconds, mean synchronous draw submission time, optional GPU timer results, draw calls and triangles. Big TV did not expose WebGL GPU timer queries. Rates include WebView scheduling and compositing effects. Tests are independent and their savings need not add up. See [layer samples](tv/profile.jsonl) and [shader comparisons](tv/compare.jsonl).

The TV build uses a local development keystore outside the published source. Set `SKIES_KEY` and `SKIES_KEY_PASS` to use a different development key.
