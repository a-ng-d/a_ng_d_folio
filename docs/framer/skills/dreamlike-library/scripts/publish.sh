#!/bin/bash
# Publish a Framer project to production from a fresh CLI session, twice ~45 s apart (CDN edges lag
# after code changes). Stops early if the preview reports blocking errors.
# usage: publish.sh <projectId> [times=2]
P=$1; N=${2:-2}
[ -z "$P" ] && { echo "usage: publish.sh <projectId> [times]"; exit 1; }
JS='const p = await framer.agent.publish({ action: "preview" })
if (p.errors && p.errors.length) { console.log("BLOCKED", JSON.stringify(p.errors).slice(0, 800)) }
else { const c = await framer.agent.publish({ action: "confirm_publish", confirmationHash: p.confirmationHash }); console.log(c.status, c.message, JSON.stringify(c.urls)) }'
for i in $(seq 1 $N); do
  S=$(npx @framer/agent@latest session new "$P" 2>/dev/null | tail -1)
  R=$(echo "$JS" | npx @framer/agent@latest exec -s "$S" 2>&1 | tail -1)
  echo "[$i] $R"
  case "$R" in BLOCKED*) exit 2;; esac
  [ "$i" -lt "$N" ] && sleep 45
done
