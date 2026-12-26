// The 2D view for browsers without WebGL. It draws the same lists as the 3D view, seen from above.
(() => {
  'use strict';
  const { LIVE } = window;
  const { camera, land, warehouse: W, renderer } = LIVE;
  const { C } = LIVE.models;
  const { lerp, rgb } = LIVE.math;
  const { FLOATS } = renderer;

  // The country as a picture: contour steps with a light and a dark edge, like stacked card. Drawn once.
  let picture = null;
  const [DOTS, CELL] = [12, 0.75]; // pixels per map unit, and the size of a sample
  function country() {
    const [w, h] = [120 * DOTS, 92 * DOTS];
    const columns = Math.ceil(120 / CELL) + 1;
    const fields = [land.coast, land.hills, land.lakes].map((fn) => land.grid(fn, CELL));
    const sample = (field, x, y) => {
      const [u, v] = [x / DOTS / CELL, y / DOTS / CELL];
      const [i, k] = [Math.floor(u), Math.floor(v)];
      const at = k * columns + i;
      return lerp(lerp(field[at], field[at + 1], u - i), lerp(field[at + columns], field[at + columns + 1], u - i), v - k);
    };
    const tones = [null, C.steel, C.mint, ...land.LEVELS.map(([, colour]) => colour), land.LAKE].map((hex) => hex && rgb(hex).map((c) => c * 255));
    const step = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const shore = sample(fields[0], x, y);
        if (shore <= 0.02) continue;
        const high = sample(fields[1], x, y);
        step[y * w + x] = shore <= 0.1 ? 1 : sample(fields[2], x, y) > 0.62 ? 7 : 2 + land.LEVELS.filter(([level]) => high > level).length;
      }
    }
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [w, h];
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    const rank = (at) => (step[at] === 7 ? 1.5 : step[at] || 0);
    for (let at = 0; at < step.length; at += 1) {
      if (!step[at]) continue;
      const here = rank(at);
      const [lit, dark] = [rank(at - 2 * w - 2) < here, rank(at - 4 * w - 4) > here];
      const k = lit ? 1.1 : dark ? 0.84 : 1;
      tones[step[at]].forEach((c, n) => { image.data[at * 4 + n] = c * k; });
      image.data[at * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    ctx.setTransform(DOTS, 0, 0, DOTS, 12 * DOTS, 9 * DOTS);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = '#f4f5f3';
    ctx.lineWidth = 1.05;
    land.roads.forEach(({ line }) => { ctx.beginPath(); line.forEach((p) => ctx.lineTo(p[0], p[1])); ctx.stroke(); });
    const disc = (x, y, r, colour) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
    land.TREES.forEach(({ x, z, s }) => disc(x + 0.28, z + 0.24, 0.46 * s, 'rgb(47 60 60 / 0.28)'));
    land.TREES.forEach(({ x, z, s, colour }) => { disc(x, z, 0.46 * s, colour); disc(x - 0.12 * s, z - 0.13 * s, 0.17 * s, 'rgb(255 255 255 / 0.22)'); });
    land.places.filter((entry) => entry.id !== land.HOME.id).forEach((entry) => {
      const roof = (x, z, w, d, colour) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.roundRect(entry.x + x - w / 2, entry.z + z - d / 2, w, d, 0.25); ctx.fill(); };
      const [w, d] = entry.kind === 'plant' ? [4.8, 3] : [3.4, 2.2];
      roof(0.5, 0.45, w, d, 'rgb(47 13 39 / 0.3)');
      roof(0, 0, w, d, entry.kind === 'plant' ? C.mintPale : C.porcelain);
      roof(0, 0, w - 0.5, d - 0.5, { plant: C.mint, supplier: C.mm, customer: C.sd }[entry.kind]);
      if (entry.kind === 'plant') { roof(0, d / 2 - 0.35, w - 0.6, 0.4, C.plum); for (let i = 0; i < 6; i += 1) disc(entry.x - 1.6 + i * 0.64, entry.z - 0.5 + (i % 2) * 0.6, 0.24, C.porcelain); } else { roof(-w / 4, 0, 0.12, d - 0.5, 'rgb(255 255 255 / 0.35)'); roof(w / 4, 0, 0.12, d - 0.5, 'rgb(255 255 255 / 0.35)'); }
    });
    return canvas;
  }
  const css = (tint, plaster) => `rgb(${tint.map((v) => Math.round((plaster > 0 ? v * 0.35 + 0.6 : v) * 255)).join()})`;

  // width, depth, colour (null takes the instance's), corner radius
  const PLANS = {
    'CM-300': [2.05, 1, C.mint, 0.15], 'CM-200': [1.55, 1, C.mint, 0.15], 'CM-100': [1.05, 1, C.mint, 0.15], 'CM-050': [0.6, 0.8, C.mint, 0.1],
    'WF-010': [1.05, 0.95, C.porcelain, 0.05], 'BK-012': [0.85, 0.9, C.porcelain, 0.05], 'MP-020': [0.85, 0.9, C.porcelain, 0.05], 'CL-005': [0.8, 0.9, C.porcelain, 0.05], 'SP-GSK': [0.65, 0.7, C.porcelain, 0.05],
    'SP-BLR': [1.1, 0.6, C.steel, 0.2], 'SP-GRP': [0.4, 0.5, C.steel, 0.2], 'SP-PMP': [0.6, 0.35, C.mm, 0.1],
    pallet: [4.4, 3.3, C.wood, 0.1], shroud: [4.3, 3.2, C.porcelain, 0.15], forklift: [1.5, 2.6, C.mm, 0.2], truck: [4, 13, null, 0.5],
  };
  const ORDER = ['pallet', ...Object.keys(W.trays).map((id) => `tray-${id}`), 'CM-300', 'CM-200', 'CM-100', 'CM-050', 'WF-010', 'BK-012', 'MP-020', 'CL-005', 'SP-GSK', 'SP-BLR', 'SP-GRP', 'SP-PMP', 'socket', 'GR-083', 'GR-064', 'shroud', 'forklift', 'bead', 'truck', 'badge', 'alarm', 'plane'];

  const trayPlan = (name) => { const { w, d } = W.trays[name.slice(5)]; return [w, d, null, 0.3]; };

  function draw(canvas, lists) {
    const ctx = canvas.getContext('2d');
    const ratio = canvas.width / camera.width;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#ead9e4';
    ctx.fillRect(0, 0, camera.width, camera.height);
    // From above, one matrix does for everything.
    const o = camera.project(48, 0, 36);
    const [px, pz] = [camera.project(49, 0, 36), camera.project(48, 0, 37)];
    if (!o || !px || !pz) return;
    const m = [px.x - o.x, px.y - o.y, pz.x - o.x, pz.y - o.y];
    ctx.transform(...m, o.x - 48 * m[0] - 36 * m[2], o.y - 48 * m[1] - 36 * m[3]);
    picture = picture || country();
    ctx.save();
    ctx.shadowColor = 'rgb(47 13 39 / 0.4)';
    ctx.shadowBlur = 18 * ratio;
    ctx.shadowOffsetX = ctx.shadowOffsetY = 10 * ratio;
    ctx.drawImage(picture, -12, -9, 120, 92);
    ctx.restore();
    building(ctx);
    ORDER.forEach((name) => {
      const list = lists.get(name) || [];
      for (let i = 0; i < list.length; i += FLOATS) {
        ctx.save();
        ctx.translate(list[i], list[i + 2]);
        ctx.rotate(-list[i + 3]);
        ctx.scale(list[i + 4], list[i + 6]);
        shape(ctx, name, list.slice(i + 8, i + 11), list[i + 11]);
        ctx.restore();
      }
    });
  }
  function building(ctx) {
    ctx.save();
    ctx.translate(land.HOME.x, land.HOME.y);
    ctx.scale(W.UNIT, W.UNIT);
    ctx.fillStyle = 'rgb(47 13 39 / 0.3)';
    ctx.fillRect(-W.W / 2 + 3, -W.D / 2 + 3, W.W, W.D);
    ctx.fillStyle = C.plum;
    ctx.beginPath();
    ctx.roundRect(-W.W / 2 - 0.8, -W.D / 2 - 0.8, W.W + 1.6, W.D + 1.6, 1);
    ctx.fill();
    ctx.fillStyle = LIVE.world.state.open > 0 ? '#ddd3dd' : C.mintPale;
    ctx.fillRect(-W.W / 2 + 0.4, -W.D / 2 + 0.4, W.W - 0.8, W.D - 0.8);
    if (LIVE.world.state.open > 0) {
      ctx.fillRect(-W.W / 2, W.D / 2, W.W, 8);
      ctx.lineWidth = 0.22;
      [[0, 8.4, 25.6, 16.6, C.sd], [W.KITS.x, W.KITS.z, 5.4, 4.6, C.sd], [-23, 8.6, 9, 11, C.mm]].forEach(([x, z, w, d, colour]) => { ctx.strokeStyle = colour; ctx.strokeRect(x - w / 2, z - d / 2, w, d); });
      ctx.fillStyle = C.steel;
      Object.values(W.racks).forEach((rack) => ctx.fillRect(rack.x - rack.width / 2, rack.z - 1.2, rack.width, 2.4));
    }
    ctx.restore();
  }
  function shape(ctx, name, tint, effect) {
    const disc = (x, z, r, colour) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, z, r, 0, Math.PI * 2); ctx.fill(); };
    const plan = name.startsWith('tray') ? trayPlan(name) : PLANS[name];
    if (plan) {
      const [w, d, colour, r] = plan;
      ctx.fillStyle = colour || css(tint, effect);
      ctx.beginPath();
      ctx.roundRect(-w / 2, -d / 2, w, d, r);
      ctx.fill();
      if (name.startsWith('CM')) { ctx.fillStyle = C.plum; ctx.fillRect(-w * 0.42, d * 0.32, w * 0.84, d * 0.16); }
      if (name === 'truck') { ctx.fillStyle = C.porcelain; ctx.fillRect(-1.75, 3.4, 3.5, 3); }
      if (name === 'shroud') { ctx.fillStyle = C.sd; ctx.fillRect(-1.35, -1.6, 0.3, 3.2); ctx.fillRect(1.05, -1.6, 0.3, 3.2); }
    } else if (name.startsWith('GR')) {
      ctx.fillStyle = css(tint, effect);
      ctx.beginPath();
      ctx.roundRect(-0.24, -0.34, 0.48, 0.74, 0.1);
      ctx.fill();
      ctx.strokeStyle = effect > 0 ? '#8d7f8a' : '#33222f';
      ctx.lineWidth = 0.05;
      ctx.stroke();
      disc(0, -0.04, 0.2, effect > 0 ? '#b9aab6' : C.coffee);
    } else if (name === 'socket') {
      ctx.strokeStyle = css(tint, 0);
      ctx.lineWidth = 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.stroke();
    } else if (name === 'plane') {
      ctx.fillStyle = css(tint, 0);
      ctx.fillRect(-10.5, 0, 21, 3.2);
      ctx.fillRect(-3.5, -8, 7, 1.8);
      ctx.fillStyle = C.porcelain;
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.8, 8.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (name === 'bead') disc(0, 0, 0.17, css(tint, 0));
    else if (name === 'badge') { disc(0, 0, 0.44, '#fff'); disc(0, 0, 0.34, css(tint, 0)); }
    else if (name === 'alarm') { disc(0, 0, 0.5, C.plum); disc(0, 0, 0.38, C.lamp); }
  }

  LIVE.flat = { draw };
})();
