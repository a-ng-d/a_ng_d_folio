const PAGE = "qHWVSlcWZ", T = "s" + Date.now().toString(36)
const styles = await framer.getColorStyles(); const tok = (path) => { const c = styles.find(s => s.path === path); if (!c) throw new Error(path); return c }
const ref = (path) => `var(--token-${tok(path).id})`
const WHITE = ref("/Titanium white"), MUTED = ref("/Theme/Ink muted"), CLAY = ref("/Greys/Clay")
const q = (s) => String(s).replace(/"/g, '\\"')
let n = 0; const id = (k) => `${T}${k}${n++}`
const cmds = []
const frame = (parent, name, attrs) => { const i = id("f"); cmds.push(`+FrameNode ${i} parent="${parent}" name="${q(name)}" ${attrs};`); return i }
const text = (parent, t, preset, extra = "") => { const i = id("t"); cmds.push(`+RichTextNode ${i} parent="${parent}" text="${q(t)}" textStylePreset="${preset}" ${extra} width="1fr" height="auto";`); return i }
const section = (title, lead) => { const s = frame(PAGE, title, `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="24px" padding="32px 48px 32px 48px" width="1fr" maxWidth="1200px" height="auto"`); text(s, title, "Title/Section", 'tag="h2"'); if (lead) text(s, lead, "Text/Current", 'maxWidth="760px"'); return s }
const specimens = (parent, cols) => frame(parent, "Specimens", `fill="${WHITE}" radius="32px" layout="grid" gridColumnCount="${cols}" gridRowHeightType="auto" gap="24px" padding="40px 40px 40px 40px" overflow="clip" width="1fr" height="auto"`)
const swatch = (parent, name, fill, note) => { const w = frame(parent, name, `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="8px" width="1fr" height="auto"`); frame(w, "Colour", `fill="${fill}" border="1px solid ${CLAY}" radius="24px" layout="null" width="1fr" height="88px"`); text(w, name, "Text/Label"); if (note) text(w, note, "Text/Caption", `textColor="${MUTED}"`); return w }
const rgb = (v) => v ? v.replace("rgb(", "").replace(")", "") : "—"

// Intro
const intro = frame(PAGE, "Intro", `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="24px" padding="48px 48px 16px 48px" width="1fr" maxWidth="1200px" height="auto"`)
text(intro, "Style guide", "Title/Project", 'tag="h1"')
text(intro, "The colours, type, spacing and motion every piece shares. Change them here and the whole kit follows — that is how you make it yours.", "Text/Current", 'maxWidth="760px"')

// Theme colours
let s = section("Theme colours", "Use these in new work. Each has a light and a dark value: a site that follows the visitor's dark mode switches on its own.")
let g = specimens(s, 4)
for (const c of styles.filter(c => c.path.startsWith("/Theme/"))) swatch(g, c.name, ref(c.path), `Light ${rgb(c.light)} · Dark ${rgb(c.dark)}`)

// Base palette
s = section("Base palette", "The earthy neutrals and the soft sky accents the theme is made of — and the gradient on rich links and focus fills.")
g = specimens(s, 4)
for (const p of ["/Deep black", "/Greys/Soil", "/Greys/Dry soil", "/Greys/Sandstone", "/Greys/Clay", "/Greys/Cream", "/Titanium white", "/Yellows/Creamy sun", "/Blues/Clear water", "/Blues/Soft wind", "/Pinks/Candy floss"]) swatch(g, tok(p).name, ref(p), `rgb ${rgb(tok(p).light)}`)
swatch(g, "Biscarosse gradient", `linear-gradient(180deg, ${ref("/Blues/Soft wind")} 0%, ${ref("/Pinks/Candy floss")} 75%, ${ref("/Yellows/Creamy sun")} 100%)`, "Soft wind → Candy floss → Creamy sun")

// Palettes
s = section("Palettes", "Four moods to start from. To use one, copy its values into the Theme colours (Assets → Colors → Theme): Page, Surface, Ink and Highlight; Focus stays clear water. To make your own, keep Ink readable on Surface (4.5:1 at least) and pick a Highlight that Ink reads on too.")
const presets = [
 ["Creamy sun — the default", [["Page", "rgb(255, 255, 255)"], ["Surface", "rgb(246, 244, 243)"], ["Ink", "rgb(78, 75, 76)"], ["Highlight", "rgb(245, 213, 71)"]]],
 ["Soft wind", [["Page", "rgb(240, 247, 255)"], ["Surface", "rgb(200, 228, 254)"], ["Ink", "rgb(78, 75, 76)"], ["Highlight", "rgb(100, 178, 252)"]]],
 ["Candy floss", [["Page", "rgb(248, 244, 253)"], ["Surface", "rgb(225, 210, 244)"], ["Ink", "rgb(78, 75, 76)"], ["Highlight", "rgb(245, 213, 71)"]]],
 ["Night", [["Page", "rgb(0, 0, 41)"], ["Surface", "rgb(78, 75, 76)"], ["Ink", "rgb(246, 244, 243)"], ["Highlight", "rgb(112, 107, 109)"]]],
]
for (const [name, vals] of presets) { text(s, name, "Title/Accented label", 'tag="h3"'); g = specimens(s, 4); for (const [k, v] of vals) swatch(g, k, v, rgb(v)) }

// Typography
s = section("Typography", "Sora for titles, uppercase for the big ones; Rubik for reading. Sizes step down at 1200 px and 810 px.")
const tg = frame(s, "Specimens", `fill="${WHITE}" radius="32px" layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="32px" padding="48px 48px 48px 48px" overflow="clip" width="1fr" height="auto"`)
for (const t of await framer.getTextStyles()) { const row = frame(tg, t.name, `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="8px" width="1fr" height="auto"`); text(row, `${t.font?.family || ""} ${t.font?.weight || ""} · ${t.fontSize} · line ${t.lineHeight} · ${(t.breakpoints || []).map(b => b.fontSize).join(" / ")}`, "Text/Caption", `textColor="${MUTED}"`); text(row, t.name === "Jumbotron" ? "Dreamlike" : t.name, t.path.slice(1)) }

// Spacing & radius
s = section("Spacing and radius", "Spacing steps by 8 px: 8 · 16 · 24 · 32 · 48 · 64 · 96 — 24 between items of a group, 48 inside cards and sections, 96 between big sections. Corners: 12 for small controls, 24 for media, 32 for cards and panels, fully round for buttons and pills.")
g = specimens(s, 4)
for (const r of [["Small control", "12px"], ["Media", "24px"], ["Card and panel", "32px"], ["Button and pill", "999px"]]) { const w = frame(g, r[0], `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="8px" width="1fr" height="auto"`); frame(w, "Shape", `fill="${ref("/Greys/Cream")}" border="1px solid ${CLAY}" radius="${r[1]}" layout="null" width="1fr" height="88px"`); text(w, r[0], "Text/Label"); text(w, r[1] === "999px" ? "Full" : r[1], "Text/Caption", `textColor="${MUTED}"`) }

// Interaction & motion
s = section("Interaction feel", "One feel everywhere, built into the components (Feel overrides) and available site-wide with Interaction Feel.")
const rows = [["Hover", "An excited horizontal shake, ±8 px fading out over 0.4 s — mouse only."], ["Focus", "Grows ×1.125 with a 4 px clear water ring, or the hover treatment recoloured clear water."], ["Press", "Squeezes ×0.875."], ["Easing", "cubic-bezier(.03, .85, .36, 1), 0.4 s for states."], ["Buttons", "Particles sweep in from the pointer on hover."], ["Reduced motion", "No shake and no scale: states stay readable through colour alone."]]
g = specimens(s, 2)
for (const [k, d] of rows) { const w = frame(g, k, `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="8px" width="1fr" height="auto"`); text(w, k, "Title/Accented label"); text(w, d, "Text/Caption") }
s = section("Motion", "Entrances appear on mount: opacity 0 and 64 px lower, 0.8 s, staggered from 1.6 s by 0.1 s per item. Pages change with directional wipes, never a flat fade. Backgrounds and filters change slowly — 3.2 s, cubic-bezier(.86, .12, .12, .86). Everything honours reduced motion.")

const r = await framer.agent.applyChanges(cmds.join("\n"), {}); console.log(cmds.length, "cmds", r.message, JSON.stringify(r.errors || {}).slice(0, 700))
