# Definition of done

A piece is done when every applicable box is true. Report the ones you consciously skipped.

## Component (native or code)

- [ ] Generic: no a_ng_d content, names, links or copy baked in (defaults may be neutral demo text).
- [ ] Uses the hub Color Styles and Text Styles (no raw colours / fonts), so a remix can rebrand.
- [ ] Light and Dark (variants today; native light/dark styles once P0 lands).
- [ ] Desktop, tablet (≥810) and phone layouts checked; no horizontal overflow; long labels wrap.
- [ ] Interaction feel from `style.md` via the existing Feel overrides (hover shake, focus ring,
      press) — keyboard reachable, visible focus, sensible tab order.
- [ ] Accessible: semantic element (link vs button), `aria-*` / `alt` exposed as props, contrast
      ≥ 4.5:1 for text, state not conveyed by colour alone.
- [ ] `prefers-reduced-motion` respected.
- [ ] Every visible string is a prop (localisable); no hard-coded English inside code components.
- [ ] Code: strict typecheck at 0, `@framerSupportedLayoutWidth/Height` annotations, root
      `position: relative`, SSR guards, effects cleaned up, static preview via
      `useIsStaticRenderer`, each control has a `description` when not obvious.
- [ ] Code: passes every rule in `marketplace-rules.md`.
- [ ] Hub page: demo instance(s), props summary, one or two recipes; caption text up to date.
- [ ] Changelog line (component, version, date, what changed).
- [ ] `catalog.md` status updated.
- [ ] Published and verified live (`verify-live.cjs`: no JS errors, no unexpected external
      requests, screenshot looks right on desktop and phone width).

## Section (copy-paste block)

- [ ] Built only from library components + layout frames; stacks to one column on phone.
- [ ] Content slots obvious (names like "Title", "Body", "Media"), demo copy neutral.
- [ ] CMS-ready when it shows lists (Collection List bound to a template collection).

## Page template

- [ ] Uses the layout template (header/footer/background) and page effects of the kit.
- [ ] SEO title/description pattern set, social image placeholder, 404 handled.
- [ ] Works with the CMS template collections it relies on; empty states handled.

## Marketplace product (flagship)

- [ ] Product project: hero demo, controls showcase, recipes, link to the kit and the hub.
- [ ] Instances repinned to the approved hub version; product site published and verified.
- [ ] Submission text drafted for the user (what it does, props, limits, licence/credits).
