const buttons = [...document.querySelectorAll('nav button')];
const scenes = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
const staticMode = document.getElementById('static-mode');
const storageKey = 'muye.wallpaper';
let saved;
try {
  saved = JSON.parse(localStorage.getItem(storageKey));
} catch {
  // Storage may be blocked for local files or private browsing.
}
const mode = document.getElementById('device-mode');
const phone = navigator.userAgentData?.mobile || /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) ||
  matchMedia('(pointer: coarse) and (max-width: 1024px), (max-width: 600px)').matches;
const lastScene = {desktop:saved?.scene, ...saved?.lastScene};
mode.value = phone || saved?.mode === 'mobile' ? 'mobile' : 'desktop';
let playlist = [];
staticMode.checked = saved?.staticMode === true;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pauses = {};
for (const scene of scenes) {
  const value = saved?.pauses?.[scene.id];
  if (typeof value === 'boolean') pauses[scene.id] = value;
  scene.classList.toggle('paused', pauses[scene.id] ?? reducedMotion);
}
function saveSettings() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({mode: mode.value, lastScene, scene: scenes[current].id, staticMode: staticMode.checked, pauses}));
  } catch {
    // Keep the controls working even without persistent storage.
  }
}
let particlesReady = false;
function initParticles() {
  if (particlesReady) return;
  particlesReady = true;
  const ocean = document.getElementById('furina2');
  for (let i = 0; i < 36; i++) {
    const bubble = document.createElement('i');
    bubble.style.left = `${Math.random()*100}%`;
    bubble.style.width = `${2+Math.random()**2*14}px`;
    bubble.style.animationDuration = `${9+Math.random()*16}s`;
    bubble.style.animationDelay = `${-25*Math.random()}s`;
    if (i % 3 === 0) bubble.className = 'dust';
    ocean.append(bubble);
  }
  const mist = document.getElementById('furina3');
  let lastSpark = -Infinity;
  mist.addEventListener('pointermove', event => {
    if (staticMode.checked || mist.classList.contains('paused') || event.timeStamp - lastSpark < 16) return;
    lastSpark = event.timeStamp;
    const spark = document.createElement('i');
    spark.style.left = `${event.clientX}px`;
    spark.style.top = `${event.clientY}px`;
    spark.onanimationend = () => spark.remove();
    mist.append(spark);
  });
  const meadow = document.getElementById('furina4');
  for (let i = 0; i < 40; i++) {
    const fly = document.createElement('i');
    fly.style.left = `${(i % 2 ? 68 : 0) + Math.random() * 32}%`;
    fly.style.top = `${8 + Math.random() * 94}%`;
    fly.style.setProperty('--size', `${2 + Math.random() * 3}px`);
    fly.style.setProperty('--duration', `${5 + Math.random() * 6}s`);
    fly.style.setProperty('--delay', `${-20 * Math.random()}s`);
    meadow.append(fly);
  }
  for (const scene of document.querySelectorAll('.embers')) {
    const fire = scene.id === 'hutao';
    for (let i = 0; i < 38; i++) {
      const ember = document.createElement('i');
      ember.style.left = `${Math.random() * 100}%`;
      ember.style.setProperty('--rise', `-${15 + Math.random() * (fire ? 40 : 95)}vh`);
      ember.style.setProperty('--wind', `${Math.random() * 18 - 9}vw`);
      ember.style.setProperty('--duration', `${(fire ? 3 : 6) + Math.random() * 5}s`);
      ember.style.setProperty('--delay', `${-12 * Math.random()}s`);
      scene.append(ember);
    }
  }
  const firefly = document.getElementById('firefly');
  let lastPetal = -Infinity;
  firefly.addEventListener('pointermove', event => {
    if (staticMode.checked || firefly.classList.contains('paused') || event.timeStamp - lastPetal < 45) return;
    lastPetal = event.timeStamp;
    const petal = document.createElement('i');
    petal.style.left = `${event.clientX}px`;
    petal.style.top = `${event.clientY}px`;
    petal.onanimationend = () => petal.remove();
    firefly.append(petal);
  });
  for (const scene of document.querySelectorAll('.forest')) {
    if (scene.id === 'firefly4') continue;
    const fireworks = scene.id === 'firefly3';
    for (let i = 0; i < 48; i++) {
      const particle = document.createElement('i');
      const style = particle.style;
      if (fireworks) {
        const group = Math.floor(i / 16);
        style.left = ['12%', '27%', '17%'][group];
        style.top = ['30%', '18%', '42%'][group];
        style.color = ['#5bf5f5', '#99fff2', '#8deaea'][group];
        style.setProperty('--delay', `${-2 * group}s`);
        style.setProperty('--angle', `${i * 22.5}deg`);
        style.setProperty('--reach', `${6 + 7 * Math.random()}vmin`);
      } else {
        style.left = `${100 * Math.random()}%`;
        style.setProperty('--top', `${100 * Math.random()}%`);
        style.setProperty('--delay', `${-16 * Math.random()}s`);
        style.setProperty('--speed', `${(scene.id === 'firefly2' ? 9 : 3) + 5 * Math.random()}s`);
      }
      scene.append(particle);
    }
  }
  for (const scene of document.querySelectorAll('#firefly2,#firefly3')) {
    let previous = -Infinity;
    scene.addEventListener('pointermove', event => {
      if (staticMode.checked || scene.classList.contains('paused') || event.timeStamp-previous<40) return;
      previous = event.timeStamp;
      const petal = document.createElement('b');
      petal.style.left = event.clientX+'px';
      petal.style.top = event.clientY+'px';
      petal.onanimationend = () => petal.remove();
      scene.append(petal);
    });
  }
}
// Keep the original button order for the arrow-key playlist.
const nav = document.querySelector('nav');
const groups = new Map();
for (const button of buttons) {
  const name = button.textContent.trim().replace(/\d+$/, '');
  if (!groups.has(name)) groups.set(name, []);
  groups.get(name).push(button);
}
const settings = document.getElementById('settings');
const toggle = document.getElementById('settings-toggle');
const panel = document.getElementById('settings-panel');
const sections = [];
for (const [name, choices] of groups) {
  const section = document.createElement('section');
  const title = document.createElement('h3');
  title.textContent = name;
  section.append(title);
  for (const choice of choices) {
    const subtitle = choice.dataset.title.split(' · ')[1];
    if (subtitle && !subtitle.startsWith('画师')) choice.textContent = subtitle;
    choice.setAttribute('aria-label', choice.dataset.title);
    section.append(choice);
  }
  nav.append(section);
  sections.push({section, choices});
}
function setSettingsOpen(open, restoreFocus = false) {
  panel.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  if (open) panel.scrollTop = 0;
  if (restoreFocus) toggle.focus({preventScroll:true});
}
toggle.onclick = () => setSettingsOpen(panel.hidden);
document.addEventListener('pointerdown', event => {
  if (!panel.hidden && !settings.contains(event.target)) setSettingsOpen(false);
});
document.addEventListener('focusin', event => {
  if (!panel.hidden && !settings.contains(event.target)) setSettingsOpen(false);
});
document.addEventListener('keydown', event => {
  if (!panel.hidden && event.key === 'Escape') setSettingsOpen(false, true);
});
nav.addEventListener('keydown', event => {
  if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  const choices = [...nav.querySelectorAll('button:not([hidden])')];
  const step = event.key === 'ArrowDown' ? 1 : -1;
  choices[(choices.indexOf(event.target) + step + choices.length) % choices.length].focus();
});
const loader = document.getElementById('wallpaper-loader');
const message = loader.querySelector('output');
const retry = loader.querySelector('button');
let pendingLoad;
let slowTimer;

function showWallpaper(scene, title) {
  const request = pendingLoad = {};
  clearTimeout(slowTimer);
  const images = scene.matches('img') ? [scene] : [...scene.querySelectorAll('img')];
  const ready = scene === canvas ? canvas.dataset.loaded : images.every(img => img.complete && img.naturalWidth);
  if (ready && loader.classList.contains('ready')) return;

  loader.style.setProperty('--preview', `url("assets/previews/${scene.id}.jpg")`);
  loader.querySelector('strong').textContent = title;
  message.textContent = '正在加载壁纸…';
  retry.hidden = true;
  loader.classList.remove('ready', 'failed');
  slowTimer = setTimeout(() => {
    message.textContent = '加载较慢，可重试或切换壁纸';
    retry.hidden = false;
  }, 8000);

  // Only the selected scene may dismiss the preview, even after A → B → A.
  const base = scene === canvas ? loadLayers() : Promise.all(images.map(img => {
    img.loading = 'eager';
    img.fetchPriority = 'high';
    return img.decode();
  }));
  base.then(() => {
    if (pendingLoad !== request) return;
    clearTimeout(slowTimer);
    loader.classList.add('ready');
    retry.hidden = true;
    message.textContent = '';
  }).catch(() => {
    if (pendingLoad !== request) return;
    clearTimeout(slowTimer);
    loader.classList.add('failed');
    message.textContent = '壁纸加载失败，请重试或切换壁纸';
    retry.hidden = false;
  });
}
retry.onclick = () => {
  const scene = scenes[current];
  if (scene === canvas) layerRequest = null;
  else for (const img of scene.matches('img') ? [scene] : scene.querySelectorAll('img')) {
    img.src = img.src;
  }
  showWallpaper(scene, buttons[current].dataset.title);
};
let current;
function selectScene(index) {
  if (!playlist.includes(index)) index = playlist[0];
  lastScene[mode.value] = scenes[index].id;
  scenes[current]?.querySelectorAll('#furina3 i, #firefly i, b').forEach(node => node.remove());
  current = index;
  scenes.forEach((scene, i) => {
    scene.hidden = i !== index;
    buttons[i].setAttribute('aria-pressed', i === index);
  });
  showWallpaper(scenes[index], buttons[index].dataset.title);
  document.title = buttons[index].dataset.title;
  document.documentElement.classList.toggle('static-mode', staticMode.checked);
  if (!staticMode.checked && mode.value === 'desktop') initParticles();
  sceneEffects.select(staticMode.checked ? null : scenes[index]);
  syncSea();
  syncVhsClock();
  updateAnimation();
  saveSettings();
}
staticMode.onchange = () => selectScene(current);
buttons.forEach((button, i) => {
  button.onclick = event => {
    selectScene(i);
    setSettingsOpen(false, !event.detail);
    if (event.detail) button.blur();
  };
  scenes[i].ondblclick = () => document.fullscreenElement
    ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
addEventListener('keydown', event => {
  if (event.target === mode || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    selectScene(playlist[(playlist.indexOf(current) + step + playlist.length) % playlist.length]);
  } else if (event.code === 'Space' && ((event.target === toggle && panel.hidden && !toggle.matches(':focus-visible')) || !event.target.matches('button, input')) && !staticMode.checked) {
    event.preventDefault();
    const scene = scenes[current];
    if (scene.id === 'furina') return;
    pauses[scene.id] = scene.classList.toggle('paused');
    if (scene === canvas) updateAnimation();
    else if (scene.id === 'firefly4') syncSea();
    else sceneEffects.refresh();
    syncVhsClock();
    saveSettings();
  }
});
function applyMode(link = '') {
  const mobile = mode.value === 'mobile';
  playlist = buttons.flatMap((button, i) => {
    button.hidden = mobile && !button.hasAttribute('data-mobile');
    return button.hidden ? [] : [i];
  });
  for (const {section, choices} of sections) {
    section.hidden = choices.every(button => button.hidden);
  }
  const find = id => playlist.find(i => scenes[i].id === id);
  selectScene(find(link) ?? find(lastScene[mode.value]) ?? playlist[0]);
}
mode.onchange = () => applyMode();
applyMode(location.hash.slice(1));
