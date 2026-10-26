import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface BlobCursorProps {
    fill: string
    stroke: string
    halo: string
    hoverScale: number
    pressScale: number
    hideSystemCursor: boolean
    style?: CSSProperties
}

const INTERACTIVE = "a, button, [role='button'], [role='switch'], select, img, [data-framer-name='Figure']"

/**
 * Blob Cursor — a custom pointer that swells over links and buttons.
 *
 * A soft blob that replaces the pointer and swells over anything interactive.
 * Hidden on touch screens.
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function BlobCursor(props: BlobCursorProps) {
    const { fill, stroke, halo, hoverScale, pressScale, hideSystemCursor, style } = props
    const blob = useRef<HTMLDivElement>(null)
    const [enabled, setEnabled] = useState(false)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        if (window.matchMedia("(pointer: coarse)").matches) return
        setEnabled(true)
        let scale = 0, over = false, down = false
        const apply = () => {
            if (blob.current) blob.current.style.transform = `translate(-50%, -50%) scale(${scale})`
        }
        const onMove = (e: MouseEvent) => {
            const el = blob.current
            if (!el) return
            el.style.left = `${e.clientX}px`
            el.style.top = `${e.clientY}px`
            over = !!(e.target as Element | null)?.closest?.(INTERACTIVE)
            scale = down ? pressScale : over ? hoverScale : 1
            apply()
        }
        const onDown = () => { down = true; scale = pressScale; apply() }
        const onUp = () => { down = false; scale = over ? hoverScale : 1; apply() }
        const onLeave = (e: MouseEvent) => { if (!e.relatedTarget) { scale = 0; apply() } }
        const onTouch = () => { if (blob.current) blob.current.style.visibility = "hidden" }
        window.addEventListener("mousemove", onMove)
        window.addEventListener("mousedown", onDown)
        window.addEventListener("mouseup", onUp)
        document.addEventListener("mouseout", onLeave)
        window.addEventListener("touchstart", onTouch, { passive: true })
        return () => {
            window.removeEventListener("mousemove", onMove)
            window.removeEventListener("mousedown", onDown)
            window.removeEventListener("mouseup", onUp)
            document.removeEventListener("mouseout", onLeave)
            window.removeEventListener("touchstart", onTouch)
        }
    }, [isCanvas, hoverScale, pressScale])

    const shape = (
        <svg width="76" height="72" viewBox="0 0 76 72" fill="none" aria-hidden>
            <path d="M37.9995 4.78972C49.6251 -1.27639 64.0781 2.84422 70.6982 14.2976C75.2774 22.2201 74.9408 31.6301 70.6335 39.0036C70.9552 47.8111 66.5121 56.4999 58.3384 61.2137C52.0365 64.848 46.0012 68.9983 38.4485 69.1313C30.5185 69.2805 24.2435 65.0099 17.6616 61.2142C9.48795 56.5005 5.04483 47.8116 5.36646 39.0041C1.05918 31.6306 0.72259 22.2206 5.3018 14.2982C11.9217 2.8451 26.374 -1.2756 37.9995 4.78972Z" stroke={halo} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M37.9995 4.78972C49.6251 -1.27639 64.0781 2.84422 70.6982 14.2976C75.2774 22.2201 74.9408 31.6301 70.6335 39.0036C70.9552 47.8111 66.5121 56.4999 58.3384 61.2137C52.0365 64.848 46.0012 68.9983 38.4485 69.1313C30.5185 69.2805 24.2435 65.0099 17.6616 61.2142C9.48795 56.5005 5.04483 47.8116 5.36646 39.0041C1.05918 31.6306 0.72259 22.2206 5.3018 14.2982C11.9217 2.8451 26.374 -1.2756 37.9995 4.78972Z" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path fillRule="evenodd" clipRule="evenodd" d="M49.8038 27.4599C51.0219 29.5699 50.299 32.2679 48.1891 33.4861L45.9844 34.759C46.622 35.1327 47.1742 35.672 47.5701 36.3577C48.7883 38.4677 48.0654 41.1657 45.9555 42.3839L40.607 45.472C39.9341 45.8605 39.2014 46.0515 38.4759 46.0632C37.6984 46.0791 36.9067 45.8896 36.184 45.4723L30.8355 42.3843C28.7256 41.1661 28.0027 38.4681 29.2209 36.3581C29.6168 35.6723 30.169 35.1331 30.8066 34.7593L28.6019 33.4864C26.492 32.2682 25.7691 29.5702 26.9873 27.4603C28.2054 25.3503 30.9034 24.6273 33.0133 25.8455C34.8071 26.8812 36.6104 27.902 38.3952 28.953C40.1801 27.9017 41.9837 26.881 43.7777 25.8452C45.8876 24.627 48.5856 25.3499 49.8038 27.4599Z" fill={fill} stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    )

    if (isCanvas) return <div style={{ ...style, position: "relative", width: 76, height: 72 }}>{shape}</div>
    return (
        <div style={{ ...style, position: "relative", width: 0, height: 0 }}>
            {enabled && hideSystemCursor && <style>{"body, body a, body button, body [role='button'] { cursor: none !important; }"}</style>}
            <div ref={blob} style={{ position: "fixed", left: -100, top: -100, zIndex: 99, pointerEvents: "none", transform: "translate(-50%, -50%) scale(0)", transition: "transform 200ms cubic-bezier(.86, .12, .12, .86)", display: enabled ? "block" : "none" }}>
                {shape}
            </div>
        </div>
    )
}

BlobCursor.displayName = "Blob Cursor"

addPropertyControls(BlobCursor, {
    fill: { type: ControlType.Color, title: "Heart", defaultValue: "#FFFFFF" },
    stroke: { type: ControlType.Color, title: "Stroke", defaultValue: "#4F4C4D" },
    halo: { type: ControlType.Color, title: "Halo", defaultValue: "#FFFFFF" },
    hoverScale: { type: ControlType.Number, title: "Over links", min: 1, max: 2.5, step: 0.05, defaultValue: 1.4 },
    pressScale: { type: ControlType.Number, title: "Pressed", min: 0.4, max: 1, step: 0.05, defaultValue: 0.8 },
    hideSystemCursor: { type: ControlType.Boolean, title: "Hide pointer", defaultValue: true },
})
