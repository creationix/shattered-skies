# Bridges, the last turn and airships

## Wild weather and uphill travel

Updrafts are the only way uphill. Wild weather strikes once at a round boundary when no player has had a weather choice and nobody is waiting for a fallen turn. Player weather keeps its full power. Automatic events have half the troop effect rounded up, with unchanged bridge breaks and permanent updrafts.

In 5,000 matched games with wind-only travel there were 37,879 automatic events across 51,000 round boundaries. Other boundaries were reserved for player weather. On 42,417 turns where a captain began orders with land only below the highlands, there was no current route to the top on 21,981 turns. The captain had no route to *any* rival on just 39 turns. These are geography checks allowing any number of moves, bridge repairs and successful captures. They do not guarantee an affordable route this turn.

| Setup | Early knockout with purchasable crossings | Early knockout with wind only | No route to any rival / lower-level turns |
|---|---:|---:|---:|
| 4 seats, 10 rounds, Predictable | 16.7% | 15.7% | 0 / 6,175 |
| 4 seats, 10 rounds, High Chance | 23.4% | 22.5% | 30 / 5,597 |
| 6 seats, 12 rounds, Predictable | 18.4% | 17.6% | 1 / 15,567 |
| 6 seats, 12 rounds, High Chance | 23.8% | 22.9% | 8 / 15,078 |

Run `node balance/couch.mjs 250 4 10` and `node balance/couch.mjs 250 6 12` for the current rules. The remaining studies below predate the wind-only change and retain their original numbers.

## What to try with the family

Play six kingdoms for twelve rounds. Try a Raider and a Builder alongside four humans. Put a person in the first seat and another in the last. Swap those seats for a rematch. Watch for three things.

- Does someone spend an order breaking the road behind them after a raid? Does the rival rebuild or look downhill for a new front?
- Can a donor turn a persistent weather threat into a useful neighbor? Watch for the opposite problem too. Giving someone a hopeless island just before it's captured could waste their one revival.
- How many points can the last player take with donated orders after everyone else has put the controller down?

## Opening bridges

Each pair below uses the new weather and bridge orders. The difference is whether direct bridges between rival starting keeps begin open or broken. Both retain two rounds of protection. An early knockout means at least one player lost all land by the end of round five. A close finish is a margin of three points or less. Attacks exclude neutral land, aid and reinforcement.

| Seats and combat | Early knockout, open → broken | Attacks per game | Close finish | Winner came back |
|---|---:|---:|---:|---:|
| 4 Predictable | 23.5% → 16.5% | 28.4 → 29.9 | 61.9% → 63.9% | 33.1% → 35.5% |
| 4 High Chance | 27.8% → 21.1% | 22.7 → 24.4 | 58.9% → 58.4% | 34.3% → 37.3% |
| 6 Predictable | 26.6% → 17.7% | 45.6 → 48.7 | 71.4% → 73.7% | 49.4% → 52.8% |
| 6 High Chance | 29.9% → 24.1% | 36.3 → 38.7 | 68.1% → 73.3% | 50.7% → 54.1% |

A comeback counts a win or shared win by a player at least three points behind after round five. At least one pair of rival keeps touched on 211 of 250 four-player worlds and 204 of 250 six-player worlds. Starting those crossings broken reliably bought time. The number of attacks still rose in each group.

There is a cost. In six-player High Chance, Builder rose from 21.0% to 22.1% of wins while Raider fell from 14.5% to 11.9%. Patient went from 13.4% to 16.4%. In four-player Predictable, Builder rose from 25.0% to 34.0%. Try giving a captain who captures a rival island a single free retreat across the same bridge, with no second attack. Test this separately from other changes. Track whether it helps Raiders without giving leaders free chains of captures.

## Who gets the last move?

Six players, twelve rounds, starting gaps. Each row covers 1,500 games per combat rule. Ties split the win. Equal chances would give each seat 16.7%.

| Scoring or purchase rule | Predictable first / last | High Chance first / last |
|---|---:|---:|
| Current final map | 8.5% / 27.7% | 11.1% / 25.3% |
| No extra orders in the final round | 11.7% / 23.0% | 12.9% / 23.2% |
| Record each score at the end of that player's last turn | 17.0% / 15.6% | 16.6% / 16.6% |
| Add the personal score and final map score | 12.1% / 23.3% | 13.1% / 21.6% |

The purchase restriction was a separate replay. Close finishes rose from 72.2% to 75.3% in Predictable and 72.3% to 74.3% in High Chance. The restriction also reduced comebacks. Donations help a weaker rival act immediately if that rival is still waiting to play. The last player can spend freely because recipients have no turns left.

The last two rows rescore the same moves. Captains still plan for the original scoring. Recording personal scores removes the incentive to defend after scoring and can go too far. In four-player Predictable at ten rounds, the first seat then took 33.6% of wins and the last took 19.2%. Keep the current victory rule while testing alternatives. My next test would show two numbers during the final round, the score secured on your turn and the value you still hold. For four players, adding the two produced 27.1% first and 25.3% last, though seat three still lagged at 20.5%.

## Airship range

Count a surveyed same-level connection as a horizontal space even across a broken bridge. Count a pass or falls in either direction as a vertical space. A flight covers up to three horizontal spaces or a single vertical space with at most one horizontal space, in either order.

| Seats | Starting keeps checked | Mean destinations | At least one rival keep | Two or more rival keeps |
|---|---:|---:|---:|---:|
| 4 | 1,000 | 10.5 | 97.0% | 72.5% |
| 6 | 1,500 | 11.0 | 97.4% | 75.6% |
| 10 | 2,500 | 11.9 | 98.5% | 83.2% |

This is a reachability check. No airships are in the game yet. I would try a single visible ship per kingdom, built for four ore and one order. Load up to four soldiers while leaving one behind. A flight costs one order and ends movement for that ship this turn. Friendly deliveries land immediately. Over hostile land, the ship stays visible for a round. Next turn its owner can order a landing using normal combat odds or fly elsewhere. Allow the defender to reinforce or bargain for help. Preserve starting protection. Compare with immediate landings on the same maps before committing to artwork.

## Reproduce

Run from the cascade directory with Node. The first four commands cover 10,000 matches. The next two cover 6,000 more. The final command only checks geography. Seeds 26000–26249 are shared within each comparison. Each map rotates the listed captains through every seat. Four seats use Adaptive, Raider, Builder and Warden. Six add Opportunist and Patient. Both combat settings use the same starting maps. High Chance starts paired runs with identical random streams, which can diverge as battles change. These are cyclic rotations, so neighbor pairings stay fixed. Small differences deserve another sample.

~~~sh
node balance/couch.mjs 250 4 10 --calm --open
node balance/couch.mjs 250 4 10 --calm
node balance/couch.mjs 250 6 10 --calm --open
node balance/couch.mjs 250 6 10 --calm
node balance/couch.mjs 250 6 12 --calm
node balance/couch.mjs 250 6 12 --calm --cap
node balance/airspace.mjs
~~~

The `--calm` option suppresses automatic weather. Current builds use wind-only uphill travel, so rerunning the older experiments will give different totals. Use `--full-weather` to test stronger random events. The harness runs the live CPU decisions, plot surveys, weather and purchases. Humans alone initiate revivals. These matches cannot measure the value of forcing someone back into play or the promises people make on the couch. Test those at the table.
