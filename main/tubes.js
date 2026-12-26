// Shades blown glass tubes pixel by pixel, once per layout. Nothing here runs per frame.
(() => {
  'use strict';

  // clear is the pipework, thick the collars where pieces join, and the colours mark purchasing and sales.
  // body is how much colour the glass holds, edge the colour it gathers where it is seen sideways.
  const kinds = {
    clear: { body: 0.04, fill: [255, 255, 255], edge: [16, 92, 96] },
    thick: { body: 0.3, fill: [255, 255, 255], edge: [16, 92, 96] },
    petrol: { body: 0.74, fill: [10, 125, 130], edge: [2, 58, 64] },
    plum: { body: 0.74, fill: [160, 40, 122], edge: [70, 18, 58] },
  };

  function makeLayer(width, height, scale) {
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    return { w, h, scale, image: new ImageData(w, h), depth: new Float32Array(w * h) };
  }

  // Calls visit(index, across, along, nx, ny) for every pixel of a straight or bent tube.
  // across runs from -1 to 1 over the width, and (nx, ny) points sideways out of the tube.
  function scan(layer, part, radiusAt, widest, visit) {
    const { scale } = layer;
    const reach = part.type === 'line' ? widest : part.radius + widest;
    const box = part.type === 'line' ? [part.a, part.b] : [part.a, part.b, part.centre];
    const pad = part.type === 'line' ? reach : widest + part.radius * 0.45;
    const x0 = Math.max(0, Math.floor((Math.min(...box.map((p) => p.x)) - pad) * scale));
    const x1 = Math.min(layer.w - 1, Math.ceil((Math.max(...box.map((p) => p.x)) + pad) * scale));
    const y0 = Math.max(0, Math.floor((Math.min(...box.map((p) => p.y)) - pad) * scale));
    const y1 = Math.min(layer.h - 1, Math.ceil((Math.max(...box.map((p) => p.y)) + pad) * scale));
    const dir = MAIN.geometry.unit(part.a, part.b);
    for (let py = y0; py <= y1; py += 1) {
      for (let px = x0; px <= x1; px += 1) {
        const x = (px + 0.5) / scale;
        const y = (py + 0.5) / scale;
        let along; let off; let nx; let ny;
        if (part.type === 'line') {
          along = ((x - part.a.x) * dir.x + (y - part.a.y) * dir.y) / part.length;
          nx = -dir.y; ny = dir.x;
          off = (x - part.a.x) * nx + (y - part.a.y) * ny;
        } else {
          const cx = x - part.centre.x;
          const cy = y - part.centre.y;
          const distance = Math.hypot(cx, cy) || 1;
          let swept = (Math.atan2(cy, cx) - part.angle) * part.turn;
          swept = ((swept % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
          along = swept / (Math.PI / 2);
          nx = cx / distance; ny = cy / distance;
          off = distance - part.radius;
        }
        if (along < 0 || along > 1) continue;
        const radius = radiusAt(along);
        const cover = Math.min(1, (radius - Math.abs(off)) * scale + 0.5);
        if (cover > 0) visit(py * layer.w + px, Math.max(-1, Math.min(1, off / radius)), along, nx, ny, cover, radius);
      }
    }
  }

  const bump = (value, centre, width) => Math.exp(-(((value - centre) / width) ** 2));

  // The nearer surface wins, so tubes run into each other cleanly.
  // radiusAt and slopeAt shape the surface along the tube, for domes.
  function glass(layer, part, radius, name = 'clear', radiusAt = () => radius, slopeAt = () => 0) {
    const { body, fill, edge } = kinds[name];
    const dir = MAIN.geometry.unit(part.a, part.b);
    const colour = [0, 0, 0];
    scan(layer, part, radiusAt, radius, (index, across, along, nx, ny, cover, r) => {
      const towards = Math.sqrt(1 - across * across);
      const depth = towards * r;
      if (depth < layer.depth[index]) return;
      const slope = slopeAt(along);
      const size = Math.hypot(1, slope);
      const z = towards / size;
      // From 1 on the side facing the light, above left, to -1 on the side facing away.
      const lit = -((nx * across + dir.x * slope) * 0.6 + (ny * across + dir.y * slope) * 0.8) / size;

      let alpha = 0;
      const lay = (rgb, amount) => {
        for (let c = 0; c < 3; c += 1) colour[c] = rgb[c] * amount + colour[c] * (1 - amount);
        alpha = amount + alpha * (1 - amount);
      };
      colour.fill(0);
      lay(fill, body);
      lay(edge, (1 - z) ** 2.8 * 0.8);
      // White light splits a little near the rim: blue towards the light, pink away from it.
      lay(lit > 0 ? [70, 205, 255] : [255, 95, 175], bump(z, 0.4, 0.13) * Math.abs(lit) * 0.55);
      lay([255, 255, 255], Math.min(1, bump(lit, 0.6, 0.045) * 0.98 + bump(lit, 0.44, 0.02) * 0.55 + bump(lit, -0.7, 0.06) * 0.75));

      const data = layer.image.data;
      const i = index * 4;
      const under = data[i + 3] / 255 * (1 - cover);
      const total = alpha * cover + under;
      for (let c = 0; c < 3; c += 1) data[i + c] = total ? (colour[c] * cover + data[i + c] * under) / total : 0;
      data[i + 3] = total * 255;
      if (cover > 0.5) layer.depth[index] = depth;
    });
  }

  MAIN.tubes = { makeLayer, glass };
})();
