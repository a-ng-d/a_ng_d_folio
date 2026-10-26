# Catalog — what exists, what's missing

Statuses: `todo` · `doing` · `done` (built + verified in the hub) · `shipped` (Marketplace
approved / in the kit). Update this file at the end of every batch, with the date.

Last audit: 2026-10-23 (hub read live; competitors: Frame Ultra, FramerKit, Pagifye, Frameblox,
UltraMarquee, Accordion Pro, FeatureTabs).

## Already in the hub

| Area | Pieces | Status |
|---|---|---|
| Actions | Button (Primary/Secondary × icon layouts × Dark), Label, Text Link | done (Buttons shipped) |
| Containers | Content Container, Link Container, Rich External Link, Asset Container | done |
| Media | Figure, Figure Group, Text Figure, Figure Gallery, Lazy Image, Lucide Icon, (Lottie → Dot Lottie) | done |
| Layout | Block (Text, Figure, Two columns, 2:1, Gallery, Cards, Links, Full width) | done |
| Scrolling | Scrolling Text, Project Slide + Project Slider, Slide Stepper | done (Scrolling Text, Carrousel shipped) |
| Inputs | Dropdown (+ Option, List, overrides), Switch | done |
| Backgrounds | Dreamlike Landscape, Scene Cue, Scene Panel + Scene Link, Dreamlike Pattern (+ Engine) | Landscape shipped 2026-10-22, Particles shipped |
| Effects | Interaction Feel, Page Wash, Blob Cursor, Scroll Backdrop, Soundscape, Ambience Readout | done |
| Foundations | 17 Color Styles, 13 Text Styles (Sora/Rubik), Design Tokens component | done (dark = variants) |

## P0 — foundations that reassure buyers

| Item | Status |
|---|---|
| Fix Lucide Icon (no esm.sh — embed the icon set subset as SVG paths) | done 2026-10-23 — all 1,743 Lucide 0.469 icons embedded as typed shape data (321 KB), new `label` prop (a11y) |
| Fix Lottie (no esm.sh — own lightweight player or native Framer Lottie) | done 2026-10-23 — Project Slide now uses Framer's official Dot Lottie (bound to "Illustration Animation", now .lottie + .json); our Lottie.tsx only left on the Media design page (retire?) |
| Hub caption still mentions "Universe" (removed control) | done 2026-10-23 |
| Native light/dark Color Styles (replace "… Dark" variants progressively) | doing — 2026-10-23: 11 `Theme/*` styles with light+dark values (Ink, Ink muted, Ink inverse, Surface, Surface inverse, Page, Border, Highlight, Hover, Focus, Accent); new work uses them. Existing components keep their Dark variants until migrated. Known issue: Label Dark (Cream on Sandstone ≈2.5:1) fails contrast — migrate to Theme/Highlight (dark = Dry soil) |
| Palette presets (Creamy sun, Soft wind, Candy floss, Night) + "make your own" doc | done 2026-10-23 (Style guide › Palettes, values checked ≥ 4.5:1) |
| Documented scales: spacing, radius, shadow, motion | done 2026-10-23 (Style guide; no shadows in the style — documented by omission) |
| Style Guide page | done 2026-10-23 — /style-guide |
| Getting Started / Read me page (remix, rebrand in 5 min, localisation, licence, credits) | done 2026-10-23 — /getting-started (licence sentence is a neutral placeholder: user to provide terms) |
| Per-component doc pages (demo, props, recipes) | done 2026-10-23 — CMS `Components` (29 items) → /components + /components/:slug; live demos = anchors on the home sections |
| Changelog + version + "Marketplace approved" badges | done 2026-10-23 — CMS `Changelog` → /changelog; Version / Status / Marketplace approved on every card and page |

Docs structure (2026-10-23): layout template **Docs** (nav + footer, 3 breakpoints) on every page incl. home; text style `Title/Page` (Sora 800 uppercase 64/56/36) for page titles. To document a new component: add an item to the `Components` collection (+ an `elementId` anchor on its home demo section) and a `Changelog` item.
Convention until Text Link / Button / Label follow the Theme styles: new components ship **Default + Dark variant families** (Theme tokens would break dark mode around nested non-theme pieces).
Leftover: the home Project Slider demo still shows a_ng_d's real projects — replace with neutral demo content before selling the kit.

## P1 — craft & portfolio core (first wave)

| Group | Items | Status |
|---|---|---|
| Navigation | Navbar + full-screen mobile menu, Footer, Breadcrumbs, Back to Top, Announcement Bar — done 2026-10-25 (native, Default/Dark families, `#navigation` on the home, CMS items, override `Effects/BackToTop.tsx`) · Pagination, Table of contents — todo | doing |
| Overlays | Modal / Dialog, Drawer, Tooltip, Popover, Toast, Cookie banner | todo |
| Forms | Text field, Textarea, Checkbox, Radio, Segmented control, Range slider, Chip / Filter, Search, Newsletter, Contact form | todo |
| Media | Lightbox gallery, Video player, Audio player, Before/after, Generic carousel, Code block | todo |
| Portfolio sections | Hero (Landscape / Pattern), Project grid, Case-study card, Project header (date/type/roles), Prev/next project, About/bio, Timeline (story), Social shots gallery, Talks & articles, Contact, 404 | todo |
| Craft signatures | Text Reveal, Magnetic Button, Tilt Card, Parallax Layers (generic), Scroll Counter, Glitch Text, Grain/Noise overlay, Gradient Mesh, Cursor Follower | todo |
| CMS templates | Projects, Shots, Talks, Articles (+ detail pages) | todo |
| Page templates | Portfolio (home, work, case, about, side, contact), Résumé/CV | todo |

## P2 — marketing pack, same style (second wave)

| Group | Items | Status |
|---|---|---|
| Sections | SaaS hero, Logo cloud + logo marquee, Feature grid / tabs / bento, Testimonials (card, quote, slider), Pricing + monthly/yearly toggle, Comparison table, FAQ accordion, Stats, Steps, Team, CTA banner, Blog list + article, Changelog, Integrations | todo |
| Page templates | SaaS landing, Blog, Agency / studio, Event | todo |

## Packaging

| Item | Status |
|---|---|
| Dreamlike Kit (remixable paid project: styles, components, Sections pages, templates, docs) | todo |
| One product project per flagship, linking to the kit | Landscape, Particles, Buttons, Carrousel, Scrolling Text exist |
