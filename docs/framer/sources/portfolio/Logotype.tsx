import { useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType } from "framer"
import { motion } from "framer-motion"

const STROKES = [
    { x1: 84.1506, y1: 126.151, x2: 71.6506, y2: 147.801, dash: 30 },
    { x1: 169.651, y1: 127.151, x2: 107.151, y2: 235.404, dash: 130 },
    { x1: 256.151, y1: 126.151, x2: 193.651, y2: 234.404, dash: 130 },
    { x1: 342.151, y1: 126.151, x2: 279.651, y2: 234.404, dash: 130 },
    { x1: 428.151, y1: 126.151, x2: 415.651, y2: 147.801, dash: 30 },
    { x1: 379.151, y1: 211.151, x2: 339.851, y2: 279.219, dash: 100 },
    { x1: 257.151, y1: 348.151, x2: 239.651, y2: 378.462, dash: 40 },
    { x1: 243.151, y1: 298.151, x2: 225.651, y2: 328.462, dash: 40 },
]

const EASE: [number, number, number, number] = [0.86, 0.12, 0.12, 0.86]

interface LogotypeProps {
    color: string
    weight: number
    animateOnHover: boolean
    duration: number
    stagger: number
    label: string
    style?: CSSProperties
}

/**
 * Logotype — the a_ng_d monogram, whose strokes sweep one after another on hover.
 *
 * Eight slanted strokes, listed in the order they sweep on hover.
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
export default function Logotype(props: LogotypeProps) {
    const { color, weight, animateOnHover, duration, stagger, label, style } = props
    const [sweep, setSweep] = useState(0)

    return (
        <motion.svg
            role="img"
            aria-label={label}
            viewBox="0 0 500 500"
            fill="none"
            onMouseEnter={() => animateOnHover && setSweep((n) => n + 1)}
            style={{ ...style, position: "relative", width: "100%", height: "100%", display: "block", overflow: "visible" }}
        >
            {STROKES.map((stroke, index) => (
                <motion.line
                    // A new key replays the sweep on every hover, like the SVG <animate> begin="mouseenter"
                    key={`${index}-${sweep}`}
                    x1={stroke.x1}
                    y1={stroke.y1}
                    x2={stroke.x2}
                    y2={stroke.y2}
                    stroke={color}
                    strokeLinecap="round"
                    strokeDasharray={stroke.dash}
                    initial={{ strokeDashoffset: 0, strokeWidth: weight }}
                    animate={
                        sweep === 0
                            ? { strokeDashoffset: 0, strokeWidth: weight }
                            : {
                                  strokeDashoffset: [0, stroke.dash * 2],
                                  strokeWidth: [weight, weight, 0, weight, weight],
                              }
                    }
                    transition={{
                        delay: (index * stagger) / 1000,
                        duration: duration / 1000,
                        strokeDashoffset: { delay: (index * stagger) / 1000, duration: duration / 1000, ease: EASE },
                        strokeWidth: { delay: (index * stagger) / 1000, duration: duration / 1000, times: [0, 0.25, 0.499, 0.5, 1] },
                    }}
                    style={{ transition: "stroke 3.2s cubic-bezier(.86, .12, .12, .86)" }}
                />
            ))}
        </motion.svg>
    )
}

Logotype.displayName = "Logotype"

addPropertyControls(Logotype, {
    color: { type: ControlType.Color, title: "Color", defaultValue: "hsl(340, 2%, 30%)" },
    weight: { type: ControlType.Number, title: "Weight", min: 10, max: 80, step: 1, defaultValue: 50 },
    animateOnHover: { type: ControlType.Boolean, title: "Hover sweep", defaultValue: true },
    duration: { type: ControlType.Number, title: "Duration", min: 200, max: 3000, step: 50, unit: "ms", defaultValue: 800, hidden: (props: any) => !props.animateOnHover },
    stagger: { type: ControlType.Number, title: "Stagger", min: 0, max: 400, step: 10, unit: "ms", defaultValue: 100, hidden: (props: any) => !props.animateOnHover },
    label: { type: ControlType.String, title: "Accessible label", defaultValue: "a_ng_d" },
})
