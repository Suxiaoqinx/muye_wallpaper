// MDLV0019 uses local, Y-up bone transforms. Skin from the bind pose before
// applying the layer's placement, keeping the original texture coordinates.
export function createPuppet(gl, model, layer, resources) {
  const {vertices, triangles, bones, clip, fps, frames} = model;
  const vao = gl.createVertexArray();
  const mesh = gl.createBuffer();
  const indices = gl.createBuffer();
  resources.push(() => {
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(mesh);
    gl.deleteBuffer(indices);
  });
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  const data = new Float32Array(vertices.length * 4);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const bind = [];
  for (const {parent, bind: matrix} of bones) {
    const local = new DOMMatrix(matrix);
    bind.push(parent < 0 ? local : bind[parent].multiply(local));
  }
  const inverse = bind.map(matrix => matrix.inverse());
  return seconds => {
    const frame = (seconds * fps * clip.rate) % frames;
    const index = Math.floor(frame);
    const world = [];
    const pose = bones.map(({parent, keys}, i) => {
      const [x,y,angle,sx,sy] = keys[index].map((value,j) =>
        value + (keys[index+1][j] - value) * (frame-index));
      const c = Math.cos(angle), s = Math.sin(angle);
      const local = new DOMMatrix([c*sx,s*sx,-s*sy,c*sy,x,y]);
      world.push(parent < 0 ? local : world[parent].multiply(local));
      return world[i].multiply(inverse[i]);
    });
    let offset = 0;
    for (const [x,y,u,v,weights] of vertices) {
      let px = 0, py = 0;
      for (const [bone,weight] of weights) {
        const m = pose[bone];
        px += weight*(m.a*x + m.c*y + m.e);
        py += weight*(m.b*x + m.d*y + m.f);
      }
      data[offset++] = px / layer.w;
      data[offset++] = -py / layer.h;
      data[offset++] = u;
      data[offset++] = v;
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  };
}
