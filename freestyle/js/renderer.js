// Draws instanced meshes with WebGL 2: soft sun shadows, light that is blocked from above for
// ambient occlusion, and a studio of soft boxes reflected in enamel and steel. No libraries.
(() => {
  'use strict';
  const { LIVE } = window;
  const FLOATS = 12; // per instance: x y z yaw, scale x y z, pitch, colour, effect (1 plaster, below 0 glowing)
  const VERTEX = 24;

  const SCENE_V = `#version 300 es
  precision highp float;
  uniform mat4 uView;
  in vec3 aPos; in vec3 aNormal; in vec4 aColour; in vec2 aUV;
  in vec4 iPlace; in vec4 iShape; in vec4 iTint;
  out vec3 vPos, vNormal, vCol, vLocal; out vec2 vUV; flat out float vMat, vEffect;
  vec3 turn(vec3 p) {
    float cp = cos(iShape.w), sp = sin(iShape.w), cy = cos(iPlace.w), sy = sin(iPlace.w);
    p.yz = vec2(p.y * cp - p.z * sp, p.y * sp + p.z * cp);
    return vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  }
  void main() {
    float mat = floor(aColour.a * 255.0 + 0.5);
    vec3 colour = aColour.rgb;
    if (mat > 15.5) { mat -= 16.0; colour *= iTint.rgb; }
    vMat = mat; vEffect = iTint.a; vUV = aUV; vLocal = aPos;
    vCol = pow(colour, vec3(2.2));
    vPos = turn(aPos * iShape.xyz) + iPlace.xyz;
    vNormal = turn(aNormal / iShape.xyz);
    gl_Position = uView * vec4(vPos, 1.0);
  }`;

  const SCENE_F = `#version 300 es
  precision highp float;
  precision highp sampler2DShadow;
  uniform mat4 uSunView, uTopView;
  uniform vec3 uEye, uSun, uGround;
  uniform vec4 uFit; // sun texel, sun blur, sky reach, all in world units, and the number of samples
  uniform float uPulse, uGrain;
  uniform sampler2DShadow uSunMap, uTopMap;
  uniform sampler2D uPrint;
  in vec3 vPos, vNormal, vCol, vLocal; in vec2 vUV; flat in float vMat, vEffect;
  out vec4 oCol;
  const vec2 DISK[16] = vec2[](vec2(-0.94,-0.40), vec2(0.95,-0.17), vec2(-0.09,-0.93), vec2(0.34,0.29), vec2(-0.92,0.46), vec2(-0.82,-0.88) * 0.8, vec2(-0.38,0.28), vec2(0.97,0.76) * 0.8, vec2(0.44,-0.98) * 0.9, vec2(0.54,-0.47), vec2(-0.26,-0.42), vec2(0.79,0.19), vec2(-0.24,0.99), vec2(-0.81,0.91) * 0.8, vec2(0.20,0.79), vec2(0.14,-0.14));

  float sunlight(vec3 p, vec3 n) {
    vec3 c = (uSunView * vec4(p + n * uFit.x * 2.2, 1.0)).xyz * 0.5 + 0.5;
    if (any(lessThan(c, vec3(0.0))) || any(greaterThan(c, vec3(1.0)))) return 1.0;
    float t = 1.0 / float(textureSize(uSunMap, 0).x);
    float blur = uFit.y / uFit.x * t, sum = 0.0;
    int count = int(uFit.w);
    for (int i = 0; i < count; i++) sum += texture(uSunMap, vec3(c.xy + DISK[i] * blur, c.z - 0.0006));
    float edge = smoothstep(0.5, 0.46, max(abs(c.x - 0.5), abs(c.y - 0.5)));
    return mix(1.0, sum / float(count), edge);
  }
  // How much sky a point sees: look for things standing higher, in rings around it.
  float skylight(vec3 p, vec3 n) {
    vec3 q = p + n * uFit.z * 0.12;
    vec4 c = uTopView * vec4(q, 1.0);
    if (any(greaterThan(abs(c.xyz), vec3(1.0)))) return 1.0;
    float rise = length(vec3(uTopView[0][2], uTopView[1][2], uTopView[2][2]));
    float reach = length(vec3(uTopView[0][0], uTopView[1][0], uTopView[2][0]));
    float seen = 0.0, total = 0.0;
    int count = int(uFit.w);
    for (int i = 0; i < count; i++) {
      float ring = 0.25 + 0.75 * float(i) / float(count);
      vec2 d = normalize(DISK[i]) * uFit.z * ring;
      float high = uFit.z * ring * 0.42;
      float weight = 1.35 - ring;
      seen += weight * texture(uTopMap, vec3((c.xy + d * reach) * 0.5 + 0.5, (c.z - high * rise) * 0.5 + 0.5));
      total += weight;
    }
    return seen / total;
  }
  float panel(vec2 q, vec2 centre, vec2 half_, float soft) {
    vec2 d = abs(q - centre) / half_;
    return smoothstep(1.0 + soft, 1.0 - soft, d.x) * smoothstep(1.0 + soft, 1.0 - soft, d.y);
  }
  vec3 studio(vec3 r, float rough) {
    vec3 c = mix(uGround * 0.8, vec3(0.80, 0.82, 0.86), smoothstep(-0.12, 0.35, r.y));
    c = mix(c, vec3(0.66, 0.70, 0.76), smoothstep(0.45, 1.0, r.y));
    if (r.y > 0.02) {
      vec2 q = r.xz / r.y;
      c += vec3(1.0, 0.97, 0.92) * 2.6 * panel(q, vec2(-0.75, 0.25), vec2(0.42, 0.75), 0.08 + rough);
      c += vec3(0.92, 0.97, 1.0) * 1.3 * panel(q, vec2(1.35, -0.9), vec2(0.35, 1.3), 0.12 + rough);
    }
    return c;
  }
  float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 view = normalize(uEye - vPos);
    vec3 base = vCol;
    float mat = vMat;
    if (mat > 7.5) { vec4 ink = texture(uPrint, vUV); base = mix(base, pow(ink.rgb, vec3(2.2)), ink.a); mat = 3.0; }
    if (mat > 6.5) {
      // The counter: pale stone with a few chips in it.
      vec2 g = vPos.xz * 0.9;
      vec2 cell = floor(g);
      float pick = grain(cell), turn = grain(cell + 11.0) * 6.28;
      vec2 off = fract(g) - 0.5 + (vec2(grain(cell + 3.1), grain(cell + 7.7)) - 0.5) * 0.35;
      off = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * off;
      float size = 0.10 + 0.16 * grain(cell + 5.3);
      float chip = smoothstep(size, size - 0.05, max(abs(off.x) * 1.5 + abs(off.y) * 0.4, abs(off.y) + abs(off.x) * 0.3)) * step(0.45, pick) * uGrain;
      vec3 stone = pick > 0.9 ? vec3(0.34, 0.10, 0.25) : pick > 0.76 ? vec3(0.45, 0.70, 0.60) : vec3(1.0);
      base = mix(base, stone, chip * 0.5);
    }
    float planned = clamp(vEffect, 0.0, 1.0);
    float glow = max(-vEffect, 0.0);
    // Goods that are planned but not here yet are shown as plaster models.
    base = mix(base, vec3(dot(base, vec3(0.3, 0.5, 0.2))) * 0.25 + vec3(0.66, 0.66, 0.68), planned * 0.86);

    float sun = max(dot(n, uSun), 0.0);
    if (sun > 0.0) sun *= sunlight(vPos, n);
    float sky = skylight(vPos, n);
    float up = n.y * 0.5 + 0.5;
    vec3 ambient = mix(uGround * 0.40, vec3(0.45, 0.48, 0.55), up) * mix(vec3(0.24, 0.16, 0.28), vec3(1.0), sky);
    vec3 light = ambient + vec3(1.0, 0.93, 0.82) * 1.12 * sun;
    vec3 col = base * light;

    float shine = 0.0, rough = 0.5;
    if (planned > 0.5) { shine = 0.02; }
    else if (mat < 0.5) { shine = 0.012; }
    else if (mat < 1.5) { shine = 0.05; rough = 0.03; }
    else if (mat < 2.5) {
      vec3 bent = normalize(n + vec3(0.0, (grain(vec2(vLocal.x * 3.0, vLocal.y * 190.0)) - 0.5) * 0.10 * uGrain, 0.0));
      vec3 r = reflect(-view, bent);
      col = base * (studio(r, 0.5) * mix(0.45, 1.0, sky) * 0.85 + 0.25 * sun);
    }
    else if (mat < 3.5) { shine = 0.035; rough = 0.25; }
    else if (mat < 4.5) { col = base * mix(0.9, 1.7, uPulse); }
    else if (mat < 5.5) { shine = 0.08; rough = 0.04; }
    if (shine > 0.0) {
      vec3 r = reflect(-view, n);
      float f = shine + (1.0 - shine) * pow(1.0 - max(dot(n, view), 0.0), 5.0) * (mat < 0.5 ? 0.12 : 0.7);
      col += studio(r, rough) * f * mix(0.35, 1.0, sky);
      col += vec3(1.0, 0.95, 0.88) * pow(max(dot(normalize(uSun + view), n), 0.0), mix(420.0, 40.0, rough * 2.0)) * shine * 16.0 * sun * (1.0 - rough);
    }
    col += glow * vec3(1.0, 0.35, 0.18) * (0.25 + 0.35 * uPulse);
    if (vMat > 6.5 && vMat < 7.5) col *= mix(1.0, 0.86, smoothstep(55.0, 130.0, length(vPos.xz - vec2(48.0, 36.0))));
    // One window lights the counter from the back left.
    col *= mix(0.80, 1.07, smoothstep(100.0, 8.0, distance(vPos.xz, vec2(26.0, 16.0))));
    vec3 high = 0.72 + 0.28 * (1.0 - exp(-(col - 0.72) / 0.28));
    col = mix(col, high, step(0.72, col));
    oCol = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
  }`;

  const DEPTH_V = SCENE_V.replace(/out vec3[^\n]*\n/, '').replace(/float mat =[\s\S]*?vCol = [^\n]*\n/, '')
    .replace('vPos = turn', 'vec3 p = turn').replace(/vNormal = [^\n]*\n/, '').replace('vec4(vPos, 1.0)', 'vec4(p, 1.0)');
  const DEPTH_F = `#version 300 es
  precision highp float; void main() {}`;

  const SUN = (() => { const v = [-0.66, 0.80, 0.40]; const l = Math.hypot(...v); return v.map((k) => k / l); })();

  let gl = null;
  let canvas;
  let scene;
  let depth;
  let maps;
  let print = null;
  let batches = new Map();
  let stats = { draws: 0, triangles: 0 };

  function program(vertex, fragment) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, text]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    ['aPos', 'aNormal', 'aColour', 'aUV', 'iPlace', 'iShape', 'iTint'].forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i += 1) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  }

  function shadowMap(size) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    return { texture, frame, size };
  }

  function start(target) {
    canvas = target;
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'default' });
    if (!gl) return false;
    scene = program(SCENE_V, SCENE_F);
    depth = program(DEPTH_V, DEPTH_F);
    maps = null;
    print = null;
    batches = new Map();
    return true;
  }

  // casts: 'always', 'never', or 'afar' for scenery whose shadows don't matter inside the warehouse.
  function mesh(name, shape, casts = 'always') {
    const count = shape.pos.length / 3;
    const bytes = new ArrayBuffer(count * VERTEX);
    const view = new DataView(bytes);
    for (let i = 0; i < count; i += 1) {
      const o = i * VERTEX;
      for (let k = 0; k < 3; k += 1) {
        view.setFloat32(o + k * 4, shape.pos[i * 3 + k], true);
        view.setInt8(o + 12 + k, Math.round(shape.nor[i * 3 + k] * 127));
      }
      for (let k = 0; k < 4; k += 1) view.setUint8(o + 16 + k, shape.col[i * 4 + k]);
      for (let k = 0; k < 2; k += 1) view.setUint16(o + 20 + k * 2, Math.round(shape.uv[i * 2 + k] * 65535), true);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
    [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 2, gl.UNSIGNED_SHORT, true, 20]].forEach(([i, size, type, norm, offset]) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, type, norm, VERTEX, offset);
    });
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [4, 5, 6].forEach((i, k) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, k * 16);
      gl.vertexAttribDivisor(i, 1);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(shape.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    batches.set(name, { vao, buffer, indices: shape.idx.length, count: 0, room: 0, casts });
  }

  function printSheet(image) {
    print = print || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, print);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }

  // `lists` maps mesh names to flat arrays of instances.
  function upload(lists) {
    batches.forEach((batch, name) => {
      const list = lists.get(name);
      batch.count = list ? list.length / FLOATS : 0;
      if (!batch.count) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, batch.buffer);
      if (batch.room < list.length) { batch.room = Math.ceil(list.length * 1.4); gl.bufferData(gl.ARRAY_BUFFER, batch.room * 4, gl.DYNAMIC_DRAW); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list));
    });
  }

  // A square box of light around the view, snapped to whole texels so shadows don't crawl.
  function boxView(dir, centre, reach, size) {
    const f = dir.map((v) => -v);
    const side = Math.abs(dir[1]) > 0.99 ? [1, 0, 0] : (() => { const l = Math.hypot(dir[0], dir[2]); return [dir[2] / l, 0, -dir[0] / l]; })();
    const up = [side[1] * f[2] - side[2] * f[1], side[2] * f[0] - side[0] * f[2], side[0] * f[1] - side[1] * f[0]];
    const texel = (reach * 2) / size;
    const dot = (a) => a[0] * centre[0] + a[1] * centre[1] + a[2] * centre[2];
    const deep = reach + 14;
    const [ox, oy] = [side, up].map((axis) => Math.round(dot(axis) / texel) * texel);
    const m = new Float32Array(16);
    for (let i = 0; i < 3; i += 1) { m[i * 4] = side[i] / reach; m[i * 4 + 1] = up[i] / reach; m[i * 4 + 2] = f[i] / deep; }
    m[12] = -ox / reach; m[13] = -oy / reach; m[14] = -dot(f) / deep; m[15] = 1;
    return m;
  }

  function drawAll(shadows, inside) {
    batches.forEach((batch) => {
      if (!batch.count || (shadows && (batch.casts === 'never' || (inside && batch.casts === 'afar')))) return;
      gl.bindVertexArray(batch.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, batch.indices, gl.UNSIGNED_INT, 0, batch.count);
      stats.draws += 1;
      stats.triangles += (batch.indices / 3) * batch.count;
    });
  }

  let views = null;
  // `still` means nothing that throws a shadow has moved since the last frame.
  function render(cam, { quality, pulse, still, ground, clear }) {
    stats = { draws: 0, triangles: 0 };
    if (!maps || maps.size !== quality.shadow) {
      if (maps) [maps.sun, maps.top].forEach((m) => { gl.deleteTexture(m.texture); gl.deleteFramebuffer(m.frame); });
      maps = { size: quality.shadow, sun: shadowMap(quality.shadow), top: shadowMap(quality.shadow / 2) };
      views = null;
    }
    const step = 1.12;
    const reach = Math.min(66, step ** Math.ceil(Math.log(cam.reach) / Math.log(step)));
    const key = [reach, ...cam.target.map((v) => Math.round(v / reach / 0.02))].join();
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    if (!views || !still || views.key !== key) {
      views = { key, reach, sun: boxView(SUN, cam.target, reach, maps.size), top: boxView([0, 1, 0], cam.target, reach, maps.size / 2) };
      gl.useProgram(depth.p);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      [[maps.sun, views.sun], [maps.top, views.top]].forEach(([map, matrix]) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, map.frame);
        gl.viewport(0, 0, map.size, map.size);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(depth.at.uView, false, matrix);
        drawAll(true, reach < 6);
      });
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...clear, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(scene.p);
    const { at } = scene;
    gl.uniformMatrix4fv(at.uView, false, cam.matrix);
    gl.uniformMatrix4fv(at.uSunView, false, views.sun);
    gl.uniformMatrix4fv(at.uTopView, false, views.top);
    gl.uniform3fv(at.uEye, cam.eye);
    gl.uniform3fv(at.uSun, SUN);
    gl.uniform3fv(at.uGround, ground);
    const texel = (views.reach * 2) / maps.size;
    gl.uniform4f(at.uFit, texel, Math.max(texel * 1.6, views.reach * 0.0045), views.reach * 0.055, quality.samples);
    gl.uniform1f(at.uPulse, pulse);
    gl.uniform1f(at.uGrain, Math.min(1, cam.pixels / 9));
    [[maps.sun.texture, 'uSunMap'], [maps.top.texture, 'uTopMap'], [print, 'uPrint']].forEach(([texture, name], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(at[name], i);
    });
    gl.activeTexture(gl.TEXTURE0);
    drawAll(false, false);
    gl.bindVertexArray(null);
  }

  LIVE.renderer = { FLOATS, start, mesh, printSheet, upload, render, stats: () => stats };
})();
