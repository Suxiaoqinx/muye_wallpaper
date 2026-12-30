<script setup>
import { onBeforeUnmount, ref } from 'vue'

defineProps({ scene: Object })
const status = ref('loading')
const messages = {
  loading: '正在加载壁纸…',
  slow: '加载较慢，可重试或切换壁纸',
  failed: '壁纸加载失败，请重试或切换壁纸',
}
let timer, retry
let generation = 0

async function load(element, loadLayers, force = false) {
  const request = ++generation
  clearTimeout(timer)
  const images = element.matches('img') ? [element] : [...element.querySelectorAll('img')]
  const canvas = element.id === 'hanabi'
  const ready = canvas ? element.dataset.loaded : images.every(img => img.complete && img.naturalWidth)
  if (ready && status.value === 'ready') return
  retry = () => load(element, loadLayers, true)
  status.value = 'loading'
  timer = setTimeout(() => { status.value = 'slow' }, 8000)
  try {
    if (canvas) await loadLayers(force)
    else await Promise.all(images.map(img => {
      img.loading = 'eager'
      img.fetchPriority = 'high'
      if (force) img.src = img.src
      return img.decode()
    }))
    if (generation === request) status.value = 'ready'
  } catch {
    if (generation === request) status.value = 'failed'
  } finally {
    if (generation === request) clearTimeout(timer)
  }
}
defineExpose({ load })
onBeforeUnmount(() => {
  generation++
  clearTimeout(timer)
})
</script>

<template>
  <section id="wallpaper-loader" :class="status" aria-label="壁纸加载状态"
    :style="{ '--preview': 'url(assets/previews/' + scene.id + '.jpg)' }">
    <div class="loading-card">
      <strong>{{ scene.title }}</strong>
      <output role="status">{{ messages[status] }}</output>
      <button v-if="status === 'slow' || status === 'failed'" type="button" @click="retry()">重试</button>
    </div>
  </section>
</template>
