export function initParticles(staticMode) {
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
    if (staticMode.value || mist.classList.contains('paused') || event.timeStamp - lastSpark < 16) return;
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
    if (staticMode.value || firefly.classList.contains('paused') || event.timeStamp - lastPetal < 45) return;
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
      if (staticMode.value || scene.classList.contains('paused') || event.timeStamp-previous<40) return;
      previous = event.timeStamp;
      const petal = document.createElement('b');
      petal.style.left = event.clientX+'px';
      petal.style.top = event.clientY+'px';
      petal.onanimationend = () => petal.remove();
      scene.append(petal);
    });
  }
}
