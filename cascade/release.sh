#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
server=https://revision.studio
log="$(git rev-parse --git-dir)/revision-agent.log"

if [ "${1:-}" = preview ] || [ ! -s agent.mjs ]; then
	curl -fsSL --max-time 45 "$server/_revision/agent.mjs" -o agent.mjs.new
	mv agent.mjs.new agent.mjs
fi
if [ "${1:-}" = preview ]; then
	echo "Revision preview log at $log"
	exec node agent.mjs --server "$server" > "$log" 2>&1
fi

if [ "${1:-}" != publish ] || [ "$(git branch --show-current)" != main ]; then
	echo "Publish from main with npm run release." >&2
	exit 1
fi
(cd cascade && node pack.cjs)
node code-budget.mjs
if [ -n "$(git status --porcelain)" ]; then
	echo "Commit the tested release including its generated pages before publishing." >&2
	git status --short
	exit 1
fi
git push origin main
git push revision main
node agent.mjs --server "$server" --wait shattered-skies
