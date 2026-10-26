const PAGE = "En3bZ9TR8", T = "h" + Date.now().toString(36)
const styles = await framer.getColorStyles(); const ref = (p) => `var(--token-${styles.find(s => s.path === p).id})`
const WHITE = ref("/Titanium white"), MUTED = ref("/Theme/Ink muted")
const TL = "local-module:canvasComponent/bGiTgZMEw:default", BTN = "local-module:canvasComponent/Cb0ROuQg1:default"
const q = (s) => String(s).replace(/"/g, '\\"')
let n = 0; const id = (k) => `${T}${k}${n++}`; const cmds = []
const frame = (parent, name, attrs) => { const i = id("f"); cmds.push(`+FrameNode ${i} parent="${parent}" name="${q(name)}" ${attrs};`); return i }
const text = (parent, t, preset, extra = "") => { const i = id("t"); cmds.push(`+RichTextNode ${i} parent="${parent}" text="${q(t)}" textStylePreset="${preset}" ${extra} width="1fr" height="auto";`); return i }
const intro = frame(PAGE, "Intro", `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="24px" padding="48px 48px 32px 48px" width="1fr" maxWidth="1200px" height="auto"`)
text(intro, "Getting started", "Title/Project", 'tag="h1"')
text(intro, "From an empty Framer project to a site with the Dreamlike feel, in seven steps. No code needed — every piece is set from its properties.", "Text/Current", 'maxWidth="760px"')
const steps = [
 ["Start from the kit, or from one piece", "Remix the Dreamlike Kit to get everything at once — styles, components, sections and pages. Or copy a single component from its own file: it brings its colours and text styles with it, so it looks right the moment you paste it."],
 ["Make it yours in five minutes", "Open Assets → Colors → Theme and change Page, Surface, Ink and Highlight — the Style guide has four palettes to start from. Then swap Sora and Rubik in the text styles for your own fonts: keep the sizes and the whole kit follows."],
 ["Dark mode comes with it", "Every Theme colour has a light and a dark value, so the site follows your visitor's dark mode on its own. Components that also have a \"Dark\" variant can be set to it on dark sections."],
 ["Give the site its feel", "Drop Interaction Feel into your layout template: every link and button gets the hover shake, the focus ring and the press squeeze. Add Page Wash for directional transitions, a Dreamlike Landscape behind the pages with a Scene Cue on each, and Soundscape if you want sound — it stays silent until the visitor turns it on."],
 ["Feed it from the CMS", "The Project Slider takes a Collection List; Lucide Icon reads an icon name from a plain text field; Figures take an image and a caption. Add an item to a collection and the page follows — no layout to touch."],
 ["Translate it", "Every visible text is a property, never baked into code. Turn on Framer Localization and each one becomes a source you can translate, alt texts and labels included."],
 ["Licence and credits", "Your licence terms come with your purchase. Icons: Lucide (ISC licence). Fonts: Sora and Rubik (SIL Open Font License). Lottie playback: Dot Lottie by LottieFiles, a Framer component."],
]
const list = frame(PAGE, "Steps", `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="24px" padding="0px 48px 32px 48px" width="1fr" maxWidth="1200px" height="auto"`)
steps.forEach(([title, body], i) => {
  const card = frame(list, `Step ${i + 1}`, `fill="${WHITE}" radius="32px" layout="stack" stackDirection="horizontal" stackDistribution="start" stackAlignment="start" stackWrapEnabled="true" gap="32px" padding="40px 48px 40px 48px" overflow="clip" width="1fr" height="auto"`)
  const num = frame(card, "Number", `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" width="96px" height="auto"`)
  text(num, String(i + 1).padStart(2, "0"), "Title/Project", `textColor="${MUTED}"`)
  const col = frame(card, "Text", `layout="stack" stackDirection="vertical" stackDistribution="start" stackAlignment="start" gap="12px" width="1fr" minWidth="240px" height="auto"`)
  text(col, title, "Title/Section", 'tag="h2"'); text(col, body, "Text/Current", 'maxWidth="760px"')
})
const end = frame(PAGE, "Next", `layout="stack" stackDirection="horizontal" stackDistribution="start" stackAlignment="center" stackWrapEnabled="true" gap="16px" padding="16px 48px 48px 48px" width="1fr" maxWidth="1200px" height="auto"`)
cmds.push(`+ComponentInstanceNode ${id("b")} parent="${end}" component="${BTN}" $control__variant="Primary" $control__label="Browse the components" $control__showLabel="true" $control__showIcon="false" $control__showTrailingIcon="true" $control__link="/components";`)
cmds.push(`+ComponentInstanceNode ${id("b")} parent="${end}" component="${BTN}" $control__variant="Secondary" $control__label="Open the style guide" $control__showLabel="true" $control__showIcon="false" $control__showTrailingIcon="true" $control__link="/style-guide";`)
const r = await framer.agent.applyChanges(cmds.join("\n"), {}); console.log(cmds.length, "cmds", r.message, JSON.stringify(r.errors || {}).slice(0, 500))
