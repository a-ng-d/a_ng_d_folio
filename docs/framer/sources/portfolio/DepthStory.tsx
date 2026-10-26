import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface DepthStoryProps {
    /** Perspective — How deep the lines travel. Sections are the siblings of this component; the first child of each section is its stage (make it sticky, 100vh). */
    perspective: number
    lineDepths: string
    rewindLayer: string
    rewindDuration: number
    style?: CSSProperties
}

const map = (v: number, a: number, b: number, c: number, d: number) => c + ((v - a) * (d - c)) / (b - a || 1)
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
const easeInOutQuart = (x: number) => (x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2)

// "Title: 0.1, Summary: 0.2, Mission 2: 0.9 100" → { Title: [0.1, 0], … }
function parseDepths(text: string) {
    const out: Record<string, [number, number]> = {}
    text.split(",").forEach((entry) => {
        const [name, value] = entry.split(":")
        if (!name || !value) return
        const [factor, shift] = value.trim().split(/\s+/).map(Number)
        out[name.trim()] = [isFinite(factor) ? factor : 1, isFinite(shift) ? shift : 0]
    })
    return out
}

/**
 * Depth Story — turns a stack of sections into a scroll-driven 3D fly-through.
 *
 * The content stays native:
 * put this component inside a stack of sections (the "story"); every section holds
 * one sticky "stage", and every line of the stage flies from the depth of the
 * screen towards the reader while its section scrolls by.
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function DepthStory(props: DepthStoryProps) {
    const { perspective, lineDepths, rewindLayer, rewindDuration, style } = props
    const root = useRef<HTMLDivElement>(null)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    useEffect(() => {
        if (isCanvas || typeof window === "undefined" || !root.current) return
        // The story is the closest ancestor that holds sections next to this component
        let story: HTMLElement | null = root.current.parentElement
        while (story && story.parentElement && story.children.length < 2) story = story.parentElement
        if (!story) return
        // Clip sideways only: a hidden overflow would stop the stages from sticking
        story.style.overflowX = "clip"
        story.style.overflowY = "visible"
        const self = Array.from(story.children).find((c) => c.contains(root.current))
        const sections = Array.from(story.children).filter((c) => c !== self) as HTMLElement[]
        const depths = parseDepths(lineDepths)
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const stages = sections.map((s) => (s.firstElementChild as HTMLElement) || s)
        // Framer re-renders its own inline transforms, so the depth lives in a stylesheet
        // fed by custom properties that React never touches
        let sheet = document.getElementById("depth-story") as HTMLStyleElement | null
        if (!sheet) {
            sheet = document.createElement("style")
            sheet.id = "depth-story"
            sheet.textContent = `[data-depth-stage] { transform-style: preserve-3d; opacity: var(--depth-stage, 1) !important; pointer-events: none !important }
[data-depth-line] { pointer-events: var(--depth-events, auto); transform: perspective(var(--depth-p)) translate3d(0, var(--depth-y), var(--depth-z)) !important; opacity: var(--depth-o, 1) !important; backface-visibility: hidden; transform-style: preserve-3d; will-change: transform, opacity }`
            document.head.appendChild(sheet)
        }
        stages.forEach((stage) => {
            stage.setAttribute("data-depth-stage", "")
            Array.from(stage.children).forEach((line) => line.setAttribute("data-depth-line", ""))
        })

        let frame = 0
        const render = () => {
            const top = story!.getBoundingClientRect().top
            const progress = -top
            let offset = 0
            sections.forEach((section, index) => {
                const height = section.offsetHeight
                const start = offset, end = offset + height
                offset = end
                const stage = stages[index]
                const active = (progress >= start && progress < end) || (index === 0 && progress < 0)
                stage.style.setProperty("--depth-stage", active ? "1" : "0")
                // Lines sit behind the stage plane in 3D: only they take the pointer
                stage.style.setProperty("--depth-events", active ? "auto" : "none")
                if (!active) return
                const last = index === sections.length - 1
                const translation = progress < 0 ? 0 : map(progress, start, end, index === 0 ? 0 : -perspective, perspective)
                const opacity = index !== 0 && progress < start + height / 2 ? clamp(map(progress, start, start + height / 2, 0, 1), 0, 1) : 1
                Array.from(stage.children).forEach((line) => {
                    const el = line as HTMLElement
                    const [factor, shift] = depths[el.dataset.framerName || ""] || [1, 0]
                    const z = reduce ? 0 : last ? Math.min(translation, 0) : translation
                    el.style.setProperty("--depth-p", `${perspective * factor}vh`)
                    el.style.setProperty("--depth-y", `${shift}%`)
                    el.style.setProperty("--depth-z", `${z}vh`)
                    el.style.setProperty("--depth-o", String(index === 0 ? 1 : opacity))
                })
            })
        }
        const onScroll = () => {
            window.cancelAnimationFrame(frame)
            frame = window.requestAnimationFrame(render)
        }

        // Rewind: an element named like `rewindLayer` scrolls back to the start of the story
        let rewinding = 0
        const onClick = (e: MouseEvent) => {
            const target = (e.target as HTMLElement).closest(`[data-framer-name="${rewindLayer}"]`)
            if (!target || !story!.contains(target)) return
            e.preventDefault()
            const from = window.scrollY, to = window.scrollY + story!.getBoundingClientRect().top
            const begin = performance.now(), duration = rewindDuration * 1000
            const step = (now: number) => {
                const t = clamp((now - begin) / duration, 0, 1)
                window.scrollTo(0, from + (to - from) * easeInOutQuart(t))
                if (t < 1) rewinding = window.requestAnimationFrame(step)
            }
            window.cancelAnimationFrame(rewinding)
            rewinding = window.requestAnimationFrame(step)
        }

        render()
        window.addEventListener("scroll", onScroll, { passive: true })
        window.addEventListener("resize", onScroll)
        story.addEventListener("click", onClick, true)
        return () => {
            window.cancelAnimationFrame(frame)
            window.cancelAnimationFrame(rewinding)
            window.removeEventListener("scroll", onScroll)
            window.removeEventListener("resize", onScroll)
            story!.removeEventListener("click", onClick, true)
        }
    }, [isCanvas, perspective, lineDepths, rewindLayer, rewindDuration])

    if (isCanvas)
        return <div ref={root} style={{ ...style, position: "relative", padding: "6px 12px", borderRadius: 999, background: "rgba(76,74,75,.85)", color: "#f7f4f4", font: "500 12px/1.2 Rubik, sans-serif", width: "max-content" }}>Depth Story</div>
    return <div ref={root} style={{ ...style, position: "relative", width: 0, height: 0 }} />
}

DepthStory.displayName = "Depth Story"

addPropertyControls(DepthStory, {
    perspective: { type: ControlType.Number, title: "Perspective", min: 50, max: 600, step: 10, unit: "vh", defaultValue: 300, description: "How deep the lines travel. Sections are the siblings of this component; the first child of each section is its stage (make it sticky, 100vh)." },
    lineDepths: {
        type: ControlType.String,
        title: "Line depths",
        displayTextArea: true,
        defaultValue: "Title: 0.1, Summary: 0.2, Mission 1: 0.8, Mission 2: 0.9 100, Mission 3: 1 200",
        description: "Layer name: perspective factor and optional vertical shift in %. Unlisted layers use 1.",
    },
    rewindLayer: { type: ControlType.String, title: "Rewind layer", defaultValue: "Rewind" },
    rewindDuration: { type: ControlType.Number, title: "Rewind time", min: 0.5, max: 10, step: 0.5, unit: "s", defaultValue: 3 },
})
