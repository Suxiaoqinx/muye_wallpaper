export function createSnow(scene, preset) {
  const sheet = scene.querySelector('.snow');
  const context = sheet.getContext('2d');
  const [sx,sy] = preset.scale.split(' ').map(Number);
  const [ox,oy] = preset.position.split(' ').map(Number);
  const [source] = preset.emitter;
  const [life,size,velocity,tint] = preset.initializer;
  const [,sway,fade] = preset.operator;
  const vector = str => str.split(' ').map(Number);
  const random = (a,b) => a+(b-a)*Math.random();
  // Bake the soft edges once instead of blurring hundreds of flakes every frame.
  const sprites = Array.from({length: 6}, (_, variant) => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const brush = sprite.getContext('2d');
    brush.translate(32,32);
    brush.rotate(variant * 1.19);
    brush.scale(1, .62 + .12 * (variant % 3));
    const glow = brush.createRadialGradient(0,0,0,0,0,31);
    glow.addColorStop(0, 'rgba(246,250,255,.82)');
    glow.addColorStop(.32, 'rgba(232,242,255,.46)');
    glow.addColorStop(.68, 'rgba(222,237,255,.12)');
    glow.addColorStop(1, 'rgba(220,235,255,0)');
    brush.fillStyle = glow;
    brush.fillRect(-32,-32,64,64);
    for (let i=0; i<6; i++) {
      brush.rotate(Math.PI/3);
      const reach = 6 + 6*Math.sin(variant + i*2.4);
      const lobe = brush.createRadialGradient(reach,0,0,reach,0,13);
      lobe.addColorStop(0, 'rgba(255,255,255,.36)');
      lobe.addColorStop(1, 'rgba(255,255,255,0)');
      brush.fillStyle = lobe;
      brush.fillRect(reach-13,-13,26,26);
    }
    return sprite;
  });
  const flakes = Array.from({length:preset.maxcount},(_,i)=>{
    const [vx,vy] = vector(velocity.min).map((a,k)=>random(a,vector(velocity.max)[k]));
    const radius=random(source.distancemin,source.distancemax);
    const angle=random(0,2*Math.PI);
    const shade=Math.random();
    const brightness = (vector(tint.min)[0] + (vector(tint.max)[0]-vector(tint.min)[0])*shade)/255;
    return {start:i/source.rate,life:random(life.min,life.max),size:random(size.min,size.max),
      x:radius*Math.cos(angle),y:vector(source.origin)[1]+radius*Math.sin(angle)*vector(source.directions)[1],
      vx,vy,phase:random(sway.phasemin,sway.phasemax),frequency:random(sway.frequencymin,sway.frequencymax),
      amplitude:random(sway.scalemin,sway.scalemax),brightness,sprite:sprites[i%sprites.length]};
  });
  return seconds=>{
    const pixelRatio=Math.min(2,devicePixelRatio);
    const w=Math.round(innerWidth*pixelRatio),h=Math.round(innerHeight*pixelRatio);
    if(sheet.width!==w||sheet.height!==h){sheet.width=w;sheet.height=h;}
    context.resetTransform();
    context.clearRect(0,0,w,h);
    const scale=Math.max(w/5760,h/3264);
    context.setTransform(scale,0,0,-scale,(w-5760*scale)/2,(h+3264*scale)/2);
    for(const flake of flakes){
      const age=(seconds+preset.starttime-flake.start)%(preset.maxcount/source.rate);
      if(age<0||age>=flake.life)continue;
      const a=age*flake.frequency+flake.phase;
      const x=ox+sx*(flake.x+flake.vx*age+flake.amplitude*Math.sin(a));
      const y=oy+sy*(flake.y+flake.vy*age+.5*flake.amplitude*Math.cos(a));
      const depth = flake.size / size.max;
      const span = Math.max(2.5/scale, flake.size*(1.8 + .55*depth));
      context.globalAlpha = Math.min(1,age/(fade.fadeintime*flake.life)) * flake.brightness * (1-.35*depth);
      context.drawImage(flake.sprite,x-span/2,y-span/2,span,span);
    }
  };
}

export function createClock(staticMode, signal) {
  const vhsClock=document.querySelector('#fanxuner4 time');
  let clockTimer;
  function syncVhsClock(){
    clearTimeout(clockTimer);
    const scene=vhsClock.parentElement;
    if(scene.hidden||staticMode.value||document.hidden)return;
    const paused=scene.classList.contains('paused');
    if(paused && vhsClock.textContent)return;
    const now=new Date();
    const month=now.toLocaleString('en-US',{month:'short'});
    vhsClock.textContent=`${now.toTimeString().slice(0,5)}\n${month}. ${now.getDate()} ${now.getFullYear()}`;
    if(!paused)clockTimer=setTimeout(syncVhsClock,60000-Date.now()%60000);
  }
  document.addEventListener('visibilitychange',syncVhsClock, { signal });
  signal.addEventListener('abort', () => clearTimeout(clockTimer))
  return syncVhsClock
}

// Cold Rain uses two half-resolution buffers in the original scene's 16:9 space.
export function createColdRain(gl, art, passes, resources) {
  const [extract, cast, horizontal, vertical] = passes.map(pass => pass.constantshadervalues);
  const vertex = `#version 300 es
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID & 1,gl_VertexID >> 1);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`;
  const header = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 result;
    uniform sampler2D source, base;
    uniform float clock;
    uniform vec2 axis,crop;
    // Continuous tiling substitute for the engine's built-in noise map.
    float noiseField(vec2 p){
      p*=8.;
      vec2 i=floor(p), f=smoothstep(0.,1.,fract(p));
      vec4 x=mod(i.x+vec4(0,1,0,1),8.);
      vec4 y=mod(i.y+vec4(0,0,1,1),8.);
      vec4 h=fract(52.982*fract(x*.06711+y*.00584));
      return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
    }`;
  function compile(body) {
    const handle=gl.createProgram();
    resources.push(()=>gl.deleteProgram(handle));
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,header+'\nvoid main(){'+body+'}']]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      gl.attachShader(handle,shader);
      gl.deleteShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(handle);
    if(!gl.getProgramParameter(handle,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(handle));
    gl.useProgram(handle);
    const loc=name=>gl.getUniformLocation(handle,name);
    gl.uniform1i(loc('source'),0);
    gl.uniform1i(loc('base'),1);
    return {handle,clock:loc('clock'),axis:loc('axis'),crop:loc('crop')};
  }
  const high=compile(`
    vec4 pixel=texture(source,uv);
    float t=clock*${extract.noisespeed};
    float n=noiseField((uv+t)*${extract.noisescale})*
      noiseField((vec2(-uv.x,uv.y)*.633+vec2(t,-t)*.5)*${extract.noisescale});
    float a=pixel.a*mix(1.,n,${extract.noiseamount.toFixed(6)});
    float softness=${extract.noisesmoothness};
    vec3 rgb=pixel.rgb*pixel.a;
    result=vec4(rgb,smoothstep(.5-softness,.5+softness,a))*
      step(${extract.raythreshold},dot(rgb,vec3(.11,.59,.3)));`);
  const radial=compile(`
    vec2 stepUV=(vec2(${cast.center.split(' ').join(',')})-uv)*${cast.raylength}/29.;
    vec4 sum=vec4(0.);
    for(int i=0;i<30;i++) sum+=texture(source,uv+stepUV*float(29-i))*(float(i)/29.);
    result=sum*${cast.rayintensity}*.1;`);
  const blur=compile(`
    vec2 d=axis/vec2(textureSize(source,0));
    result=texture(source,uv)*.27068215;
    result+=(texture(source,uv+d)+texture(source,uv-d))*.21674532;
    result+=(texture(source,uv+2.*d)+texture(source,uv-2.*d))*.11128076;
    result+=(texture(source,uv+3.*d)+texture(source,uv-3.*d))*.03663285;`);
  const combine=compile(`
    vec2 p=(vec2(uv.x,1.-uv.y)-.5)*crop+.5;
    vec4 rays=texture(source,p),pixel=texture(base,p);
    result=vec4(pixel.rgb+rays.rgb*rays.a,1.);`);
  const targets=Array.from({length:2},()=>{
    const tex=gl.createTexture(),fb=gl.createFramebuffer();
    resources.push(()=>{gl.deleteTexture(tex);gl.deleteFramebuffer(fb)});
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1920,1080,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Cold Rain framebuffer incomplete');
    return {tex,fb};
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const [a,b]=targets;
  const x=Number(horizontal.blurscale.split(' ')[0]), y=Number(vertical.blurscale.split(' ')[1]);
  function draw(program,input,target,seconds,dx=0,dy=0) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,target?.fb??null);
    gl.useProgram(program.handle);
    gl.bindTexture(gl.TEXTURE_2D,input);
    gl.uniform1f(program.clock,seconds);
    gl.uniform2f(program.axis,dx,dy);
    const ratio=gl.drawingBufferWidth/gl.drawingBufferHeight*9/16;
    gl.uniform2f(program.crop,Math.min(1,ratio),Math.min(1,1/ratio));
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  return seconds=>{
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,art);
    gl.activeTexture(gl.TEXTURE0);
    gl.viewport(0,0,1920,1080);
    draw(high,art,a,seconds);
    draw(radial,a.tex,b,seconds);
    draw(blur,b.tex,a,seconds,x,0);
    draw(blur,a.tex,b,seconds,0,y);
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    draw(combine,b.tex,null,seconds);
    gl.enable(gl.BLEND);
  };
}
