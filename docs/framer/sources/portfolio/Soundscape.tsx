import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface SoundscapeProps {
    ambient: string
    ambientVolume: number
    entrance: string
    entranceVolume: number
    over: string
    overVolume: number
    focus: string
    focusVolume: number
    /** Muted on mobile — Start silent under 1280px, like the original site. */
    mobileMuted: boolean
    style?: CSSProperties
}

const EVENT = "soundscape:toggle"
const INTERACTIVE = "a, button, [role='button'], [role='switch'], select"

// Shared on/off state, read by Sound Toggle
function isSoundOn(): boolean {
    if (typeof window === "undefined") return false
    return (window as any).__soundOn ?? true
}

/**
 * Soundscape — ambient music and interaction sounds for the whole site.
 *
 * Ambient music plus interaction sounds. Place it in a
 * layout template so the music keeps playing across pages; a Sound Toggle mutes it.
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function Soundscape(props: SoundscapeProps) {
    const { ambient, ambientVolume, entrance, entranceVolume, over, overVolume, focus, focusVolume, mobileMuted, style } = props
    const players = useRef<Record<string, HTMLAudioElement | null>>({})
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        const w = window as any
        if (w.__soundOn === undefined) {
            let stored: string | null = null
            try { stored = window.localStorage.getItem("soundscape") } catch {}
            w.__soundOn = stored !== null ? stored === "on" : !(mobileMuted && window.innerWidth < 1280)
        }
        const make = (src: string, volume: number, loop = false) => {
            if (!src) return null
            const audio = new Audio(src)
            audio.volume = volume
            audio.loop = loop
            audio.preload = "auto"
            return audio
        }
        const p = (players.current = { ambient: make(ambient, ambientVolume, true), entrance: make(entrance, entranceVolume), over: make(over, overVolume), focus: make(focus, focusVolume) })
        const play = (audio: HTMLAudioElement | null, restart = true) => {
            if (!audio || !w.__soundOn) return
            if (restart) audio.currentTime = 0
            audio.play().catch(() => {
                // Autoplay is blocked until the visitor interacts: retry once they do
                const retry = () => w.__soundOn && audio.play().catch(() => {})
                document.addEventListener("pointerdown", retry, { once: true })
                document.addEventListener("keydown", retry, { once: true })
            })
        }
        const apply = () => {
            if (w.__soundOn) play(p.ambient, false)
            else p.ambient?.pause()
        }
        play(p.entrance)
        apply()
        const onOver = (event: Event) => {
            const target = (event.target as Element | null)?.closest?.(INTERACTIVE)
            const from = ((event as MouseEvent).relatedTarget as Element | null)?.closest?.(INTERACTIVE)
            if (target && target !== from) play(p.over)
        }
        const onFocus = (event: Event) => (event.target as Element | null)?.matches?.(INTERACTIVE) && play(p.focus)
        const onToggle = () => {
            try { window.localStorage.setItem("soundscape", w.__soundOn ? "on" : "off") } catch {}
            apply()
        }
        document.addEventListener("mouseover", onOver)
        document.addEventListener("focusin", onFocus)
        window.addEventListener(EVENT, onToggle)
        return () => {
            document.removeEventListener("mouseover", onOver)
            document.removeEventListener("focusin", onFocus)
            window.removeEventListener(EVENT, onToggle)
            Object.values(p).forEach((audio) => audio?.pause())
        }
    }, [isCanvas, ambient, entrance, over, focus])

    if (!isCanvas) return <div aria-hidden style={{ ...style, position: "relative", width: 0, height: 0 }} />
    return (
        <div style={{ ...style, position: "relative", padding: "6px 12px", borderRadius: 999, background: "rgba(76, 74, 75, 0.85)", color: "#f7f4f4", font: "500 12px/1.2 Rubik, sans-serif", width: "max-content" }}>
            ♪ Soundscape
        </div>
    )
}

Soundscape.displayName = "Soundscape"

const file = (title: string) => ({ type: ControlType.File as const, title, allowedFileTypes: ["mp3", "ogg", "wav", "m4a"] })
const volume = (title: string, defaultValue: number) => ({ type: ControlType.Number as const, title, min: 0, max: 1, step: 0.05, defaultValue })

addPropertyControls(Soundscape, {
    ambient: file("Ambient loop"),
    ambientVolume: volume("Ambient volume", 0.15),
    entrance: file("Entrance"),
    entranceVolume: volume("Entrance volume", 0.2),
    over: file("Hover sound"),
    overVolume: volume("Hover volume", 0.4),
    focus: file("Focus sound"),
    focusVolume: volume("Focus volume", 0.3),
    mobileMuted: { type: ControlType.Boolean, title: "Muted on mobile", description: "Start silent under 1280px, like the original site.", defaultValue: true },
})
