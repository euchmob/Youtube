#!/bin/bash
# Copies the game and its server into the website's own repository: server/ship.sh <folder of the website repository>
# The website keeps package.json, the lock file and the build script it came with.
set -e
from="$(cd "$(dirname "$0")/.." && pwd)"; to="$1/app"; [ -f "$to/app.manifest.json" ] || { echo "no website in $1"; exit 1; }
rm -rf "$to/src" "$to/tests" "$to/public" "$to/AGENTS.md"; mkdir -p "$to/public" "$to/tests"
cp -r "$from/server/src" "$to/src"; cp "$from/server/tests/"*.ts "$to/tests/"; cp "$from/server/"{app.manifest.json,tsconfig.json,vitest.config.ts,wrangler.jsonc} "$to/"
cp -r "$from/docs/." "$to/public/"; rm -f "$to/public/.nojekyll"
cat > "$to/README.md" <<'TXT'
# The Last Cookie
`public/` is the whole game, plain files without a build step. `src/` is the server for duels, the league and the cloud save.
Both are copied from the main repository by `server/ship.sh`. Change them there, not here.
TXT
find "$to/public" -size +24M | grep . && { echo "a file is too big"; exit 1; }; echo "$(find "$to/public" -type f | wc -l) files, $(du -sh "$to/public" | cut -f1)"
