# Resume after a clean machine

Steps to get Claude Code (or anyone) back to work on the Framer projects.

## 1. Tools
```bash
nvm install 22 && nvm use 22          # Node 22, as the repo (.nvmrc)
npx @framer/agent@latest setup        # Framer CLI + its skill (~/.claude/skills/framer)
npx playwright install chromium       # headless checks of published sites
```
Log in to Framer in the browser when the CLI asks (the first `session new` / `project new`
opens an authorisation page).

## 2. Restore the Dreamlike skill and memory
```bash
cp -R docs/framer/skills/dreamlike-library ~/.claude/skills/
# Claude Code memory for this repo (optional — the docs already hold everything):
mkdir -p ~/.claude/projects/-Users-a-ng-d-DEV-a-ng-d-folio/memory
cp docs/framer/memory/*.md ~/.claude/projects/-Users-a-ng-d-DEV-a-ng-d-folio/memory/
```
Then fix the Playwright paths in `~/.claude/skills/dreamlike-library/scripts/verify-live.cjs` and
`contact-sheet.cjs` (`PW` and `CHROME` constants) to the new install — e.g. resolve playwright
with `npm i -D playwright` in a scratch folder and point `CHROME` to
`~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/…/Google Chrome for Testing`.

## 3. Read, in this order
1. `docs/framer/plan.md` — where things stand, what's next, what waits on the user.
2. `docs/framer/projects.md` — project IDs, URLs, node/collection/component IDs.
3. `docs/framer/knowledge.md` — decisions, style, Marketplace rules, CLI gotchas.
4. `docs/framer/skills/dreamlike-library/SKILL.md` and its `references/` (catalog = live status).
5. Raw history if needed: `docs/framer/memory/framer-port-progress.md`,
   `docs/framer/memory/framer-distribution-strategy.md`.

## 4. Start a session
```bash
npx @framer/agent@latest session new z1Ukq1RlCci5zTpT0Bvm    # hub
npx @framer/agent@latest session new w0cm8lRkiGNgcBT2sHla    # portfolio
```
Read the generated `~/.claude/skills/framer/projects/<id>/index.md` before editing. Snapshot of
every code file as of 2026-10-27 is in `docs/framer/sources/` (hub and portfolio) — the live
versions in Framer are authoritative.

## 5. Tools kept from the scratchpad
- `tools/lucide/` — regenerate the embedded Lucide icon data (`npm i lucide@<version>` then
  `node genlucide.cjs`), local strict typecheck setup (`tsconfig.json`).
- `tools/p0/` — builders used for the docs pages (style guide, getting started, responsive
  replicas) and the Components CMS data.
- `tools/p1/` — Navigation batch ids and the live interaction test (`navtest.cjs`).
- Skill scripts (`skills/dreamlike-library/scripts/`): publish, inspect-module, verify-live,
  swap-instance, contact-sheet.
