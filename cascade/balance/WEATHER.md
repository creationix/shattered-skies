# Can someone get back into the game?

[Open the interactive comparison](Weather.html). This study compares the pre-weather game (labeled live rules in this report) with candidate changes. The subsequent TV playtest uses narrow relief and voluntary gifts. [See the playable rules](../README.md#weather-and-revival).

## A comeback worth bargaining for

Try a voluntary **Offer an island** order in free play. Pick the land on the map and name the fallen player. Show the troops, buildings, score transfer, open routes and who moves before their next turn. Let the recipient decline and keep playing the weather. An accepted gift takes one of the donor’s two orders. No fixed alliance, forced loyalty or protection. The recipient gets normal income on their next turn and can be attacked before that turn.

The lab transfers the island intact. The recipient keeps any ore from before elimination. A donor cannot give away their last island. For the main experiment the AI always gives at its first opportunity through round eight with at least three islands and an island worth at most two points. It offers to the first eligible fallen seat. Each seat can return once. Those limits keep the experiment from becoming a loop of gifts and last-round point dumping. The recipient always accepts in simulation. Acceptance and the on-map preview are proposals for playtesting.

On map 11027, Tide can give Sol **Seavale** in round three and share first with Sol. Giving **Redcrest** instead lets Sol take Thorncrest and Goldcrest in the same turn and eventually win outright. Without a gift, Iris wins 13–12. All three games use the same weather rules. This selected example illustrates possibilities, not typical odds.

## What to try first

Give fallen players one weather choice on their usual turn. Also give relief to a trailing player on one island if their best chance of getting a second island this turn is below one in three. Let the players bargain over gifts, and keep the computer from automatically giving land away. Test whether the recipient would prefer to keep their storms, and whether the donor can secure help against a common rival.

| Outcome | Predictable | High Chance |
| --- | ---: | ---: |
| Stuck turns per 100 games, live → narrow relief | 19.39 → 3.71 | 4.00 → 0.17 |
| Close finishes, live → narrow relief | 61.4% → 63.9% | 54.7% → 57.3% |
| Win share change from always sparing the last island under narrow relief | −0.54 ± 0.42 pp | −1.18 ± 0.52 pp |
| Defensible gift recipients taking a turn | 95.5% | 97.1% |
| Defensible gift recipients winning or tying | 8.0% | 7.7% |
| First donor win share, no gifts → defensible gifts | 35.6% → 18.3% | 36.5% → 17.6% |

The wider resource meter produced the most close finishes, but living players used about 2.8 or 4.1 weather events per game, compared with 0.89 or 0.24 for narrow relief. The narrower rule kept more turns focused on the land. In the separate border trial, the leaders gained 3.1 and 3.7 percentage points of win share when a rival gave away land. One extra storm did not reliably undo that advantage. A human promise to attack the leader could change this result.

## Who qualifies for weather?

An eliminated seat gets at most one event on its usual turn until the match ends. A squall removes up to two troops down to a minimum of one. A tailwind adds two troops to a rival of the target. The original study allowed weather to open a two-way crossing. The current simulator uses uphill wind instead. A living player can instead use rain for three troops locally. The primary affected island has a one-round cooldown. No event changes ownership or removes points directly. The captain chooses by a simple board heuristic, usually targeting the highest-scoring rival. Revenge targets the eliminator while still alive. Tied targets favor the earlier seat. A player can have no legal or useful event. The simulator processes skipped ghost seats after the engine has granted the next living seat its income.

Living relief starts in round three and requires trailing the leader. The narrow rule checks a lone island. Can the player capture any land with the two orders on hand? It considers recruitment, travel routes, protected homes, armor and splitting attacks. In predictable combat the test is binary. In High Chance a best modeled chance below one in three also qualifies. This is a design threshold. It uses the published odds with independent rolls and never reads the future roll stream.

The strictest test also requires that no affordable scoring building fits. The report calls that a stuck turn. Recruiting or setting up a later move may still be useful. Other trials give half a charge for one island or also give partial charge based on points, troops and production relative to the strongest player. The two partial-charge variants start at zero in Predictable and use a seeded random starting charge in High Chance. The one-third rule has no random qualification roll.

## Can we prove a player has lost?

For ordinary free play, count points on owned land. That sum cannot shrink. Divide by the number of surviving players and round up. At least one player must finish at or above that score. Now give the player being checked every advantage, including perfect combat, free routes and entirely cooperative enemies. Allow two points per remaining order for building or more for the most valuable distinct reachable captures. Bound future enemy improvements by both space and the number of intervening orders. If even this ceiling is below the floor, that player cannot win or tie. Otherwise the result is inconclusive. See [agency.mjs](agency.mjs).

For example, Iris starts round ten of map 11027 under live rules with two points. Three players hold 36 points, so at least one must reach 12. Even the optimistic ceiling for Iris is eight. This proof comes too late to help a kid stranded halfway through a game. The lab disables it when revival is possible because both the surviving player count and access to distant land can change. The local capture test still works.

## Reading the comparisons

- The main trial uses maps 20000–21999. Each map gets a shuffled roster of Raider, Builder, Adaptive and Warden, rotated through all four seats, under both combat rules. Ten policies and four paired tests give 224,000 games. The paired tests make one designated captain avoid taking the last island of any opponent. They test a blanket policy. A human could still benefit from selectively sparing one player.
- The border trial uses maps 22000–24999. It allows only one gift in a game. A donor at least three points behind gives a one-point island with an open route to a current leader. The three matched paths keep the land, give the island or give it with one last ghost storm on the recipient’s first turn in place of living relief. That adds 72,000 games. Leader win share counts the group tied for the lead at the offer.
- Within a comparison, the map, seats and initial combat rolls match. The runner checks the first offer is identical between treatments and control. Subsequent orders, draws and winners can diverge. First-donor win share is conditional on an offer and includes any later gifts under that policy. Ties split win credit. Approximate 95% margins use paired differences clustered by seed. The per-gift “won or tied” rate counts ties in full.
- The pilots with incorrect first-seat targeting are excluded. The regression test covers a leader in seat zero. Win share, activity and close scores are measurable proxies. The captains do not negotiate, deliberately defect or evaluate promises.

## Reproduce from the cascade folder

Use fresh output paths for each run. The example assumes Node 26. The report combines the two sets of aggregate results and generates the replay from the rules.

~~~sh
node balance/weather.test.mjs
node balance/weather-run.mjs 20000 2000 balance/runs/main.json
node balance/weather-run.mjs 22000 3000 balance/runs/front.json --front
node balance/weather-report.mjs balance/runs/main.json balance/runs/front.json
~~~
