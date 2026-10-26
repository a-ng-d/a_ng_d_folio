---
name: dreamlike-library
description: Build, extend, audit and ship the "Dreamlike Components" Framer library (hub project z1Ukq1RlCci5zTpT0Bvm, by a_ng_d / Aurélien Grimaud) — new components, sections, page templates, the remixable Dreamlike Kit and single-component Marketplace products, all in the Dreamlike style. Use this skill whenever the user talks about the Dreamlike hub, Dreamlike Components/Kit, completing or auditing the component library, a new Framer component or section "in our style", a Marketplace submission or review feedback (esm.sh, ts-nocheck, global styles, sensors…), or the catalog of missing components — even if they only name one component (e.g. "on fait l'accordéon ?", "ajoute un Magnetic Button au hub"). Works together with the `framer` skill, which drives the Framer CLI.
---

# Dreamlike library

The Dreamlike Components library turns the craft of the an.gd portfolio (generative 3D landscape,
particles, live ambience, sound, a shared interaction "feel") into components anyone can use on
Framer. It is sold two ways: a remixable **Dreamlike Kit** (styles, components, sections, page
templates, docs) and **flagship components one by one** on the Marketplace, each with its own
product site that points to the kit. The goal is not to out-count big kits (Frame Ultra, FramerKit,
Pagifye, Frameblox) but to be the most crafted one, still easy for anyone.

## Projects

| Role | Framer project |
|---|---|
| Hub — source of truth, live docs (dreamlike-components.framer.website) | `z1Ukq1RlCci5zTpT0Bvm` |
| Product: Dreamlike Landscape (dreamlike-landscape.framer.website) | `clN4eelqUFYyZKkVhP2z` |
| Product: Particles (dreamlike-particles-wallpaper.framer.website) | `LV56U0c9QmfswAYDSpTE` |
| Products: Buttons / Carrousel / Scrolling Text | `VgjdA5sbCaRw24pgZXbs` / `kdeQL8W9Gw3eWU87PaM7` / `CqZvS2HKPlpSBx3TpR4o` |
| Portfolio (consumer, keeps its own site-specific components) | `w0cm8lRkiGNgcBT2sHla` |

Products and the portfolio import hub components by module URL and stay **pinned** to the version
they were inserted with — updating the hub does not update them until they are repinned.

## Before you start

1. Load the `framer` skill and follow its session workflow (CLI `npx @framer/agent@latest`, run with
   network access).
2. Read `references/catalog.md` to see where the work stands; pick the next item with the user if
   it isn't obvious. Update its status as you go — it is the memory of this long project.
3. Read `references/style.md` before designing anything: every piece must look and *feel* like the
   rest (tokens, type scale, interaction feel, motion, copy voice).

## Workflow for one component (or section)

1. **Specify** — name, purpose, variants, props, which existing pieces it reuses (Button, Label,
   Text Link, Feel overrides, Design Tokens…). Prefer a native Smart Component (editable without
   code) and add a code component only for behaviour the canvas can't express.
2. **Build in the hub** — code files go in the folder that matches their kind (`Actions/`,
   `Backgrounds/`, `Controls/`, `Effects/`, `Sliders/`); relative imports resolve **inside that
   folder** (see gotchas).
3. **Meet the definition of done** — walk `references/checklist.md` item by item.
4. **Check Marketplace compliance** for any code — `references/marketplace-rules.md`. These rules
   come from real rejections; skipping them costs review rounds.
5. **Document** — add the live demo section to the hub home (same layout as the existing ones,
   with an `elementId` anchor), an item in the CMS `Components` collection (summary, category,
   status, version, description, properties, live-demo link, Marketplace link/approved) — it
   feeds /components and /components/:slug — and an item in the CMS `Changelog`. New work uses the
   `Theme/*` colour styles (light + dark values).
6. **Publish & verify** — `scripts/inspect-module.sh` on each changed code file, then
   `scripts/publish.sh <projectId>`, then `node scripts/verify-live.cjs <url>`; look at the
   screenshot it writes. Read `references/framer-gotchas.md` once per session.
7. **Ship** (flagships only) — create/refresh the product project, repin its instances, publish,
   and hand the user the Marketplace submission (they submit; relay review feedback into
   `marketplace-rules.md` when it teaches something new).
8. **Report** to the user in French, plainly: what was built, what was verified (and how), what is
   left for them to do.

## Working style with this user

- The user writes in French and decides on product and design; ask before destructive changes
  (deleting components/files in the hub, unpublishing) and before large restructures.
- Checkpoint after each batch (4–6 components) with a demo link rather than a wall of text.
- The Vue portfolio repo (`~/DEV/a_ng_d_folio`) is a read-only reference — never write to it.
- Keep generic hub pieces free of a_ng_d content; portfolio-specific behaviour lives in the
  portfolio project, not in the hub.

## Bundled resources

- `references/style.md` — tokens, palettes, type scale, interaction feel, motion, voice.
- `references/checklist.md` — definition of done for a component / section / template.
- `references/marketplace-rules.md` — rules learned from Framer's automatic code review.
- `references/framer-gotchas.md` — CLI and compile traps that broke things before.
- `references/catalog.md` — prioritised list of what's missing (P0/P1/P2) with statuses.
- `scripts/publish.sh` — publish a project from a fresh session (twice, as needed).
- `scripts/inspect-module.sh` — fetch the compiled module of a code file and list its imports.
- `scripts/verify-live.cjs` — load a published URL headless; errors, external requests, sensor
  listeners, screenshot.
- `scripts/swap-instance.js` — replace a component instance (and its breakpoint/variant replicas)
  by another component, keeping its attributes and object controls.
- `scripts/contact-sheet.cjs` — put screenshots side by side for visual comparison.
