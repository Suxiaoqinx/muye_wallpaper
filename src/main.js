import { createApp } from 'vue'
import './style.css'
import SceneGallery from './SceneGallery.vue'
import { scenes } from './scenes.js'

if (scenes.some(scene => scene.id === location.hash.slice(1))) {
  import('./App.vue').then(({ default: App }) => createApp(App).mount('#app'))
} else {
  document.title = '场景壁纸 · 幕野 MUYE'
  createApp(SceneGallery).mount('#app')
}
