<script lang="ts">
  import { defineComponent } from 'vue'
  import type { PropType } from 'vue'
  import { store } from '@/utilities/store'
  import type { HuBrInSaGr } from '@/utilities/types'
  import type {
    GlitchscapeController,
    LightKind,
    QualityKind,
    SceneConfig,
    SceneOverride,
  } from '@/glitchscape/types'
  import { createGlitchscape } from '@/glitchscape/sketch'
  import { DEFAULT_UNIVERSE, resolveScene } from '@/glitchscape/universes'
  import { HALO_INTENSITY } from '@/glitchscape/lighting'
  import {
    nightward,
    overcast,
    resolveLighting,
    temper,
    tintPalette,
  } from '@/glitchscape/ambience'
  import { resolveFlow } from '@/glitchscape/flow'
  import { lerp } from '@/utilities/operations'
  import { filters } from '@/utilities/colors'
  import type { LocalWeather } from '@/utilities/weather'
  import {
    fetchLocalWeather,
    luminosityIndex,
    recallWeather,
  } from '@/utilities/weather'

  const MAX_BRIGHTNESS = 1.1

  const VEIL = 0.35

  const NIGHTFALL: Array<LightKind> = ['DUSK', 'NIGHT']

  const WEATHER_FLOOR = 600000

  const WEATHER_EVERY = 900000

  const INTRO_RELIEF = 0.28

  const INTRO_FOV = 0.68

  const INTRO_SPEED = 2.2

  const INTRO_ALTITUDE = 0.45

  const ARRIVAL_DURATION = 5000

  const ARRIVAL_STEP = 100

  export default defineComponent({
    name: 'Glitchscape',
    emits: ['dark'],
    props: {
      universe: {
        type: String,
        default: DEFAULT_UNIVERSE,
      },
      scene: {
        type: Object as PropType<SceneOverride | null>,
        default: null,
      },
      filter: {
        type: Object as PropType<Partial<HuBrInSaGr>>,
        default: () => filters.grayscale,
      },
      quality: {
        type: String,
        default: 'HIGH',
      },
      isGlitched: Boolean,
      scrollProgress: {
        type: Number,
        default: 0,
      },
      scrollLimit: {
        type: Number,
        required: true,
      },
    },
    data: function () {
      const recalled = recallWeather(),
        reading = recalled !== null ? recalled.reading : null

      return {
        store,
        controller: null as GlitchscapeController | null,
        weather: reading as LocalWeather | null,
        isAsking: false as boolean,
        asked: (recalled !== null ? recalled.at : 0) as number,
        watch: 0 as number,
        tick: 0 as number,
        clock: Date.now() as number,
        arrival: (store.isSceneRevealed ? 1 : 0) as number,
        arriving: 0 as number,
      }
    },
    computed: {
      resolvedScene(): SceneConfig {
        return resolveScene(this.universe, this.scene || undefined)
      },
      resolvedFilter(): HuBrInSaGr {
        const custom = this.filter,
          resolved =
            custom !== null && custom !== undefined && custom.hue !== undefined
              ? (custom as HuBrInSaGr)
              : this.resolvedScene.filter

        return Number(resolved.brightness) > MAX_BRIGHTNESS
          ? { ...resolved, brightness: String(MAX_BRIGHTNESS) }
          : resolved
      },
      ambientGradient(): string | null {
        return this.resolvedFilter.gradient || null
      },
      lightStyle(): string {
        const filter = this.resolvedFilter

        return `hue-rotate(${filter.hue}) brightness(${filter.brightness})`
      },
      polarityStyle(): string {
        const invert = Number(this.resolvedFilter.invert) || 0

        return `filter: ${invert > 0 ? `invert(${invert})` : 'none'}`
      },
      toneStyle(): string {
        const filter = this.resolvedFilter

        return `filter: saturate(${filter.saturation}) grayscale(${filter.grayscale})`
      },
      roll(): number {
        const bearing = resolveFlow(
          this.resolvedScene.flow,
          this.resolvedScene.curvature
        ).bearing

        return (bearing.roll * 180) / Math.PI
      },
      transformStyle(): string {
        if (this.roll === 0) return 'none'

        const radians = Math.abs((this.roll * Math.PI) / 180),
          cover = Math.cos(radians) + 2 * Math.sin(radians)

        return `rotate(${this.roll.toFixed(2)}deg) scale(${cover.toFixed(3)})`
      },
      isLive(): boolean {
        return this.resolvedScene.ambience === 'LIVE'
      },
      reading(): LocalWeather | null {
        return this.isLive ? this.weather : null
      },
      index(): number | null {
        const reading = this.reading

        return reading === null ? null : luminosityIndex(reading.luminosity)
      },
      hour(): LightKind {
        const now = new Date(this.clock),
          kind = resolveLighting(
            this.resolvedScene.ambience,
            this.resolvedScene.lighting,
            now
          ),
          reading = this.reading,
          leaning = reading !== null && !reading.isDay ? nightward(kind) : kind

        return temper(leaning, this.index, now.getHours())
      },
      lighting(): LightKind {
        return this.reading !== null && this.reading.isStorm
          ? 'STORM'
          : this.hour
      },
      liveScene(): SceneConfig {
        const scene = this.resolvedScene,
          reading = this.reading

        return {
          ...scene,
          lighting: this.lighting,
          palette: overcast(
            tintPalette(scene.palette, this.hour, this.index),
            reading !== null ? reading.cloud : 0
          ),
          rain: reading !== null ? reading.rain : scene.rain,
          mist:
            reading !== null && reading.isFoggy
              ? Math.max(scene.mist, 0.85)
              : scene.mist,
        }
      },
      stagedScene(): SceneConfig {
        const scene = this.liveScene,
          progress = this.arrival

        if (progress >= 1) return scene

        const eased = progress * progress * (3 - 2 * progress),
          blend = (from: number, to: number) => lerp(from, to, eased)

        return {
          ...scene,
          relief: blend(scene.relief * INTRO_RELIEF, scene.relief),
          fov: blend(scene.fov * INTRO_FOV, scene.fov),
          speed: blend(scene.speed * INTRO_SPEED, scene.speed),
          altitude: blend(scene.altitude + INTRO_ALTITUDE, scene.altitude),
        }
      },
      mistStyle(): string {
        const ground = this.liveScene.palette.ground,
          tone = (alpha: number) =>
            `hsla(${ground.hue}, ${ground.saturation}%, ${ground.lightness}%, ${alpha})`

        return [
          `height: ${Math.round(this.liveScene.mist * 100)}%`,
          `background-image: linear-gradient(to top, ${tone(1)} 0%, ${tone(
            1
          )} 38%, ${tone(0.92)} 56%, ${tone(0.62)} 72%, ${tone(
            0.24
          )} 88%, ${tone(0)} 100%)`,
        ].join('; ')
      },
      veilStyle(): string {
        const sky = this.liveScene.palette.sky

        return `background-color: hsla(${sky.hue}, ${sky.saturation}%, ${sky.lightness}%, ${VEIL})`
      },
      isDark(): boolean {
        return NIGHTFALL.includes(this.hour)
      },
      halo(): number {
        return HALO_INTENSITY[this.lighting] || 0
      },
      haloStyle(): string {
        const glow = this.liveScene.palette.glow,
          color = (alpha: number) =>
            `hsla(${glow.hue}, ${glow.saturation}%, ${glow.lightness}%, ${alpha})`

        return `radial-gradient(circle at 50% 30%, ${color(1)} 0%, ${color(
          0.35
        )} 35%, ${color(0)} 70%)`
      },
    },
    watch: {
      quality(to: string) {
        this.controller?.setQuality(to)
      },
      isGlitched(to: boolean) {
        this.controller?.setGlitched(to)
      },
      scrollProgress(to: number) {
        this.controller?.setScroll(to, this.scrollLimit)
      },
      stagedScene: {
        handler(to: SceneConfig) {
          this.controller?.setScene(to)
        },
        deep: true,
      },
      'store.isSceneRevealed'(to: boolean) {
        if (to && this.arrival < 1) this.beginArrival()
      },
      isLive: {
        handler(to: boolean) {
          this.store.isLiveAmbience = to
          if (to) this.askWeather()
        },
        immediate: true,
      },
      reading: {
        handler(to: LocalWeather | null) {
          this.store.weather = to
        },
        immediate: true,
      },
      hour: {
        handler(to: LightKind) {
          this.store.hour = to
        },
        immediate: true,
      },
      clock: {
        handler(to: number) {
          this.store.clock = to
        },
        immediate: true,
      },
      isDark: {
        handler(to: boolean) {
          this.$emit('dark', to)
        },
        immediate: true,
      },
    },
    methods: {
      beginArrival() {
        window.clearInterval(this.arriving)

        const started = Date.now()

        this.arriving = window.setInterval(() => {
          const progress = Math.min(
            (Date.now() - started) / ARRIVAL_DURATION,
            1
          )

          this.arrival = progress

          if (progress >= 1) window.clearInterval(this.arriving)
        }, ARRIVAL_STEP)
      },
      async askWeather() {
        const now = Date.now()

        if (!this.isLive || this.isAsking || now - this.asked < WEATHER_FLOOR)
          return

        this.isAsking = true
        this.asked = now

        const reading = await fetchLocalWeather()
        if (reading !== null) this.weather = reading

        this.isAsking = false
      },
    },
    mounted: function () {
      this.controller = createGlitchscape({
        parent: 'sketch',
        scene: this.stagedScene,
        quality: (this.quality === 'LOW' ? 'LOW' : 'HIGH') as QualityKind,
        device: this.store.device,
        onReady: () => (this.store.isSceneReady = true),
      })

      this.askWeather()
      this.watch = window.setInterval(this.askWeather, WEATHER_EVERY)
      this.tick = window.setInterval(() => (this.clock = Date.now()), 60000)
    },
    unmounted: function () {
      window.clearInterval(this.watch)
      window.clearInterval(this.tick)
      window.clearInterval(this.arriving)
      this.controller?.destroy()
      this.controller = null
    },
  })
</script>

<template>
  <Transition name="fade" appear>
    <div
      v-if="ambientGradient !== null"
      class="gradient"
      :style="`background-image: ${ambientGradient}`"
    ></div>
  </Transition>
  <div class="tone" :style="toneStyle">
    <div class="polarity" :style="polarityStyle">
      <div
        class="background"
        id="sketch"
        :style="`filter: ${lightStyle}; transform: ${transformStyle}`"
      >
        <div class="veil" :style="veilStyle"></div>
        <div v-if="liveScene.mist > 0" class="mist" :style="mistStyle"></div>
      </div>
    </div>
  </div>
  <div
    v-if="halo > 0"
    class="atmosphere"
    :style="`background-image: ${haloStyle}; opacity: ${halo}`"
  ></div>
</template>

<style lang="sass">
  .gradient
    width: 100%
    height: 100%
    position: fixed
    z-index: 1
    top: 0
    mix-blend-mode: color
    opacity: .75

  .atmosphere
    width: 100%
    height: 100%
    position: fixed
    z-index: 1
    top: 0
    left: 0
    pointer-events: none
    mix-blend-mode: soft-light
    transition: opacity 1.2s ease, background-image 1.2s ease

  .tone
    width: 100%
    height: 100%
    position: fixed
    top: 0
    left: 0
    z-index: 0
    transition: var(--grandma-transition)

  .polarity
    width: 100%
    height: 100%
    position: fixed
    top: 0
    left: 0

  .background
    width: 100%
    height: 100%
    position: fixed
    top: 0
    transition: var(--grandma-transition)
    transform-origin: 50% 50%
    z-index: 0

    canvas
      display: block
      width: 100% !important
      height: 100% !important

    .veil
      position: absolute
      inset: 0
      z-index: 1
      pointer-events: none
      transition: var(--grandma-transition)

    .mist
      position: absolute
      left: 0
      right: 0
      bottom: 0
      z-index: 2
      pointer-events: none
      transition: var(--grandma-transition)
</style>
