#!/bin/bash
# Show the imports of the latest compiled version of a code file, to catch "!missing/…" or remote
# hosts before publishing.
# usage: inspect-module.sh <projectId> <codeFileName e.g. DreamlikeLandspace.tsx>
P=$1; F=$2
[ -z "$F" ] && { echo "usage: inspect-module.sh <projectId> <fileName>"; exit 1; }
S=$(npx @framer/agent@latest session new "$P" 2>/dev/null | tail -1)
OUT=$(npx @framer/agent@latest exec -s "$S" -e "const f = (await framer.getCodeFiles()).find(f => f.name === '$F' || f.path === '$F'); if (!f) { console.log('NOFILE') } else { const v = (await f.getVersions())[0]; const url = (f.exports || []).find(e => e.insertURL)?.insertURL || ''; console.log(v.id, url) }" 2>&1 | tail -1)
echo "latest version: $OUT"
VER=${OUT%% *}; URL=${OUT#* }
[ "$VER" = "NOFILE" ] && { echo "file not found"; exit 1; }
# The module id is stable per file: take it from the exported insert URL when there is one
if [ -n "$URL" ] && [ "$URL" != "$OUT" ]; then MOD=$(curl -sL "$URL" | grep -o 'modules/[^/]*/' | head -1 | cut -d/ -f2); fi
[ -z "$MOD" ] && { echo "no insert URL (non-component file): pass MODULE_ID=<id> to inspect"; MOD=$MODULE_ID; }
[ -z "$MOD" ] && exit 0
BASE=$(basename "$F"); BASE=${BASE%.*}
SRC=$(curl -sL "https://framerusercontent.com/modules/$MOD/$VER/$BASE.js")
echo "imports:"; echo "$SRC" | grep -o 'from"[^"]*"\|import("[^"]*")' | sort -u
echo "$SRC" | grep -q '!missing' && { echo "!! MISSING IMPORT — do not publish"; exit 3; }
echo "$SRC" | grep -qE 'esm\.sh|unpkg|jsdelivr|cdnjs' && { echo "!! remote host referenced"; exit 4; }
echo "ok"
