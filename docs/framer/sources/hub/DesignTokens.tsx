import type { CSSProperties } from "react"

const TOKENS: Record<string, string> = {
    "c621d577-caec-4cb9-86d1-0b114032ed85": "rgb(0, 0, 41)", // Deep black
    "7a8dad82-8999-4628-9f5f-954c4fdae307": "rgb(255, 255, 255)", // Titanium white
    "460f4701-c561-46f0-922a-21c75722116d": "rgb(78, 75, 76)", // Soil
    "25337f9b-8045-42c2-b678-ea8ab3838854": "rgb(112, 107, 109)", // Dry soil
    "418587b2-6166-4993-89bd-429bf7f8e95e": "rgb(158, 154, 155)", // Sandstone
    "c0bb1db3-740d-4d61-b9f7-0199373d1cac": "rgb(201, 197, 197)", // Clay
    "d91a2154-c0af-4274-bc6a-c91149f77ccf": "rgb(246, 244, 243)", // Cream
    "ae4bdddc-ab73-4038-bdb1-964e3cdddae0": "rgb(245, 213, 71)", // Creamy sun
    "0e9a0799-1202-4663-939c-77dffc8ba04a": "rgb(100, 178, 252)", // Clear water
    "c5cd07c5-078f-439d-a328-5e48f4b45620": "rgb(200, 228, 254)", // Soft wind
    "962a9c97-3d93-4d94-8144-bcf866dab2bb": "rgb(225, 210, 244)", // Candy floss
    "c9998273-895a-4b72-8a54-6f17d6801c35": "rgb(255, 255, 254)", // Solid
    "6ed2b007-d69f-472f-b138-0d4fb52e3bd6": "rgb(225, 210, 243)", // Challenge
    "4deb5dea-d084-4488-9929-f59bddf48a3b": "rgb(200, 228, 253)", // Soft
    "26a56b83-c6ad-44a0-a820-df4cae1b916c": "rgb(199, 228, 253)", // Gradient top
    "d6a30332-3c53-4307-b1c4-3b38f4a850e0": "rgb(224, 210, 243)", // Gradient middle
    "a26ba151-eb71-40a2-b042-dd9cfdd481fb": "rgb(245, 213, 70)", // Gradient bottom
}

// Layout rules a canvas layer can't express: the Button's label shrinks to fit a narrow button
// (two lines at most, then an ellipsis — the text truncation of the layer) instead of overflowing
const LAYOUT = `[data-framer-name="Pill"]:has(> [data-framer-name="Label"]) { width: max-content !important; max-width: 100% !important; } [data-framer-name="Pill"] > [data-framer-name="Label"] { width: max-content !important; flex-shrink: 1 !important; min-width: 0 !important; } [data-framer-name="Pill"] > [data-framer-name="Label"] > * { width: max-content !important; max-width: 100% !important; flex-shrink: 1 !important; min-width: 0 !important; }`
// The Text Link's label wraps when its container is too narrow; its single underline stays under the last line
// (:has() can't be nested: the link root is matched by its children, its container by its grandchildren)
const TEXT_LINK = `[data-framer-name="Label"]:has(> [data-framer-name="Underline"])`
const WRAP = `:where(*):has(> [data-framer-name="Label"] > [data-framer-name="Underline"]), :where(*):has(> * > [data-framer-name="Label"] > [data-framer-name="Underline"]) { max-width: 100% !important; min-width: 0 !important; flex-shrink: 1 !important; } ${TEXT_LINK} { max-width: 100% !important; min-width: 0 !important; flex-shrink: 1 !important; } ${TEXT_LINK} > :not([data-framer-name="Underline"]) { width: max-content !important; max-width: 100% !important; min-width: 0 !important; flex-shrink: 1 !important; } ${TEXT_LINK} > :not([data-framer-name="Underline"]), ${TEXT_LINK} > :not([data-framer-name="Underline"]) * { white-space: normal !important; }`

// The Footer's tag pill: as wide as its content, at most its container, its items wrapping onto a second row when needed
const TAG = `[data-framer-name="Tag"]:has([data-framer-name="Label"] > [data-framer-name="Underline"]) { width: max-content !important; max-width: 100% !important; flex-wrap: wrap !important; row-gap: 2px !important; } [data-framer-name="Tag"] > * { flex-shrink: 0; }`

const CSS = `:where(:root) { ${Object.entries(TOKENS).map(([id, value]) => `--token-${id}: ${value};`).join(" ")} } ${LAYOUT} ${WRAP} ${TAG}`

/**
 * Design Tokens — makes the design system's colours available wherever this component goes.
 *
 * The design system's colours (and a few layout rules), carried by every component of the hub.
 * A component imported into another project brings its layers and text styles, but its
 * colours point at this project's colour styles (--token-…), which don't exist there.
 * This invisible component declares them, so imported components keep their colours,
 * on the canvas as on the site. In the hub itself the colour styles are the source;
 * the values below are copied from them (regenerate when a colour style changes).
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function DesignTokens(props: { style?: CSSProperties }) {
    return (
        <div aria-hidden style={{ ...props.style, position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}>
            <style>{CSS}</style>
        </div>
    )
}

DesignTokens.displayName = "Design Tokens"
