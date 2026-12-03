import { useEffect, useMemo, useRef, useState } from "react"
import {
    addPropertyControls,
    ControlType as ControlType2,
    useIsStaticRenderer,
} from "framer"
import type { CSSProperties } from "react"

/** An HSL colour of a palette. */
interface HSLColor {
    hue: number
    saturation: number
    lightness: number
    type?: string
    name?: string
}
interface DepthColors {
    near: HSLColor
    far: HSLColor
}
interface Palette {
    sky: HSLColor
    ground: HSLColor
    mountains: DepthColors
    clouds: DepthColors
    stars: DepthColors
    glow: HSLColor
}
/** The CSS colour grading laid over the canvas. */
interface SceneFilter {
    hue: string
    brightness: string
    invert: string
    saturation: string
    grayscale: string
    name: string
    gradient?: string
}
type Quality = "HIGH" | "LOW"
type Device = "MOBILE" | "DESKTOP"
/** The drawing surface the engine draws on (see Sketch3D below). */
type Sketch = Sketch3D
type Bounds = ReturnType<typeof computeBounds>
type MountainEntity = InstanceType<typeof Mountain>
type CloudEntity = InstanceType<typeof Cloud>
type StarEntity = InstanceType<typeof Star>
type RainfallEntity = InstanceType<typeof Rainfall>
type Flow = ReturnType<typeof resolveFlow>
/** The engine's shared state, handed to every entity each frame. */
interface Stage {
    /** Set by the sketch before its first frame. */
    sk: Sketch
    bounds: Bounds
    scene: Scene
    flow: Flow
    quality: Quality
    resolution: number
    stretch: number
    speed: number
    surge: number
    turnRadius: number
    time: number
    pointer: { x: number; y: number }
    isGlitched: boolean
}
/** A fully resolved scene: what the engine draws. */
interface Scene {
    shape: string
    flow: string
    speed: number
    curvature: number
    density: number
    corridor: number
    relief: number
    breadth: number
    altitude: number
    fov: number
    turbulence: number
    lighting: string
    ambience: string
    rain: number
    endless: boolean
    mist: number
    palette: Palette
    filter?: SceneFilter
}
/** The fine-tuning values of the Terrain control. */
type Terrain = Partial<
    Pick<
        Scene,
        | "speed"
        | "corridor"
        | "relief"
        | "breadth"
        | "altitude"
        | "fov"
        | "density"
        | "curvature"
        | "turbulence"
    >
>
/** Local weather read from Open-Meteo. */
interface Weather {
    place: string
    code: number
    rain: number
    cloud: number
    temperature: number | null
    humidity: number | null
    luminosity: number | null
    isStorm: boolean
    isFoggy: boolean
    isDay: boolean
}
interface GlitchscapeOptions {
    parent: HTMLElement
    container?: HTMLElement
    scene: Scene
    quality: Quality
    device: Device
}
/** Handle on a running scene. */
interface GlitchscapeController {
    setQuality(quality: Quality): void
    setGlitched(isGlitched: boolean): void
    setScroll(progress: number, limit: number): void
    setScene(scene: Scene): void
    /** Moves the running scene into another host (same canvas, no restart). */
    adopt(parent: HTMLElement, container?: HTMLElement): void
    /** Keeps the canvas in a hidden holder while no background shows it. */
    park(lot: HTMLElement): void
    /** Stops drawing frames (offscreen); resume() starts again. */
    pause(): void
    resume(): void
    destroy(): void
}
/** A scene left running by an unmounted background, waiting to be adopted. */
interface ParkedScene {
    controller: GlitchscapeController
    lot: HTMLElement
    timer: number
}
/** What the background broadcasts with the `glitchscape:ambience` event. */
interface Ambience {
    weather: Weather
    lighting: string
    clock: number
}
/** Scene props: set by the property controls, or sent by a Scene Cue. */
interface SceneProps {
    disposition: string
    flow: string
    ambience: string
    tintHue: number
    tintBrightness: number
    tintInvert: number
    tintSaturation: number
    tintGrayscale: number
    live: boolean
    lighting: string
    wireframe: boolean
    endless: boolean
    fineTuning: boolean
    terrain?: Terrain
    rain?: number
    shape?: string
    universe?: string
    glitched?: boolean
}
interface DreamlikeLandscapeProps extends SceneProps {
    glitched: boolean
    arrival: boolean
    followCues: boolean
    previewInEditor: boolean
    style?: CSSProperties
}

declare global {
    interface Window {
        /** Last scene sent by a Scene Cue, for backgrounds that mount after it. */
        __glitchscapeCue?: Partial<SceneProps> | null
        /** Set by an intro loader: the arrival waits for its `glitchscape:reveal` event. */
        __loaderActive?: boolean
        /** Set by a page that inverts its theme (`glitchscape:theme` event). */
        __glitchscapeInvert?: boolean
        /** Last ambience broadcast, for listeners that mount later. */
        __glitchscapeAmbience?: Ambience | null
        __glitchscapeParked?: ParkedScene | null
    }
}

// ---------------------------------------------------------------------------------------------
// Sketch3D — the small WebGL renderer the landscape draws with.
//
// It implements only what the scene needs, with p5.js-like drawing calls (shapes, HSL colours,
// lights, a look-at camera, value noise), in plain WebGL 1 with no dependency. Conventions:
// y points down, colours are HSL (hue 0–360, saturation and lightness 0–100, alpha 0–1),
// angles are in radians, matrices are column-major.
// ---------------------------------------------------------------------------------------------

type Vec3 = [number, number, number]
type Mat4 = Float32Array
type RGBA = [number, number, number, number]
type ShapeKind = "POLYGON" | "TRIANGLE_STRIP" | "LINES"
type AlignMode = "CENTER" | "CORNER"

const identity = (): Mat4 => {
    const m = new Float32Array(16)
    m[0] = m[5] = m[10] = m[15] = 1
    return m
}
const multiply = (a: Mat4, b: Mat4): Mat4 => {
    const out = new Float32Array(16)
    for (let col = 0; col < 4; col++)
        for (let row = 0; row < 4; row++) {
            let sum = 0
            for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k]
            out[col * 4 + row] = sum
        }
    return out
}
const translation = (x: number, y: number, z: number): Mat4 => {
    const m = identity()
    m[12] = x
    m[13] = y
    m[14] = z
    return m
}
/** Rotation of `angle` radians around the (normalised) axis x, y, z. */
const rotation = (angle: number, x: number, y: number, z: number): Mat4 => {
    const length = Math.hypot(x, y, z) || 1
    x /= length
    y /= length
    z /= length
    const c = Math.cos(angle),
        s = Math.sin(angle),
        t = 1 - c,
        m = identity()
    m[0] = x * x * t + c
    m[1] = y * x * t + z * s
    m[2] = z * x * t - y * s
    m[4] = x * y * t - z * s
    m[5] = y * y * t + c
    m[6] = z * y * t + x * s
    m[8] = x * z * t + y * s
    m[9] = y * z * t - x * s
    m[10] = z * z * t + c
    return m
}
/** Inverse-transpose of the upper 3×3 of `m`, to carry normals into view space. */
const normalMatrix = (m: Mat4): Float32Array => {
    const a = m[0],
        b = m[1],
        c = m[2]
    const d = m[4],
        e = m[5],
        f = m[6]
    const g = m[8],
        h = m[9],
        i = m[10]
    const A = e * i - f * h,
        B = -(d * i - f * g),
        C = d * h - e * g
    const det = a * A + b * B + c * C || 1
    return new Float32Array([
        A / det,
        B / det,
        C / det,
        -(b * i - c * h) / det,
        (a * i - c * g) / det,
        -(a * h - b * g) / det,
        (b * f - c * e) / det,
        -(a * f - c * d) / det,
        (a * e - b * d) / det,
    ])
}

/** HSL (0–360, 0–100, 0–100) to RGB in 0–1. */
const hslToRgb = (hue: number, saturation: number, lightness: number): Vec3 => {
    const h = (((hue % 360) + 360) % 360) / 360,
        s = Math.min(Math.max(saturation, 0), 100) / 100,
        l = Math.min(Math.max(lightness, 0), 100) / 100
    if (s === 0) return [l, l, l]
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s,
        p = 2 * l - q
    const channel = (t: number) => {
        if (t < 0) t += 1
        if (t > 1) t -= 1
        if (t < 1 / 6) return p + (q - p) * 6 * t
        if (t < 1 / 2) return q
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
        return p
    }
    return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)]
}

const FILL_VERTEX = `
attribute vec3 aPosition;
attribute vec3 aNormal;
uniform mat4 uModelView;
uniform mat4 uProjection;
uniform mat3 uNormalMatrix;
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
    vec4 viewPosition = uModelView * vec4(aPosition, 1.0);
    vViewPosition = viewPosition.xyz;
    vNormal = uNormalMatrix * aNormal;
    gl_Position = uProjection * viewPosition;
}`
const FILL_FRAGMENT = `
precision highp float;
uniform vec4 uColor;
uniform bool uLit;
uniform vec3 uAmbient;
uniform int uDirectionalCount;
uniform vec3 uDirections[5];
uniform vec3 uDirectionalColors[5];
uniform int uPointCount;
uniform vec3 uPointPositions[5];
uniform vec3 uPointColors[5];
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
    vec3 base = uColor.rgb * uColor.a;
    if (!uLit) {
        gl_FragColor = vec4(base, uColor.a);
        return;
    }
    vec3 normal = normalize(vNormal);
    vec3 diffuse = vec3(0.0);
    for (int i = 0; i < 5; i++) {
        if (i < uDirectionalCount)
            diffuse += max(0.0, dot(-normalize(uDirections[i]), normal)) * uDirectionalColors[i];
        if (i < uPointCount)
            diffuse += max(0.0, dot(-normalize(vViewPosition - uPointPositions[i]), normal)) * uPointColors[i];
    }
    gl_FragColor = vec4(diffuse * 0.73 * base + uAmbient * base, uColor.a);
}`
// Lines are quads extruded across the segment's screen direction: each vertex knows both ends.
// As with p5's default line perspective, the width is in world units, so far lines get thinner.
const LINE_VERTEX = `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec2 aCorner;
uniform mat4 uModelView;
uniform mat4 uProjection;
uniform vec2 uViewport;
uniform float uWeight;
uniform vec2 uPerspective;
void main() {
    vec4 from = uProjection * uModelView * vec4(aFrom, 1.0);
    vec4 to = uProjection * uModelView * vec4(aTo, 1.0);
    vec4 here = aCorner.x < 0.5 ? from : to;
    vec2 a = from.xy / from.w * uViewport;
    vec2 b = to.xy / to.w * uViewport;
    vec2 direction = normalize(b - a + vec2(1e-6, 0.0));
    vec2 side = vec2(-direction.y, direction.x) * aCorner.y;
    vec2 cap = direction * (aCorner.x < 0.5 ? -1.0 : 1.0);
    vec2 offset = (side + cap) * uWeight * uPerspective;
    gl_Position = vec4(here.xy + offset, here.z - 1e-4 * here.w, here.w);
}`
const LINE_FRAGMENT = `
precision highp float;
uniform vec4 uColor;
void main() {
    gl_FragColor = vec4(uColor.rgb * uColor.a, uColor.a);
}`

interface Style {
    fill: RGBA | null
    stroke: RGBA | null
    weight: number
    rectMode: AlignMode
    ellipseMode: AlignMode
}

/** A look-at camera (eye, centre, up), turned with pan() and tilt() around the eye. */
class Camera3D {
    eye: Vec3 = [0, 0, 800]
    center: Vec3 = [0, 0, 0]
    up: Vec3 = [0, 1, 0]
    view: Mat4 = identity()
    projection: Mat4 = identity()

    constructor(aspect: number) {
        this.perspective(Math.PI / 3, aspect, 80, 8000)
        this.update()
    }
    /** Camera axes: x right, y down, z from the centre towards the eye. */
    axes(): { x: Vec3; y: Vec3; z: Vec3 } {
        let z: Vec3 = [
            this.eye[0] - this.center[0],
            this.eye[1] - this.center[1],
            this.eye[2] - this.center[2],
        ]
        const zLength = Math.hypot(...z) || 1
        z = [z[0] / zLength, z[1] / zLength, z[2] / zLength]
        const [ux, uy, uz] = this.up
        let x: Vec3 = [
            uy * z[2] - uz * z[1],
            -ux * z[2] + uz * z[0],
            ux * z[1] - uy * z[0],
        ]
        let y: Vec3 = [
            z[1] * x[2] - z[2] * x[1],
            -z[0] * x[2] + z[2] * x[0],
            z[0] * x[1] - z[1] * x[0],
        ]
        const xLength = Math.hypot(...x) || 1,
            yLength = Math.hypot(...y) || 1
        x = [x[0] / xLength, x[1] / xLength, x[2] / xLength]
        y = [y[0] / yLength, y[1] / yLength, y[2] / yLength]
        return { x, y, z }
    }
    private update() {
        const { x, y, z } = this.axes()
        const m = identity()
        m[0] = x[0]
        m[4] = x[1]
        m[8] = x[2]
        m[1] = y[0]
        m[5] = y[1]
        m[9] = y[2]
        m[2] = z[0]
        m[6] = z[1]
        m[10] = z[2]
        this.view = multiply(
            m,
            translation(-this.eye[0], -this.eye[1], -this.eye[2]),
        )
    }
    setPosition(x: number, y: number, z: number) {
        const shift: Vec3 = [x - this.eye[0], y - this.eye[1], z - this.eye[2]]
        this.eye = [x, y, z]
        this.center = [
            this.center[0] + shift[0],
            this.center[1] + shift[1],
            this.center[2] + shift[2],
        ]
        this.update()
    }
    lookAt(x: number, y: number, z: number) {
        this.center = [x, y, z]
        this.update()
    }
    /** Field of view in radians; y is flipped so that it points down on screen. */
    perspective(fovy: number, aspect: number, near: number, far: number) {
        const f = 1 / Math.tan(fovy / 2),
            nf = 1 / (near - far),
            m = new Float32Array(16)
        m[0] = f / aspect
        m[5] = -f
        m[10] = (far + near) * nf
        m[11] = -1
        m[14] = 2 * far * near * nf
        this.projection = m
    }
    private turn(angle: number, axis: Vec3) {
        const r = rotation(angle, axis[0], axis[1], axis[2])
        const c: Vec3 = [
            this.center[0] - this.eye[0],
            this.center[1] - this.eye[1],
            this.center[2] - this.eye[2],
        ]
        this.center = [
            c[0] * r[0] + c[1] * r[4] + c[2] * r[8] + this.eye[0],
            c[0] * r[1] + c[1] * r[5] + c[2] * r[9] + this.eye[1],
            c[0] * r[2] + c[1] * r[6] + c[2] * r[10] + this.eye[2],
        ]
        this.update()
    }
    /** Turns left / right around the camera's own vertical axis. */
    pan(angle: number) {
        this.turn(angle, this.axes().y)
    }
    /** Turns up / down around the camera's own horizontal axis. */
    tilt(angle: number) {
        this.turn(angle, this.axes().x)
    }
}

/**
 * A drawing surface with a p5.js-like immediate-mode API: the constructor runs `sketch(this)`,
 * which assigns `setup` / `draw` (and optional pointer hooks); `setup` runs once, `draw` runs
 * every frame until noLoop() or remove().
 */
class Sketch3D {
    readonly WEBGL = "webgl"
    readonly HSL = "hsl"
    readonly CENTER: AlignMode = "CENTER"
    readonly CORNER: AlignMode = "CORNER"
    readonly TRIANGLE_STRIP: ShapeKind = "TRIANGLE_STRIP"
    readonly LINES: ShapeKind = "LINES"
    readonly CLOSE = "close"

    setup: () => void = () => {}
    draw: () => void = () => {}
    mouseMoved: (() => void) | null = null
    touchMoved: (() => void) | null = null

    width = 0
    height = 0
    mouseX = 0
    mouseY = 0
    canvas: HTMLCanvasElement | null = null

    private gl: WebGLRenderingContext | null = null
    private density = 1
    private fillProgram: WebGLProgram | null = null
    private lineProgram: WebGLProgram | null = null
    private buffer: WebGLBuffer | null = null
    private camera: Camera3D | null = null
    private model: Mat4 = identity()
    private stack: { model: Mat4; style: Style }[] = []
    private style: Style = {
        fill: [1, 1, 1, 1],
        stroke: [0, 0, 0, 1],
        weight: 1,
        rectMode: "CORNER",
        ellipseMode: "CENTER",
    }
    private shape: { kind: ShapeKind; points: number[] } | null = null
    private ambient: Vec3 = [0, 0, 0]
    private directions: number[] = []
    private directionalColors: number[] = []
    private pointPositions: number[] = []
    private pointColors: number[] = []
    private isLit = false
    private started = performance.now()
    private interval = 1000 / 60
    private frame = 0
    private lastDraw = 0
    private isLooping = true
    private isRemoved = false
    private noiseTable: number[] = []
    private readonly onPointer = (event: MouseEvent | TouchEvent) => {
        if (!this.canvas) return
        const point = "touches" in event ? event.touches[0] : event
        if (!point) return
        const rect = this.canvas.getBoundingClientRect()
        this.mouseX =
            ((point.clientX - rect.left) * this.width) / (rect.width || 1)
        this.mouseY =
            ((point.clientY - rect.top) * this.height) / (rect.height || 1)
        if ("touches" in event) this.touchMoved?.()
        else if (event.buttons === 0) this.mouseMoved?.()
    }

    constructor(sketch: (sk: Sketch3D) => void) {
        sketch(this)
        window.addEventListener("mousemove", this.onPointer, { passive: true })
        window.addEventListener("touchmove", this.onPointer, { passive: true })
        this.started = performance.now()
        this.setup()
        this.frame = window.requestAnimationFrame(this.tick)
    }

    private readonly tick = (now: number) => {
        if (this.isRemoved || !this.isLooping) return
        this.frame = window.requestAnimationFrame(this.tick)
        // same pacing as p5's frameRate(): skip frames that come too early
        if (now - this.lastDraw < this.interval - 5) return
        this.lastDraw = now
        this.renderFrame()
    }
    private renderFrame() {
        this.model = identity()
        this.stack = []
        this.isLit = false
        this.ambient = [0, 0, 0]
        this.directions = []
        this.directionalColors = []
        this.pointPositions = []
        this.pointColors = []
        this.draw()
    }

    // ---- canvas -----------------------------------------------------------------------------

    createCanvas(width: number, height: number, _mode?: string) {
        const canvas = document.createElement("canvas")
        canvas.style.display = "block"
        this.canvas = canvas
        this.density = Math.ceil(window.devicePixelRatio || 1)
        const gl = canvas.getContext("webgl", {
            alpha: true,
            antialias: true,
            premultipliedAlpha: true,
            depth: true,
        })
        if (!gl) throw new Error("WebGL is not available")
        this.gl = gl
        this.fillProgram = this.program(FILL_VERTEX, FILL_FRAGMENT)
        this.lineProgram = this.program(LINE_VERTEX, LINE_FRAGMENT)
        this.buffer = gl.createBuffer()
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.LESS)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        this.resizeCanvas(width, height)
        return {
            parent: (element: HTMLElement) => {
                element.appendChild(canvas)
            },
        }
    }
    resizeCanvas(width: number, height: number) {
        const canvas = this.canvas,
            gl = this.gl
        if (!canvas || !gl) return
        this.width = width
        this.height = height
        canvas.width = Math.max(1, Math.round(width * this.density))
        canvas.height = Math.max(1, Math.round(height * this.density))
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`
        gl.viewport(0, 0, canvas.width, canvas.height)
    }
    createCamera(): Camera3D {
        this.camera = new Camera3D(this.width / (this.height || 1))
        return this.camera
    }
    colorMode(_mode: string) {}
    frameRate(fps: number) {
        this.interval = 1000 / fps
    }
    millis() {
        return performance.now() - this.started
    }
    loop() {
        if (this.isRemoved || this.isLooping) return
        this.isLooping = true
        this.frame = window.requestAnimationFrame(this.tick)
    }
    noLoop() {
        this.isLooping = false
        window.cancelAnimationFrame(this.frame)
    }
    remove() {
        this.isRemoved = true
        window.cancelAnimationFrame(this.frame)
        window.removeEventListener("mousemove", this.onPointer)
        window.removeEventListener("touchmove", this.onPointer)
        this.gl?.getExtension("WEBGL_lose_context")?.loseContext()
        this.canvas?.remove()
        this.canvas = null
        this.gl = null
    }
    /** Lets later shapes draw over earlier ones regardless of depth (painter's order) or not. */
    setDepthTest(isOn: boolean) {
        this.gl?.depthFunc(isOn ? this.gl.LESS : this.gl.ALWAYS)
    }

    // ---- style and transforms ---------------------------------------------------------------

    private color(h: number, s: number, l: number, a = 1): RGBA {
        const [r, g, b] = hslToRgb(h, s, l)
        return [r, g, b, Math.min(Math.max(a, 0), 1)]
    }
    background(h: number, s: number, l: number) {
        const gl = this.gl
        if (!gl) return
        const [r, g, b] = hslToRgb(h, s, l)
        gl.clearColor(r, g, b, 1)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    }
    clear() {
        const gl = this.gl
        if (!gl) return
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    }
    fill(h: number, s: number, l: number, a?: number) {
        this.style.fill = this.color(h, s, l, a)
    }
    noFill() {
        this.style.fill = null
    }
    stroke(h: number, s: number, l: number, a?: number) {
        this.style.stroke = this.color(h, s, l, a)
    }
    noStroke() {
        this.style.stroke = null
    }
    strokeWeight(weight: number) {
        this.style.weight = weight
    }
    rectMode(mode: AlignMode) {
        this.style.rectMode = mode
    }
    ellipseMode(mode: AlignMode) {
        this.style.ellipseMode = mode
    }
    push() {
        this.stack.push({ model: this.model, style: { ...this.style } })
    }
    pop() {
        const saved = this.stack.pop()
        if (!saved) return
        this.model = saved.model
        this.style = saved.style
    }
    translate(x: number, y: number, z = 0) {
        this.model = multiply(this.model, translation(x, y, z))
    }
    rotateX(angle: number) {
        this.model = multiply(this.model, rotation(angle, 1, 0, 0))
    }

    // ---- lights (reset every frame) ---------------------------------------------------------

    ambientLight(h: number, s: number, l: number) {
        const [r, g, b] = hslToRgb(h, s, l)
        this.ambient = [
            this.ambient[0] + r,
            this.ambient[1] + g,
            this.ambient[2] + b,
        ]
        this.isLit = true
    }
    directionalLight(
        h: number,
        s: number,
        l: number,
        x: number,
        y: number,
        z: number,
    ) {
        if (this.directionalColors.length >= 15) return
        const length = Math.hypot(x, y, z) || 1
        this.directions.push(x / length, y / length, z / length)
        this.directionalColors.push(...hslToRgb(h, s, l))
        this.isLit = true
    }
    pointLight(
        h: number,
        s: number,
        l: number,
        x: number,
        y: number,
        z: number,
    ) {
        if (this.pointColors.length >= 15) return
        this.pointPositions.push(x, y, z)
        this.pointColors.push(...hslToRgb(h, s, l))
        this.isLit = true
    }

    // ---- shapes -----------------------------------------------------------------------------

    beginShape(kind: ShapeKind = "POLYGON") {
        this.shape = { kind, points: [] }
    }
    vertex(x: number, y: number, z = 0) {
        this.shape?.points.push(x, y, z)
    }
    endShape(mode?: string) {
        const shape = this.shape
        this.shape = null
        if (!shape) return
        const p = shape.points,
            count = p.length / 3
        if (shape.kind === "TRIANGLE_STRIP") {
            const triangles: number[] = []
            for (let i = 0; i + 2 < count; i++)
                triangles.push(...p.slice(i * 3, i * 3 + 9))
            this.drawFill(triangles)
            const edges: number[] = []
            for (let i = 0; i + 1 < count; i++) {
                edges.push(...p.slice(i * 3, i * 3 + 6))
                if (i + 2 < count)
                    edges.push(
                        ...p.slice(i * 3, i * 3 + 3),
                        ...p.slice(i * 3 + 6, i * 3 + 9),
                    )
            }
            this.drawLines(edges)
            return
        }
        if (shape.kind === "LINES") {
            this.drawLines(p.slice(0, Math.floor(count / 2) * 6))
            return
        }
        // a polygon: filled as a fan, outlined along its points
        const triangles: number[] = []
        for (let i = 1; i + 1 < count; i++)
            triangles.push(...p.slice(0, 3), ...p.slice(i * 3, i * 3 + 6))
        this.drawFill(triangles)
        const edges: number[] = []
        for (let i = 0; i + 1 < count; i++)
            edges.push(...p.slice(i * 3, i * 3 + 6))
        if (mode === this.CLOSE && count > 2)
            edges.push(...p.slice((count - 1) * 3, count * 3), ...p.slice(0, 3))
        this.drawLines(edges)
    }
    rect(x: number, y: number, width: number, height: number) {
        if (this.style.rectMode === "CENTER") {
            x -= width / 2
            y -= height / 2
        }
        const a = [x, y, 0],
            b = [x + width, y, 0],
            c = [x + width, y + height, 0],
            d = [x, y + height, 0]
        this.drawFill([...a, ...b, ...c, ...a, ...c, ...d])
        this.drawLines([...a, ...b, ...b, ...c, ...c, ...d, ...d, ...a])
    }
    ellipse(x: number, y: number, width: number, height: number, detail = 25) {
        if (this.style.ellipseMode === "CORNER") {
            x += width / 2
            y += height / 2
        }
        const ring: number[] = [],
            steps = Math.max(3, Math.round(detail))
        for (let i = 0; i <= steps; i++) {
            const angle = (i / steps) * Math.PI * 2
            ring.push(
                x + (Math.cos(angle) * width) / 2,
                y + (Math.sin(angle) * height) / 2,
                0,
            )
        }
        const triangles: number[] = [],
            edges: number[] = []
        for (let i = 0; i < steps; i++) {
            triangles.push(x, y, 0, ...ring.slice(i * 3, i * 3 + 6))
            edges.push(...ring.slice(i * 3, i * 3 + 6))
        }
        this.drawFill(triangles)
        this.drawLines(edges)
    }
    plane(width: number, height: number) {
        const w = width / 2,
            h = height / 2
        const a = [-w, -h, 0],
            b = [w, -h, 0],
            c = [w, h, 0],
            d = [-w, h, 0]
        this.drawFill([...a, ...b, ...c, ...a, ...c, ...d])
        this.drawLines([...a, ...b, ...b, ...c, ...c, ...d, ...d, ...a])
    }
    /** A low-poly sphere: `detailX` slices around, `detailY` stacks; strokes follow every triangle edge. */
    sphere(radius: number, detailX = 24, detailY = 16) {
        const points: Vec3[] = []
        for (let i = 0; i <= detailY; i++) {
            const phi = (Math.PI * i) / detailY - Math.PI / 2
            for (let j = 0; j <= detailX; j++) {
                const theta = (2 * Math.PI * j) / detailX
                points.push([
                    Math.cos(phi) * Math.sin(theta),
                    Math.sin(phi),
                    Math.cos(phi) * Math.cos(theta),
                ])
            }
        }
        const slice = detailX + 1,
            positions: number[] = [],
            normals: number[] = [],
            edges: number[] = []
        const put = (...ids: number[]) => {
            for (const id of ids) {
                const [px, py, pz] = points[id]
                positions.push(px * radius, py * radius, pz * radius)
                normals.push(px, py, pz)
            }
        }
        const edge = (from: number, to: number) => {
            const [ax, ay, az] = points[from],
                [bx, by, bz] = points[to]
            edges.push(
                ax * radius,
                ay * radius,
                az * radius,
                bx * radius,
                by * radius,
                bz * radius,
            )
        }
        for (let i = 0; i < detailY; i++)
            for (let j = 0; j < detailX; j++) {
                const a = i * slice + j,
                    b = a + 1,
                    c = (i + 1) * slice + j + 1,
                    d = (i + 1) * slice + j
                put(a, b, d, d, b, c)
                edge(a, b)
                edge(b, d)
                edge(d, a)
                edge(d, b)
                edge(b, c)
                edge(c, d)
            }
        this.drawFill(positions, normals)
        this.drawLines(edges)
    }

    /** Value noise in 0–1, smooth in x (4 octaves), like p5's noise(). */
    noise(x: number, y = 0, z = 0): number {
        const table = this.noiseTable
        if (table.length === 0)
            for (let i = 0; i < 4096; i++) table.push(Math.random())
        const ease = (t: number) => 0.5 * (1 - Math.cos(t * Math.PI))
        if (x < 0) x = -x
        if (y < 0) y = -y
        if (z < 0) z = -z
        let xi = Math.floor(x),
            yi = Math.floor(y),
            zi = Math.floor(z)
        let xf = x - xi,
            yf = y - yi,
            zf = z - zi
        let result = 0,
            amplitude = 0.5
        for (let octave = 0; octave < 4; octave++) {
            let of = xi + (yi << 4) + (zi << 8)
            const rx = ease(xf),
                ry = ease(yf)
            const at = (offset: number) => table[offset & 4095]
            let n1 = at(of) + rx * (at(of + 1) - at(of))
            let n2 = at(of + 16) + rx * (at(of + 17) - at(of + 16))
            n1 += ry * (n2 - n1)
            of += 256
            n2 = at(of) + rx * (at(of + 1) - at(of))
            const n3 = at(of + 16) + rx * (at(of + 17) - at(of + 16))
            n2 += ry * (n3 - n2)
            n1 += ease(zf) * (n2 - n1)
            result += n1 * amplitude
            amplitude *= 0.5
            xi <<= 1
            xf *= 2
            yi <<= 1
            yf *= 2
            zi <<= 1
            zf *= 2
            if (xf >= 1) {
                xi++
                xf--
            }
            if (yf >= 1) {
                yi++
                yf--
            }
            if (zf >= 1) {
                zi++
                zf--
            }
        }
        return result
    }

    // ---- WebGL ------------------------------------------------------------------------------

    private program(
        vertexSource: string,
        fragmentSource: string,
    ): WebGLProgram {
        const gl = this.gl as WebGLRenderingContext
        const compile = (type: number, source: string) => {
            const shader = gl.createShader(type) as WebGLShader
            gl.shaderSource(shader, source)
            gl.compileShader(shader)
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
                throw new Error(gl.getShaderInfoLog(shader) || "shader")
            return shader
        }
        const program = gl.createProgram() as WebGLProgram
        gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource))
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource))
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
            throw new Error(gl.getProgramInfoLog(program) || "program")
        return program
    }
    private attribute(
        program: WebGLProgram,
        name: string,
        size: number,
        stride: number,
        offset: number,
    ) {
        const gl = this.gl as WebGLRenderingContext
        const location = gl.getAttribLocation(program, name)
        if (location < 0) return
        gl.enableVertexAttribArray(location)
        gl.vertexAttribPointer(
            location,
            size,
            gl.FLOAT,
            false,
            stride * 4,
            offset * 4,
        )
    }
    private disable(program: WebGLProgram, names: string[]) {
        const gl = this.gl as WebGLRenderingContext
        for (const name of names) {
            const location = gl.getAttribLocation(program, name)
            if (location >= 0) gl.disableVertexAttribArray(location)
        }
    }
    private matrices(program: WebGLProgram) {
        const gl = this.gl as WebGLRenderingContext,
            camera = this.camera as Camera3D,
            modelView = multiply(camera.view, this.model)
        gl.uniformMatrix4fv(
            gl.getUniformLocation(program, "uModelView"),
            false,
            modelView,
        )
        gl.uniformMatrix4fv(
            gl.getUniformLocation(program, "uProjection"),
            false,
            camera.projection,
        )
        return modelView
    }
    private drawFill(positions: number[], normals?: number[]) {
        const gl = this.gl,
            program = this.fillProgram,
            color = this.style.fill
        if (!gl || !program || !color || !this.camera || positions.length < 9)
            return
        const count = positions.length / 3,
            data = new Float32Array(count * 6)
        for (let i = 0; i < count; i++) {
            data.set(positions.slice(i * 3, i * 3 + 3), i * 6)
            data.set(
                normals ? normals.slice(i * 3, i * 3 + 3) : [0, 0, 1],
                i * 6 + 3,
            )
        }
        gl.useProgram(program)
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
        this.attribute(program, "aPosition", 3, 6, 0)
        this.attribute(program, "aNormal", 3, 6, 3)
        const modelView = this.matrices(program),
            view = (this.camera as Camera3D).view
        const uniform = (name: string) => gl.getUniformLocation(program, name)
        gl.uniformMatrix3fv(
            uniform("uNormalMatrix"),
            false,
            normalMatrix(modelView),
        )
        gl.uniform4fv(uniform("uColor"), color)
        gl.uniform1i(uniform("uLit"), this.isLit ? 1 : 0)
        if (this.isLit) {
            // light directions and positions are given in world space: carry them into view space
            const toView = (v: number[], w: number) => {
                const out: number[] = []
                for (let i = 0; i < v.length; i += 3)
                    for (let row = 0; row < 3; row++)
                        out.push(
                            view[row] * v[i] +
                                view[4 + row] * v[i + 1] +
                                view[8 + row] * v[i + 2] +
                                view[12 + row] * w,
                        )
                return out
            }
            const pad = (v: number[]) =>
                new Float32Array([...v, ...new Array(15 - v.length).fill(0)])
            gl.uniform3fv(uniform("uAmbient"), this.ambient)
            gl.uniform1i(
                uniform("uDirectionalCount"),
                this.directionalColors.length / 3,
            )
            gl.uniform3fv(
                uniform("uDirections"),
                pad(toView(this.directions, 0)),
            )
            gl.uniform3fv(
                uniform("uDirectionalColors"),
                pad(this.directionalColors),
            )
            gl.uniform1i(uniform("uPointCount"), this.pointColors.length / 3)
            gl.uniform3fv(
                uniform("uPointPositions"),
                pad(toView(this.pointPositions, 1)),
            )
            gl.uniform3fv(uniform("uPointColors"), pad(this.pointColors))
        }
        gl.drawArrays(gl.TRIANGLES, 0, count)
        this.disable(program, ["aPosition", "aNormal"])
    }
    private drawLines(segments: number[]) {
        const gl = this.gl,
            program = this.lineProgram,
            color = this.style.stroke
        if (
            !gl ||
            !program ||
            !color ||
            !this.camera ||
            this.style.weight <= 0 ||
            segments.length < 6
        )
            return
        // one quad (two triangles) per segment; each vertex: from (3), to (3), corner (2)
        const corners = [
                [0, -1],
                [0, 1],
                [1, 1],
                [0, -1],
                [1, 1],
                [1, -1],
            ],
            count = segments.length / 6,
            data = new Float32Array(count * 6 * 8)
        let k = 0
        for (let i = 0; i < count; i++) {
            const from = segments.slice(i * 6, i * 6 + 3),
                to = segments.slice(i * 6 + 3, i * 6 + 6)
            for (const [along, side] of corners) {
                data.set(from, k)
                data.set(to, k + 3)
                data[k + 6] = along
                data[k + 7] = side
                k += 8
            }
        }
        gl.useProgram(program)
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
        this.attribute(program, "aFrom", 3, 8, 0)
        this.attribute(program, "aTo", 3, 8, 3)
        this.attribute(program, "aCorner", 2, 8, 6)
        this.matrices(program)
        const uniform = (name: string) => gl.getUniformLocation(program, name),
            projection = (this.camera as Camera3D).projection
        // the screen direction is measured in pixels; the width (half on each side) in world units
        gl.uniform2f(
            uniform("uViewport"),
            (this.canvas as HTMLCanvasElement).width / 2,
            (this.canvas as HTMLCanvasElement).height / 2,
        )
        gl.uniform2f(
            uniform("uPerspective"),
            projection[0],
            Math.abs(projection[5]),
        )
        gl.uniform1f(uniform("uWeight"), this.style.weight / 2)
        gl.uniform4fv(uniform("uColor"), color)
        gl.drawArrays(gl.TRIANGLES, 0, count * 6)
        this.disable(program, ["aFrom", "aTo", "aCorner"])
    }
}

var __defProp = Object.defineProperty
var __defNormalProp = (obj: object, key: PropertyKey, value: unknown) =>
    key in obj
        ? __defProp(obj, key, {
              enumerable: true,
              configurable: true,
              writable: true,
              value,
          })
        : ((obj as Record<PropertyKey, unknown>)[key] = value)
var __publicField = (obj: object, key: PropertyKey, value?: unknown) =>
    __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value)
var doMap = (
    value: number,
    oldMin: number,
    oldMax: number,
    newMin: number,
    newMax: number,
) => {
    const oldRange = oldMax - oldMin,
        newRange = newMax - newMin
    return ((value - oldMin) * newRange) / oldRange + newMin
}
var random = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min)) + min
var twoRangesRandom = (
    rangeLeftMin: number,
    rangeLeftMax: number,
    rangeRightMin: number,
    rangeRightMax: number,
) => {
    const randomLeft = random(rangeLeftMin, rangeLeftMax),
        randomRight = random(rangeRightMin, rangeRightMax),
        dice = Math.random()
    const dicer = dice < 0.5 ? randomLeft : randomRight
    return dicer
}
var randomFloat = (min: number, max: number) =>
    Math.random() * (max - min) + min
var lerp = (from: number, to: number, amount: number) =>
    from + (to - from) * amount
var clamp = (value: number, min: number, max: number) =>
    value < min ? min : value > max ? max : value
var toRadians = (degrees: number) => (degrees * Math.PI) / 180
var wrap = (value: any, min: number, max: number) => {
    const range = max - min
    if (range <= 0) return value
    let wrapped = value
    if (wrapped < min) wrapped += range * Math.ceil((min - wrapped) / range)
    if (wrapped > max) wrapped -= range * Math.ceil((wrapped - max) / range)
    return wrapped
}
var SHAPES = ["SWELL", "EXTRUSION", "TRIANGLE", "ROUND", "TRAPEZOID", "ORGANIC"]
var createSeed = () => {
    const left = randomFloat(0.15, 0.4)
    return {
        peak: randomFloat(0.2, 0.8),
        shoulders: [left, randomFloat(0.6, 0.85)],
        corner: randomFloat(0.12, 0.28),
        offset: randomFloat(0, 1e3),
        frequency: randomFloat(1.6, 3.4),
        amplitude: randomFloat(0.4, 0.75),
        skew: randomFloat(-0.2, 0.2),
    }
}
var resolveShape = (kind: string) =>
    kind === "MIXED" ? SHAPES[random(0, SHAPES.length)] : kind
var smoothstep = (x: number) => {
    const c = clamp(x, 0, 1)
    return c * c * (3 - 2 * c)
}
var crest = (t: number, peak: number, rise: number, fall: number) =>
    t < peak
        ? Math.pow(smoothstep(t / peak), rise)
        : Math.pow(smoothstep((1 - t) / (1 - peak)), fall)
var swellAt = (t: any, seed: { peak: any; skew: number }) => {
    const peak = clamp(seed.peak, 0.15, 0.85),
        summit = crest(t, peak, 0.8, 1.35),
        shoulder =
            crest(t, clamp(peak + seed.skew * 3, 0.1, 0.9), 1.1, 1.1) * 0.68
    return clamp(Math.max(summit, shoulder), 0, 1)
}
var ridged = (x: number, noise: (arg0: any) => number) =>
    1 - Math.abs(noise(x) * 2 - 1)
var extrusionAt = (t: number, seed: { corner: any }) => {
    const corner = seed.corner
    if (t < corner)
        return (
            1 -
            corner +
            corner * Math.sqrt(1 - Math.pow((corner - t) / corner, 2))
        )
    if (t > 1 - corner)
        return (
            1 -
            corner +
            corner * Math.sqrt(1 - Math.pow((t - (1 - corner)) / corner, 2))
        )
    return 1
}
var triangleAt = (t: number, seed: { peak: number }) =>
    t < seed.peak ? t / seed.peak : (1 - t) / (1 - seed.peak)
var roundAt = (t: number) => Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2)))
var trapezoidAt = (t: number, seed: { shoulders: any[] }) => {
    const left = seed.shoulders[0],
        right = seed.shoulders[1]
    if (t < left) return t / left
    if (t > right) return (1 - t) / (1 - right)
    return 1
}
var organicAt = (
    t: number,
    seed: { peak: any; offset: number; frequency: number; amplitude: number },
    turbulence: any,
    noise: any,
) => {
    const envelope = crest(t, clamp(seed.peak, 0.15, 0.85), 0.7, 1.3),
        coarse = ridged(seed.offset + t * seed.frequency, noise),
        fine = ridged(seed.offset * 1.7 + t * seed.frequency * 2.6, noise),
        ridgeline = coarse * 0.72 + fine * 0.28
    return clamp(
        envelope * lerp(1, 0.5 + ridgeline * seed.amplitude * 1.3, turbulence),
        0,
        1,
    )
}
var sampleAt = (
    kind: string,
    t: number,
    seed: any,
    turbulence: any,
    noise: any,
) => {
    if (kind === "SWELL") return swellAt(t, seed)
    if (kind === "TRIANGLE") return triangleAt(t, seed)
    if (kind === "ROUND") return roundAt(t)
    if (kind === "TRAPEZOID") return trapezoidAt(t, seed)
    if (kind === "ORGANIC") return organicAt(t, seed, turbulence, noise)
    return extrusionAt(t, seed)
}
var buildProfile = (
    kind: any,
    resolution: number,
    seed: any,
    turbulence: any,
    noise: (x: any) => any,
) => {
    const profile = [],
        steps = Math.max(3, resolution)
    for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1)
        profile.push(clamp(sampleAt(kind, t, seed, turbulence, noise), 0, 1))
    }
    return profile
}
var morphProfile = (from: number[], to: number[], amount: number) => {
    if (from.length !== to.length) return to.slice()
    return from.map((value, index) => lerp(value, to[index], amount))
}
var shatterProfile = (source: any[], intensity: number) =>
    source.map((value: number) =>
        clamp(value * randomFloat(1 - intensity, 1 + intensity * 0.5), 0, 1),
    )
var resampleProfile = (source: string | any[], length: number) => {
    const steps = Math.max(3, length)
    if (source.length === steps) return source.slice()
    if (source.length < 2) return new Array(steps).fill(source[0] || 0)
    const profile = []
    for (let i = 0; i < steps; i++) {
        const position = (i / (steps - 1)) * (source.length - 1),
            index = Math.min(Math.floor(position), source.length - 2)
        profile.push(lerp(source[index], source[index + 1], position - index))
    }
    return profile
}
var rampAt = (ramp: DepthColors, value: number, far: number, near: number) => ({
    hue: doMap(value, far, near, ramp.far.hue, ramp.near.hue),
    saturation: doMap(
        value,
        far,
        near,
        ramp.far.saturation,
        ramp.near.saturation,
    ),
    lightness: doMap(value, far, near, ramp.far.lightness, ramp.near.lightness),
})
var shade = (color: HSLColor, amount: number) => ({
    hue: color.hue,
    saturation: color.saturation,
    lightness: clamp(color.lightness + amount, 0, 100),
})
var hazeAt = (depth: any, far: number, onset: number) =>
    clamp(doMap(depth, far, far * onset, 1, 0), 0, 1)
var fadeAt = (depth: any, far: number, zone: number, edge: number) =>
    clamp(doMap(depth, far * zone, far * edge, 0, 1), 0, 1)
var haze = (color: HSLColor, sky: HSLColor, amount: number) =>
    amount <= 0
        ? color
        : {
              hue: lerp(color.hue, sky.hue, amount),
              saturation: lerp(color.saturation, sky.saturation, amount),
              lightness: lerp(color.lightness, sky.lightness, amount),
          }
var stepDepth = (
    depth: any,
    far: any,
    near: any,
    steps: number,
    blend: number,
) => {
    const t = clamp(doMap(depth, far, near, 0, 1), 0, 1),
        position = t * steps,
        band = Math.floor(position),
        within = position - band,
        turning = clamp((within - (1 - blend)) / blend, 0, 1),
        eased = turning * turning * (3 - 2 * turning)
    return doMap(clamp((band + eased) / steps, 0, 1), 0, 1, far, near)
}
var riseAt = (depth: any, far: number, band: number) =>
    clamp(doMap(depth, far, far * (1 - band), 0, 1), 0, 1)
var bend = (
    axis: string,
    turn: number,
    radius: number,
    x: any,
    y: any,
    z: number,
) => {
    if (axis === "LINEAR" || turn === 0 || radius <= 0) return { x, y, z }
    const phi = -z / radius,
        cos = Math.cos(phi),
        sin = Math.sin(phi),
        offset = axis === "ARC_Y" ? x : y,
        along = -radius * sin + offset * turn * sin,
        across = turn * radius * (1 - cos) + offset * cos
    return axis === "ARC_Y"
        ? { x: across, y, z: along }
        : { x, y: across, z: along }
}
var HSLColors = {
    deepBlack: {
        hue: 240,
        saturation: 100,
        lightness: 8,
        type: "value",
        name: "DEEP_BLACK",
    },
    titaniumWhite: {
        hue: 0,
        saturation: 0,
        lightness: 100,
        type: "value",
        name: "TITANIUM_WHITE",
    },
    soil: {
        hue: 340,
        saturation: 2,
        lightness: 30,
        type: "grayscale",
        name: "SOIL",
    },
    sandstone: {
        hue: 345,
        saturation: 2,
        lightness: 61,
        type: "grayscale",
        name: "SANDSTONE",
    },
    clay: {
        hue: 3,
        saturation: 4,
        lightness: 78,
        type: "grayscale",
        name: "CLAY",
    },
    cream: {
        hue: 3,
        saturation: 14,
        lightness: 96,
        type: "grayscale",
        name: "CREAM",
    },
    creamySun: {
        hue: 49,
        saturation: 90,
        lightness: 62,
        type: "primary",
        name: "CREAMYSUN",
    },
    softWind: {
        hue: 209,
        saturation: 96,
        lightness: 89,
        type: "primary",
        name: "SOFT_WIND",
    },
    candyFloss: {
        hue: 266,
        saturation: 60,
        lightness: 89,
        type: "primary",
        name: "CANDY_FLOSS",
    },
    clearWater: {
        hue: 209,
        saturation: 96,
        lightness: 69,
        type: "secondary",
        name: "CLEAR_WATER",
    },
}
var filters = {
    creamySun: {
        hue: "0deg",
        brightness: "1",
        invert: "0",
        saturation: ".9",
        grayscale: "0%",
        name: "CREAMY_SUN",
    },
    nightly: {
        hue: "20deg",
        brightness: "1",
        invert: "1",
        saturation: ".3",
        grayscale: "0%",
        name: "NIGHTLY",
    },
    candyFloss: {
        hue: "200deg",
        brightness: "1.1",
        invert: "0",
        saturation: ".8",
        grayscale: "0%",
        name: "CANDY_FLOSS",
    },
    softWind: {
        hue: "170deg",
        brightness: "1.1",
        invert: "0",
        saturation: ".8",
        grayscale: "0%",
        name: "SOFT_WIND",
    },
    grayscale: {
        hue: "0deg",
        brightness: "1.1",
        invert: "0",
        saturation: "1",
        grayscale: "100%",
        name: "GRAYSCALE",
    },
    softSteel: {
        hue: "0deg",
        brightness: "1.1",
        invert: "0",
        saturation: "1",
        grayscale: "100%",
        name: "SOFT_STEEL",
        gradient: "var(--gradient-soft-steel)",
    },
    biscarosse: {
        hue: "0deg",
        brightness: "1.1",
        invert: "0",
        saturation: "1",
        grayscale: "100%",
        name: "BISCAROSSE",
        gradient: "var(--gradient-biscarosse-sunset)",
    },
}
var PAPER_STEPS = 7
var PAPER_BLEND = 0.3
var SKIRT = 2
var WIRE_SPEED = 0.04
var WIRE_LINE_RAMP = 0.6
var RISE_BAND = 0.2
var clampCorridor = (corridor: number) => clamp(corridor, 0.05, 3)
var clampRelief = (relief: any) => clamp(relief, 0.2, 4)
var Mountain = class {
    declare props: any
    declare size: any
    declare position: any
    declare seed: any
    declare shape: any
    declare request: any
    declare resolution: any
    declare turbulence: any
    declare spread: any
    declare lift: any
    declare stretch: any
    declare profile: any
    declare target: any
    declare params: any
    declare backup: any
    declare build: any
    declare sync: any
    declare glitch: any
    declare unglitch: any
    declare retire: any
    declare hasFolded: any
    declare wireframe: any
    declare unwireframe: any
    declare rescale: any
    declare advance: any
    declare face: any
    declare outline: any
    declare draw: any
    constructor(stage: Stage, props: any) {
        __publicField(this, "props")
        __publicField(this, "size")
        __publicField(this, "position")
        __publicField(this, "seed")
        __publicField(this, "shape")
        __publicField(this, "request")
        __publicField(this, "resolution")
        __publicField(this, "turbulence")
        __publicField(this, "spread")
        __publicField(this, "lift")
        __publicField(this, "stretch")
        __publicField(this, "profile")
        __publicField(this, "target")
        __publicField(this, "params")
        __publicField(this, "backup")
        __publicField(this, "build", (stage2: Stage) =>
            buildProfile(
                this.shape,
                this.resolution,
                this.seed,
                this.turbulence,
                (x: any) => stage2.sk.noise(x),
            ),
        )
        __publicField(this, "sync", (stage2: Stage) => {
            const hasShapeChanged = stage2.scene.shape !== this.request,
                hasResolutionChanged = stage2.resolution !== this.resolution,
                hasTurbulenceChanged =
                    stage2.scene.turbulence !== this.turbulence
            if (
                !hasShapeChanged &&
                !hasResolutionChanged &&
                !hasTurbulenceChanged
            )
                return
            this.request = stage2.scene.shape
            this.shape = hasShapeChanged
                ? resolveShape(this.request)
                : this.shape
            this.turbulence = stage2.scene.turbulence
            const isLoweringDetail =
                hasResolutionChanged && stage2.resolution < this.resolution
            if (
                hasResolutionChanged &&
                (!isLoweringDetail || this.params.wire >= 0.5)
            ) {
                this.resolution = stage2.resolution
                this.profile = resampleProfile(this.profile, this.resolution)
                this.target = this.build(stage2)
                return
            }
            this.target = this.build(stage2)
        })
        __publicField(this, "glitch", () => {
            this.backup = {
                width: this.size.width,
                height: this.size.height,
            }
        })
        __publicField(this, "unglitch", () => {
            this.size.width = this.backup.width
            this.size.height = this.backup.height
        })
        __publicField(this, "retire", () => (this.params.isRetiring = true))
        __publicField(this, "hasFolded", () => this.params.retirement > 0.97)
        __publicField(this, "wireframe", () => (this.params.wireTarget = 1))
        __publicField(this, "unwireframe", () => (this.params.wireTarget = 0))
        __publicField(
            this,
            "rescale",
            (widthRatio: number, heightRatio: number, depthRatio: number) => {
                this.props.widthRange = this.props.widthRange.map(
                    (value: number) => value * widthRatio,
                )
                this.props.heightRange = this.props.heightRange.map(
                    (value: number) => value * heightRatio,
                )
                this.props.zRange = this.props.zRange.map(
                    (value: number) => value * depthRatio,
                )
                this.props.x *= widthRatio
                this.props.y *= heightRatio
                this.size.width *= widthRatio
                this.size.height *= heightRatio
                this.backup.width *= widthRatio
                this.backup.height *= heightRatio
                this.position.x *= widthRatio
                this.position.y *= heightRatio
                this.position.z *= depthRatio
            },
        )
        __publicField(this, "advance", (stage2: Stage) => {
            const sk = stage2.sk,
                bounds = stage2.bounds,
                drift = stage2.flow.drift,
                step = stage2.speed,
                band = Math.abs(this.size.height) * 0.5
            this.sync(stage2)
            const corridor = clampCorridor(stage2.scene.corridor)
            if (Math.abs(corridor - this.spread) > 5e-4) {
                const next = lerp(this.spread, corridor, 0.04),
                    ratio = next / this.spread
                this.position.x *= ratio
                this.spread = next
            }
            if (Math.abs(stage2.stretch - this.stretch) > 5e-4) {
                const next = lerp(this.stretch, stage2.stretch, 0.04),
                    ratio = next / this.stretch
                this.size.width *= ratio
                this.backup.width *= ratio
                this.stretch = next
            }
            const relief = clampRelief(stage2.scene.relief)
            if (Math.abs(relief - this.lift) > 5e-4) {
                const next = lerp(this.lift, relief, 0.04),
                    ratio = next / this.lift
                this.size.height *= ratio
                this.backup.height *= ratio
                this.lift = next
            }
            this.position.z = wrap(
                this.position.z + drift.z * step,
                this.props.zRange[0],
                this.props.zRange[1],
            )
            this.position.x = wrap(
                this.position.x + drift.x * step * 0.5,
                -bounds.limitX * 1.5 * this.spread,
                bounds.limitX * 1.5 * this.spread,
            )
            this.position.y = wrap(
                this.position.y + drift.y * step * 0.35,
                this.props.y - band,
                this.props.y + band,
            )
            if (sk.millis() > this.params.order * this.params.gap)
                this.params.radians = lerp(
                    this.params.radians,
                    this.params.isRetiring ? toRadians(90) : 0,
                    this.params.speed,
                )
            if (this.params.isRetiring)
                this.params.retirement = lerp(
                    this.params.retirement,
                    1,
                    this.params.speed,
                )
            if (stage2.isGlitched) {
                this.size.width = randomFloat(0, this.backup.width * 2)
                this.size.height = randomFloat(0, this.backup.height)
                this.profile = shatterProfile(this.target, 0.65)
            } else {
                this.profile = morphProfile(
                    this.profile,
                    this.target,
                    this.params.morphSpeed,
                )
            }
            const woven = lerp(
                this.params.wire,
                this.params.wireTarget,
                WIRE_SPEED,
            )
            this.params.wire =
                Math.abs(woven - this.params.wireTarget) < 2e-3
                    ? this.params.wireTarget
                    : woven
            const opacity = lerp(
                this.params.alpha,
                this.params.isRetiring ? 0 : 1,
                this.params.speed * (this.params.isRetiring ? 1 : 0.5),
            )
            this.params.alpha = opacity > 0.99 ? 1 : opacity
        })
        __publicField(this, "face", (sk: Sketch) => {
            const steps = this.profile.length
            const skirt = Math.abs(this.size.height) * SKIRT
            sk.beginShape(sk.TRIANGLE_STRIP)
            for (let i = 0; i < steps; i++) {
                const x = (i / (steps - 1)) * this.size.width
                sk.vertex(x, skirt, 0)
                sk.vertex(x, this.size.height * this.profile[i], 0)
            }
            sk.endShape()
        })
        __publicField(this, "outline", (sk: Sketch) => {
            const steps = this.profile.length,
                skirt = Math.abs(this.size.height) * SKIRT
            sk.beginShape()
            sk.vertex(0, skirt, 0)
            for (let i = 0; i < steps; i++)
                sk.vertex(
                    (i / (steps - 1)) * this.size.width,
                    this.size.height * this.profile[i],
                    0,
                )
            sk.vertex(this.size.width, skirt, 0)
            sk.endShape(sk.CLOSE)
        })
        __publicField(this, "draw", (stage2: Stage) => {
            const sk = stage2.sk,
                fog = hazeAt(this.position.z, this.props.zRange[0], 0.5),
                opacity =
                    this.params.alpha *
                    (1 -
                        fadeAt(
                            this.position.z,
                            this.props.zRange[0],
                            0.08,
                            0.02,
                        )) *
                    riseAt(this.position.z, this.props.zRange[0], RISE_BAND),
                tint = haze(
                    rampAt(
                        stage2.scene.palette.mountains,
                        stepDepth(
                            this.position.z,
                            this.props.zRange[0],
                            this.props.zRange[1],
                            PAPER_STEPS,
                            PAPER_BLEND,
                        ),
                        this.props.zRange[0],
                        this.props.zRange[1],
                    ),
                    stage2.scene.palette.sky,
                    fog,
                ),
                corrupted = stage2.isGlitched
                    ? Object.values(HSLColors)[
                          random(0, Object.values(HSLColors).length)
                      ]
                    : null
            if (opacity <= 0.01) return
            const placed = bend(
                stage2.flow.axis,
                stage2.flow.turn,
                stage2.turnRadius,
                this.position.x < 0
                    ? this.position.x - this.size.width
                    : this.position.x,
                this.position.y,
                this.position.z,
            )
            const shown = corrupted !== null ? corrupted : tint,
                wire = this.params.wire,
                lineFade = clamp(wire / WIRE_LINE_RAMP, 0, 1)
            sk.push()
            sk.translate(placed.x, placed.y, placed.z)
            sk.rotateX(this.params.radians)
            if (wire < 0.995) {
                sk.noStroke()
                sk.fill(
                    shown.hue,
                    shown.saturation,
                    shown.lightness,
                    opacity * (1 - wire),
                )
                this.face(sk)
            }
            if (wire > 5e-3) {
                sk.noFill()
                sk.stroke(
                    shown.hue,
                    shown.saturation,
                    shown.lightness,
                    opacity * lineFade,
                )
                sk.strokeWeight(1)
                this.outline(sk)
            }
            sk.pop()
        })
        this.props = props
        this.size = {
            width: Math.round(
                randomFloat(this.props.widthRange[0], this.props.widthRange[1]),
            ),
            height: Math.round(
                randomFloat(
                    this.props.heightRange[0],
                    this.props.heightRange[1],
                ),
            ),
        }
        this.position = {
            x: Math.round(this.props.x),
            y: Math.round(this.props.y),
            z: Math.round(random(this.props.zRange[0], this.props.zRange[1])),
        }
        this.seed = createSeed()
        this.request = stage.scene.shape
        this.shape = resolveShape(this.request)
        this.resolution = stage.resolution
        this.turbulence = stage.scene.turbulence
        this.spread = clampCorridor(stage.scene.corridor)
        this.lift = clampRelief(stage.scene.relief)
        this.stretch = stage.stretch
        this.profile = this.build(stage)
        this.target = this.profile.slice()
        this.params = {
            radians: toRadians(90),
            speed: 0.05,
            morphSpeed: 0.05,
            order: 0,
            gap: 20,
            wire: 1,
            wireTarget: 1,
            alpha: 0,
            isRetiring: false,
            retirement: 0,
        }
        this.backup = {
            width: this.size.width,
            height: this.size.height,
        }
    }
}
var WIRE_SPEED2 = 0.04
var RISE_BAND2 = 0.2
var Cloud = class {
    declare props: any
    declare size: any
    declare position: any
    declare params: any
    declare backup: any
    declare glitch: any
    declare unglitch: any
    declare wireframe: any
    declare unwireframe: any
    declare rescale: any
    declare retire: any
    declare hasFaded: any
    declare move: any
    declare drow: any
    declare draw: any
    constructor(stage: Stage, props: any) {
        __publicField(this, "props")
        __publicField(this, "size")
        __publicField(this, "position")
        __publicField(this, "params")
        __publicField(this, "backup")
        __publicField(this, "glitch", () => {
            this.backup.rows = this.params.rows.map((row: any) => ({ ...row }))
        })
        __publicField(this, "unglitch", () => {
            this.params.rows = this.backup.rows.map((row: any) => ({ ...row }))
        })
        __publicField(this, "wireframe", () => (this.params.wireTarget = 1))
        __publicField(this, "unwireframe", () => (this.params.wireTarget = 0))
        __publicField(
            this,
            "rescale",
            (widthRatio: number, heightRatio: number, depthRatio: number) => {
                this.props.widthRange = this.props.widthRange.map(
                    (value: number) => value * widthRatio,
                )
                this.props.heightRange = this.props.heightRange.map(
                    (value: number) => value * heightRatio,
                )
                this.props.zRange = this.props.zRange.map(
                    (value: number) => value * depthRatio,
                )
                this.props.x *= widthRatio
                this.props.y *= heightRatio
                this.size.width *= widthRatio
                this.size.height *= heightRatio
                this.position.x *= widthRatio
                this.position.y *= heightRatio
                this.position.z *= depthRatio
                this.params.start *= heightRatio
                this.params.rows.forEach(
                    (row: { width: number; height: number; x: number }) => {
                        row.width *= widthRatio
                        row.height *= heightRatio
                        row.x *= widthRatio
                    },
                )
                this.backup.rows.forEach(
                    (row: { width: number; height: number; x: number }) => {
                        row.width *= widthRatio
                        row.height *= heightRatio
                        row.x *= widthRatio
                    },
                )
            },
        )
        __publicField(this, "retire", () => (this.params.isRetiring = true))
        __publicField(this, "hasFaded", () => this.params.retirement > 0.97)
        __publicField(this, "move", (stage2: Stage) => {
            const sk = stage2.sk,
                bounds = stage2.bounds,
                drift = stage2.flow.drift,
                step = stage2.speed,
                corridor = bounds.limitX * 2
            {
                this.position.z = wrap(
                    this.position.z + drift.z * step,
                    this.props.zRange[0],
                    this.props.zRange[1],
                )
                this.position.x = wrap(
                    this.position.x + (drift.x * 0.5 + 0.5) * step,
                    -corridor,
                    corridor,
                )
                this.position.y = wrap(
                    this.position.y + drift.y * step * 0.6,
                    -bounds.limitY * 0.4,
                    -bounds.height * 0.5,
                )
                if (this.position.x <= -bounds.limitX)
                    this.params.beta = doMap(
                        this.position.x,
                        -corridor,
                        -bounds.limitX,
                        0,
                        1,
                    )
                else if (this.position.x >= bounds.limitX)
                    this.params.beta = doMap(
                        this.position.x,
                        bounds.limitX,
                        corridor,
                        1,
                        0,
                    )
                else this.params.beta = 1
            }
            if (sk.millis() > this.params.order * this.params.gap)
                this.params.start = lerp(
                    this.params.start,
                    this.params.isRetiring ? bounds.height : this.position.y,
                    this.params.speed,
                )
            if (this.params.isRetiring)
                this.params.retirement = lerp(
                    this.params.retirement,
                    1,
                    this.params.speed,
                )
            if (stage2.isGlitched)
                this.params.rows.forEach(
                    (row: { width: any; height: any; x: any }) => {
                        row.width = randomFloat(0, this.size.width / 2)
                        row.height = randomFloat(0, this.size.height / 2)
                        row.x = randomFloat(-bounds.width / 4, bounds.width / 4)
                    },
                )
            this.params.alpha = lerp(
                this.params.alpha,
                this.params.isRetiring ? 0 : this.params.beta,
                this.params.speed * (this.params.isRetiring ? 1 : 0.5),
            )
            const woven = lerp(
                this.params.wire,
                this.params.wireTarget,
                WIRE_SPEED2,
            )
            this.params.wire =
                Math.abs(woven - this.params.wireTarget) < 2e-3
                    ? this.params.wireTarget
                    : woven
            this.draw(stage2)
        })
        __publicField(
            this,
            "drow",
            (
                sk: Sketch,
                quality: any,
                x: any,
                y: any,
                width: any,
                height: number,
            ) => {
                sk.push()
                sk.translate(x, y, 0)
                sk.rectMode(sk.CORNER)
                sk.ellipseMode(sk.CORNER)
                // round caps centred on the two ends of the bar (bar spans -h/2 … width - h/2)
                sk.ellipse(-height, 0, height, height, quality)
                sk.rect(-(height / 2), 0, width, height)
                sk.ellipse(width - height, 0, height, height, quality)
                sk.pop()
            },
        )
        __publicField(this, "draw", (stage2: Stage) => {
            const sk = stage2.sk,
                quality = stage2.quality === "HIGH" ? 50 : 16,
                fog = hazeAt(this.position.z, this.props.zRange[0], 0.5),
                opacity =
                    this.params.alpha *
                    (1 -
                        fadeAt(
                            this.position.z,
                            this.props.zRange[0],
                            0.08,
                            0.02,
                        )) *
                    riseAt(this.position.z, this.props.zRange[0], RISE_BAND2),
                tint = haze(
                    rampAt(
                        stage2.scene.palette.clouds,
                        this.position.z,
                        this.props.zRange[0],
                        this.props.zRange[1],
                    ),
                    stage2.scene.palette.sky,
                    fog,
                ),
                lit = shade(tint, 4 * (1 - fog)),
                corrupted = stage2.isGlitched
                    ? Object.values(HSLColors)[
                          random(0, Object.values(HSLColors).length)
                      ]
                    : null
            if (opacity <= 0.01) return
            let offsetY = 0
            const placed = bend(
                stage2.flow.axis,
                stage2.flow.turn,
                stage2.turnRadius,
                this.position.x,
                this.params.start,
                this.position.z,
            )
            sk.push()
            sk.translate(placed.x, placed.y, placed.z)
            const wire = this.params.wire
            if (wire > 0.995) sk.noFill()
            else if (corrupted !== null)
                sk.fill(
                    corrupted.hue,
                    corrupted.saturation,
                    corrupted.lightness,
                    1 - wire,
                )
            else
                sk.fill(
                    lit.hue,
                    lit.saturation,
                    lit.lightness,
                    Math.min(opacity, this.params.beta) * (1 - wire),
                )
            sk.stroke(tint.hue, tint.saturation, tint.lightness, opacity)
            sk.strokeWeight(this.params.beta)
            this.params.rows.forEach(
                (row: { x: any; width: any; height: number }) => {
                    this.drow(
                        sk,
                        quality,
                        row.x,
                        offsetY,
                        row.width,
                        row.height,
                    )
                    offsetY += row.height
                },
            )
            sk.pop()
        })
        this.props = props
        this.size = {
            width: Math.round(
                randomFloat(this.props.widthRange[0], this.props.widthRange[1]),
            ),
            height: Math.round(
                randomFloat(
                    this.props.heightRange[0],
                    this.props.heightRange[1],
                ),
            ),
        }
        this.position = {
            x: Math.round(this.props.x),
            y: Math.round(this.props.y),
            z: Math.round(random(this.props.zRange[0], this.props.zRange[1])),
        }
        this.params = {
            rows: [],
            speed: 0.1,
            order: 0,
            gap: 40,
            start: stage.bounds.height,
            wire: 1,
            wireTarget: 1,
            isRetiring: false,
            retirement: 0,
            alpha: 0,
            beta: 1,
        }
        for (let i = 1; i < this.props.rows; i++)
            this.params.rows.push({
                width: Math.round(this.size.width * randomFloat(0.5, 1)),
                height: Math.round(this.size.height * randomFloat(0.5, 1)),
                x: Math.round(
                    randomFloat(-this.size.width / 4, this.size.width / 4),
                ),
            })
        this.backup = {
            rows: this.params.rows.map((row: any) => ({ ...row })),
        }
    }
}
var Star = class {
    declare props: any
    declare size: any
    declare position: any
    declare seed: any
    declare params: any
    declare backup: any
    declare glitch: any
    declare unglitch: any
    declare wireframe: any
    declare unwireframe: any
    declare rescale: any
    declare move: any
    declare draw: any
    constructor(stage: Stage, props: any) {
        __publicField(this, "props")
        __publicField(this, "size")
        __publicField(this, "position")
        __publicField(this, "seed")
        __publicField(this, "params")
        __publicField(this, "backup")
        __publicField(this, "glitch", () => {
            this.backup = {
                x: this.position.x,
                z: this.position.z,
            }
        })
        __publicField(this, "unglitch", () => {
            this.position.x = this.backup.x
            this.position.z = this.backup.z
        })
        __publicField(
            this,
            "wireframe",
            () => (this.params.isStrokedOnly = true),
        )
        __publicField(
            this,
            "unwireframe",
            () => (this.params.isStrokedOnly = false),
        )
        __publicField(
            this,
            "rescale",
            (widthRatio: number, heightRatio: number, depthRatio: number) => {
                this.props.sizeRange = this.props.sizeRange.map(
                    (value: number) => value * heightRatio,
                )
                this.props.yRange = this.props.yRange.map(
                    (value: number) => value * heightRatio,
                )
                this.props.x *= widthRatio
                this.props.z *= depthRatio
                this.size *= heightRatio
                this.position.x *= widthRatio
                this.position.y *= heightRatio
                this.position.z *= depthRatio
                this.backup.x *= widthRatio
                this.backup.z *= depthRatio
            },
        )
        __publicField(this, "move", (stage2: Stage) => {
            const sk = stage2.sk,
                bounds = stage2.bounds,
                drift = stage2.flow.drift,
                step = stage2.speed
            if (stage2.isGlitched) {
                this.position.x = randomFloat(
                    -bounds.limitX * 3,
                    bounds.limitX * 3,
                )
                this.position.z = randomFloat(
                    -bounds.limitZ * 3,
                    bounds.limitZ * 3,
                )
            } else {
                this.position.z = wrap(
                    this.position.z + drift.z * step * 0.4,
                    -bounds.limitZ * 3,
                    bounds.limitZ * 3,
                )
                this.position.x = wrap(
                    this.position.x + drift.x * step * 0.4,
                    -bounds.limitX * 4,
                    bounds.limitX * 4,
                )
                this.position.y = wrap(
                    this.position.y + drift.y * step,
                    this.props.yRange[1],
                    this.props.yRange[0],
                )
            }
            this.params.twinkle = clamp(
                0.45 + sk.noise(this.seed + stage2.time * 6e-4) * 0.85,
                0,
                1,
            )
            this.params.alpha = lerp(
                this.params.alpha,
                this.params.isStrokedOnly ? 0 : this.params.twinkle,
                this.params.speed,
            )
            this.draw(stage2)
        })
        __publicField(this, "draw", (stage2: Stage) => {
            if (this.params.alpha <= 0.01) return
            const sk = stage2.sk,
                detail = stage2.quality === "HIGH" ? 16 : 6,
                tint = rampAt(
                    stage2.scene.palette.stars,
                    this.position.y,
                    this.props.yRange[0],
                    this.props.yRange[1],
                ),
                corrupted = stage2.isGlitched
                    ? Object.values(HSLColors)[
                          random(0, Object.values(HSLColors).length)
                      ]
                    : null
            const placed = bend(
                stage2.flow.axis,
                stage2.flow.turn,
                stage2.turnRadius,
                this.position.x,
                this.position.y,
                this.position.z,
            )
            sk.push()
            sk.translate(placed.x, placed.y, placed.z)
            if (corrupted !== null)
                sk.fill(
                    corrupted.hue,
                    corrupted.saturation,
                    corrupted.lightness,
                )
            else
                sk.fill(
                    tint.hue,
                    tint.saturation,
                    tint.lightness,
                    this.params.alpha,
                )
            sk.stroke(
                tint.hue,
                tint.saturation,
                tint.lightness,
                corrupted !== null ? 1 : this.params.alpha,
            )
            sk.strokeWeight(1)
            sk.sphere(this.size, 3, detail)
            sk.pop()
        })
        this.props = props
        this.size = Math.round(
            randomFloat(this.props.sizeRange[0], this.props.sizeRange[1]),
        )
        this.position = {
            x: Math.round(this.props.x),
            y: Math.round(random(this.props.yRange[0], this.props.yRange[1])),
            z: Math.round(this.props.z),
        }
        this.seed = randomFloat(0, 1e3)
        this.params = {
            speed: 0.06,
            isStrokedOnly: false,
            alpha: 1,
            twinkle: 1,
        }
        this.backup = {
            x: this.position.x,
            z: this.position.z,
        }
    }
}
var Pov = class {
    declare props: any
    declare position: any
    declare center: any
    declare rotation: any
    declare bearing: any
    declare params: any
    declare animate: any
    declare push: any
    declare orient: any
    declare move: any
    constructor(props: {
        x: any
        y: any
        z: any
        cX: any
        cY: any
        cZ: any
        rV: any
        rH: any
    }) {
        __publicField(this, "props")
        __publicField(this, "position")
        __publicField(this, "center")
        __publicField(this, "rotation")
        __publicField(this, "bearing")
        __publicField(this, "params")
        __publicField(
            this,
            "animate",
            (speed: any, position: any[], center: any[], rotation: any[]) => {
                this.params.speed = speed
                this.params.target.position = {
                    x: position[0],
                    y: position[1],
                    z: position[2],
                }
                this.params.target.center = {
                    x: center[0],
                    y: center[1],
                    z: center[2],
                }
                this.params.target.rotation = { v: rotation[0], h: rotation[1] }
            },
        )
        __publicField(this, "push", () => (this.params.isPushed = true))
        __publicField(this, "orient", (alpha: any, beta: any) => {
            this.params.isOriented = true
            this.params.alpha = alpha
            this.params.beta = beta
        })
        __publicField(this, "move", (stage: Stage) => {
            const bounds = stage.bounds,
                target = this.params.target,
                speed = this.params.speed,
                eye = target.position.y,
                aimed = target.center
            this.position.x = lerp(this.position.x, target.position.x, speed)
            this.position.y = lerp(this.position.y, eye, speed)
            this.position.z = lerp(this.position.z, target.position.z, speed)
            this.center.x = lerp(this.center.x, aimed.x, speed)
            this.center.y = lerp(this.center.y, aimed.y, speed)
            this.center.z = lerp(this.center.z, aimed.z, speed)
            this.bearing.yaw = lerp(
                this.bearing.yaw,
                stage.flow.bearing.yaw,
                0.02,
            )
            this.bearing.pitch = lerp(
                this.bearing.pitch,
                stage.flow.bearing.pitch,
                0.02,
            )
            this.bearing.roll = lerp(
                this.bearing.roll,
                stage.flow.bearing.roll,
                0.02,
            )
            this.rotation.v = lerp(
                this.rotation.v,
                target.rotation.v + this.bearing.yaw,
                speed,
            )
            this.rotation.h = lerp(
                this.rotation.h,
                target.rotation.h + this.bearing.pitch,
                speed,
            )
            if (this.params.isPushed) {
                this.position.x = lerp(
                    this.position.x,
                    target.position.x +
                        doMap(
                            stage.pointer.x,
                            0,
                            bounds.width,
                            bounds.width * 0.2,
                            -bounds.width * 0.2,
                        ),
                    0.1,
                )
                this.position.y = lerp(
                    this.position.y,
                    eye +
                        doMap(
                            stage.pointer.y,
                            0,
                            bounds.height,
                            bounds.height * 0.2,
                            -bounds.height * 0.2,
                        ),
                    0.1,
                )
            }
            if (this.params.isOriented) {
                this.position.x = lerp(
                    this.position.x,
                    target.position.x +
                        doMap(
                            this.params.alpha,
                            -90,
                            90,
                            bounds.width * 0.4,
                            -bounds.width * 0.4,
                        ),
                    0.1,
                )
                this.position.y = lerp(
                    this.position.y,
                    eye +
                        doMap(
                            this.params.beta,
                            0,
                            180,
                            bounds.height * 0.4,
                            -bounds.height * 0.4,
                        ),
                    0.1,
                )
            }
        })
        this.props = props
        this.position = { x: props.x, y: props.y, z: props.z }
        this.center = { x: props.cX, y: props.cY, z: props.cZ }
        this.rotation = { v: props.rV, h: props.rH }
        this.bearing = { yaw: 0, pitch: 0, roll: 0 }
        this.params = {
            target: {
                position: { x: 0, y: 0, z: 0 },
                center: { x: 0, y: 0, z: 0 },
                rotation: { v: 0, h: 0 },
            },
            speed: 0.1,
            alpha: 0,
            beta: 75,
            isPushed: false,
            isOriented: false,
        }
    }
}
var Rainfall = class _Rainfall {
    declare drops: any
    declare ceiling: any
    declare floor: any
    declare rescale: any
    declare resize: any
    declare move: any
    constructor(stage: Stage, count: number) {
        __publicField(this, "drops")
        __publicField(this, "ceiling")
        __publicField(this, "floor")
        __publicField(
            this,
            "rescale",
            (widthRatio: number, heightRatio: number, depthRatio: number) => {
                this.ceiling *= heightRatio
                this.floor *= heightRatio
                this.drops.forEach(
                    (drop: {
                        x: number
                        y: number
                        z: number
                        length: number
                    }) => {
                        drop.x *= widthRatio
                        drop.y *= heightRatio
                        drop.z *= depthRatio
                        drop.length *= heightRatio
                    },
                )
            },
        )
        __publicField(this, "resize", (stage2: Stage, count2: number) => {
            while (this.drops.length > count2) this.drops.pop()
            while (this.drops.length < count2) {
                const seed = new _Rainfall(stage2, 1)
                this.drops.push(seed.drops[0])
            }
        })
        __publicField(this, "move", (stage2: Stage) => {
            const sk = stage2.sk,
                rain = clamp(stage2.scene.rain, 0, 1)
            if (rain <= 0 || this.drops.length === 0) return
            const fall = stage2.bounds.height * 0.22 * (0.6 + rain),
                tint = shade(
                    {
                        hue: stage2.scene.palette.glow.hue,
                        saturation: stage2.scene.palette.glow.saturation,
                        lightness: stage2.scene.palette.glow.lightness,
                    },
                    18,
                )
            sk.push()
            sk.noFill()
            sk.strokeWeight(1)
            sk.stroke(
                tint.hue,
                tint.saturation,
                tint.lightness,
                0.15 + rain * 0.35,
            )
            sk.beginShape(sk.LINES)
            this.drops.forEach(
                (drop: {
                    y: number
                    speed: number
                    x: any
                    z: any
                    length: any
                }) => {
                    drop.y = wrap(
                        drop.y + fall * drop.speed,
                        this.ceiling,
                        this.floor,
                    )
                    sk.vertex(drop.x, drop.y, drop.z)
                    sk.vertex(drop.x, drop.y + drop.length, drop.z)
                },
            )
            sk.endShape()
            sk.pop()
        })
        const bounds = stage.bounds
        this.ceiling = -bounds.height * 5
        this.floor = bounds.height * 2
        this.drops = []
        for (let i = 0; i < count; i++)
            this.drops.push({
                x: randomFloat(-bounds.width * 4, bounds.width * 4),
                y: randomFloat(this.ceiling, this.floor),
                z: randomFloat(-bounds.limitZ * 0.12, -bounds.height * 0.5),
                length: randomFloat(bounds.height * 0.06, bounds.height * 0.16),
                speed: randomFloat(0.8, 1.6),
            })
    }
}
var FLOWS = {
    STRAIGHT: () => ({
        axis: "LINEAR",
        drift: { x: 0, y: 0, z: 1 },
        turn: 0,
        pinch: 1,
        bearing: { yaw: 0, pitch: 0, roll: 0 },
    }),
    BACKWARD: () => ({
        axis: "LINEAR",
        drift: { x: 0, y: 0, z: -1 },
        turn: 0,
        pinch: 1,
        bearing: { yaw: 0, pitch: 0, roll: 0 },
    }),
    STILL: () => ({
        axis: "LINEAR",
        drift: { x: 0, y: 0, z: 0 },
        turn: 0,
        pinch: 1,
        bearing: { yaw: 0, pitch: 0, roll: 0 },
    }),
    RIGHT: () => ({
        axis: "ARC_Y",
        drift: { x: 0, y: 0, z: 1 },
        turn: 1,
        pinch: 1,
        bearing: { yaw: 0, pitch: 0, roll: 0 },
    }),
    LEFT: () => ({
        axis: "ARC_Y",
        drift: { x: 0, y: 0, z: 1 },
        turn: -1,
        pinch: 1,
        bearing: { yaw: 0, pitch: 0, roll: 0 },
    }),
    UP: () => ({
        axis: "ARC_X",
        drift: { x: 0, y: 0, z: 1 },
        turn: -1,
        pinch: 1.3,
        bearing: { yaw: 0, pitch: 0, roll: 0 },
    }),
    DOWN: () => ({
        axis: "ARC_X",
        drift: { x: 0, y: 0, z: 1 },
        turn: 1,
        pinch: 1.3,
        bearing: { yaw: 0, pitch: 0, roll: 0 },
    }),
}
var resolveFlow = (kind: string, curvature: number) => {
    const factory = (FLOWS[kind as keyof typeof FLOWS] || FLOWS.STRAIGHT) as (
        curvature: number,
    ) => ReturnType<(typeof FLOWS)[keyof typeof FLOWS]>
    return factory(curvature)
}
var FLOW_KINDS = [
    "STRAIGHT",
    "BACKWARD",
    "LEFT",
    "RIGHT",
    "UP",
    "DOWN",
    "STILL",
]
var isLit = (kind: string) => kind !== "FLAT"
var HALO_INTENSITY = {
    FLAT: 0,
    DAWN: 0.38,
    ZENITH: 0.22,
    DUSK: 0.45,
    NIGHT: 0.3,
    STORM: 0.5,
}
var shade2 = (lightness: number) => clamp(lightness, 0, 100)
var applyLighting = (
    sk: Sketch,
    kind: string,
    palette: Palette,
    bounds: Bounds,
    time: number,
) => {
    if (!isLit(kind)) return
    const glow = palette.glow,
        sky = palette.sky,
        sway = Math.sin(time * 18e-5),
        drift = Math.cos(time * 12e-5)
    if (kind === "DAWN") {
        sk.ambientLight(glow.hue, glow.saturation * 0.6, shade2(42))
        sk.directionalLight(
            glow.hue,
            glow.saturation,
            shade2(72),
            -0.6 + sway * 0.2,
            0.45,
            -0.65,
        )
        return
    }
    if (kind === "ZENITH") {
        sk.ambientLight(sky.hue, sky.saturation * 0.4, shade2(62))
        sk.directionalLight(
            glow.hue,
            glow.saturation * 0.8,
            shade2(80),
            0,
            1,
            -0.25,
        )
        return
    }
    if (kind === "DUSK") {
        sk.ambientLight(glow.hue, glow.saturation * 0.5, shade2(28))
        sk.pointLight(
            glow.hue,
            glow.saturation,
            shade2(78),
            bounds.limitX * sway,
            -bounds.height * 3,
            -bounds.limitZ * 0.35,
        )
        sk.pointLight(
            sky.hue,
            sky.saturation,
            shade2(52),
            -bounds.limitX * drift,
            -bounds.height * 6,
            -bounds.limitZ * 0.7,
        )
        return
    }
    if (kind === "NIGHT") {
        sk.ambientLight(sky.hue, sky.saturation * 0.35, shade2(16))
        sk.pointLight(
            glow.hue,
            glow.saturation,
            shade2(64),
            bounds.limitX * 0.4 * sway,
            -bounds.height * 8,
            -bounds.limitZ * 0.2,
        )
        sk.directionalLight(sky.hue, sky.saturation, shade2(34), 0.3, 0.8, -0.5)
        return
    }
    if (kind === "STORM") {
        const strike = Math.pow(Math.abs(Math.sin(time * 16e-4)), 12)
        sk.ambientLight(sky.hue, sky.saturation * 0.3, shade2(22 + strike * 55))
        sk.directionalLight(
            glow.hue,
            glow.saturation,
            shade2(40 + strike * 50),
            sway,
            0.7,
            -0.4,
        )
    }
}
var DARKNESS = 0.02
var TWILIGHT = 0.22
var lightingForHour = (hour: number) => {
    if (hour < 5) return "NIGHT"
    if (hour < 8) return "DAWN"
    if (hour < 17) return "ZENITH"
    if (hour < 21) return "DUSK"
    return "NIGHT"
}
var resolveLighting = (
    ambience: string,
    lighting: string,
    now = /* @__PURE__ */ new Date(),
) => (ambience === "LIVE" ? lightingForHour(now.getHours()) : lighting)
var NIGHTWARD = {
    ZENITH: "DUSK",
    DAWN: "NIGHT",
    DUSK: "NIGHT",
    FLAT: "FLAT",
    NIGHT: "NIGHT",
    STORM: "STORM",
}
var nightward = (kind: string) =>
    NIGHTWARD[kind as keyof typeof NIGHTWARD] || kind
var temper = (kind: string, index: number | null, hour: number) => {
    if (index === null || kind === "FLAT" || kind === "STORM") return kind
    if (index <= DARKNESS) return "NIGHT"
    if (kind === "NIGHT" && index >= TWILIGHT)
        return hour < 12 ? "DAWN" : "DUSK"
    return kind
}
var ANCHORS = {
    DAWN: { low: 40, high: 56, from: DARKNESS, to: TWILIGHT },
    DUSK: { low: 30, high: 46, from: DARKNESS, to: TWILIGHT },
    NIGHT: { low: 10, high: 22, from: 0, to: DARKNESS },
    STORM: { low: 24, high: 44, from: 0, to: TWILIGHT },
}
var TINTS = {
    FLAT: { hue: 0, pull: 0, anchor: 0, spread: 1, saturation: 1 },
    ZENITH: { hue: 0, pull: 0, anchor: 0, spread: 1, saturation: 1 },
    DAWN: { hue: 18, pull: 0.35, anchor: 48, spread: 0.9, saturation: 1.05 },
    DUSK: { hue: 12, pull: 0.45, anchor: 38, spread: 0.85, saturation: 1.1 },
    NIGHT: { hue: 232, pull: 0.9, anchor: 16, spread: -0.42, saturation: 0.5 },
    STORM: { hue: 210, pull: 0.5, anchor: 34, spread: 0.6, saturation: 0.6 },
}
var anchorAt = (
    kind: string,
    tint: (typeof TINTS)[keyof typeof TINTS],
    index: number | null,
) => {
    const span = ANCHORS[kind as keyof typeof ANCHORS]
    if (index === null || span === void 0) return tint.anchor
    const share = clamp(doMap(index, span.from, span.to, 0, 1), 0, 1)
    return lerp(span.low, span.high, share * share * (3 - 2 * share))
}
var toward = (from: number, to: number, amount: number) => {
    const delta = (((to - from + 540) % 360) - 180) * amount
    return (from + delta + 360) % 360
}
var paint = (
    color: HSLColor,
    tint: {
        hue: any
        pull: any
        saturation: number
        anchor: number
        spread: number
    },
    reference: number,
) => ({
    ...color,
    hue: toward(color.hue, tint.hue, tint.pull),
    saturation: clamp(color.saturation * tint.saturation, 0, 100),
    lightness: clamp(
        tint.anchor + (color.lightness - reference) * tint.spread,
        0,
        100,
    ),
})
var tintPalette = (
    palette: Palette,
    kind: string,
    index: number | null = null,
): Palette => {
    const tint = TINTS[kind as keyof typeof TINTS]
    if (tint === void 0 || tint.pull === 0) return palette
    const lit = { ...tint, anchor: anchorAt(kind, tint, index) },
        reference = palette.sky.lightness,
        ramp = (band: { near: any; far: any }) => ({
            near: paint(band.near, lit, reference),
            far: paint(band.far, lit, reference),
        })
    return {
        sky: paint(palette.sky, lit, reference),
        ground: paint(palette.ground, lit, reference),
        glow: paint(palette.glow, lit, reference),
        mountains: ramp(palette.mountains),
        clouds: ramp(palette.clouds),
        stars: ramp(palette.stars),
    }
}
var LIT_SKY = 50
var overcast = (palette: Palette, amount: number) => {
    const reference = palette.sky.lightness,
        cover = clamp(amount, 0, 1) * clamp(reference / LIT_SKY, 0.25, 1)
    if (cover <= 0.01) return palette
    const dull = (color: HSLColor) => ({
            ...color,
            saturation: clamp(color.saturation * (1 - 0.6 * cover), 0, 100),
            lightness: clamp(
                lerp(color.lightness, reference, 0.35 * cover) *
                    (1 - 0.12 * cover),
                0,
                100,
            ),
        }),
        band = (ramp: { near: any; far: any }) => ({
            near: dull(ramp.near),
            far: dull(ramp.far),
        })
    return {
        sky: dull(palette.sky),
        ground: dull(palette.ground),
        glow: dull(palette.glow),
        mountains: band(palette.mountains),
        clouds: band(palette.clouds),
        stars: band(palette.stars),
    }
}
var REFERENCE_SPEED = 30
var painted = (sk: Sketch, draw: { (): void; (): void }) => {
    sk.setDepthTest(false)
    draw()
    sk.setDepthTest(true)
}
var MAX_SURGE = 420
var MIN_CURVATURE = 0.05
var SETTLE = 0.05
var SETTLE_EVERY = 12
var STRAIGHT = 0.02
var RESOLUTIONS = {
    HIGH: 32,
    LOW: 14,
}
var REFERENCE_ASPECT = 16 / 9
var MAX_STRETCH = 4
var RESIZE_DELAY = 220
var CHROME_TOLERANCE = 0.3
var IDLE_DRIFT = 0.05
var ENTRY_JITTER = 0.015
var viewport = (container: HTMLElement | undefined) =>
    container !== void 0 &&
    container.clientWidth > 0 &&
    container.clientHeight > 0
        ? { width: container.clientWidth, height: container.clientHeight }
        : { width: window.innerWidth, height: window.innerHeight }
var computeBounds = (container: HTMLElement | undefined) => {
    const { width, height } = viewport(container)
    return {
        width,
        height,
        limitX: width * 4,
        limitY: height * 40,
        limitZ: height * 80,
    }
}
var createGlitchscape = (
    options: GlitchscapeOptions,
): GlitchscapeController => {
    const bounds = computeBounds(options.container),
        stage: Stage = {
            sk: null as unknown as Sketch,
            bounds,
            scene: { ...options.scene },
            flow: resolveFlow(options.scene.flow, options.scene.curvature),
            quality: options.quality,
            resolution: RESOLUTIONS[options.quality] || RESOLUTIONS.HIGH,
            stretch: clamp(
                REFERENCE_ASPECT / (bounds.width / bounds.height),
                1,
                MAX_STRETCH,
            ),
            speed: REFERENCE_SPEED,
            surge: 0,
            turnRadius: 0,
            time: 0,
            pointer: { x: 0, y: 0 },
            isGlitched: false,
        },
        scroll = { position: 0, limit: 0, previous: 0 },
        pov = new Pov({
            x: 0,
            y: -bounds.height * 0.75,
            z: -bounds.limitZ * 2,
            cX: 0,
            cY: -bounds.height * 0.75,
            cZ: -bounds.limitZ * 2,
            rH: 0,
            rV: 0,
        })
    let mountains: MountainEntity[] = [],
        clouds: CloudEntity[] = [],
        stars: StarEntity[] = [],
        camera: Camera3D | null = null,
        rainfall: RainfallEntity | null = null,
        resizing = 0,
        measured = { width: bounds.width, height: bounds.height },
        isReady = false,
        target = options.scene,
        targetFlow = resolveFlow(options.scene.flow, options.scene.curvature),
        settling = 0,
        onOrientationChange: (() => void) | null = null,
        observer: ResizeObserver | null = null
    const aspectStretch = () =>
        clamp(
            REFERENCE_ASPECT / (stage.bounds.width / stage.bounds.height),
            1,
            MAX_STRETCH,
        )
    const frame = () =>
        pov.animate(
            0.05,
            [0, -bounds.height * 0.75, -bounds.height * 0.1],
            [0, -bounds.height * 0.75, -bounds.limitZ],
            [0, 0],
        )
    const applyQuality = (quality: string) => {
        const resolved = quality === "LOW" ? "LOW" : "HIGH",
            detail = RESOLUTIONS[resolved]
        stage.quality = resolved
        stage.resolution =
            options.device === "MOBILE" ? Math.min(detail, 20) : detail
        if (!isReady) return
        if (resolved === "LOW") {
            mountains.forEach((mountain) => mountain.wireframe())
            clouds.forEach((cloud) => cloud.wireframe())
            stars.forEach((star) => star.wireframe())
        } else {
            mountains.forEach((mountain) => mountain.unwireframe())
            clouds.forEach((cloud) => cloud.unwireframe())
            stars.forEach((star) => star.unwireframe())
        }
    }
    const counts = () => {
        const isMobile = options.device === "MOBILE",
            base = isMobile ? 10 : 20,
            ceiling = isMobile ? 14 : 48,
            density = clamp(stage.scene.density, 0.3, 4),
            mountains2 = clamp(Math.round(base * density), 4, ceiling)
        return {
            mountains: mountains2,
            clouds: clamp(Math.round(mountains2 / 2), 2, isMobile ? 7 : 24),
            stars: isMobile ? 24 : 80,
            drops: Math.round(
                clamp(stage.scene.rain, 0, 1) * (isMobile ? 20 : 60),
            ),
        }
    }
    const settle = () => {
        const live = stage.scene,
            near = (from: number, to: number) => lerp(from, to, SETTLE)
        live.shape = target.shape
        live.turbulence = target.turbulence
        live.flow = target.flow
        live.lighting = target.lighting
        live.ambience = target.ambience
        live.endless = target.endless
        live.palette = target.palette
        live.filter = target.filter
        live.speed = near(live.speed, target.speed)
        live.curvature = near(live.curvature, target.curvature)
        live.density = near(live.density, target.density)
        live.corridor = near(live.corridor, target.corridor)
        live.relief = near(live.relief, target.relief)
        live.breadth = near(live.breadth, target.breadth)
        live.altitude = near(live.altitude, target.altitude)
        live.fov = near(live.fov, target.fov)
        live.rain = near(live.rain, target.rain)
        live.mist = near(live.mist, target.mist)
        const flow = stage.flow,
            lean = flow.turn * flow.pinch,
            wanted =
                flow.axis === targetFlow.axis
                    ? targetFlow.turn * targetFlow.pinch
                    : 0,
            eased = near(lean, wanted)
        if (Math.abs(eased) < STRAIGHT && flow.axis !== targetFlow.axis) {
            flow.axis = targetFlow.axis
            flow.turn = 0
            flow.pinch = 0
        } else {
            flow.turn = Math.abs(eased) < STRAIGHT ? 0 : Math.sign(eased)
            flow.pinch = Math.abs(eased)
        }
        flow.drift.z = near(flow.drift.z, targetFlow.drift.z)
        settling += 1
        if (settling % SETTLE_EVERY === 0) reconcile()
    }
    const turnRadius = () =>
        bounds.limitZ /
        clamp(stage.scene.curvature * stage.flow.pinch, MIN_CURVATURE, 2.5)
    const entryDepth = (zRange: number[]) => {
        const drift = stage.flow.drift.z
        if (Math.abs(drift) < IDLE_DRIFT) return null
        const span = zRange[1] - zRange[0],
            jitter = span * randomFloat(0, ENTRY_JITTER)
        return drift > 0 ? zRange[0] + jitter : zRange[1] - jitter
    }
    const spawnMountain = () => {
        const sk = stage.sk,
            corridor = clampCorridor(stage.scene.corridor)
        const breadth = clamp(stage.scene.breadth, 0.15, 3)
        const girth = breadth * stage.stretch
        return new Mountain(stage, {
            widthRange: [sk.width * 14 * girth, sk.width * 16 * girth],
            heightRange: [-sk.height * 20, -sk.height * 22],
            x: twoRangesRandom(
                -bounds.limitX * corridor,
                -sk.width * corridor,
                sk.width * corridor,
                bounds.limitX * corridor,
            ),
            y: sk.height * 10,
            zRange: [-bounds.limitZ, 0],
        })
    }
    const spawnCloud = () => {
        const sk = stage.sk
        return new Cloud(stage, {
            widthRange: [sk.width, sk.width * 2],
            heightRange: [-sk.height * 0.1, -sk.height * 0.15],
            x: randomFloat(-bounds.limitX * 2, bounds.limitX * 2),
            y: randomFloat(-sk.height, -sk.height * 2),
            zRange: [-bounds.limitZ, 0],
            rows: Math.round(randomFloat(3, 5)),
        })
    }
    const spawnStar = () => {
        const sk = stage.sk
        return new Star(stage, {
            sizeRange: [-sk.height * 0.05, -sk.height * 0.15],
            x: randomFloat(-bounds.limitX * 4, bounds.limitX * 4),
            yRange: [-bounds.limitY * 0.5, -bounds.limitY],
            z: randomFloat(-bounds.limitZ * 3, bounds.limitZ * 3),
        })
    }
    const dress = <T extends MountainEntity | CloudEntity | StarEntity>(
        entity: T,
    ): T => {
        const isLow = stage.quality === "LOW"
        if (isLow) entity.wireframe()
        else entity.unwireframe()
        if (entity instanceof Star)
            entity.params.alpha = isLow ? 0 : entity.params.twinkle
        else entity.params.wire = isLow ? 1 : 0
        return entity
    }
    const grow = <T extends MountainEntity | CloudEntity | StarEntity>(
        entity: T,
    ): T => {
        const edge = entryDepth(entity.props.zRange)
        if (edge !== null) entity.position.z = edge
        return dress(entity)
    }
    const order = () => {
        mountains.sort((a, b) => a.position.z - b.position.z)
        mountains.forEach((mountain, index) => (mountain.params.order = index))
        clouds.sort((a, b) => a.position.z - b.position.z)
        clouds.forEach((cloud, index) => (cloud.params.order = index))
    }
    const populate = () => {
        const target2 = counts()
        for (let i = 0; i < target2.mountains; i++)
            mountains.push(spawnMountain())
        for (let i = 0; i < target2.clouds; i++) clouds.push(spawnCloud())
        for (let i = 0; i < target2.stars; i++) stars.push(spawnStar())
        rainfall = new Rainfall(stage, target2.drops)
        order()
    }
    const reconcile = () => {
        if (!isReady) return
        const target2 = counts()
        let hasGrown = false
        const standing = mountains.filter(
                (mountain) => !mountain.params.isRetiring,
            ),
            floating = clouds.filter((cloud) => !cloud.params.isRetiring)
        while (standing.length > target2.mountains) standing.shift()?.retire()
        while (standing.length < target2.mountains) {
            mountains.push(grow(spawnMountain()))
            standing.push(mountains[mountains.length - 1])
            hasGrown = true
        }
        while (floating.length > target2.clouds) floating.shift()?.retire()
        while (floating.length < target2.clouds) {
            clouds.push(grow(spawnCloud()))
            floating.push(clouds[clouds.length - 1])
            hasGrown = true
        }
        while (stars.length > target2.stars) stars.pop()
        while (stars.length < target2.stars) {
            stars.push(dress(spawnStar()))
            hasGrown = true
        }
        rainfall?.resize(stage, target2.drops)
        if (!hasGrown) return
        order()
    }
    const measure2 = () => {
        const next = computeBounds(options.container)
        bounds.width = next.width
        bounds.height = next.height
        bounds.limitX = next.limitX
        bounds.limitY = next.limitY
        bounds.limitZ = next.limitZ
    }
    const adapt = () => {
        const sk = stage.sk
        if (sk === null || !isReady) return
        const { width, height } = viewport(options.container),
            widthRatio = width / measured.width,
            heightRatio = height / measured.height
        const chrome =
            options.device === "MOBILE" &&
            widthRatio === 1 &&
            Math.abs(heightRatio - 1) < CHROME_TOLERANCE
        if (sk.width !== width || sk.height !== height)
            sk.resizeCanvas(width, height)
        if (chrome || (widthRatio === 1 && heightRatio === 1)) return
        measured = { width, height }
        measure2()
        mountains.forEach((mountain) =>
            mountain.rescale(widthRatio, heightRatio, heightRatio),
        )
        clouds.forEach((cloud) =>
            cloud.rescale(widthRatio, heightRatio, heightRatio),
        )
        stars.forEach((star) =>
            star.rescale(widthRatio, heightRatio, heightRatio),
        )
        rainfall?.rescale(widthRatio, heightRatio, heightRatio)
        order()
        frame()
    }
    const onResize = () => {
        const sk = stage.sk
        if (sk === null) return
        const { width, height } = viewport(options.container)
        if (sk.width === width && sk.height === height) return
        if (width !== sk.width) sk.resizeCanvas(width, height)
        window.clearTimeout(resizing)
        resizing = window.setTimeout(adapt, RESIZE_DELAY)
    }
    const instance = new Sketch3D((sk) => {
        stage.sk = sk
        sk.setup = () => {
            const size = viewport(options.container)
            sk.createCanvas(size.width, size.height, sk.WEBGL).parent(
                options.parent,
            )
            sk.colorMode(sk.HSL)
            sk.rectMode(sk.CENTER)
            sk.frameRate(30)
            camera = sk.createCamera()
            const sky = stage.scene.palette.sky
            sk.background(sky.hue, sky.saturation, sky.lightness)
            window.addEventListener("resize", onResize)
            if (
                options.container !== void 0 &&
                typeof ResizeObserver !== "undefined"
            ) {
                observer = new ResizeObserver(onResize)
                observer.observe(options.container)
            }
            if (screen.orientation !== void 0) {
                onOrientationChange = () => setTimeout(onResize, 100)
                screen.orientation.addEventListener(
                    "change",
                    onOrientationChange,
                    true,
                )
            }
            populate()
            isReady = true
            frame()
            applyQuality(stage.quality)
        }
        sk.draw = () => {
            if (camera === null) return
            const scene = stage.scene,
                sky = scene.palette.sky
            settle()
            stage.time = sk.millis()
            stage.pointer.x = sk.mouseX
            stage.pointer.y = sk.mouseY
            stage.bounds.width = sk.width
            stage.bounds.height = sk.height
            stage.stretch = aspectStretch()
            const delta = Math.abs(scroll.position - scroll.previous)
            scroll.previous = scroll.position
            stage.surge = lerp(
                stage.surge,
                scene.endless ? clamp(delta * 6, 0, MAX_SURGE) : 0,
                0.2,
            )
            stage.speed = REFERENCE_SPEED * scene.speed + stage.surge
            stage.turnRadius = turnRadius()
            sk.clear()
            sk.background(sky.hue, sky.saturation, sky.lightness)
            pov.move(stage)
            camera.setPosition(pov.position.x, pov.position.y, pov.position.z)
            camera.lookAt(pov.center.x, pov.center.y, pov.center.z)
            camera.perspective(
                toRadians(clamp(scene.fov, 20, 110)),
                sk.width / sk.height,
                bounds.height * 0.6,
                bounds.limitZ * 1.5,
            )
            camera.pan(pov.rotation.v)
            camera.tilt(pov.rotation.h)
            applyLighting(
                sk,
                resolveLighting(scene.ambience, scene.lighting),
                scene.palette,
                bounds,
                stage.time,
            )
            sk.push()
            sk.translate(0, scene.altitude * bounds.height, 0)
            mountains.forEach((mountain) => mountain.advance(stage))
            if (mountains.some((mountain) => mountain.hasFolded()))
                mountains = mountains.filter(
                    (mountain) => !mountain.hasFolded(),
                )
            mountains.sort((a, b) => a.position.z - b.position.z)
            painted(sk, () =>
                mountains.forEach((mountain) => mountain.draw(stage)),
            )
            clouds.forEach((cloud) => cloud.move(stage))
            if (clouds.some((cloud) => cloud.hasFaded()))
                clouds = clouds.filter((cloud) => !cloud.hasFaded())
            stars.forEach((star) => star.move(stage))
            sk.pop()
            if (scene.mist > 0) {
                const surface = scene.palette.ground
                sk.push()
                sk.noStroke()
                sk.translate(0, pov.position.y + bounds.height * 0.75, 0)
                sk.rotateX(Math.PI / 2)
                sk.fill(
                    surface.hue,
                    surface.saturation,
                    surface.lightness,
                    clamp(0.45 + scene.mist * 0.55, 0, 1),
                )
                sk.plane(bounds.limitX * 10, bounds.limitZ * 1.4)
                sk.pop()
            }
            rainfall?.move(stage)
        }
        sk.mouseMoved = () => pov.push()
        sk.touchMoved = () => pov.push()
    })
    return {
        setQuality: (quality) => applyQuality(quality),
        setGlitched: (isGlitched) => {
            if (isGlitched === stage.isGlitched) return
            if (isGlitched) {
                mountains.forEach((mountain) => mountain.glitch())
                clouds.forEach((cloud) => cloud.glitch())
                stars.forEach((star) => star.glitch())
            } else {
                mountains.forEach((mountain) => mountain.unglitch())
                clouds.forEach((cloud) => cloud.unglitch())
                stars.forEach((star) => star.unglitch())
            }
            stage.isGlitched = isGlitched
        },
        setScroll: (progress, limit) => {
            scroll.position = progress
            scroll.limit = limit
        },
        setScene: (scene) => {
            target = scene
            targetFlow = resolveFlow(scene.flow, scene.curvature)
        },
        // Moves the running scene into another host (a background remounted by another layout
        // template): same canvas, same terrain, no restart
        adopt: (parent, container) => {
            options.parent = parent
            options.container = container
            const canvas = stage.sk?.canvas
            if (canvas && canvas.parentNode !== parent)
                parent.appendChild(canvas)
            observer?.disconnect()
            observer = null
            if (container !== void 0 && typeof ResizeObserver !== "undefined") {
                observer = new ResizeObserver(onResize)
                observer.observe(container)
            }
            onResize()
        },
        park: (lot) => {
            const canvas = stage.sk?.canvas
            if (canvas) lot.appendChild(canvas)
        },
        pause: () => instance.noLoop(),
        resume: () => instance.loop(),
        destroy: () => {
            window.clearTimeout(resizing)
            window.removeEventListener("resize", onResize)
            observer?.disconnect()
            observer = null
            if (onOrientationChange !== null && screen.orientation !== void 0)
                screen.orientation.removeEventListener(
                    "change",
                    onOrientationChange,
                    true,
                )
            mountains = []
            clouds = []
            stars = []
            rainfall = null
            isReady = false
            instance.remove()
        },
    }
}
var palettes = {
    SOLAR: {
        sky: HSLColors.creamySun,
        ground: HSLColors.creamySun,
        mountains: { near: HSLColors.cream, far: HSLColors.creamySun },
        clouds: { near: HSLColors.clay, far: HSLColors.creamySun },
        stars: { near: HSLColors.soil, far: HSLColors.clay },
        glow: HSLColors.creamySun,
    },
    DEEP: {
        sky: HSLColors.creamySun,
        ground: HSLColors.clay,
        mountains: { near: HSLColors.titaniumWhite, far: HSLColors.sandstone },
        clouds: { near: HSLColors.sandstone, far: HSLColors.creamySun },
        stars: { near: HSLColors.deepBlack, far: HSLColors.soil },
        glow: HSLColors.clearWater,
    },
}
var DEFAULT_UNIVERSE = "DAYBREAK" as const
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
    palette: palettes.SOLAR,
}
var universes = {
    DAYBREAK: { ...SCENE_DEFAULTS, filter: filters.creamySun },
    MONOLITH: { ...SCENE_DEFAULTS, filter: filters.grayscale },
    NIGHTLY: { ...SCENE_DEFAULTS, filter: filters.nightly },
    CANDY_FLOSS: { ...SCENE_DEFAULTS, filter: filters.candyFloss },
    SOFT_WIND: { ...SCENE_DEFAULTS, filter: filters.softWind },
    MIRAGE: { ...SCENE_DEFAULTS, filter: filters.creamySun },
    TEMPEST: { ...SCENE_DEFAULTS, filter: filters.nightly },
    SOFT_STEEL: { ...SCENE_DEFAULTS, filter: filters.softSteel },
    BISCAROSSE: { ...SCENE_DEFAULTS, filter: filters.biscarosse },
}
var UNIVERSE_KEYS = Object.keys(universes)
var mergePalette = (base: Palette, override: Palette | undefined): Palette => {
    if (override === void 0) return base
    return {
        sky: override.sky || base.sky,
        ground: override.ground || base.ground,
        mountains: override.mountains || base.mountains,
        clouds: override.clouds || base.clouds,
        stars: override.stars || base.stars,
        glow: override.glow || base.glow,
    }
}
var pick = (
    value: string | number | boolean | SceneFilter | undefined,
    fallback: any,
) => (value === void 0 ? fallback : value)
var resolveScene = (universe: string, override?: Partial<Scene>): Scene => {
    const base =
            universes[
                (universe || DEFAULT_UNIVERSE) as keyof typeof universes
            ] || universes[DEFAULT_UNIVERSE],
        patch = override || {}
    return {
        shape: pick(patch.shape, base.shape),
        flow: pick(patch.flow, base.flow),
        speed: pick(patch.speed, base.speed),
        curvature: pick(patch.curvature, base.curvature),
        density: pick(patch.density, base.density),
        corridor: pick(patch.corridor, base.corridor),
        relief: pick(patch.relief, base.relief),
        breadth: pick(patch.breadth, base.breadth),
        altitude: pick(patch.altitude, base.altitude),
        fov: pick(patch.fov, base.fov),
        turbulence: pick(patch.turbulence, base.turbulence),
        lighting: pick(patch.lighting, base.lighting),
        ambience: pick(patch.ambience, base.ambience),
        rain: pick(patch.rain, base.rain),
        endless: pick(patch.endless, base.endless),
        mist: pick(patch.mist, base.mist),
        palette: mergePalette(base.palette, patch.palette),
        filter: pick(patch.filter, base.filter),
    }
}
var named = (entries: {
    CANYON: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    GORGE: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    SLIPSTREAM: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    CATHEDRAL: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    VALLEY: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    PLAIN: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    HORIZON: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    RIDGELINE: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        turbulence: number
        curvature: number
    }
    SPIRES: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    DUNES: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    TERRACES: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    MONOLITHS: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
    }
    SWARM: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        turbulence: number
        curvature: number
    }
    FREE: {
        shape: string
        corridor: number
        breadth: number
        relief: number
        altitude: number
        fov: number
        density: number
        speed: number
        curvature: number
        turbulence: number
    }
}) => entries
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
        curvature: 0.55,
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
        curvature: 0.95,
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
        curvature: 0.8,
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
        curvature: 0.6,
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
        curvature: 0.5,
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
        curvature: 0.35,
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
        curvature: 0.3,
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
        curvature: 0.7,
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
        curvature: 0.6,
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
        curvature: 0.45,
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
        curvature: 0.6,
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
        curvature: 0.5,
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
        curvature: 0.75,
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
        turbulence: 0.6,
    },
})
var DISPOSITION_KEYS = Object.keys(dispositions)
var GEOCODING = "https://geocoding-api.open-meteo.com/v1/search"
var FORECAST = "https://api.open-meteo.com/v1/forecast"
var TIMEOUT = 6e3
var FULL_SUN = 1e3
var measure = (value: null | undefined) => {
    const read = Number(value)
    return value === null || value === void 0 || Number.isNaN(read)
        ? null
        : read
}
var luminosityIndex = (luminosity: number | null) =>
    luminosity === null ? null : clamp(luminosity / FULL_SUN, 0, 1)
/** Why a live-weather request did not give a usable answer. */
type WeatherFailure = "aborted" | "timeout" | "network" | "http" | "parse" | "shape"
/** Expected situations where the live weather simply isn't available: not a fault. */
type WeatherFallback = "no-place" | "no-location"
type Fetched =
    | { ok: true; data: unknown }
    | {
          ok: false
          reason: WeatherFailure
          url: string
          httpStatus?: number
          message?: string
      }
type WeatherOutcome =
    | { status: "ok"; weather: Weather }
    | { status: "fallback"; reason: WeatherFallback }
    | {
          status: "failed"
          reason: WeatherFailure
          url?: string
          httpStatus?: number
          message?: string
      }
var WEATHER_EVENT = "glitchscape:weather"
var failed = (fetched: Extract<Fetched, { ok: false }>): WeatherOutcome => {
    const { ok: _ok, ...cause } = fetched
    return { status: "failed", ...cause }
}
/** The address without its query string: enough to tell which call failed, nothing personal. */
var bareUrl = (url: string) => {
    try {
        const parsed = new URL(url)
        return parsed.origin + parsed.pathname
    } catch (error) {
        return "invalid-url"
    }
}
/**
 * One GET returning JSON. Never throws and never hides the cause: a request that was cancelled
 * (`aborted`: the component went away), one that ran out of time (`timeout`), a connection that
 * failed (`network`), an error status (`http`) and a body that isn't JSON (`parse`) are told apart.
 */
var ask = async (url: string, outer?: AbortSignal): Promise<Fetched> => {
    const controller = new AbortController(),
        where = bareUrl(url)
    let timedOut = false
    const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
    }, TIMEOUT)
    const forward = () => controller.abort()
    if (outer) {
        if (outer.aborted) {
            clearTimeout(timer)
            return { ok: false, reason: "aborted", url: where }
        }
        outer.addEventListener("abort", forward, { once: true })
    }
    const interrupted = (error: unknown): Fetched | null => {
        if (timedOut) return { ok: false, reason: "timeout", url: where }
        if (controller.signal.aborted)
            return { ok: false, reason: "aborted", url: where }
        return null
    }
    try {
        let response: Response
        try {
            response = await fetch(url, { signal: controller.signal })
        } catch (error) {
            return (
                interrupted(error) ?? {
                    ok: false,
                    reason: "network",
                    url: where,
                    message: error instanceof Error ? error.message : String(error),
                }
            )
        }
        if (!response.ok)
            return {
                ok: false,
                reason: "http",
                url: where,
                httpStatus: response.status,
            }
        try {
            return { ok: true, data: await response.json() }
        } catch (error) {
            return (
                interrupted(error) ?? {
                    ok: false,
                    reason: "parse",
                    url: where,
                    message: error instanceof Error ? error.message : String(error),
                }
            )
        }
    } finally {
        clearTimeout(timer)
        outer?.removeEventListener("abort", forward)
    }
}
var placeFromTimeZone = () => {
    try {
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
        if (!zone) return null
        const parts = zone.split("/")
        if (parts.length < 2 || parts[0] === "Etc") return null
        const city = parts[parts.length - 1]
        if (city === "" || /[+0-9]/.test(city)) return null
        return city.replace(/_/g, " ")
    } catch (error) {
        return null
    }
}
var rainFromCode = (code: number, millimetres: number) => {
    if (code >= 95) return 1
    if (code >= 80) return 0.75
    if (code >= 71) return 0.5
    if (code >= 61) return clamp(0.45 + millimetres * 0.2, 0.45, 1)
    if (code >= 51) return 0.3
    return 0
}
var isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null
var fetchLocalWeather = async (signal?: AbortSignal): Promise<WeatherOutcome> => {
    const place = placeFromTimeZone()
    if (place === null) return { status: "fallback", reason: "no-place" }
    const found = await ask(
        `${GEOCODING}?name=${encodeURIComponent(place)}&count=1&format=json`,
        signal,
    )
    if (!found.ok) return failed(found)
    if (!isRecord(found.data))
        return {
            status: "failed",
            reason: "shape",
            url: bareUrl(GEOCODING),
            message: "the geocoding answer is not an object",
        }
    // an unknown place comes back as an object without `results`: the normal "no live weather"
    const results = found.data.results
    if (results === undefined || (Array.isArray(results) && results.length === 0))
        return { status: "fallback", reason: "no-location" }
    const spot = Array.isArray(results) ? results[0] : null
    if (!isRecord(spot) || !Number.isFinite(Number(spot.latitude)) || !Number.isFinite(Number(spot.longitude)))
        return {
            status: "failed",
            reason: "shape",
            url: bareUrl(GEOCODING),
            message: "the geocoding result has no usable coordinates",
        }
    const reading = await ask(
        `${FORECAST}?latitude=${Number(spot.latitude)}&longitude=${Number(spot.longitude)}&current=precipitation,weather_code,cloud_cover,is_day,temperature_2m,relative_humidity_2m,shortwave_radiation`,
        signal,
    )
    if (!reading.ok) return failed(reading)
    const current = isRecord(reading.data) ? reading.data.current : null
    if (!isRecord(current))
        return {
            status: "failed",
            reason: "shape",
            url: bareUrl(FORECAST),
            message: "the forecast answer has no `current` block",
        }
    const code = Number(current.weather_code) || 0
    return {
        status: "ok",
        weather: {
            place,
            code,
            rain: rainFromCode(code, Number(current.precipitation) || 0),
            cloud: clamp((Number(current.cloud_cover) || 0) / 100, 0, 1),
            temperature: measure(current.temperature_2m as null | undefined),
            humidity: measure(current.relative_humidity_2m as null | undefined),
            luminosity: measure(current.shortwave_radiation as null | undefined),
            isStorm: code >= 95,
            isFoggy: code === 45 || code === 48,
            isDay: Number(current.is_day) === 1,
        },
    }
}
/** Tell the page (event) and the console what happened; only real faults are warnings. */
var reportWeather = (outcome: WeatherOutcome) => {
    if (typeof window === "undefined") return
    window.dispatchEvent(new CustomEvent(WEATHER_EVENT, { detail: outcome }))
    if (outcome.status === "failed" && outcome.reason !== "aborted")
        console.warn(
            `[Dreamlike Landscape] live weather failed (${outcome.reason}` +
                `${outcome.httpStatus ? ` ${outcome.httpStatus}` : ""}) ` +
                `${outcome.url ?? ""}${outcome.message ? `: ${outcome.message}` : ""}. ` +
                "Keeping the previous reading, or the fixed ambience.",
        )
    else if (outcome.status === "fallback")
        console.info(
            `[Dreamlike Landscape] live weather unavailable (${outcome.reason}): using the fixed ambience.`,
        )
}

import { ControlType } from "framer"
import type { PropertyControls } from "framer"
var CUE_EVENT = "glitchscape:scene"
var CUE_REQUEST = "glitchscape:request"
var AMBIENCES = Object.keys(filters)
var LIGHTS = ["FLAT", "DAWN", "ZENITH", "DUSK", "NIGHT", "STORM"]
var titleCase = (key: string) =>
    key
        .replace(/_/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .replace(/^\w/, (c: string) => c.toUpperCase())
/** The enum values the controls offer are the readable titles; the engine keeps working with the
 *  historical keys, so a title, a key or a legacy saved value all resolve to the same key. */
var flatten = (text: string) => text.replace(/[\s_]+/g, "").toLowerCase()
var canon = (value: unknown, keys: string[]): string | undefined => {
    if (value === undefined || value === null) return undefined
    const text = String(value)
    if (keys.includes(text)) return text
    if (keys.includes("custom") && flatten(text).startsWith("custom"))
        return "custom"
    return keys.find((key) => flatten(key) === flatten(text)) ?? text
}
var AMBIENCE_KEYS = [...AMBIENCES, "custom"]
var ambienceTitle = (key: string) =>
    key === "custom" ? "Custom tint" : titleCase(key)
var canonical = <T extends Partial<SceneProps>>(props: T): T => {
    const out: Record<string, unknown> = { ...props }
    const set = (name: string, keys: string[]) => {
        const value = canon(out[name], keys)
        if (value !== undefined) out[name] = value
    }
    set("disposition", DISPOSITION_KEYS)
    set("flow", FLOW_KINDS)
    set("ambience", AMBIENCE_KEYS)
    set("lighting", LIGHTS)
    return out as T
}
var hsla = (color: HSLColor, alpha: number) =>
    `hsla(${color.hue}, ${color.saturation}%, ${color.lightness}%, ${alpha})`
var toOverride = (scene: Partial<SceneProps>): Partial<Scene> => ({
    ...dispositions[scene.disposition as keyof typeof dispositions],
    ...(scene.fineTuning ? scene.terrain : {}),
    flow: scene.flow,
    ambience: scene.live ? "LIVE" : "FIXED",
    endless: scene.endless,
    lighting: scene.lighting,
    rain: scene.rain,
    // a silhouette sent by a cue (Scene Panel, Scene Inspector) wins over the disposition's own one
    ...(scene.shape && scene.shape !== "AUTO" ? { shape: scene.shape } : {}),
})
var toFilter = (scene: Partial<SceneProps>): SceneFilter => {
    if (scene.ambience !== "custom")
        return filters[scene.ambience as keyof typeof filters]
    return {
        hue: `${scene.tintHue}deg`,
        brightness: String(scene.tintBrightness),
        invert: String(scene.tintInvert),
        saturation: String(scene.tintSaturation),
        grayscale: `${scene.tintGrayscale}%`,
        name: "CUSTOM",
    }
}
var numberControl = (
    title: string,
    min: number,
    max: number,
    step: number,
    defaultValue: number,
    unit?: string,
) => ({
    type: ControlType.Number as const,
    title,
    min,
    max,
    step,
    defaultValue,
    ...(unit ? { unit } : {}),
})
var defaults = SCENE_DEFAULTS
var sceneControls: PropertyControls<SceneProps> = {
    disposition: {
        type: ControlType.Enum,
        title: "Disposition",
        description:
            "The shape of the relief: a canyon, open dunes, a swarm of spires\u2026",
        options: DISPOSITION_KEYS.map(titleCase),
        defaultValue: "Canyon",
    },
    flow: {
        type: ControlType.Enum,
        title: "Flow",
        description: "Which way the journey travels.",
        options: FLOW_KINDS.map(titleCase),
        defaultValue: "Straight",
    },
    ambience: {
        type: ControlType.Enum,
        title: "Ambience",
        description: "The colour grade laid over the scene.",
        options: AMBIENCE_KEYS.map(ambienceTitle),
        defaultValue: "Creamy sun",
    },
    tintHue: {
        ...numberControl("Tint hue", -180, 180, 1, 0, "\xB0"),
        hidden: (props) => canon(props.ambience, AMBIENCE_KEYS) !== "custom",
    },
    tintBrightness: {
        ...numberControl("Tint brightness", 0, 1.5, 0.05, 1),
        hidden: (props) => canon(props.ambience, AMBIENCE_KEYS) !== "custom",
    },
    tintInvert: {
        ...numberControl("Tint invert", 0, 1, 0.05, 0),
        hidden: (props) => canon(props.ambience, AMBIENCE_KEYS) !== "custom",
    },
    tintSaturation: {
        ...numberControl("Tint saturation", 0, 2, 0.05, 1),
        hidden: (props) => canon(props.ambience, AMBIENCE_KEYS) !== "custom",
    },
    tintGrayscale: {
        ...numberControl("Tint grayscale", 0, 100, 1, 0, "%"),
        hidden: (props) => canon(props.ambience, AMBIENCE_KEYS) !== "custom",
    },
    live: {
        type: ControlType.Boolean,
        title: "Live",
        description: "Follow the visitor's local hour and weather.",
        defaultValue: true,
    },
    lighting: {
        type: ControlType.Enum,
        title: "Lighting",
        options: LIGHTS.map(titleCase),
        defaultValue: "Flat",
        hidden: (props) => Boolean(props.live),
    },
    rain: numberControl("Rain", 0, 1, 0.05, 0),
    wireframe: {
        type: ControlType.Boolean,
        title: "Wireframe",
        defaultValue: false,
    },
    endless: {
        type: ControlType.Boolean,
        title: "Endless",
        description:
            "Scrolling the page pushes the world further down the corridor.",
        defaultValue: false,
    },
    fineTuning: {
        type: ControlType.Boolean,
        title: "Fine tuning",
        description: "Override the disposition with your own terrain values.",
        defaultValue: false,
    },
    terrain: {
        type: ControlType.Object,
        title: "Terrain",
        hidden: (props) => !props.fineTuning,
        controls: {
            speed: numberControl("Speed", 0.1, 2, 0.05, defaults.speed),
            corridor: numberControl(
                "Corridor",
                0.05,
                3,
                0.05,
                defaults.corridor,
            ),
            relief: numberControl("Relief", 0.2, 4, 0.05, defaults.relief),
            breadth: numberControl("Breadth", 0.15, 3, 0.05, defaults.breadth),
            altitude: numberControl(
                "Altitude",
                -3,
                1.5,
                0.1,
                defaults.altitude,
            ),
            fov: numberControl(
                "Field of view",
                20,
                110,
                1,
                defaults.fov,
                "\xB0",
            ),
            density: numberControl("Density", 0.3, 4, 0.1, defaults.density),
            curvature: numberControl(
                "Curvature",
                0.05,
                2.5,
                0.05,
                defaults.curvature,
            ),
            turbulence: numberControl(
                "Turbulence",
                0,
                1,
                0.05,
                defaults.turbulence,
            ),
        },
    },
}

var MAX_BRIGHTNESS = 1.1
var VEIL = 0.35
var NIGHTFALL = ["DUSK", "NIGHT"]
var WEATHER_FLOOR = 6e5
var WEATHER_EVERY = 9e5
var INTRO_RELIEF = 0.28
var INTRO_FOV = 0.68
var INTRO_SPEED = 2.2
var INTRO_ALTITUDE = 0.45
var ARRIVAL_DURATION = 5e3
var ARRIVAL_STEP = 100
var MOBILE_BELOW = 1280
var SLOW = "3200ms cubic-bezier(.86, .12, .12, .86)"
var GRADIENTS = {
    "var(--gradient-biscarosse-sunset)":
        "linear-gradient(180deg, hsl(209 96% 89%) 0%, hsl(266 60% 89%) 75%, hsl(49 90% 62%) 100%)",
    "var(--gradient-soft-steel)":
        "linear-gradient(180deg, hsl(3 4% 78%) 0%, hsl(3 14% 96%) 40%, hsl(209 96% 89%) 100%)",
    "var(--gradient-chill-night)":
        "linear-gradient(180deg, hsl(340 2% 30%) 0%, hsl(345 2% 61%) 50%, hsl(340 2% 30%) 100%)",
}
/** Where an unmounted background leaves its running scene, and for how long (ms). */
const PARKED = "__glitchscapeParked" as const
const PARK_FOR = 4000
/**
 * Glitchscape Background — a generative, endlessly travelling 3D landscape.
 *
 * Single-file build: engine, scene controls and component together (no other code files needed).
 *
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight any-prefer-fixed
 */
export default function GlitchscapeBackground(raw: DreamlikeLandscapeProps) {
    const props = canonical(raw)
    const { arrival: hasArrival, followCues, previewInEditor, style } = props
    const isStatic = useIsStaticRenderer() && !previewInEditor
    const host = useRef<HTMLDivElement>(null)
    const sketch = useRef<HTMLDivElement>(null)
    const controller = useRef<GlitchscapeController | null>(null)
    const reclaimed = useRef(false)
    const [cue, setCue] = useState<Partial<SceneProps> | null>(null)
    const [weather, setWeather] = useState<Weather | null>(null)
    const [clock, setClock] = useState(() => Date.now())
    const [arrival, setArrival] = useState(hasArrival ? 0 : 1)
    const [scroll, setScroll] = useState({ progress: 0, limit: 1 })
    const scene: DreamlikeLandscapeProps =
        followCues && cue ? canonical({ ...props, ...cue }) : props
    const glitched = scene.glitched ?? props.glitched
    const resolvedScene = useMemo(
        () =>
            resolveScene(scene.universe || DEFAULT_UNIVERSE, toOverride(scene)),
        [JSON.stringify(scene)],
    )
    const resolvedFilter = useMemo((): SceneFilter => {
        const custom = toFilter(scene),
            resolved =
                (custom && custom.hue !== void 0
                    ? custom
                    : resolvedScene.filter) ?? filters.creamySun
        return Number(resolved.brightness) > MAX_BRIGHTNESS
            ? { ...resolved, brightness: String(MAX_BRIGHTNESS) }
            : resolved
    }, [
        resolvedScene,
        scene.ambience,
        scene.tintHue,
        scene.tintBrightness,
        scene.tintInvert,
        scene.tintSaturation,
        scene.tintGrayscale,
    ])
    const isLive = resolvedScene.ambience === "LIVE"
    const reading = isLive ? weather : null
    const index = reading === null ? null : luminosityIndex(reading.luminosity)
    const hour = useMemo(() => {
        const now = new Date(clock),
            kind = resolveLighting(
                resolvedScene.ambience,
                resolvedScene.lighting,
                now,
            ),
            leaning =
                reading !== null && !reading.isDay ? nightward(kind) : kind
        return temper(leaning, index, now.getHours())
    }, [clock, resolvedScene, reading, index])
    const lighting = reading !== null && reading.isStorm ? "STORM" : hour
    const liveScene = useMemo(
        () => ({
            ...resolvedScene,
            lighting,
            palette: overcast(
                tintPalette(resolvedScene.palette, hour, index),
                reading !== null ? reading.cloud : 0,
            ),
            rain: reading !== null ? reading.rain : resolvedScene.rain,
            mist:
                reading !== null && reading.isFoggy
                    ? Math.max(resolvedScene.mist, 0.85)
                    : resolvedScene.mist,
        }),
        [resolvedScene, lighting, hour, index, reading],
    )
    const stagedScene = useMemo(() => {
        if (arrival >= 1) return liveScene
        const eased = arrival * arrival * (3 - 2 * arrival),
            blend = (from: number, to: number) => lerp(from, to, eased)
        return {
            ...liveScene,
            relief: blend(liveScene.relief * INTRO_RELIEF, liveScene.relief),
            fov: blend(liveScene.fov * INTRO_FOV, liveScene.fov),
            speed: blend(liveScene.speed * INTRO_SPEED, liveScene.speed),
            altitude: blend(
                liveScene.altitude + INTRO_ALTITUDE,
                liveScene.altitude,
            ),
        }
    }, [liveScene, arrival])
    const quality: Quality = scene.wireframe ? "LOW" : "HIGH"
    useEffect(() => {
        if (typeof window === "undefined" || !followCues) return
        const onCue = (event: Event) =>
            setCue((event as CustomEvent<Partial<SceneProps>>).detail)
        window.addEventListener(CUE_EVENT, onCue)
        const last = window.__glitchscapeCue
        if (last) setCue(last)
        window.dispatchEvent(new CustomEvent(CUE_REQUEST))
        return () => window.removeEventListener(CUE_EVENT, onCue)
    }, [followCues])
    useEffect(() => {
        if (isStatic || typeof window === "undefined") return
        let cancelled = false
        // A background that was just unmounted (page on another layout template) left its scene
        // parked: take it over instead of starting a new one
        const reclaim = () => {
            const parked = window[PARKED]
            if (
                !parked ||
                typeof parked.controller.adopt !== "function" ||
                !sketch.current ||
                !host.current
            )
                return false
            window.clearTimeout(parked.timer)
            window[PARKED] = null
            parked.lot.remove()
            controller.current = parked.controller
            controller.current.adopt(sketch.current, host.current)
            controller.current.setScene(stagedScene)
            controller.current.setGlitched(glitched)
            reclaimed.current = true
            setArrival(1)
            return true
        }
        // (checked again a moment later: the previous page may unmount after this one mounts)
        let starting = 0
        if (!reclaim())
            starting = window.setTimeout(() => {
                if (cancelled || !sketch.current || !host.current || reclaim())
                    return
                controller.current = createGlitchscape({
                    parent: sketch.current,
                    container: host.current,
                    scene: stagedScene,
                    quality,
                    device:
                        window.innerWidth < MOBILE_BELOW ? "MOBILE" : "DESKTOP",
                })
                controller.current.setGlitched(glitched)
            }, 60)
        return () => {
            cancelled = true
            window.clearTimeout(starting)
            const current = controller.current
            controller.current = null
            if (!current) return
            if (typeof current.park !== "function" || !document.body)
                return current.destroy()
            // Park the scene for a moment: the next page may mount a background of its own (another
            // layout template) that takes it over; otherwise it is destroyed
            const previous = window[PARKED]
            if (previous) {
                window.clearTimeout(previous.timer)
                previous.controller.destroy()
                previous.lot.remove()
            }
            const lot = document.createElement("div")
            lot.setAttribute("aria-hidden", "true")
            Object.assign(lot.style, {
                position: "fixed",
                inset: "0",
                visibility: "hidden",
                pointerEvents: "none",
                zIndex: "-1",
            })
            document.body.appendChild(lot)
            current.park(lot)
            const timer = window.setTimeout(() => {
                if (window[PARKED]?.controller !== current) return
                window[PARKED] = null
                current.destroy()
                lot.remove()
            }, PARK_FOR)
            window[PARKED] = { controller: current, lot, timer }
        }
    }, [isStatic])
    // Stop drawing while the background is out of the viewport (or the tab is hidden)
    useEffect(() => {
        if (
            isStatic ||
            !host.current ||
            typeof IntersectionObserver === "undefined"
        )
            return
        let isVisible = true
        const apply = () => {
            const current = controller.current
            if (!current) return
            if (isVisible && !document.hidden) current.resume()
            else current.pause()
        }
        const observer = new IntersectionObserver((entries) => {
            isVisible = entries.some((entry) => entry.isIntersecting)
            apply()
        })
        observer.observe(host.current)
        document.addEventListener("visibilitychange", apply)
        // the controller is created asynchronously (p5 loads first): catch up once it exists
        const ready = window.setInterval(() => {
            if (!controller.current) return
            window.clearInterval(ready)
            apply()
        }, 250)
        return () => {
            observer.disconnect()
            document.removeEventListener("visibilitychange", apply)
            window.clearInterval(ready)
            controller.current?.resume()
        }
    }, [isStatic])
    useEffect(() => controller.current?.setScene(stagedScene), [stagedScene])
    useEffect(() => controller.current?.setQuality(quality), [quality])
    useEffect(() => controller.current?.setGlitched(glitched), [glitched])
    useEffect(
        () => controller.current?.setScroll(scroll.progress, scroll.limit),
        [scroll],
    )
    useEffect(() => {
        if (isStatic || !hasArrival || reclaimed.current) return setArrival(1)
        let timer = 0
        const begin = () => {
            const started = Date.now()
            timer = window.setInterval(() => {
                const progress = reclaimed.current
                    ? 1
                    : Math.min((Date.now() - started) / ARRIVAL_DURATION, 1)
                setArrival(progress)
                if (progress >= 1) window.clearInterval(timer)
            }, ARRIVAL_STEP)
        }
        const check = window.setTimeout(() => {
            if (window.__loaderActive)
                window.addEventListener("glitchscape:reveal", begin, {
                    once: true,
                })
            else begin()
        }, 60)
        return () => {
            window.clearTimeout(check)
            window.clearInterval(timer)
            window.removeEventListener("glitchscape:reveal", begin)
        }
    }, [isStatic, hasArrival])
    useEffect(() => {
        if (isStatic || !isLive) return
        let asked = 0,
            asking = false
        const controller = new AbortController()
        const ask2 = async () => {
            const now = Date.now()
            if (asking || now - asked < WEATHER_FLOOR) return
            asking = true
            asked = now
            const next = await fetchLocalWeather(controller.signal)
            asking = false
            if (controller.signal.aborted) return
            reportWeather(next)
            if (next.status === "ok") setWeather(next.weather)
        }
        ask2()
        const watch = window.setInterval(ask2, WEATHER_EVERY)
        const tick = window.setInterval(() => setClock(Date.now()), 6e4)
        return () => {
            controller.abort()
            window.clearInterval(watch)
            window.clearInterval(tick)
        }
    }, [isStatic, isLive])
    useEffect(() => {
        if (isStatic || typeof window === "undefined") return
        let frame = 0
        const onScroll = () => {
            window.cancelAnimationFrame(frame)
            frame = window.requestAnimationFrame(() =>
                setScroll({
                    progress: window.scrollY,
                    limit: Math.max(
                        document.documentElement.scrollHeight -
                            window.innerHeight,
                        1,
                    ),
                }),
            )
        }
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            window.cancelAnimationFrame(frame)
            window.removeEventListener("scroll", onScroll)
        }
    }, [isStatic])
    const roll = useMemo(() => {
        const bearing = resolveFlow(
            resolvedScene.flow,
            resolvedScene.curvature,
        ).bearing
        return (bearing.roll * 180) / Math.PI
    }, [resolvedScene.flow, resolvedScene.curvature])
    const transform = useMemo(() => {
        if (roll === 0) return "none"
        const radians = Math.abs((roll * Math.PI) / 180),
            cover = Math.cos(radians) + 2 * Math.sin(radians)
        return `rotate(${roll.toFixed(2)}deg) scale(${cover.toFixed(3)})`
    }, [roll])
    const palette = liveScene.palette
    const sky = palette.sky
    const ground = palette.ground
    const halo = HALO_INTENSITY[lighting as keyof typeof HALO_INTENSITY] || 0
    const gradient = resolvedFilter.gradient
        ? GRADIENTS[resolvedFilter.gradient as keyof typeof GRADIENTS] ||
          resolvedFilter.gradient
        : null
    const invert = Number(resolvedFilter.invert) || 0
    const mistHeight = Math.round(liveScene.mist * 100)
    const isNight = NIGHTFALL.includes(hour)
    const [invertPage, setInvertPage] = useState(false)
    useEffect(() => {
        if (typeof window === "undefined") return
        setInvertPage(Boolean(window.__glitchscapeInvert))
        const onTheme = (event: Event) =>
            setInvertPage(
                Boolean(
                    (event as CustomEvent<{ invert?: boolean }>).detail?.invert,
                ),
            )
        window.addEventListener("glitchscape:theme", onTheme)
        return () => window.removeEventListener("glitchscape:theme", onTheme)
    }, [])
    const isDark = isNight !== invertPage
    useEffect(() => {
        if (typeof window === "undefined") return
        const detail: Ambience | null =
            reading === null
                ? null
                : { weather: reading, lighting: hour, clock }
        window.__glitchscapeAmbience = detail
        window.dispatchEvent(
            new CustomEvent("glitchscape:ambience", { detail }),
        )
    }, [reading, hour, clock])
    const layer: CSSProperties = {
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
    }
    return (
        <div
            ref={host}
            data-dark={isDark}
            style={{
                ...style,
                position: "relative",
                width: "100%",
                height: "100%",
                overflow: "hidden",
                backgroundColor: hsla(sky, 1),
            }}
        >
            <div
                style={{
                    ...layer,
                    filter: `saturate(${resolvedFilter.saturation}) grayscale(${resolvedFilter.grayscale})`,
                    transition: `filter ${SLOW}`,
                }}
            >
                <div
                    style={{
                        ...layer,
                        filter: invert > 0 ? `invert(${invert})` : "none",
                        transition: `filter ${SLOW}`,
                    }}
                >
                    <div
                        style={{
                            ...layer,
                            filter: `hue-rotate(${resolvedFilter.hue}) brightness(${resolvedFilter.brightness})`,
                            transform,
                            transformOrigin: "50% 50%",
                            transition: `filter ${SLOW}, transform ${SLOW}`,
                        }}
                    >
                        <div ref={sketch} style={{ ...layer }} />
                        {isStatic && (
                            <div
                                style={{
                                    ...layer,
                                    background: `linear-gradient(to bottom, ${hsla(sky, 1)} 0%, ${hsla(palette.mountains.far, 1)} 55%, ${hsla(palette.mountains.near, 1)} 100%)`,
                                }}
                            />
                        )}
                        <div
                            style={{
                                ...layer,
                                pointerEvents: "none",
                                backgroundColor: hsla(sky, VEIL),
                                transition: `background-color ${SLOW}`,
                            }}
                        />
                        {liveScene.mist > 0 && (
                            <div
                                style={{
                                    position: "absolute",
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    height: `${mistHeight}%`,
                                    pointerEvents: "none",
                                    backgroundImage: `linear-gradient(to top, ${hsla(ground, 1)} 0%, ${hsla(ground, 1)} 38%, ${hsla(ground, 0.92)} 56%, ${hsla(ground, 0.62)} 72%, ${hsla(ground, 0.24)} 88%, ${hsla(ground, 0)} 100%)`,
                                    transition: `height ${SLOW}`,
                                }}
                            />
                        )}
                    </div>
                </div>
            </div>
            {gradient !== null && (
                <div
                    style={{
                        ...layer,
                        pointerEvents: "none",
                        backgroundImage: gradient,
                        mixBlendMode: "color",
                        opacity: 0.75,
                    }}
                />
            )}
            {halo > 0 && (
                <div
                    style={{
                        ...layer,
                        pointerEvents: "none",
                        mixBlendMode: "soft-light",
                        opacity: halo,
                        backgroundImage: `radial-gradient(circle at 50% 30%, ${hsla(palette.glow, 1)} 0%, ${hsla(palette.glow, 0.35)} 35%, ${hsla(palette.glow, 0)} 70%)`,
                        transition: "opacity 1.2s ease",
                    }}
                />
            )}
        </div>
    )
}
GlitchscapeBackground.displayName = "Dreamlike Landscape Engine"
addPropertyControls(GlitchscapeBackground, {
    ...sceneControls,
    glitched: {
        type: ControlType2.Boolean,
        title: "Glitched",
        defaultValue: false,
    },
    arrival: {
        type: ControlType2.Boolean,
        title: "Arrival",
        description:
            "Rise the relief and settle the camera when the page first loads.",
        defaultValue: true,
    },
    followCues: {
        type: ControlType2.Boolean,
        title: "Follow cues",
        description:
            "Let a Scene Cue placed on the current page change the scene.",
        defaultValue: false,
    },
    previewInEditor: {
        type: ControlType2.Boolean,
        title: "Preview in editor",
        description:
            "Run the live scene on the Framer canvas, so it shows up as soon as you drop it in. Turn off for a light still preview on heavy pages.",
        defaultValue: true,
    },
})
