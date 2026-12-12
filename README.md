# Shattered Skies

[Play in a browser](https://shattered-skies.revision.site/) · [How to play](cascade/README.md) · [Balance report](https://shattered-skies.revision.site/balance.html) · [Playtest plan](cascade/balance/NEXT.md)

**The Cascades** is a turn-based strategy game for a shared screen. Rival kingdoms fight over a chain of floating islands. Descend waterfalls to claim foundries, invest in the highlands, or open a lift and give everyone a route back up. A lead can disappear when two rivals decide to help each other.

![Aiming across the islands](cascade/pad-aim.png)

## First game

On a computer, use the arrow keys, Enter and Escape. On Android TV, pass a remote or gamepad between turns. Choose **Play with CPUs**, highlight a match and press Right to pick each captain and the combat rule. Try two people, a Raider and a Builder in free-for-all.

Each player has two orders per turn. The highest score after ten rounds wins. In High Chance combat even a small garrison can hold out. Check the odds before you commit.

## Run locally

Open [cascade/Kingdoms.html](cascade/Kingdoms.html) directly in a WebGL browser. It contains the game and all its assets. [Cascades.html](cascade/Cascades.html) is the terrain editor.

Development uses Node.js and Chrome. From the repository root run

~~~sh
cd cascade
npm install
npm test
~~~

Run `npm run build` from that folder after editing the source. The build also writes the playable site to `site/`, the web root for revision.studio. For Android TV see [device previews](cascade/README.md#device-previews).

## Test the balance

The [offline lab](cascade/balance/README.md) runs the same terrain, building and combat rules as the game. It records each order type, tracks who loses ground, and compares strategies on the same maps. Open the [interactive report](https://shattered-skies.revision.site/balance.html) to explore 812,000 simulated games and replay selected matches.

The renderer uses [Three.js](cascade/vendor/LICENSE).
