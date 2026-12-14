# The Cascades · Balance lab

[Read the latest bridge, final-turn and airship study](COUCH.md) for the current rules.

[Open the interactive results](Results.html) or [preview the first page](results.png). The report is one offline file. The runners need a modern Node.js installation. They ran on Node 26. Run the examples from the cascade folder. No browser, GPU or TV is needed for the simulations.

[Explore weather and island gifts](Weather.html) in a separate set of 296,000 free-for-all games. [Read the rules and reproduce the experiment](WEATHER.md).

## What the data says

The report counts 812,000 simulated games across 6,000 distinct worlds. Its 18 experiments revisit seeds. The four-rival comparison uses all 24 ways of seating Adaptive, Builder, Raider and Warden on 2,000 maps per combat rule. Win share splits ties evenly.

| Four-rival metric | Original, all Classic | Four styles, predictable | Four styles, High Chance |
| --- | ---: | ---: | ---: |
| Finish within 3 points | 45.6% | 61.7% | 55.3% |
| At least one outright lead change | 73.8% | 83.6% | 84.0% |
| Winner came from 3+ behind after round 5 | 10.6% | 23.1% | 23.6% |
| Someone eliminated by round 5 | 49.7% | 30.7% | 33.8% |
| Two rivals attacked the same late leader | 27.2% | 51.4% | 46.3% |

The main comparison changes both the players and the rules. The controlled comparisons isolate some effects. With identical Adaptive captains and predictable combat, switching on coalition behavior raised close finishes from 37.4% to 59.7%. It also raised wins from three or more points behind at halfway from 15.5% to 21.1%. The coalition target comes from the standings at the beginning of the round. Captains check current scores before acting so that a former leader who falls behind can escape the pressure. No human identity enters the decision.

A lone Raider against three Patient captains earned 37.7% in predictable combat. Substituting Opportunists who can break their waiting period cut that to 29.1%. In High Chance the equivalent numbers were 33.7% and 27.5%. On 2,000 fresh maps with varied opponents, Opportunist earned 20.7% and 21.1% respectively. Aggression pays. Waiting for an opening can work, but a rigid refusal to attack often gives up too much land.

For family play, try two humans against a Raider and Builder in free-for-all. Watch how long someone who loses their last island has to wait, whether the leader can see a coalition coming, and whether the upset stories interrupt a good turn. The models cannot measure enjoyment or how siblings bargain. In four-player High Chance, surprise results averaged 8.4 per game. Two-versus-one is deliberately easy practice. Duel Raiders still have an edge in predictable combat.

## Compare captain versions

Run `node balance/faceoff.mjs path/to/older/captain.mjs 6500` against an earlier checkout with a compatible `decide(g)` export. Keep that checkout’s imports and compiled modules beside it. Add a final argument such as `3` for a quick run on three seeds per map size. Using the current captain as its own reference should give exactly 50% win share in every row.

Each game alternates seats between two versions of Adaptive, then repeats with the seats swapped. Both versions use the current game rules, a shared weather policy and the same starting roll stream. Each row reports the current version’s percentage of win credit with ties split evenly, the average per-player score difference, chain attempts and voluntary turn endings [previous, current].

The Encantis planner earned 56.4% across 1,440 free-for-all matches against the previous JavaScript planner starting at seed 6500. The ten-player Predictable result is close to even and has the smallest sample.

| Players | Rounds | Games per combat rule | Predictable | High Chance |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 10 | 400 | 54.8% | 54.4% |
| 4 | 10 | 240 | 53.8% | 63.5% |
| 10 | 20 | 80 | 49.4% | 67.9% |

## Grand Clock trial

Run `node balance/clock.mjs 7 120 9600` for 1,120 games starting at seed 9600. The first argument sets the construction price, the second the number of four-player seeds. The ten-player sample uses a third as many seeds. Half the Adaptive seats can commission a Clock. Everyone can capture and use one. The groups swap seats on each seed and play both combat rules. The resulting `share` measures the win credit of the group with the option to build, counting ties fractionally. `firstWon` is conditional on building first, which favors players already rich enough to afford it.

## Run an experiment

~~~sh
npm run balance -- --seeds 2000 --start 20000 --schedule rotate --bots raider,warden,builder,adaptive,opportunist --modes rivals,triangle,duel --combat chance --out balance/runs/example
node balance/summarize.mjs balance/runs/example
npm run balance -- --schedule replay --start 724 --modes rivals --bots raider,opportunist,builder,adaptive --combat chance
~~~

A run writes a new directory and refuses to overwrite an existing configuration. Without an output path it picks a timestamp. The configuration records parameters, runtime and source hashes. games.ndjson.gz has one JSON object per game and mode, in seed order. complete.json distinguishes executed simulations from rows. summary.json groups by mode and composition. Examples in the dashboard have their own replay commands. For exact replay, use the same rules, source version, seed, ordered roster, trial, bonus and numeric offset. A trial selects a different deterministic roll stream for the same world. The live game instead chooses a fresh stream once per match and saves its position. Reviewing and canceling consume no rolls.

| Schedule | What it tests |
| --- | --- |
| mirror | Each listed captain plays every seat against copies of itself. |
| rotate | Draw one ordered roster per seed without replacement and cycle it through every seat. |
| permutations | Every ordered lineup without replacement. Four styles yield 24 four-player games per map. |
| all | Every ordered lineup with replacement. Seven styles yield 2,401 four-player games per map. Budget for exponential growth. |
| replay | One ordered roster, with an action log, stances, outcomes and score after each order. |

Use adaptive, raider, builder, warden, patient, opportunist or classic. The lab-only independent control is Adaptive with leader targeting and cross-rival gifts disabled. Modes are rivals, triangle, trio, solo, alliance, practice, duel, local2, local3 and local4. All human seats use the supplied strategies. Equivalent free-for-all lineups with the same map, player count and rules are simulated once per seed. They have separate mode rows so they can be filtered independently. Do not pool those duplicate rows for significance tests.

Use --jobs to bound worker count, --trial to change rolls, --offset cycle to rotate starting holdings in free play, --bonus 1000 to give the first seat a trial extra troop, --seating original for the old positions and --truce 0 to remove home protection. The current settings are balanced seating, two protected rounds and v4. The original rules comparison uses v1 with original seating and no truce. v2 tested full aggression at a shared front and different starts. v3 limits the response to a threatening neighbor or a deficit and adjusts starts. v4 adds one ore to each member of the first side in duels and two-versus-two. The four-player free-for-all behaves identically in all four variants with the same seating and truce.

~~~sh
npm run league
node balance/verify.cjs
~~~

The league command creates a new timestamped run folder and rebuilds Results.html. The browser verification uses Playwright and Chrome. The stored league uses worlds 10000–11999 for the main controls and permutations, 12000–13999 for randomized rosters, and 14000–15999 for the smaller-mode trials. All seven selectable strategies were also run with replacement in both modes of combat across all ten configurations on world 724 as a separate coverage check. That adds 11,074 actual simulations outside the report. It tests legality and termination on one map. It is not a population estimate.

## Reading a game record

- History contains round-end points per side. Changes compare successive unique leaders, ignoring ties. A shared target requires attacks by two distinct sides on the outright round-opening leader within a single round from seven onwards. It does not require formal agreements. A late swing means all winners trailed before the final round.
- Seats include openings, build mix, orders, rival captures, neutral claims, aid, unused orders, elimination round and time spent in each stance. The extended patience studies also record early attacks and risky attacks against rival-held land. Repeat captures count an island taken from a rival again within one round.
- High Chance uses attacker strength raised to 1.5 divided by the sum of both strengths raised to 1.5. Empty, unfortified land is certain. Losing forces are removed and the winner keeps the strength difference with at least one survivor, capped by actual troops. Armor never creates troops. Surprise counts include a favored attack failing. Underdog wins count weaker attackers succeeding. Story selection is cosmetic and consumes no combat randomness.
- Intervals in the dashboard use the standard error of map means times 1.96. Rotations of one map are correlated. Team captains receive their side’s share of the result. The displayed ranges describe simulation variation across maps. The same seeds were used to compare rule changes. The results do not predict a particular child's win rate.

## Design references

[Generating Diverse and Competitive Play-Styles for Strategy Games](https://arxiv.org/abs/2104.08641) motivated comparing behavior alongside win rate. [Metagame Autobalancing for Competitive Multiplayer Games](https://arxiv.org/abs/2006.04419) motivated testing specific opponent mixes. The captains here use transparent order scoring and public information. The simulator uses the same generation, terrain survey, placement, legal-order checks and resolution code as the game.

[Next balance experiments and couch playtests](NEXT.md)
