import { useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface Labels {
    place: string
    time: string
    light: string
    temperature: string
    humidity: string
    luminosity: string
}

interface LightNames {
    FLAT: string
    DAWN: string
    ZENITH: string
    DUSK: string
    NIGHT: string
    STORM: string
}

interface AmbienceReadoutProps {
    separator: string
    labels: Labels
    lights: LightNames
    showOnCanvas: boolean
    fill: string
    color: string
    font: CSSProperties
    style?: CSSProperties
}

const SAMPLE = { weather: { place: "Paris", temperature: 18.4, humidity: 62, luminosity: 412 }, lighting: "DUSK", clock: Date.UTC(2026, 8, 30, 17, 45) }

/**
 * Ambience Readout — shows the live readings of a Glitchscape Background.
 *
 * The readings the Glitchscape Background borrows from the visitor's world:
 * place, local time, light of the moment, temperature, humidity, irradiance.
 *
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
export default function AmbienceReadout(props: AmbienceReadoutProps) {
    const { separator, labels, lights, showOnCanvas, fill, color, font, style } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const [ambience, setAmbience] = useState<any>(null)

    useEffect(() => {
        if (typeof window === "undefined") return
        setAmbience((window as any).__glitchscapeAmbience ?? null)
        const on = (event: Event) => setAmbience((event as CustomEvent).detail)
        window.addEventListener("glitchscape:ambience", on)
        return () => window.removeEventListener("glitchscape:ambience", on)
    }, [])

    const data = ambience ?? (isCanvas && showOnCanvas ? SAMPLE : null)
    if (!data) return <div style={{ ...style, position: "relative", display: "none" }} />

    const w = data.weather
    const time = new Date(data.clock)
    const pad = (n: number) => String(n).padStart(2, "0")
    const parts: Array<[string, string]> = [
        [labels.place, w.place],
        [labels.time, `${pad(time.getHours())}:${pad(time.getMinutes())}`],
        [labels.light, (lights as any)[data.lighting] ?? data.lighting],
    ]
    if (w.temperature !== null && w.temperature !== undefined) parts.push([labels.temperature, `${Math.round(w.temperature)}°C`])
    if (w.humidity !== null && w.humidity !== undefined) parts.push([labels.humidity, `${Math.round(w.humidity)}%`])
    if (w.luminosity !== null && w.luminosity !== undefined) parts.push([labels.luminosity, `${Math.round(w.luminosity)} W/m²`])

    return (
        <div
            role="status"
            aria-label={parts.map(([label, value]) => `${label}: ${value}`).join(", ")}
            style={{ ...style, position: "relative", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, minHeight: 32, padding: "8px 16px", borderRadius: 16, background: fill, color, width: "max-content", maxWidth: "100%", transition: "background-color 3.2s cubic-bezier(.86,.12,.12,.86)", fontFamily: "Rubik, sans-serif", ...font }}
        >
            {parts.map(([label, value], index) => (
                <span key={label} style={{ display: "inline-flex", gap: 4 }}>
                    {index > 0 && <span aria-hidden>{separator}</span>}
                    <span title={label}>{value}</span>
                </span>
            ))}
        </div>
    )
}

AmbienceReadout.displayName = "Ambience Readout"

const text = (title: string, defaultValue: string) => ({ type: ControlType.String as const, title, defaultValue })

addPropertyControls(AmbienceReadout, {
    fill: { type: ControlType.Color, title: "Fill", defaultValue: "rgb(78, 75, 76)" },
    color: { type: ControlType.Color, title: "Text", defaultValue: "rgb(246, 244, 243)" },
    font: { type: ControlType.Font, title: "Font", controls: "extended", defaultFontType: "sans-serif", defaultValue: { fontSize: 16, lineHeight: "1em", letterSpacing: "0.025em" } },
    separator: text("Separator", "・"),
    showOnCanvas: { type: ControlType.Boolean, title: "Sample on canvas", defaultValue: true },
    labels: {
        type: ControlType.Object,
        title: "Labels",
        controls: { place: text("Place", "Location"), time: text("Time", "Local time"), light: text("Light", "Light of the moment"), temperature: text("Temperature", "Temperature"), humidity: text("Humidity", "Relative humidity"), luminosity: text("Luminosity", "Solar irradiance") },
    },
    lights: {
        type: ControlType.Object,
        title: "Light names",
        controls: { FLAT: text("Flat", "Flat light"), DAWN: text("Dawn", "Dawn"), ZENITH: text("Zenith", "Zenith"), DUSK: text("Dusk", "Dusk"), NIGHT: text("Night", "Night"), STORM: text("Storm", "Storm") },
    },
})
