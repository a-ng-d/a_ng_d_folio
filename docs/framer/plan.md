# Plan and status (2026-10-27)

Two tracks share the hub: the **Dreamlike Components library** (to sell) and the **portfolio**
(Framer translation of an.gd, sellable template). The live status of the library is kept in
`skills/dreamlike-library/references/catalog.md` — update it at the end of every batch.

## Track A — Dreamlike Components library

Goal: compete with Framer kits by craft, not volume; sold as a remixable **Dreamlike Kit** plus
flagship components on the Marketplace. Full rationale: `plans/library-completion-plan.md`.

### Done
- **P0 foundations** (2026-10-23): Lucide Icon 2.0 (icons embedded, `label` prop) · Lottie →
  official Dot Lottie in Project Slide · hub caption fix · 11 `Theme/*` light/dark styles ·
  palette presets · documented scales · pages `/components` (+ detail), `/style-guide`,
  `/getting-started`, `/changelog` on CMS `Components` + `Changelog` · `Docs` layout template ·
  `Title/Page` text style · SEO per page.
- **Marketplace**: Dreamlike Landscape approved (2026-10-22, own WebGL renderer, typed, light
  editor preview, offscreen pause).
- **P1 batch 1 — Navigation** (2026-10-25): Navbar (full-screen phone menu), Footer, Breadcrumbs,
  Back to Top (override `Effects/BackToTop.tsx`), Announcement Bar — Default/Dark families, demo
  `#navigation`, CMS items, changelog.

### Next (in order)
1. Navigation leftovers: **Pagination**, **Table of contents** (scroll-spy, code).
2. **Theme migration** of Text Link, Button, Label (Default variants on `Theme/*`), then
   switch hub page fills to Theme styles and check dark mode (Playwright `colorScheme: "dark"`).
   Fix Label Dark contrast. Unlocks automatic dark mode for every later component.
3. **P1 batch — Overlays**: Modal/Dialog, Drawer, Tooltip, Popover, Toast, Cookie banner.
4. **P1 batch — Forms**: Text field, Textarea, Checkbox, Radio, Segmented control, Range slider,
   Chip/Filter, Search, Newsletter, Contact form (style Framer native forms).
5. **P1 batch — Media**: Lightbox, Video player, Audio player, Before/after, generic Carousel,
   Code block.
6. **P1 batch — Portfolio sections**: Hero (Landscape/Pattern), Project grid, Case-study card,
   Project header, Prev/next project, About/bio, Timeline, Social shots gallery, Talks &
   articles, Contact, 404.
7. **P1 batch — Craft signatures** (single products): Text Reveal, Magnetic Button, Tilt Card,
   Parallax Layers (generic), Scroll Counter, Glitch Text, Grain overlay, Gradient Mesh, Cursor
   Follower.
8. CMS templates (Projects, Shots, Talks, Articles) and page templates (Portfolio, Résumé/CV).
9. Assemble the **Dreamlike Kit** project (remixable). Replace a_ng_d's real projects in the home
   Project Slider demo with neutral content (user: later).
10. **P2 marketing pack**: SaaS hero, logo cloud/marquee, features (grid/tabs/bento),
    testimonials, pricing + toggle, comparison, FAQ accordion, stats, steps, team, CTA, blog,
    changelog, integrations; templates SaaS landing, Blog, Agency, Event.

### Waiting on the user
- Licence terms (Getting Started has a neutral placeholder sentence).
- Product site URLs for Buttons, Carrousel, Scrolling Text (CMS "Marketplace" field).
- Marketplace submissions (the user submits; relay review feedback into the skill rules).
- Delete scratch projects `w8ab2BM1cF6Oqh8dpYWn`, `vkvEFYOhN9jzOSTRNJB2`.
- Lucide/Lottie are fixed in the hub; products pinned to older versions must be repinned before
  their next submission (Carrousel uses Dot Lottie → mention its WASM from jsdelivr).

## Track B — Portfolio (Framer)

### Done (highlights)
Full port (pages, CMS Projects with rich-text embeds, transitions, localisation FR, SEO, Work
filters, Glitchscape across layout templates); portfolio-specific components repatriated locally
(2026-10-21); Universe/Silhouette controls removed (2026-10-20).

### Pending
- Local full copy of Dreamlike Landscape for the portfolio (needs night swaps + `data-scene-theme`
  for Slide Stepper — features removed from the Marketplace version); repin the product site
  `dreamlike-landscape` to the approved version.
- Navigation component inside the local Header still imported from the hub (user to detach).
- Rename `/_short` → `/_about` and `/_lab` → `/_side` (user, API can't change paths), then:
  merge `_core` (story & values) into `_about` + redirect `/_core` → `/_about`; update Universe
  Menu, Page Wash rules, SEO, FR.
- `_side`: CMS "Shots" collection (network LinkedIn / Instagram-Threads / Dribbble / X-Bluesky,
  image, title, link, date), seeded with the 6 Dribbble shots of `src/views/Lab.vue`; user to send
  the other post links.
- FR translations for the new Universe Menu / Footer sources; delete `LanguageSwitch_1.tsx`
  (unused duplicate — ask).
- Deferred earlier: alt text in CMS embeds, phone Ambience Readout overflow, long-label buttons,
  phone Slide Stepper dashes, hub Rich External Link titles on phone, Particles site SEO, sales
  policy placeholders (Notion), Particles engine should read the shape from a ref.
