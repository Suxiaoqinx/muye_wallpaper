// Render the original tavern passes in scene space, including their local clock and hit regions.
export function createVesper(gl, layers, images, upload, cursor, resources) {
  const textures = Object.fromEntries(Object.entries(images).map(([name,image]) =>
    [name, upload(image, name === 'vesper/noise')]));
  const vertex = `#version 300 es
    uniform vec4 rect;
    out vec2 v_TexCoord;
    void main(){
      v_TexCoord = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      gl_Position = vec4(rect.xy + (v_TexCoord-.5)*rect.zw*vec2(1,-1),0.,1.);
    }`;
  const programs = new Map();
  function compile(layer) {
    if (programs.has(layer.type)) return programs.get(layer.type);
    const program = gl.createProgram();
    resources.push(()=>gl.deleteProgram(program));
    const fragment = `#version 300 es
      precision highp float;
      #define frac fract
      #define texSample2D texture
      out vec4 result;
    ` + layer.shader.replace(/^\s*#if\s+.*HLSL.*$/gm,'#if 0').replace('#include "common.h"','').replace('varying vec2','in vec2').replaceAll('gl_FragColor','result');
    for (const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(layer.type+': '+gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    const uniforms = {};
    for (let i=0; i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS); i++) {
      const {name}=gl.getActiveUniform(program,i);
      uniforms[name]=gl.getUniformLocation(program,name);
    }
    const compiled={program,uniforms};
    programs.set(layer.type,compiled);
    return compiled;
  }
  const passes=layers.map(layer=>({...layer,...compile(layer)}));
  function hover(cx,cy,rx,ry) {
    let coverage=0,energy=0;
    return (x,y,dt)=>{
      const a=Math.min(1,Math.max(0,(1-((x-cx)/rx)**2-((y-cy)/ry)**2)*1.46));
      const goal=a*a*(3-2*a);
      coverage+=(goal-coverage)*(1-Math.exp(-dt*(goal>coverage?11:3.4)));
      energy+=(coverage-energy)*(1-Math.exp(-dt*10));
      return energy;
    };
  }
  const bell=hover(2361,1339,128,122),glass=hover(1923,730,177,111);
  let last=0,px=0,py=0;
  return seconds=>{
    const dt=Math.min(.08,seconds-last);
    last=seconds;
    const scale=Math.max(gl.drawingBufferWidth/3840,gl.drawingBufferHeight/2160);
    const width=gl.drawingBufferWidth/scale,height=gl.drawingBufferHeight/scale;
    const dx=cursor[0]*width/3840,dy=-cursor[1]*height/2160;
    const x=1920*(dx+1),y=1080*(dy+1);
    const distance=Math.max(1,Math.hypot(dx,dy));
    px+=(8*dx/distance-px)*(1-Math.exp(-4.6*dt));
    py+=(8*dy/distance-py)*(1-Math.exp(-4.6*dt));
    const now=new Date();
    const cycles=(now.getTime()-947182440000)/(86400000*29.53058867);
    const values={bell:bell(x,y,dt),glass:glass(x,y,dt),music:0,
      calendar:now.getDay()*10000+(now.getMonth()+1)*100+now.getDate(),phase:cycles-Math.floor(cycles)};
    const daytime=(now.getHours()*3600+now.getMinutes()*60+now.getSeconds()+now.getMilliseconds()/1000)/86400;
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for (const layer of passes) {
      const {program,uniforms:u,origin,size}=layer;
      gl.useProgram(program);
      const dial=layer.type==='vesper_time';
      gl.uniform4f(u.rect,2*(origin[0]-1920+(dial?px:0))/width,2*(origin[1]-1080+(dial?py:0))/height,2*size[0]/width,2*size[1]/height);
      if(u.g_Time) gl.uniform1f(u.g_Time,seconds);
      if(u.g_Daytime) gl.uniform1f(u.g_Daytime,daytime);
      if(u.g_PointerPosition) gl.uniform2f(u.g_PointerPosition,x/3840,y/2160);
      for(const [name,location] of Object.entries(u)) {
        if(!name.startsWith('u_'))continue;
        const key=({u_Brightness:'ink',u_Intensity:'embers',u_Seconds:'orbit'})[name] || name.slice(2).toLowerCase();
        gl.uniform1f(location,values[key]??layer.values[key]);
      }
      layer.textures.forEach((name,i)=>{
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D,textures[name]);
        gl.uniform1i(u['g_Texture'+i]??null,i);
      });
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  };
}
