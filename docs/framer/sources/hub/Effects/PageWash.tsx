import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface PageWashProps {
    color: string
    from: number
    duration: number
    /** Back layer — Clicking a layer with this name goes back to the previous page, when there is one. */
    backLayer: string
    /** Push between — Pages whose path starts with this slide in sideways from one another. */
    pushPrefix: string
    previousLayer: string
    nextLayer: string
    pushLayers: string
    /** Loop list — A (hidden) CMS list of every page in order, each item holding a text layer named Slug: previous/next follow its order and loop round at the ends. */
    ringLayer: string
    /** Sweep — a band of the wash colour crossing the screen from the side the new page comes from. */
    sweep: boolean
    /**
     * Directions — one rule per line, `from > to = side`, first match wins. `from`/`to` are paths,
     * `*` matches anything and `/path/*` any page under it; `side` is left, right, top or bottom:
     * the edge the new page comes from. A locale prefix (/fr) is ignored.
     */
    directions: string
    style?: CSSProperties
}

type Side = "left" | "right" | "top" | "bottom"

/** The default rules, after the site's own table: the new page comes from this side. */
const DIRECTIONS = [
    "/ > /_core = left",
    "/_core > / = right",
    "/ > /_lab = right",
    "/_lab > / = left",
    "/ > /_work = bottom",
    "/_work > / = top",
    "/_work > /_work/* = bottom",
    "/_work/* > /_work = top",
    "/_work/* > / = top",
    "/ > /_short = right",
    "/_short > / = left",
    "/ > /_contact = left",
    "/_contact > / = right",
    "/_universe > * = bottom",
    "* > /_universe = top",
    "* > /_attribution = top",
    "/_attribution > * = bottom",
    "* > * = top",
].join("\n")

/** The path without its locale prefix (e.g. /fr/_work → /_work). */
const bare = (path: string) => path.replace(/^\/[a-z]{2}(-[A-Za-z]{2})?(?=\/|$)/, "") || "/"

/** Whether a path matches a rule pattern: exact, `*`, or `/prefix/*`. */
const matches = (pattern: string, path: string) =>
    pattern === "*" || pattern === path || (pattern.endsWith("/*") && path.startsWith(pattern.slice(0, -1)) && path.length > pattern.length - 1)

/** The side the new page comes from, according to the rules (top when none matches). */
export function sideOf(rules: string, from: string, to: string): Side {
    for (const line of rules.split("\n")) {
        const m = line.match(/^\s*(\S+)\s*>\s*(\S+)\s*=\s*(left|right|top|bottom)\s*$/)
        if (m && matches(m[1], bare(from)) && matches(m[2], bare(to))) return m[3] as Side
    }
    return "top"
}

/**
 * The navigation memory kept for the session: a page using another layout template mounts its
 * own Page Wash, which reads here where the visitor came from (for the back layer) and whether a
 * navigation has just happened (to finish the veil the previous instance started).
 */
const MEMORY = "page-wash"
type Memory = { path: string; previous: string; at: number }
const recall = (): Memory | null => {
    try { return JSON.parse(window.sessionStorage.getItem(MEMORY) || "null") } catch { return null }
}
const remember = (memory: Memory) => {
    try { window.sessionStorage.setItem(MEMORY, JSON.stringify(memory)) } catch {}
}

/** Plays one sweep: a wide band of `color` that enters from `side` and leaves by the opposite edge. */
function playSweep(color: string, side: Side, duration: number) {
    const horizontal = side === "left" || side === "right"
    const band = document.createElement("div")
    const angle = { left: 90, right: 270, top: 180, bottom: 0 }[side]
    band.setAttribute("aria-hidden", "true")
    Object.assign(band.style, {
        position: "fixed", zIndex: "41", pointerEvents: "none",
        left: horizontal ? "-100vw" : "0", top: horizontal ? "0" : "-100vh",
        width: horizontal ? "300vw" : "100vw", height: horizontal ? "100vh" : "300vh",
        background: `linear-gradient(${angle}deg, transparent 0%, ${color} 40%, ${color} 50%, transparent 66%)`,
    })
    document.body.appendChild(band)
    const travel = horizontal ? "vw" : "vh"
    const start = side === "left" || side === "top" ? -100 : 100
    const axis = horizontal ? "X" : "Y"
    const run = band.animate([{ transform: `translate${axis}(${start}${travel})` }, { transform: `translate${axis}(${-start}${travel})` }], { duration: duration * 1000, easing: "cubic-bezier(.86, .12, .12, .86)" })
    run.onfinish = () => band.remove()
}

/**
 * Page Wash — a veil that clears on every page change.
 *
 * The incoming page starts behind a translucent white veil that clears while a band of the
 * same colour sweeps across the screen, from the side the new page comes from (see Directions).
 * Put it in the layout template; it reacts to every client-side navigation.
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function PageWash(props: PageWashProps) {
    const { color, from, duration, backLayer, pushPrefix, previousLayer, nextLayer, pushLayers, ringLayer, sweep = true, directions = DIRECTIONS, style } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const [opacity, setOpacity] = useState(0)
    const [animate, setAnimate] = useState(false)
    const last = useRef("")

    useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        last.current = window.location.pathname
        let previous = ""
        let direction = ""
        let frame = 0
        // Mounted by a page on another layout template: pick up the navigation where the previous
        // instance left it
        const memory = recall()
        const playVeil = () => {
            setAnimate(false)
            setOpacity(from)
            frame = window.requestAnimationFrame(() => {
                frame = window.requestAnimationFrame(() => {
                    setAnimate(true)
                    setOpacity(0)
                })
            })
        }
        if (memory) {
            const recent = Date.now() - memory.at < 1500
            if (memory.path === last.current) {
                previous = memory.previous
                if (recent) playVeil()
            } else {
                previous = memory.path
                if (recent) {
                    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
                    if (sweep && !still) playSweep(color, sideOf(directions, memory.path, last.current), duration)
                    playVeil()
                }
            }
        }
        remember({ path: last.current, previous, at: memory && memory.path !== last.current ? Date.now() : memory?.at || 0 })
        const check = () => {
            const path = window.location.pathname
            if (path !== last.current) {
                previous = last.current
                last.current = path
                remember({ path, previous, at: Date.now() })
                // The cleaning sweep: from the side the new page comes from (project to project: the
                // side of the neighbour), unless the visitor prefers less motion
                const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
                // Between neighbours (previous / next) the pages push sideways instead of sweeping
                if (sweep && !still && !direction) playSweep(color, sideOf(directions, previous, path), duration)
                // Between two pages of the same kind (project → project), push the new one
                // in sideways
                if (pushPrefix && previous.startsWith(pushPrefix) && path.startsWith(pushPrefix) && direction) {
                    const offset = direction === "next" ? "100%" : "-100%"
                    // The new project starts at its top, like any page (the router keeps the
                    // scroll position on this kind of navigation)
                    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
                    window.requestAnimationFrame(() => {
                        window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
                        pushLayers.split(",").map((n) => n.trim()).filter(Boolean).forEach((n) =>
                            document.querySelectorAll(`[data-framer-name="${n}"]`).forEach((el) =>
                                (el as HTMLElement).animate([{ transform: `translateX(${offset})` }, { transform: "translateX(0)" }], { duration: duration * 1000, easing: "cubic-bezier(.86, .12, .12, .86)" })
                            )
                        )
                    })
                }
                direction = ""
                // Jump to the veil, then let it clear
                playVeil()
            }
        }
        // A layer named `backLayer` (e.g. the close button of a menu page) returns to
        // the page the visitor came from instead of following its own link
        const onClick = (e: MouseEvent) => {
            const t = e.target as HTMLElement
            if (previousLayer && t.closest?.(`[data-framer-name="${previousLayer}"]`)) direction = "previous"
            else if (nextLayer && t.closest?.(`[data-framer-name="${nextLayer}"]`)) direction = "next"
            // At either end of the list the CMS has no neighbour: loop round
            const anchor = direction ? (t.closest?.("a") as HTMLAnchorElement | null) : null
            if (anchor && ringLayer) {
                // The loop list shows every slug in order (a text layer per item)
                const slugs = Array.from(document.querySelectorAll(`[data-framer-name="${ringLayer}"] [data-framer-name="Slug"]`))
                    .map((el) => (el.textContent || "").trim())
                    .filter(Boolean)
                // Neighbours follow the list's order (same as the Work carousel) and loop at the ends
                const current = slugs.indexOf(decodeURIComponent(window.location.pathname.split("/").filter(Boolean).pop() || ""))
                const step = direction === "next" ? 1 : -1
                const slug = current < 0 ? undefined : slugs[(current + step + slugs.length) % slugs.length]
                if (slug) {
                    e.preventDefault()
                    e.stopPropagation()
                    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
                    // Same page, neighbour item: the site's router reads its route from the history
                    // entry (route id + path variables), so push one for the neighbour and let it render
                    const state = window.history.state
                    const variables = state?.pathVariables
                    const key = variables && Object.keys(variables)[0]
                    const url = window.location.pathname.replace(/[^/]+\/?$/, slug)
                    if (!state?.routeId || !key) { window.location.assign(url); return }
                    const entryId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`
                    window.history.pushState({ ...state, pathVariables: { ...variables, [key]: slug }, entryId }, "", url)
                    window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }))
                    return
                }
            }
            if (!backLayer || !previous) return
            const target = (e.target as HTMLElement).closest?.(`[data-framer-name="${backLayer}"]`)
            if (!target) return
            e.preventDefault()
            e.stopPropagation()
            window.history.back()
        }
        const timer = window.setInterval(check, 50)
        window.addEventListener("popstate", check)
        window.addEventListener("click", onClick, true)
        return () => {
            window.clearInterval(timer)
            window.cancelAnimationFrame(frame)
            window.removeEventListener("popstate", check)
            window.removeEventListener("click", onClick, true)
        }
    }, [isCanvas, from, backLayer, pushPrefix, previousLayer, nextLayer, pushLayers, ringLayer, sweep, directions, color, duration])

    if (isCanvas) return <div style={{ ...style, position: "relative", padding: "6px 12px", borderRadius: 999, background: "rgba(76,74,75,.85)", color: "#f7f4f4", font: "500 12px/1.2 Rubik, sans-serif", width: "max-content" }}>Page Wash</div>
    return (
        <div style={{ ...style, position: "relative", width: 0, height: 0 }}>
            <div
                aria-hidden
                style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 40,
                    pointerEvents: "none",
                    background: color,
                    opacity,
                    transition: animate ? `opacity ${duration}s cubic-bezier(.86, .12, .12, .86)` : "none",
                }}
            />
        </div>
    )
}

PageWash.displayName = "Page Wash"

addPropertyControls(PageWash, {
    color: { type: ControlType.Color, title: "Color", defaultValue: "#FFFFFF" },
    from: { type: ControlType.Number, title: "Start opacity", min: 0, max: 1, step: 0.05, defaultValue: 0.8 },
    duration: { type: ControlType.Number, title: "Duration", min: 0.2, max: 5, step: 0.1, unit: "s", defaultValue: 1.6 },
    pushPrefix: { type: ControlType.String, title: "Push between", defaultValue: "/_work/", description: "Pages whose path starts with this slide in sideways from one another." },
    previousLayer: { type: ControlType.String, title: "Previous layer", defaultValue: "Previous project" },
    nextLayer: { type: ControlType.String, title: "Next layer", defaultValue: "Next project" },
    pushLayers: { type: ControlType.String, title: "Pushed layers", defaultValue: "Title, Description, Overview, Story" },
    ringLayer: { type: ControlType.String, title: "Loop list", defaultValue: "Project ring", description: "A (hidden) CMS list of every page in order, each item holding a text layer named Slug: previous/next follow its order and loop round at the ends." },
    backLayer: { type: ControlType.String, title: "Back layer", defaultValue: "Close", description: "Clicking a layer with this name goes back to the previous page, when there is one." },
    sweep: { type: ControlType.Boolean, title: "Sweep", defaultValue: true },
    directions: { type: ControlType.String, title: "Directions", defaultValue: DIRECTIONS, displayTextArea: true, hidden: (p) => !p.sweep, description: "One rule per line: from > to = side (left, right, top, bottom), the edge the new page comes from. * matches any page, /path/* any page under it." },
})
