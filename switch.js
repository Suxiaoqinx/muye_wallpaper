const buttons = [...document.querySelectorAll('nav button')];
const scenes = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
const ocean = document.getElementById('furina2');
ocean.classList.toggle('paused', matchMedia('(prefers-reduced-motion: reduce)').matches);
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
mist.classList.toggle('paused', ocean.classList.contains('paused'));
let lastSpark = -Infinity;
mist.addEventListener('pointermove', event => {
  if (mist.classList.contains('paused') || event.timeStamp - lastSpark < 16) return;
  lastSpark = event.timeStamp;
  const spark = document.createElement('i');
  spark.style.left = `${event.clientX}px`;
  spark.style.top = `${event.clientY}px`;
  spark.onanimationend = () => spark.remove();
  mist.append(spark);
});
const meadow = document.getElementById('furina4');
meadow.classList.toggle('paused', ocean.classList.contains('paused'));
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
  scene.classList.toggle('paused', ocean.classList.contains('paused'));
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
for (const scene of document.querySelectorAll('.sway')) {
  scene.classList.toggle('paused', ocean.classList.contains('paused'));
}
let lastPetal = -Infinity;
firefly.addEventListener('pointermove', event => {
  if (firefly.classList.contains('paused') || event.timeStamp - lastPetal < 45) return;
  lastPetal = event.timeStamp;
  const petal = document.createElement('i');
  petal.style.left = `${event.clientX}px`;
  petal.style.top = `${event.clientY}px`;
  petal.onanimationend = () => petal.remove();
  firefly.append(petal);
});
for (const scene of document.querySelectorAll('.forest')) {
  scene.classList.toggle('paused', ocean.classList.contains('paused'));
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
// Keep the original button order for the arrow-key playlist.
const nav = document.querySelector('nav');
const groups = new Map();
for (const button of buttons) {
  const name = button.textContent.trim().replace(/\d+$/, '');
  if (!groups.has(name)) groups.set(name, []);
  groups.get(name).push(button);
}
const menus = [];
let expanded;
function closeMenu(restoreFocus = false) {
  if (!expanded) return;
  const {trigger, panel} = expanded;
  expanded = null;
  trigger.setAttribute('aria-expanded', 'false');
  panel.hidden = true;
  if (restoreFocus) trigger.focus();
}
for (const [name, choices] of groups) {
  if (choices.length === 1) continue;
  const trigger = document.createElement('button');
  const panel = document.createElement('div');
  panel.className = 'choices';
  panel.id = `choices-${menus.length}`;
  panel.hidden = true;
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', `${name}壁纸`);
  trigger.textContent = name;
  trigger.setAttribute('aria-controls', panel.id);
  trigger.setAttribute('aria-expanded', 'false');
  choices[0].before(trigger, panel);
  for (const choice of choices) {
    const title = choice.dataset.title.split(' · ')[1];
    if (title && !title.startsWith('画师')) choice.append(` · ${title}`);
    panel.append(choice);
  }
  const menu = {trigger, panel, choices};
  menus.push(menu);
  trigger.onclick = () => {
    const opening = expanded !== menu;
    closeMenu();
    if (!opening) return;
    expanded = menu;
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    (panel.querySelector('[aria-pressed=true]') || choices[0]).focus();
  };
}
document.addEventListener('pointerdown', event => {
  if (!nav.contains(event.target)) closeMenu();
});
nav.addEventListener('focusout', event => {
  if (!nav.contains(event.relatedTarget)) closeMenu();
});
nav.addEventListener('keydown', event => {
  if (!expanded) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeMenu(true);
  } else if (['ArrowDown','ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const {choices} = expanded;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    choices[(choices.indexOf(event.target) + step + choices.length) % choices.length].focus();
  }
});
for (const scene of document.querySelectorAll('#firefly2,#firefly3')) {
  let previous = -Infinity;
  scene.addEventListener('pointermove', event => {
    if (scene.classList.contains('paused') || event.timeStamp-previous<40) return;
    previous = event.timeStamp;
    const petal = document.createElement('b');
    petal.style.left = event.clientX+'px';
    petal.style.top = event.clientY+'px';
    petal.onanimationend = () => petal.remove();
    scene.append(petal);
  });
}
let current;
function selectScene(index) {
  if (!mist.hidden) mist.querySelectorAll('i').forEach(spark => spark.remove());
  if (!firefly.hidden) firefly.querySelectorAll('i').forEach(petal => petal.remove());
  scenes[current]?.querySelectorAll('b').forEach(petal=>petal.remove());
  current = index;
  scenes.forEach((scene, i) => {
    scene.hidden = i !== index;
    buttons[i].setAttribute('aria-pressed', i === index);
  });
  statusLine.hidden = canvas.hidden;
  closeMenu(nav.contains(document.activeElement));
  for (const {trigger, choices} of menus) {
    const active = choices.includes(buttons[index]);
    trigger.setAttribute('aria-pressed', active);
    trigger.title = active ? buttons[index].dataset.title : trigger.textContent;
  }
  document.title = buttons[index].dataset.title;
  sceneEffects.select(scenes[index]);
  updateAnimation();
}
buttons.forEach((button, i) => {
  button.onclick = event => {
    selectScene(i);
    if (event.detail && nav.contains(document.activeElement)) document.activeElement.blur();
  };
  scenes[i].ondblclick = () => document.fullscreenElement
    ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    selectScene((current + step + scenes.length) % scenes.length);
  } else if (event.code === 'Space' && event.target.tagName !== 'BUTTON') {
    event.preventDefault();
    if (scenes[current].matches('#furina2, #furina3, #furina4, .embers, .sway, .forest')) scenes[current].classList.toggle('paused');
    if (canvas.hidden) sceneEffects.refresh();
    if (!canvas.hidden) {
      paused = !paused;
      updateAnimation();
    }
  }
});
selectScene(Math.max(0, scenes.findIndex(scene => scene.id === location.hash.slice(1))));


