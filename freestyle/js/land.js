// The country: a thick enamel tray with stepped hills, roads and a building for every company.
// Everything here stands still, so it is baked into a few meshes.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { Shape, MAT } = LIVE;
  const { clamp, smooth, noise, seeded } = LIVE.math;
  const { C } = LIVE.models;
  const HOME = SUPPLY.plant(SUPPLY.story.plant);

  const places = [
    ...SUPPLY.plants.map((entry) => ({ ...entry, kind: 'plant', city: entry.name })),
    ...SUPPLY.customers.map((entry) => ({ ...entry, kind: 'customer' })),
    ...SUPPLY.suppliers.map((entry) => ({ ...entry, kind: 'supplier' })),
  ].map((entry) => ({ ...entry, z: entry.y, stop: [entry.x, entry.y + (entry.id === HOME.id ? 5.6 : 2.3)] }));
  const place = (id) => places.find((entry) => entry.id === id);

  /* ---------- roads: join places that have no other place between them ---------- */
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // A gentle curve between two stops, always the same for the same pair.
  function bend(p, q) {
    const l = gap(p, q);
    const n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    const sway = (noise(p[0] + q[0], p[1] + q[1]) - 0.5) * l * 0.34;
    const steps = Math.max(6, Math.round(l / 1.2));
    let line = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const s = Math.sin(Math.PI * t) ** 2 * sway + Math.sin(Math.PI * 2 * t) * sway * 0.35;
      return aroundHome([p[0] + (q[0] - p[0]) * t + n[0] * s, p[1] + (q[1] - p[1]) * t + n[1] * s]);
    });
    for (let k = 0; k < 3; k += 1) line = soften(line);
    return line;
  }
  const soften = (line) => line.map((p, i) => (i && i < line.length - 1 ? [0, 1].map((n) => (line[i - 1][n] + p[n] * 2 + line[i + 1][n]) / 4) : p));
  // Roads go round the main warehouse, not through it.
  function aroundHome([x, z]) {
    const [dx, dz] = [(x - HOME.x) / 7, (z - HOME.y) / 5.3];
    const l = Math.hypot(dx, dz);
    return l >= 1 || !l ? [x, z] : [HOME.x + (dx / l) * 7, HOME.y + (dz / l) * 5.3];
  }
  const roads = [];
  places.forEach((a, i) => places.slice(i + 1).forEach((b) => {
    const l = gap(a.stop, b.stop);
    if (!places.some((c) => c !== a && c !== b && Math.max(gap(a.stop, c.stop), gap(b.stop, c.stop)) < l * 0.93)) roads.push({ a, b, line: bend(a.stop, b.stop) });
  }));
  function shortest(from, to) {
    const best = new Map([[from, { d: 0, line: [from.stop] }]]);
    const open = new Set(places);
    while (open.size) {
      let next = null;
      open.forEach((entry) => { if (best.has(entry) && (!next || best.get(entry).d < best.get(next).d)) next = entry; });
      if (!next || next === to) break;
      open.delete(next);
      roads.forEach((road) => {
        if (road.a !== next && road.b !== next) return;
        const other = road.a === next ? road.b : road.a;
        const line = road.a === next ? road.line : road.line.slice().reverse();
        const d = best.get(next).d + length(line);
        if (!best.has(other) || d < best.get(other).d) best.set(other, { d, line: [...best.get(next).line, ...line.slice(1)] });
      });
    }
    return best.get(to).line;
  }
  const length = (line) => line.slice(1).reduce((sum, p, i) => sum + gap(p, line[i]), 0);
  // Trucks drive from and to the two docks of the main warehouse.
  const DOCK = { out: [[HOME.x + 5.2, HOME.y - 0.1], [HOME.x + 5.4, HOME.y + 2.6], [HOME.x + 3.6, HOME.y + 5.2]], in: [[HOME.x - 5.2, HOME.y - 0.1], [HOME.x - 5.3, HOME.y + 2.2], [HOME.x - 3.4, HOME.y + 5.2]] };
  const cache = {};
  function route(from, to, air) {
    const key = `${from}>${to}${air ? '^' : ''}`;
    if (cache[key]) return cache[key];
    const [a, b] = [place(from), place(to)];
    let line;
    if (air) {
      const l = gap(a.stop, [b.x, b.z]);
      line = Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [a.x + 3 + (b.x - a.x - 8.2) * t, a.z - 3 + (b.z - a.z + 2.6) * t - Math.sin(Math.PI * t) * l * 0.1, 0.3 + Math.sin(Math.PI * t) ** 0.8 * 6.5]; });
    } else {
      line = shortest(a, b);
      if (from === HOME.id) line = [...DOCK.out, ...line];
      if (to === HOME.id) line = [...line, ...DOCK.in.slice().reverse()];
      for (let k = 0; k < 2; k += 1) line = soften(line);
    }
    const marks = [0];
    line.slice(1).forEach((p, i) => marks.push(marks[i] + gap(p, line[i])));
    return (cache[key] = { line, marks, length: marks[marks.length - 1], air: !!air });
  }
  // Position and heading at a share of the way.
  function along(path, share) {
    const goal = clamp(share) * path.length;
    let i = path.marks.findIndex((mark) => mark >= goal);
    i = Math.max(1, i);
    const [p, q] = [path.line[i - 1], path.line[i]];
    const t = (goal - path.marks[i - 1]) / (path.marks[i] - path.marks[i - 1] || 1);
    return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, y: path.air ? p[2] + (q[2] - p[2]) * t : 0, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), climb: path.air ? Math.atan2(q[2] - p[2], gap(p, q)) : 0 };
  }

  /* ---------- the ground: contour lines of a height field, cut out and stacked ---------- */
  const lump = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  const coast = (x, z) => 1 - (Math.abs(x - 48) / 53) ** 4 - (Math.abs(z - 37) / 40) ** 4 + (noise(x * 0.09 + 5, z * 0.09) - 0.5) * 0.5 + (noise(x * 0.25, z * 0.25 + 9) - 0.5) * 0.14
    - lump(x, z, 101, 66, 17) * 1.9 - lump(x, z, -3, 3, 15) * 1.5 - lump(x, z, 1, 72, 12) * 1.2 - lump(x, z, 52, -6, 12) * 1.7 - lump(x, z, 97, 2, 13) * 1.2;
  // Distance to the nearest road or building, up to FAR, looked up in a grid that is filled once.
  const [FAR, MESH] = [9, 0.75];
  const [ACROSS, DOWN] = [Math.ceil(120 / MESH) + 2, Math.ceil(92 / MESH) + 2];
  const gaps = new Float32Array(ACROSS * DOWN).fill(FAR);
  function clear(x, z, r) {
    const range = (v, start, count) => [Math.max(0, Math.floor((v - FAR - r - start) / MESH)), Math.min(count - 1, Math.ceil((v + FAR + r - start) / MESH))];
    const [[i0, i1], [k0, k1]] = [range(x, -12, ACROSS), range(z, -9, DOWN)];
    for (let k = k0; k <= k1; k += 1) for (let i = i0; i <= i1; i += 1) { const d = Math.hypot(-12 + i * MESH - x, -9 + k * MESH - z) - r; if (d < gaps[k * ACROSS + i]) gaps[k * ACROSS + i] = d; }
  }
  roads.forEach(({ line }) => line.forEach((p) => clear(p[0], p[1], 0)));
  places.forEach((entry) => clear(entry.x, entry.z, entry.id === HOME.id ? 6.2 : 2.6));
  function roadGap(x, z) {
    const [u, v] = [clamp((x + 12) / MESH, 0, ACROSS - 1.01), clamp((z + 9) / MESH, 0, DOWN - 1.01)];
    const [i, k] = [Math.floor(u), Math.floor(v)];
    const row = (at) => gaps[at] + (gaps[at + 1] - gaps[at]) * (u - i);
    const [a, b] = [row(k * ACROSS + i), row((k + 1) * ACROSS + i)];
    return a + (b - a) * (v - k);
  }
  const hills = (x, z) => (noise(x * 0.075 + 40, z * 0.075 + 11) * 0.75 + noise(x * 0.2, z * 0.2) * 0.25) * smooth(1.2, 7, roadGap(x, z)) * smooth(0.12, 0.5, coast(x, z));

  // Fills the area where `field` is above `level` and gives it a rounded rim down to `floor`.
  function terrace(m, field, level, top, floor, bevel, step) {
    const [nx, nz] = [Math.ceil(120 / step), Math.ceil(92 / step)];
    const at = (i, k) => field[k * (nx + 1) + i] - level;
    const X = (i) => -12 + i * step;
    const Z = (k) => -9 + k * step;
    const slope = (x, z) => {
      const i = clamp(Math.round((x + 12) / step), 1, nx - 1);
      const k = clamp(Math.round((z + 9) / step), 1, nz - 1);
      const g = [at(i - 1, k) - at(i + 1, k), at(i, k - 1) - at(i, k + 1)];
      const l = Math.hypot(...g) || 1;
      return [g[0] / l, g[1] / l];
    };
    const rim = [[0, 1, 0], [bevel * 0.38, 0.92, bevel * 0.08], [bevel * 0.75, 0.6, bevel * 0.35], [bevel, 0, bevel], [bevel, 0, top - floor]];
    for (let k = 0; k < nz; k += 1) {
      for (let i = 0; i < nx; i += 1) {
        const corners = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]];
        const v = corners.map((c) => at(...c));
        if (v.every((value) => value <= 0)) continue;
        const ring = [];
        const cuts = [];
        corners.forEach((c, n) => {
          const d = corners[(n + 1) % 4];
          const [a, b] = [v[n], v[(n + 1) % 4]];
          if (a > 0) ring.push([X(c[0]), Z(c[1])]);
          if (a > 0 !== b > 0) { const t = a / (a - b); const p = [X(c[0] + (d[0] - c[0]) * t), Z(c[1] + (d[1] - c[1]) * t)]; ring.push(p); cuts.push(p); }
        });
        const ids = ring.map((p) => m.vertex([p[0], top, p[1]], [0, 1, 0]));
        for (let n = 1; n < ids.length - 1; n += 1) m.tri(ids[0], ids[n], ids[n + 1]);
        for (let n = 0; n + 1 < cuts.length; n += 2) {
          const sides = [cuts[n], cuts[n + 1]].map((p) => { const [gx, gz] = slope(...p); return rim.map(([out, ny, down]) => m.vertex([p[0] + gx * out, top - down, p[1] + gz * out], [gx * Math.sqrt(1 - ny * ny), ny, gz * Math.sqrt(1 - ny * ny)])); });
          for (let r = 0; r < rim.length - 1; r += 1) m.quad(sides[0][r], sides[1][r], sides[1][r + 1], sides[0][r + 1]);
        }
      }
    }
  }
  function grid(fn, step) {
    const [nx, nz] = [Math.ceil(120 / step), Math.ceil(92 / step)];
    const field = new Float32Array((nx + 1) * (nz + 1));
    for (let k = 0; k <= nz; k += 1) for (let i = 0; i <= nx; i += 1) field[k * (nx + 1) + i] = fn(-12 + i * step, -9 + k * step);
    return field;
  }

  const GROUND = 0;
  const LEVELS = [[0.36, '#9bd6bc'], [0.44, '#88cbae'], [0.52, '#74bd9d'], [0.6, '#62af8e']];
  const LAKE = '#8ccbd6';
  const lakes = (x, z) => noise(x * 0.085 + 71, z * 0.085 + 23) * smooth(1.4, 4, roadGap(x, z)) * smooth(0.14, 0.4, coast(x, z)) * (hills(x, z) > 0.33 ? 0 : 1);
  function ground() {
    const m = new Shape();
    const land = grid(coast, 1);
    m.paint(C.steel, MAT.steel);
    terrace(m, land, 0.02, -1.5, -2.6, 0.3, 1);
    m.paint(C.mint, MAT.enamel);
    terrace(m, land, 0.1, GROUND, -1.7, 0.5, 1);
    const high = grid(hills, 1);
    LEVELS.forEach(([level, colour], i) => { m.paint(colour, MAT.enamel); terrace(m, high, level, 0.5 * (i + 1), 0.5 * i - 0.05, 0.2, 1); });
    m.paint(LAKE, MAT.enamel);
    terrace(m, grid(lakes, 1), 0.62, 0.07, 0, 0.12, 1);
    m.paint('#eef0ee', MAT.porcelain);
    roads.forEach(({ line }) => ribbon(m, line, 0.52));
    [DOCK.in, DOCK.out].forEach((line) => ribbon(m, line, 0.52));
    return m;
  }
  function ribbon(m, line, half) {
    const rows = line.map((p, i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const l = gap(a, b) || 1;
      const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      return [[-half - 0.06, 0, -0.9], [-half, 0.05, -0.3], [half, 0.05, 0.3], [half + 0.06, 0, 0.9]].map(([s, y, lean]) => m.vertex([p[0] + n[0] * s, y, p[1] + n[1] * s], [n[0] * lean, Math.sqrt(1 - lean * lean), n[1] * lean]));
    });
    rows.slice(1).forEach((row, i) => { for (let k = 0; k < 3; k += 1) m.quad(rows[i][k], rows[i][k + 1], row[k + 1], row[k]); });
    [line[0], line[line.length - 1]].forEach((p) => m.lathe(p[0], 0, p[1], [[half + 0.06, 0], [half, 0.05], [0, 0.05]], 14));
  }

  const heightAt = (x, z) => { const h = hills(x, z); return 0.5 * LEVELS.filter(([level]) => h > level + 0.012).length; };
  const TREES = (() => {
    const random = seeded(77);
    const put = [];
    for (let i = 0; i < 5200 && put.length < 420; i += 1) {
      const [x, z] = [random() * 108 - 6, random() * 80 - 4];
      if (coast(x, z) < 0.24 || lakes(x, z) > 0.56 || noise(x * 0.16 + 3, z * 0.16) < 0.47 || roadGap(x, z) < 1.3 || put.some((p) => Math.hypot(p.x - x, p.z - z) < 1)) continue;
      const colour = random() < 0.08 ? '#8e3f74' : ['#3f9474', '#4fa285', '#2f8265'][Math.floor(random() * 3)];
      put.push({ x, z, y: heightAt(x, z), s: 0.65 + random() * 0.6, colour, round: random() < 0.5 });
    }
    return put;
  })();
  function trees() {
    const m = new Shape();
    TREES.forEach(({ x, y, z, s, colour, round }) => {
      m.paint(C.wood).cylinder(x, y, z, 0.08 * s, 0.4 * s, 5).paint(colour, MAT.porcelain);
      if (round) m.ball(x, y + 0.3 * s, z, 0.48 * s, 8);
      else m.lathe(x, y + 0.3 * s, z, [[0, 0], [0.42 * s, 0.05], [0.46 * s, 0.2 * s], [0.12 * s, 1.35 * s], [0, 1.4 * s]], 8);
    });
    return m;
  }

  /* ---------- buildings ---------- */
  function block(m, x, y, z, w, h, d, wall, mat = MAT.porcelain, r = 0.1) { m.paint(wall, mat).box(x, y, z, w, h, d, r); }
  function windows(m, x, y, z, w, h, cols, rows, colour = '#6a7f8c') {
    m.paint(colour, MAT.glass);
    for (let i = 0; i < cols; i += 1) for (let k = 0; k < rows; k += 1) m.box(x + ((i + 0.5) / cols - 0.5) * w, y + ((k + 0.5) / rows) * h - 0.11, z, (w / cols) * 0.52, (h / rows) * 0.55, 0.05, 0.02);
  }
  function awning(m, x, y, z, w, d, a, b) {
    const n = Math.round(w / 0.26);
    for (let i = 0; i < n; i += 1) { m.paint(i % 2 ? a : b, MAT.enamel); m.at({ x: x + ((i + 0.5) / n - 0.5) * w, y, z, rx: 0.5 }, () => m.box(0, 0, d / 2, w / n, 0.06, d, 0.02)); }
  }
  function gable(m, x, y, z, w, h, d, colour) {
    m.paint(colour, MAT.enamel);
    const a = Math.atan2(h, d / 2);
    const l = Math.hypot(h, d / 2) + 0.12;
    [-1, 1].forEach((s) => m.at({ x, y: y + h, z, rx: s * a }, () => m.box(0, -0.05, (s * l) / 2, w + 0.2, 0.1, l, 0.03)));
    m.paint(C.porcelain, MAT.porcelain);
    [-1, 1].forEach((s) => { const n = [s, 0, 0]; m.tri(m.vertex([x + (s * w) / 2, y, z - d / 2], n), m.vertex([x + (s * w) / 2, y, z + d / 2], n), m.vertex([x + (s * w) / 2, y + h, z], n)); });
  }
  const bigCup = (m, x, y, z, s, sides = 24) => {
    m.paint(C.porcelain, MAT.porcelain).lathe(x, y, z, [[0, 0], [0.75, 0], [0.85, 0.07], [0.45, 0.1], [0.36, 0.1], [0.5, 0.36], [0.56, 0.78], [0.51, 0.78], [0.46, 0.66]].map((p) => p.map((v) => v * s)), sides);
    m.paint(C.coffee, MAT.enamel).lathe(x, y, z, [[0.48 * s, 0.68 * s], [0, 0.68 * s]], sides);
    m.paint(C.porcelain, MAT.porcelain).at({ x: x + 0.62 * s, y: y + 0.44 * s, z, rx: Math.PI / 2 }, () => m.lathe(0, 0, 0, Array.from({ length: 9 }, (_, i) => { const a = (-i / 8) * Math.PI * 2; return [(0.19 + Math.cos(a) * 0.05) * s, Math.sin(a) * 0.05 * s]; }), 14));
  };

  const customers = {
    10100001(m) { // hotel
      block(m, -0.5, 0, 0, 2, 4.2, 1.5, C.porcelain);
      block(m, 1.0, 0, 0.05, 1.6, 2.5, 1.5, C.porcelain);
      block(m, -0.5, 4.2, 0, 2.15, 0.16, 1.65, C.sd, MAT.enamel, 0.05);
      block(m, 1.0, 2.5, 0.05, 1.7, 0.14, 1.6, C.sd, MAT.enamel, 0.05);
      windows(m, -0.5, 0.95, 0.76, 1.8, 3, 4, 5);
      windows(m, 1.05, 0.95, 0.81, 1.35, 1.4, 3, 2);
      awning(m, -0.1, 0.85, 0.75, 1.9, 0.6, C.sd, C.porcelain);
      m.paint(C.sd, MAT.print).print(-0.5, 4.75, 0.3, 2.2, 0.5, LIVE.models.sheet.uv.larkspur);
      m.paint(C.sd, MAT.enamel).box(-0.5, 4.48, 0.24, 2.24, 0.54, 0.1, 0.03);
    },
    10100002(m) { block(m, 0, 0, 0, 2.2, 1.35, 1.5, C.porcelain); gable(m, 0, 1.35, 0, 2.2, 0.7, 1.5, C.sd); windows(m, 0, 0.1, 0.76, 1.9, 0.8, 3, 1); awning(m, 0, 1.15, 0.72, 2.2, 0.7, C.sd, C.porcelain); bigCup(m, 1.75, 0, 0.6, 0.85); },
    10100003(m) { m.at({ x: -0.9 }, () => { block(m, 0, 0, 0, 1.7, 1.2, 1.4, '#f0dcc0'); gable(m, 0, 1.2, 0, 1.7, 0.75, 1.4, C.sd); block(m, 0.45, 1.2, -0.3, 0.36, 1.2, 0.36, C.porcelain); windows(m, 0, 0.1, 0.71, 1.4, 0.8, 2, 1); awning(m, 0, 1.05, 0.68, 1.7, 0.5, C.sd, C.porcelain); }); },
    10100004(m) { // catering, with a cloche on the roof
      block(m, 0, 0, 0, 2.5, 1.3, 1.7, C.porcelain); block(m, 0, 1.3, 0, 2.65, 0.14, 1.85, C.sd, MAT.enamel, 0.05); windows(m, 0, 0.2, 0.86, 2.2, 0.8, 4, 1);
      m.paint(C.steel, MAT.steel).lathe(0, 1.44, 0, [[0, 0], [0.86, 0], [0.86, 0.08], [0.74, 0.08], [0.72, 0.36], [0.52, 0.66], [0.2, 0.8], [0, 0.82]], 24).ball(0, 2.22, 0, 0.12, 10);
    },
    10100005(m) { // university
      block(m, 0, 0, -0.1, 2.9, 0.22, 1.9, C.steel, MAT.matte); block(m, 0, 0.2, -0.3, 2.5, 1.5, 1.2, C.porcelain);
      m.paint(C.porcelain, MAT.porcelain); for (let i = 0; i < 6; i += 1) m.cylinder(-1.05 + i * 0.42, 0.2, 0.55, 0.1, 1.5, 10, 0.02);
      block(m, 0, 1.7, 0.02, 2.75, 0.2, 1.6, C.sd, MAT.enamel, 0.04);
      m.paint(C.mintDeep, MAT.enamel).lathe(0, 1.9, -0.2, [[0.72, 0], [0.72, 0.3], [0.62, 0.62], [0.36, 0.88], [0, 0.98]], 24); m.paint(C.steel, MAT.steel).cylinder(0, 2.85, -0.2, 0.05, 0.4, 6);
    },
    10100006(m) { block(m, 0, 0, 0, 1.9, 1.1, 1.3, C.sd, MAT.enamel); windows(m, 0, 0.25, 0.66, 1.6, 0.7, 3, 1, '#e8dfe6'); block(m, 0, 1.1, 0, 2.2, 0.14, 1.6, C.porcelain, MAT.porcelain, 0.05); bigCup(m, 0, 1.24, 0, 1.15); },
    10100007(m) { // station with a train
      block(m, 0, 0, -0.2, 3.4, 0.2, 1.7, C.steel, MAT.matte); block(m, -1.0, 0.2, -0.5, 1.1, 1.7, 0.9, C.porcelain); gable(m, -1.0, 1.9, -0.5, 1.1, 0.6, 0.9, C.sd); windows(m, -1.0, 0.5, -0.03, 0.8, 1, 2, 2);
      m.paint(C.steel, MAT.steel); [-0.1, 0.7, 1.5].forEach((x) => m.cylinder(x, 0.2, -0.7, 0.05, 1.2, 6)); block(m, 0.65, 1.35, -0.55, 2.1, 0.1, 1.1, C.sd, MAT.enamel, 0.04);
      block(m, 0.3, 0.12, 0.42, 2.6, 0.62, 0.5, C.mintDeep, MAT.enamel, 0.16); windows(m, 0.3, 0.4, 0.68, 2.3, 0.24, 6, 1);
    },
    10100008(m) { block(m, -0.55, 0, 0, 1.2, 2.8, 1.3, C.porcelain); block(m, 0.7, 0, 0.05, 1.3, 1.8, 1.3, '#e9dfe7'); windows(m, -0.55, 0.3, 0.66, 1.05, 2.3, 3, 5); windows(m, 0.7, 0.3, 0.71, 1.1, 1.3, 3, 3); block(m, -0.55, 2.8, 0, 1.3, 0.14, 1.4, C.sd, MAT.enamel, 0.05); block(m, 0.7, 1.8, 0.05, 1.4, 0.14, 1.4, C.sd, MAT.enamel, 0.05); },
  };
  // Suppliers carry their product on the roof.
  const { grinder, pump, gasket, filterKit, boiler, tamper } = LIVE.models;
  const signs = {
    20300001: (m) => m.at({ y: 1.5, x: 0.55, s: 1.7 }, () => { grinder(m); }), 20300002: (m) => m.at({ y: 1.5, x: 0.55, s: 1.5 }, () => grinder(m)),
    20300003: (m) => { m.paint(C.card).box(0.3, 1.5, 0, 0.8, 0.7, 0.8, 0.05).box(0.95, 1.5, 0.1, 0.5, 0.45, 0.5, 0.04).box(0.35, 2.2, 0, 0.5, 0.42, 0.5, 0.04); },
    20300004: (m) => m.at({ y: 1.5, x: 0.4, s: 2.6 }, () => pump(m)), 20300005: (m) => m.at({ y: 2.35, x: 0.4, z: -0.2, rx: Math.PI / 2 }, () => gasket(m, 0.72)),
    20300006: (m) => m.at({ y: 1.5, x: 0.5, s: 1.9 }, () => filterKit(m)), 20300007: (m) => m.at({ y: 1.5, x: 0.35, s: 1.6 }, () => boiler(m)), 20300008: (m) => m.at({ y: 1.5, x: 0.45, s: 1.7 }, () => tamper(m)),
  };
  function supplier(m, id) {
    block(m, 0.2, 0, 0, 2.7, 1.4, 1.7, C.steel, MAT.porcelain);
    block(m, 0.2, 1.38, 0, 2.85, 0.14, 1.85, C.mm, MAT.enamel, 0.05);
    windows(m, 0.2, 0.55, 0.86, 2.4, 0.6, 5, 1);
    m.paint(C.mm, MAT.enamel).box(-0.5, 0, 0.84, 0.6, 0.62, 0.08, 0.02);
    m.paint(C.porcelain, MAT.porcelain).cylinder(-1.35, 0, -0.5, 0.26, 2.7, 14, 0.03, 0.19);
    m.paint(C.mm, MAT.enamel).cylinder(-1.35, 2.3, -0.5, 0.225, 0.22, 14, 0.02);
    signs[id](m);
  }
  // Corvane's other warehouses look like its machines: enamel body, plum band, cups on top.
  function depot(m) {
    block(m, 0, 0, 0, 4, 0.3, 2.5, C.steel, MAT.steel, 0.06);
    block(m, 0, 0.25, -0.05, 3.8, 1.5, 2.2, C.mint, MAT.enamel, 0.3);
    block(m, 0, 0.98, 1.04, 3.2, 0.36, 0.1, C.plum, MAT.enamel, 0.04);
    m.paint('#5a1a4b', MAT.print).print(0, 1.16, 1.1, 2.2, 0.32, LIVE.models.sheet.uv.corvane);
    [-1.1, 0, 1.1].forEach((x) => { m.paint(C.steelDark, MAT.steel).box(x, 0.2, 1.02, 0.72, 0.62, 0.1, 0.03); });
    m.paint(C.steel, MAT.steel);
    [0.8, -0.85].forEach((z) => { m.rod([-1.7, 2.02, z], [1.7, 2.02, z], 0.045, 6); [-1.7, -0.57, 0.57, 1.7].forEach((x) => m.rod([x, 1.7, z], [x, 2.02, z], 0.04, 6)); });
    for (let i = 0; i < 6; i += 1) LIVE.models.cup(m, -1.3 + i * 0.52, 1.75, -0.25 + (i % 2) * 0.5, 2.7);
  }
  function buildings() {
    const m = new Shape();
    places.forEach((entry) => {
      if (entry.id === HOME.id) return;
      m.at({ x: entry.x, z: entry.z, s: 1.25 }, () => {
        if (entry.kind === 'plant') depot(m); else if (entry.kind === 'supplier') supplier(m, entry.id); else customers[entry.id](m);
      });
    });
    // Small houses make each place a town.
    const random = seeded(5);
    const taken = places.map((entry) => [entry.x, entry.z, entry.id === HOME.id ? 7 : 2.9]);
    places.forEach((entry) => {
      for (let i = 0, built = 0; i < 60 && built < (entry.kind === 'plant' ? 9 : 5); i += 1) {
        const a = random() * Math.PI * 2;
        const r = (entry.id === HOME.id ? 7 : 3) + random() * 3.2;
        const [x, z] = [entry.x + Math.cos(a) * r, entry.z + Math.sin(a) * r];
        const clear = roads.every(({ line }) => line.every((p) => Math.hypot(p[0] - x, p[1] - z) > 1.25));
        if (!clear || coast(x, z) < 0.3 || heightAt(x, z) || lakes(x, z) > 0.54 || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2])) continue;
        taken.push([x, z, 1.25]);
        built += 1;
        const [w, h, d] = [0.7 + random() * 0.4, 0.5 + random() * 0.5, 0.7 + random() * 0.3];
        m.at({ x, z, ry: Math.floor(random() * 4) * (Math.PI / 2) + random() * 0.3 }, () => { block(m, 0, 0, 0, w, h, d, C.porcelain, MAT.porcelain, 0.04); gable(m, 0, h, 0, w, 0.36, d, ['#e7b9a6', '#d9cfd9', '#8fb9ae'][Math.floor(random() * 3)]); });
      }
    });
    return m;
  }
  // The bar counter the model stands on, and what a barista left beside it.
  function counter() {
    const m = new Shape();
    const [y, r] = [-2.6, 420];
    m.paint('#e6d3e0', MAT.counter).quad(...[[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, z]) => m.vertex([48 + x, y, 36 + z], [0, 1, 0])));
    m.at({ x: 111, y, z: 0, ry: -0.4 }, () => bigCup(m, 0, 0, 0, 13, 72));
    m.at({ x: 111, y: y + 2.2, z: 56, ry: 0.62 }, () => {
      m.paint(C.steel, MAT.steel).lathe(0, -2.2, 0, [[0, 0.6], [5.4, 0.6], [6.2, 1.2], [6.4, 4.6], [6.9, 4.7], [6.9, 5.3], [6.1, 5.3], [5.8, 1.9], [0, 1.7]], 64);
      m.paint('#6b3f2a').lathe(0, -2.2, 0, [[5.9, 4.4], [5.2, 4.75], [0, 4.7]], 48);
      m.paint(C.steel, MAT.steel).rod([0, 1, 6], [0, 1.3, 12], 1.1, 14);
      m.paint(C.plum, MAT.enamel).at({ y: 1.3, z: 11.5, rx: Math.PI / 2 }, () => m.lathe(0, 0, 0, [[0, 0], [1.3, 0], [1.5, 1], [1.7, 7], [2.1, 12], [1.7, 14.4], [0, 15]], 22));
    });
    return m;
  }

  LIVE.land = { places, place, HOME, route, along, roads, coast, hills, lakes, grid, LEVELS, LAKE, TREES, ground, trees, buildings, counter };
})();
