import { createContext, useContext, useEffect, useRef, useState } from "react"
import type { ComponentType } from "react"

/**
 * Code overrides that make the Dropdown component work.
 * The canvas keeps the native pieces — Label, Button, Dropdown List, Dropdown Option —
 * and these overrides only add behaviour, one per layer (see each export below).
 * Every choice is announced on the window as "dropdown:change" { label, value, index, element }.
 *
 * @packageDocumentation
 */

type Dropdown = {
    id: string
    open: boolean
    value: string | null
    top: number
    /** Height cap when the list is taller than the room it has (it then scrolls), or null */
    maxHeight: number | null
    setValue: (v: string) => void
    toggle: (open: boolean) => void
    choose: (v: string) => void
    inside: { current: boolean }
}

const Ctx = createContext<Dropdown | null>(null)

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
 * The element matching `selector` that is actually displayed, or the first one if none is.
 */
const shown = (selector: string, within: ParentNode = document): HTMLElement | null => {
    const all = Array.from(within.querySelectorAll(selector)) as HTMLElement[]
    return all.find((e) => e.getClientRects().length > 0) || all[0] || null
}
/** Space kept between the list and the edges of the visible area. */
const MARGIN = 8

/**
 * The visible area the list must stay inside: the viewport, cut by every ancestor
 * that clips its content (overflow hidden, clip, auto or scroll — a section, a
 * carousel, a card…). Only the vertical extent matters: the list is as wide as its button.
 */
const boundsOf = (el: HTMLElement): { top: number; bottom: number } => {
    let top = 0, bottom = window.innerHeight
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (getComputedStyle(p).overflowY === "visible") continue
        const r = p.getBoundingClientRect()
        top = Math.max(top, r.top)
        bottom = Math.min(bottom, r.bottom)
    }
    return { top, bottom }
}

/** Options of the displayed list of a dropdown, in order. */
const optionsOf = (id: string): HTMLElement[] => {
    const list = shown(`[data-dd-list="${id}"]`)
    return list ? (Array.from(list.querySelectorAll(`[data-dd-option="${id}"]`)) as HTMLElement[]) : []
}


// The trigger takes the keyboard focus; its Button shows it (see ActionFeel.tsx)
const SHEET = "dropdown-feel"
const CSS = `
[data-dd-trigger]:focus-visible [data-feel="ring"]:not([data-dd-list] *) { scale: 1.125; box-shadow: 0 0 0 4px var(--token-0e9a0799-1202-4663-939c-77dffc8ba04a, rgb(100, 178, 251)) !important; z-index: 2; }
@media (prefers-reduced-motion: reduce) { [data-dd-trigger]:focus-visible [data-feel="ring"] { scale: 1; } }
[data-dd-capped] > *, [data-dd-capped] > * > * { height: 100% !important; max-height: 100% !important; }
[data-dd-capped] > * > * > [data-framer-name="Options"] { height: 100% !important; overflow-y: auto !important; overscroll-behavior: contain; scrollbar-width: thin; }`

/**
 * withDropdown — (component root) holds the open state and the chosen option
 */
export function withDropdown(Component): ComponentType {
    return (props: any) => {
        const id = useClientId("dd")
        const [open, setOpen] = useState(false)
        const [value, setValue] = useState<string | null>(null)
        const [top, setTop] = useState(0)
        const [maxHeight, setMaxHeight] = useState<number | null>(null)
        const inside = useRef(false)
        const isOpen = useRef(false)
        const restore = useRef(false)
        isOpen.current = open
        const trigger = () => shown(`[data-dd-trigger="${id}"]`)

        // Lines the active option up with the button, kept inside the visible area (viewport and
        // clipping parents); a list taller than that area is capped and scrolls. Then focuses the option.
        const place = () => {
            const list = shown(`[data-dd-list="${id}"]`)
            const t = trigger()
            if (!list || !t) return
            const options = Array.from(list.querySelectorAll(`[data-dd-option="${id}"]`)) as HTMLElement[]
            const active = options.find((o) => o.getAttribute("aria-selected") === "true") || options[0]
            // Measured on the full list, whatever cap or scroll a previous opening left
            const scroller = list.querySelector('[data-framer-name="Options"]') as HTMLElement | null
            const hidden = scroller ? scroller.scrollHeight - scroller.clientHeight : 0
            const l = list.getBoundingClientRect(), r = t.getBoundingClientRect()
            const natural = l.height + hidden
            const activeTop = active ? active.getBoundingClientRect().top - l.top + (scroller?.scrollTop ?? 0) : 0
            const offset = active ? activeTop + (active.offsetHeight - r.height) / 2 : 0
            const area = boundsOf(list)
            const room = Math.max(area.bottom - area.top - 2 * MARGIN, 0)
            const fits = natural <= room
            const height = fits ? natural : room
            const at = Math.min(Math.max(r.top - offset, area.top + MARGIN), area.bottom - MARGIN - height)
            setMaxHeight(fits ? null : room)
            setTop(at - r.top)
            // When capped, the Options layer scrolls inside the card (its edges stay put): the active
            // option is brought onto the button as far as the scroll allows
            if (!fits && scroller) requestAnimationFrame(() => requestAnimationFrame(() => { scroller.scrollTop = Math.max(0, offset - (r.top - at)) }))
            // Queried again once open: the option elements may have been re-rendered
            const focusActive = (tries: number) => {
                const all = optionsOf(id)
                const target = all.find((o) => o.getAttribute("aria-selected") === "true") || all[0]
                if (!isOpen.current) return
                target?.focus()
                if (tries > 0 && target && document.activeElement !== target) setTimeout(() => focusActive(tries - 1), 150)
            }
            setTimeout(() => focusActive(8), 200)
        }
        const toggle = (next: boolean) => {
            if (next) place()
            isOpen.current = next
            setOpen(next)
            if (!next) restore.current = true
        }
        // Once closed and rendered, the focus goes back to the button
        useEffect(() => {
            if (open || !restore.current) return
            restore.current = false
            const t = setTimeout(() => trigger()?.focus(), 50)
            return () => clearTimeout(t)
        }, [open])
        // Clicks outside, scrolling or resizing close the list
        useEffect(() => {
            if (!open) return
            const outside = () => {
                if (!inside.current) setOpen(false)
                inside.current = false
            }
            // Scrolling the list itself (when capped) keeps it open
            const dismiss = (e: Event) => {
                const list = shown(`[data-dd-list="${id}"]`)
                if (list && e.target instanceof Node && list.contains(e.target)) return
                setOpen(false)
            }
            const t = setTimeout(() => {
                window.addEventListener("click", outside)
                window.addEventListener("scroll", dismiss, true)
                window.addEventListener("resize", dismiss)
            }, 200)
            return () => {
                clearTimeout(t)
                window.removeEventListener("click", outside)
                window.removeEventListener("scroll", dismiss, true)
                window.removeEventListener("resize", dismiss)
            }
        }, [open])

        useEffect(() => {
            if (typeof document === "undefined" || document.getElementById(SHEET)) return
            const tag = document.createElement("style")
            tag.id = SHEET
            tag.textContent = CSS
            document.head.appendChild(tag)
        }, [])

        // Every choice is announced on the window: "dropdown:change" with { label, value, index, element }
        const choose = (v: string) => {
            setValue(v)
            toggle(false)
            const element = shown(`[data-dd-root="${id}"]`)
            // innerText: the text shown, without the Design Tokens style sheets nested in the components
            const options = optionsOf(id).map((o) => o.innerText?.trim())
            const label = (element?.querySelector('[data-framer-name="Label"]') as HTMLElement | null)?.innerText?.trim() || ""
            window.dispatchEvent(new CustomEvent("dropdown:change", { detail: { label, value: v, index: options.indexOf(v), element } }))
        }
        const ctx: Dropdown = { id, open, value, top, maxHeight, setValue, toggle, choose, inside }
        return (
            <Ctx.Provider value={ctx}>
                <Component {...props} data-dd-root={id || undefined} onKeyDown={(e) => { if (e.key === "Escape" && open) toggle(false) }} />
            </Ctx.Provider>
        )
    }
}

/**
 * withDropdownTrigger — (frame around the Button) opens the list, keyboard ready
 */
export function withDropdownTrigger(Component): ComponentType {
    return (props: any) => {
        const dd = useContext(Ctx)
        if (!dd) return <Component {...props} />
        return (
            <Component
                {...props}
                data-dd-trigger={dd.id || undefined}
                role="button"
                tabIndex={dd.open ? -1 : 0}
                aria-haspopup="listbox"
                aria-expanded={dd.open}
                onClick={() => { dd.inside.current = true; dd.toggle(!dd.open) }}
                onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); dd.toggle(true) } }}
                style={{ ...props.style, cursor: "pointer", outline: "none", overflow: "visible" }}
            />
        )
    }
}

/**
 * withDropdownButton — (the Button) shows the chosen option as its label
 */
export function withDropdownButton(Component): ComponentType {
    return (props: any) => {
        const dd = useContext(Ctx)
        // The first label the button shows is the first option
        useEffect(() => { if (dd && dd.value === null && props.label) dd.setValue(props.label) }, [dd?.value, props.label])
        // The Button keeps its own hover: particles and shake, like any Button
        return <Component {...props} label={dd?.value ?? props.label} />
    }
}

/**
 * withDropdownList — (the Dropdown List) shows the list with the active option lined up on the button, kept inside the viewport and any clipping parent; capped and scrollable when taller than that
 */
export function withDropdownList(Component): ComponentType {
    return (props: any) => {
        const dd = useContext(Ctx)
        if (!dd) return <Component {...props} />
        return (
            <Component
                {...props}
                data-dd-list={dd.id || undefined}
                data-dd-capped={dd.maxHeight !== null || undefined}
                role="listbox"
                onClick={(e) => { e.stopPropagation(); dd.inside.current = true }}
                style={{
                    ...props.style,
                    top: dd.top,
                    zIndex: 50,
                    ...(dd.maxHeight !== null ? { height: dd.maxHeight } : {}),
                    opacity: dd.open ? 1 : 0,
                    visibility: dd.open ? "visible" : "hidden",
                    pointerEvents: dd.open ? "auto" : "none",
                    transform: dd.open ? "translateY(0)" : "translateY(16px)",
                    // Visible at once when opening (so the active option can take focus), hidden after the fade when closing
                    transition: `opacity .4s ease, transform .4s cubic-bezier(0, 1.5, .5, 1)${dd.open ? "" : ", visibility .4s"}`,
                }}
            />
        )
    }
}

/**
 * withDropdownOption — (each Dropdown Option) Active variant, choose on click/Enter/Space, arrows move between options, Escape closes
 */
export function withDropdownOption(Component): ComponentType {
    return (props: any) => {
        const dd = useContext(Ctx)
        if (!dd) return <Component {...props} />
        const active = dd.value === props.label
        const move = (el: HTMLElement, step: number) => {
            const all = optionsOf(dd.id)
            all[Math.min(Math.max(all.indexOf(el) + step, 0), all.length - 1)]?.focus()
        }
        return (
            <Component
                {...props}
                variant={active ? "Active" : "Default"}
                data-dd-option={dd.id || undefined}
                role="option"
                aria-selected={active}
                tabIndex={dd.open ? 0 : -1}
                // The list sits inside the trigger: options keep their events to themselves
                onClick={(e) => { e.stopPropagation(); dd.inside.current = true; dd.choose(props.label) }}
                onKeyDown={(e) => {
                    e.stopPropagation()
                    if (e.key === " " || e.key === "Enter") { e.preventDefault(); dd.choose(props.label) }
                    if (e.key === "ArrowDown") { e.preventDefault(); move(e.currentTarget, 1) }
                    if (e.key === "ArrowUp") { e.preventDefault(); move(e.currentTarget, -1) }
                    if (e.key === "Escape") dd.toggle(false)
                    if (e.key === "Tab") dd.toggle(false)
                }}
                style={{ ...props.style, cursor: "pointer" }}
            />
        )
    }
}
