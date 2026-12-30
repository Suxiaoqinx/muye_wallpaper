// Keep the effect chain in full artwork coordinates; crop only the final pass.
export function createFurina5(gl, art, maps, effects, emitters, resources) {
  const vertex = `#version 300 es
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID & 1,gl_VertexID >> 1);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`;
  const header = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    uniform sampler2D image,mask,aux,atlas0,atlas1,atlas2;
    uniform float time;
    uniform vec2 crop;
    const float aspect=16./9.;
    vec2 rotatePoint(vec2 v,float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c)*v;}
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float cloud(vec2 p){
      vec2 i=floor(p),a=smoothstep(0.,1.,fract(p));
      return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);
    }
    vec4 flow(vec2 p,vec2 d,float t){
      vec2 phase=fract(vec2(t,t+.5))-.5;
      return mix(texture(image,p+phase.x*d),texture(image,p+phase.y*d),2.*abs(phase.x));
    }`;
  function program(body,vs=vertex,inputs='') {
    const handle=gl.createProgram();
    resources.push(()=>gl.deleteProgram(handle));
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,header+inputs+'\nvoid main(){\n'+body+'\n}']]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      gl.attachShader(handle,shader);
      gl.deleteShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(handle);
    if(!gl.getProgramParameter(handle,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(handle));
    gl.useProgram(handle);
    const loc=name=>gl.getUniformLocation(handle,name);
    ['image','mask','aux','atlas0','atlas1','atlas2'].forEach((name,i)=>gl.uniform1i(loc(name),i));
    return {handle,time:loc('time'),crop:loc('crop')};
  }
  function target() {
    const tex=gl.createTexture(),fb=gl.createFramebuffer();
    resources.push(()=>{gl.deleteFramebuffer(fb);gl.deleteTexture(tex)});
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    return {tex,fb};
  }
  const full=[target(),target()],half=[target(),target()];
  function resize(dst,w,h) {
    if(dst.w===w && dst.h===h) return;
    dst.w=w; dst.h=h;
    gl.bindTexture(gl.TEXTURE_2D,dst.tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,dst.tex,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Furina render target unavailable');
  }
  const num=x=>Number(x).toFixed(9);
  const vec=x=>'vec2('+x.split(' ').map(num).join(',')+')';
  const [spin,stream,rays,shine,ripple,halo,iris,...motion]=effects;
  const a=spin.values,b=stream.values,c=ripple.values,d=iris.values;
  const twirl=program(`
    vec2 center=${vec(a.center)},p=uv-center;
    p.x*=aspect;
    p=rotatePoint(p,${num(a.angle)});p.x*=${num(a.ratio)};
    float radius=length(p);
    float fade=1.-smoothstep(${num(a.size-a.feather)},${num(a.size+a.feather+.00001)},radius);
    float theta=sin(time*${num(a.speed)}+${num(a.phase)}*6.2831853)*${num(a.amount)};
    p=rotatePoint(p,theta*radius/${num(a.size)});
    p.x/=${num(a.ratio)};p=rotatePoint(p,-${num(a.angle)});p.x/=aspect;
    color=texture(image,mix(uv,p+center,fade));`);
  const water=program(`
    vec2 dir=(texture(mask,uv).rg-.498)*2.;
    float phase=texture(aux,uv*${num(b.phasescale)}).r;
    vec2 delta=dir*${num(b.strength)}*.1;
    float t=time*${num(b.speed)};
    vec4 flowing=mix(flow(uv,delta,t),flow(uv,delta,t+.25),smoothstep(.2,.8,phase));
    color=mix(texture(image,uv),flowing,length(dir));`);
  const waves=program(`
    vec2 k=vec2(aspect,${num(c.ratio)})*${num(c.scale)};
    float t=time*${num(c.animationspeed**2)};
    vec3 n1=texture(aux,(uv+t)*k).rgb*2.-1.;
    vec3 n2=texture(aux,(uv*1.333-t)*k).rgb*2.-1.;
    vec2 dir=normalize(vec3(n1.xy+n2.xy,n1.z)).xy;
    color=texture(image,uv+dir*${num(c.ripplestrength**2)}*texture(mask,uv).r);`);
  const combine=program(`vec4 light=texture(mask,uv);vec4 base=texture(image,uv);
    color=vec4(base.rgb+light.rgb*light.a,base.a);`);
  function lightPass(effect) {
    const [threshold,cast,blur]=effect.passes;
    const l=threshold.constantshadervalues,r=cast.constantshadervalues;
    const star=effect.type==='shine';
    const cutoff=program(`
      vec4 base=texture(image,uv);
      float t=time*${num(l.noisespeed)};
      vec2 q=(uv+t)*${num(l.noisescale)},q2=(vec2(-uv.x,uv.y)*.633+vec2(t,-t)*.5)*${num(l.noisescale)};
      float n=${effect.aux?'texture(aux,q).r*texture(aux,q2).r':star?'(1.-smoothstep(.0,.5,length(fract(q)-.5)))*(1.-smoothstep(.0,.5,length(fract(q2)-.5)))':'cloud(q*5.)*cloud(q2*5.)'};
      float alpha=${star?'n':`smoothstep(.5-${num(l.noisesmoothness)},.5+${num(l.noisesmoothness)},n)`};
      color=vec4(base.rgb*base.a,alpha)*step(${num(l.raythreshold)},dot(base.rgb,vec3(.11,.59,.3)))${effect.mask?'*texture(mask,uv).r':''};`);
    const samples=cast.combos?.SAMPLES===1?50:30;
    const project=program(star?`
      vec4 sum=vec4(0.);
      for(int j=0;j<4;j++){
        vec2 ray=rotatePoint(vec2(0.,${num(r.raylength*.5)}),${num(r.direction)}+time*${num(r.speed)}+float(j)*1.5707963);
        ray.y*=aspect;
        for(int i=0;i<8;i++){float f=float(i)/7.;sum+=texture(image,uv+ray*(1.-f))*f;}
      }
      color=sum*${num(r.rayintensity*3/8)};`:`
      vec2 ray=(${vec(r.center)}-uv)*${num(r.raylength)};
      vec4 sum=vec4(0.);
      for(int i=0;i<${samples};i++){
        float f=float(i)/${samples-1}.;
        sum+=texture(image,uv+ray*(1.-f))*f;
      }
      color=sum*${num(r.rayintensity*3/samples)};`);
    const radius=blur.combos?.KERNEL===0?6:3;
    const scale=blur.constantshadervalues.blurscale||blur.constantshadervalues.scale;
    const filters=['x','y'].map(axis=>program(`
      vec2 delta=${vec(scale)}/vec2(textureSize(image,0));delta.${axis}=0.;
      vec4 total=vec4(0.);float sum=0.;
      for(int i=-${radius};i<=${radius};i++){
        float w=exp(-float(i*i)/${num(radius*radius*.5)});
        total+=w*texture(image,uv+delta*float(i));sum+=w;
      }
      color=total/sum;`));
    return (src,dst)=>{
      pass(cutoff,half[0],src,maps[effect.mask],maps[effect.aux]);
      pass(project,half[1],half[0].tex);
      pass(filters[1],half[0],half[1].tex);
      pass(filters[0],half[1],half[0].tex);
      pass(combine,dst,src,half[1].tex);
    };
  }
  const first=lightPass(rays),glint=lightPass(shine),last=lightPass(halo);
  const offsets=motion.slice().reverse().map(({tile,mask,values})=>`{
    vec2 st=(clamp(p,.0003,.9997)+vec2(${tile%2}.,${Math.floor(tile/2)}.))*.5;
    vec2 dir=(texture(${mask.split('/').pop()},st).rg-.498)*2.;
    p+=dir*${num(values.strength**2)}*.996*sin(time*${num(values.speed)});
  }`).join('\n');
  const finish=program(`
    vec2 p=(vec2(uv.x,1.-uv.y)-.5)*crop+.5;
    ${offsets}
    float t=time*${num(d.speed)}+${num(d.phase)},k=floor(t);
    vec2 slow=sin(1.9*(k+vec2(0,1)));
    vec4 fast=sin(2.5*(k+vec4(0,0,1,1))+vec4(1,2,1,2));
    vec2 eye=mix(slow.xx+fast.xy,slow.yy+fast.zw,smoothstep(1.-${num(d.rough)},1.,.5-.5*cos(fract(t)*3.14159265)));
    eye+=vec2(sin(t),cos(t))*${num(d.noiseamount)};
    color=texture(image,p+eye*${vec(d.scale)}*.001*texture(mask,p).r);`);
  function particlePass({origin,scale,angles,instanceoverride:settings,preset}) {
    const [x,y]=origin.split(' ').map(Number);
    const size=Number(scale.split(' ')[0]);
    const spawn=preset.emitter[0];
    const trail=spawn.name==='boxrandom';
    const life=preset.initializer.find(item=>item.name==='lifetimerandom');
    const radius=preset.initializer.find(item=>item.name==='sizerandom');
    const rate=spawn.rate*settings.rate;
    const duration=(settings.lifetime||1)/settings.speed;
    const count=Math.min(Math.ceil(preset.maxcount*(settings.count||1)),Math.ceil(rate*life.max*duration));
    const position=trail?`
      vec2 spread=${vec(spawn.distancemax.split(' ').slice(0,2).join(' '))};
      vec2 p=(vec2(seed(id+7.),seed(id+8.))*2.-1.)*spread;
      p.x+=sin(age*5.+id)*mix(100.,150.,seed(id+2.));
      p.y+=age*1100.;
      float angle=${num(Number(angles.split(' ')[2]))};
      p=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
      opacity*=smoothstep(0.,.1,age)*(1.-age)*(.85+.15*sin(age*20.+id));
      width*=.07;`:`
      float angle=seed(id+4.)*6.283185;
      vec2 p=vec2(cos(angle),sin(angle))*sqrt(seed(id+3.))*${num(spawn.distancemax)};
      width*=1.-abs(age*2.-1.);`;
    const vs=`#version 300 es
      uniform float time;
      uniform vec2 crop;
      out vec2 uv;
      out float opacity;
      float seed(float n){return fract(sin(n*79.31+13.)*9123.81);}
      void main(){
        float now=time*${num(rate)};
        float id=floor(now)-float(gl_InstanceID);
        float age=(now-id)/(${num(rate*duration)}*mix(${num(life.min)},${num(life.max)},seed(id)));
        opacity=age<1.?${num(settings.alpha??1)}:0.;
        float width=mix(${num(radius.min)},${num(radius.max)},pow(seed(id+5.),${num(radius.exponent||1)}))*${num(settings.size)};
        ${position}
        uv=vec2(gl_VertexID & 1,gl_VertexID >> 1);
        vec2 pixel=vec2(${num(x)},${num(y)})+(p+(uv-.5)*width)*${num(size)};
        gl_Position=vec4((pixel/vec2(3840.,2160.)*2.-1.)/crop,0.,1.);
      }`;
    const shader=program(`
      vec2 q=(uv-.5)*2.;
      float falloff=exp(-dot(q,q)*${trail?'4.':'7.'});
      color=vec4(vec3(${settings.colorn.split(' ').map(num).join(',')})*opacity*falloff,0.);
    `,vs,'in float opacity;');
    return ()=>{
      gl.useProgram(shader.handle);
      gl.uniform1f(shader.time,seconds);
      const ratio=gl.drawingBufferWidth/gl.drawingBufferHeight*9/16;
      gl.uniform2f(shader.crop,Math.min(1,ratio),Math.min(1,1/ratio));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
    };
  }
  const particles=emitters.map(particlePass);
  let seconds=0;
  function pass(shader,dst,...inputs) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst?.fb??null);
    gl.viewport(0,0,dst?.w??gl.drawingBufferWidth,dst?.h??gl.drawingBufferHeight);
    gl.useProgram(shader.handle);
    inputs.forEach((input,i)=>{
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,input||art);
    });
    gl.uniform1f(shader.time,seconds);
    const ratio=gl.drawingBufferWidth/gl.drawingBufferHeight*9/16;
    gl.uniform2f(shader.crop,Math.min(1,ratio),Math.min(1,1/ratio));
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  return time=>{
    seconds=time;
    const height=Math.max(2,Math.min(2160,gl.drawingBufferHeight));
    const width=Math.round(height*16/9);
    gl.disable(gl.BLEND);
    try {
      for(const dst of full) resize(dst,width,height);
      for(const dst of half) resize(dst,width>>1,height>>1);
      pass(twirl,full[0],art);
      pass(water,full[1],full[0].tex,maps[stream.mask],maps[stream.aux]);
      first(full[1].tex,full[0]);
      glint(full[0].tex,full[1]);
      pass(waves,full[0],full[1].tex,maps[ripple.mask],maps[ripple.aux]);
      last(full[0].tex,full[1]);
      pass(finish,null,full[1].tex,maps[iris.mask],null,...[0,1,2].map(i=>maps['masks/atlas'+i]));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      for (const draw of particles) draw();
    } finally {
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.enable(gl.BLEND);
    }
  };
}
