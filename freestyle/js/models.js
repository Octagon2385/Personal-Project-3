// The things in the model: goods, vehicles, signs and lamps. Goods are drawn in warehouse units,
// about a metre each, standing on y = 0 and facing +z.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { Shape, MAT } = LIVE;

  const C = {
    mint: '#9ed8be', mintDeep: '#5fb394', mintPale: '#d3efe2', plum: '#5a1a4b', sd: '#8a1f66', mm: '#0a6b70', steel: '#d5dade', steelDark: '#7d8a93',
    porcelain: '#f5f6f5', lamp: '#ff4a24', rubber: '#2c2430', coffee: '#4a2a1c', wood: '#dcb98d', card: '#d8b48a',
  };

  /* ---------- the print sheet: every word that appears on the model ---------- */
  const sheet = { canvas: document.createElement('canvas'), uv: {} };
  sheet.canvas.width = 2048;
  sheet.canvas.height = 1024;
  const jobs = [];
  const pen = { x: 4, y: 4, row: 0 };
  function word(name, w, h, draw) {
    if (pen.x + w > 2044) { pen.x = 4; pen.y += pen.row + 8; pen.row = 0; }
    const at = { x: pen.x, y: pen.y, w, h };
    pen.x += w + 8;
    pen.row = Math.max(pen.row, h);
    sheet.uv[name] = [at.x / 2048, at.y / 1024, (at.x + w) / 2048, (at.y + h) / 1024];
    jobs.push({ at, draw });
  }
  function write(ctx, text, x, y, size, { colour = '#fff', weight = 800, stretch = 'expanded', align = 'center', width = Infinity } = {}) {
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = `${weight} ${size}px Anybody, "Arial Black", sans-serif`;
    if ('fontStretch' in ctx) ctx.fontStretch = stretch;
    const over = ctx.measureText(text).width / width;
    if (over > 1) ctx.font = `${weight} ${Math.floor(size / over)}px Anybody, "Arial Black", sans-serif`;
    ctx.fillText(text, x, y);
  }
  const plate = (name, text, w, h, back, colour, options = {}) => word(name, w, h, (ctx) => {
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, w, h);
    write(ctx, text, w / 2, h * 0.54, h * 0.62, { colour, width: w * 0.88, ...options });
  });
  plate('corvane', 'Corvane', 900, 130, C.plum, '#f7faf9', { weight: 900, stretch: 'extra-expanded' });
  plate('larkspur', 'Larkspur', 420, 80, C.sd, '#ffffff', { weight: 900 });
  plate('receipt', 'Goods receipt', 420, 64, C.mm, '#ffffff');
  plate('issue', 'Goods issue', 420, 64, C.sd, '#ffffff');
  word('floor', 1100, 120, (ctx) => {
    ctx.fillStyle = 'rgba(138,31,102,0.01)';
    ctx.fillRect(0, 0, 1100, 120);
    write(ctx, `${SUPPLY.customer(SUPPLY.order(SUPPLY.story.order).customer).name} ${SUPPLY.story.order}`, 0, 62, 92, { colour: C.sd, align: 'left', width: 1090, weight: 900 });
  });
  SUPPLY.materials.forEach((entry) => {
    plate(`shelf-${entry.id}`, entry.id, 210, 52, '#ffffff', '#33222f');
    word(`carton-${entry.id}`, 180, 180, (ctx) => {
      ctx.fillStyle = '#fbfbfa';
      ctx.fillRect(0, 0, 180, 180);
      ctx.fillStyle = C.mm;
      ctx.fillRect(0, 0, 180, 62);
      write(ctx, entry.id, 90, 34, 40, { colour: '#fff', width: 160 });
      ctx.fillStyle = '#33222f';
      for (let i = 0, x = 20; x < 156; i += 1) { const w = 2 + ((i * 7 + entry.id.charCodeAt(4)) % 5); ctx.fillRect(x, 84, w, 70); x += w + 3 + ((i * 5) % 4); }
    });
  });
  function printSheet() {
    const ctx = sheet.canvas.getContext('2d');
    ctx.clearRect(0, 0, 2048, 1024);
    jobs.forEach(({ at, draw }) => {
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.beginPath();
      ctx.rect(0, 0, at.w, at.h);
      ctx.clip();
      draw(ctx);
      ctx.restore();
    });
    return sheet.canvas;
  }

  /* ---------- goods ---------- */
  function cup(m, x, y, z, s = 1) {
    m.paint(C.porcelain, MAT.porcelain).lathe(x, y, z, [[0.05 * s, 0], [0.085 * s, 0.13 * s], [0.07 * s, 0.13 * s], [0, 0.05 * s]], s < 2 ? 6 : 12);
  }
  function portafilter(m, x, y, z) {
    m.paint(C.steel, MAT.steel).cylinder(x, y, z, 0.13, 0.1, 10);
    m.paint(C.plum, MAT.enamel).rod([x, y + 0.05, z + 0.1], [x, y - 0.01, z + 0.46], 0.042, 6);
  }
  // An enamelled espresso machine with any number of groups.
  function machine(m, groups) {
    const w = 0.55 + groups * 0.5;
    m.paint(C.steelDark, MAT.steel);
    [-1, 1].forEach((a) => [-0.42, 0.42].forEach((z) => m.box(a * (w / 2 - 0.12), 0, z, 0.11, 0.12, 0.11, 0.03)));
    m.paint(C.steel, MAT.steel).box(0, 0.1, 0.12, w - 0.06, 0.16, 1.02, 0.04);
    m.paint(C.rubber).box(0, 0.255, 0.34, w - 0.2, 0.02, 0.5, 0.01);
    m.paint(C.mint, MAT.enamel).box(0, 0.24, -0.3, w - 0.08, 0.72, 0.42, 0.06);
    m.box(0, 0.74, -0.06, w, 0.42, 0.94, 0.13);
    m.paint(C.plum, MAT.enamel).box(0, 0.83, 0.42, w * 0.86, 0.2, 0.05, 0.02);
    m.paint(C.porcelain, MAT.porcelain);
    [-1, 1].forEach((a) => m.box(a * (w / 2 + 0.005), 0.8, -0.06, 0.03, 0.28, 0.7, 0.014));
    for (let i = 0; i < groups; i += 1) {
      const x = (i - (groups - 1) / 2) * 0.5;
      m.paint(C.steel, MAT.steel).cylinder(x, 0.58, 0.24, 0.16, 0.2, 12);
      portafilter(m, x, 0.5, 0.24);
      m.paint(C.lamp, MAT.lamp).ball(x + 0.14, 0.9, 0.42, 0.028, 6);
      m.paint(C.porcelain, MAT.porcelain).cylinder(x, 0.88, 0.44, 0.045, 0.045, 8);
    }
    m.paint(C.steel, MAT.steel);
    [-1, 1].forEach((a) => { m.rod([a * (w / 2 - 0.1), 0.78, 0.4], [a * (w / 2 - 0.07), 0.34, 0.5], 0.02, 5); m.cylinder(a * (w / 2 - 0.1), 0.86, 0.42, 0.06, 0.1, 8); });
    const top = 1.17;
    [[-1, -0.44], [1, -0.44], [-1, 0.3], [1, 0.3]].forEach(([a, z]) => m.rod([a * (w / 2 - 0.1), top - 0.02, z], [a * (w / 2 - 0.1), top + 0.14, z], 0.018, 5));
    m.rod([-w / 2 + 0.1, top + 0.13, 0.3], [w / 2 - 0.1, top + 0.13, 0.3], 0.018, 5);
    m.rod([-w / 2 + 0.1, top + 0.13, -0.44], [w / 2 - 0.1, top + 0.13, -0.44], 0.018, 5);
    for (let i = 0; i < groups * 2; i += 1) cup(m, (i - groups + 0.5) * 0.25, top, -0.05 + (i % 2) * 0.16);
  }
  function brewer(m) {
    m.paint(C.steel, MAT.steel).box(0, 0, 0, 0.62, 0.1, 0.8, 0.03);
    m.paint(C.mint, MAT.enamel).box(0, 0.08, -0.24, 0.56, 1.0, 0.3, 0.07).box(0, 0.92, 0.06, 0.58, 0.28, 0.72, 0.09);
    m.paint(C.plum, MAT.enamel).box(0, 0.98, 0.42, 0.4, 0.12, 0.03, 0.01);
    m.paint(C.rubber).lathe(0, 0.66, 0.16, [[0.1, 0], [0.22, 0.26], [0, 0.26]], 12);
    m.paint(C.coffee, MAT.glass).lathe(0, 0.1, 0.16, [[0, 0], [0.2, 0.01], [0.24, 0.14], [0.2, 0.36], [0.12, 0.44], [0.13, 0.5], [0, 0.5]], 14);
    m.paint(C.rubber).box(0.27, 0.2, 0.16, 0.05, 0.26, 0.06, 0.02);
  }
  // Body colour comes from the instance, so planned and arrived grinders share a mesh.
  function grinder(m, k = 1) {
    m.at({ s: k }, () => {
      m.paint(C.steel, MAT.steel).box(0, 0, 0.03, 0.56, 0.07, 0.74, 0.03).box(0, 0.07, 0.22, 0.42, 0.02, 0.32, 0.008);
      m.paint('#ffffff', MAT.enamel, true).box(0, 0.06, -0.12, 0.54, 0.66, 0.46, 0.1).box(0, 0.56, 0, 0.6, 0.36, 0.78, 0.12);
      m.paint(C.porcelain, MAT.porcelain).cylinder(0, 0.62, 0.36, 0.09, 0.06, 10);
      m.paint(C.steel, MAT.steel).box(0, 0.42, 0.24, 0.14, 0.15, 0.14, 0.03).cylinder(0, 0.9, 0, 0.2, 0.05, 14);
      [-0.1, 0.1].forEach((x) => m.rod([x, 0.32, 0.08], [x, 0.32, 0.36], 0.024, 5));
      // The hopper: a smoky square funnel, wide at the top, full of beans.
      m.at({ ry: Math.PI / 4 }, () => {
        m.paint('#7d8f98', MAT.glass).lathe(0, 0.93, 0, [[0.15, 0], [0.38, 0.26], [0.4, 0.42], [0.35, 0.42], [0.33, 0.33]], 4);
        m.paint('#5b3220').lathe(0, 0.93, 0, [[0.35, 0.33], [0.2, 0.39], [0, 0.42]], 4);
      });
    });
  }
  function carton(m, id, w, h, d) {
    m.paint(C.card, MAT.card).box(0, 0, 0, w, h, d, 0.03);
    m.paint(C.porcelain).box(0, h - 0.012, 0, w * 0.2, 0.02, d * 1.004, 0.004);
    m.paint(C.porcelain, MAT.print).print(0, h * 0.46, d / 2 + 0.006, h * 0.62, h * 0.62, sheet.uv[`carton-${id}`]);
  }
  function boiler(m) {
    m.paint(C.steelDark, MAT.steel).box(0, 0, 0, 0.7, 0.12, 0.4, 0.03);
    m.paint(C.steel, MAT.steel).at({ x: -0.55, y: 0.42, rz: -Math.PI / 2 }, () => m.lathe(0, 0, 0, [[0, 0], [0.24, 0.03], [0.3, 0.1], [0.3, 0.2], [0.35, 0.2], [0.35, 0.26], [0.3, 0.26], [0.3, 0.98], [0.24, 1.07], [0, 1.1]], 16));
    m.paint('#c98d4a', MAT.steel).cylinder(0.1, 0.68, 0, 0.07, 0.16, 8).cylinder(-0.2, 0.68, 0, 0.05, 0.12, 8);
  }
  function groupHead(m) {
    m.paint(C.steel, MAT.steel).box(0, 0.12, -0.18, 0.26, 0.24, 0.32, 0.06).cylinder(0, 0, 0.08, 0.2, 0.3, 14);
    m.paint(C.rubber).cylinder(0, 0.29, 0.08, 0.1, 0.05, 10);
  }
  function pump(m) {
    m.paint(C.mm, MAT.enamel).at({ x: -0.3, y: 0.2, rz: -Math.PI / 2 }, () => m.cylinder(0, 0, 0, 0.17, 0.42, 12));
    m.paint('#c98d4a', MAT.steel).box(0.2, 0.06, 0, 0.18, 0.26, 0.26, 0.05);
    m.paint(C.steelDark, MAT.steel).box(-0.05, 0, 0, 0.5, 0.05, 0.3, 0.01);
  }
  function gasket(m, r = 0.4) {
    const ring = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [r - Math.cos(a) * r * 0.26, r * 0.26 + Math.sin(a) * -r * 0.26]; }).reverse();
    m.paint(C.rubber, MAT.enamel).lathe(0, 0, 0, ring, 24);
  }
  function filterKit(m) {
    m.paint(C.porcelain, MAT.porcelain).cylinder(0, 0, 0, 0.2, 0.72, 14);
    m.paint(C.mm, MAT.enamel).cylinder(0, 0.7, 0, 0.21, 0.16, 14).cylinder(0, 0.3, 0, 0.205, 0.12, 14, 0.01);
    m.paint(C.steel, MAT.steel).rod([-0.2, 0.93, 0], [0.2, 0.93, 0], 0.045, 6);
  }
  function tamper(m) {
    m.paint(C.steel, MAT.steel).cylinder(0, 0, 0, 0.3, 0.16, 18);
    m.paint(C.mm, MAT.enamel).lathe(0, 0.16, 0, [[0.1, 0], [0.09, 0.16], [0.17, 0.42], [0.15, 0.56], [0, 0.6]], 14);
  }

  /* ---------- warehouse gear ---------- */
  function pallet(m, w = 4.4, d = 3.3) {
    m.paint(C.wood);
    [-1, 0, 1].forEach((k) => m.box(k * (w / 2 - 0.2), 0, 0, 0.3, 0.2, d, 0.02));
    m.box(0, 0.19, 0, w, 0.1, d, 0.03);
  }
  function socket(m) {
    m.paint('#ffffff', MAT.lamp, true).lathe(0, 0, 0, [[0.4, 0], [0.4, 0.05], [0.31, 0.05], [0.31, 0.01]], 20);
    m.paint('#ffffff', MAT.matte).lathe(0, 0, 0, [[0.31, 0.012], [0, 0.012]], 20);
  }
  function tray(m, w, d) {
    m.paint('#ffffff', MAT.enamel, true).box(0, 0, 0, w, 0.42, d, 0.12);
    m.paint(C.steel, MAT.steel).box(0, -0.02, 0, w + 0.14, 0.16, d + 0.14, 0.05);
  }
  function shroud(m) {
    m.paint(C.porcelain, MAT.porcelain).box(0, 0, 0, 4.3, 1.55, 3.2, 0.12);
    m.paint(C.sd, MAT.enamel);
    [-1.2, 1.2].forEach((x) => m.box(x, -0.01, 0, 0.26, 1.58, 3.24, 0.1));
    m.paint(C.sd, MAT.print).print(0, 0.8, 1.64, 1.9, 0.38, sheet.uv.larkspur);
  }
  function forklift(m) {
    m.paint(C.mm, MAT.enamel).box(0, 0.4, 0.5, 1.5, 0.9, 1.9, 0.2);
    m.paint(C.rubber);
    [[-0.7, 1.1], [0.7, 1.1], [-0.7, -0.3], [0.7, -0.3]].forEach(([x, z]) => m.at({ x: x - 0.14, y: 0.36, z, rz: -Math.PI / 2 }, () => m.cylinder(0, 0, 0, 0.36, 0.28, 12)));
    m.box(0, 1.25, 0.6, 0.8, 0.2, 0.7, 0.08).box(0, 1.35, 1.0, 0.8, 0.8, 0.18, 0.06);
    m.paint(C.steelDark, MAT.steel);
    [[-0.65, 1.3], [0.65, 1.3], [-0.65, -0.35], [0.65, -0.35]].forEach(([x, z]) => m.rod([x, 1.1, z], [x, 2.8, z], 0.05, 6));
    m.box(0, 2.75, 0.48, 1.5, 0.1, 1.9, 0.04);
    [-0.45, 0.45].forEach((x) => { m.box(x, 0, -0.62, 0.14, 3.2, 0.16, 0.03); m.box(x, 0.1, -1.5, 0.2, 0.08, 1.7, 0.02); });
  }

  /* ---------- vehicles: the load colour comes from the instance ---------- */
  function truck(m) {
    m.paint(C.rubber).box(0, 0.7, 0, 2.6, 0.5, 13, 0.1);
    m.paint(C.porcelain, MAT.enamel).box(0, 0.8, 5.0, 3.5, 3.6, 3.2, 0.5);
    m.paint('#34414c', MAT.glass).box(0, 2.5, 6.15, 3.1, 1.3, 1.0, 0.25).box(0, 2.6, 5.3, 3.54, 1.1, 1.4, 0.15);
    m.paint(C.steel, MAT.steel).box(0, 0.6, 6.7, 3.4, 0.7, 0.3, 0.1);
    m.paint('#ffffff', MAT.enamel, true).box(0, 1.2, -1.9, 4, 4.6, 9.6, 0.4);
    m.paint(C.porcelain, MAT.enamel).box(0, 2.6, -1.9, 4.06, 0.7, 9.4, 0.05);
    m.paint(C.rubber);
    [5.1, -3.4, -5.2].forEach((z) => [-1.55, 1.55].forEach((x) => m.at({ x: x - 0.35, y: 0.85, z, rz: -Math.PI / 2 }, () => m.cylinder(0, 0, 0, 0.85, 0.7, 12))));
  }
  function plane(m) {
    m.paint(C.porcelain, MAT.enamel).at({ z: -8, rx: Math.PI / 2 }, () => m.lathe(0, 0, 0, [[0, 0], [0.5, 0.3], [1.5, 4], [1.7, 7], [1.7, 12], [1.3, 15], [0.6, 16.4], [0, 16.8]], 18));
    m.paint('#ffffff', MAT.enamel, true).box(0, 0.7, 1.6, 21, 0.34, 3.2, 0.16).box(0, 1.0, -7.2, 7, 0.24, 1.8, 0.1).box(0, 0.8, -7.4, 0.3, 3.6, 2, 0.14);
    m.paint('#34414c', MAT.glass).box(0, 0.75, 6.7, 1.9, 0.7, 1.2, 0.3);
    [-4.6, 4.6].forEach((x) => {
      m.paint(C.steel, MAT.steel).at({ x, y: 0.7, z: 1.6, rx: Math.PI / 2 }, () => m.lathe(0, 0, 0, [[0, -1.6], [0.7, 0], [0.75, 2], [0.3, 2.9], [0, 3]], 12));
      m.paint(C.plum, MAT.enamel).box(x, -1.0, 4.35, 0.3, 3.4, 0.1, 0.04).box(x, 0.56, 4.35, 3.4, 0.3, 0.1, 0.04);
    });
  }

  /* ---------- signs on the map, in map units ---------- */
  function bead(m) { m.paint('#ffffff', MAT.enamel, true).ball(0, 0, 0, 0.17, 8); }
  function badge(m) {
    m.paint(C.steel, MAT.steel).cylinder(0, 0, 0, 0.05, 0.8, 6);
    m.at({ y: 1.05, z: -0.06, rx: Math.PI / 2 }, () => {
      m.paint(C.steel, MAT.steel).cylinder(0, 0, 0, 0.42, 0.1, 20);
      m.paint('#ffffff', MAT.enamel, true).cylinder(0, 0.05, 0, 0.35, 0.09, 20);
    });
  }
  function alarm(m) {
    m.paint(C.steel, MAT.steel).cylinder(0, 0, 0, 0.42, 0.18, 18);
    m.paint(C.lamp, MAT.lamp).lathe(0, 0.18, 0, [[0.32, 0], [0.32, 0.2], [0.26, 0.38], [0.14, 0.5], [0, 0.54]], 16);
  }

  const make = (fn, ...args) => { const m = new Shape(); fn(m, ...args); return m; };
  const meshes = () => ({
    'CM-300': make(machine, 3), 'CM-200': make(machine, 2), 'CM-100': make(machine, 1), 'CM-050': make(brewer),
    'GR-064': make(grinder), 'GR-083': make(grinder, 1.16),
    'WF-010': make(carton, 'WF-010', 1.05, 0.8, 0.95), 'BK-012': make(carton, 'BK-012', 0.85, 0.7, 0.9), 'MP-020': make(carton, 'MP-020', 0.85, 0.75, 0.9), 'CL-005': make(carton, 'CL-005', 0.8, 0.85, 0.9),
    'SP-BLR': make(boiler), 'SP-GRP': make(groupHead), 'SP-PMP': make(pump), 'SP-GSK': make(carton, 'SP-GSK', 0.65, 0.5, 0.7),
    pallet: make(pallet), socket: make(socket), shroud: make(shroud), forklift: make(forklift),
    truck: make(truck), plane: make(plane), bead: make(bead), badge: make(badge), alarm: make(alarm),
  });

  LIVE.models = { C, sheet, printSheet, meshes, machine, grinder, tray, cup, boiler, pump, gasket, filterKit, tamper };
})();
