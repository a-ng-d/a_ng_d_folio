import { createApp, watch } from 'vue'
import App from '@/App.vue'
import router from '@/router'
import { i18n } from '@/lang'
import { registerContentComponents } from '@/content/components'
import { store } from '@/utilities/store'
import { settleWeather } from '@/utilities/weather'
import SetCursor from '@/components/graphics/cursor'
import Vue3Lottie from 'vue3-lottie'

const WEATHER_PATIENCE = 2500

const CEILING = 6000

const app = createApp(App),
  curtain = document.getElementById('curtain')

let isRevealed = false

const reveal = () => {
  if (isRevealed) return

  isRevealed = true
  store.isSceneRevealed = true

  if (curtain === null) return

  curtain.addEventListener('animationend', (e: AnimationEvent) => {
    if (e.animationName === 'curtain-lift') curtain.remove()
  })
  curtain.classList.add('curtain--lifting')
}

const sceneReady = () =>
  new Promise<void>((resolve) => {
    if (store.isSceneReady) return resolve()

    const stop = watch(
      () => store.isSceneReady,
      () => {
        stop()
        resolve()
      }
    )
  })

registerContentComponents(app)

SetCursor()

const weather = settleWeather(WEATHER_PATIENCE)

app.use(router).use(i18n).use(Vue3Lottie, { name: 'Vue3Lottie' })

router
  .isReady()
  .then(() => {
    app.mount('#app')

    return Promise.all([sceneReady(), weather])
  })
  .then(reveal)

window.setTimeout(reveal, CEILING)
