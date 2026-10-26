# Dreamlike style DNA

Everything new should be recognisably "Dreamlike": warm earthy neutrals, soft sky accents, big
uppercase Sora titles, calm Rubik text, and a playful but precise interaction feel. When in doubt,
open the hub (dreamlike-components.framer.website) and match the closest existing component.

## Colour tokens (hub Color Styles)

| Style | Value | Role |
|---|---|---|
| Deep black | rgb(0, 0, 41) | deepest ink, night |
| Titanium white | rgb(255, 255, 255) | pure white |
| Soil | rgb(78, 75, 76) | main text / dark surfaces |
| Dry soil | rgb(112, 107, 109) | secondary text |
| Sandstone | rgb(158, 154, 155) | muted, disabled |
| Clay | rgb(201, 197, 197) | borders, dividers |
| Cream | rgb(246, 244, 243) | main light surface |
| Creamy sun | rgb(245, 213, 71) | warm accent (yellow) |
| Clear water | rgb(100, 178, 252) | focus ring, links, cool accent |
| Soft wind | rgb(200, 228, 254) | hover fill, soft blue |
| Candy floss | rgb(225, 210, 244) | soft lilac |
| Solid / Challenge / Soft | near-white / lilac / blue surfaces for section kinds |
| Gradient top / middle / bottom | soft wind → candy floss → creamy sun (the "Biscarosse" gradient used on rich links and focus fills) |

Use the **styles**, never raw values, so rebranding works. Dark versions today are *component
variants* ("… Dark"); the P0 goal is native light/dark Color Styles — once that lands, prefer
them for new work. Named palettes (scene ambiences) to keep coherent: Creamy sun, Soft wind,
Candy floss, Night/Nightly, Soft steel, Biscarosse.

## Typography (hub Text Styles — desktop / ≥1200 / ≥810 px)

Titles in **Sora**, letter-spacing 0.05em; body in **Rubik**.

| Style | Font | Desktop | Tablet | Phone | Notes |
|---|---|---|---|---|---|
| Jumbotron | Sora 800 | 160 | 110 | 48 | uppercase, lh 1 |
| Large project | Sora 800 | 80 | 70 | 60 | uppercase, lh 1.3 |
| Project | Sora 800 | 64 | 56 | 48 | uppercase |
| Section | Sora 600 | 48 | 42 | 36 | sentence case |
| Paragraph | Sora 600 | 32 | 28 | 24 | |
| Large accented label | Sora 600 | 28 | 24.5 | 21 | |
| Accented label | Sora 600 | 20 | 17.5 | 15 | lh 1 |
| Enhanced / Enhanced label | Rubik 400 | 32 | 28 | 24 | lh 1.6 / 1 |
| Current / Label | Rubik 400 | 24 | 21 | 18 | lh 1.6 / 1 |
| Caption / Caption label | Rubik 400 | 16 | 14 | 12 | ls 0.025em |

Code names in titles keep the underscore idiom (`_Selected_work`, `_Tell_me_hello`) — a signature,
not a typo.

## Interaction feel (keep it identical everywhere)

Implemented by the `Effects/ActionFeel.tsx` overrides (`withButtonFeel`, `withTextLinkFeel`,
`withRichLinkFeel`, `withOptionFeel`), `Effects/SwitchFeel.tsx`, `Effects/AssetContainerFeel.tsx`
and site-wide by Interaction Feel. Reuse them instead of re-implementing.

- **Hover (mouse only)**: an "excited" horizontal shake, ±8 px decaying over 0.4 s.
- **Focus-visible**: scale ×1.125 with a 4 px *Clear water* ring (buttons) — or the hover
  treatment recoloured in Clear water (text links: underline; rich links: gradient fill; options:
  Soft wind fill + ring).
- **Press**: scale ×0.875.
- **Easing**: `cubic-bezier(.03, .85, .36, 1)`, 0.4 s for states.
- **Buttons**: Dreamlike Pattern particles sweep in on hover.
- **Reduced motion**: no shake, no scale — states stay readable through colour only.

## Motion

- Entrances: appear on mount, opacity 0 + y 64 (or x −64 for side entries), tween 0.8 s
  `cubic-bezier(0, 1, .5, 1)`-like ease, staggered from 1.6 s by +0.1 s per item.
- Scroll stories: perspective stages, lines appearing on view (scale 0.35–0.7 → 1, rotateX 40°).
- Page transitions: directional wipes (Page Wash / Framer page effects), never a flat fade.
- Long, slow scene changes (3.2 s `cubic-bezier(.86,.12,.12,.86)`) for backgrounds and filters.
- Everything must honour `prefers-reduced-motion`.

## Sound & ambience (signature, optional per piece)

Soundscape (ambient loop + interaction sounds, off until the visitor opts in, with a Sound
Toggle), live ambience (local weather and hour drive the landscape light). Never autoplay sound.

## Voice

UI copy and docs in English (localisable through props), short and concrete, first person for
portfolio content ("I designed…"), sentence-case section titles framed as a small insight, every
image with a descriptive `alt` and a caption that says why it matters. User-facing reports to the
user are in French.
