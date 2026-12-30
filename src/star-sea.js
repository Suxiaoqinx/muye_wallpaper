export function createStarSea(staticMode, signal) {
  ﻿const sea = document.getElementById('firefly4');
  const surface = sea.querySelector('canvas');
  let requested = false;
  let refreshSea;
  const pointer = [0.5, 0.5];

  function syncSea() {
    if (staticMode.value) surface.hidden = true;
    if (!staticMode.value && !requested && !sea.hidden) {
      requested = true;
      const bundle = document.createElement('script');
      bundle.src = 'assets/star-sea.js';
      bundle.onerror = () => console.warn('星海动画资源未加载，使用静态底图');
      document.head.append(bundle);
    }
    refreshSea?.();
  }
  document.addEventListener('visibilitychange', syncSea, { signal });
  sea.addEventListener('pointermove', event => {
    if (staticMode.value || sea.classList.contains('paused')) return;
    pointer[0] = event.clientX / innerWidth;
    pointer[1] = 1 - event.clientY / innerHeight;
  });

  // The local bundle keeps texture uploads usable from file: without a server.
  async function mountStarSea(fragment, sources) {
    try {
      const gl = surface.getContext('webgl2', {antialias:false, alpha:false});
      if (!gl) throw Error('WebGL 2 unavailable');
      const program = gl.createProgram();
      function compile(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      compile(gl.VERTEX_SHADER, `#version 300 es
        uniform vec2 crop;
        out vec2 v_TexCoord;
        void main() {
          vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
          gl_Position = vec4(p, 0., 1.);
          v_TexCoord = .5 + p * vec2(.5, -.5) * crop;
        }`);
      compile(gl.FRAGMENT_SHADER, `#version 300 es
        precision highp float;
        out vec4 resultColor;
        #define frac fract
        #define texSample2D texture
        ${fragment.replace('varying vec2','in vec2').replace('gl_FragColor','resultColor')}`);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const uniform = name => gl.getUniformLocation(program,name);
      for (const [,name] of fragment.matchAll(/uniform float (g_\w+);/g)) gl.uniform1f(uniform(name),1);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      await Promise.all(sources.map(async (source,index) => {
        const image = new Image();
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
          image.src = source.startsWith('data:') ? source : 'data:image/png;base64,' + source;
        });
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.uniform1i(uniform('g_Texture'+index),index);
      }));
      if (gl.getError() !== gl.NO_ERROR) throw Error('Texture upload failed');
      const clock = uniform('g_Time'), eye = uniform('g_ParallaxPosition'), crop = uniform('crop');
      let elapsed = 0, last, frameId;
      function draw() {
        gl.uniform1f(clock,elapsed);
        gl.uniform2fv(eye,pointer);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
      function tick(now) {
        elapsed += Math.max(0,now-last)/1000;
        last = now;
        draw();
        frameId = requestAnimationFrame(tick);
      }
      refreshSea = () => {
        cancelAnimationFrame(frameId);
        if (signal.aborted || staticMode.value || sea.hidden || document.hidden || gl.isContextLost()) return;
        const scale = Math.min(devicePixelRatio,3840/innerWidth,2160/innerHeight);
        const width = Math.round(innerWidth*scale), height = Math.round(innerHeight*scale);
        if (surface.width !== width || surface.height !== height) {
          surface.width = width;
          surface.height = height;
        }
        gl.viewport(0,0,width,height);
        const ratio = innerWidth/innerHeight * 9/16;
        gl.uniform2f(crop,Math.min(1,ratio),Math.min(1,1/ratio));
        draw();
        surface.hidden = false;
        if (!sea.classList.contains('paused')) {
          last = performance.now();
          frameId = requestAnimationFrame(tick);
        }
      };
      surface.addEventListener('webglcontextlost', () => {
        cancelAnimationFrame(frameId);
        surface.hidden = true;
      });
      addEventListener('resize', refreshSea, { signal });
      refreshSea();
    } catch (error) {
      console.warn('星海动画不可用，使用静态底图', error);
    }
  }
  window.mountStarSea = mountStarSea
  signal.addEventListener('abort', () => refreshSea?.())
  return syncSea
}
