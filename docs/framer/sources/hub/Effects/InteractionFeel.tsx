import { useEffect } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface InteractionFeelProps {
    /** Targets — CSS selector of the elements to animate. Links inside rich text are always left alone. */
    selector: string
    exclude: string
    amplitude: number
    duration: number
    focusScale: number
    activeScale: number
    focusColor: string
    ringWidth: number
    /** Wrap — Links that may break onto several lines instead of overflowing. */
    wrapTargets: string
    selectionText: string
    selectionBackground: string
    /** Extra CSS — Site-wide rules appended after the interaction states (e.g. hover colours). */
    extraCSS: string
    style?: CSSProperties
}

const ID = "interaction-feel"

function css(p: InteractionFeelProps) {
    const target = `:is(${p.selector}):not(${p.exclude || "#__none"}):not([data-framer-component-type="RichTextContainer"] *)`
    const a = p.amplitude
    const steps = [0, -1, 0.9, -0.8, 0.7, -0.6, 0.5, -0.4, 0.3, -0.2, 0]
    const frames = steps.map((k, i) => `${i * 10}% { translate: ${(a * k).toFixed(2)}px 0 }`).join(" ")
    const ease = "cubic-bezier(.03, .85, .36, 1)"
    return `
@keyframes ${ID}-excited { ${frames} }
${target} { transition: scale ${p.duration}s ${ease}, outline-color ${p.duration}s ${ease}; outline: ${p.ringWidth}px solid transparent; outline-offset: 0px; }
@media (hover: hover) and (pointer: fine) {
  ${target}:hover { animation: ${ID}-excited ${p.duration}s ${ease}; }
}
${target}:focus-visible { scale: ${p.focusScale}; outline-color: ${p.focusColor}; z-index: 2; }
${target}:active { scale: ${p.activeScale}; z-index: 2; }
${p.wrapTargets ? `:is(${p.wrapTargets}), :is(${p.wrapTargets}) *, :has(> :is(${p.wrapTargets})) { max-width: 100%; min-width: 0; flex-shrink: 1; }` : ""}
::selection { color: ${p.selectionText}; background: ${p.selectionBackground}; }
@media (prefers-reduced-motion: reduce) {
  ${target}:hover { animation: none; }
  ${target}:focus-visible, ${target}:active { scale: 1; }
}
${p.extraCSS || ""}`
}

/**
 * Interaction Feel — hover shake, focus ring and press squeeze for every link and button.
 *
 * Site-wide interaction states: an "excited" shake on hover, a focus ring that grows the element, a squeeze when pressed.
 * Drop one instance in the layout template; it styles every matching link and button.
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function InteractionFeel(props: InteractionFeelProps) {
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    useEffect(() => {
        if (isCanvas || typeof document === "undefined") return
        let tag = document.getElementById(ID) as HTMLStyleElement | null
        if (!tag) {
            tag = document.createElement("style")
            tag.id = ID
            document.head.appendChild(tag)
        }
        tag.textContent = css(props)
    }, [isCanvas, props.selector, props.exclude, props.amplitude, props.duration, props.focusScale, props.activeScale, props.focusColor, props.ringWidth, props.selectionText, props.selectionBackground, props.wrapTargets, props.extraCSS])

    if (isCanvas)
        return <div style={{ ...props.style, position: "relative", padding: "6px 12px", borderRadius: 999, background: "rgba(76,74,75,.85)", color: "#f7f4f4", font: "500 12px/1.2 Rubik, sans-serif", width: "max-content" }}>Interaction Feel</div>
    return <div style={{ ...props.style, position: "relative", width: 0, height: 0 }} />
}

InteractionFeel.displayName = "Interaction Feel"

addPropertyControls(InteractionFeel, {
    selector: { type: ControlType.String, title: "Targets", defaultValue: "a[href], button", description: "CSS selector of the elements to animate. Links inside rich text are always left alone." },
    exclude: { type: ControlType.String, title: "Exclude", defaultValue: '[data-framer-name="Logotype"]' },
    amplitude: { type: ControlType.Number, title: "Shake", min: 0, max: 32, step: 1, unit: "px", defaultValue: 8 },
    duration: { type: ControlType.Number, title: "Duration", min: 0.1, max: 2, step: 0.05, unit: "s", defaultValue: 0.4 },
    focusScale: { type: ControlType.Number, title: "Focus scale", min: 1, max: 1.5, step: 0.005, defaultValue: 1.125 },
    activeScale: { type: ControlType.Number, title: "Press scale", min: 0.5, max: 1, step: 0.005, defaultValue: 0.875 },
    focusColor: { type: ControlType.Color, title: "Focus ring", defaultValue: "hsl(209, 96%, 69%)" },
    wrapTargets: { type: ControlType.String, title: "Wrap", defaultValue: 'a[data-framer-name^="Regular"], a[data-framer-name^="Small"], a[data-framer-name^="Large"]', description: "Links that may break onto several lines instead of overflowing." },
    selectionText: { type: ControlType.Color, title: "Selection text", defaultValue: "rgb(76, 74, 75)" },
    selectionBackground: { type: ControlType.Color, title: "Selection", defaultValue: "rgb(196, 225, 253)" },
    ringWidth: { type: ControlType.Number, title: "Ring width", min: 0, max: 12, step: 1, unit: "px", defaultValue: 4 },
    extraCSS: { type: ControlType.String, title: "Extra CSS", defaultValue: "", displayTextArea: true, description: "Site-wide rules appended after the interaction states (e.g. hover colours)." },
})
