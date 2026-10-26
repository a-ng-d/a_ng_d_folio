import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType } from "framer"

interface LazyImageProps {
    image: { src?: string; srcSet?: string; alt?: string } | string
    /** Alt — Describe the image for someone who can't see it. */
    alt: string
    fit: "cover" | "contain"
    /** Size — Fill frame takes the size of its frame; Natural takes the image's own ratio (auto height). */
    size: "fill" | "natural"
    radius: number
    loadingColors: string[]
    /** Rise — How far below its place the image starts. */
    rise: number
    /** Magnify — Click opens the image full screen; scroll or click closes it. */
    magnify: boolean
    backdrop: string
    style?: CSSProperties
}

/**
 * Lazy Image — an image that rises into place once it has loaded.
 *
 * The frame always breathes through the three accent colours
 * (seen while loading, and through transparent images); once loaded, the picture rises
 * into place and fades in.
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any
 */
export default function LazyImage(props: LazyImageProps) {
    const { image, alt, fit, size, radius, loadingColors, rise, magnify, backdrop, style } = props
    const natural = size === "natural"
    const [zoomed, setZoomed] = useState(false)
    const src = typeof image === "string" ? image : image?.src
    const srcSet = typeof image === "string" ? undefined : image?.srcSet
    const [loaded, setLoaded] = useState(false)
    const img = useRef<HTMLImageElement>(null)
    const id = useRef(`li-${Math.random().toString(36).slice(2, 8)}`).current
    const colors = loadingColors?.length ? loadingColors : ["#F5D547", "#C5E1FD", "#E0D2F4"]

    useEffect(() => {
        setLoaded(false)
        if (img.current?.complete && img.current.naturalWidth > 0) setLoaded(true)
    }, [src])

    // Click to see it big; any scroll, key or click closes it
    useEffect(() => {
        if (!zoomed) return
        const close = () => setZoomed(false)
        window.addEventListener("wheel", close, { passive: true })
        window.addEventListener("keydown", close)
        window.addEventListener("touchmove", close, { passive: true })
        return () => { window.removeEventListener("wheel", close); window.removeEventListener("keydown", close); window.removeEventListener("touchmove", close) }
    }, [zoomed])
    const label = alt || (typeof image === "string" ? "" : image?.alt) || ""

    return (
        <div onClick={() => magnify && loaded && setZoomed(true)} style={{ ...style, position: "relative", width: "100%", height: natural ? "auto" : "100%", minHeight: natural && !loaded ? 160 : undefined, overflow: "hidden", borderRadius: radius, cursor: magnify && loaded ? "zoom-in" : undefined }}>
            {zoomed && typeof document !== "undefined" && createPortal(
                <div role="dialog" aria-label={label} onClick={(e) => { e.stopPropagation(); setZoomed(false) }} style={{ position: "fixed", inset: 0, zIndex: 100, background: backdrop, display: "flex", alignItems: "center", justifyContent: "center", padding: "4vw", cursor: "zoom-out" }}>
                    <img src={src} srcSet={srcSet} alt={label} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
                </div>,
                document.body
            )}
            <style>{`@keyframes ${id} { 0%,100% { background-color: ${colors[0]} } 33% { background-color: ${colors[1 % colors.length]} } 66% { background-color: ${colors[2 % colors.length]} } }`}</style>
            <div aria-hidden style={{ position: "absolute", inset: 0, animation: `${id} 1.6s linear infinite` }} />
            {src && (
                <img
                    ref={img}
                    src={src}
                    srcSet={srcSet}
                    alt={label}
                    loading="lazy"
                    decoding="async"
                    onLoad={() => setLoaded(true)}
                    style={{
                        position: natural ? "relative" : "absolute",
                        inset: natural ? undefined : 0,
                        display: "block",
                        width: "100%",
                        height: natural ? "auto" : "100%",
                        objectFit: fit,
                        borderRadius: radius,
                        transform: loaded ? "translateY(0)" : `translateY(${rise}%)`,
                        opacity: loaded ? 1 : 0,
                        transition: "transform .8s cubic-bezier(.03, .85, .36, 1), opacity .8s cubic-bezier(.03, .85, .36, 1)",
                    }}
                />
            )}
        </div>
    )
}

LazyImage.displayName = "Lazy Image"

addPropertyControls(LazyImage, {
    image: { type: ControlType.ResponsiveImage, title: "Image" },
    alt: { type: ControlType.String, title: "Alt", defaultValue: "", description: "Describe the image for someone who can't see it." },
    fit: { type: ControlType.Enum, title: "Fit", options: ["cover", "contain"], optionTitles: ["Cover", "Contain"], displaySegmentedControl: true, defaultValue: "cover" },
    size: { type: ControlType.Enum, title: "Size", options: ["fill", "natural"], optionTitles: ["Fill frame", "Natural"], displaySegmentedControl: true, defaultValue: "fill", description: "Natural takes the image's own ratio, with an auto height." },
    radius: { type: ControlType.Number, title: "Radius", min: 0, max: 64, unit: "px", defaultValue: 16 },
    rise: { type: ControlType.Number, title: "Rise", min: 0, max: 100, unit: "%", defaultValue: 50, description: "How far below its place the image starts." },
    magnify: { type: ControlType.Boolean, title: "Magnify", defaultValue: true, description: "Click opens the image full screen; scroll or click closes it." },
    backdrop: { type: ControlType.Color, title: "Backdrop", defaultValue: "rgba(247, 244, 244, 0.9)", hidden: (p: any) => !p.magnify },
    loadingColors: { type: ControlType.Array, title: "Loading", control: { type: ControlType.Color }, defaultValue: ["#F5D547", "#C5E1FD", "#E0D2F4"] },
})
