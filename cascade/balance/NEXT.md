# Next playtests for Shattered Skies

## Keep everyone in the game

The first priority is how long someone waits after losing their last island. In the 48,000 four-rival games per rule, the first elimination occurred by round five in 30.7% of predictable games and 33.8% of High Chance games. Among those games, the first player out missed an average of 5.86 and 6.03 subsequent rounds respectively. That is most of a match.

| First elimination | Predictable | High Chance |
| --- | ---: | ---: |
| Round 3 | 3,679 | 5,634 |
| Round 4 | 5,399 | 5,556 |
| Round 5 | 5,675 | 5,036 |

Homes currently lose protection at the start of round three. Try extending it by one round first. A spike one round later would suggest the rule postpones the same problem.

### Test 1 · Compare opening rules

Run a paired screen on worlds 20000–20999. Rotate four captains through the same four seats for each rule. Keep geography and starting resources fixed. For High Chance, repeat the comparison with three different roll streams. The commands below use the existing harness from the cascade folder.

~~~sh
for combat in fixed chance; do
  trials=0
  if [ "$combat" = chance ]; then trials="0 1 2"; fi
  for trial in $trials; do
    for truce in 2 3; do
      out="balance/runs/opening-$combat-$trial-$truce"
      node balance/run.mjs --modes rivals --start 20000 --seeds 1000 \
        --schedule rotate --bots adaptive,raider,builder,warden \
        --combat "$combat" --trial "$trial" --truce "$truce" --out "$out"
      node balance/summarize.mjs "$out"
    done
  done
done
~~~

Compare each map with itself. For a first elimination in round r, count the remaining complete rounds using the length of history minus r. Count zero when nobody is eliminated. Average rotations and trials per seed before estimating the paired change and its 95% interval. Also check the first-exit histogram, close finishes, attacks on rivals through round five and win shares by style and seat.

Proposed targets for a follow-up test

- Reduce missed rounds per game by at least 20% and early exits to at most 25% in both rules.
- Keep close finishes and comebacks within three percentage points of the corresponding control or better.
- Preserve at least 90% of early rival attacks and a 20–30% win share for each of the four styles. Recheck Raider against three Opportunists so stalling stays risky.
- Retest promising results with all 24 permutations on fresh worlds 21000–21999. If extending the truce just moves the spike, test a single emergency retreat to an unclaimed neighboring island after a final loss. Require a legal destination, consume the next order and record whether the same player loses again within one round. That variant still needs implementation.

Inspect repeatable bad openings before changing the map generator. Start with predictable world 11027 and High Chance world 11985. Both had a round-three exit in the listed lineup. Compare the number of exits, free building plots, downhill commitments and threats to each Keep when protection ends.

~~~sh
npm run balance -- --schedule replay --modes rivals --start 11027 --bots adaptive,raider,builder,warden
npm run balance -- --schedule replay --modes rivals --combat chance --start 11985 --bots adaptive,raider,warden,builder
~~~

### Test 2 · Make alliances readable

Run three versions on the same four-player maps. Compare Adaptive with coalition behavior disabled, the current Adaptive policy, and a proposed policy that drops a shared target immediately after that player falls out of first. The third version needs implementation. Record how often two players attack a leader, how often they keep attacking after the lead changes, and how often the former leader recovers. On the TV, check whether the players can predict whom the captains will target using the visible score and stance. Try a temporary map marker only if the current hints are unclear.

### Test 3 · Keep surprises moving

High Chance produced an average of 8.4 upset cards per four-player game. The 90th percentile was 12. Compare the current eight-second, skippable story card with a proposed short banner for CPU-only fights. Keep the full story for any fight involving a person and make the last story readable on demand. Measure actual time until the next human order, immediate skips, accidental confirmations, and whether players can explain why the favorite lost. Keep the combat probabilities identical.

## Two short couch sessions

1. Play one predictable free-for-all and one High Chance game with two people, a Raider and a Builder. Swap human seats for the second game. On a second evening reverse the combat order. Record the world number, seat order and rules. Treat these as observations because the maps differ.
2. For each game record the first rival attack, first temporary alliance, largest reversal, first elimination, minutes the first player out waits, and any moment the controller is passed because the next action is unclear.
3. Ask each player separately which turn they would replay, when they thought the winner was decided, and whether they would play the same mode again. If players love a risky reversal but dislike the wait afterward, preserve the reversal and test the recovery rule.

The simulations estimate balance. Use the couch sessions to decide whether the changes are fun.
