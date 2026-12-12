#!/bin/sh
# Reproduce all panels. CLI simulations default to the current game (v4).
set -eu
cd "$(dirname "$0")/.."
out=${1:-balance/runs/league-$(date +%Y%m%d-%H%M%S)}
run() {
 label=$1
 start=$2
 variant=$3
 shift 3
 node balance/run.mjs --out "$out/$label" --start "$start" --variant "$variant" --seeds 2000 "$@"
}
core=adaptive,raider,builder,warden
run baseline 10000 v1 --bots classic --truce 0 --seating original
run controls 10000 v1 --bots classic,independent,adaptive
for c in fixed chance; do
 run "$c" 10000 v1 --schedule permutations --bots "$core" --combat "$c"
 for style in patient opportunist; do
  if [ "$style" = patient ]; then pair=pair; group=mixed; else pair=flex; group=roster; fi
  run "$pair-$c" 10000 v1 --schedule all --modes rivals --bots "raider,$style" --combat "$c"
  run "$group-$c" 12000 v1 --schedule rotate --modes rivals,triangle,alliance,duel,practice --bots "adaptive,raider,warden,builder,$style" --combat "$c"
 done
 run "front-$c" 14000 v2 --schedule rotate --modes triangle,alliance,duel --bots "$core" --combat "$c"
 run "counter-$c" 14000 v3 --schedule rotate --modes alliance,duel --bots "$core" --combat "$c"
 run "initiative-$c" 14000 v4 --schedule rotate --modes alliance,duel --bots "$core" --combat "$c"
done
node balance/report.mjs "$out"
