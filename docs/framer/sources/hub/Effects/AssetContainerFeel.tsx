import { useEffect, useState } from "react"
import type { ComponentType } from "react"

/**
 * Code override for the Asset Container (the lab card). The canvas keeps the native card —
 * variants Default (thumbnail) and Open (the full asset), toggled by its own tap — and this
 * override adds the behaviour around it:
 * - hover shakes the card, keyboard focus grows it with a clear water ring, press squeezes it
 * - Enter or Space opens / closes it, Escape closes it
 * - one card open at a time: opening a card closes the others ("asset-container:open" event)
 * - the open card scrolls into view and takes the width of its asset (video or animated image),
 *   so the media shows whole, at its own ratio
 *
 * @packageDocumentation
 */

const SHEET = "asset-container-feel"
const EASE = "cubic-bezier(.03, .85, .36, 1)"
const WATER = "var(--token-0e9a0799-1202-4663-939c-77dffc8ba04a, rgb(100, 178, 251))"
const CSS = `
@keyframes asset-excited { 0%,100% { translate: 0 0 } 10% { translate: -8px 0 } 20% { translate: 7px 0 } 30% { translate: -6px 0 } 40% { translate: 5px 0 } 50% { translate: -4px 0 } 60% { translate: 3px 0 } 70% { translate: -2px 0 } 80% { translate: 1px 0 } }
[data-asset-card] { outline: none !important; transition: scale .4s ${EASE}, box-shadow .4s ease, width .6s ${EASE} !important; }
@media (hover: hover) and (pointer: fine) { [data-asset-card]:hover { animation: asset-excited .4s ${EASE}; } }
[data-asset-card]:focus-visible { scale: 1.04; z-index: 2; box-shadow: 0 0 0 4px ${WATER} !important; }
[data-asset-card]:active { scale: .96; }
@media (prefers-reduced-motion: reduce) { [data-asset-card]:hover { animation: none; } [data-asset-card]:focus-visible, [data-asset-card]:active { scale: 1; } [data-asset-card] { transition: none !important; } }`

/**
 * An id for the DOM attribute that finds the card again. Only set once mounted: the
 * server-rendered HTML may hold a different id, and hydration doesn't patch attributes.
 */
function useClientId(prefix: string): string {
    const [id, setId] = useState("")
    useEffect(() => setId(prefix + Math.random().toString(36).slice(2, 10)), [])
    return id
}

/** Replays a tap: the card's own tap gesture listens to pointer events, not to click(). */
function tap(node: HTMLElement) {
    const r = node.getBoundingClientRect()
    const at = { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: "mouse", button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }
    node.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1 }))
    node.dispatchEvent(new PointerEvent("pointerup", { ...at, buttons: 0 }))
    node.dispatchEvent(new MouseEvent("click", at))
}

/** Width/height ratio of the card's asset, once known (video metadata or image size). */
function ratioOf(card: HTMLElement): Promise<number | null> {
    const video = card.querySelector("video") as HTMLVideoElement | null
    if (video && video.getClientRects().length) {
        if (video.videoWidth) return Promise.resolve(video.videoWidth / video.videoHeight)
        return new Promise((resolve) => video.addEventListener("loadedmetadata", () => resolve(video.videoWidth / video.videoHeight || null), { once: true }))
    }
    const image = Array.from(card.querySelectorAll('[data-framer-name="Animated image"] img')).find((i) => (i as HTMLElement).getClientRects().length) as HTMLImageElement | undefined
    if (image) {
        if (image.naturalWidth) return Promise.resolve(image.naturalWidth / image.naturalHeight)
        return new Promise((resolve) => image.addEventListener("load", () => resolve(image.naturalWidth / image.naturalHeight || null), { once: true }))
    }
    return Promise.resolve(null)
}

/**
 * withAssetContainer — put it on the root of the Asset Container (both variants). Adds the
 * interaction states, the keyboard, the "one open at a time" rule and the asset-sized open card.
 */
export function withAssetContainer(Component): ComponentType {
    return (props: any) => {
        const id = useClientId("asset")
        useEffect(() => {
            if (typeof document === "undefined" || !id) return
            if (!document.getElementById(SHEET)) {
                const tag = document.createElement("style")
                tag.id = SHEET
                tag.textContent = CSS
                document.head.appendChild(tag)
            }
            const card = document.querySelector(`[data-asset-card="${id}"]`) as HTMLElement | null
            if (!card) return
            const isOpen = () => card.dataset.framerName === "Open"
            let sized = 0
            const fit = async () => {
                const run = ++sized
                if (!isOpen()) { card.style.width = ""; return }
                const ratio = await ratioOf(card)
                const asset = card.querySelector('[data-framer-name="Asset"]') as HTMLElement | null
                if (run !== sized || !ratio || !asset || !isOpen()) return
                const frame = card.offsetWidth - asset.clientWidth
                card.style.width = `${Math.round(asset.clientHeight * ratio + frame)}px`
            }
            let wasOpen = isOpen()
            const onChange = () => {
                const open = isOpen()
                card.setAttribute("aria-expanded", String(open))
                if (open === wasOpen) return
                wasOpen = open
                fit()
                if (open) {
                    window.dispatchEvent(new CustomEvent("asset-container:open", { detail: { id } }))
                    window.setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" }), 450)
                }
            }
            // The variant shows in the root's data-framer-name: watch it
            const observer = new MutationObserver(onChange)
            observer.observe(card, { attributes: true, attributeFilter: ["data-framer-name"] })
            // Another card opened: close this one (its own tap toggles the variant)
            const onOther = (e: Event) => { if ((e as CustomEvent).detail?.id !== id && isOpen()) tap(card) }
            // Enter is handled by the card's own tap; Space and Escape are added here
            const onKey = (e: KeyboardEvent) => {
                if (e.key === " ") { e.preventDefault(); tap(card) }
                else if (e.key === "Escape" && isOpen()) tap(card)
            }
            window.addEventListener("asset-container:open", onOther)
            card.addEventListener("keydown", onKey)
            card.setAttribute("aria-expanded", String(isOpen()))
            fit()
            return () => {
                observer.disconnect()
                window.removeEventListener("asset-container:open", onOther)
                card.removeEventListener("keydown", onKey)
            }
        }, [id])
        return <Component {...props} data-asset-card={id || undefined} tabIndex={0} role="button" />
    }
}
