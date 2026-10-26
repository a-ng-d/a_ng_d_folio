import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

const LOTTIE_URL = "https://esm.sh/lottie-web@5.12.2/build/player/lottie_svg"

interface IntroLoaderProps {
    animation: string
    sound: string
    soundVolume: number
    background: string
    track: string
    bar: string
    openFrames: number
    closeFrames: number
    oncePerSession: boolean
    style?: CSSProperties
}

const EASE_IN = "cubic-bezier(.86, .12, .12, .86)"
const EASE_OUT = "cubic-bezier(.33, 1, .68, 1)"
const WIPE = 3200
const BEAT = 600

/**
 * Intro Loader — a Lottie-driven curtain shown on the first visit.
 *
 * The opening curtain of the site: a Lottie loop plays while the
 * page loads, closes, then the curtain wipes upwards to reveal the scene.
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function IntroLoader(props: IntroLoaderProps) {
    const { animation, sound, soundVolume, background, track, bar, openFrames, closeFrames, oncePerSession, style } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const holder = useRef<HTMLDivElement>(null)
    const [phase, setPhase] = useState<"enter" | "loaded" | "leave" | "done">(isCanvas ? "loaded" : "enter")
    const [progress, setProgress] = useState(0.1)

    useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        const w = window as any
        let seen = false
        try { seen = oncePerSession && window.sessionStorage.getItem("intro-loader") === "seen" } catch {}
        if (seen || w.__introDone) { setPhase("done"); w.__introDone = true; return }
        w.__loaderActive = true
        let anim: any = null, cancelled = false
        const timers: number[] = []
        const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))
        const reveal = () => {
            setPhase("leave")
            window.dispatchEvent(new CustomEvent("glitchscape:reveal"))
            later(() => {
                setPhase("done")
                w.__introDone = true
                w.__loaderActive = false
                try { window.sessionStorage.setItem("intro-loader", "seen") } catch {}
                anim?.destroy()
            }, WIPE)
        }
        const tick = window.setInterval(() => setProgress((p) => Math.min(p + (1 - p) * 0.08, 0.95)), 200)
        const ready = () => {
            window.clearInterval(tick)
            setProgress(1)
            const close = () => {
                setPhase("loaded")
                later(() => {
                    setPhase("enter")
                    if (sound) { const a = new Audio(sound); a.volume = soundVolume; if (window.innerWidth > 1280) a.play().catch(() => {}) }
                    if (anim) { anim.playSegments([openFrames, openFrames + closeFrames], true); later(reveal, ((closeFrames / 60) * 1000) + BEAT) } else reveal()
                }, BEAT)
            }
            if (anim) {
                anim.playSegments([0, openFrames], true)
                anim.addEventListener("complete", function once() { anim.removeEventListener("complete", once); close() })
            } else later(close, 1200)
        }
        import(/* @vite-ignore */ LOTTIE_URL)
            .then((module) => {
                if (cancelled || !holder.current || !animation) return
                const lottie = module.default || module
                anim = lottie.loadAnimation({ container: holder.current, renderer: "svg", loop: false, autoplay: false, path: animation })
            })
            .catch(() => {})
            .finally(() => {
                if (cancelled) return
                if (document.readyState === "complete") ready()
                else window.addEventListener("load", ready, { once: true })
            })
        return () => {
            cancelled = true
            window.clearInterval(tick)
            timers.forEach((t) => window.clearTimeout(t))
            anim?.destroy()
        }
    }, [isCanvas, animation])

    if (phase === "done") return <div style={{ ...style, position: "relative", width: 0, height: 0 }} />

    const leaving = phase === "leave"
    const curtain: CSSProperties = isCanvas
        ? { position: "relative", width: "100%", height: "100%" }
        : { position: "fixed", inset: 0, zIndex: 60 }
    return (
        <div style={{ ...style, position: "relative", width: isCanvas ? "100%" : 0, height: isCanvas ? "100%" : 0 }}>
            <div
                aria-hidden
                style={{
                    ...curtain,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    pointerEvents: "none",
                    backgroundImage: background,
                    backgroundSize: "100% 100%",
                    WebkitMaskImage: leaving ? "linear-gradient(to top, transparent 0%, #000 35%)" : undefined,
                    maskImage: leaving ? "linear-gradient(to top, transparent 0%, #000 35%)" : undefined,
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "50% 0%",
                    WebkitMaskSize: leaving ? "100% 0%" : "100% 200%",
                    maskSize: leaving ? "100% 0%" : "100% 200%",
                    opacity: leaving ? 0 : 1,
                    transition: leaving ? `mask-size ${WIPE}ms ${EASE_OUT}, -webkit-mask-size ${WIPE}ms ${EASE_OUT}, opacity ${WIPE}ms ${EASE_OUT}` : `opacity 640ms ${EASE_IN}`,
                }}
            >
                <div ref={holder} style={{ width: 400, maxWidth: "calc(100% - 120px)", maxHeight: "calc(100% - 120px)" }} />
                <div style={{ width: 400, maxWidth: "calc(100% - 240px)", height: 4, borderRadius: 2, overflow: "hidden", background: track, opacity: phase === "loaded" ? 0 : 1, transition: "opacity 400ms ease" }}>
                    <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 2, background: bar, transition: "width 200ms ease" }} />
                </div>
            </div>
        </div>
    )
}

IntroLoader.displayName = "Intro Loader"

addPropertyControls(IntroLoader, {
    animation: { type: ControlType.File, title: "Lottie", allowedFileTypes: ["json"] },
    sound: { type: ControlType.File, title: "Sound", allowedFileTypes: ["mp3", "ogg", "wav"] },
    soundVolume: { type: ControlType.Number, title: "Volume", min: 0, max: 1, step: 0.05, defaultValue: 0.1 },
    background: { type: ControlType.String, title: "Background", defaultValue: "linear-gradient(180deg, #C7E3FE 0%, #E0D1F3 75%, #F5D546 100%)" },
    track: { type: ControlType.Color, title: "Track", defaultValue: "#4F4C4D" },
    bar: { type: ControlType.Color, title: "Bar", defaultValue: "#FFFFFF" },
    openFrames: { type: ControlType.Number, title: "Loop frames", min: 1, max: 1000, step: 1, defaultValue: 200 },
    closeFrames: { type: ControlType.Number, title: "Close frames", min: 1, max: 1000, step: 1, defaultValue: 220 },
    oncePerSession: { type: ControlType.Boolean, title: "Once per session", defaultValue: true },
})
