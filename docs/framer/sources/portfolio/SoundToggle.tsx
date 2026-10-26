import { useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType } from "framer"
import { motion } from "framer-motion"

const EVENT = "soundscape:toggle"

interface SoundToggleProps {
    label: string
    fill: string
    color: string
    border: string
    style?: CSSProperties
}

const Speaker = ({ on, color }: { on: boolean; color: string }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
        {on && <path d="M16 9a5 5 0 0 1 0 6" />}
        {on && <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />}
    </svg>
)

/**
 * Sound Toggle — mutes or unmutes the Soundscape.
 *
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
export default function SoundToggle(props: SoundToggleProps) {
    const { label, fill, color, border, style } = props
    const [on, setOn] = useState(true)
    useEffect(() => {
        if (typeof window === "undefined") return
        const sync = () => setOn((window as any).__soundOn ?? true)
        sync()
        window.addEventListener(EVENT, sync)
        const t = window.setTimeout(sync, 300)
        return () => { window.removeEventListener(EVENT, sync); window.clearTimeout(t) }
    }, [])
    const toggle = () => {
        const w = window as any
        w.__soundOn = !(w.__soundOn ?? true)
        window.dispatchEvent(new CustomEvent(EVENT))
    }
    return (
        <motion.button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={label}
            title={label}
            onClick={toggle}
            whileTap={{ scale: 0.875 }}
            style={{ ...style, position: "relative", width: 28, height: 28, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", background: fill, border: "none", boxShadow: `0 0 0 2px ${border}`, cursor: "pointer", padding: 0 }}
        >
            <Speaker on={on} color={color} />
        </motion.button>
    )
}

SoundToggle.displayName = "Sound Toggle"

addPropertyControls(SoundToggle, {
    label: { type: ControlType.String, title: "Label", defaultValue: "Mute/Unmute sound" },
    fill: { type: ControlType.Color, title: "Fill", defaultValue: "rgb(246, 244, 243)" },
    color: { type: ControlType.Color, title: "Icon", defaultValue: "rgb(78, 75, 76)" },
    border: { type: ControlType.Color, title: "Border", defaultValue: "rgb(78, 75, 76)" },
})
