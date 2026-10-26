import { cloneElement, isValidElement, useEffect, useRef, useState } from "react"
import type { CSSProperties, ReactNode } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface ProjectSliderProps {
    /** Project Slides placed by hand (one entry per slide) or Collection Lists of Project Slides (up to three: regular, Compact, Phone variants). */
    slides: ReactNode[]
    /** Length of a change, in seconds; every step of the choreography is timed from it. */
    duration: number
    /** Previous on the first slide goes to the last, Next on the last goes to the first. */
    loop: boolean
    /** Left and right arrows move the slider that sits in the middle of the screen. */
    keyboard: boolean
    /** A horizontal swipe of more than 120 px moves to the next or previous slide. */
    swipe: boolean
    /** The outgoing background scales up and fades; the incoming one settles. */
    animateBackground: boolean
    /** The illustration flies out sideways and the next one flies in. */
    animateIllustration: boolean
    /** The heading turns letter by letter, like a wheel. */
    animateHeading: boolean
    /** The texts slide out and in, one after the other. */
    animateTexts: boolean
    /** Name of the slide layer used as background. */
    backgroundLayer: string
    /** Name of the slide layer holding the illustration. */
    illustrationLayer: string
    /** Name of the slide layer holding the heading text. */
    headingLayer: string
    /** Comma-separated names of the text layers that slide in turn. */
    textLayers: string
    /** Name of the layer that goes to the previous slide when clicked. */
    previousLayer: string
    /** Name of the layer that goes to the next slide when clicked. */
    nextLayer: string
    /** A layer present only on dark slides; when the active slide has it, the dots (and the page, through an event) switch to dark. */
    darkLayer: string
    /** Layers that don't animate (the buttons): hidden at once on the outgoing slide so they never show twice. */
    staticLayers: string
    /** Stretch each slide's background over the whole viewport. */
    fullBleed: boolean
    /** Show one dot per slide; the active one is longer. */
    dots: boolean
    dotsPosition: "top-right" | "top-left" | "bottom-center"
    dotColor: string
    dotDarkColor: string
    dotHeight: number
    dotsWidth: number
    dotsInset: number
    ariaLabel: string
    slideLabel: string
    /** Reopen on the last slide seen during the session. */
    remember: boolean
    /** Slides placed by hand switch to their Compact variant on portrait tablets and to Phone on phones. */
    responsive: boolean
    /** Up to this width (px) the slider uses the Phone variants. */
    phoneWidth: number
    /** Under this width (px), when taller than wide, the slider uses the Compact variants. */
    compactWidth: number
    /** Called with the index of the new slide. */
    onChange?: (index: number) => void
    style?: CSSProperties
}

const VROOM = "cubic-bezier(.86, .12, .12, .86)"
const REBOUND = "cubic-bezier(0, 1.5, .5, 1)"
const INVERTED = "cubic-bezier(.5, 0, 1, -.5)"
const GAP = 64 // px slid by the texts
const LETTER = 30 // ms between two letters of the wheel

const named = (root: Element, name: string) => (name ? (Array.from(root.querySelectorAll(`[data-framer-name="${name}"]`)) as HTMLElement[]) : [])

// Deepest element holding the heading's text, so its letters can be split
function textHolder(el: HTMLElement): HTMLElement {
    let node: HTMLElement = el
    while (node.children.length === 1) node = node.children[0] as HTMLElement
    return node
}
function split(el: HTMLElement) {
    const holder = textHolder(el)
    if (holder.dataset.wheel) return Array.from(holder.querySelectorAll("span[data-shard]")) as HTMLElement[]
    const text = holder.textContent || ""
    holder.dataset.wheel = text
    holder.setAttribute("aria-label", text)
    holder.textContent = ""
    // The text keeps its own flow (alignment, wrapping at spaces): only the letters become
    // inline blocks, so they can turn; spaces stay plain text
    const shards: HTMLElement[] = []
    Array.from(text).forEach((chr) => {
        if (/\s/.test(chr)) { holder.appendChild(document.createTextNode(chr)); return }
        const shard = document.createElement("span")
        shard.dataset.shard = ""
        shard.setAttribute("aria-hidden", "true")
        shard.textContent = chr
        shard.style.display = "inline-block"
        shard.style.transformOrigin = "-200% 100%"
        holder.appendChild(shard)
        shards.push(shard)
    })
    return shards
}

// The slot renders either one Collection List (its items are the slides) or several
// Project Slides placed by hand (each slot entry is a slide)
function findItems(host: HTMLElement, entries: number): HTMLElement[] {
    const wrappers = Array.from(host.children) as HTMLElement[]
    if (entries > 1) return wrappers
    let node: Element | undefined = wrappers[0]
    while (node && node.children.length === 1) node = node.children[0]
    return node ? (Array.from(node.children) as HTMLElement[]) : []
}

/**
 * Project Slider — a one-at-a-time project showcase with a staggered choreography.
 *
 * One project at a time, with a choreography on each change:
 * the background scales up, the illustration flies across, the heading turns
 * letter by letter like a wheel, the texts slide in.
 *
 * Feed it from the CMS (connect a Collection List of Project Slides to "Slides")
 * or by hand (several Project Slides in the slot). Every visible string is a
 * property, so the Localization panel translates it.
 *
 * Responsive: slides placed by hand switch to their Compact / Phone variants by
 * themselves (the slot element is cloned with the variant); a Collection List can't
 * switch its items, so connect up to three lists (regular, Compact, Phone) and the
 * slider shows the one that fits. On the canvas only the first slide shows.
 *
 * Events: "project-slider:change" { index, dark } and "glitchscape:theme" on every
 * change; dispatch "project-slider:go" { step: 1 | -1 } to drive it from outside.
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function ProjectSlider(props: ProjectSliderProps) {
    const p = props
    const base = p.slides || []
    // RenderTarget can be wrong inside imported components: the canvas host tells for sure
    const target = RenderTarget.current()
    const isCanvas = target === RenderTarget.canvas || (target !== RenderTarget.preview && typeof window !== "undefined" && /framercanvas\.com$/.test(window.location.hostname))
    // On the canvas: only the first slide shows, filling the slider
    useEffect(() => {
        if (!isCanvas || !host.current) return
        const wrappers = Array.from(host.current.children) as HTMLElement[]
        const lists = wrappers.length > 1 && wrappers.every((w) => named(w, p.headingLayer).length > 1)
        wrappers.forEach((w, i) => (w.style.display = lists && i > 0 ? "none" : ""))
        const items = lists ? findItems(wrappers[0], 1) : findItems(host.current, base.length)
        if (!items.length) return
        const row = items[0].parentElement as HTMLElement
        Object.assign(row.style, { display: "block", width: "100%", height: "100%", overflow: "hidden" })
        items.forEach((item, i) => Object.assign(item.style, { display: i === 0 ? "block" : "none", width: "100%", height: "100%", visibility: "visible", pointerEvents: "none" }))
    })
    const host = useRef<HTMLDivElement>(null)
    const [count, setCount] = useState(0)
    const [active, setActive] = useState(0)
    const [dark, setDark] = useState(false)
    // A column on portrait tablets ("Compact"), no illustration on phones ("Phone")
    // Instances made before these properties existed get no value: fall back to the defaults
    const responsive = p.responsive !== false, phoneWidth = p.phoneWidth ?? 448, compactWidth = p.compactWidth ?? 1280
    const frame = useRef<HTMLElement>(null)
    const [mode, setMode] = useState<"" | " Compact" | " Phone">("")
    useEffect(() => {
        if (!responsive || !frame.current || typeof ResizeObserver === "undefined") return setMode("")
        const watch = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect
            setMode(width <= phoneWidth ? " Phone" : width < compactWidth && height > width ? " Compact" : "")
        })
        watch.observe(frame.current)
        return () => watch.disconnect()
    }, [responsive, phoneWidth, compactWidth])
    // A Collection List can't switch its items' variant: the slot can hold up to three lists
    // (regular, Compact, Phone variants), and only the one that fits the size shows
    const slides = base
    const [lists, setLists] = useState(false)
    const source = lists ? mode : ""
    const indexRef = useRef(0)
    // Slides placed by hand take the variant that fits (Light / Dark + Compact / Phone);
    // a connected Collection List uses Compact slides / Phone slides instead.
    // Light or dark is read once from each slide's dark marker, before any switch.
    const [darks, setDarks] = useState<boolean[] | null>(null)
    useEffect(() => {
        if (darks || lists || !host.current || base.length < 2) return
        setDarks((Array.from(host.current.children) as HTMLElement[]).map((w) => named(w, p.darkLayer).length > 0))
    }, [base.length, lists, p.darkLayer])
    // Slot entries wrap the Project Slide instance: put the variant on the element that carries it
    const withVariant = (el: any, variant: string): any => {
        if (!isValidElement(el)) return el
        const props: any = el.props
        if (props.variant === undefined && isValidElement(props.children)) return cloneElement(el as any, {}, withVariant(props.children, variant))
        return cloneElement(el as any, { variant })
    }
    const fit = (slide: ReactNode, i: number) => {
        if (slides.length < 2 || !isValidElement(slide)) return slide
        if (!responsive || !mode || !darks || lists) return slide
        return withVariant(slide, (darks[i] ? "Dark" : "Light") + mode)
    }
    const onChange = useRef(p.onChange)
    onChange.current = p.onChange

    useEffect(() => {
        if (isCanvas || typeof window === "undefined" || !host.current) return
        // Several entries that each hold several slides are Collection Lists: one per layout
        const wrappers = Array.from(host.current.children) as HTMLElement[]
        const isLists = wrappers.length > 1 && wrappers.every((w) => named(w, p.headingLayer).length > 1)
        setLists(isLists)
        let items: HTMLElement[]
        if (isLists) {
            const pick = Math.min(mode === " Phone" ? 2 : mode === " Compact" ? 1 : 0, wrappers.length - 1)
            wrappers.forEach((w, i) => (w.style.display = i === pick ? "" : "none"))
            items = findItems(wrappers[pick], 1)
        } else items = findItems(host.current, slides.length)
        if (items.length === 0) return
        setCount(items.length)
        // One memory per slider of the page (its position among the page's sliders)
        const memory = "project-slider:" + window.location.pathname + ":" + Array.from(document.querySelectorAll("section[aria-roledescription=carousel]")).indexOf(host.current.parentElement as HTMLElement)
        let index = 0
        if (p.remember)
            try {
                const saved = Number(window.sessionStorage.getItem(memory))
                if (saved >= 0 && saved < items.length) index = saved
            } catch {}

        // Stack every slide in the same cell; only the active one shows
        const list = items[0].parentElement as HTMLElement
        Object.assign(list.style, { display: "grid", gridTemplate: "minmax(0, 1fr) / minmax(0, 1fr)", width: "100%", height: "100%", willChange: "auto", overflowX: "clip" })
        const show = (item: HTMLElement, on: boolean) => {
            item.style.visibility = on ? "visible" : "hidden"
            item.style.pointerEvents = on ? "" : "none"
            item.setAttribute("aria-hidden", on ? "false" : "true")
            item.setAttribute("aria-roledescription", p.slideLabel)
            if (on) delete item.dataset.slideHidden
            else item.dataset.slideHidden = ""
        }
        items.forEach((item, i) => {
            Object.assign(item.style, { gridArea: "1 / 1", width: "100%", height: "100%" })
            if (p.fullBleed)
                named(item, p.backgroundLayer).forEach((bg) => Object.assign(bg.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", zIndex: "0" }))
            show(item, i === index)
        })
        const isDark = (item: HTMLElement) => named(item, p.darkLayer).length > 0
        const announce = (item: HTMLElement, i: number) => {
            const d = isDark(item)
            setDark(d)
            // Other components (a background, a header) can follow the slide's theme
            ;(window as any).__glitchscapeInvert = d
            window.dispatchEvent(new CustomEvent("glitchscape:theme", { detail: { invert: d } }))
            window.dispatchEvent(new CustomEvent("glitchscape:request"))
            window.dispatchEvent(new CustomEvent("project-slider:change", { detail: { index: i, dark: d } }))
            onChange.current?.(i)
        }
        // Switching to another source (Compact / Phone slides) keeps the current project
        if (indexRef.current > 0 && indexRef.current < items.length) index = indexRef.current
        items.forEach((item, i) => show(item, i === index))
        setActive(index)
        announce(items[index], index)

        let busy = false
        const timers: number[] = []
        const D = p.duration * 1000
        const go = (step: 1 | -1) => {
            if (busy) return
            const from = index
            let to = from + step
            if (to < 0 || to >= items.length) {
                if (!p.loop) return
                to = (to + items.length) % items.length
            }
            busy = true
            index = to
            indexRef.current = to
            setActive(to)
            if (p.remember) try { window.sessionStorage.setItem(memory, String(to)) } catch {}
            const out = items[from], into = items[to]
            const offset = step === 1 ? "-100vw" : "100vw"
            const animations: Animation[] = []
            const play = (el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) => animations.push(el.animate(frames, { fill: "both", ...options }))
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            show(into, true)
            out.style.pointerEvents = "none"
            // Parts that don't animate would otherwise show twice while both slides are up
            const statics = (p.staticLayers || "").split(",").map((n) => n.trim()).filter(Boolean)
            statics.forEach((n) => named(out, n).forEach((el) => { el.style.visibility = "hidden" }))
            statics.forEach((n) => named(into, n).forEach((el) => { el.style.visibility = "" }))
            announce(into, to)
            if (!reduce) {
                if (p.animateBackground) {
                    named(out, p.backgroundLayer).forEach((el) => {
                        play(el, [{ transform: "scale(1)" }, { transform: "scale(1.25)" }], { duration: 1600, easing: VROOM })
                        play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: 400, easing: "ease" })
                    })
                    named(into, p.backgroundLayer).forEach((el) => {
                        play(el, [{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 1600, delay: D, easing: VROOM })
                        play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: D + 400, easing: "ease" })
                    })
                }
                if (p.animateIllustration) {
                    named(out, p.illustrationLayer).forEach((el) => play(el, [{ transform: "translateX(0) scale(1)" }, { transform: `translateX(${offset}) scale(.25)` }], { duration: 800, delay: 800, easing: INVERTED }))
                    named(into, p.illustrationLayer).forEach((el) => play(el, [{ transform: `translateX(calc(${offset} * -1)) scale(.25)` }, { transform: "translateX(0) scale(1)" }], { duration: 800, delay: D, easing: REBOUND }))
                }
                if (p.animateHeading) {
                    named(out, p.headingLayer).forEach((el) => split(el).forEach((shard, i) => play(shard, [{ transform: "rotate(0deg) scale(1)", opacity: 1 }, { opacity: 0, offset: 0.8 }, { transform: "rotate(-90deg) scale(0)", opacity: 0 }], { duration: 400, delay: i * LETTER + 400, easing: INVERTED })))
                    named(into, p.headingLayer).forEach((el) => split(el).forEach((shard, i) => play(shard, [{ transform: "rotate(90deg) scale(0)", opacity: 0 }, { opacity: 0, offset: 0.2 }, { transform: "rotate(0deg) scale(1)", opacity: 1 }], { duration: 400, delay: D + i * LETTER + 400, easing: REBOUND })))
                }
                if (p.animateTexts)
                    p.textLayers.split(",").map((s) => s.trim()).filter(Boolean).forEach((name, k) => {
                        const wait = D * (1.5 + k * 0.05)
                        named(out, name).forEach((el) => {
                            play(el, [{ transform: "translateX(0)" }, { transform: `translateX(${GAP}px)` }], { duration: 800, easing: INVERTED })
                            play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: 600, easing: "ease" })
                        })
                        named(into, name).forEach((el) => {
                            play(el, [{ transform: `translateX(${-GAP}px)` }, { transform: "translateX(0)" }], { duration: 800, delay: wait, easing: REBOUND })
                            play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: wait, easing: "ease" })
                        })
                    })
            }
            timers.push(window.setTimeout(() => show(out, false), reduce ? 0 : D))
            timers.push(window.setTimeout(() => {
                animations.forEach((a) => a.cancel())
                out.style.pointerEvents = ""
                busy = false
            }, reduce ? 0 : D * 1.75 + 800))
        }

        const root = host.current
        const onClick = (e: MouseEvent) => {
            const t = e.target as HTMLElement
            if (p.previousLayer && t.closest(`[data-framer-name="${p.previousLayer}"]`)) { e.preventDefault(); e.stopPropagation(); go(-1) }
            else if (p.nextLayer && t.closest(`[data-framer-name="${p.nextLayer}"]`)) { e.preventDefault(); e.stopPropagation(); go(1) }
        }
        const onKey = (e: KeyboardEvent) => {
            if (!p.keyboard || (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable]")) return
            // Several sliders on a page: the arrows drive the one in the middle of the screen
            const r = root.getBoundingClientRect()
            if (r.bottom < window.innerHeight * 0.25 || r.top > window.innerHeight * 0.75) return
            if (e.key === "ArrowLeft") go(-1)
            if (e.key === "ArrowRight") go(1)
        }
        let touch = 0
        const onTouchStart = (e: TouchEvent) => { touch = e.changedTouches[0].clientX }
        const onTouchEnd = (e: TouchEvent) => {
            if (!p.swipe) return
            const delta = touch - e.changedTouches[0].clientX
            if (delta < -120) go(-1)
            else if (delta > 120) go(1)
        }
        // Outside controls can drive it too: dispatch "project-slider:go" with { step: 1 | -1 }
        const onGo = (e: Event) => go(((e as CustomEvent).detail?.step === -1 ? -1 : 1) as 1 | -1)
        root.addEventListener("click", onClick, true)
        window.addEventListener("keydown", onKey)
        window.addEventListener("project-slider:go", onGo)
        root.addEventListener("touchstart", onTouchStart, { passive: true })
        root.addEventListener("touchend", onTouchEnd, { passive: true })
        return () => {
            timers.forEach((t) => window.clearTimeout(t))
            // Leave the slides as found, so another source (or a re-init) starts clean
            items.forEach((item) => {
                item.style.visibility = ""
                item.style.pointerEvents = ""
                item.removeAttribute("aria-hidden")
                item.removeAttribute("aria-roledescription")
                delete item.dataset.slideHidden
            })
            root.removeEventListener("click", onClick, true)
            window.removeEventListener("keydown", onKey)
            window.removeEventListener("project-slider:go", onGo)
            root.removeEventListener("touchstart", onTouchStart)
            root.removeEventListener("touchend", onTouchEnd)
            ;(window as any).__glitchscapeInvert = false
            window.dispatchEvent(new CustomEvent("glitchscape:theme", { detail: { invert: false } }))
        }
    }, [isCanvas, slides.length, mode, p.backgroundLayer, p.illustrationLayer, p.headingLayer, p.textLayers, p.previousLayer, p.nextLayer, p.darkLayer, p.staticLayers, p.duration, p.loop, p.keyboard, p.swipe, p.fullBleed, p.remember, p.animateBackground, p.animateIllustration, p.animateHeading, p.animateTexts, p.slideLabel])

    const dotsPlace: CSSProperties =
        p.dotsPosition === "top-left" ? { top: p.dotsInset, left: p.dotsInset } : p.dotsPosition === "bottom-center" ? { bottom: p.dotsInset, left: "50%", transform: "translateX(-50%)" } : { top: p.dotsInset, right: p.dotsInset }
    const color = dark ? p.dotDarkColor : p.dotColor
    const total = isCanvas ? Math.max(slides.length, 3) : count
    // Slides placed by hand, on the canvas: only the first one, right away (no effect needed)
    const canvasRow = isCanvas && slides.length > 1

    if (slides.length === 0)
        return (
            <div style={{ ...p.style, position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed rgba(76,74,75,.4)", borderRadius: 16, color: "#4C4A4B", font: "500 14px/1.4 Rubik, sans-serif", textAlign: "center", padding: 24 }}>
                Connect a Collection List of Project Slides to “Slides” — or add a few slides by hand.
            </div>
        )
    return (
        <section ref={frame as any} aria-roledescription="carousel" aria-label={p.ariaLabel} style={{ ...p.style, position: "relative", width: "100%", height: "100%", overflow: isCanvas ? "visible" : undefined }}>
            {/* Slides placed by hand keep the size and place they were drawn at on the canvas: they fill the slider instead */}
            <style>{`.project-slider-host > div > * { position: relative !important; left: 0 !important; top: 0 !important; right: auto !important; bottom: auto !important; width: 100% !important; height: 100% !important; }`}</style>
            <div ref={host} className="project-slider-host" style={canvasRow ? { position: "relative", width: "100%", height: "100%", overflow: "hidden" } : { position: "relative", width: "100%", height: "100%", display: "grid", gridTemplate: "minmax(0, 1fr) / minmax(0, 1fr)" }}>
                {slides.map((slide, i) => (
                    <div key={i} style={canvasRow ? { display: i === 0 ? "block" : "none", width: "100%", height: "100%", pointerEvents: "none" } : { gridArea: "1 / 1", width: "100%", height: "100%" }}>
                        {fit(slide, i)}
                    </div>
                ))}
            </div>
            {p.dots && total > 1 && (
                <div role="tablist" style={{ position: "absolute", zIndex: 3, ...dotsPlace, width: p.dotsWidth, height: p.dotHeight, display: "flex", gap: 8 }}>
                    {Array.from({ length: total }).map((_, i) => (
                        <div key={i} role="tab" aria-selected={i === active} style={{ flex: i === active ? 4 : 1, borderRadius: p.dotHeight / 2, background: color, opacity: i === active ? 1 : 0.3, transition: `flex 3.2s ${VROOM}, opacity 3.2s ${VROOM}, background-color .8s ease` }} />
                    ))}
                </div>
            )}
        </section>
    )
}

ProjectSlider.displayName = "Project Slider"

addPropertyControls(ProjectSlider, {
    slides: { type: ControlType.Array, title: "Slides", control: { type: ControlType.ComponentInstance }, description: "Add Project Slides one by one, or connect a Collection List of Project Slides. For a responsive CMS slider, connect up to three lists: regular, Compact, Phone variants." },
    duration: { type: ControlType.Number, title: "Duration", min: 0.5, max: 4, step: 0.1, unit: "s", defaultValue: 2 },
    loop: { type: ControlType.Boolean, title: "Loop", defaultValue: true },
    keyboard: { type: ControlType.Boolean, title: "Arrow keys", defaultValue: true },
    swipe: { type: ControlType.Boolean, title: "Swipe", defaultValue: true },
    remember: { type: ControlType.Boolean, title: "Remember", defaultValue: true, description: "Come back to the last slide seen during the visit." },
    animateBackground: { type: ControlType.Boolean, title: "Background", defaultValue: true, enabledTitle: "Scale", disabledTitle: "Off" },
    animateIllustration: { type: ControlType.Boolean, title: "Illustration", defaultValue: true, enabledTitle: "Across", disabledTitle: "Off" },
    animateHeading: { type: ControlType.Boolean, title: "Heading", defaultValue: true, enabledTitle: "Wheel", disabledTitle: "Off" },
    animateTexts: { type: ControlType.Boolean, title: "Texts", defaultValue: true, enabledTitle: "Slide", disabledTitle: "Off" },
    fullBleed: { type: ControlType.Boolean, title: "Full-bleed bg", defaultValue: false, description: "Stretch each slide's background over the whole viewport." },
    dots: { type: ControlType.Boolean, title: "Dots", defaultValue: true },
    dotsPosition: { type: ControlType.Enum, title: "Dots at", options: ["top-right", "top-left", "bottom-center"], optionTitles: ["Top right", "Top left", "Bottom"], defaultValue: "top-right", hidden: (q: any) => !q.dots },
    dotsWidth: { type: ControlType.Number, title: "Dots width", min: 40, max: 600, unit: "px", defaultValue: 240, hidden: (q: any) => !q.dots },
    dotsInset: { type: ControlType.Number, title: "Dots inset", min: 0, max: 200, unit: "px", defaultValue: 32, hidden: (q: any) => !q.dots },
    dotHeight: { type: ControlType.Number, title: "Dot height", min: 2, max: 24, unit: "px", defaultValue: 8, hidden: (q: any) => !q.dots },
    dotColor: { type: ControlType.Color, title: "Dot", defaultValue: "rgb(76, 74, 75)", hidden: (q: any) => !q.dots },
    dotDarkColor: { type: ControlType.Color, title: "Dot (dark)", defaultValue: "rgb(247, 244, 244)", hidden: (q: any) => !q.dots },
    ariaLabel: { type: ControlType.String, title: "Label", defaultValue: "Selected projects", description: "Read by screen readers — translatable." },
    slideLabel: { type: ControlType.String, title: "Slide label", defaultValue: "project" },
    backgroundLayer: { type: ControlType.String, title: "Background layer", defaultValue: "Background" },
    illustrationLayer: { type: ControlType.String, title: "Illustration layer", defaultValue: "Illustration" },
    headingLayer: { type: ControlType.String, title: "Heading layer", defaultValue: "Heading" },
    textLayers: { type: ControlType.String, title: "Text layers", defaultValue: "Summary, Date, Type" },
    previousLayer: { type: ControlType.String, title: "Previous layer", defaultValue: "Previous" },
    nextLayer: { type: ControlType.String, title: "Next layer", defaultValue: "Next" },
    staticLayers: { type: ControlType.String, title: "Static layers", defaultValue: "Actions", description: "Layers that don't animate (e.g. the buttons): the outgoing slide hides them at once so they never show twice." },
    responsive: { type: ControlType.Boolean, title: "Responsive", defaultValue: true, description: "Slides placed by hand switch to their Compact variant on portrait tablets and to Phone on phones." },
    phoneWidth: { type: ControlType.Number, title: "Phone up to", min: 200, max: 800, unit: "px", defaultValue: 448, hidden: (q: any) => !q.responsive },
    compactWidth: { type: ControlType.Number, title: "Compact under", min: 400, max: 2000, unit: "px", defaultValue: 1280, description: "…when the slider is taller than wide.", hidden: (q: any) => !q.responsive },
    darkLayer: { type: ControlType.String, title: "Dark marker", defaultValue: "Dark", description: "A layer present only on dark slides (e.g. shown by the Project Slide's Dark variant)." },
    onChange: { type: ControlType.EventHandler, title: "On change" },
})
