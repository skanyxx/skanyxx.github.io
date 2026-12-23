// Small WebGL helpers that never make the page wait.

export const wait = ms => new Promise(resolve => { setTimeout(resolve, ms); });

/** Hands all programs to the driver at once and asks for the result only when it says it is done. */
export const buildPrograms = async (gl, sources) => {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const built = Object.entries(sources).map(([name, { vertex, fragment, attributes = [] }]) => {
    const id = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      return shader;
    });
    attributes.forEach((attribute, i) => gl.bindAttribLocation(id, i, attribute));
    gl.linkProgram(id);
    return { name, id, shaders };
  });

  const programs = {};
  for (const { name, id, shaders } of built) {
    while (parallel && !gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR)) await wait(20);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
      throw new Error(`${name}: ${shaders.map(shader => gl.getShaderInfoLog(shader)).join(' ')}${gl.getProgramInfoLog(id)}`);
    }
    const uniforms = {};
    for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
      const uniform = gl.getActiveUniform(id, i).name;
      uniforms[uniform.replace('[0]', '')] = gl.getUniformLocation(id, uniform);
    }
    programs[name] = { id, uniforms };
    await wait(0);
  }
  return programs;
};

/** Points with two vec4 per star. */
export const makePoints = (gl, data) => {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
  }
  return { array, count: data.length / 8 };
};

export const makeTexture = (gl, unit, filter, wrap) => {
  const id = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, id);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return id;
};
