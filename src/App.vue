<script lang="ts">
  import { defineComponent } from 'vue'
  import type { RouteLocationNormalized } from 'vue-router'
  import { store } from '@/utilities/store'
  import type { Route } from '@/router/scenery'
  import type { SceneOverride } from '@/glitchscape/types'
  import type { ThemeKind } from '@/router/scenery'
import { invertTheme } from '@/router/scenery'
  import { provideTheme } from '@/composables/theme'
  import Logotype from '@/components/graphics/Logotype.vue'
  import MainMenu from '@/contexts/MainMenu.vue'
  import Glitchscape from '@/components/graphics/Glitchscape.vue'
  import Particles from '@/components/graphics/Particles.vue'
  import Awards from '@/components/patterns/Awards.vue'
  import Audio from '@/components/ui/Audio.vue'

  let timeout: number

  export default defineComponent({
    name: 'App',
    components: {
      Logotype,
      MainMenu,
      Glitchscape,
      Particles,
      Awards,
      Audio,
    },
    data: function () {
      return {
        store,
        filter: {},
        quality: '' as string,
        sceneOverride: null as SceneOverride | null,
        view: '' as string,
        transition: 'scale-down' as string,
        scrollProgress: 0 as number,
        pageHeight: 0 as number,
        viewHeight: 0 as number,
        isGlitched: false as boolean,
        isExpanded: false as boolean,
        isHardTransited: false as boolean,
        projects: this.getProjects(this.$router.options.routes) as Array<Route>,
        activeProjectPosition: 0 as number,
        numberOfProjects: this.getProjects(this.$router.options.routes)
          .length as number,
        isQuickMenu: false as boolean,
        previousPath: '' as string,
        isUIHere: true as boolean,
        pageTheme: 'DEFAULT' as ThemeKind,
        isBackgroundDark: false as boolean,
      }
    },
    provide() {
      return provideTheme(() => this.theme as ThemeKind)
    },
    computed: {
      theme(): ThemeKind {
        return this.isBackgroundDark
          ? invertTheme(this.pageTheme)
          : this.pageTheme
      },
      isMuted(): boolean {
        return !this.store.isSoundOn
      },
    },
    watch: {
      theme: {
        handler(to: string) {
          document.documentElement.setAttribute('data-theme', to)
        },
        immediate: true,
      },
      $route(to, from) {
        this.syncRoute(to)

        const AB: { [key: string]: () => void } = {
          'HOME > CORE': () => {
            this.transition = 'go-left'
            this.isHardTransited = false
          },
          'CORE > HOME': () => {
            this.transition = 'go-right'
            this.isHardTransited = false
          },
          'HOME > LAB': () => {
            this.transition = 'go-right'
            this.isHardTransited = false
          },
          'LAB > HOME': () => {
            this.transition = 'go-left'
            this.isHardTransited = false
          },
          'HOME > WORK': () => {
            this.transition = 'go-down'
            this.isHardTransited = false
          },
          'WORK > HOME': () => {
            this.transition = 'go-up'
            this.isHardTransited = false
          },
          'WORK > PROJECT': () => {
            this.transition = 'go-down'
            this.isHardTransited = false
          },
          'PROJECT > WORK': () => {
            this.transition = 'go-up'
            this.isHardTransited = false
          },
          'PROJECT > PROJECT': () => {
            let diff = from.meta.position - to.meta.position
            diff == this.numberOfProjects - 1 ? (diff = -1) : diff
            diff == -this.numberOfProjects + 1 ? (diff = 1) : diff
            return diff < 0
              ? (this.transition = 'push-right')
              : (this.transition = 'push-left')
          },
          'PROJECT > HOME': () => {
            this.transition = 'go-up'
            this.isHardTransited = false
          },
          'HOME > SHORT': () => {
            this.transition = 'go-right'
            this.isHardTransited = false
          },
          'SHORT > HOME': () => {
            this.transition = 'go-left'
            this.isHardTransited = false
          },
          'HOME > CONTACT': () => {
            this.transition = 'go-left'
            this.isHardTransited = false
          },
          'CONTACT > HOME': () => {
            this.transition = 'go-right'
            this.isHardTransited = false
          },
        }

        const A: { [key: string]: () => void } = {
          UNIVERSE: () => {
            this.transition = 'go-down'
            this.isHardTransited = false
          },
          ATTRIBUTION: () => {
            this.transition = 'go-up'
            this.isHardTransited = false
          },
          UNKNOWN: () => {
            this.transition = 'go-up'
            this.isHardTransited = false
          },
        }

        const B: { [key: string]: () => void } = {
          UNIVERSE: () => {
            this.transition = 'go-up'
            this.isQuickMenu = true
            this.isHardTransited = false
            this.previousPath = from.path
          },
          ATTRIBUTION: () => {
            this.transition = 'go-down'
            this.isHardTransited = false
          },
          UNKNOWN: () => {
            this.transition = 'go-down'
            this.isHardTransited = false
          },
        }

        A[from.meta.view]?.()

        if (from.name != undefined) B[to.meta.view]?.()

        AB[`${from.meta.view} > ${to.meta.view}`]?.()
      },
    },
    methods: {
      syncRoute(to: RouteLocationNormalized) {
        this.view = to.meta.view
        document.title = to.meta.title
        this.filter = to.meta.filter
        this.quality = to.meta.quality
        this.sceneOverride = to.meta.scene || null
        this.scrollProgress = 0
        this.activeProjectPosition =
          to.meta.view === 'WORK'
            ? this.activeProjectPosition
            : to.meta.view === 'PROJECT'
            ? to.meta.position ?? 0
            : 0

        this.pageTheme =
          this.view === 'PROJECT'
            ? 'DEFAULT'
            : this.view === 'WORK'
            ? this.projects[this.activeProjectPosition].meta.theme || 'DEFAULT'
            : to.meta.theme || 'DEFAULT'
      },
      getScrollParams(e: Event) {
        if (timeout) window.cancelAnimationFrame(timeout)

        timeout = window.requestAnimationFrame(() => {
          this.pageHeight = (e.target as HTMLElement).scrollHeight
          this.scrollProgress = (e.target as HTMLElement).scrollTop
          this.viewHeight = document.body.clientHeight
        })
      },
      resetDelay(e: Element) {
        (e as HTMLElement).style.transitionDelay = '0'
      },
      expandParticles() {
        this.isExpanded = true
      },
      collapseParticles() {
        this.isExpanded = false
      },
      getProjects(src: Array<Route>) {
        return src
          .filter(
            (project: Route) =>
              project.meta.view === 'PROJECT' &&
              (project.meta.position ?? -1) >= 0
          )
          .sort(
            (a: Route, b: Route) =>
              (a.meta.position ?? 0) - (b.meta.position ?? 0)
          )
      },
      getScreenContext() {
        window.innerWidth < 1280
          ? (this.store.device = 'MOBILE')
          : (this.store.device = 'DESKTOP')
      },
      isSameContext(to: string) {
        if (this.previousPath === to) return false
        else return true
      },
    },
    created: function () {
      // The router is ready before the app mounts: the background starts on
      // the scenery of the landing page instead of morphing into it.
      this.syncRoute(this.$route)
      window.addEventListener('resize', this.getScreenContext)
      this.getScreenContext()
      this.store.isSoundOn = this.store.device !== 'MOBILE'
    },
  })
</script>

<template>
  <!--Awards-->
  <Transition name="pull-left" style="--delay: var(--duration-turtoise)" appear>
    <Awards
      v-if="store.isSceneRevealed && store.device === 'DESKTOP'"
      :ui="isUIHere"
    />
  </Transition>

  <!--Transition-->
  <Particles
    v-if="store.isPageCurtainOn"
    :weight="176"
    :isExpanded="isExpanded"
    :movement="transition"
  />

  <!--Menu-->
  <Transition
    name="pull-down"
    style="--delay: var(--duration-turtoise)"
    @after-leave="resetDelay"
    appear
  >
    <MainMenu
      v-if="store.isSceneRevealed"
      :scrollProgress="scrollProgress"
      :view="view"
      :projects="projects"
      :activeProjectPosition="activeProjectPosition"
      :goback="isQuickMenu"
      :previousPath="previousPath"
      :ui="isUIHere"
      :theme="theme"
    />
  </Transition>

  <!--View-->
  <RouterView
    v-if="store.isSceneRevealed"
    @scroll.passive="getScrollParams"
    v-slot="{ Component, route }"
  >
    <Transition
      :name="transition"
      :mode="isHardTransited ? 'out-in' : 'default'"
      @leave="expandParticles"
      @enter="collapseParticles"
      @after-enter="isHardTransited = false"
    >
      <Component
        :is="Component"
        :key="route.path"
        :view="view"
        :projects="projects"
        :project="route.meta"
        :activeProjectPosition="activeProjectPosition"
        :scrollProgress="scrollProgress"
        :scrollLimit="pageHeight - viewHeight"
        :filter="filter"
        :ui="isUIHere"
        :theme="theme"
        @activeProjectPosition="activeProjectPosition = $event"
        @activeProjectBackground="filter = $event"
        @quality="quality = $event"
        @scene="sceneOverride = $event"
        @glitch="isGlitched = $event"
        @filter="filter = $event"
        @isUIHere="isUIHere = $event"
        @theme="pageTheme = $event"
      />
    </Transition>
  </RouterView>

  <!--Background-->
  <Glitchscape
    @dark="isBackgroundDark = $event"
    :scene="sceneOverride"
    :filter="filter"
    :quality="quality"
    :isGlitched="isGlitched"
    :scrollProgress="view != 'PROJECT' ? scrollProgress : 0"
    :scrollLimit="pageHeight - viewHeight"
  />

  <!--Audio-->
  <Audio
    src="/sounds/ambient.mp3"
    autoplay
    loop
    :muted="isMuted"
    :volume="0.15"
  />
  <Audio
    v-if="store.isSceneRevealed"
    src="/sounds/entrance.mp3"
    autoplay
    :muted="isMuted"
    :volume="0.2"
  />
  <Audio
    src="/sounds/transition-in.mp3"
    :muted="isMuted"
    :play="isExpanded"
    :volume="0.4"
  />
  <Audio
    src="/sounds/transition-out.mp3"
    :muted="isMuted"
    :play="!isExpanded"
    :volume="0.4"
  />
  <Audio
    src="/sounds/interaction-over.mp3"
    :muted="isMuted"
    :play="store.isOver"
    :volume="0.4"
  />
  <Audio
    src="/sounds/interaction-focus.mp3"
    :muted="isMuted"
    :play="store.isFocus"
    :volume="0.3"
  />
</template>

<style lang="sass">
  @use '@/assets/stylesheets/tokens'
  @use '@/assets/stylesheets/base'
  @use '@/assets/stylesheets/animations'
  @use '@/assets/stylesheets/mixins' as device

  // Structure
  .page
    display: grid
    grid-template-columns: var(--layout-margin) repeat(var(--layout-columns), 1fr) var(--layout-margin)
    grid-template-rows: var(--header-height-size) 1fr min-content
    column-gap: var(--layout-column-gap)
    grid-template-areas: var(--layout-areas)
    width: 100%
    height: 100%
    z-index: 2
    overflow-x: hidden
    overflow-y: scroll

  @include device.tablet
    :root
      --font-size-ref: 0.875px
      --layout-margin: var(--spacing-xl-000)
      --layout-center: var(--spacing-xl-000)
      --logotype-size: var(--sizing-xl-500)
      --layout-columns: 6
      --layout-areas: "header header header header header header header header" "main main main main main main main main" "footer footer footer footer footer footer footer footer"

  @include device.smartphone-landscape
    :root
      --font-size-ref: 0.5px
      --font-size-relative: 8vw
      --header-height-size: var(--sizing-xl-700)
      --logotype-size: var(--sizing-xl-500)

  @include device.smaller-screen
    :root
      --font-size-ref: 0.625px !important
      --font-size-relative: 8vw
      --header-height-size: var(--sizing-xl-700)
      --logotype-size: var(--sizing-xl-500)

  @include device.smartphone
    :root
      --font-size-ref: 0.75px
      --layout-margin: var(--spacing-l-000)
      --layout-center: var(--spacing-l-000)
      --header-height-size: var(--sizing-xxl-100)
      --logotype-size: var(--sizing-xl-300)
      --layout-columns: 3
      --layout-areas: "header header header header header" "main main main main main" "footer footer footer footer footer"
</style>
