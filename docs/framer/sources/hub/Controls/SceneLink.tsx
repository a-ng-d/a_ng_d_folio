import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"
import { addPropertyControls, ControlType } from "framer"

const ORDER = {
    disposition: [
        "CANYON",
        "GORGE",
        "SLIPSTREAM",
        "CATHEDRAL",
        "VALLEY",
        "PLAIN",
        "HORIZON",
        "RIDGELINE",
        "SPIRES",
        "DUNES",
        "TERRACES",
        "MONOLITHS",
        "SWARM",
    ],
    flow: ["STRAIGHT", "BACKWARD", "LEFT", "RIGHT", "UP", "DOWN", "STILL"],
    rain: [0, 0.3, 0.6, 1],
    lighting: ["FLAT", "DAWN", "ZENITH", "DUSK", "NIGHT", "STORM"],
    ambience: [
        "creamySun",
        "nightly",
        "candyFloss",
        "softWind",
        "grayscale",
        "softSteel",
        "biscarosse",
    ],
}
// Option labels as shown in the Dropdowns, same order (used to set them up)
export const OPTION_LABELS = {
    disposition: [
        "Canyon",
        "Gorge",
        "Slipstream",
        "Cathedral",
        "Valley",
        "Plain",
        "Horizon",
        "Ridgeline",
        "Spires",
        "Dunes",
        "Terraces",
        "Monoliths",
        "Swarm",
    ],
    flow: [
        "Straight on",
        "Backward",
        "Bearing left",
        "Bearing right",
        "Climbing",
        "Descending",
        "Held still",
    ],
    rain: ["None", "Drizzle", "Shower", "Downpour"],
    lighting: ["None", "Dawn", "Zenith", "Dusk", "Night", "Storm"],
    ambience: [
        "Creamy sun",
        "Nightly",
        "Candy floss",
        "Soft wind",
        "Grayscale",
        "Soft steel",
        "Biscarrosse",
    ],
}

interface SceneLinkProps {
    disposition: string
    flow: string
    /** Rain intensity, as a string option ("0", "0.3", "0.6", "1"). */
    rain: string | number
    lighting: string
    ambience: string
    live: boolean
    endless: boolean
    wireframe: boolean
    glitched: boolean
    /** Disposition label — The label of each Dropdown / Switch it listens to. */
    dispositionLabel: string
    flowLabel: string
    rainLabel: string
    lightingLabel: string
    ambienceLabel: string
    liveLabel: string
    endlessLabel: string
    wireframeLabel: string
    glitchLabel: string
    style?: CSSProperties
}

/**
 * Scene Link — connects Dropdowns and Switches to the Glitchscape Background.
 *
 * Turns the Dropdowns and Switches it sits next to into Glitchscape scenery.
 * Put it inside a frame (or component) holding Dropdowns labelled Disposition, Direction,
 * Rain, Light and Ambient, and Switches labelled Live ambience, Endless scroll, Wireframe
 * and Glitch. It listens to "dropdown:change" and "switch:change" from that frame only and
 * broadcasts the scene ("glitchscape:scene") to every Glitchscape Background of the page.
 * Options are read by position, in the order of `ORDER` (so their labels can be translated).
 *
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function SceneLink(props: SceneLinkProps) {
    const root = useRef<HTMLDivElement>(null)
    const scene = useRef({
        disposition: props.disposition,
        flow: props.flow,
        rain: Number(props.rain),
        lighting: props.lighting,
        ambience: props.ambience,
        live: props.live,
        endless: props.endless,
        wireframe: props.wireframe,
        glitched: props.glitched,
    })

    useEffect(() => {
        if (typeof window === "undefined" || !root.current) return
        // The frame it watches: the closest component or frame holding the controls
        const scope = (root.current.parentElement?.parentElement ||
            document.body) as HTMLElement
        const speak = () => {
            const detail = {
                ...scene.current,
                shape: "AUTO",
                fineTuning: false,
            }
            ;(window as any).__glitchscapeCue = detail
            window.dispatchEvent(
                new CustomEvent("glitchscape:scene", { detail })
            )
        }
        const fields: [string, keyof typeof ORDER][] = [
            [props.dispositionLabel, "disposition"],
            [props.flowLabel, "flow"],
            [props.rainLabel, "rain"],
            [props.lightingLabel, "lighting"],
            [props.ambienceLabel, "ambience"],
        ]
        const toggles: [string, string][] = [
            [props.liveLabel, "live"],
            [props.endlessLabel, "endless"],
            [props.wireframeLabel, "wireframe"],
            [props.glitchLabel, "glitched"],
        ]
        const onDropdown = (e: Event) => {
            const d = (e as CustomEvent).detail
            if (!d?.element || !scope.contains(d.element)) return
            const field = fields.find(([label]) => label === d.label)?.[1]
            if (!field || d.index < 0) return
            ;(scene.current as any)[field] = ORDER[field][d.index]
            speak()
        }
        const onSwitch = (e: Event) => {
            const d = (e as CustomEvent).detail
            if (!d?.element || !scope.contains(d.element)) return
            const field = toggles.find(([label]) => label === d.label)?.[1]
            if (!field) return
            ;(scene.current as any)[field] = d.on
            speak()
        }
        speak()
        window.addEventListener("dropdown:change", onDropdown)
        window.addEventListener("switch:change", onSwitch)
        window.addEventListener("glitchscape:request", speak)
        return () => {
            window.removeEventListener("dropdown:change", onDropdown)
            window.removeEventListener("switch:change", onSwitch)
            window.removeEventListener("glitchscape:request", speak)
            ;(window as any).__glitchscapeCue = null
            window.dispatchEvent(
                new CustomEvent("glitchscape:scene", { detail: null })
            )
        }
    }, [
        props.dispositionLabel,
        props.flowLabel,
        props.rainLabel,
        props.lightingLabel,
        props.ambienceLabel,
        props.liveLabel,
        props.endlessLabel,
        props.wireframeLabel,
        props.glitchLabel,
    ])

    return (
        <div
            ref={root}
            aria-hidden
            style={{
                ...props.style,
                position: "absolute",
                width: 0,
                height: 0,
                overflow: "hidden",
                pointerEvents: "none",
            }}
        />
    )
}

SceneLink.displayName = "Scene Link"

const enumOf = (
    title: string,
    keys: string[],
    labels: string[],
    defaultValue: string
) => ({
    type: ControlType.Enum as const,
    title,
    options: keys,
    optionTitles: labels,
    defaultValue,
})
addPropertyControls(SceneLink, {
    disposition: enumOf(
        "Disposition",
        ORDER.disposition,
        OPTION_LABELS.disposition,
        "PLAIN"
    ),
    flow: enumOf("Direction", ORDER.flow, OPTION_LABELS.flow, "STRAIGHT"),
    rain: {
        type: ControlType.Enum,
        title: "Rain",
        options: ORDER.rain.map(String),
        optionTitles: OPTION_LABELS.rain,
        defaultValue: "0",
    },
    lighting: enumOf("Light", ORDER.lighting, OPTION_LABELS.lighting, "FLAT"),
    ambience: enumOf(
        "Ambient",
        ORDER.ambience,
        OPTION_LABELS.ambience,
        "creamySun"
    ),
    live: {
        type: ControlType.Boolean,
        title: "Live ambience",
        defaultValue: false,
    },
    endless: {
        type: ControlType.Boolean,
        title: "Endless scroll",
        defaultValue: true,
    },
    wireframe: {
        type: ControlType.Boolean,
        title: "Wireframe",
        defaultValue: false,
    },
    glitched: {
        type: ControlType.Boolean,
        title: "Glitch",
        defaultValue: false,
    },
    dispositionLabel: {
        type: ControlType.String,
        title: "Disposition label",
        defaultValue: "Disposition",
        description: "The label of each Dropdown / Switch it listens to.",
    },
    flowLabel: {
        type: ControlType.String,
        title: "Direction label",
        defaultValue: "Direction",
    },
    rainLabel: {
        type: ControlType.String,
        title: "Rain label",
        defaultValue: "Rain",
    },
    lightingLabel: {
        type: ControlType.String,
        title: "Light label",
        defaultValue: "Light",
    },
    ambienceLabel: {
        type: ControlType.String,
        title: "Ambient label",
        defaultValue: "Ambient",
    },
    liveLabel: {
        type: ControlType.String,
        title: "Live label",
        defaultValue: "Live ambience",
    },
    endlessLabel: {
        type: ControlType.String,
        title: "Endless label",
        defaultValue: "Endless scroll",
    },
    wireframeLabel: {
        type: ControlType.String,
        title: "Wireframe label",
        defaultValue: "Wireframe",
    },
    glitchLabel: {
        type: ControlType.String,
        title: "Glitch label",
        defaultValue: "Glitch",
    },
})
