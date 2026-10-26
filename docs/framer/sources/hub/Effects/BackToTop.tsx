import { useEffect, useState } from "react"
import type { ComponentType, CSSProperties, KeyboardEvent } from "react"
import { RenderTarget } from "framer"

/**
 * Code override for the Back to Top component: put it on the component's root.
 * The control stays hidden until the page has scrolled past a threshold, then fades in;
 * click, Enter or Space scroll back to the top — instantly when the visitor prefers
 * reduced motion. Always visible on the Framer canvas, so it can be edited.
 *
 * @packageDocumentation
 */

/** Scroll distance (px) after which the control appears. */
const THRESHOLD = 480
const EASE = "cubic-bezier(.03, .85, .36, 1)"

interface RootProps {
    style?: CSSProperties
    [key: string]: unknown
}

/** withBackToTop — appears after scrolling; brings the page back to the top. */
export function withBackToTop(Component: ComponentType<RootProps>): ComponentType<RootProps> {
    return (props: RootProps) => {
        const isCanvas = RenderTarget.current() === RenderTarget.canvas
        const [shown, setShown] = useState(isCanvas)

        useEffect(() => {
            if (isCanvas || typeof window === "undefined") return
            const onScroll = () => setShown(window.scrollY > THRESHOLD)
            onScroll()
            window.addEventListener("scroll", onScroll, { passive: true })
            return () => window.removeEventListener("scroll", onScroll)
        }, [isCanvas])

        const goUp = () => {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "Enter" && event.key !== " ") return
            event.preventDefault()
            goUp()
        }

        return (
            <Component
                {...props}
                role="button"
                tabIndex={shown ? 0 : -1}
                aria-hidden={!shown}
                onClick={goUp}
                onKeyDown={onKeyDown}
                style={{
                    ...props.style,
                    cursor: "pointer",
                    opacity: shown ? 1 : 0,
                    pointerEvents: shown ? "auto" : "none",
                    transition: `opacity 0.4s ${EASE}`,
                }}
            />
        )
    }
}
