import type { ComponentType } from "react"
import { useLocaleInfo } from "framer"

/**
 * Code override for a link that switches the site's language (the Text Link of the Footer).
 * The link shows the next locale in its own language ("Français", "English"…) and switches
 * to it on click; with a single locale on the site, the link and the separator before it hide.
 *
 * @packageDocumentation
 */

/** A locale's name in its own language, from its code (falls back to the site's name). */
function ownName(locale: { code: string; name: string }): string {
    try {
        // the language itself, not its regional variant ("English", not "American English")
        const base = locale.code.split("-")[0]
        const name = new Intl.DisplayNames([base], { type: "language" }).of(base)
        if (name) return name.charAt(0).toLocaleUpperCase(base) + name.slice(1)
    } catch {}
    return locale.name
}

/** withLanguageSwitch — put it on the language link: label = next locale, click = switch to it. */
export function withLanguageSwitch(Component): ComponentType {
    return (props: any) => {
        const { activeLocale, locales, setLocale } = useLocaleInfo()
        if (!locales || locales.length < 2) return null
        const index = Math.max(0, locales.findIndex((l) => l.id === activeLocale?.id))
        const next = locales[(index + 1) % locales.length]
        const label = ownName(next)
        const go = (e: any) => {
            e.preventDefault()
            e.stopPropagation()
            setLocale(next)
        }
        // The link component doesn't forward events or attributes to its root: wrap it
        return (
            <span
                lang={next.code}
                role="link"
                tabIndex={0}
                aria-label={label}
                onClickCapture={go}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") go(e) }}
                style={{ display: "inline-flex", cursor: "pointer", outline: "none" }}
            >
                <Component {...props} label={label} />
            </span>
        )
    }
}

/** withLanguageSeparator — put it on the separator before the language link: hidden with a single locale. */
export function withLanguageSeparator(Component): ComponentType {
    return (props: any) => {
        const { locales } = useLocaleInfo()
        if (!locales || locales.length < 2) return null
        return <Component {...props} />
    }
}
