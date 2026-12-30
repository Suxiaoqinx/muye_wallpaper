<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { scenes } from './scenes.js'

const platform = import.meta.env.VITE_BUILD_PLATFORM?.trim().toLowerCase()
const buildPlatform = platform === 'esa' ? 'ESA' : platform === 'edgeone' ? 'EdgeOne' : ''

const base = import.meta.env.BASE_URL
const filter = ref('全部')
const groups = [...new Set(scenes.map(scene => scene.group))]
const visible = computed(() => filter.value === '全部' ? scenes : scenes.filter(scene => scene.group === filter.value))
const dialog = ref(null)
const player = ref(null)
const selected = ref(null)

function choose(scene) {
  selected.value = scene
  dialog.value.showModal()
}
function onMessage(event) {
  if (event.origin === location.origin && event.source === player.value?.contentWindow && event.data === 'close-preview') {
    dialog.value.close()
  }
}
window.addEventListener('message', onMessage)
onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>

<template>
  <div class="gallery">
    <main>
      <header>
        <span class="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 19 10 5l8 14H2Zm12-9 2-3 7 12h-5"/></svg>幕野 MUYE</span>
      </header>
      <h1 id="gallery-title">场景壁纸 <small aria-live="polite">{{ visible.length }} 张</small></h1>
      <nav aria-label="按角色筛选">
        <button v-for="name in ['全部', ...groups]" :key="name" :aria-pressed="filter === name" @click="filter = name">{{ name }}</button>
      </nav>
      <div class="grid">
        <button v-for="scene in visible" :key="scene.id" class="tile" :aria-label="scene.title"
          aria-haspopup="dialog" @click="choose(scene)">
          <img :src="`${base}assets/previews/${scene.id}.jpg`" alt="" loading="lazy">
          <span class="caption"><strong>{{ scene.label }}</strong>{{ scene.group }}</span>
          <svg class="arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16 16 4M5 4h11v11"/></svg>
        </button>
      </div>
    </main>
    <footer>
        <span>幕野 MUYE · 开发者：苏晓晴</span>
        <span>GitHub：<a href="https://github.com/Suxiaoqinx/muye_wallpaper" target="_blank" rel="noopener noreferrer">Suxiaoqinx/muye_wallpaper</a></span>
        <span v-if="buildPlatform">当前构建于 {{ buildPlatform }}</span>
      </footer>
  </div>
  <dialog ref="dialog" aria-label="场景壁纸预览" @close="selected = null" @click.self="dialog.close()">
    <div class="viewer">
      <button class="close" aria-label="关闭预览" autofocus @click="dialog.close()">×</button>
      <iframe v-if="selected" ref="player" :title="selected.title" :src="'?preview#' + selected.id" allowfullscreen></iframe>
    </div>
  </dialog>
</template>

<style scoped>
.brand, header { display:flex; align-items:center; gap:8px }
dialog { padding:0; border:0; border-radius:18px; background:transparent; width:min(92vw, 150dvh, 1600px); max-width:none; max-height:none; overflow:hidden; box-shadow:0 24px 100px #0009 }
dialog::backdrop { background:#030611bf; backdrop-filter:blur(7px) }
.viewer { position:relative; aspect-ratio:16/9; background:#111625 }
iframe { display:block; width:100%; height:100%; position:absolute; inset:0; border:0 }
.close { position:absolute; z-index:1; left:14px; top:14px; background:#111727aa; width:40px; height:40px; padding:0; font-size:26px }
.close:hover { background:#111727 }
@media (orientation:portrait) { .viewer { aspect-ratio:auto; height:78dvh } }
svg { width:17px; height:17px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linejoin:round }
.gallery { display:flex; flex-direction:column; overflow:auto; box-sizing:border-box; width:100%; height:100dvh; max-width:none; max-height:none; border:none; padding:0; color:#f7f8ff; background:radial-gradient(ellipse at 10% 0,#222e49,transparent 60%),#0d101a; overscroll-behavior:contain }
main { width:min(91%,1440px); margin:0 auto; padding:22px 0 40px }
footer { width:min(91%,1440px); margin:auto auto 0; padding:22px 0 max(24px,env(safe-area-inset-bottom)); border-top:1px solid #ffffff18; display:flex; flex-wrap:wrap; align-items:center; gap:10px 22px; color:#afbad3; font-size:13px }
footer span:first-child { margin-right:auto }
footer a { color:#a5eee4; text-underline-offset:4px; overflow-wrap:anywhere }
footer a:hover { color:white }
@media(max-width:640px) { footer { flex-direction:column; text-align:center } footer span:first-child { margin-right:0 } }
header { justify-content:space-between; padding-bottom:18px; border-bottom:1px solid #ffffff18 }
.brand { font-weight:700; letter-spacing:.15em }
.brand svg { width:26px; height:26px; color:#9de5de }
nav button { background:#ffffff0c; border:1px solid #ffffff18; color:#d1daec }
h1 { margin:32px 0 18px; font-size:clamp(26px,3vw,38px); letter-spacing:.05em }
small { font-size:14px; color:#afbad3; font-weight:400; letter-spacing:normal }
nav { display:flex; flex-wrap:wrap; gap:8px }
nav button:hover { background:#ffffff22 }
nav button[aria-pressed=true] { background:#a5eee4; color:#102834 }
.grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:18px; margin-top:26px }
.tile { position:relative; isolation:isolate; padding:0; overflow:hidden; border-radius:16px; aspect-ratio:16/10; text-align:left; background:#202638 }
.tile img, .tile::after { position:absolute; inset:0; width:100%; height:100%; z-index:-2; touch-action:auto; pointer-events:none; transition:transform .35s }
.tile::after { content:''; z-index:-1; background:linear-gradient(transparent 35%,#040713e6) }
.caption { position:absolute; bottom:16px; left:18px; color:#dce4fa; font-size:13px }
strong { display:block; color:white; font-size:19px; margin-bottom:3px }
.arrow { position:absolute; bottom:19px; right:18px }
button:focus-visible { outline:3px solid white; outline-offset:4px }
@media (hover:hover) and (prefers-reduced-motion:no-preference) { .tile:hover img { transform:scale(1.06) } }
@media(max-width:1100px) { .grid { grid-template-columns:repeat(3,minmax(0,1fr)) } }
@media(max-width:800px) { .grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px } }
@media(max-width:540px) { .grid { grid-template-columns:1fr } nav button { padding:7px 12px } }
</style>
