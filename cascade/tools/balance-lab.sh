#!/bin/bash
# Play many computer-only matches on a bigger machine and sum them up.
#   tools/balance-lab.sh <name> <games per job> <jobs> <group=players[:ENV=value...]>...
#   tools/balance-lab.sh check 50 40 2=2 3=3 4=4 10=10    8,000 matches, peoples dealt
# Each job runs balance/crafts.mjs with its own seeds, 18 at a time. Prints, per
# group: how close the games were, each people's wins against a fair share
# (100 = fair, with the standard error), how often and when each craft was
# learned, troops trained per seat and the most common first moves.
# PEOPLES=deal is the default; add :PEOPLES=<id> or :NOTROOP=<people> to a group.
# Settings: REMOTE (default ryze.local), REMOTE_DIR (default work/skies), CORES (18).
set -eu
N=$1 C=$2 K=$3; shift 3
R=${REMOTE:-ryze.local} D=${REMOTE_DIR:-work/skies}
cd "$(dirname "$0")/.."
ssh "$R" "mkdir -p $D/lab/$N && rm -f $D/lab/$N/*.json $D/lab/$N/*.err"
rsync -a --delete --exclude node_modules --exclude runs --exclude android --exclude ipad --exclude mac --exclude tv --exclude '*.html' ./ "$R:$D/lab-src-$N/"
for spec in "$@"; do g=${spec%%=*}; rest=${spec#*=}; P=${rest%%:*}; E=${rest#"$P"}; E=${E//:/ }
	for ((i = 0; i < K; i++)); do echo "$g $P $((30000 + i * C))${E:+ $E}"; done
done | ssh "$R" "cat > $D/lab/$N/jobs.txt"
ssh "$R" "cd $D/lab-src-$N && xargs -P ${CORES:-18} -L 1 bash -c 'g=\$0 p=\$1 s=\$2; shift 2; env PEOPLES=deal \"\$@\" nice node balance/crafts.mjs \$p \$s $C free > ../lab/$N/\${g}_\$s.json 2> ../lab/$N/\${g}_\$s.err' < ../lab/$N/jobs.txt; find ../lab/$N -name '*.err' -size +0 | head -3 | xargs -r head -8; node tools/lab-sum.mjs ../lab/$N"
