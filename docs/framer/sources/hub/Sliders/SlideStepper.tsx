import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface SlideStepperProps {
    /** List layer — Name of the collection list to drive. Its items stack and show one at a time; this component draws the dots. */
    listLayer: string
    previousLayer: string
    nextLayer: string
    backgroundLayer: string
    illustrationLayer: string
    headingLayer: string
    slideLayers: string
    /** Full-bleed bg — Stretch each item's background layer over the whole viewport. */
    fullBleed: boolean
    /** Static layers — Layers that don't animate: the outgoing item hides them at once. */
    staticLayers: string
    /** Theme layer — A (hidden) text in each item; when it reads the dark value, the page theme inverts. */
    themeLayer: string
    darkValue: string
    duration: number
    loop: boolean
    keyboard: boolean
    swipe: boolean
    dots: boolean
    dotColor: string
    dotDarkColor: string
    dotHeight: number
    dotGap: number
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

/**
 * Slide Stepper — turns a CMS collection list into a one-at-a-time slideshow.
 *
 * A project carousel driving a native (CMS) list: one item
 * shows at a time, and switching plays the site's choreography on named layers —
 * the background scales up, the illustration flies across, the heading turns letter
 * by letter like a wheel, the texts slide. Also: arrows, keyboard, swipe, dots,
 * per-item dark theme, and the last item opened is remembered for the session.
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function SlideStepper(props: SlideStepperProps) {
    const p = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const root = useRef<HTMLDivElement>(null)
    const [count, setCount] = useState(isCanvas ? 6 : 0)
    const [active, setActive] = useState(0)
    const [dark, setDark] = useState(false)
    const memory = `slide-stepper:${p.listLayer}`
    // Bumped whenever the list's items change (e.g. a CMS filter): the stepper sets itself up again
    const [revision, setRevision] = useState(0)
    const seenRevision = useRef(0)

    useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        const list = document.querySelector(`[data-framer-name="${p.listLayer}"]`) as HTMLElement | null
        if (!list) return
        const signature = (el: HTMLElement | null) => (el ? Array.from(el.children).map((c) => (c as HTMLElement).textContent?.slice(0, 40) || "").join("|") : "")
        let last = signature(list)
        const check = () => {
            const current = document.querySelector(`[data-framer-name="${p.listLayer}"]`) as HTMLElement | null
            const next = signature(current)
            if (next !== last) {
                last = next
                setRevision((r) => r + 1)
            }
        }
        // The list itself may be replaced: watch its parent as well as its children
        const observer = new MutationObserver(check)
        observer.observe(list.parentElement || list, { childList: true, subtree: true })
        return () => observer.disconnect()
    }, [isCanvas, p.listLayer, revision])

    useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        const list = document.querySelector(`[data-framer-name="${p.listLayer}"]`) as HTMLElement | null
        if (!list) return
        const items = Array.from(list.children).filter((c) => (c as HTMLElement).offsetHeight > 0 || c.children.length > 0) as HTMLElement[]
        if (items.length === 0) return
        setCount(items.length)
        let index = 0
        // A changed list (filter) starts on its first item; a fresh visit resumes where it was left
        const changed = revision !== seenRevision.current
        seenRevision.current = revision
        if (!changed) {
            try {
                const saved = Number(window.sessionStorage.getItem(memory))
                if (saved >= 0 && saved < items.length) index = saved
            } catch {}
        }

        // Stack every item in the same cell; only the active one is visible
        // Framer leaves a will-change on the list, which would trap the fixed backgrounds
        list.style.willChange = "auto"
        list.style.display = "grid"
        // Clip the flying illustrations sideways; let a tall item spill downwards
        list.style.overflowX = "clip"
        list.style.overflowY = "visible"
        list.style.gridTemplate = "1fr / 1fr"
        // The background layer of every item covers the whole viewport, under the header
        if (p.fullBleed)
            items.forEach((item) =>
                named(item, p.backgroundLayer).forEach((bg) => {
                    Object.assign(bg.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", zIndex: "0" })
                })
            )
        items.forEach((item, i) => {
            item.style.gridArea = "1 / 1"
            item.style.width = "100%"
            item.style.height = "100%"
            show(item, i === index)
        })
        function show(item: HTMLElement, on: boolean) {
            item.style.visibility = on ? "visible" : "hidden"
            item.style.pointerEvents = on ? "" : "none"
            item.setAttribute("aria-hidden", on ? "false" : "true")
            if (on) delete item.dataset.slideHidden
            else item.dataset.slideHidden = ""
        }
        // Dark when the item holds the theme layer reading the dark value — or an empty
        // one (a layer only made visible on dark items)
        const isDark = (item: HTMLElement) =>
            named(item, p.themeLayer).some((t) => {
                const value = (t.textContent || "").trim().toUpperCase()
                return value === "" || value === p.darkValue.toUpperCase()
            })
        const announce = (item: HTMLElement) => {
            const d = isDark(item)
            setDark(d)
            ;(window as any).__glitchscapeInvert = d
            window.dispatchEvent(new CustomEvent("glitchscape:theme", { detail: { invert: d } }))
            // The scene cue of the shown item speaks again (hidden ones stay quiet)
            window.dispatchEvent(new CustomEvent("glitchscape:request"))
        }
        setActive(index)
        announce(items[index])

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
            setActive(to)
            try { window.sessionStorage.setItem(memory, String(to)) } catch {}
            const out = items[from], into = items[to]
            const offset = step === 1 ? "-100vw" : "100vw"
            const animations: Animation[] = []
            const play = (el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) => animations.push(el.animate(frames, { fill: "both", ...options }))
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches

            into.style.pointerEvents = "none"
            show(into, true)
            into.style.pointerEvents = ""
            out.style.pointerEvents = "none"
            // Parts that don't animate would otherwise show twice while both slides are up
            const statics = (p.staticLayers || "").split(",").map((n) => n.trim()).filter(Boolean)
            statics.forEach((n) => named(out, n).forEach((el) => { el.style.visibility = "hidden" }))
            statics.forEach((n) => named(into, n).forEach((el) => { el.style.visibility = "" }))
            announce(into)

            if (!reduce) {
                // Background — scale-up
                named(out, p.backgroundLayer).forEach((el) => {
                    play(el, [{ transform: "scale(1)" }, { transform: "scale(1.25)" }], { duration: 1600, easing: VROOM })
                    play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: 400, easing: "ease" })
                })
                named(into, p.backgroundLayer).forEach((el) => {
                    play(el, [{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 1600, delay: D, easing: VROOM })
                    play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: D + 400, easing: "ease" })
                })
                // Illustration — across
                named(out, p.illustrationLayer).forEach((el) => play(el, [{ transform: "translateX(0) scale(1)" }, { transform: `translateX(${offset}) scale(.25)` }], { duration: 800, delay: 800, easing: INVERTED }))
                named(into, p.illustrationLayer).forEach((el) => play(el, [{ transform: `translateX(calc(${offset} * -1)) scale(.25)` }, { transform: "translateX(0) scale(1)" }], { duration: 800, delay: D, easing: REBOUND }))
                // Heading — wheel, letter by letter
                named(out, p.headingLayer).forEach((el) => split(el).forEach((shard, i) => play(shard, [{ transform: "rotate(0deg) scale(1)", opacity: 1 }, { opacity: 0, offset: 0.8 }, { transform: "rotate(-90deg) scale(0)", opacity: 0 }], { duration: 400, delay: i * LETTER + 400, easing: INVERTED })))
                named(into, p.headingLayer).forEach((el) => split(el).forEach((shard, i) => play(shard, [{ transform: "rotate(90deg) scale(0)", opacity: 0 }, { opacity: 0, offset: 0.2 }, { transform: "rotate(0deg) scale(1)", opacity: 1 }], { duration: 400, delay: D + i * LETTER + 400, easing: REBOUND })))
                // Texts — slide right, each one a little later
                p.slideLayers.split(",").map((s) => s.trim()).filter(Boolean).forEach((name, k) => {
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
            const end = reduce ? 0 : D * 1.75 + 800
            // Hide the old item once its parts are gone, then clean everything up
            timers.push(window.setTimeout(() => show(out, false), reduce ? 0 : D))
            timers.push(window.setTimeout(() => {
                animations.forEach((a) => a.cancel())
                out.style.pointerEvents = ""
                busy = false
            }, end))
        }

        const onClick = (e: MouseEvent) => {
            const t = e.target as HTMLElement
            if (p.previousLayer && t.closest(`[data-framer-name="${p.previousLayer}"]`)) { e.preventDefault(); e.stopPropagation(); go(-1) }
            else if (p.nextLayer && t.closest(`[data-framer-name="${p.nextLayer}"]`)) { e.preventDefault(); e.stopPropagation(); go(1) }
        }
        const onKey = (e: KeyboardEvent) => {
            if (!p.keyboard || (e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable]")) return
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
        list.addEventListener("click", onClick, true)
        window.addEventListener("keydown", onKey)
        list.addEventListener("touchstart", onTouchStart, { passive: true })
        list.addEventListener("touchend", onTouchEnd, { passive: true })
        return () => {
            timers.forEach((t) => window.clearTimeout(t))
            list.removeEventListener("click", onClick, true)
            window.removeEventListener("keydown", onKey)
            list.removeEventListener("touchstart", onTouchStart)
            list.removeEventListener("touchend", onTouchEnd)
            ;(window as any).__glitchscapeInvert = false
            window.dispatchEvent(new CustomEvent("glitchscape:theme", { detail: { invert: false } }))
        }
    }, [isCanvas, revision, p.listLayer, p.previousLayer, p.nextLayer, p.backgroundLayer, p.illustrationLayer, p.headingLayer, p.slideLayers, p.themeLayer, p.darkValue, p.fullBleed, p.staticLayers, p.duration, p.loop, p.keyboard, p.swipe])

    // Dots follow the resolved theme (the background may invert it at night)
    const [sceneDark, setSceneDark] = useState(false)
    useEffect(() => {
        if (isCanvas || typeof document === "undefined") return
        const read = () => setSceneDark(document.body.dataset.sceneTheme === "dark")
        read()
        const observer = new MutationObserver(read)
        observer.observe(document.body, { attributes: true, attributeFilter: ["data-scene-theme"] })
        return () => observer.disconnect()
    }, [isCanvas])
    const color = (isCanvas ? false : sceneDark) ? p.dotDarkColor : p.dotColor
    void dark

    return (
        <div ref={root} role="tablist" aria-label="Slides" style={{ ...p.style, position: "relative", width: "100%", height: p.dotHeight, display: p.dots ? "flex" : "none", gap: p.dotGap, alignItems: "stretch" }}>
            {Array.from({ length: count }).map((_, i) => (
                <div
                    key={i}
                    role="tab"
                    aria-selected={i === active}
                    style={{ flex: i === active ? 4 : 1, borderRadius: p.dotHeight / 2, background: color, opacity: i === active ? 1 : 0.3, transition: `flex 3.2s ${VROOM}, opacity 3.2s ${VROOM}, background-color .8s ease` }}
                />
            ))}
        </div>
    )
}

SlideStepper.displayName = "Slide Stepper"

addPropertyControls(SlideStepper, {
    listLayer: { type: ControlType.String, title: "List layer", defaultValue: "Projects", description: "Name of the collection list to drive. Its items stack and show one at a time; this component draws the dots." },
    previousLayer: { type: ControlType.String, title: "Previous", defaultValue: "Previous" },
    nextLayer: { type: ControlType.String, title: "Next", defaultValue: "Next" },
    backgroundLayer: { type: ControlType.String, title: "Background", defaultValue: "Background" },
    illustrationLayer: { type: ControlType.String, title: "Illustration", defaultValue: "Illustration" },
    headingLayer: { type: ControlType.String, title: "Heading", defaultValue: "Heading" },
    staticLayers: { type: ControlType.String, title: "Static layers", defaultValue: "Actions", description: "Layers that don't animate: the outgoing item hides them at once." },
    fullBleed: { type: ControlType.Boolean, title: "Full-bleed bg", defaultValue: true, description: "Stretch each item's background layer over the whole viewport." },
    slideLayers: { type: ControlType.String, title: "Sliding", defaultValue: "Summary text, Date, Type" },
    themeLayer: { type: ControlType.String, title: "Theme layer", defaultValue: "Theme", description: "A (hidden) text in each item; when it reads the dark value, the page theme inverts." },
    darkValue: { type: ControlType.String, title: "Dark value", defaultValue: "DARK" },
    duration: { type: ControlType.Number, title: "Duration", min: 0.5, max: 4, step: 0.1, unit: "s", defaultValue: 2 },
    loop: { type: ControlType.Boolean, title: "Loop", defaultValue: true },
    keyboard: { type: ControlType.Boolean, title: "Arrow keys", defaultValue: true },
    swipe: { type: ControlType.Boolean, title: "Swipe", defaultValue: true },
    dots: { type: ControlType.Boolean, title: "Dots", defaultValue: true },
    dotColor: { type: ControlType.Color, title: "Dot", defaultValue: "rgb(76, 74, 75)", hidden: (q: any) => !q.dots },
    dotDarkColor: { type: ControlType.Color, title: "Dot (dark)", defaultValue: "rgb(247, 244, 244)", hidden: (q: any) => !q.dots },
    dotHeight: { type: ControlType.Number, title: "Dot height", min: 2, max: 24, step: 1, unit: "px", defaultValue: 8, hidden: (q: any) => !q.dots },
    dotGap: { type: ControlType.Number, title: "Dot gap", min: 0, max: 24, step: 1, unit: "px", defaultValue: 8, hidden: (q: any) => !q.dots },
})
