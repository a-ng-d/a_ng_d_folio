# Projects, URLs and key identifiers

State as of 2026-10-27. Framer IDs are stable; node IDs inside a project can change when a node
is re-created — re-read them with the CLI before relying on them.

## Framer projects

| Role | Name in Framer | Project ID | Published |
|---|---|---|---|
| Design-system **hub** (source of truth for components, live docs) | Dreamlike Components | `z1Ukq1RlCci5zTpT0Bvm` | https://dreamlike-components.framer.website |
| **Portfolio** (Framer translation of this Vue site, sellable template) | Immersive and Dreamlike Portfolio | `w0cm8lRkiGNgcBT2sHla` | https://excited-layout-408720.framer.app |
| Product: Dreamlike Landscape (generative 3D background) — **Marketplace approved 2026-10-22** | Infinite Dreamlike Landscape | `clN4eelqUFYyZKkVhP2z` | https://dreamlike-landscape.framer.website |
| Product: Particles | Dreamlike Particles Wallpaper | `LV56U0c9QmfswAYDSpTE` | https://dreamlike-particles-wallpaper.framer.website |
| Product: Buttons | Dreamlike Buttons | `VgjdA5sbCaRw24pgZXbs` | (ask the user) |
| Product: Project Slider | Infinite Projects Carrousel | `kdeQL8W9Gw3eWU87PaM7` | (ask the user) |
| Product: Scrolling Text | Infinite Scrolling Text | `CqZvS2HKPlpSBx3TpR4o` | (ask the user) |
| Scratch test projects (to delete) | — | `w8ab2BM1cF6Oqh8dpYWn`, `vkvEFYOhN9jzOSTRNJB2` | — |

Products and the portfolio **import** hub components by module URL and stay pinned to the
version they were inserted with (see `knowledge.md` › Imports and versions).

Publisher: **Yelbolt** (the user's company, https://yelbolt.co). Author credit: "Made by Aurélien
Grimaud aka a_ng_d — an.gd".

## Hub (`z1Ukq1RlCci5zTpT0Bvm`)

### Pages
| Path | Page ID | Primary breakpoint |
|---|---|---|
| `/` (home, live demos — one section per component, anchors `#button`, `#navigation`…) | `augiA20Il` | `WQLkyLRf1` (tablet `AGU29PC9w`, phone `DG8rIhOQI`) |
| `/components` (CMS catalog grid) | `pf6pUlexN` | `MuQAkkNHC` |
| `/components/:Components` (detail) | `v7aKVCeMc` | `wJK4nPEDX` |
| `/style-guide` | `JohUctjXS` | `qHWVSlcWZ` |
| `/getting-started` | `JQAxRSm_W` | `En3bZ9TR8` |
| `/changelog` | `AKkbAGCim` | `rjA_B0Wfn` |

Layout template **Docs** `t9OTWB3xC` (Desktop `TIZvkOUIT`, Tablet `g9rFInJIK`, Phone `TTR6H5VYv`)
holds the nav (Text Links `K9n0M_3jZ` Components, `ndqpTuvzg` Style guide, `seLERS2Zi` Getting
started, `LMbMtNcov` Changelog) and footer; applied to every page including home.

### CMS
- **Components** `bBmvXe4fP` — fields: Name `tVrMQgcXT`, Slug `QN19KYS6r`, Summary `GK32DQOzY`,
  Category `nzzcJNNgA` (Actions, Inputs, Containers, Media, Layout, Scrolling, Backgrounds,
  Effects, Navigation), Status `U2mfCH7Ou` (Stable, New, Beta), Version `w7XfNApqG`, Order
  `ncglLDnKl`, Description `K6zE_nGWM` (rich), Properties `I4wPYWsLp` (rich), Live Demo
  `GASUGDugE`, Marketplace `FU0z2Yqlq`, Marketplace Approved `ZExtg1F5L`, Updated `CEsvkIm8e`.
  34 items.
- **Changelog** `WGfh0Hgt4` — Title `RbCuvXm2B`, Slug `mhvvXhHWk`, Date `SC2OzHhJm`, Version
  `fG5xwVH8P`, Notes `VjiE8mE9N`, Component (ref) `trrIF1nB5`. 7 items.

### Native components (canvas component IDs → `local-module:canvasComponent/<id>:default`)
| Component | ID | Variants |
|---|---|---|
| Button | `Cb0ROuQg1` | Primary, Secondary, Primary Dark, Secondary Dark (+ hover/pressed) |
| Text Link | `bGiTgZMEw` | Regular, Small, Large (+ Dark) |
| Label | `G1rxDhV6k` | Regular, Small, Large (+ Dark) |
| Navbar | `gJ7IsLS7m` | Desktop `P8qVUdnxf`, Phone `p1efyWO01`, Phone Open `yDr7D2TW1`, Desktop Dark `E11zNbGUA`, Phone Dark `Q7D9OrFrK`, Phone Open Dark `IsKM7zahJ` |
| Footer | `lbeJf08KR` | Desktop `P9aDJx236`, Phone `FPAPibpFb`, Desktop Dark `g7tG5tgvn`, Phone Dark `nse34guIt` |
| Breadcrumbs | `yIsHT9Qfj` | Default, Dark |
| Back to Top | `s8KYIR1N0` | Default, Dark (root override `codeFile/DYpBDla:withBackToTop`) |
| Announcement Bar | `C9COvNToK` | Default, Dismissed, Dark, Dark Dismissed |
| Project Slide | `Ko5Lnwvav` | Light/Dark × regular/Compact/Phone (illustration = official Dot Lottie bound to "Illustration Animation") |
| Others | — | Content Container, Link Container, Rich External Link, Asset Container, Figure, Figure Group, Text Figure, Figure Gallery, Block, Scrolling Text, Dropdown (+ Option, List), Switch, Scene Panel, Dreamlike Pattern |

### Colour and text styles
- Base palette (paths `/Greys/*`, `/Yellows/Creamy sun`, `/Blues/*`, `/Pinks/Candy floss`,
  `/Deep black`, `/Titanium white`, `/Surfaces/*`).
- **Theme** styles with light + dark values (`/Theme/Ink`, `Ink muted`, `Ink inverse`, `Surface`,
  `Surface inverse`, `Page`, `Border`, `Highlight`, `Hover`, `Focus`, `Accent`) — values in
  `knowledge.md` › Style.
- Text styles `/Title/*` (Jumbotron, Large project, Project, Section, Paragraph, Large accented
  label, Accented label, **Page** `x80z_DeFq` = Sora 800 uppercase 64/56/36) and `/Text/*`
  (Enhanced, Enhanced label, Current, Label, Caption, Caption label).

### Code files (all strict-typed except where noted; snapshot in `sources/hub/`)
`Backgrounds/DreamlikeLandspace.tsx` (Dreamlike Landscape + in-file WebGL renderer `Sketch3D`),
`Backgrounds/SceneCue.tsx`, `Backgrounds/DreamlikePattern.tsx` (Particles engine),
`Controls/SceneLink.tsx`, `Controls/LanguageSwitch.tsx`, `Actions/DropdownOverrides.tsx`,
`Effects/*` (ActionFeel, SwitchFeel, AssetContainerFeel, InteractionFeel, PageWash, BlobCursor,
ScrollBackdrop, Soundscape, LazyImage, LucideIcon — all 1,743 icons embedded, BackToTop),
`Sliders/ProjectSlider.tsx`, `Sliders/SlideStepper.tsx`, `AmbienceReadout.tsx`, `DesignTokens.tsx`.

## Portfolio (`w0cm8lRkiGNgcBT2sHla`)

Pages `/`, `/_work/:slug`, `/_short`, `/_universe`, `/_core`, `/_lab`, `/_work`, `/_contact`,
`/_attribution`, `/404` (+ `/fr` locale). Local (repatriated) components: Header `TT7Vnd7Nk`,
Footer `cPIEnbnzY`, Universe Menu `bqwpJqIZy`, Project Section. Local code files: see
`sources/portfolio/`. Everything generic (Button, Text Link, Figures, Containers, Scrolling Text,
Dreamlike Landscape, Scene Cue…) is imported from the hub. Navigation (inside the local Header) is
still imported from the hub.
