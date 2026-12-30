// Composite the particle planes at their original positions in the layer stack.
export function createVoyage(gl, draws, parts, emitters, images, upload, resources, cursor) {
  const sheet = document.createElement('canvas');
  sheet.width = 1280;
  sheet.height = 720;
  const ctx = sheet.getContext('2d');
  const program = gl.createProgram();
  resources.push(() => gl.deleteProgram(program));
  const vertex = `#version 300 es
    out vec2 uv;
    uniform vec2 scale;
    void main(){
      uv=vec2(gl_VertexID&1,gl_VertexID>>1);
      gl_Position=vec4((uv-.5)*scale*vec2(2,-2),0,1);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D pixels;
    out vec4 result;
    void main(){vec4 c=texture(pixels,uv);result=vec4(c.rgb*c.a,c.a);}`;
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  const scale=gl.getUniformLocation(program,'scale');
  const tex=upload(sheet,false);
  function particles(id) {
    const {initializer,settings,maxcount,emitter}=emitters[id];
    const [life,size]=initializer;
    const count=Math.min(maxcount*(settings.count||1),Math.ceil(emitter.rate*(settings.rate||1)*life.max));
    return Array.from({length:count},()=>({x:Math.random(),y:Math.random(),phase:Math.random(),
      life:life.min+(life.max-life.min)*Math.random(),
      size:(size.min+(size.max-size.min)*Math.random()**(size.exponent||1))*(settings.size||1)}));
  }
  const petals=particles(206), stars=particles(188);
  const shards=[366,369].flatMap(id=>{
    const {settings,initializer,operator}=emitters[id];
    const fade=operator.find(op=>op.name==='alphafade');
    const sprite=document.createElement('canvas');
    sprite.width=images.shard.width;
    sprite.height=images.shard.height;
    const brush=sprite.getContext('2d');
    brush.drawImage(images.shard,0,0);
    const pixels=brush.getImageData(0,0,sprite.width,sprite.height);
    const tint=settings.colorn.split(' ').map(Number);
    for(let i=0;i<pixels.data.length;i+=4){
      for(let c=0;c<3;c++) pixels.data[i+c]*=tint[c]*5;
    }
    brush.putImageData(pixels,0,0);
    const velocity=initializer.find(item=>item.name==='angularvelocityrandom');
    const min=Number(velocity.min.split(' ')[2]),max=Number(velocity.max.split(' ')[2]);
    return particles(id).map(p=>({...p,sprite,fade,alpha:settings.alpha,spin:min+Math.random()*(max-min)}));
  });
  const trail=[];
  let lastX=0,lastY=0;
  function overlay(paint,t) {
    const ratio=gl.drawingBufferWidth/gl.drawingBufferHeight*9/16;
    ctx.clearRect(0,0,sheet.width,sheet.height);
    ctx.save();ctx.scale(1/3,1/3);
    const additive = paint === sky || paint === foreground;
    if (additive) ctx.globalCompositeOperation='lighter';
    paint(t,Math.min(1,ratio),Math.min(1,1/ratio));
    ctx.restore();
    gl.useProgram(program);
    gl.uniform2f(scale,Math.max(1,1/ratio),Math.max(1,ratio));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
    // Black is neutral for the original particle materials, including overlapping sprites.
    if (additive) gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if (additive) gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  function academy(t) {
    ctx.beginPath();ctx.rect(0,0,2200,2160);ctx.clip();
    for(let i=0;i<4;i++) {
      const x=500+i*420+100*Math.sin(t*.22+i);
      const light=ctx.createLinearGradient(x,0,x+350,185);
      light.addColorStop(0,'#ffe5ae00');light.addColorStop(.45,'#ffe5ae25');light.addColorStop(1,'#ffe5ae00');
      ctx.fillStyle=light;ctx.fillRect(0,0,2200,2160);
    }
    for(const p of petals){
      const age=(p.phase+t/p.life)%1;
      ctx.save();ctx.translate(p.x*1870+320-500*age+60*Math.sin(t+p.y*10),age*2260-50);
      ctx.rotate(t+p.phase*12);ctx.globalAlpha=.85*Math.sin(Math.PI*age);
      ctx.fillStyle='#ead5ff';ctx.beginPath();ctx.ellipse(0,0,p.size*.55,p.size*(.18+.1*Math.sin(t*2+p.x)),0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }
  function sky(t) {
    const [x,y]=emitters[457].origin;
    ctx.save();ctx.translate(x,2160-y);ctx.rotate(-t*.1);ctx.globalAlpha=.3;
    ctx.drawImage(images.flare,-260,-260,520,520);ctx.restore();
    ctx.globalAlpha=.28;
    for(let i=0;i<12;i++)for(let j=0;j<16;j++){
      const cell=(i*17+j+Math.floor(t*4))%64;
      ctx.drawImage(images.digits,cell%8*64,Math.floor(cell/8)*64,64,64,
        1870+i*19,(j*26+t*115+i*233)%2160,18,24);
    }
    for(const p of stars){
      const a=(p.phase+t/p.life)%1;
      ctx.save();ctx.translate(1930+p.x*1380+a*990,p.y*1600+a*1060);ctx.rotate(.86);
      ctx.globalAlpha=.85*Math.sin(a*Math.PI);
      const streak=ctx.createLinearGradient(-250,0,0,0);streak.addColorStop(0,'#ff4dff00');streak.addColorStop(1,'#ffdcff');
      ctx.fillStyle=streak;ctx.fillRect(-250,0,250,p.size*.42);ctx.restore();
    }
  }
  function foreground(t,cx,cy) {
    for(const p of shards){
      const a=(p.phase+t/p.life)%1;
      ctx.save();ctx.translate(1880+p.x*490+140*Math.sin(t*.4+p.y*8),2200-a*2300);ctx.rotate(a*p.life*p.spin+p.x*2*Math.PI);
      ctx.globalAlpha=p.alpha*Math.min(1,a/p.fade.fadeintime,(1-a)/(1-p.fade.fadeouttime));
      const w=p.size*.40807;
      ctx.drawImage(p.sprite,-w/2,-w/2,w,w);ctx.restore();
    }
    const x=1920*(1+cursor[0]*cx),y=1080*(1+cursor[1]*cy);
    if(x!==lastX||y!==lastY){if(lastX)trail.push({x,y,t});lastX=x;lastY=y;}
    while(trail.length&&t-trail[0].t>1.46)trail.shift();
    ctx.lineCap='round';ctx.strokeStyle='#9836ff';ctx.shadowColor='#bf82ff';ctx.shadowBlur=10;
    for(let i=1;i<trail.length;i++){
      const p=trail[i],prev=trail[i-1];if(p.t-prev.t>.15)continue;
      ctx.globalAlpha=.65*(1-(t-p.t)/1.46);ctx.lineWidth=14*ctx.globalAlpha;
      ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(p.x,p.y);ctx.stroke();
    }
  }
  function clock() {
    const now=new Date(),stamp=now.toTimeString();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 106px monospace';
    ctx.fillStyle='#ffe1a3';ctx.fillText(stamp.slice(0,2),769,1755);
    ctx.fillStyle='#ffa0a7';ctx.fillText(stamp.slice(3,5),900,1761);
    ctx.textAlign='right';ctx.font='bold 36px sans-serif';ctx.fillText(now.toLocaleDateString('en-US',{weekday:'long'}).toUpperCase(),669,1733);
    ctx.fillStyle='#ffe1a3';ctx.font='26px sans-serif';ctx.fillText(now.toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'}).toUpperCase(),664,1780);
  }
  return draws.flatMap((draw,i)=>{
    const paint=({233:academy,59:sky,99:foreground})[parts[i].id];
    if (paint===foreground) return [draw,t=>overlay(foreground,t),t=>overlay(clock,t)];
    return paint?[draw,t=>overlay(paint,t)]:[draw];
  });
}
