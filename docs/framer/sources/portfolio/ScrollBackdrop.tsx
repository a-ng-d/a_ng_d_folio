import { useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface ScrollBackdropProps {
    color: string
    /** After — Scroll distance before the backdrop shows. */
    threshold: number
    duration: number
    showInEditor: boolean
    style?: CSSProperties
}

/**
 * Scroll Backdrop — a top-down color fade that appears once the page scrolls.
 *
 * A color that fades from the top edge, shown only
 * once the page has scrolled (the header is "stuck").
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
export default function ScrollBackdrop(props: ScrollBackdropProps) {
    const { color, threshold, duration, showInEditor, style } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const [stuck, setStuck] = useState(false)

    useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        let frame = 0
        const check = () => setStuck(window.scrollY > threshold)
        const onScroll = () => {
            window.cancelAnimationFrame(frame)
            frame = window.requestAnimationFrame(check)
        }
        check()
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            window.cancelAnimationFrame(frame)
            window.removeEventListener("scroll", onScroll)
        }
    }, [isCanvas, threshold])

    const visible = isCanvas ? showInEditor : stuck
    return (
        <div
            aria-hidden
            style={{
                ...style,
                position: "relative",
                width: "100%",
                height: "100%",
                pointerEvents: "none",
                background: color,
                WebkitMaskImage: "linear-gradient(180deg, #000 0%, transparent 100%)",
                maskImage: "linear-gradient(180deg, #000 0%, transparent 100%)",
                opacity: visible ? 1 : 0,
                transition: `opacity ${duration}s cubic-bezier(.03, .85, .36, 1)`,
            }}
        />
    )
}

ScrollBackdrop.displayName = "Scroll Backdrop"

addPropertyControls(ScrollBackdrop, {
    color: { type: ControlType.Color, title: "Color", defaultValue: "rgba(247, 244, 244, 1)" },
    threshold: { type: ControlType.Number, title: "After", min: 0, max: 400, step: 1, unit: "px", defaultValue: 1, description: "Scroll distance before the backdrop shows." },
    duration: { type: ControlType.Number, title: "Fade", min: 0, max: 3, step: 0.1, unit: "s", defaultValue: 0.8 },
    showInEditor: { type: ControlType.Boolean, title: "In editor", defaultValue: true },
})
