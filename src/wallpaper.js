import { layers } from './layers.js'
import { createEffects } from './effects.js'

export function createWallpaper(staticMode, signal) {
  ﻿const canvas = document.getElementById('hanabi');
  const ctx = canvas.getContext('2d', {alpha:false});

  const sceneEffects = createEffects(canvas, ctx, updateAnimation, signal);
  // Offline texture packs register themselves when their script loads.
  window.sceneEffects = sceneEffects;
  let rain;
  function createRain() {
    return Array.from({length:720}, () => ({x:Math.random()*4800, y:Math.random()*2400, speed:900+Math.random()*1700}));
  }
  let time = 0, last = 0, trail = [];
  function resize() {
    const ratio = Math.min(devicePixelRatio, 3840 / innerWidth, 2160 / innerHeight);
    canvas.width = Math.round(innerWidth*ratio);
    canvas.height = Math.round(innerHeight*ratio);
    const scale = Math.max(canvas.width/3840,canvas.height/2160);
    // Keep the face in frame on portrait displays.
    ctx.setTransform(scale,0,0,scale,(canvas.width-3840*scale)*0.31,(canvas.height-2160*scale)*0.3);
  }
  function draw() {
    ctx.fillStyle = '#211b62';
    ctx.fillRect(0,0,3840,2160);
    if (staticMode.value || !sceneEffects.paintRain(time)) for (const layer of layers) {
      const {id,x,y,w,h,r,sway,image} = layer;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(r);
      if (!staticMode.value && sway) {
        const wind = Math.sin(time*1.5+x/350)+0.4*Math.sin(time*2.3+y/240);
        ctx.transform(1,wind*0.008,wind*0.014,1,0,0);
      }
      ctx.drawImage(image,-w/2,-h/2,w,h);
      if (!staticMode.value && (id===102 || id===81)) {
        ctx.globalCompositeOperation='lighter';
        ctx.globalAlpha=0.1+0.09*Math.sin(time*2);
        ctx.drawImage(image,-w/2,-h/2,w,h);
      }
      ctx.restore();
    }
    if (staticMode.value) return;
    rain ??= createRain();
    ctx.save();
    ctx.translate(343,1783);
    ctx.rotate(.72947);
    ctx.scale(1.55,1);
    ctx.fillStyle='rgba(255,224,230,.55)';
    ctx.textAlign='center';
    ctx.font='bold 134px monospace';
    ctx.fillText(new Date().toTimeString().slice(0,5),0,0);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation='screen';
    const glow=ctx.createRadialGradient(2900,0,0,2900,0,2100);
    glow.addColorStop(0,`rgba(255,196,207,${0.08+0.14*Math.pow(Math.max(0,Math.sin(time*.63)),32)})`);
    glow.addColorStop(1,'transparent');
    ctx.fillStyle=glow;
    ctx.fillRect(0,0,3840,2160);
    ctx.strokeStyle='rgba(228,228,255,.27)';
    ctx.lineWidth=1.6;
    ctx.beginPath();
    for (const drop of rain) {
      const y=(drop.y+time*drop.speed)%2400-120;
      const x=drop.x-y*.42;
      ctx.moveTo(x,y);
      ctx.lineTo(x-0.012*drop.speed,y+0.029*drop.speed);
    }
    ctx.stroke();
    trail=trail.filter(p=>time-p.t<.45);
    ctx.lineCap='round';
    ctx.shadowColor='#ff386e';
    ctx.shadowBlur=12;
    ctx.strokeStyle='#ffb4cc';
    for(let i=1;i<trail.length;i++) {
      const p=trail[i];
      ctx.globalAlpha=1-(time-p.t)/.45;
      ctx.lineWidth=8*ctx.globalAlpha;
      ctx.beginPath();
      ctx.moveTo(trail[i-1].x,trail[i-1].y);
      ctx.lineTo(p.x,p.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  let animationId;
  function updateAnimation() {
    cancelAnimationFrame(animationId);
    if (staticMode.value) trail = [];
    if (canvas.hidden) return;
    if (!canvas.dataset.loaded) {
      loadLayers().catch(() => {});
      return;
    }
    resize();
    draw();
    if (!staticMode.value && !canvas.classList.contains('paused')) animationId = requestAnimationFrame(frame);
  }
  function frame(now) {
    if (now-last >= 1000/60-1) {
      time += Math.min((now-last)/1000,.06);
      last = now;
      draw();
    }
    animationId = requestAnimationFrame(frame);
  }
  let layerRequest;
  function loadLayers(force = false) {
    if (force) layerRequest = null;
    if (layerRequest) return layerRequest;
    const request = Promise.all(layers.map(layer=>new Promise((resolve,reject)=>{
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = `assets/${layer.id}.png`;
    }))).then(images=>{
      if (layerRequest !== request) return;
      layers.forEach((layer, i) => { layer.image = images[i]; });
      canvas.dataset.loaded=layers.length;
      addEventListener('resize', updateAnimation, { signal });
      canvas.onpointermove=e=>{
        if (staticMode.value || canvas.classList.contains('paused')) return;
        const point=new DOMPoint(e.clientX*canvas.width/innerWidth,e.clientY*canvas.height/innerHeight).matrixTransform(ctx.getTransform().inverse());
        trail.push({x:point.x,y:point.y,t:time});
        if(trail.length>80)trail.shift();
      };
      updateAnimation();
    }).catch(error => {
      if (layerRequest === request) layerRequest = null;
      throw error;
    });
    layerRequest = request;
    return request;
  }
  signal.addEventListener('abort', () => {
    layerRequest = null
    cancelAnimationFrame(animationId)
    sceneEffects.select(null)
  })
  return { effects: sceneEffects, loadLayers, updateAnimation }
}
