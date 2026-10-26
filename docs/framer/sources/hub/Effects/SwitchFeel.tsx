import { useEffect, useState } from "react"
import type { ComponentType } from "react"

/**
 * Code override for the Switch component. The canvas keeps the native
 * Switch (Label, Slide, Knob, Particles; variants Off / On and their Dark versions);
 * this override only adds behaviour:
 * - Space or Enter work like a click (the tap itself switches the variant natively)
 * - the knob squashes as it slides
 * - hover shakes the switch, focus grows the slide with a clear water ring, press squeezes it
 *
 * @packageDocumentation
 */

const SHEET = "switch-feel"
const EASE = "cubic-bezier(.03, .85, .36, 1)"
const WATER = "var(--token-0e9a0799-1202-4663-939c-77dffc8ba04a, rgb(100, 178, 251))"
const CSS = `
@keyframes switch-excited { 0%,100% { translate: 0 0 } 10% { translate: -8px 0 } 20% { translate: 7px 0 } 30% { translate: -6px 0 } 40% { translate: 5px 0 } 50% { translate: -4px 0 } 60% { translate: 3px 0 } 70% { translate: -2px 0 } 80% { translate: 1px 0 } }
@keyframes switch-squash-a { 0%, 100% { scale: 1 1 } 50% { scale: 1.4 .6 } }
@keyframes switch-squash-b { 0%, 100% { scale: 1 1 } 50% { scale: 1.4 .6 } }
[data-switch] { cursor: pointer; outline: none !important; }
@media (hover: hover) and (pointer: fine) { [data-switch]:hover { animation: switch-excited .4s ${EASE}; } }
[data-switch] [data-framer-name="Slide"] { transition: scale .4s ${EASE}, box-shadow .4s ease; }
[data-switch]:focus-visible [data-framer-name="Slide"] { scale: 1.125; box-shadow: 0 0 0 4px ${WATER} !important; z-index: 2; }
[data-switch]:active [data-framer-name="Slide"] { scale: .875; }
[data-switch][data-squash="a"] [data-framer-name="Knob"] { animation: switch-squash-a .4s cubic-bezier(.86, .12, .12, .86); }
[data-switch][data-squash="b"] [data-framer-name="Knob"] { animation: switch-squash-b .4s cubic-bezier(.86, .12, .12, .86); }
@media (prefers-reduced-motion: reduce) { [data-switch]:hover, [data-switch] [data-framer-name="Knob"] { animation: none !important; } }`

/**
 * An id for the DOM attributes that tie the pieces together. It is only set once mounted:
 * the server-rendered HTML may hold a different id, and hydration doesn't patch attributes.
 */
function useClientId(prefix: string): string {
    const [id, setId] = useState("")
    useEffect(() => setId(prefix + Math.random().toString(36).slice(2, 10)), [])
    return id
}

/**
 * withSwitch — put it on the root of the Switch component. Adds keyboard support (Space / Enter
 * replay a press), the knob squash, the hover shake and the focus ring, and announces every
 * change on the window as "switch:change" { label, on, element }.
 */
export function withSwitch(Component): ComponentType {
    return (props: any) => {
        // The variants switch natively on tap (Off ↔ On) and fire Turn On / Turn Off;
        // the override reads the current variant from the layer name
        const id = useClientId("sw")
        const [squash, setSquash] = useState<"a" | "b" | undefined>(undefined)
        const [on, setOn] = useState(false)
        const el = () => {
            if (typeof document === "undefined") return null
            const all = Array.from(document.querySelectorAll(`[data-switch="${id}"]`)) as HTMLElement[]
            return all.find((e) => e.getClientRects().length > 0) || all[0] || null
        }
        useEffect(() => {
            if (typeof document === "undefined") return
            if (!document.getElementById(SHEET)) {
                const tag = document.createElement("style")
                tag.id = SHEET
                tag.textContent = CSS
                document.head.appendChild(tag)
            }
            const node = el()
            if (!node) return
            // Every change is announced on the window: "switch:change" with { label, on, element }
            let last: boolean | null = null
            const read = () => {
                const now = /^On/.test(node.dataset.framerName || "")
                setOn(now)
                if (last !== null && last !== now) {
                    const label = (node.querySelector('[data-framer-name="Label"]') as HTMLElement | null)?.innerText?.trim() || ""
                    window.dispatchEvent(new CustomEvent("switch:change", { detail: { label, on: now, element: node } }))
                }
                last = now
            }
            read()
            const watch = new MutationObserver(read)
            watch.observe(node, { attributes: true, attributeFilter: ["data-framer-name"] })
            return () => watch.disconnect()
        }, [id])
        return (
            <Component
                {...props}
                data-switch={id || undefined}
                data-squash={squash}
                role="switch"
                aria-checked={on}
                tabIndex={0}
                onClick={(e) => { props.onClick?.(e); setSquash((v) => (v === "a" ? "b" : "a")) }}
                onKeyDown={(e) => {
                    if (e.key !== " " && e.key !== "Enter") return
                    e.preventDefault()
                    // Framer's tap listens to pointer events: replay a press on the switch
                    const node = e.currentTarget as HTMLElement
                    const r = node.getBoundingClientRect()
                    const at = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: "mouse", button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }
                    node.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1 }))
                    node.dispatchEvent(new PointerEvent("pointerup", { ...at, buttons: 0 }))
                    node.dispatchEvent(new MouseEvent("click", at))
                }}
            />
        )
    }
}
