import {fullscreenVertex, fragmentFor, particleVertex, particleFragment} from './shaders.js';

const contextOptions = {alpha:false, antialias:false, depth:false, stencil:false, preserveDrawingBuffer:false};

function makeProgram(gl, vertex, fragment) {
  const shaders = [];
  const program = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const uniforms = Object.fromEntries(
      ['resolution','origin','pointer','influence','time','param','tint','mode','pixelRatio'].map(name => [name,gl.getUniformLocation(program,name)])
    );
    return {program,uniforms};
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  } finally {
    shaders.forEach(shader => gl.deleteShader(shader));
  }
}

const particleModes = ['torus','mobius','lissajous'];

export function createGLRenderer(canvas) {
  const gl = canvas.getContext('webgl2',contextOptions);
  if (!gl) return null;
  const cache = new Map();
  const limits = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const vao = gl.createVertexArray();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : '';
  const software = /SwiftShader|llvmpipe|software|Microsoft Basic/i.test(gpu);
  let points, origin = [0,0], ratio = 1, tint = [0,0,0], currentId;
  gl.bindVertexArray(vao);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);

  function scene(id) {
    if (cache.has(id)) {
      const result = cache.get(id);
      cache.delete(id);
      cache.set(id,result);
      return result;
    }
    const result = makeProgram(gl,fullscreenVertex,fragmentFor(id));
    cache.set(id,result);
    if (cache.size > 6) {
      const oldest = cache.keys().next().value;
      gl.deleteProgram(cache.get(oldest).program);
      cache.delete(oldest);
    }
    return result;
  }

  function setUniforms(pass,time,params,pointer,active) {
    gl.useProgram(pass.program);
    const u = pass.uniforms;
    gl.uniform2f(u.resolution,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.uniform2fv(u.pointer,pointer);
    gl.uniform2fv(u.origin,origin);
    gl.uniform1f(u.influence,active);
    gl.uniform1f(u.time,time);
    gl.uniform2f(u.param,params[0],params[1]);
    gl.uniform3fv(u.tint,tint);
    return u;
  }

  return {
    label:'WEBGL2',
    software,
    resize(w,h,cssHeight,nextOrigin) {
      origin = nextOrigin;
      const fit = Math.min(1,limits[0]/w,limits[1]/h);
      canvas.width = Math.max(1,Math.floor(w*fit));
      canvas.height = Math.max(1,Math.floor(h*fit));
      ratio = canvas.height / cssHeight;
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    },
    draw(exhibit,time,params,pointer,active) {
      if (gl.isContextLost()) return;
      if (currentId !== exhibit.id) {
        const color = parseInt(exhibit.color.slice(1),16);
        tint = [color >> 16,(color >> 8) & 255,color & 255].map(n => n / 255);
        currentId = exhibit.id;
      }
      gl.disable(gl.BLEND);
      setUniforms(scene(exhibit.id),time,params,pointer,active);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (exhibit.particles) {
        points ??= makeProgram(gl,particleVertex,particleFragment);
        const u = setUniforms(points,time,params,pointer,active);
        const mode = particleModes.indexOf(exhibit.particles);
        gl.uniform1i(u.mode,mode);
        gl.uniform1f(u.pixelRatio,Math.max(.7,ratio));
        gl.enable(gl.BLEND);
        const density = mode === 0 ? 13000 + params[1] * 45000 : mode === 1 ? 24500 : 14000;
        const pointBudget = Math.min(1,Math.max(.32,Math.sqrt(ratio) * ratio));
        const softwareBudget = software ? Math.min(1,.56 + .44 * ratio) : 1;
        gl.drawArrays(gl.POINTS,0,Math.round(density * pointBudget * softwareBudget));
      }
    },
    dispose() {
      cache.forEach(({program}) => gl.deleteProgram(program));
      if (points) gl.deleteProgram(points.program);
      gl.deleteVertexArray(vao);
    }
  };
}
