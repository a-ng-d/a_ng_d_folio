# Marketplace review rules (learned the hard way)

Framer's automatic code review runs again on every submitted version and is not perfectly
consistent: something accepted once can be flagged on the next submission. Follow these rules up
front so a version passes in one round. Each rule comes from a real review of Dreamlike
Landscape (Oct 2026).

## Blocking

1. **No remote or runtime-evaluated code.** No `import("https://esm.sh/…")`, no CDN script tags,
   no `new Function` / `eval`, no embedded module system (a vendored UMD bundle plus a loader was
   refused as "runtime evaluation"). Bare npm imports (`import p5 from "p5"`) don't compile in
   Framer either ("Some modules are missing").
   → Write the needed subset yourself, in reviewable TypeScript. Example: Dreamlike Landscape
   replaced p5.js by an in-file WebGL renderer (`Sketch3D`, ~600 lines) and was approved.
   Lucide Icon was fixed the same way (icon data embedded, 2026-10-23). For Lottie we use
   Framer's official **Dot Lottie** component instead of our own player — note it fetches its WASM
   from cdn.jsdelivr.net: not our code, but mention it if a submitted component embeds it.
2. **No device sensors** (`deviceorientation`, `devicemotion`) unless it is an explicit, opt-in
   input with a user gesture — even a library binding them counts.
3. **No styles outside the component's root**: no reading `document.styleSheets`, no writing
   CSS variables or styles on `body`/`html`, no global `data-*` on `body`. Broader theming goes
   through props. (Self-owned helper nodes, e.g. a hidden holder appended to `body`, passed.)

## Recommended (flagged as improvements; treat as required)

4. **No `@ts-nocheck`**; strict typecheck at 0. Give explicit types to the main structures
   (scene, controller, props) and declare custom `window.__x` globals with
   `declare global { interface Window { … } }`.
5. **Light editor preview**: a `previewInEditor` style control (default now `true`, see rule 8); static/canvas
   contexts show a still, cheap preview (`useIsStaticRenderer`).
6. **Pause offscreen**: animation loops stop when the component leaves the viewport
   (IntersectionObserver) or the tab is hidden, and resume after.

7. **Network requests must say why they failed** (Dreamlike Landscape review, 2026-10-29): a
   `fetch` helper that returns `null` for aborted requests, non-OK responses and parse failures
   makes a real fault look like an intended fallback. Return a typed outcome instead —
   `aborted` / `timeout` / `network` / `http` (+ status) / `parse` / `shape` for faults, and a
   separate `fallback` status for expected "no data" cases — report it (console + a namespaced
   window event) and cancel in-flight requests on unmount (AbortController).
8. **Show the live scene on the canvas by default**: `previewInEditor` defaults to `true` so a
   newly dropped component isn't a blank placeholder users have to hunt down (user decision,
   2026-10-29; the light still preview stays one toggle away).

## Practical

- Prefer **one file per component** (single-file is what reviewers and buyers expect). If you must
  split, keep files in the **same folder** and remember the 1 MB per code file limit.
- Keep helper globals and events namespaced (`glitchscape:*`, `__glitchscape*`) and documented.
- When the user relays new feedback, add it here with the date and the component.
