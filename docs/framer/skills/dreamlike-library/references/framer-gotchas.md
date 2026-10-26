# Framer CLI & compile gotchas

Read once per session. Each of these cost a broken site or a lost hour before.

## Compiling code files

- **Relative imports resolve inside the importer's folder.** Hub files live in `Backgrounds/`,
  `Effects/`, `Actions/`, `Controls/`, `Sliders/`. Creating `X.ts` at the root and importing
  `./X.ts` from `Backgrounds/Y.tsx` compiles to `import … from "!missing/./X.ts"`, which **blanks
  the whole published site** while the publish preview reports no error. Create dependencies with
  their folder path (`framer.createCodeFile("Backgrounds/X.ts", …)`).
- **Always inspect the compiled module before publishing** (`scripts/inspect-module.sh`): imports
  must be `react`, `react/jsx-runtime`, `framer`, `framer-motion` or framerusercontent module URLs
  — never `!missing/…` or third-party hosts.
- `codeFile.typecheck()` reports every relative import as "Cannot find module" (false positive).
  Typecheck locally with real types (`typescript`, `@types/react`, `framer` from npm) in a
  scratch folder for strict mode.
- `codeFile.exports` can read `[]` for a while after a write even when compilation succeeded —
  check the compiled module via `getVersions()[0].id` instead.
- Code file size limit: 1 MB (compiled, uncompressed).
- A module compiled while a dependency was missing can stay stale; rewrite the importer (any
  trivial change) after the dependency exists, then re-inspect.

## Sessions and edits

- After `setFileContent`, publish from a **new** session; if a fresh session still errors right
  after a write, wait ~30 s and open another. "Modules store not ready" errors on create/set often
  still wrote the file — re-list before retrying (look for `_1` duplicates).
- DSL temp ids (`n0`, `t1`…) **persist for the whole session**: reuse makes the create fail while
  a later `DEL` still runs. Use unique temp ids (e.g. a timestamp prefix).
- In a new session, call `framer.agent.getNodesOfTypes({types: [...]})` once before serialising
  nodes of other pages.
- The plugin API **cannot change a page path** (ask the user) or delete pages / projects.
- Object controls (arrays, objects, fonts, files) can't be set through the DSL: set primitives via
  DSL, then `node.setAttributes({ controls })` for the object ones (that turns colour tokens into
  rgb — only send the object keys).
- `serialize` omits a component's leading `$control__icon`; re-creating instances loses icons
  unless you restore them.
- Imported components stay pinned to the version they were inserted with; to update, re-create
  the instance with the new module URL (`scripts/swap-instance.js`).

## CMS and styles

- CMS items: the agent DSL can be refused ("Requires Content permission") — use the plugin API
  (`collection.addItems`, `item.setAttributes({ fieldData })`). Link fields there only take
  absolute URLs (`/#anchor` is silently dropped).
- A collection list item linking to its detail page: `link.href="/<path>/:slug"` +
  `link.collectionItem="var(--variable-<collectionId>-id)"`; on detail pages, previous/next use
  `var(--variable-previousItemId.<slugVariableId>)`. Option fields need a `convertFromOption`
  transform to show as text.
- Text styles created with the plugin API (`createTextStyle`) are **not usable by the agent DSL**
  — create them with `+TextStylePresetNode` (default slot = desktop, then
  `breakpoint.medium.*` / `breakpoint.small.*`; you can't set the default `minWidth`).
- Pages with a layout template: the template owns breakpoint layout, fill, gap, padding; a template
  breakpoint needs a fixed height.

## Components and variants

- `CREATE_VARIANT` copies the source variant **as it is now**: configure Phone first, then create
  Phone Dark from it (otherwise redo the phone overrides on the dark copy).
- Component instances can't take `onTap`: wrap them in a frame and put `onTap.0.action="SET_VARIANT"`
  on the frame. Elements that only some variants show must be added to the primary (hidden) and
  revealed in the replica; restructure the primary (e.g. a vertical root with a Bar row) before
  creating replicas.
- A horizontal stack with `width="auto"` **and** wrap enabled collapses to one item per line.
- New CMS option cases: `enumField.addCase({ name })`; agent sessions opened before a schema change
  don't see it — open a new session before binding/transforming on the new case.

## Publishing & verifying

- Publish = `framer.agent.publish({action:"preview"})` then `confirm_publish` with the hash. Do it
  twice ~45 s apart when code changed (CDN edges lag). `scripts/publish.sh` does this.
- Framer canvas screenshots use the static renderer and capture too early; verify on the published
  site with Playwright: Chromium at `~/Library/Caches/ms-playwright/chromium-1243/…`, launched with
  `--use-angle=swiftshader --enable-unsafe-swiftshader`, screenshots through CDP
  `Page.captureScreenshot` (`page.screenshot` can time out). `scripts/verify-live.cjs` wraps it.
- zsh does not word-split `$var` in `for` loops — use `${pair%%:*}` style splitting in scripts.
