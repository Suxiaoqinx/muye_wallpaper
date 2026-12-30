<script setup>
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from 'vue'

const platform = import.meta.env.VITE_BUILD_PLATFORM?.trim().toLowerCase()
const buildPlatform = platform === 'esa' ? 'ESA' : platform === 'edgeone' ? 'EdgeOne' : ''

const mode = defineModel('mode')
const staticMode = defineModel('staticMode')
const props = defineProps({ playlist: Array, current: Object })
const emit = defineEmits(['select'])
const groups = computed(() => {
  const result = new Map()
  for (const scene of props.playlist) {
    if (!result.has(scene.group)) result.set(scene.group, [])
    result.get(scene.group).push(scene)
  }
  return result
})
const open = ref(false)
const settings = ref(null)
const toggle = ref(null)
const panel = ref(null)
function togglePanel() {
  open.value = !open.value
  if (open.value) nextTick(() => { panel.value.scrollTop = 0 })
}
function choose(scene, event) {
  emit('select', scene)
  open.value = false
  if (event.detail) event.currentTarget.blur()
  else toggle.value.focus({ preventScroll: true })
}
function closeOutside(event) {
  if (!settings.value.contains(event.target)) open.value = false
}
function escape(event) {
  if (open.value && event.key === 'Escape') {
    open.value = false
    toggle.value.focus({ preventScroll: true })
  }
}
function moveFocus(event) {
  const choices = [...event.currentTarget.querySelectorAll('button')]
  const step = event.key === 'ArrowDown' ? 1 : -1
  choices[(choices.indexOf(event.target) + step + choices.length) % choices.length].focus()
}
const events = new AbortController()
onMounted(() => {
  const { signal } = events
  document.addEventListener('pointerdown', closeOutside, { signal })
  document.addEventListener('focusin', closeOutside, { signal })
  document.addEventListener('keydown', escape, { signal })
})
onBeforeUnmount(() => events.abort())
</script>

<template>
  <aside ref="settings" id="settings" aria-label="壁纸设置">
    <button ref="toggle" id="settings-toggle" type="button" :aria-expanded="open" aria-controls="settings-panel" @click="togglePanel">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        <path d="M3 6h4m6 0h8M3 18h8m6 0h4"/><circle cx="10" cy="6" r="3"/><circle cx="14" cy="18" r="3"/>
      </svg>设置
    </button>
    <section ref="panel" id="settings-panel" :hidden="!open" aria-labelledby="settings-title">
      <h2 id="settings-title">壁纸设置</h2>
      <label>显示 <select v-model="mode" id="device-mode" autocomplete="off">
        <option value="desktop">电脑</option><option value="mobile">手机</option>
      </select></label>
      <label><input v-model="staticMode" type="checkbox" id="static-mode" autocomplete="off">禁用所有特效</label>
      <nav aria-label="选择壁纸，左右键切换" @keydown.up.prevent="moveFocus" @keydown.down.prevent="moveFocus">
        <section v-for="[name, choices] in groups" :key="name">
          <h3>{{ name }}</h3>
          <button v-for="scene in choices" :key="scene.id" :aria-controls="scene.id"
            :aria-label="scene.title" :aria-pressed="scene.id === current.id"
            @click="choose(scene, $event)">{{ scene.label }}</button>
        </section>
      </nav>
      <footer>
        <span>开发者：苏晓晴</span>
        <span>项目地址：<a href="https://github.com/Suxiaoqinx/muye_wallpaper" target="_blank" rel="noopener noreferrer">Suxiaoqinx/muye_wallpaper</a></span>
        <span v-if="buildPlatform">当前构建于 {{ buildPlatform }}</span>
      </footer>
    </section>
  </aside>
</template>
