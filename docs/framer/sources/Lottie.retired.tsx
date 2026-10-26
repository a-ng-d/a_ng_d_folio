import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

const LOTTIE_URL = "https://esm.sh/lottie-web@5.12.2/build/player/lottie_svg"

interface LottieProps {
    src: string
    loop: boolean
    autoplay: boolean
    speed: number
    style?: CSSProperties
}

/**
 * Lottie — plays a Lottie JSON animation, fitted to its frame.
 *
 * A Lottie animation from a JSON file (a property or a CMS File field).
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
export default function Lottie(props: LottieProps) {
    const { src, loop, autoplay, speed, style } = props
    const holder = useRef<HTMLDivElement>(null)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    useEffect(() => {
        if (!src || typeof window === "undefined" || !holder.current) return
        let anim: any = null
        let cancelled = false
        import(/* @vite-ignore */ LOTTIE_URL).then((module: any) => {
            if (cancelled || !holder.current) return
            const lottie = module.default || module
            anim = lottie.loadAnimation({ container: holder.current, renderer: "svg", loop, autoplay: autoplay && !isCanvas, path: src, rendererSettings: { preserveAspectRatio: "xMidYMid meet" } })
            anim.setSpeed(speed)
            if (isCanvas) anim.addEventListener("DOMLoaded", () => anim.goToAndStop(Math.floor(anim.totalFrames / 2), true))
        })
        return () => {
            cancelled = true
            anim?.destroy()
        }
    }, [src, loop, autoplay, speed, isCanvas])

    return <div ref={holder} aria-hidden style={{ ...style, position: "relative", width: "100%", height: "100%" }} />
}

Lottie.displayName = "Lottie"

addPropertyControls(Lottie, {
    src: { type: ControlType.File, title: "Animation", allowedFileTypes: ["json", "lottie"] },
    loop: { type: ControlType.Boolean, title: "Loop", defaultValue: true },
    autoplay: { type: ControlType.Boolean, title: "Autoplay", defaultValue: true },
    speed: { type: ControlType.Number, title: "Speed", min: 0.1, max: 4, step: 0.1, defaultValue: 1 },
})
