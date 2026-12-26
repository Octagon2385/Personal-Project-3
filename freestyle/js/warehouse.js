// Inside Aldermoor: where everything stands, in warehouse units with the middle of the floor at 0, 0.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { Shape, MAT } = LIVE;
  const { C, sheet } = LIVE.models;
  const { HOME } = LIVE.land;
  const { story } = LIVE;

  const UNIT = 0.12; // map units per warehouse unit
  const [W, D, H, FLOOR] = [60, 40, 8, 0.6];
  const FLOORING = '#ddd3dd';
  const toMap = (x, y, z) => [HOME.x + x * UNIT, y * UNIT, HOME.y + z * UNIT];
  const fromMap = (x, z) => [(x - HOME.x) / UNIT, (z - HOME.y) / UNIT];

  /* ---------- racks: [material, columns, spacing, pieces in one box] ---------- */
  const ROWS = [
    { z: -16, levels: 4, bays: [['WF-010', 7, 1.2, 10], ['CM-200', 5, 1.9, 1], ['CM-100', 5, 1.35, 1], ['CM-300', 2, 2.5, 1], ['CM-050', 6, 1.0, 1], ['CL-005', 8, 0.98, 5], ['MP-020', 4, 1.05, 5]] },
    { z: -8.4, levels: 2, bays: [['SP-GSK', 6, 0.8, 20], ['SP-PMP', 18, 0.72, 1], ['GR-064', 12, 0.78, 1], ['GR-083', 6, 0.86, 1], ['BK-012', 6, 1.02, 4], ['SP-GRP', 7, 0.62, 1], ['SP-BLR', 4, 1.3, 1]] },
  ];
  const [LEVEL, DEEP, POST] = [1.95, 2.3, 0.7];
  const racks = {};
  ROWS.forEach(({ z, levels, bays }) => {
    const total = bays.reduce((sum, [, columns, spacing]) => sum + columns * spacing + POST, 0) - POST;
    let x = -total / 2;
    bays.forEach(([id, columns, spacing, size]) => {
      const width = columns * spacing;
      racks[id] = { id, x: x + width / 2, z, width, levels, columns, spacing, size, room: columns * levels * 2 };
      x += width + POST;
    });
  });
  // Where box number n of a material stands: front row first, from the bottom up.
  function shelfSpot(rack, n) {
    const level = Math.floor(n / (rack.columns * 2));
    const column = n % rack.columns;
    const back = Math.floor((n % (rack.columns * 2)) / rack.columns);
    return [rack.x + (column - (rack.columns - 1) / 2) * rack.spacing, FLOOR + 0.18 + level * LEVEL, rack.z + 0.55 - back * 1.15];
  }

  /* ---------- the order's own corner: five pallets, 12 machines and 12 grinders on each ---------- */
  const PALLETS = Array.from({ length: 5 }, (_, i) => (i - 2) * 4.9);
  const GRINDERS = SUPPLY.order(SUPPLY.story.order).items.find((item) => item.material === SUPPLY.story.material).qty;
  const machineSpots = Array.from({ length: 60 }, (_, i) => ({ pallet: Math.floor(i / 12), x: PALLETS[Math.floor(i / 12)] + ((i % 2) - 0.5) * 2.05, z: 1.6 + Math.floor((i % 12) / 2) * 1.5 }));
  const grinderSpots = Array.from({ length: GRINDERS }, (_, i) => ({ pallet: Math.floor(i / 12), x: PALLETS[Math.floor(i / 12)] + ((i % 4) - 1.5) * 1.05, z: 12.45 + Math.floor((i % 12) / 4) * 1.05 }));
  const ready = grinderSpots.slice(0, GRINDERS - story.PLACES);
  const spots = grinderSpots.slice(GRINDERS - story.PLACES); // the empty places
  const KITS = { x: 15.6, z: 13.5 };
  const kitSpots = Array.from({ length: 12 }, (_, i) => ({ x: KITS.x + ((i % 4) - 1.5) * 1.08, z: KITS.z + (Math.floor(i / 4) - 1) * 1.02 }));
  const arrivals = Array.from({ length: story.PLACES }, (_, i) => ({ x: -26 + (i % 7) * 1.05, z: 5 + Math.floor(i / 7) * 1.3 }));

  /* ---------- trays with what each source can send, on the folded-down front wall ---------- */
  const SHAPES = { wait: 9, 1020: 6, 1030: 3, kessel: 10, sorano: 10, dray: 5 };
  const [STEP_X, STEP_Z] = [0.72, 0.9];
  const trays = Object.fromEntries(SUPPLY.sources.map((entry) => {
    const columns = SHAPES[entry.id];
    const rows = Math.ceil(entry.max / columns);
    return [entry.id, { id: entry.id, columns, rows, w: columns * STEP_X + 0.5, d: rows * STEP_Z + 0.4, x: 0, z: 0 }];
  }));
  function arrange(tall) {
    const lines = tall ? [['wait', 'kessel', 'sorano'], ['1020', '1030', 'dray']] : [['1030', '1020', 'wait', 'kessel', 'sorano', 'dray']];
    let z = 21;
    lines.forEach((ids) => {
      const space = tall ? 2 : 1.2;
      const room = (id) => Math.max(trays[id].w, tall ? 7.2 : 5.4); // enough for a name plate
      const total = ids.reduce((sum, id) => sum + room(id) + space, -space);
      let x = -total / 2;
      ids.forEach((id) => { trays[id].x = x + room(id) / 2; trays[id].z = z + trays[id].d / 2; x += room(id) + space; });
      z += Math.max(...ids.map((id) => trays[id].d)) + 6.4;
    });
  }
  arrange(false);
  const traySpot = (tray, n) => [tray.x + ((n % tray.columns) - (tray.columns - 1) / 2) * STEP_X, FLOOR + 0.42, tray.z + (Math.floor(n / tray.columns) - (tray.rows - 1) / 2) * STEP_Z];

  /* ---------- the building ---------- */
  function shell() {
    const m = new Shape();
    m.paint(C.steelDark, MAT.steel).box(0, 0, 0, W + 1.6, 0.5, D + 1.2, 0.15);
    m.paint(FLOORING, MAT.porcelain).box(0, 0.1, 0, W, FLOOR - 0.1, D, 0.04);
    const zone = (x, z, w, d, colour) => {
      m.paint(colour);
      [[0, -d / 2, w, 0.22], [0, d / 2, w, 0.22], [-w / 2, 0, 0.22, d], [w / 2, 0, 0.22, d]].forEach(([dx, dz, bw, bd]) => m.box(x + dx, FLOOR - 0.02, z + dz, bw, 0.05, bd, 0.01));
    };
    zone(0, 8.4, 25.6, 16.6, C.sd);
    zone(KITS.x, KITS.z, 5.4, 4.6, C.sd);
    zone(-23, 8.6, 9, 11, C.mm);
    m.paint(FLOORING, MAT.print).print(-1.5, FLOOR + 0.02, 18.2, 21.6, 2.3, sheet.uv.floor, true);
    // Walls: enamel outside, porcelain inside. The front wall and the lid are separate, because they open.
    const wall = (x, z, w, d) => {
      m.paint(C.mint, MAT.enamel).box(x, 0.4, z, w, H - 0.4, d, 0.18);
      m.paint(C.plum, MAT.enamel).box(x, 5.4, z, w + 0.12, 1.5, d + 0.12, 0.1);
    };
    wall(0, -D / 2, W + 0.8, 0.8);
    [-1, 1].forEach((s) => {
      wall(s * (W / 2), -11, 0.8, 18.4);
      wall(s * (W / 2), 16.6, 0.8, 7);
      m.paint(C.mint, MAT.enamel).box(s * (W / 2), 6.9, 5, 0.8, H - 6.9, 17, 0.1);
      const colour = s < 0 ? C.mm : C.sd;
      m.paint(colour, MAT.enamel);
      [-2, 12].forEach((z) => m.box(s * (W / 2), 0.5, z, 1.5, 6.6, 0.8, 0.12));
      m.box(s * (W / 2), 6.2, 5, 1.6, 1.5, 14.6, 0.12);
      m.paint(colour, MAT.print).at({ x: s * (W / 2 - 0.84), y: 6.95, z: 5, ry: -s * (Math.PI / 2) }, () => m.print(0, 0, 0, 8.4, 1.28, sheet.uv[s < 0 ? 'receipt' : 'issue']));
      m.paint(C.steelDark, MAT.steel).box(s * (W / 2 + 1.2), 0.2, 5, 2.6, 0.5, 13, 0.1);
    });
    // Racks
    ROWS.forEach(({ z, levels, bays }) => {
      const list = bays.map(([id]) => racks[id]);
      const [x0, x1] = [list[0].x - list[0].width / 2 - POST / 2, list[list.length - 1].x + list[list.length - 1].width / 2 + POST / 2];
      const edges = [x0, ...list.map((rack) => rack.x + rack.width / 2 + POST / 2)];
      const tall = levels * LEVEL + 0.1;
      m.paint(C.plum, MAT.enamel);
      edges.forEach((x) => [z - DEEP / 2, z + DEEP / 2].forEach((pz) => m.box(x, FLOOR, pz, 0.24, tall, 0.24, 0.05)));
      for (let k = 0; k < levels; k += 1) {
        m.paint(C.steel, MAT.steel).box((x0 + x1) / 2, FLOOR + 0.04 + k * LEVEL, z, x1 - x0, 0.14, DEEP + 0.1, 0.04);
        m.paint(C.mm, MAT.enamel).box((x0 + x1) / 2, FLOOR - 0.12 + k * LEVEL + (k ? 0 : 0.14), z + DEEP / 2 + 0.06, x1 - x0, 0.3, 0.1, 0.03);
      }
      list.forEach((rack) => { m.paint(C.porcelain, MAT.print).print(rack.x, FLOOR + tall + 0.42, z + DEEP / 2 + 0.14, 2.5, 0.62, sheet.uv[`shelf-${rack.id}`]); m.paint(C.porcelain, MAT.porcelain).box(rack.x, FLOOR + tall + 0.04, z + DEEP / 2 + 0.04, 2.7, 0.76, 0.12, 0.04); });
    });
    // Packing bench with a finished machine on it
    m.paint(C.steelDark, MAT.steel); [[-1.7, -0.7], [1.7, -0.7], [-1.7, 0.7], [1.7, 0.7]].forEach(([x, z]) => m.rod([24 + x, FLOOR, 15.6 + z], [24 + x, 1.7, 15.6 + z], 0.08, 6));
    m.paint(C.wood).box(24, 1.7, 15.6, 4, 0.16, 1.9, 0.05);
    m.at({ x: 23.5, y: 1.86, z: 15.5, ry: -0.35 }, () => LIVE.models.machine(m, 2));
    m.paint('#cfc3cf');
    for (let x = -24; x <= 24; x += 6) m.box(x, FLOOR - 0.02, 0, 0.05, 0.03, D - 1, 0.01);
    for (let z = -18; z <= 18; z += 6) m.box(0, FLOOR - 0.02, z, W - 1, 0.03, 0.05, 0.01);
    [0, 1, 2].forEach((i) => LIVE.models.cup(m, 25 + i * 0.3, 1.86, 16.1 - i * 0.1, 1.2));
    return m;
  }
  function lid() {
    const m = new Shape();
    const z = D / 2;
    m.paint(C.steel, MAT.steel).box(0, 0, z, W + 1.6, 0.7, D + 1.6, 0.2);
    m.paint(C.mintPale, MAT.enamel).box(0, -0.12, z, W - 2, 0.2, D - 2, 0.08);
    m.paint(C.plum, MAT.print).at({ y: -0.42, z: 9.5, rx: Math.PI / 2 }, () => m.print(0, 0, 0, 40, 5.8, sheet.uv.corvane));
    m.paint(C.plum, MAT.enamel).box(0, -0.4, 9.5, 43, 0.3, 7.4, 0.1);
    m.paint(C.steel, MAT.steel);
    [2.5, D - 2.5].forEach((rz) => { m.rod([-W / 2 + 2, 3, rz], [W / 2 - 2, 3, rz], 0.3, 8); for (let i = 0; i < 7; i += 1) m.rod([(i / 6 - 0.5) * (W - 4), 0.5, rz], [(i / 6 - 0.5) * (W - 4), 3, rz], 0.25, 8); });
    [-1, 1].forEach((s) => m.rod([s * (W / 2 - 2), 3, 2.5], [s * (W / 2 - 2), 3, D - 2.5], 0.3, 8));
    for (let i = 0; i < 18; i += 1) LIVE.models.cup(m, (i % 9 - 4) * 5.8 + (i > 8 ? 1.2 : -1.2), 0.7, 12 + Math.floor(i / 9) * 14 + (i % 3), 26);
    return m;
  }
  function front() {
    const m = new Shape();
    m.paint(C.mint, MAT.enamel).box(0, 0, 0.3, W + 0.8, H, 0.6, 0.2);
    m.paint(FLOORING, MAT.porcelain).box(0, 0.2, 0, W - 0.4, H - 0.4, 0.1, 0.03);
    m.paint(C.plum, MAT.enamel).box(0, 5.2, 0.66, W * 0.9, 2, 0.3, 0.1);
    m.paint(C.plum, MAT.print).print(0, 6.2, 0.84, 13.5, 1.9, sheet.uv.corvane);
    for (let i = 0; i < 9; i += 1) m.paint('#6a7f8c', MAT.glass).box((i - 4) * 6, 1.5, 0.6, 4.2, 2.8, 0.2, 0.08);
    return m;
  }

  LIVE.warehouse = { UNIT, W, D, H, FLOOR, toMap, fromMap, racks, shelfSpot, PALLETS, machineSpots, ready, spots, KITS, kitSpots, arrivals, trays, arrange, traySpot, shell, lid, front };
})();
