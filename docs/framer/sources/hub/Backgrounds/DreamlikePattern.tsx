import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

type Shape = "line" | "square" | "triangle"
type Trigger = "parentHover" | "inView" | "always" | "manual"
type Movement = "auto" | "go-left" | "go-right" | "go-up" | "go-down"

interface ParticlesProps {
    /** What starts the sweep: the parent frame's hover, entering the viewport, always, or the `expanded` prop. */
    trigger: Trigger
    /** With trigger "manual": true sweeps the strokes in, false sweeps them out (bind it to a variant). */
    expanded: boolean
    /** Thickness of each stroke, in px. */
    weight: number
    /** Length of the dashes relative to the weight: smaller is finer. */
    grain: number
    /** Pace of a wave, from 0.02 (slow) to 0.5 (fast). */
    speed: number
    /** Dash shape: rounded line, square or triangle. */
    shape: Shape
    /** Direction of the wave; "auto" starts from the side the pointer entered. */
    movement: Movement
    /** Stroke colours, alternated at random. */
    colors: string[]
    /** Optional single colours: when any is set, Color 1–3 replace `colors` (used by the Particles component). */
    color1?: string
    color2?: string
    color3?: string
    style?: CSSProperties
}

interface Unit {
    x1: number
    y1: number
    x2: number
    y2: number
    length: number
    color: string
    weight: number
    move: number
    order: number
}

const GAP = 8 // ms between two units of the wave
const WAVE = 280 // shortest duration of a whole wave, in ms
const FPS = 30
const random = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min)) + min
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)

/**
 * Particles Engine — dashed strokes that sweep into their frame in staggered waves.
 *
 * This is the code behind the Particles component: in pages, use the component.
 * The strokes are drawn on a 2D canvas that fills the frame; a wave makes each
 * stroke grow from nothing to its length, one after the other, and the reverse
 * wave makes them leave. Off screen it pauses; with reduced motion the frame
 * simply fills.
 *
 * To rewrite it, the pieces are: build the strokes for the frame size
 * (`useEffect` on size, weight, grain), animate their `move` towards 0 or their
 * length on each wave, and redraw at a fixed frame rate.
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
export default function Particles(props: ParticlesProps) {
    const {
        trigger = "manual",
        weight,
        grain,
        speed,
        shape,
        movement,
        colors,
        color1,
        color2,
        color3,
        style,
    } = props
    // What turns the wave on: the Expanded prop, hovering the frame it sits in,
    // scrolling into view, or nothing at all (always on)
    const [triggered, setTriggered] = useState(false)
    const expanded =
        trigger === "manual"
            ? props.expanded
            : trigger === "always"
              ? true
              : triggered
    const root = useRef<HTMLDivElement>(null)
    const canvas = useRef<HTMLCanvasElement>(null)
    const units = useRef<Unit[]>([])
    // Starts collapsed so that even an "always on" field sweeps in with its staggered wave
    const state = useRef({
        expanded: false,
        since: 0,
        frame: 0,
        idleAt: 0,
        last: 0,
    })
    // Color 1–3 (used by the Particles component, which can't pass a list) win over Colors
    const picked = [color1, color2, color3].filter(Boolean) as string[]
    const palette =
        picked.length > 0
            ? picked
            : colors && colors.length > 0
              ? colors
              : [
                    "hsl(49, 90%, 62%)",
                    "hsl(209, 96%, 89%)",
                    "hsl(266, 60%, 89%)",
                ]
    // "auto": the wave runs towards the half the pointer entered from
    const pointer = useRef({ x: -1, y: -1 })
    const [entered, setEntered] = useState<Movement>("go-right")
    const direction = movement === "auto" ? entered : movement
    const vertical = direction === "go-up" || direction === "go-down"
    const forward = direction === "go-up" || direction === "go-left"
    // The editor preview (filled field) only on Framer's canvas: once this component is
    // nested in an imported one, RenderTarget can report "canvas" on a live site too
    const isCanvas =
        RenderTarget.current() === RenderTarget.canvas &&
        (typeof window === "undefined" ||
            /framercanvas\.com$/.test(window.location.hostname))

    // Build the grid of units for the current size
    const size = useRef({ width: 0, height: 0 })
    const build = (force = true) => {
        const el = root.current,
            cv = canvas.current
        if (!el || !cv) return
        const width = el.clientWidth + 8,
            height = el.clientHeight + 8
        // Same size (e.g. a hover variant swap): keep the running wave instead of resetting it
        if (
            !force &&
            width === size.current.width &&
            height === size.current.height
        )
            return
        size.current = { width, height }
        const ratio =
            typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1
        cv.width = width * ratio
        cv.height = height * ratio
        cv.style.width = `${width}px`
        cv.style.height = `${height}px`
        cv.getContext("2d")?.setTransform(ratio, 0, 0, ratio, 0, 0)
        const list: Unit[] = []
        const push = (x1: number, y1: number, x2: number, y2: number) => {
            const length = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))
            list.push({
                x1,
                y1,
                x2,
                y2,
                length,
                color: palette[random(0, palette.length)],
                weight: 0,
                move: length,
                order: 0,
            })
        }
        if (vertical)
            for (let x = 0; x <= width + weight; x += weight)
                for (let y = 0; y <= height + weight; ) {
                    const r = Math.floor(random(weight, weight * 6) * grain)
                    push(x, y, x, y + r)
                    y += r
                }
        else
            for (let y = 0; y <= height + weight; y += weight)
                for (let x = 0; x <= width + weight; ) {
                    const r = Math.floor(random(weight, weight * 6) * grain)
                    push(x, y, x + r, y)
                    x += r
                }
        // A wave still running (e.g. the hover state nudged the size by a pixel) restarts;
        // only a field that had finished sweeping in stays filled
        const settled = performance.now() - state.current.since > WAVE + 600
        if (state.current.expanded) {
            if (force || !settled) {
                // New direction or settings while hovered: sweep in again with a fresh wave
                list.forEach((u) => {
                    u.move = u.length
                    u.weight = 0
                    u.order = random(0, list.length)
                })
                state.current.since = performance.now()
                state.current.idleAt = Infinity
                start()
            } else {
                // Same field, new size (e.g. a resize): stay filled so it never blinks out
                list.forEach((u) => {
                    u.move = 0
                    u.weight = weight
                    u.order = random(0, list.length)
                })
            }
        }
        units.current = list
    }

    const draw = (now: number) => {
        const cv = canvas.current
        const ctx = cv?.getContext("2d")
        if (!cv || !ctx) return
        const s = state.current
        ctx.clearRect(0, 0, cv.width, cv.height)
        // Few strokes (a small button) would finish the stagger in a blink: spread the
        // wave over at least WAVE ms, whatever the number of strokes
        const gap = Math.max(GAP, WAVE / Math.max(1, units.current.length))
        for (const u of units.current) {
            if (now - s.since > gap * u.order) {
                if (s.expanded) {
                    u.move = lerp(u.move, 0, clamp(speed * 2, 0, 1))
                    u.weight = lerp(u.weight, weight, clamp(speed * 4, 0, 1))
                } else {
                    u.move = lerp(
                        u.move,
                        -(u.length + 1),
                        clamp(speed * 4, 0, 1)
                    )
                    u.weight = lerp(u.weight, 0, clamp(speed * 2, 0, 1))
                }
            }
            // Nothing of the dash shows yet (or any more): skip it, or its round caps would
            // paint blobs at both ends of an empty segment
            if (u.weight < 0.05 || u.length - Math.abs(u.move) < 1) continue
            ctx.strokeStyle = u.color
            ctx.fillStyle = u.color
            ctx.lineWidth = u.weight
            ctx.lineCap = shape === "line" ? "round" : "butt"
            ctx.setLineDash([u.length, u.length + 1])
            ctx.lineDashOffset = forward ? u.move : -u.move
            ctx.beginPath()
            ctx.moveTo(u.x1, u.y1)
            ctx.lineTo(u.x2, u.y2)
            ctx.stroke()
            if (shape === "triangle") {
                // Arrow heads at both ends of the visible part of the dash
                const offset = forward ? u.move : -u.move
                const lo = clamp(-offset, 0, u.length),
                    hi = clamp(u.length - offset, 0, u.length)
                if (hi <= lo) continue
                const half = Math.min(u.weight / 2, (hi - lo) / 2)
                ctx.setLineDash([])
                const at = (t: number) =>
                    vertical ? [u.x1, u.y1 + t] : [u.x1 + t, u.y1]
                const [sx, sy] = at(lo),
                    [ex, ey] = at(hi)
                ctx.beginPath()
                if (vertical) {
                    ctx.moveTo(sx - half, sy)
                    ctx.lineTo(sx + half, sy)
                    ctx.lineTo(sx, sy - half * 2)
                    ctx.moveTo(ex - half, ey)
                    ctx.lineTo(ex + half, ey)
                    ctx.lineTo(ex, ey + half * 2)
                } else {
                    ctx.moveTo(sx, sy - half)
                    ctx.lineTo(sx, sy + half)
                    ctx.lineTo(sx - half * 2, sy)
                    ctx.moveTo(ex, ey - half)
                    ctx.lineTo(ex, ey + half)
                    ctx.lineTo(ex + half * 2, ey)
                }
                ctx.fill()
            }
        }
    }

    // Animation loop: runs while expanding, stops two seconds after collapsing
    const loop = (now: number) => {
        const s = state.current
        if (now - s.last >= 1000 / FPS) {
            s.last = now
            draw(now)
        }
        if (s.expanded || now < s.idleAt)
            s.frame = window.requestAnimationFrame(loop)
        else s.frame = 0
    }
    const start = () => {
        if (typeof window === "undefined") return
        const s = state.current
        if (!s.frame) s.frame = window.requestAnimationFrame(loop)
    }

    useEffect(() => {
        if (typeof window === "undefined") return
        build()
        const observer =
            typeof ResizeObserver !== "undefined"
                ? new ResizeObserver(() => {
                      build(false)
                      draw(performance.now())
                  })
                : null
        if (observer && root.current) observer.observe(root.current)
        return () => {
            observer?.disconnect()
            window.cancelAnimationFrame(state.current.frame)
            state.current.frame = 0
        }
    }, [weight, grain, direction, JSON.stringify(palette)])

    useEffect(() => {
        if (typeof window === "undefined" || !root.current) return
        // The code component sits in a container: its parent is the frame the user placed it in
        const host = root.current.parentElement?.parentElement
        if (trigger === "parentHover" && host) {
            const on = (e: PointerEvent) => {
                pointer.current = { x: e.clientX, y: e.clientY }
                setTriggered(true)
            }
            const off = () => setTriggered(false)
            host.addEventListener("pointerenter", on)
            host.addEventListener("pointerleave", off)
            return () => {
                host.removeEventListener("pointerenter", on)
                host.removeEventListener("pointerleave", off)
            }
        }
        if (
            trigger === "inView" &&
            typeof IntersectionObserver !== "undefined"
        ) {
            const observer = new IntersectionObserver(
                ([entry]) => setTriggered(entry.isIntersecting),
                { threshold: 0.4 }
            )
            observer.observe(root.current)
            return () => observer.disconnect()
        }
    }, [trigger])

    useEffect(() => {
        if (movement !== "auto" || typeof window === "undefined") return
        const onMove = (e: PointerEvent) => {
            pointer.current = { x: e.clientX, y: e.clientY }
        }
        window.addEventListener("pointermove", onMove, { passive: true })
        return () => window.removeEventListener("pointermove", onMove)
    }, [movement])

    useEffect(() => {
        if (typeof window === "undefined") return
        const s = state.current
        const now = performance.now()
        if (expanded && !s.expanded && movement === "auto" && root.current) {
            const rect = root.current.getBoundingClientRect()
            const next: Movement =
                pointer.current.x > rect.left + rect.width / 2 &&
                pointer.current.x <= rect.right + 10
                    ? "go-right"
                    : "go-left"
            if (next !== entered) setEntered(next)
        }
        if (expanded && !s.expanded)
            units.current.forEach((u) => {
                u.order = u.order || random(0, units.current.length)
                u.move = u.length
            })
        s.expanded = expanded
        s.since = now
        s.idleAt = expanded ? Infinity : now + 4000
        start()
    }, [expanded])

    // On the Framer canvas, show the filled state so the effect can be designed
    useEffect(() => {
        if (!isCanvas || typeof window === "undefined") return
        units.current.forEach((u) => {
            u.move = 0
            u.weight = expanded ? weight : 0
        })
        draw(performance.now())
    }, [isCanvas, expanded, weight])

    return (
        <div
            ref={root}
            style={{
                ...style,
                position: "relative",
                width: "100%",
                height: "100%",
                overflow: "hidden",
                pointerEvents: "none",
            }}
        >
            <canvas
                ref={canvas}
                aria-hidden
                style={{ position: "absolute", left: -4, top: -4 }}
            />
        </div>
    )
}

Particles.displayName = "Dreamlike Pattern Engine"

addPropertyControls(Particles, {
    trigger: {
        type: ControlType.Enum,
        title: "Trigger",
        options: ["parentHover", "inView", "always", "manual"],
        optionTitles: ["Parent hover", "In view", "Always", "Expanded prop"],
        defaultValue: "inView",
        description:
            "Parent hover: drop it inside any frame — a button, a card — and hovering that frame sweeps the strokes in.",
    },
    expanded: {
        type: ControlType.Boolean,
        title: "Expanded",
        description: "Bind it to a hover variant, or toggle it by hand.",
        defaultValue: false,
        hidden: (p: any) => p.trigger !== "manual",
    },
    movement: {
        type: ControlType.Enum,
        title: "Movement",
        options: ["auto", "go-left", "go-right", "go-up", "go-down"],
        optionTitles: ["From pointer", "Left", "Right", "Up", "Down"],
        defaultValue: "auto",
    },
    shape: {
        type: ControlType.Enum,
        title: "Shape",
        options: ["line", "square", "triangle"],
        optionTitles: ["Line", "Square", "Triangle"],
        defaultValue: "line",
    },
    weight: {
        type: ControlType.Number,
        title: "Weight",
        min: 2,
        max: 80,
        step: 1,
        unit: "px",
        defaultValue: 16,
    },
    grain: {
        type: ControlType.Number,
        title: "Grain",
        min: 0.2,
        max: 4,
        step: 0.1,
        defaultValue: 1,
    },
    speed: {
        type: ControlType.Number,
        title: "Speed",
        min: 0.02,
        max: 0.5,
        step: 0.01,
        defaultValue: 0.1,
    },
    color1: {
        type: ControlType.Color,
        title: "Color 1",
        optional: true,
        description: "Color 1–3, when set, replace Colors.",
    },
    color2: { type: ControlType.Color, title: "Color 2", optional: true },
    color3: { type: ControlType.Color, title: "Color 3", optional: true },
    colors: {
        type: ControlType.Array,
        title: "Colors",
        control: { type: ControlType.Color },
        defaultValue: [
            "hsl(49, 90%, 62%)",
            "hsl(209, 96%, 89%)",
            "hsl(266, 60%, 89%)",
        ],
    },
})
