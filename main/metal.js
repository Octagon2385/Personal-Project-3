// Shades round metal and glass pixel by pixel, once per layout. Nothing here runs per frame.
(() => {
  'use strict';

  // What each material reflects, from the light above left (0) to the ground below right (1).
  const materials = {
    steel: ramp([[0, '#ffffff'], [0.2, '#f1f8f6'], [0.34, '#c3d0d2'], [0.46, '#7d8f96'], [0.53, '#3b4c54'], [0.6, '#55696f'], [0.74, '#9fc0b5'], [0.9, '#d9f0e6'], [1, '#f6fffb']]),
    plum: ramp([[0, '#f7d3ea'], [0.12, '#a8438a'], [0.34, '#7a2162'], [0.52, '#46123a'], [0.7, '#5a1a4b'], [0.9, '#8d3a76'], [1, '#c98ab6']]),
    petrol: ramp([[0, '#d5f5f3'], [0.12, '#3f9fa2'], [0.34, '#0f7d82'], [0.52, '#064a4e'], [0.7, '#0a6b70'], [0.9, '#3c9c9c'], [1, '#93d3cf']]),
  };

  function ramp(stops) {
    const colours = new Uint8Array(256 * 3);
    const parsed = stops.map(([at, hex]) => [at, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))]);
    for (let i = 0; i < 256; i += 1) {
      const at = i / 255;
      const next = Math.max(1, parsed.findIndex((stop) => stop[0] >= at));
      const [from, low] = parsed[next - 1];
      const [to, high] = parsed[next];
      const mix = (at - from) / (to - from);
      for (let c = 0; c < 3; c += 1) colours[i * 3 + c] = low[c] + (high[c] - low[c]) * mix;
    }
    return colours;
  }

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

  function blend(data, index, r, g, b, alpha) {
    const i = index * 4;
    const under = data[i + 3] / 255;
    const total = alpha + under * (1 - alpha);
    if (total <= 0) return;
    data[i] = (r * alpha + data[i] * under * (1 - alpha)) / total;
    data[i + 1] = (g * alpha + data[i + 1] * under * (1 - alpha)) / total;
    data[i + 2] = (b * alpha + data[i + 2] * under * (1 - alpha)) / total;
    data[i + 3] = total * 255;
  }

  // The nearer surface wins, so pipes run into each other cleanly.
  // slopeAt tilts the surface along the pipe, for domes.
  function metal(layer, part, radius, name = 'steel', radiusAt = () => radius, slopeAt = () => 0) {
    const colours = materials[name];
    const dir = MAIN.geometry.unit(part.a, part.b);
    scan(layer, part, radiusAt, radius, (index, across, along, nx, ny, cover, r) => {
      const towards = Math.sqrt(1 - across * across);
      const depth = towards * r;
      if (depth < layer.depth[index]) return;
      const slope = slopeAt(along);
      const size = Math.hypot(1, slope);
      const x = (nx * across + dir.x * slope) / size;
      const y = (ny * across + dir.y * slope) / size;
      const z = towards / size;
      const seen = 2 * z * (x * 0.55 + y * 0.83);
      const c = Math.round((Math.max(-1, Math.min(1, seen)) + 1) * 127.5) * 3;
      const edge = 0.62 + 0.38 * Math.min(1, z * 2.2);
      blend(layer.image.data, index, colours[c] * edge, colours[c + 1] * edge, colours[c + 2] * edge, cover);
      if (cover > 0.5) layer.depth[index] = depth;
    });
  }

  function glass(layer, part, radius) {
    const { data } = layer.image;
    scan(layer, part, () => radius, radius, (index, across, along, nx, ny, cover) => {
      const lit = across * Math.sign(nx * 0.55 + ny * 0.83);
      const rim = Math.max(0, (Math.abs(across) - 0.74) / 0.26);
      blend(data, index, 28, 74, 70, rim * rim * 0.62 * cover);
      blend(data, index, 255, 255, 255, (bump(lit, -0.62, 0.1) * 0.85 + bump(lit, -0.36, 0.035) * 0.5 + bump(lit, 0.74, 0.07) * 0.42) * cover);
    });
  }

  const bump = (value, centre, width) => Math.exp(-(((value - centre) / width) ** 2));

  MAIN.metal = { makeLayer, metal, glass };
})();
