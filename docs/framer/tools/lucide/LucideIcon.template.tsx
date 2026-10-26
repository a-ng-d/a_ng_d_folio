import { createElement } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType } from "framer"

/*
 * Icon data: the __COUNT__ icons of Lucide 0.469.0 (https://lucide.dev), stored as plain shape data
 * (element + attributes on a 24×24 grid) so nothing is fetched at runtime. Lucide license:
 *
__LICENSE__
 */
const TAGS = __TAGS__ as const
/** One icon: its elements as [tag index, attribute, value, attribute, value…]. */
type IconData = (number | string)[][]
const ICONS: Record<string, IconData> = {
__ICONS__
}

/** "Book Open", "BookOpen" or "book-open" → "BookOpen", the Lucide name. */
const pascal = (name: string) =>
    name
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .split(/[\s_-]+/)
        .filter(Boolean)
        .map((part) => part[0].toUpperCase() + part.slice(1).toLowerCase())
        .join("")

interface LucideIconProps {
    // Not "name": Framer passes the layer name under that key
    iconName: string
    fallback: string
    color: string
    strokeWidth: number
    absoluteStroke: boolean
    /** Accessible name; empty = decorative icon, hidden from assistive technologies. */
    label: string
    style?: CSSProperties
}

/**
 * Lucide Icon — any of the __COUNT__ Lucide icons, by name.
 *
 * The name can come from a plain text field (CMS, variables): "Book Open", "BookOpen" or "book-open".
 * Everything is bundled: no request at runtime.
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
export default function LucideIcon(props: LucideIconProps) {
    const { iconName, fallback, color, strokeWidth, absoluteStroke, label, style } = props
    const icon = ICONS[pascal(iconName || "")] || ICONS[pascal(fallback || "")]
    const fixed = absoluteStroke ? { vectorEffect: "non-scaling-stroke" } : {}
    const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true }
    return (
        <div {...a11y} style={{ ...style, position: "relative", width: "100%", height: "100%", color }}>
            {icon && (
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    width="100%"
                    height="100%"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ display: "block" }}
                >
                    {icon.map(([tag, ...pairs], i) => {
                        const attributes: Record<string, string> = {}
                        for (let k = 0; k + 1 < pairs.length; k += 2) attributes[String(pairs[k])] = String(pairs[k + 1])
                        return createElement(TAGS[Number(tag)], { key: i, ...attributes, ...fixed })
                    })}
                </svg>
            )}
        </div>
    )
}

LucideIcon.displayName = "Lucide Icon"

addPropertyControls(LucideIcon, {
    iconName: { type: ControlType.String, title: "Icon name", defaultValue: "Sparkles", description: "Any name from lucide.dev — Book Open, BookOpen or book-open." },
    fallback: { type: ControlType.String, title: "Fallback", defaultValue: "Circle", description: "Shown when the name matches no icon." },
    color: { type: ControlType.Color, title: "Color", defaultValue: "rgb(78, 75, 76)" },
    strokeWidth: { type: ControlType.Number, title: "Stroke", min: 0.5, max: 4, step: 0.25, defaultValue: 2 },
    absoluteStroke: { type: ControlType.Boolean, title: "Fixed stroke", defaultValue: false, description: "Keep the stroke width constant whatever the icon size." },
    label: { type: ControlType.String, title: "Label", defaultValue: "", description: "Accessible name. Leave empty when the icon is decorative." },
})
