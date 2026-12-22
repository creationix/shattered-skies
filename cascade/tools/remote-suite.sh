#!/bin/bash
# Run tests on a bigger machine instead of this laptop.
#   tools/remote-suite.sh                 every test in package.json
#   tools/remote-suite.sh play.cjs ...    only these
# It copies this checkout to $REMOTE:$REMOTE_DIR, packs the game there and runs
# four tests at a time. Each log stays on the remote in $REMOTE_DIR/logs.
# PATIENT=1 makes browser waits five times longer, for a busy machine.
# A controller plugged into that machine is hidden from the pages (no-pad.cjs).
# Settings: REMOTE (default ryze.local), REMOTE_DIR (default work/skies).
set -u
cd "$(dirname "$0")/../.."
R=${REMOTE:-ryze.local} D=${REMOTE_DIR:-work/skies}
git ls-files -co --exclude-standard | grep -v '^agent.mjs$' | while read -r f; do [ -e "$f" ] && echo "$f"; done > /tmp/skies-files.$$
ssh "$R" "mkdir -p $D/repo"
rsync -a --files-from=/tmp/skies-files.$$ ./ "$R:$D/repo/"; rm /tmp/skies-files.$$
rsync -a cascade/tools/patient.cjs cascade/tools/no-pad.cjs "$R:$D/"
ssh "$R" "export PATH=\$HOME/.bun/bin:\$PATH; cd $D/repo/cascade && { [ -d node_modules/playwright ] || npm ci --silent; } && O=\$HOME/$D/logs && rm -rf \$O && mkdir -p \$O && node pack.cjs >/dev/null && shasum Kingdoms.html ../site/play/index.html
LIST='$*'; [ -n \"\$LIST\" ] || LIST=\$(node -e 'console.log(require(\"./package.json\").scripts.test.split(\" && \").filter(c=>/^node /.test(c)&&!c.includes(\"pack.cjs\")&&!c.includes(\"code-budget\")).map(c=>c.slice(5)).join(\" \"))')
echo \$LIST | tr ' ' '\n' | xargs -P 4 -I{} sh -c 'L='\$O'/\$(echo {} | tr / _).log; if timeout 1500 node -r \$HOME/$D/no-pad.cjs ${PATIENT:+-r \$HOME/$D/patient.cjs} {} > \$L 2>&1; then echo PASS {}; else echo FAIL {}; grep -m8 \"Error\\|actual\\|expected\\|\\.cjs:[0-9]\\|test.mjs:[0-9]\" \$L; fi'; echo DONE"
