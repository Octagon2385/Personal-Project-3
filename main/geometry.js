// Pipes are paths made of straight lines and round bends. Lengths are in CSS pixels.
window.MAIN = {};
(() => {
  'use strict';

  const line = (a, b) => ({ type: 'line', a, b, length: Math.hypot(b.x - a.x, b.y - a.y) });

  // Turns corner points into lines joined by bends of the given radius.
  function makePath(points, radius) {
    const parts = [];
    let from = points[0];
    for (let i = 1; i < points.length; i += 1) {
      const corner = points[i];
      const next = points[i + 1];
      const into = unit(points[i - 1], corner);
      const out = next && unit(corner, next);
      const turn = next ? into.x * out.y - into.y * out.x : 0;
      if (Math.abs(turn) < 0.01) {
        parts.push(line(from, corner));
        from = corner;
      } else {
        const start = { x: corner.x - into.x * radius, y: corner.y - into.y * radius };
        const end = { x: corner.x + out.x * radius, y: corner.y + out.y * radius };
        const centre = { x: start.x + out.x * radius, y: start.y + out.y * radius };
        parts.push(line(from, start));
        parts.push({
          type: 'bend', centre, radius, turn: Math.sign(turn), a: start, b: end,
          angle: Math.atan2(start.y - centre.y, start.x - centre.x), length: radius * Math.PI / 2,
        });
        from = end;
      }
    }
    const real = parts.filter((part) => part.length > 0.01);
    return { parts: real, length: real.reduce((sum, part) => sum + part.length, 0) };
  }

  function unit(a, b) {
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  }

  // The point and direction at a distance along the path.
  function pointAt(path, distance) {
    let left = Math.max(0, distance);
    const part = path.parts.find((each) => {
      if (left <= each.length) return true;
      left -= each.length;
      return false;
    }) || path.parts[path.parts.length - 1];
    if (part.type === 'line') {
      const dir = unit(part.a, part.b);
      const along = Math.min(left, part.length);
      return { x: part.a.x + dir.x * along, y: part.a.y + dir.y * along, angle: Math.atan2(dir.y, dir.x) };
    }
    const angle = part.angle + part.turn * left / part.radius;
    return {
      x: part.centre.x + Math.cos(angle) * part.radius, y: part.centre.y + Math.sin(angle) * part.radius,
      angle: angle + part.turn * Math.PI / 2,
    };
  }

  function distanceNear(path, target) {
    let best = 0;
    let closest = Infinity;
    for (let s = 0; s <= path.length; s += 2) {
      const point = pointAt(path, s);
      const gap = Math.hypot(point.x - target.x, point.y - target.y);
      if (gap < closest) { closest = gap; best = s; }
    }
    return best;
  }

  MAIN.geometry = { line, makePath, pointAt, distanceNear, unit };
})();
