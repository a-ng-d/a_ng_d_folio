// @ts-nocheck
import { useEffect, useRef } from "react";
import { addPropertyControls, RenderTarget } from "framer";

import { ControlType } from "framer";

var SHAPES = [
  "SWELL",
  "EXTRUSION",
  "TRIANGLE",
  "ROUND",
  "TRAPEZOID",
  "ORGANIC"
];
var HSLColors = {
  deepBlack: {
    hue: 240,
    saturation: 100,
    lightness: 8,
    type: "value",
    name: "DEEP_BLACK"
  },
  titaniumWhite: {
    hue: 0,
    saturation: 0,
    lightness: 100,
    type: "value",
    name: "TITANIUM_WHITE"
  },
  soil: {
    hue: 340,
    saturation: 2,
    lightness: 30,
    type: "grayscale",
    name: "SOIL"
  },
  sandstone: {
    hue: 345,
    saturation: 2,
    lightness: 61,
    type: "grayscale",
    name: "SANDSTONE"
  },
  clay: {
    hue: 3,
    saturation: 4,
    lightness: 78,
    type: "grayscale",
    name: "CLAY"
  },
  cream: {
    hue: 3,
    saturation: 14,
    lightness: 96,
    type: "grayscale",
    name: "CREAM"
  },
  creamySun: {
    hue: 49,
    saturation: 90,
    lightness: 62,
    type: "primary",
    name: "CREAMYSUN"
  },
  softWind: {
    hue: 209,
    saturation: 96,
    lightness: 89,
    type: "primary",
    name: "SOFT_WIND"
  },
  candyFloss: {
    hue: 266,
    saturation: 60,
    lightness: 89,
    type: "primary",
    name: "CANDY_FLOSS"
  },
  clearWater: {
    hue: 209,
    saturation: 96,
    lightness: 69,
    type: "secondary",
    name: "CLEAR_WATER"
  }
};
var filters = {
  creamySun: {
    hue: "0deg",
    brightness: "1",
    invert: "0",
    saturation: ".9",
    grayscale: "0%",
    name: "CREAMY_SUN"
  },
  nightly: {
    hue: "20deg",
    brightness: "1",
    invert: "1",
    saturation: ".3",
    grayscale: "0%",
    name: "NIGHTLY"
  },
  candyFloss: {
    hue: "200deg",
    brightness: "1.1",
    invert: "0",
    saturation: ".8",
    grayscale: "0%",
    name: "CANDY_FLOSS"
  },
  softWind: {
    hue: "170deg",
    brightness: "1.1",
    invert: "0",
    saturation: ".8",
    grayscale: "0%",
    name: "SOFT_WIND"
  },
  grayscale: {
    hue: "0deg",
    brightness: "1.1",
    invert: "0",
    saturation: "1",
    grayscale: "100%",
    name: "GRAYSCALE"
  },
  softSteel: {
    hue: "0deg",
    brightness: "1.1",
    invert: "0",
    saturation: "1",
    grayscale: "100%",
    name: "SOFT_STEEL",
    gradient: "var(--gradient-soft-steel)"
  },
  biscarosse: {
    hue: "0deg",
    brightness: "1.1",
    invert: "0",
    saturation: "1",
    grayscale: "100%",
    name: "BISCAROSSE",
    gradient: "var(--gradient-biscarosse-sunset)"
  }
};
var FLOW_KINDS = [
  "STRAIGHT",
  "BACKWARD",
  "LEFT",
  "RIGHT",
  "UP",
  "DOWN",
  "STILL"
];
var REFERENCE_ASPECT = 16 / 9;
var palettes = {
  SOLAR: {
    sky: HSLColors.creamySun,
    ground: HSLColors.creamySun,
    mountains: { near: HSLColors.cream, far: HSLColors.creamySun },
    clouds: { near: HSLColors.clay, far: HSLColors.creamySun },
    stars: { near: HSLColors.soil, far: HSLColors.clay },
    glow: HSLColors.creamySun
  },
  DEEP: {
    sky: HSLColors.creamySun,
    ground: HSLColors.clay,
    mountains: { near: HSLColors.titaniumWhite, far: HSLColors.sandstone },
    clouds: { near: HSLColors.sandstone, far: HSLColors.creamySun },
    stars: { near: HSLColors.deepBlack, far: HSLColors.soil },
    glow: HSLColors.clearWater
  }
};
var DEFAULT_UNIVERSE = "DAYBREAK";
var SCENE_DEFAULTS = {
  shape: "SWELL",
  flow: "STRAIGHT",
  speed: 0.75,
  curvature: 0.55,
  density: 1.6,
  corridor: 0.5,
  relief: 1,
  breadth: 0.45,
  altitude: 0,
  fov: 60,
  turbulence: 0.6,
  lighting: "FLAT",
  ambience: "FIXED",
  rain: 0,
  endless: true,
  mist: 0.58,
  palette: palettes.SOLAR
};
var universes = {
  DAYBREAK: { ...SCENE_DEFAULTS, filter: filters.creamySun },
  MONOLITH: { ...SCENE_DEFAULTS, filter: filters.grayscale },
  NIGHTLY: { ...SCENE_DEFAULTS, filter: filters.nightly },
  CANDY_FLOSS: { ...SCENE_DEFAULTS, filter: filters.candyFloss },
  SOFT_WIND: { ...SCENE_DEFAULTS, filter: filters.softWind },
  MIRAGE: { ...SCENE_DEFAULTS, filter: filters.creamySun },
  TEMPEST: { ...SCENE_DEFAULTS, filter: filters.nightly },
  SOFT_STEEL: { ...SCENE_DEFAULTS, filter: filters.softSteel },
  BISCAROSSE: { ...SCENE_DEFAULTS, filter: filters.biscarosse }
};
var UNIVERSE_KEYS = Object.keys(universes);
var named = (entries) => entries;
var dispositions = named({
  CANYON: {
    shape: "SWELL",
    corridor: 0.1,
    breadth: 0.35,
    relief: 1.6,
    altitude: -2.4,
    fov: 50,
    density: 2.2,
    speed: 0.6,
    curvature: 0.55
  },
  GORGE: {
    shape: "SWELL",
    corridor: 0.18,
    breadth: 0.4,
    relief: 1.45,
    altitude: -1.6,
    fov: 54,
    density: 2,
    speed: 0.7,
    curvature: 0.95
  },
  SLIPSTREAM: {
    shape: "SWELL",
    corridor: 0.08,
    breadth: 0.28,
    relief: 1.3,
    altitude: -1.2,
    fov: 62,
    density: 2.8,
    speed: 1.1,
    curvature: 0.8
  },
  CATHEDRAL: {
    shape: "SWELL",
    corridor: 0.15,
    breadth: 0.5,
    relief: 2.2,
    altitude: -3,
    fov: 44,
    density: 1.8,
    speed: 0.45,
    curvature: 0.6
  },
  VALLEY: {
    shape: "SWELL",
    corridor: 0.45,
    breadth: 0.7,
    relief: 1.1,
    altitude: -0.6,
    fov: 58,
    density: 1.6,
    speed: 0.75,
    curvature: 0.5
  },
  PLAIN: {
    shape: "SWELL",
    corridor: 1,
    breadth: 1,
    relief: 1,
    altitude: 0,
    fov: 60,
    density: 1.2,
    speed: 0.9,
    curvature: 0.35
  },
  HORIZON: {
    shape: "SWELL",
    corridor: 1.5,
    breadth: 1.1,
    relief: 0.8,
    altitude: 1.2,
    fov: 66,
    density: 1,
    speed: 0.8,
    curvature: 0.3
  },
  RIDGELINE: {
    shape: "ORGANIC",
    corridor: 0.3,
    breadth: 0.5,
    relief: 1.5,
    altitude: -1.5,
    fov: 54,
    density: 2,
    speed: 0.7,
    turbulence: 1,
    curvature: 0.7
  },
  SPIRES: {
    shape: "TRIANGLE",
    corridor: 0.2,
    breadth: 0.3,
    relief: 1.8,
    altitude: -2,
    fov: 50,
    density: 2.4,
    speed: 0.7,
    curvature: 0.6
  },
  DUNES: {
    shape: "ROUND",
    corridor: 0.6,
    breadth: 0.9,
    relief: 0.9,
    altitude: -0.4,
    fov: 60,
    density: 1.5,
    speed: 0.55,
    curvature: 0.45
  },
  TERRACES: {
    shape: "TRAPEZOID",
    corridor: 0.35,
    breadth: 0.6,
    relief: 1.3,
    altitude: -1.2,
    fov: 56,
    density: 1.8,
    speed: 0.7,
    curvature: 0.6
  },
  MONOLITHS: {
    shape: "EXTRUSION",
    corridor: 0.5,
    breadth: 1.2,
    relief: 1.6,
    altitude: -1,
    fov: 52,
    density: 1,
    speed: 0.6,
    curvature: 0.5
  },
  SWARM: {
    shape: "MIXED",
    corridor: 0.12,
    breadth: 0.25,
    relief: 1.2,
    altitude: -1.5,
    fov: 64,
    density: 3,
    speed: 0.9,
    turbulence: 0.8,
    curvature: 0.75
  },
  FREE: {
    shape: "SWELL",
    corridor: 0.5,
    breadth: 0.45,
    relief: 1,
    altitude: 0,
    fov: 60,
    density: 1.6,
    speed: 0.75,
    curvature: 0.55,
    turbulence: 0.6
  }
});
var DISPOSITION_KEYS = Object.keys(
  dispositions
);

var CUE_EVENT = "glitchscape:scene";
var CUE_REQUEST = "glitchscape:request";
var AMBIENCES = Object.keys(filters);
var LIGHTS = ["FLAT", "DAWN", "ZENITH", "DUSK", "NIGHT", "STORM"];
var titleCase = (key) => key.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
var numberControl = (title, min, max, step, defaultValue, unit) => ({
  type: ControlType.Number,
  title,
  min,
  max,
  step,
  defaultValue,
  ...unit ? { unit } : {}
});
var defaults = SCENE_DEFAULTS;
var sceneControls = {
  disposition: {
    type: ControlType.Enum,
    title: "Disposition",
    description: "The shape of the relief: a canyon, open dunes, a swarm of spires\u2026",
    options: DISPOSITION_KEYS,
    optionTitles: DISPOSITION_KEYS.map(titleCase),
    defaultValue: "CANYON"
  },
  flow: {
    type: ControlType.Enum,
    title: "Flow",
    description: "Which way the journey travels.",
    options: FLOW_KINDS,
    optionTitles: FLOW_KINDS.map(titleCase),
    defaultValue: "STRAIGHT"
  },
  ambience: {
    type: ControlType.Enum,
    title: "Ambience",
    description: "The colour grade laid over the scene.",
    options: [...AMBIENCES, "custom"],
    optionTitles: [...AMBIENCES.map(titleCase), "Custom tint"],
    defaultValue: "creamySun"
  },
  tintHue: { ...numberControl("Tint hue", -180, 180, 1, 0, "\xB0"), hidden: (props) => props.ambience !== "custom" },
  tintBrightness: { ...numberControl("Tint brightness", 0, 1.5, 0.05, 1), hidden: (props) => props.ambience !== "custom" },
  tintInvert: { ...numberControl("Tint invert", 0, 1, 0.05, 0), hidden: (props) => props.ambience !== "custom" },
  tintSaturation: { ...numberControl("Tint saturation", 0, 2, 0.05, 1), hidden: (props) => props.ambience !== "custom" },
  tintGrayscale: { ...numberControl("Tint grayscale", 0, 100, 1, 0, "%"), hidden: (props) => props.ambience !== "custom" },
  live: {
    type: ControlType.Boolean,
    title: "Live",
    description: "Follow the visitor's local hour and weather.",
    defaultValue: true
  },
  lighting: {
    type: ControlType.Enum,
    title: "Lighting",
    options: LIGHTS,
    optionTitles: LIGHTS.map(titleCase),
    defaultValue: "FLAT",
    hidden: (props) => props.live
  },
  rain: numberControl("Rain", 0, 1, 0.05, 0),
  wireframe: {
    type: ControlType.Boolean,
    title: "Wireframe",
    defaultValue: false
  },
  endless: {
    type: ControlType.Boolean,
    title: "Endless",
    description: "Scrolling the page pushes the world further down the corridor.",
    defaultValue: false
  },
  fineTuning: {
    type: ControlType.Boolean,
    title: "Fine tuning",
    description: "Override the disposition with your own terrain values.",
    defaultValue: false
  },
  terrain: {
    type: ControlType.Object,
    title: "Terrain",
    hidden: (props) => !props.fineTuning,
    controls: {
      speed: numberControl("Speed", 0.1, 2, 0.05, defaults.speed),
      corridor: numberControl("Corridor", 0.05, 3, 0.05, defaults.corridor),
      relief: numberControl("Relief", 0.2, 4, 0.05, defaults.relief),
      breadth: numberControl("Breadth", 0.15, 3, 0.05, defaults.breadth),
      altitude: numberControl("Altitude", -3, 1.5, 0.1, defaults.altitude),
      fov: numberControl("Field of view", 20, 110, 1, defaults.fov, "\xB0"),
      density: numberControl("Density", 0.3, 4, 0.1, defaults.density),
      curvature: numberControl("Curvature", 0.05, 2.5, 0.05, defaults.curvature),
      turbulence: numberControl("Turbulence", 0, 1, 0.05, defaults.turbulence)
    }
  }
};

var SCENE_KEYS = Object.keys(sceneControls);
var pickScene = (props) => Object.fromEntries(SCENE_KEYS.filter((key) => props[key] !== void 0).map((key) => [key, props[key]]));
/**
 * Scene Cue — drop one on a page to tell the Glitchscape Background which
 * scene to travel through while that page is shown. Invisible on the site.
 *
 * Single-file build: engine, scene controls and component together (no other code files needed).
 *
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
export default function SceneCue(props) {
  const detail = pickScene(props);
  const key = JSON.stringify(detail);
  const anchor = useRef(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hidden = () => Boolean(anchor.current?.closest("[data-slide-hidden]"));
    const speak = () => {
      if (hidden()) return;
      window.__glitchscapeCue = detail;
      window.dispatchEvent(new CustomEvent(CUE_EVENT, { detail }));
    };
    const first = window.requestAnimationFrame(speak);
    window.addEventListener(CUE_REQUEST, speak);
    return () => {
      window.cancelAnimationFrame(first);
      window.removeEventListener(CUE_REQUEST, speak);
      if (window.__glitchscapeCue === detail) {
        ;
        window.__glitchscapeCue = null;
        window.dispatchEvent(new CustomEvent(CUE_EVENT, { detail: null }));
      }
    };
  }, [key]);
  if (RenderTarget.current() !== RenderTarget.canvas) return <div ref={anchor} style={{ position: "relative", display: "none" }} />;
  return <div
    style={{
      position: "relative",
      width: "max-content",
      padding: "6px 12px",
      borderRadius: 999,
      background: "rgba(76, 74, 75, 0.85)",
      color: "#f7f4f4",
      font: "500 12px/1.2 Rubik, sans-serif",
      letterSpacing: "0.05em",
      whiteSpace: "nowrap"
    }}
  >
            Scene · {titleCase(props.disposition)} · {titleCase(props.flow)} · {titleCase(props.ambience)}
        </div>;
}
SceneCue.displayName = "Scene Cue";
addPropertyControls(SceneCue, sceneControls);
