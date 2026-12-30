<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { scenes } from './scenes.js'
import WallpaperLoader from './WallpaperLoader.vue'
import { createWallpaper } from './wallpaper.js'
import { createStarSea } from './star-sea.js'
import { createClock } from './winter.js'
import { initParticles } from './particles.js'

const baseUrl = import.meta.env.BASE_URL
const storageKey = 'muye.wallpaper';
let saved;
try {
  saved = JSON.parse(localStorage.getItem(storageKey));
} catch {
  // Storage may be blocked for local files or private browsing.
}
const phone = navigator.userAgentData?.mobile || /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) ||
  matchMedia('(pointer: coarse) and (max-width: 1024px), (max-width: 600px)').matches;
const lastScene = {desktop:saved?.scene, ...saved?.lastScene};
const mode = ref(phone ? 'mobile' : 'desktop')
const staticMode = ref(false)
const playlist = computed(() => scenes.filter(scene => mode.value === 'desktop' || scene.mobile))
const pauses = {}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const preview = new URLSearchParams(location.search).has('preview') && window.parent !== window
const homeUrl = location.pathname
const loader = ref(null)
const events = new AbortController()
let wallpaper, syncSea, syncClock, previous
let particlesReady = false

function preferredScene(link) {
  return playlist.value.find(scene => scene.id === link)
    ?? playlist.value.find(scene => scene.id === lastScene[mode.value])
    ?? playlist.value[0]
}
const linkedId = location.hash.slice(1)
if (linkedId && !playlist.value.some(scene => scene.id === linkedId)) mode.value = 'desktop'
const current = ref(preferredScene(linkedId))
watch(mode, () => { current.value = preferredScene() })

function saveSettings() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      mode: mode.value, lastScene, scene: current.value.id, staticMode: staticMode.value, pauses,
    }))
  } catch {
    // Preferences remain available in memory when storage is blocked.
  }
}

function activate() {
  const { id, title } = current.value
  const scene = document.getElementById(id)
  previous?.querySelectorAll('#furina3 i, #firefly i, b').forEach(node => node.remove())
  previous = scene
  lastScene[mode.value] = id
  document.title = title
  document.documentElement.classList.toggle('static-mode', staticMode.value)
  loader.value.load(scene, wallpaper.loadLayers)
  if (!particlesReady && !staticMode.value && mode.value === 'desktop') {
    initParticles(staticMode)
    particlesReady = true
  }
  wallpaper.effects.select(staticMode.value ? null : scene)
  syncSea()
  syncClock()
  wallpaper.updateAnimation()
  saveSettings()
}
watch([current, mode, staticMode], activate, { flush: 'post' })

function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen()
}

function onKey(event) {
  if (preview && event.key === 'Escape' && !document.fullscreenElement) {
    window.parent.postMessage('close-preview', location.origin)
    return
  }
  if (event.target.matches('select') || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault()
    const step = event.key === 'ArrowLeft' ? -1 : 1
    const list = playlist.value
    const index = list.findIndex(scene => scene.id === current.value.id)
    current.value = list[(index + step + list.length) % list.length]
    return
  }
  if (event.code !== 'Space' || staticMode.value || event.target.matches('button, input')) return
  event.preventDefault()
  const { id } = current.value
  if (id === 'furina') return
  pauses[id] = document.getElementById(id).classList.toggle('paused')
  if (id === 'hanabi') wallpaper.updateAnimation()
  else if (id === 'firefly4') syncSea()
  else wallpaper.effects.refresh()
  syncClock()
  saveSettings()
}

onMounted(() => {
  for (const { id } of scenes) {
    if (typeof saved?.pauses?.[id] === 'boolean') pauses[id] = saved.pauses[id]
    document.getElementById(id).classList.toggle('paused', pauses[id] ?? reducedMotion)
  }
  wallpaper = createWallpaper(staticMode, events.signal)
  syncSea = createStarSea(staticMode, events.signal)
  syncClock = createClock(staticMode, events.signal)
  window.addEventListener('keydown', onKey, { signal: events.signal })
  activate()
})
onBeforeUnmount(() => {
  events.abort()
  document.documentElement.classList.remove('static-mode')
})
</script>

<template>
  <canvas :hidden="current.id !== 'hanabi'" @dblclick="fullscreen" id="hanabi" aria-label="花火动态壁纸，空格暂停或继续，双击全屏"></canvas>
  <img id="furina" :hidden="current.id !== 'furina'" @dblclick="fullscreen" loading="lazy" src="/assets/furina.jpg" alt="芙宁娜，画师：void新神殿下" draggable="false">
  <div id="furina2" :hidden="current.id !== 'furina2'" @dblclick="fullscreen">
    <img src="/assets/furina2.png" loading="lazy" alt="芙宁娜2" draggable="false">
  </div>
  <div id="furina3" :hidden="current.id !== 'furina3'" @dblclick="fullscreen">
    <img loading="lazy" src="/assets/furina3.jpg" alt="胡桃与芙宁娜" draggable="false">
  </div>
  <div id="furina4" :hidden="current.id !== 'furina4'" @dblclick="fullscreen">
    <img src="/assets/furina4.png" loading="lazy" alt="芙宁娜与萤火虫" draggable="false">
  </div>
  <div class="embers" id="hutao" :hidden="current.id !== 'hutao'" @dblclick="fullscreen">
    <img src="/assets/hutao.jpg" alt="胡桃" loading="lazy" draggable="false">
  </div>
  <div class="embers" id="hanabi1" :hidden="current.id !== 'hanabi1'" @dblclick="fullscreen">
    <img src="/assets/hanabi1.png" alt="花火1" loading="lazy" draggable="false">
  </div>
  <div class="sway" id="firefly" :hidden="current.id !== 'firefly'" @dblclick="fullscreen">
    <img src="/assets/firefly.png" loading="lazy" alt="流萤" draggable="false">
  </div>
  <div class="sway" id="hanabi2" :hidden="current.id !== 'hanabi2'" @dblclick="fullscreen">
    <img src="/assets/hanabi2.jpg" alt="花火2" loading="lazy" draggable="false">
  </div>
  <div class="forest" id="firefly2" :hidden="current.id !== 'firefly2'" @dblclick="fullscreen">
    <img src="/assets/firefly2.png" loading="lazy" alt="流萤2 · 落樱" draggable="false">
  </div>
  <div class="forest" id="firefly3" :hidden="current.id !== 'firefly3'" @dblclick="fullscreen">
    <img src="/assets/firefly3.png" loading="lazy" alt="流萤3 · 烟花" draggable="false">
  </div>
  <div class="forest" id="firefly4" :hidden="current.id !== 'firefly4'" @dblclick="fullscreen">
    <img src="/assets/firefly4.png" loading="lazy" alt="流萤4 · 星海" draggable="false">
    <canvas hidden aria-hidden="true"></canvas>
    <img src="/assets/firefly4-text.png" loading="lazy" alt="流萤·末光" draggable="false">
  </div>
  <div id="furina5" :hidden="current.id !== 'furina5'" @dblclick="fullscreen">
    <img src="/assets/furina5.png" alt="芙宁娜5 · 水之心" loading="lazy" draggable="false">
  </div>
  <div id="fanxuner" :hidden="current.id !== 'fanxuner'" @dblclick="fullscreen">
    <img src="/assets/fanxuner.jpg" loading="lazy" alt="梵醺儿 · 水光" draggable="false">
  </div>
  <div id="fanxuner2" :hidden="current.id !== 'fanxuner2'" @dblclick="fullscreen">
    <img src="/assets/fanxuner2.png" loading="lazy" alt="梵醺儿2 · 绯夜酒馆" draggable="false">
  </div>
  <div class="winter" id="fanxuner3" :hidden="current.id !== 'fanxuner3'" @dblclick="fullscreen">
    <img src="/assets/fanxuner3.jpg" loading="lazy" alt="梵醺儿3 · 冬雪" draggable="false">
    <canvas class="snow" aria-hidden="true"></canvas>
  </div>
  <div class="winter" id="fanxuner4" :hidden="current.id !== 'fanxuner4'" @dblclick="fullscreen">
    <img src="/assets/fanxuner4.png" loading="lazy" alt="梵醺儿4 · 冷雨独饮" draggable="false">
    <time aria-label="本地时间和日期"></time>
  </div>
  <div v-for="item in scenes.filter(s => s.group === '爱弥斯')" :key="item.id" :id="item.id"
    class="aemeath" :hidden="current.id !== item.id" @dblclick="fullscreen">
    <img :src="`${baseUrl}assets/${item.id}.jpg`" loading="lazy" :alt="item.title" draggable="false">
  </div>
  <WallpaperLoader ref="loader" :scene="current" />
  <a v-if="!preview" class="home-link" :href="homeUrl">场景库</a>
</template>

<style scoped>
.home-link { position:fixed; z-index:3; top:16px; left:16px; padding:8px 16px; color:white; background:#10152299; border-radius:20px; text-decoration:none }
</style>
