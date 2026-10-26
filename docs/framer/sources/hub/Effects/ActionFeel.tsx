import { useEffect } from "react"
import type { ComponentType } from "react"

/**
 * Code overrides for the feel of pressable components: an "excited" shake on hover
 * (mouse only), a focus state and a squeeze on press. Put one on the root layer of a
 * component; each export gives a different focus look. Reduced motion is respected.
 *
 * @packageDocumentation
 */

const SHEET = "action-feel"
const EASE = "cubic-bezier(.03, .85, .36, 1)"
const WATER =
    "var(--token-0e9a0799-1202-4663-939c-77dffc8ba04a, rgb(100, 178, 251))"
const WIND =
    "var(--token-c5cd07c5-078f-439d-a328-5e48f4b45620, rgb(200, 228, 254))"
const GRADIENT =
    "linear-gradient(180deg, var(--token-c5cd07c5-078f-439d-a328-5e48f4b45620, #C8E4FE) 0%, var(--token-962a9c97-3d93-4d94-8144-bcf866dab2bb, #E5D5F6) 75%, var(--token-ae4bdddc-ab73-4038-bdb1-964e3cdddae0, #F5D547) 100%)"
// The Text Link underline on hover, per size: height, left shift, bottom
const UNDERLINE: Record<string, [number, number, number]> = {
    Regular: [18, 8, -4],
    Small: [12, 4, -2],
    Large: [24, 12, -6],
}

const CSS = `
@keyframes feel-excited { 0%,100% { translate: 0 0 } 10% { translate: -8px 0 } 20% { translate: 7px 0 } 30% { translate: -6px 0 } 40% { translate: 5px 0 } 50% { translate: -4px 0 } 60% { translate: 3px 0 } 70% { translate: -2px 0 } 80% { translate: 1px 0 } }
[data-feel] { transition: scale .4s ${EASE}, box-shadow .4s ease, background-color .4s ease; outline: none !important; }
@media (hover: hover) and (pointer: fine) { [data-feel]:hover { animation: feel-excited .4s ${EASE}; } }
[data-feel]:focus-visible { scale: 1.125; z-index: 2; }
[data-feel]:active { scale: .875; z-index: 2; }
[data-feel="ring"]:focus-visible { box-shadow: 0 0 0 4px ${WATER} !important; }
[data-feel="fill"]:focus-visible { background: ${GRADIENT} !important; box-shadow: 0 0 0 4px ${WATER} !important; }
[data-feel="fill"]:focus-visible [data-framer-name="Surface"] { inset: 4px !important; width: auto !important; height: auto !important; opacity: 1 !important; }
[data-feel="option"]:hover, [data-feel="option"]:focus-visible { background-color: ${WIND} !important; }
[data-feel="option"]:focus-visible { box-shadow: 0 0 0 4px ${WATER} !important; }
${Object.entries(UNDERLINE)
    .map(
        ([size, [h, l, b]]) =>
            `[data-feel="underline"][data-framer-name^="${size}"]:focus-visible [data-framer-name="Underline"] { background: ${WATER} !important; height: ${h}px !important; left: ${l}px !important; bottom: ${b}px !important; transition: all .4s ${EASE}; }`
    )
    .join("\n")}
@media (prefers-reduced-motion: reduce) { [data-feel]:hover { animation: none; } [data-feel]:focus-visible, [data-feel]:active { scale: 1; } }`

function useSheet() {
    useEffect(() => {
        if (typeof document === "undefined" || document.getElementById(SHEET))
            return
        const tag = document.createElement("style")
        tag.id = SHEET
        tag.textContent = CSS
        document.head.appendChild(tag)
    }, [])
}

function Feel({
    Component,
    look,
    props,
}: {
    Component: any
    look: string
    props: any
}) {
    useSheet()
    return <Component {...props} data-feel={look} />
}

/**
 * withButtonFeel — focus grows the button with a clear water ring
 */
export function withButtonFeel(Component): ComponentType {
    return (props: any) => (
        <Feel Component={Component} look="ring" props={props} />
    )
}

/**
 * withTextLinkFeel — focus takes the hover underline, recoloured clear water
 */
export function withTextLinkFeel(Component): ComponentType {
    return (props: any) => (
        <Feel Component={Component} look="underline" props={props} />
    )
}

/**
 * withRichLinkFeel — focus takes the hover fill (gradient edge, cream surface) with a clear water ring
 */
export function withRichLinkFeel(Component): ComponentType {
    return (props: any) => (
        <Feel Component={Component} look="fill" props={props} />
    )
}

/**
 * withOptionFeel — hover and focus fill with soft wind; focus adds the clear water ring
 */
export function withOptionFeel(Component): ComponentType {
    return (props: any) => (
        <Feel Component={Component} look="option" props={props} />
    )
}
