// One camera for the map, the warehouse and every label. x runs right, y up and z towards the viewer.
(() => {
  'use strict';
  const { LIVE } = window;
  const { clamp } = LIVE.math;
  const LENS = 1 / Math.tan((26 * Math.PI) / 360); // a long lens, so the model looks small

  const cam = {
    x: 48, y: 0, z: 36, dist: 150, yaw: 0, pitch: 0.9,
    width: 1, height: 1, inset: { top: 0, right: 0, bottom: 0, left: 0 },
    matrix: new Float32Array(16), flat: false, eye: [0, 0, 0], target: [48, 0, 36], reach: 60, pixels: 10,
  };
  const LIMITS = { dist: [2.2, 330], pitch: [0.3, 1.55], x: [-4, 104], z: [-4, 76] };
  const ABOVE = LIMITS.pitch[1]; // the 2D view always looks straight down
  const axes = ({ yaw, pitch }) => {
    const [sp, cp, sy, cy] = [Math.sin(pitch), Math.cos(pitch), Math.sin(yaw), Math.cos(yaw)];
    return { f: [-sy * cp, -sp, -cy * cp], r: [cy, 0, -sy], u: [-sy * sp, cp, -cy * sp] };
  };

  cam.update = () => {
    const { width: w, height: h, inset, dist } = cam;
    const { f, r, u } = axes(cam);
    const target = [cam.x, cam.y, cam.z];
    const eye = target.map((v, i) => v - f[i] * dist);
    const ox = ((inset.left + (w - inset.left - inset.right) / 2) / w) * 2 - 1;
    const oy = 1 - ((inset.top + (h - inset.top - inset.bottom) / 2) / h) * 2;
    const near = dist * 0.2;
    const far = dist * 3 + 160;
    const A = (far + near) / (far - near);
    const X = LENS / (w / h);
    const m = cam.matrix;
    const dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    for (let i = 0; i < 3; i += 1) {
      m[i * 4] = X * r[i] + ox * f[i];
      m[i * 4 + 1] = LENS * u[i] + oy * f[i];
      m[i * 4 + 2] = A * f[i];
      m[i * 4 + 3] = f[i];
    }
    m[12] = X * dot(r) + ox * dot(f);
    m[13] = LENS * dot(u) + oy * dot(f);
    m[14] = A * dot(f) - (2 * far * near) / (far - near);
    m[15] = dot(f);
    cam.eye = eye;
    cam.target = target;
    cam.near = near;
    cam.pixels = (h * LENS) / 2 / dist;
    cam.reach = clamp((Math.max(w, h * 1.3) / 2 / cam.pixels) * 1.12, 2, 64);
    Object.assign(cam, { ox, oy, f, r, u });
  };

  cam.project = (x, y, z) => {
    const m = cam.matrix;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w < cam.near) return null;
    return {
      x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * cam.width,
      y: (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5) * cam.height,
      size: (cam.pixels * cam.dist) / w,
    };
  };
  // Screen point to a level plane.
  cam.ground = (px, py, y = 0) => {
    const nx = ((px / cam.width) * 2 - 1 - cam.ox) / (LENS / (cam.width / cam.height));
    const ny = (1 - (py / cam.height) * 2 - cam.oy) / LENS;
    const d = [0, 1, 2].map((i) => cam.f[i] + cam.r[i] * nx + cam.u[i] * ny);
    const t = d[1] < -0.02 ? (y - cam.eye[1]) / d[1] : cam.dist * 3;
    return { x: cam.eye[0] + d[0] * t, z: cam.eye[2] + d[2] * t };
  };

  // The closest view in which all `points` fit the free part of the screen.
  cam.fit = (points, { yaw = 0, pitch: wish = 0.85, margin = 1 } = {}) => {
    const pitch = cam.flat ? ABOVE : wish;
    const w = cam.width - cam.inset.left - cam.inset.right;
    const h = cam.height - cam.inset.top - cam.inset.bottom;
    const { f, r, u } = axes({ yaw, pitch });
    const mean = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
    let dist = 60;
    const along = (a, p) => a[0] * (p[0] - mean[0]) + a[1] * (p[1] - mean[1]) + a[2] * (p[2] - mean[2]);
    for (let i = 0; i < 14; i += 1) {
      const seen = points.map((p) => { const deep = dist + along(f, p); return [along(r, p) / deep, along(u, p) / deep]; });
      const [xs, ys] = [0, 1].map((k) => seen.map((p) => p[k]));
      const range = (list) => [Math.min(...list), Math.max(...list)];
      const [[x0, x1], [y0, y1]] = [range(xs), range(ys)];
      const px = (cam.height * LENS) / 2;
      const need = Math.max(((x1 - x0) * px) / w, ((y1 - y0) * px) / h) * margin;
      const [mx, my] = [((x0 + x1) / 2) * dist, ((y0 + y1) / 2) * dist];
      for (let k = 0; k < 3; k += 1) mean[k] += r[k] * mx + u[k] * my;
      dist *= need;
    }
    // Slide along the view until the target lies on the ground.
    const t = -mean[1] / f[1];
    return { x: mean[0] + f[0] * t, y: 0, z: mean[2] + f[2] * t, dist: dist + t, yaw, pitch };
  };

  cam.keep = () => {
    cam.dist = clamp(cam.dist, ...LIMITS.dist);
    cam.pitch = cam.flat ? ABOVE : clamp(cam.pitch, ...LIMITS.pitch);
    cam.x = clamp(cam.x, ...LIMITS.x);
    cam.z = clamp(cam.z, ...LIMITS.z);
  };
  cam.pose = () => ({ x: cam.x, y: cam.y, z: cam.z, dist: cam.dist, yaw: cam.yaw, pitch: cam.pitch });

  // A pose between two others. Zooming keeps the far end of the move in place on screen,
  // so diving from the map into the warehouse is one steady push.
  cam.between = (a, b, t) => {
    const zoom = Math.log(b.dist / a.dist);
    const hop = Math.min(0.9, Math.hypot(b.x - a.x, b.z - a.z) / Math.max(a.dist, b.dist)) * Math.max(0, 1 - Math.abs(zoom));
    const dist = a.dist * Math.exp(zoom * t + hop * Math.sin(Math.PI * t));
    const moved = Math.abs(zoom) < 0.05 ? t : (a.dist * Math.exp(zoom * t) - a.dist) / (b.dist - a.dist);
    const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    const mix = (k, s) => a[k] + (b[k] - a[k]) * s;
    return { x: mix('x', moved), y: mix('y', moved), z: mix('z', moved), dist, yaw: a.yaw + turn * t, pitch: mix('pitch', t) };
  };

  LIVE.camera = cam;
})();
