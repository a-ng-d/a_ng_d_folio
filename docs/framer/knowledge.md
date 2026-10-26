# Knowledge base — Framer port and Dreamlike library

Everything learned while porting an.gd to Framer and building the Dreamlike Components library
(Sept–Oct 2026). Curated and grouped; the raw, chronological notes are in `memory/`. The skill in
`skills/dreamlike-library/` holds the operational version (style DNA, definition of done,
Marketplace rules, gotchas, catalog, scripts).

## 1. Working with the user

- Writes in French; replies and reports in French, plain and concrete. Code, UI copy and docs
  inside Framer are in English (localisable through props).
- Decides product and design. Ask before destructive actions (deleting components/files/pages,
  unpublishing) and before large restructures; checkpoint after each batch with a live link.
- The Vue repo (`a_ng_d_folio`) is a **read-only reference** — the only exceptions are explicit
  requests (e.g. this `docs/` folder, `ScrollingText.vue pauseOnHover`).
- Likes flexbox semantics: Fill (`1fr`) and Fit (`auto`) over `100%`; `100%` only for absolute
  layers.
- Edits the Framer canvas too: never revert manual edits; re-read nodes before rewriting.
- Prefers native Smart Components + code overrides over pure code components.
- Wants honesty: say what was verified and how; flag placeholders (licence terms, product URLs)
  instead of inventing them.

## 2. Product decisions

- **Hub = single source of truth.** Products and the portfolio import hub components.
  Portfolio-specific pieces (Header, Footer, Universe Menu, Page Wash rules, night swaps…) live
  in the portfolio project (repatriated 2026-10-21); generic ones stay in the hub.
- **Selling**: a remixable paid **Dreamlike Kit** + flagship components sold one by one on the
  Marketplace (each with a product site pointing to the kit). Audience in two waves: craft &
  portfolio first, marketing pack second. Positioning: the most crafted kit, easy for anyone —
  not the biggest (vs Frame Ultra 309 comps, FramerKit 500+ sections, Pagifye 1,200+, Frameblox).
- **Dark mode**: semantic `Theme/*` colour styles with light+dark values for new work; existing
  "… Dark" variants stay until migrated. Until Text Link / Button / Label follow the Theme styles,
  new components ship Default + Dark variant families (Theme tokens around non-theme nested
  pieces would break in dark mode).
- **Docs**: CMS-driven (`Components` + `Changelog`) under a shared `Docs` layout template; live
  demos stay on the home sections with `elementId` anchors.
- **Lottie**: use Framer's official Dot Lottie (our Lottie code component was retired).
- **Dreamlike Landscape engine**: no separate "engine" file for now (single consumer, review
  risk); extract `Sketch3D` into a shared module only when a second component needs it.

## 3. Style DNA (summary — full version in the skill's `references/style.md`)

- Colours: Soil `rgb(78,75,76)` text/dark surfaces · Dry soil `rgb(112,107,109)` · Sandstone
  `rgb(158,154,155)` · Clay `rgb(201,197,197)` · Cream `rgb(246,244,243)` · Creamy sun
  `rgb(245,213,71)` · Clear water `rgb(100,178,252)` (focus) · Soft wind `rgb(200,228,254)` ·
  Candy floss `rgb(225,210,244)` · Deep black `rgb(0,0,41)` · Biscarosse gradient soft wind →
  candy floss → creamy sun.
- Theme light/dark: Ink Soil/Cream · Ink muted Dry soil/Clay · Ink inverse Cream/Soil · Surface
  Cream/Soil · Surface inverse Soil/Cream · Page white/Deep black · Border Clay/Dry soil ·
  Highlight Creamy sun/Dry soil · Hover Soft wind/Dry soil · Focus Clear water · Accent Creamy sun.
- Type: Sora (titles, 0.05em, big ones uppercase) + Rubik (text); sizes step at 1200 and 810 px.
- Feel: hover = horizontal "excited" shake ±8 px over 0.4 s (mouse only); focus = ×1.125 + 4 px
  clear-water ring; press = ×0.875; easing `cubic-bezier(.03,.85,.36,1)`; reduced motion → no
  shake/scale. Implemented by the Feel overrides — reuse them.
- Motion: entrances on mount, opacity 0 + y 64, 0.8 s, staggered from 1.6 s by 0.1 s; directional
  page wipes; slow scene changes 3.2 s `cubic-bezier(.86,.12,.12,.86)`.
- Known a11y debt: Label Dark (Cream on Sandstone ≈ 2.5:1) — migrate to Theme/Highlight.

## 4. Framer Marketplace review (learned from Dreamlike Landscape, Oct 2026)

The automatic review re-runs on each version and is not perfectly consistent. Blocking:
1. No remote or runtime-evaluated code: no `import("https://esm.sh/…")`, no CDN scripts, no
   `eval`/`new Function`, no embedded module system (a vendored UMD bundle + loader was
   refused). Bare npm imports (`import p5 from "p5"`) don't compile in Framer. → write the needed
   subset in reviewable TypeScript (Landscape: p5.js replaced by the in-file WebGL renderer
   `Sketch3D`, ~600 lines, verified pixel-close to p5 — approved). Lucide Icon now embeds its
   1,743 icons as data.
2. No device sensors (`deviceorientation`/`devicemotion`), even bound by a library.
3. No styles outside the component root (no `document.styleSheets`, no `body` style/vars/data-*).
Recommended (treat as required): no `@ts-nocheck` (strict typecheck, explicit types, `declare
global { interface Window … }` for globals); `previewInEditor`-style controls default to false
with a light static preview; pause animation loops offscreen (IntersectionObserver) and when the
tab is hidden. Keep one file per component when possible; 1 MB per code file max.

## 5. Framer CLI and API gotchas

Setup: `npx @framer/agent@latest setup` once; `session new <projectId>`; `exec -s <id>` with a
heredoc. Needs network (run unsandboxed). Read the generated
`~/.claude/skills/framer/projects/<id>/index.md` task map.

Sessions and edits
- Publish from a **new** session after writing code files; if it still fails, wait ~30–45 s.
  "Modules store not ready" errors often still wrote the file — re-list before retrying.
- DSL temp ids persist for the whole session: always use unique temp ids (timestamp prefix).
- New session: call `framer.agent.getNodesOfTypes({types:[…]})` before serialising other pages.
- The API cannot change page paths, delete pages/projects, or rename projects (user does it).
- zsh doesn't word-split `$var` in loops (use `${pair%%:*}`).

Code files and compilation
- Relative imports resolve inside the importer's **folder** (`Backgrounds/`, `Effects/`…). A
  wrong path compiles to `import … from "!missing/./X"` and **blanks the whole published site**
  while the publish preview shows no error. Always inspect the compiled module before publishing
  (`skills/dreamlike-library/scripts/inspect-module.sh`): imports must be react / react/jsx-runtime
  / framer / framer-motion / framerusercontent module URLs only.
- `codeFile.typecheck()` flags every relative import (false positive); typecheck locally in
  strict mode with `typescript`, `@types/react@18`, `framer` from npm (see `tools/lucide/`).
- `codeFile.exports` may read `[]` for a while after a write; check `getVersions()[0].id` and
  fetch `https://framerusercontent.com/modules/<moduleId>/<versionId>/<File>.js`.
- `useId()` values must not be put in DOM attributes read later (SSR mismatch) — use a client id
  set in an effect. Hydration warnings (#418/#422/#425) appear on the hub; not fatal.

Components, variants, instances
- `CREATE_VARIANT` copies the source as it is now: configure Phone first, then copy it to Phone
  Dark. Elements shown only in some variants are added to the primary (hidden) and revealed in
  replicas; restructure the primary before creating replicas.
- Instances can't take `onTap`: wrap them in a frame (`onTap.0.action="SET_VARIANT"
  onTap.0.controls.variant="<variantId>"`).
- Horizontal stack + `width auto` + wrap enabled collapses one item per line.
- Object controls (arrays, objects, fonts, files) can't be set by DSL → `node.setAttributes({
  controls })` (turns colour tokens into rgb — send only the object keys). `serialize` omits a
  component's leading `$control__icon`.
- File variables: a control only binds to a variable whose `allowedFileTypes` match.
- Imported instances are pinned to one module version per project; to update, re-create them
  with the new module URL (`skills/…/scripts/swap-instance.js`). Imported components' colour
  tokens don't travel (hub `DesignTokens.tsx` component injects them); text styles render but
  aren't added to the importing project.

CMS and styles
- CMS writes through the agent DSL can be refused ("Requires Content permission") → plugin API
  (`collection.addItems`, `item.setAttributes({ fieldData })`). Link fields there accept absolute
  URLs only. New option cases: `enumField.addCase({ name })`, then open a new session before using
  them in transforms.
- List item → detail page: `link.href="/<path>/:slug" link.collectionItem="var(--variable-<collectionId>-id)"`;
  detail previous/next: `var(--variable-previousItemId.<slugVariableId>)`; option fields need a
  `convertFromOption` transform to display as text; dates use `toDateString`.
- Text styles created with the plugin API are invisible to the DSL → create with
  `+TextStylePresetNode` (default slot = desktop, then `breakpoint.medium.*`, `breakpoint.small.*`).
- Pages using a layout template: the template owns breakpoint layout, fill, gap, padding; a
  template breakpoint needs a fixed height.

Verification
- Framer screenshots use the static renderer and capture too early → verify the published site
  with Playwright (cached at `~/.npm/_npx/7d835fc058142333/node_modules/playwright`, Chromium
  `~/Library/Caches/ms-playwright/chromium-1243/…`, flags `--use-angle=swiftshader
  --enable-unsafe-swiftshader`, screenshots via CDP `Page.captureScreenshot`). After a machine
  cleanup reinstall: `npx playwright install chromium` and adjust the paths in the skill scripts.
- Publish twice ~45 s apart after code changes (CDN lag) — `scripts/publish.sh`.

## 6. Portfolio-specific knowledge (portfolio project)

See `memory/framer-port-progress.md` for the full chronology: transitions (page effects = View
Transitions; wipe angle conventions; Page Wash push for project prev/next via history.state),
Glitchscape parking across layout templates, night swaps (portfolio only), localisation FR
(`setLocalizationData`, sources are per node — re-run after re-creating instances), CMS Projects
schema and rich-text embeds, SEO patterns (`<name>・Aurélien Grimaud aka. a_ng_d⚡️`), Work filters.
