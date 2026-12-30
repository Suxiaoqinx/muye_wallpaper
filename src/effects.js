import { createVoyage } from './voyage.js'
import { layers } from './layers.js'
import { createPuppet } from './puppet.js'
import { createFurina5 } from './furina5.js'
import { createVesper } from './vesper.js'
import { createColdRain, createSnow } from './winter.js'
import { rainMotion } from './rain-motion.js'

﻿// One WebGL surface for all standard scenes. The custom Star Sea shader has its own renderer.
export function createEffects(canvas, ctx, updateAnimation, signal) {
  const surface = document.createElement('canvas');
  surface.className = 'scene-render';
  surface.setAttribute('aria-hidden','true');
  let gl;
  const cache = new Map();
  const times = new Map();
  const cursor = [0,0];
  let active, generation = 0, frame, last, draws = [], resources = [];
  const vertex = `#version 300 es
    layout(location=0) in vec4 mesh;
    uniform bool skinned;
    uniform vec4 rect;
    uniform float angle;
    out vec2 v;
    void main(){
      v = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec2 xy = (skinned ? mesh.xy : v-.5)*rect.zw;
      if (skinned) v = mesh.zw;
      float c=cos(angle),s=sin(angle);
      gl_Position=vec4(rect.xy+vec2(c*xy.x-s*xy.y,-s*xy.x-c*xy.y),0.,1.);
    }`;
  const common = `#version 300 es
    precision highp float;
    in vec2 v;
    out vec4 result;
    uniform sampler2D art;
    uniform float t,aspect;
    uniform vec2 mouse,crop;
    vec2 rot(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
    float noise(vec2 p){
      vec2 i=floor(p), f=smoothstep(0.,1.,fract(p));
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    vec4 flow(vec2 p,vec2 delta,float phase){
      float a=fract(phase),b=fract(phase+.5);
      return mix(texture(art,p+delta*(a-.5)),texture(art,p+delta*(b-.5)),2.*abs(a-.5));
    }`;

  function fragment(effects, samplers) {
    let uv='', color='', sample='texture(art,p)';
    function sampler(key) {
      if (!samplers.includes(key)) samplers.push(key);
      return 'map'+samplers.indexOf(key);
    }
    // Backtrack through each displacement in reverse pass order before sampling the image.
    for (const {type,mask,aux,tile,direction,values:a} of effects) {
      const coord = tile == null ? 'p' : `(.5*(clamp(p,.0003,.9997)+vec2(${tile%2}.,${Math.floor(tile/2)}.)))`;
      const m = mask ? `texture(${sampler(mask)},${coord})` : 'vec4(1.)';
      const n = aux && sampler(aux);
      const num = x => Number(x).toFixed(8);
      const vec = x => x.split(' ').map(num).join(',');
      const k = num(a.strength ?? 1), speed = num(a.speed ?? 1);
      let code='';
      switch (type) {
        case 'watercaustics':
          // The package references built-in caustic maps, so generate the moving highlights locally.
          color+=`{vec2 q=p*vec2(aspect,1.)*${num(a.granularity)};
            float phase=t*${speed}*.25+${num(a.time_offset)};
            q+=${num(a.distortion)}*vec2(noise(q*2.+phase),noise(q*2.-phase));
            vec3 light=vec3(0.);
            for(int i=0;i<3;i++){
              vec2 r=q+vec2(float(i-1)*.01*${num(a.chromatic_aberration)},0.);
              float pattern=abs(noise(r*5.+phase)-noise(r*4.-phase));
              light[i]=exp(-pattern*42.)+${num(a.glow)}*exp(-pattern*9.);
            }
            vec3 tint=mix(vec3(${vec(a.color_start)}),vec3(${vec(a.color_end)}),noise(q));
            col.rgb+=light*tint*${num(a.brightness)}*.13*(1.-col.rgb);}`;
          break;
        case 'foliagesway':
          code=`float angle=${num(a.scrolldirection)}, ratio=aspect*${num(a.ratio)};
            vec2 axis=rot(vec2(1./ratio,ratio),angle);
            float phase=(noise(p*${num(a.scale)}*8.)*6.283185+dot(rot(p,angle),vec2(10,5)))*${num(a.phase)};
            float dt=t*${num(a.speeduv)};
            vec4 x=sin(phase+dt*vec4(1,-.16161616,.0083333,-.00019841));
            vec4 y=sin(.4+phase+dt*vec4(-.5,.041666666,-.0013888889,.000024801587));
            vec4 power=vec4(${num(a.power)});
            p+=axis*vec2(dot(sign(x),pow(abs(x),power)),dot(sign(y),pow(abs(y),power)))*${k}*${k}*.005*${m}.r;`;
          break;
        case 'waterwaves':
          code=`vec2 dir=rot(vec2(0,1),${num(a.direction)});
            float wave=sin(t*${speed}+dot(p,dir)*${num(a.scale)});
            p+=vec2(dir.y,-dir.x)*sign(wave)*pow(abs(wave),${num(a.exponent)})*${k}*${k}*${m}.r;`;
          break;
        case 'waterripple':
          code=`vec2 scale=vec2(aspect,${num(a.ratio)})*${num(a.scale)};
            float phase=t*${num(a.animationspeed**2)};
            vec2 scroll=rot(vec2(0,1),${num(a.scrolldirection)})*${num(a.scrollspeed**2)}*t;
            vec3 a=texture(${n},(p+phase+scroll)*scale).rgb*2.-1.;
            vec3 b=texture(${n},(p*1.333-phase+scroll)*scale).rgb*2.-1.;
            p+=normalize(vec3(a.xy+b.xy,a.z)).xy*${num(a.ripplestrength**2)}*${m}.r;`;
          break;
        case 'shake':
          if (direction===1 && aux) {
            const [low,high]=a.bounds.split(' ').map(Number);
            code=`float lid=clamp((sin(t*${speed})*.498+.5-${num(low)})/${num(high-low)},0.,1.);
              vec2 delta=(${m}.rg-.498)*2.*lid*${k}*${k};
              p+=delta*texture(${n},p+delta).r;`;
            break;
          }
          code=`p+=(${m}.rg-vec2(.498))*2.*sin(t*${speed})*.996*${k}*${k};`;
          break;
        case 'iris':
          code=`float time=t*${speed}+${num(a.phase)},k=floor(time);
            vec2 drift=sin(1.9*(k+vec2(0,1)));
            vec4 motion=sin(2.5*(k+vec4(0,0,1,1))+vec4(1,2,1,2));
            vec2 shift=mix(drift.xx+motion.xy,drift.yy+motion.zw,smoothstep(1.-${num(a.rough)},1.,.5-.5*cos(fract(time)*3.14159)));
            shift+=vec2(sin(time),cos(time))*${num(a.noiseamount)};
            p+=shift*vec2(${vec(a.scale)})*.001*${m}.r;`;
          break;
        case 'glitter':
          color+=`{vec2 cell=p*vec2(aspect,1.)*110.*${num(a.density)};
            float phase=hash(floor(cell))*6.283185;
            float glow=pow(max(0.,sin(t*${speed}*3.+phase)),12.);
            vec2 local=fract(cell)-.5;
            col.rgb+=glow*exp(-dot(local,local)*30.)*${m}.r;}`;
          break;
        case 'iris_movement__':
          code=`p-=mouse*vec2(${vec(a.cursorscale)})*.001*${m}.r;`;
          break;
        case 'cloudmotion':
          code=`vec2 q=p*vec2(aspect*${num(a.granularity_horizontal)},1.)*${num(a.granularity)};
            vec2 d=rot(vec2((noise((q+vec2(t*${speed},0))*5.)*2.-1.)*${num(a.amount)}*${m}.r,0),${num(a.direction)}+1.570796);
            p+=d*texture(${sampler(mask)},p+d).r;`;
          break;
        case 'waterflow':
          sample=`texture(art,p);vec2 delta=(${m}.rg-vec2(.498))*2.;
            float cycle=t*${speed}, weight=smoothstep(.2,.8,texture(${n},p*${num(a.phasescale)}).r);
            vec2 d=delta*${k}*.1;
            col=mix(col,mix(flow(p,d,cycle),flow(p,d,cycle+.25),weight),min(1.,length(delta)))`;
          break;
        case 'pulse':
          color+=`{float pulse=pow(smoothstep(${vec(a.bounds)},sin(t*${speed}+${num(a.phase)}-1.570796)*.5+.5),${num(a.power)})*${num(a.amount)};
            col.rgb*=mix(vec3(1.),mix(vec3(${vec(a.tintlow)}),vec3(${vec(a.tinthigh)}),pulse),${m}.r);}`;
          break;
        case 'winterLight':
          color+=`{vec2 delta=(vec2(${vec(a.center)})-p)*${num(a.raylength)}/29.;
            vec3 rays=vec3(0.);
            for(int i=0;i<30;i++){
              vec2 q=p+delta*float(i);
              vec3 light=texture(art,q).rgb;
              float keep=step(${num(a.raythreshold)},dot(light,vec3(.11,.59,.3)));
              float grain=noise((q+t*${num(a.noisespeed)})*${num(a.noisescale)}*6.);
              float alpha=mix(1.,grain,${num(a.noiseamount)});
              rays+=light*keep*(1.-float(i)/29.)*alpha*${mask ? `texture(${sampler(mask)},q).r` : '1.'};
            }
            col.rgb+=rays*.1*${num(a.rayintensity)}*(1.-col.rgb);}`;
          break;
        case 'godrays':
          color+=`{vec2 dir=(p-.5);float rays=noise(vec2(atan(dir.y,dir.x)*22.,t*.28));col.rgb+=col.a*${m}.r*rays*.19;}`;
          break;
        case 'blurprecise': case 'blur':
          color+=`{vec2 dx=vec2(1.7,0)/vec2(textureSize(art,0));vec2 dy=dx.yx;
            col=mix(col,(texture(art,p+dx)+texture(art,p-dx)+texture(art,p+dy)+texture(art,p-dy))*.25,${m}.r*.75);}`;
          break;
        case 'lightshafts':
          color+=`{vec2 q=p-vec2(${vec(a.point1)});float ang=atan(-q.x,q.y);
            float r=noise(vec2(ang*19.,t*${num(a.rayspeed)}));
            float beam=smoothstep(.28,.92,r)*smoothstep(.0,.35,ang)*(1.-smoothstep(1.15,1.58,ang));
            col.rgb+=mix(vec3(${vec(a.colorastart)}),vec3(${vec(a.colorend)}),p.y)*beam*.24*(1.-p.y);}`;
          break;
        case 'fire':
          color+=`{vec2 q=p*vec2(aspect,1.)*${num(a.scale)};q.y+=t*${speed}*.46;
            float f=noise(q*5.)+.42*noise(q*13.)+.18*noise(q*25.);
            float flame=smoothstep(.74,1.,p.y+f*.13-.08);
            col.rgb+=mix(vec3(${vec(a.colorstart)}),vec3(${vec(a.colorend)}),flame)*flame*f*.46;}`;
          break;
      }
      if (code) uv=`{${code}}`+uv;
    }
    return common + samplers.map((_,i)=>`uniform sampler2D map${i};`).join('\n') + `
      void main(){vec2 p=(v-.5)*crop+.5;${uv} vec4 col=${sample};${color}result=vec4(col.rgb*col.a,col.a);}`;
  }

  function texture(image,repeat) {
    const tex=gl.createTexture();
    resources.push(()=>gl.deleteTexture(tex));
    gl.bindTexture(gl.TEXTURE_2D,tex);
    const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (Math.max(image.width,image.height)>limit) {
      const tmp=document.createElement('canvas');
      const scale=limit/Math.max(image.width,image.height);
      tmp.width=image.width*scale; tmp.height=image.height*scale;
      tmp.getContext('2d').drawImage(image,0,0,tmp.width,tmp.height);
      image=tmp;
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    return tex;
  }
  function makeDraw(layer,image,effects,maps) {
    const program=gl.createProgram(), names=[];
    resources.push(()=>gl.deleteProgram(program));
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment(effects,names)]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=name=>gl.getUniformLocation(program,name);
    const textures=[texture(image,false),...names.map(key=>maps[key])];
    textures.forEach((_,i)=>gl.uniform1i(loc(i?'map'+(i-1):'art'),i));
    const model = layer && (layer.model ?? (active===canvas ? rainMotion[layer.id] : null));
    const drawMesh = model && createPuppet(gl, model, layer, resources);
    gl.uniform1i(loc('skinned'), drawMesh ? 1 : 0);
    gl.uniform1f(loc('aspect'),image.width/image.height);
    gl.uniform1f(loc('angle'),layer?.r||0);
    const rect=loc('rect'), crop=loc('crop'), clock=loc('t'), mouse=loc('mouse');
    return seconds=>{
      gl.useProgram(program);
      textures.forEach((tex,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)});
      gl.uniform1f(clock,seconds); gl.uniform2fv(mouse,cursor);
      if (layer) {
        const scale = Math.max(surface.width/3840,surface.height/2160);
        gl.uniform4f(rect,(layer.x-1920)*2*scale/surface.width,(1080-layer.y)*2*scale/surface.height,
          layer.w*2*scale/surface.width,layer.h*2*scale/surface.height);
        gl.uniform2f(crop,1,1);
      } else {
        const ratio=surface.width/surface.height*image.height/image.width;
        gl.uniform4f(rect,0,0,2,2); gl.uniform2f(crop,Math.min(1,ratio),Math.min(1,1/ratio));
      }
      if (drawMesh) drawMesh(seconds);
      else gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    };
  }
  function render(seconds) {
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const draw of draws) draw(seconds);
  }
  function tick(now) {
    const seconds=(times.get(active)||0)+Math.min(.1,Math.max(0,now-last)/1000);
    last=now; times.set(active,seconds); render(seconds);
    frame=requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (!draws.length || document.hidden) return;
    const rainScene=active===canvas;
    const w=rainScene?3840:innerWidth,h=rainScene?2160:innerHeight;
    const scale=rainScene?Math.min(1,Math.max(innerWidth/3840,innerHeight/2160)*devicePixelRatio):Math.min(devicePixelRatio,3840/w,2160/h);
    surface.width=Math.round(w*scale);surface.height=Math.round(h*scale);
    gl.viewport(0,0,surface.width,surface.height);
    if (rainScene) {updateAnimation();return;}
    render(times.get(active)||0);
    last=performance.now();
    if (!active.classList.contains('paused')) frame=requestAnimationFrame(tick);
  }
  function load(url) {
    return new Promise((resolve,reject)=>{
      const image=new Image(); image.onload=()=>resolve(image);image.onerror=reject;image.src=url;
    });
  }
  function bundle(id) {
    if (!cache.has(id)) cache.set(id,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=`assets/fx-${id}.js`;
      pending.set(id,resolve);
      script.onload = () => script.remove();
      script.onerror = error => {
        script.remove(); pending.delete(id); cache.delete(id); reject(error);
      };
      document.head.append(script);
    }));
    return cache.get(id);
  }
  const pending=new Map();
  function reset() {
    gl?.bindFramebuffer(gl.FRAMEBUFFER,null);
    cancelAnimationFrame(frame);surface.remove();active?.classList.remove('rendered');
    for (const free of resources) free();
    resources=[]; draws=[];
  }
  async function select(scene) {
    if (scene===active) return;
    const token=++generation;
    reset(); active=scene; cursor.fill(0);
    if (!scene || ['furina','firefly4','furina3'].includes(scene.id)) return;
    gl ??= surface.getContext('webgl2', {antialias:false, premultipliedAlpha:true});
    if (!gl) return;
    try {
      const {maps,images,effects,emitters,vesper,snow,parts}=await bundle(scene.id);
      if (token!==generation) return;
      const decoded=await Promise.all(Object.entries({...maps,...images}).map(async ([key,url])=>
        [key,await load(images[key] || 'data:image/png;base64,'+url)]));
      if (token!==generation) return;
      const sources=Object.fromEntries(decoded),textures={};
      for (const key of Object.keys(maps)) textures[key]=texture(sources[key],key.startsWith('effects/'));
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      draws=scene.id==='fanxuner4' ? [createColdRain(gl,texture(sources[0],false),effects[0][0].passes,resources)]
        : scene.id==='fanxuner2' ? [createVesper(gl,vesper,sources,texture,cursor,resources)]
        : scene.id==='furina5' ? [createFurina5(gl,texture(sources[0],false),textures,effects[0],emitters,resources)]
        : parts?.length ? parts.map(layer=>makeDraw(layer,sources[layer.id],effects[layer.id],textures))
        : scene===canvas ? layers.map(layer=>makeDraw(layer,sources[layer.id],effects[layer.id]||[],textures))
        : [makeDraw(null,sources[0],effects[0],textures)];
      if (scene.id==='aemeath') draws=createVoyage(gl,draws,parts,emitters,sources,texture,resources,cursor);
      if (snow) draws.push(createSnow(scene,snow));
      if (scene!==canvas) scene.querySelector('img').after(surface);
      refresh();
      if (gl.getError()!==gl.NO_ERROR) throw Error('WebGL draw failed');
      scene.classList.add('rendered');
    } catch (error) {
      if (token===generation) {reset();console.warn(scene.id,error);}
    }
  }
  addEventListener('pointermove',e=>{
    if (!active || active.classList.contains('paused')) return;
    cursor[0]=2*e.clientX/innerWidth-1;cursor[1]=2*e.clientY/innerHeight-1;
  }, { signal });
  addEventListener('resize', refresh, { signal });
  document.addEventListener('visibilitychange', refresh, { signal });
  surface.addEventListener('webglcontextlost',reset);
  return {select,refresh,register(id,data){pending.get(id)?.(data);pending.delete(id);cache.delete(id)},
    paintRain(seconds){if (active!==canvas || !draws.length) return false;render(seconds);ctx.drawImage(surface,0,0,3840,2160);return true;}};
}
