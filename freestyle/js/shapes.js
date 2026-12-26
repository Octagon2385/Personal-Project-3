// Builds meshes from simple solids. Edges are rounded by sharing normals across thin strips,
// which costs few triangles and lets the light catch every edge.
(() => {
  'use strict';
  const { LIVE } = window;
  const { rgb } = LIVE.math;

  // Material numbers match the shader in renderer.js. TINT lets an instance choose the colour.
  const MAT = { matte: 0, enamel: 1, steel: 2, porcelain: 3, lamp: 4, glass: 5, card: 6, counter: 7, print: 8, TINT: 16 };

  class Shape {
    constructor() {
      this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = [];
      this.stack = [];
      this.move = null;
      this.paint('#ffffff', MAT.matte);
    }

    paint(hex, mat = MAT.matte, tint = false) {
      this.colour = [...rgb(hex).map((v) => Math.round(v * 255)), mat + (tint ? MAT.TINT : 0)];
      return this;
    }

    // Draws `fn` moved, turned (radians) and scaled.
    at({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 }, fn) {
      const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
      const turn = ([a, b, c]) => {
        [a, b] = [a * cz - b * sz, a * sz + b * cz];
        [b, c] = [b * cx - c * sx, b * sx + c * cx];
        [a, c] = [a * cy + c * sy, -a * sy + c * cy];
        return [a, b, c];
      };
      const outer = this.move;
      const step = { point: (p) => { const q = turn(p.map((v) => v * s)); return [q[0] + x, q[1] + y, q[2] + z]; }, normal: turn };
      this.move = outer ? { point: (p) => outer.point(step.point(p)), normal: (n) => outer.normal(step.normal(n)) } : step;
      fn(this);
      this.move = outer;
      return this;
    }

    vertex(p, n, uv = [0, 0]) {
      const q = this.move ? this.move.point(p) : p;
      const m = this.move ? this.move.normal(n) : n;
      this.pos.push(...q); this.nor.push(...m); this.col.push(...this.colour); this.uv.push(...uv);
      return this.pos.length / 3 - 1;
    }

    // Winds the triangle so that it faces the way its normals point.
    tri(a, b, c) {
      const P = (i, k) => this.pos[i * 3 + k];
      const u = [0, 1, 2].map((k) => P(b, k) - P(a, k));
      const v = [0, 1, 2].map((k) => P(c, k) - P(a, k));
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const facing = [0, 1, 2].reduce((sum, k) => sum + cross[k] * (this.nor[a * 3 + k] + this.nor[b * 3 + k] + this.nor[c * 3 + k]), 0);
      if (facing >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
    }
    quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

    // Centred on x and z, standing on y.
    box(x, y, z, w, h, d, r = 0.06) {
      const half = [w / 2, h / 2, d / 2];
      const b = Math.min(r, ...half.map((v) => v * 0.98));
      const mid = [x, y + h / 2, z];
      const ids = [];
      for (let c = 0; c < 8; c += 1) {
        const sign = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
        for (let axis = 0; axis < 3; axis += 1) {
          const p = [0, 1, 2].map((k) => mid[k] + sign[k] * (k === axis ? half[k] : half[k] - b));
          const n = [0, 1, 2].map((k) => (k === axis ? sign[k] : 0));
          ids.push(this.vertex(p, n));
        }
      }
      const id = (c, axis) => ids[c * 3 + axis];
      for (let axis = 0; axis < 3; axis += 1) {
        const [u, v] = [1 << ((axis + 1) % 3), 1 << ((axis + 2) % 3)];
        for (const side of [0, 1 << axis]) this.quad(id(side, axis), id(side | u, axis), id(side | u | v, axis), id(side | v, axis));
        for (const side of [0, u, v, u | v]) {
          const [f, g] = [(axis + 1) % 3, (axis + 2) % 3];
          const end = side | (1 << axis);
          this.quad(id(side, f), id(end, f), id(end, g), id(side, g));
        }
      }
      for (let c = 0; c < 8; c += 1) this.tri(id(c, 0), id(c, 1), id(c, 2));
      return this;
    }

    // Turns a list of [radius, height] around the y axis. Bends sharper than about 40 degrees stay hard.
    lathe(x, y, z, profile, sides = 16) {
      const flat = profile.slice(1).map((p, i) => {
        const [dr, dy] = [p[0] - profile[i][0], p[1] - profile[i][1]];
        const l = Math.hypot(dr, dy) || 1;
        return [dy / l, -dr / l];
      });
      const same = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > 0.76;
      const mean = (a, b) => { const v = [a[0] + b[0], a[1] + b[1]]; const l = Math.hypot(...v); return [v[0] / l, v[1] / l]; };
      flat.forEach((n, i) => {
        const na = same(flat[i - 1], n) ? mean(flat[i - 1], n) : n;
        const nb = same(n, flat[i + 1]) ? mean(n, flat[i + 1]) : n;
        const ring = [[profile[i], na], [profile[i + 1], nb]].map(([p, m]) => {
          const out = [];
          for (let k = 0; k <= sides; k += 1) {
            const a = (k / sides) * Math.PI * 2;
            out.push(this.vertex([x + Math.cos(a) * p[0], y + p[1], z + Math.sin(a) * p[0]], [Math.cos(a) * m[0], m[1], Math.sin(a) * m[0]]));
          }
          return out;
        });
        for (let k = 0; k < sides; k += 1) {
          if (profile[i + 1][0] > 1e-5) this.tri(ring[0][k], ring[1][k], ring[1][k + 1]);
          if (profile[i][0] > 1e-5) this.tri(ring[0][k], ring[1][k + 1], ring[0][k + 1]);
        }
      });
      return this;
    }

    cylinder(x, y, z, r, h, sides = 16, bevel = Math.min(r, h) * 0.18, top = r) {
      return this.lathe(x, y, z, [[0, 0], [r - bevel, 0], [r, bevel], [top, h - bevel], [top - bevel, h], [0, h]], sides);
    }
    // A rod from one point to another.
    rod(a, b, r, sides = 8) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...d);
      const tilt = Math.acos(d[1] / l);
      return this.at({ x: a[0], y: a[1], z: a[2], rx: tilt, ry: Math.atan2(d[0], d[2]) }, () => this.cylinder(0, 0, 0, r, l, sides));
    }
    ball(x, y, z, r, sides = 12) {
      const steps = Math.max(4, Math.round(sides / 2));
      return this.lathe(x, y, z, Array.from({ length: steps + 1 }, (_, i) => { const a = (i / steps) * Math.PI; return [Math.sin(a) * r, r - Math.cos(a) * r]; }), sides);
    }

    // A flat panel showing one part of the print sheet; `lie` puts it on the floor, otherwise it faces +z.
    print(x, y, z, w, h, uv, lie = false) {
      const [u0, v0, u1, v1] = uv;
      const n = lie ? [0, 1, 0] : [0, 0, 1];
      const p = (a, b) => (lie ? [x + a * w, y, z - b * h] : [x + a * w, y + b * h, z]);
      this.quad(this.vertex(p(-0.5, -0.5), n, [u0, v1]), this.vertex(p(0.5, -0.5), n, [u1, v1]), this.vertex(p(0.5, 0.5), n, [u1, v0]), this.vertex(p(-0.5, 0.5), n, [u0, v0]));
      return this;
    }
  }

  LIVE.Shape = Shape;
  LIVE.MAT = MAT;
})();
