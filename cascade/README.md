# The Cascades

## River Kingdoms

Open [Kingdoms.html](Kingdoms.html) in a desktop browser or launch Shattered Skies on Android TV or a phone. The offline game uses Three.js and WebGL. The Android app runs it in a WebView. Native apps show the version and build number in the bottom-right corner of the main menu. Two to ten players share the controls. The title screen offers **New match**, **How to play**, **Fly the Isles**, and **Settings**. When you have a saved match, **Continue** shows the current round and player. A completed game offers **Final score** and the island flyover. The game saves locally after each confirmed order. Opening setup and backing out keeps the save. Confirming a restart or starting a new match replaces it.

Choose **How to play** for a nine-page picture guide. Each page has one idea, and the pictures and button names follow the input in use. The first match also teaches itself. One tip at a time appears under the board and goes away once someone has done what it says. **Settings → First-match tips** turns the tips off or brings them back. Run `node guide.test.mjs` to check that every page stays short enough to read from a couch.

Use **Settings → Sound effects** to turn battle calls, construction sounds, weather and victory cues on or off. Each game starts at sunrise, reaches daylight halfway through the turns and ends at sunset. Each handoff gently changes the light. Taking time to plan costs no daylight. Resuming a match restores the sky for that turn.

On Mac, iPad and the web, smooth frame times enable bloom around the sun, bright water, route markers and vivid borders. A tight glow and a wider halo spread the light over nearby surfaces. Interface elements stay sharp. Sustained slow frames fade the effects out for the session. The game skips this pass on TV. To compare in a browser, use `?bloom=0` for the original picture or `?bloom=1` to force the effect. Run `BENCH=1 node bloom-play.cjs` for matched 1080p timing samples.

Flyovers add sun flare and depth of field when bloom is running. The focus stays on the crossing ahead. Depth of field retires first when frames slow down and is skipped above 4.4 million pixels. Compare `?bloom=1&lens=0`, `?bloom=1&lens=flare` and `?bloom=1&lens=1` with `BENCH=1 node lens-play.cjs` in Chrome. TV skips the lens effects.

Shadows use a cached variance shadow map. The game blurs it in two passes when the scenery changes. Flying, orbiting and changing the owner color reuse the result. The filter softens the trees and buildings and lets thin rail shadows fade on bridge decks. Run `node shadows-play.cjs` to check cache updates after construction and bridge changes.

Gold glints follow the selected island during orders and review. Mist and spray at river landings use a single draw per visible pool. The GPU animates them from fixed random seeds, independently of combat and weather.

Choose **Fly the Isles** on the title screen for an endless tour of your saved world or the opening landscape. Left and right change speed, confirm toggles route names and Back returns to the title. On a touch screen, tap the sky to restore the controls. The tour never changes your save.

**Settings** has three sound switches. **Sound effects** controls menu clicks, orders, weather and short fanfares. **Island ambience** adds wind, leaves and timber sounds. It starts off. **Victory music** plays [Above the Isles](sound/victory.mp3) once when flying from the final score. Back fades it out. A title tour never triggers the score, even with a completed save. On the first launch after upgrading, a previous Sound effects setting of Off also starts Victory music off.

Choose **New match** from the title screen or pause menu. Everything is on one screen. Tap or click any choice. On a gamepad, keyboard or remote, the arrows move and A, Enter or OK chooses. LB and RB switch players. Press Y on a gamepad or hold OK on a remote to start from anywhere.

Pick the number of players, then pick a player to set their people, their color and who plays them: a person or a CPU captain. P1 starts human. Everyone starts with a different people, and two players can share one. All fourteen colors stay in view and show who holds them. Taking a held color swaps the two. The map shows the world you will play and where each player starts. **New map** deals another. **Rounds** sets 5 to 50 turns per player and suggests two per player, with a minimum of 10. The next match starts from the same choices. Two to four players share 33 islands. From five through ten players, the map grows to 42, 51, 60, 66, 75 and 84 islands.

You get three actions each turn, plus one if you hold a Grand Clock. Take the last opposing island to win early or hold the most points at the end of the last round. A foundry island is worth three, a capital is worth two and other islands are worth one. Buildings transfer with ownership, including any extra points.

### Point, then choose

Every device works the same way: point at a place, then choose what to do there.

1. Move to any island, yours or not. The bar at the bottom shows what it holds and how an attack would go.
2. Press OK, A or Enter. A list shows what you can do there: Attack, Recruit, Build, Bring troops, Give troops, Break or Build bridge. You always point at the place the troops are going, never at where they come from. Choices you can't make yet stay in the list with the reason.
3. Choose one. Recruiting, bridges and extra actions happen at once, because the list already showed the price. Attacks and marches ask how many troops to send. Buildings ask where to put them. End turn asks once.

Back undoes one step at a time and opens the pause menu from the board. The turn menu holds what belongs to the turn and not to a place: End turn, Crafts, Extra action and Whole world.

| | TV remote | Gamepad | Keyboard and mouse |
| --- | --- | --- | --- |
| Move to an island | Arrows | Left stick or D-pad | Arrows, or click it |
| Choose | OK | A | Enter |
| Turn menu | Hold OK | Y | M |
| Go back | Back | B | Esc |
| Next of your islands | | LB and RB | Tab |
| Build here | | X | B |
| Turn a building | Hold OK | LB and RB | R |
| Move the view | | | Drag |
| Turn the view | | | Right-drag or Shift-drag |
| Zoom | Whole world | Whole world | Scroll or pinch |
| Reset the view | | Click the right stick | 0 |

When choosing troops, left and right change the number. If several islands can join, up and down switch between them.

The view looks steeply down so no island hides another, and it never turns by itself, so left on the screen stays left on the map. A remote or gamepad has two views: close, and **Whole world** from the turn menu. An arrow goes to the nearest island in that direction. `node pointing.test.mjs` checks that the arrows can reach every island from every other one, on maps for two to ten players and at several angles.

### Rules

- Bridges go both ways. In new games, direct bridges between rival capitals begin broken. Amber posts mark the ends. Choose **Break bridge** for 2 ore or **Build bridge** for 1 ore. Go to either bank to find it in the list. Either one takes an action. Either bank can restore the crossing. A rebuilt bridge opens immediately, but the two-round protection on capitals still applies.
- Waterfalls carry troops down. Look for rising wind at a dry pass or beside a waterfall to go back up. An updraft lasts for the rest of the match and any kingdom can use it. Leave one troop behind. Each defender cancels one attacker, and a tie keeps the defending flag. After your final action, inspect the result on the island. Press A to end your turn, then pass the controller. As you pass, the camera moves to the next player’s opening island and its neighbors. Fallen players see the full map. Only a fresh A press starts the next human turn. With a remote use OK, or Enter on a keyboard. Choosing End turn or skipping weather already confirms that you want to pass.
- Beginning in round two you get one ore plus one per Mine and one per Ore Rig. Look for a mining tower with a brass wheel and two ore carts. A Foundry with a molten bowl scores three points and produces no ore of its own. Check your income at handoff. Capitals and Farms, including those you build, each gain a troop locally. Recruit three troops for two ore.
- Choose **Extra action** in the turn menu before spending your last action. Donate 4 ore for one extra action this turn and 6 for a second. You spend only ore. Buying with one action left gives you two. The lowest-scoring rival who still owns land receives the full amount. Ties go to the player with less ore, then the next in turn order. The list names the recipient. Fixed teammates cannot receive donations. Unspent ore carries over. Unused actions expire.
- To build, choose a plan, then move it onto open ground. The block by the white square stays put when the building turns. Red squares are blocked. Back returns to the plans.

### Touch on iPad and in the browser

On a touchscreen PC, touch the screen to bring up touch controls. A key press or mouse click switches back to keyboard and mouse. Moving the mouse alone leaves the current controls in place.

Tap any island, bridge or waterfall. Buttons appear with what you can do there. Tap open sky to put them away.

Drag with one finger to move the world. Pinch to zoom and twist to turn it. The view stays where you leave it. **Whole world** zooms out to every island and back. During construction, drag the building to move it and tap the ground to turn it.

The iPad app runs the same game offline. Run `npm run build` in this directory before building the Skies scheme in [Xcode](ipad/Skies.xcodeproj). Choose a signing team for physical devices.

### Weather and revival

**Wild weather** strikes once between rounds when nobody had a weather choice and no fallen kingdom is waiting to cast. This works in duels and team games too. The game picks an available event type at random, then a legal target. Wild Skyfire takes up to two troops. A wild Quake takes at most one and breaks a bridge. Spring rain and Tailwind add two troops each. Updraft opens the usual uphill route. Player-controlled weather retains its full strength. Capitals and their bridges are safe from damage for the first two rounds. The event costs no orders and plays before the next handoff. A player choosing Pass keeps the skies clear of automatic weather that round. There is no event after the final score.

Three to ten players can use weather in free-for-all. If you lose your last island, you still get a turn.

1. Choose the weather and commit with A or OK. Select Pass to skip before committing. Your choice survives the menu, a change of controller and a reload.
2. Use the stick or arrows to move among eligible islands.
3. Confirm to inspect the target up close. Confirm again to cast. Back from review lets you change the target only. For Quake, use left or right in review to choose which bridge will break.

Skyfire removes up to four troops. Quake breaks one bridge until rebuilt and removes up to two troops from the selected bank. Both leave at least one troop. Tailwind gives a rival three troops. Updraft creates a persistent uphill route at a dry pass or waterfall. At least one endpoint must be claimed and the lower island must be off cooldown. A waterfall alongside it still flows down, while a dry pass stays closed downhill. The affected island has a one-round cooldown.

Starting in round three, a trailing player on one island also gets a free weather choice before your orders if their best chance of taking another island this turn is below one in three. Rain can add four troops to their island.

To bring back a fallen player, own at least two islands. Go to the one you want to give away, choose **Give to** that kingdom and confirm. The donor confirms once. The recipient cannot refuse. One order transfers the whole island, troops, buildings and points immediately. The recipient plays in their next normal slot if they still hold land. Each player may return once. CPUs cast weather and can receive islands. Only humans initiate a revival.

### Changing who plays

At a handoff or during a CPU preview, press **B**, **Menu** or **Back** to pause. Choose **Player controls**. Up and down select any kingdom, including one casting weather. Left or right switches Human and CPU. Press A or OK to apply all changes and resume, or B to discard them. A returning human gets a fresh handoff. A substitute uses the previous strategy or Adaptive. This keeps all confirmed orders, resources, alliances and scores intact.

A human’s unexpected High Chance outcome stays up until dismissed, even on the final order. Fast-forward shows CPU upsets in a brief banner without pausing play.

### Playing with computer opponents

Pick a player in **New match**, then choose Human or a CPU captain. New captains default to Adaptive. The game shows the captain's current aim during its turn. Press A during a CPU turn to fast-forward until a human plays.

Raider attacks early. Builder invests in production. Warden protects exposed land. Patient avoids attacking rivals for the first half of the match, up to five rounds. Opportunist can break that waiting period to counter a threat or take exposed land. Classic uses the original priorities. The modern captains can independently target a dangerous leader or give just enough aid to keep a valuable island out of the leader's hands. They look one order ahead for routes through a newly captured island, reserve troops against likely counterattacks and reconsider after each order. In the final round they compare the points from construction with the possible score swing from a capture. They use visible odds without reading upcoming rolls.

In new games, rival capitals are protected through round two. The first side in duels and two-versus-two starts with one extra ore per player to offset the advantage of playing last. These changes do not reassign existing saves.

**B → Settings → Combat → Left or Right** changes combat in the current match without spending an order. Predictable is the default. In High Chance, [review the percentage](chance-preview.png) before committing. Three attackers against one defender have an 84% chance, one against three about 16%, and equal strength gives 50%. Armories add four to defending strength. Surprising victories get a [battle report](chance-upset.png). Press A to continue.

See the [interactive tournament results](balance/Results.html) and [offline simulation instructions](balance/README.md).

For fixed teams, set three or four players in **New match**, then change **Sides** to 2 vs 1 or 2 vs 2. P1 and P2 share a team. Set each seat to Human or CPU independently.

In a free-for-all, each color scores separately. Make deals out loud. Go to another player's island and choose **Give troops** instead of **Attack**. A gift costs one action. The recipient keeps the troops and nobody is bound by a truce. Computer captains can receive gifts, but they make their own decisions each turn.

Fixed teams share points and can reinforce each other. To separate the scores mid-game, choose **Settings → Switch to free-for-all**. This keeps the map, troops, buildings, ore and remaining orders. Restoring fixed teams requires starting a new match.

### Mouse and gamepad

On Mac or in a desktop browser, click an island to see its choices. Drag to move the world, and right-drag or Shift-drag to turn it. Scroll or pinch to zoom at the pointer. Press **0** to reset the view.

In Chrome, focus the game, press and release a button to connect a standard gamepad, then use the controller. One controller can be passed around. The button names on screen change as you switch between the controller and a remote or keyboard. The left stick points in any direction, not only four. The amount of stick or trigger travel controls the speed of the view.

You can turn the view during computer turns, troop movements, weather, results and controller handoffs. During a computer turn, the remote's arrows do the same.

[Pointing](pad-aim.png) · [Whole world](atlas.png) · [Rotating a building](pad-place.png)

### Building costs

The great engines keep the islands aloft. A **Mine** works an exposed seam. An **Ore Rig** uses a steam winch to reach buried ore, so you can build it anywhere its footprint fits. **Foundries** cast replacement gears for the engines. A Foundry's 3 points reflect the kingdoms' dependence on that craft. Only Mines and Ore Rigs add ore to your base income.

A **Capital** has a great dome, flies a high pennant and supplies its garrison. New capitals spread over a 3 × 2 palace site where space allows. A **Keep** claims territory for the crown and a **Guildhall** earns the local guilds' support. Both give points for as long as you hold the island. A **Sky Harbor** is a one-point island with a landing beacon. A **Farm** feeds new troops, a **Watchtower** gives early warning and an **Armory** equips the whole garrison.

[See the building models](buildings.png)

| Building | Footprint | Ore | Benefit |
| --- | --- | ---: | --- |
| Watchtower | 1 square | 1 | Adds 2 defense in every battle |
| Guildhall | 1 × 2 | 1 | 1 point |
| Farm | Three-square L | 2 | 1 local troop each turn |
| Ore Rig | Four-square L | 3 | 1 ore each turn |
| Armory | Four-square T | 2 | Adds 4 defense per Armory in every battle |
| Keep | 2 × 2 | 3 | 2 points |
| Grand Clock | 3 × 3 with opposite corners empty | 7 | 1 extra order at the start of every turn |

The Grand Clock rings across the kingdom to coordinate a third order. Its first bell sounds on the next turn of whoever owns it. Capturing the island takes the bonus, and it travels with any gift of the island. Multiple clocks still grant just one extra order per kingdom. You cannot commission a second while you hold one. You can still donate ore for up to two more orders.

Gold outlines show land the current building can use in at least one rotation. A Watchtower can fill any spare square. All designs cost one order. Each model uses a continuous foundation traced around the occupied squares. The renderer batches structures and foliage together per island. Rivers, cliffs, flags, original settlements and transport landings limit where a building fits. Small outlying islands may have no spare land.

[World map](atlas.png) · [Placement](position.png) · [Rotation](rotate.png)

### Crafts

A kingdom learns crafts with ore. Learning takes no action, and you can learn one each turn. Each craft opens the next one in its branch. Every four islands you hold add 1 ore to the price, so smaller kingdoms can catch up.

| Branch | Craft | Ore | Benefit |
| --- | --- | ---: | --- |
| Rim | Prospecting | 4 | 1 more ore from each Mine and Capital |
| Rim | Windriding | 3 | March up waterfalls and dry passes, ignore armor when attacking along them, and train Windriders |
| Rim | Blasting | 4 | Train Sappers |
| Rim | Skyships | 5 | Train Airships |
| Valley | Harvest | 3 | 1 more troop from each Farm |
| Valley | Muster | 3 | Recruit 5 troops instead of 3 |
| Valley | Chivalry | 4 | Train Champions |
| Valley | Roads | 4 | March in one action between any two of your islands that your land joins |
| Hold | Ramparts | 3 | 1 more guard on every island you hold, and train Archers |
| Hold | Coronation | 5 | 2 more points from each Capital |
| Hold | Monuments | 5 | 1 more point for each level your islands have gained |
| Hold | Anchors | 5 | 2 more guard on every island, and rival Airships can't land on them |

On touch, tap **Crafts** beside Menu. On a keyboard, gamepad or remote, find **Crafts** in the turn menu. Colored dots on a card show which rivals know it. Saved matches pick crafts up where they left off.

Raider and Opportunist lean toward the Rim, Builder and Patient toward the Valley and Warden toward the Hold. Adaptive varies by seat and world. To measure a change, run `node balance/crafts.mjs 4 30001 200 free`. Replace `free` with a path such as `harvest+muster` to make one seat follow it, `none` to keep that seat from learning or `off` to play without crafts.

### Island levels

Islands grow as you build on them. The second building brings level 2 and the fourth brings level 3. Each level offers two rewards and you pick one as you place the building. It costs nothing extra.

| Level | Reward | Benefit |
| --- | --- | --- |
| 2 | Market | 1 more ore each turn |
| 2 | Militia | 4 troops now |
| 3 | Gardens | 3 more points |
| 3 | Citadel | 5 more defense |

Rewards stay with the island, so a capture takes them too. The banner shows II or III. To measure a pair, run `node balance/crafts.mjs 4 30001 200 militia+gardens`. Use `flat` for a seat that ignores levels when it picks what to build.

### The Great Engine

One island in the basin carries the Great Engine, a brass orrery guarded by 3 troops. It stands where every capital can reach it in about as many marches. It adds 1 point to its island. Each time its holder banks, it speeds up and adds 1 more, up to 4. A capture slows it back to 1. The banner shows a gear, and the projected score counts the speed still to come.

### Peoples

Every kingdom has a people. They start with one craft already learned, have a power of their own and train a troop nobody else can. `peoples.mjs` holds the list.

| People | First craft | Power | Their troop |
| --- | --- | --- | --- |
| Falconers | Prospecting | One march a turn between your own islands takes no action | Falcons |
| Merchants | Prospecting | Extra actions cost 2 less ore | Sellswords |
| Shepherds | Harvest | Every Farm you build brings 4 troops | Rangers |
| Corsairs | Harvest | 3 more troops when you take a rival's island | Boarders |
| Stonefolk | Ramparts | 3 more guard on your Capitals | Shieldbearers |
| Tinkers | Ramparts | Your first building each turn costs 1 less ore, but never less than 1 | Golems |

Matches saved before peoples carry on without them. To measure a change, run `PEOPLES=deal node balance/crafts.mjs 4 30001 200 free` and compare the wins under `peoples`. Use `PEOPLES=start` to give everyone only their first craft, or add `NOTROOP=falconers` to take one people's troop away.

### Special troops

| Troops | Who can train them | Ore | What they do |
| --- | --- | ---: | --- |
| 1 Airship | Skyships | 4 | Each flies 4 troops to any island two crossings away |
| 2 Sappers | Blasting | 4 | Each breaks 3 armor or guard |
| 2 Falcons | Falconers | 3 | Each attacks as two and flies home if beaten |
| 3 Boarders | Corsairs | 3 | +2 ore when they help take an island |
| 3 Windriders | Windriding | 4 | Each attacks as two |
| 3 Golems | Tinkers | 4 | Each fights as two |
| 3 Champions | Chivalry | 6 | Each fights as three |
| 3 Sellswords | Merchants | 2 | Once a turn, hiring takes no action |
| 3 Rangers | Shepherds | 2 | +1 troop a turn on their island |
| 3 Archers | Ramparts | 3 | Each defends as two |
| 3 Shieldbearers | Stonefolk | 4 | Each defends as three |

Airships fly over gaps, broken bridges and waterfalls to any island two crossings away that troops on foot can't reach. Each carries four, itself included, and the flight shows as a high arc. Islands next door can't join a flight. With Roads, a march between two of your islands follows your own land, however far, as one action.

They are part of an island's garrison and you never have to sort them. Rangers, Archers and Shieldbearers stay home as long as others can march. Ordinary troops fall before any of them. With one or two kinds to choose from, each has its own line in the list. With more, they share a line called **Special troops**. Badges on the banner count them.

### Awards

The final score gives every player a different award, such as Most generous, Biggest upset or Engine keeper. `awards.mjs` counts what each kingdom does during the match. The lowest score chooses first, from the things they did more of than anyone else.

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

The geography and the construction grid serve different purposes. A field of heights and irregular shorelines forms each mesh. A square plot is available where its corners have enough land and its center clears the river and steep hills. Empty plots retain vegetation until developed. A shadowed cliff can overlap the land below because a plot belongs to a specific island. The orthographic camera preserves the size of a plot at every height. A separate perspective skybox follows yaw and pitch while ignoring panning and zooming. The shader bakes the cloud, mountain and sun layers into six cube faces once at startup. A changing palette colors the sky, lights, water and flyover fog. Cloud fields use world directions for continuity across face edges. The overhead view looks down through the lower clouds.

The three main islands use fixed anchors to register the river outlets with the next pool. Seed changes affect their contours, river bends, vegetation, settlements and the positions and sizes of the satellite islands. Water follows a curved ribbon with animated shader highlights and instanced spray. This is a visual model. Water has no resource effects or fluid simulation. Bridges require compatible rows or columns at one elevation. Some seeds have isolated satellites. The editor has no turn rules, persistence, AI, economy or gamepad support.

For a strategy trial, start with two islands competing for a shared outlet. Give the upstream player the choice to divert water to a factory for one turn or let it feed two downstream farms. Make the downstream player the owner of the quickest bridge to the next neutral island. Preview both consequences on the map before confirming. This tests whether elevation creates bargaining power without making high ground an automatic win.

## Development

The scene uses the vendored Three.js module and its [MIT license](vendor/LICENSE). No generated bitmaps or network calls are used. Run npm install once for local development, then npm run build to regenerate the HTML. With Chrome installed, npm test checks 100 seeded maps and construction rules, bundles both modes, then runs editor and campaign controls, placement, persistence and demo checks in headless Chrome.

[Overview](overview.png) · [Falls](falls.png) · [Construction view](plan.png) · [Dusk](dusk.png)

## Device previews

On Android, reopening Shattered Skies from Home should return to the same screen, including a running flight. To check this, open New match, change the player count, then go Home and reopen the game three times. The selected count should survive. Run the following command with `TV` set to the device address. There should be one matching activity with the same ID after each launch.

~~~sh
adb -s "$TV" shell dumpsys activity activities | grep 'Hist .*studio.roama.cascades'
~~~

Back out of setup and choose **Fly the Isles**. Watch the actual picture as well as the callback rate. A lost WebGL context can leave callbacks running even while the screen is blank. If graphics cannot recover within four seconds, Android offers a native button to reopen the game. Choose **Continue** on the title screen to return to the last confirmed order. The flight itself never updates a save.

Run `node mac-check.cjs` with the development dependencies installed to measure animation callbacks during a full tour in a temporary Chrome window. The test uses a 1197 × 768 viewport at 2× device scale, with the canvas scale capped at 1.6. Callback rates are a measure of animation scheduling, not a count of frames presented by the display.

Run `npm run build` followed by `bash tv/build.sh` to package the offline WebView viewer with the local Android SDK. The same APK uses touch controls on phones and remote or gamepad controls on TVs. Its Android application ID is `studio.roama.cascades`. On TV the scene uses a 1080p drawing buffer, Lambert lighting with per-face normals, a sky palette converted to display colors before drawing and a smaller shadow map. The APK opens Shattered Skies by default. To run the old editor, add `--ez editor true` to the launch command. In that editor, left and right orbit, Up cycles light, Down cycles zoom, OK toggles the tour, and Back returns home before exiting. The TV controls support viewing and a central island capture preview. The full construction controls above are available in River Kingdoms on both desktop and TV.

## Profiling Big TV

The campaign benchmark uses a temporary World 733 with four and ten players. It measures the usual close view, the widest full-detail view at the lowest angle a player can reach, and the whole world. On a TV the camera rises to look straight down as it zooms out, and from there the renderer skips the lower cliff, roots, pebbles and some foliage. Tilting the stick cannot bring them back. Drawing ten players' islands in full once hung Big TV's graphics chip, so `node particles-play.cjs` checks that no tilt or zoom can do it.

```sh
adb -s "$TV" shell am start -S -n studio.roama.cascades/.Main --ez benchmark true
adb -s "$TV" logcat -T 1 -s Cascades:I | grep MapBench
```

Each sample runs for five seconds after warmup. The test skips the saved match. Start the activity again without extras to return manually. On December 19, 2026, three runs on Big TV at 1080p gave 30.5 callbacks/s close up, 26 tilted and 43 for the whole world with 33 islands, and 18 tilted and 25 for the whole world with 84 islands.

### Editor benchmarks

Run the installed build with the following activity extras on the intended TV. Leave the remote idle during the test. The first run hides layers in turn, including a blank background pass. The second compares alternate shaders. Each run returns to the device defaults. The full baseline uses the previous standard material. The combined case matches the TV defaults. To start normally, omit the extras.

```sh
adb -s "$TV" shell am start -S -n studio.roama.cascades/.Main --ez profile true
# Wait for PROF done in the Cascades log before starting the second run.
adb -s "$TV" shell am start -S -n studio.roama.cascades/.Main --ez profile true --ez compare true
adb -s "$TV" logcat -d -s Cascades:I | grep PROF
```

The fixed cameras use world 724 at home and 0.48 zoom scale. Each sample skips ten warm-up frames and runs for at least 1.85 seconds and 25 intervals. The JSON fields record callback count, rate, mean and p95 interval in milliseconds, mean synchronous draw submission time, optional GPU timer results, draw calls and triangles. Big TV did not expose WebGL GPU timer queries. Rates include WebView scheduling and compositing effects. Tests are independent and their savings need not add up. See [layer samples](tv/profile.jsonl) and [shader comparisons](tv/compare.jsonl).

The TV build uses a local development keystore outside the published source. Set `SKIES_KEY` and `SKIES_KEY_PASS` to use a different development key.


## Encantis modules

[Terrain](encantis/terrain.ents) generates the surface, cliffs and hanging rocks. Rivers and placement surveys sample the same height field. [Town](encantis/town.ents) generates the architecture on top of the footprint foundations. Each design is cached once per size and colored when placed or captured. The internal save keys for Ore Rig and Guildhall remain `Factory` and `Depot`. [Tactics](encantis/tactics.ents) scores threats, troop commitments, follow-up captures and final standings. JavaScript handles legal moves, captain personalities, construction and rendering.

The generated `.wasm.js` files embed the release modules so the standalone pages, device apps and Node simulations all work offline. Playing and packing the game use these files directly. After editing the Encantis source, rebuild them with the Encantis version pinned in [versions](encantis/versions), on PATH or named by `ENCANTIS`. The build refuses any other version.

~~~sh
npm run encantis
encantis test encantis/tactics.ents
node encantis/build.mjs --check
node encantis/terrain.test.mjs
node encantis/town.test.mjs
node encantis/bridges.test.mjs
node captain.test.mjs
npm run build
~~~

## Audio sources and rebuilds

[Above the Isles](sound/victory.mjs) is a new instrumental arrangement of Gustav Holst’s public-domain [Thaxted](https://hymnary.org/tune/thaxted_holst), from *Jupiter*. The [orchestra](sound/render.mjs) and [effect bank](sound/pack.mjs) use [VS Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE) under CC0 1.0. Sam Gossner and Simon Dalzell recorded the instruments. Elan Hickler cut the samples.

After installing the development dependencies on macOS, run `node sound/pack.mjs` and `node sound/victory.mjs` to regenerate the bank and score. These optional tools cache selected WAVs from a pinned revision in `balance/runs/audio`. Run `npm run build` to embed the new sounds. The shipped game works offline. Event sounds use short PCM recordings. Ambience generates about 1.1 MiB of PCM when enabled. The victory piece is an MP3 decoded into memory at flight start, with no AAC dependency. Run `node audio.test.cjs` and `node tour-play.cjs` to check levels, mute, cancellation and victory playback in muted Chrome.
