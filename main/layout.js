// Reads where the page put its parts and lays the pipework between them.
(() => {
  'use strict';
  const { line, makePath, distanceNear, pointAt } = MAIN.geometry;
  const { makeLayer, glass } = MAIN.tubes;
  const ROWS = 5;
  const COLUMNS = 4; // in each of the three blocks

  function measure(hero, taps) {
    const base = hero.getBoundingClientRect();
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left - base.left, top: r.top - base.top, right: r.right - base.left, bottom: r.bottom - base.top, x: (r.left + r.right) / 2 - base.left, y: (r.top + r.bottom) / 2 - base.top };
    };
    const styles = getComputedStyle(hero);
    const radius = parseFloat(styles.getPropertyValue('--pipe'));
    const stacked = styles.getPropertyValue('--stacked').trim() === 'yes';
    const box = rect(document.getElementById('tank'));
    const doors = [...document.querySelectorAll('.door')].map(rect);
    const dome = (box.bottom - box.top) * 0.27;
    const tank = { left: box.left + dome, right: box.right - dome, y: box.y, radius: (box.bottom - box.top) / 2, dome };
    const bend = radius * 2.1;
    const out = { x: box.right - radius * 0.3, y: box.y };
    const ring = rect(document.getElementById('customer-ring'));

    const inside = radius * (stacked ? 3 : 4.6); // the pipes end behind the glass doors
    let routes;
    if (stacked) {
      const side = base.width - radius - 10;
      const low = doors[0].top - radius - 12;
      const fork = { x: doors[1].x + bend, y: low };
      const shared = [out, { x: side, y: box.y }, { x: side, y: low }, fork];
      routes = doors.map((door) => makePath([...shared, { x: door.x, y: low }, { x: door.x, y: door.top + inside }], Math.min(bend, radius + 11)));
      ring.x = side;
    } else {
      const fork = doors[0].left - radius * 2.6;
      const clear = radius * 1.42 + 8;
      const entries = [Math.max(doors[0].top + clear, Math.min(doors[0].y, box.y - bend * 2.1)), Math.max(doors[1].top + clear, Math.min(doors[1].y, box.y + bend * 4))];
      ring.y = box.y;
      const turn = Math.min(bend, ...entries.map((y) => Math.abs(y - box.y) / 2));
      routes = doors.map((door, i) => makePath([out, { x: fork, y: box.y }, { x: fork, y: entries[i] }, { x: door.left + inside, y: entries[i] }], turn));
    }

    const supply = makePath([{ x: -radius * 6, y: box.y }, { x: box.left + radius * 0.3, y: box.y }], bend);
    const feeders = taps.map((tap) => {
      const from = rect(tap);
      const x = Math.max(tank.left + 12, Math.min(tank.right - 12, from.x));
      const level = (box.bottom + from.top) / 2;
      const points = Math.abs(x - from.x) < 1
        ? [{ x, y: from.y }, { x, y: box.bottom - 3 }]
        : [{ x: from.x, y: from.y }, { x: from.x, y: level }, { x, y: level }, { x, y: box.bottom - 6 }];
      return { x, y: box.bottom, path: makePath(points, Math.min(9, (from.top - box.bottom) / 2.2, Math.abs(x - from.x) / 2)) };
    });

    return {
      width: base.width, height: base.height, radius, inside, tank, routes, supply, feeders,
      customerAt: distanceNear(routes[0], ring), supplierAt: radius * 6 + parseFloat(styles.paddingLeft) + radius * 0.4,
      slots: makeSlots(tank),
    };
  }

  // Three blocks of 4 by 5 boxes: machines, grinders and filter kits.
  function makeSlots(tank) {
    const inner = tank.right - tank.left - 14;
    const size = Math.min(inner / (COLUMNS * 3 + 1.4), tank.radius * 1.5 / ROWS);
    const gap = size * 0.7;
    const width = size * COLUMNS * 3 + gap * 2;
    const left = (tank.left + tank.right - width) / 2;
    const top = tank.y - size * ROWS / 2;
    const slots = [];
    for (let block = 0; block < 3; block += 1) {
      for (let i = 0; i < 20; i += 1) {
        const column = Math.floor(i / ROWS);
        slots.push({ block, x: left + block * (size * COLUMNS + gap) + (column + 0.5) * size, y: top + (ROWS - 1 - (i % ROWS) + 0.5) * size, size: size * 0.92 });
      }
    }
    return slots;
  }

  function uniqueParts(paths) {
    const seen = new Set();
    return paths.flatMap((path) => path.parts).filter((part) => {
      const key = [part.a.x, part.a.y, part.b.x, part.b.y].map(Math.round).join();
      return seen.has(key) ? false : seen.add(key);
    });
  }

  function piece(part, from, length) {
    const { x, y } = MAIN.geometry.unit(part.a, part.b);
    return line({ x: part.a.x + x * from, y: part.a.y + y * from }, { x: part.a.x + x * (from + length), y: part.a.y + y * (from + length) });
  }

  // A short sleeve around a pipe, centred on a distance along it.
  function sleeve(path, at, length) {
    const { x, y, angle } = pointAt(path, at);
    const half = { x: Math.cos(angle) * length / 2, y: Math.sin(angle) * length / 2 };
    return line({ x: x - half.x, y: y - half.y }, { x: x + half.x, y: y + half.y });
  }

  function draw(plan, back, front) {
    const area = plan.width * plan.height;
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(6e6 / area));
    const { radius: r, tank } = plan;
    const parts = uniqueParts([plan.supply, ...plan.routes]);
    const isGlass = (part) => part.type === 'line' && part.length > r * 2.4;

    drawBack(back, plan, parts, scale);

    const layer = makeLayer(plan.width, plan.height, scale);
    parts.forEach((part) => glass(layer, part, r));
    plan.feeders.forEach(({ path }) => {
      path.parts.forEach((part) => glass(layer, part, r * 0.3));
      glass(layer, sleeve(path, path.length - 4, 8), r * 0.46, 'thick');
    });
    parts.filter((part) => part.type === 'line' && part.length > r * 2.4).forEach((part) => {
      glass(layer, piece(part, 0, r * 0.42), r * 1.2, 'thick');
      glass(layer, piece(part, part.length - r * 0.42, r * 0.42), r * 1.2, 'thick');
    });
    plan.routes.forEach((route) => glass(layer, sleeve(route, route.length - plan.inside - r * 0.3, r * 0.5), r * 1.42, 'thick'));

    glass(layer, line({ x: tank.left, y: tank.y }, { x: tank.right, y: tank.y }), tank.radius);
    const round = (t) => Math.sqrt(Math.max(0, 1 - t * t));
    const domeRadius = (t) => r + (tank.radius - r) * round(t);
    const domeSlope = (t) => Math.min(5, (tank.radius - r) / tank.dome * t / Math.max(0.05, round(t)));
    [[tank.left, -1], [tank.right, 1]].forEach(([x, way]) => {
      glass(layer, line({ x, y: tank.y }, { x: x + way * tank.dome, y: tank.y }), tank.radius, 'clear', domeRadius, domeSlope);
      glass(layer, line({ x: x - 5, y: tank.y }, { x: x + 5, y: tank.y }), tank.radius + 4, 'thick');
    });
    glass(layer, sleeve(plan.supply, plan.supplierAt, r * 1.5), r * 1.32, 'petrol');
    glass(layer, sleeve(plan.routes[0], plan.customerAt, r * 1.5), r * 1.32, 'plum');

    front.width = layer.w;
    front.height = layer.h;
    front.getContext('2d').putImageData(layer.image, 0, 0);
    return scale;
  }

  function trace(context, parts) {
    context.beginPath();
    parts.forEach((part) => {
      context.moveTo(part.a.x, part.a.y);
      if (part.type === 'line') context.lineTo(part.b.x, part.b.y);
      else context.arc(part.centre.x, part.centre.y, part.radius, part.angle, part.angle + part.turn * Math.PI / 2, part.turn < 0);
    });
  }

  // The soft shadow under the glass, and the light it lets through.
  function drawBack(canvas, plan, parts, scale) {
    const { tank, radius: r } = plan;
    canvas.width = Math.round(plan.width * scale);
    canvas.height = Math.round(plan.height * scale);
    const context = canvas.getContext('2d');
    context.scale(scale, scale);
    const shade = (list, width) => {
      context.lineWidth = width;
      context.lineCap = 'butt';
      trace(context, list);
      context.stroke();
    };

    // The shape itself is drawn off-canvas, so only its shadow lands here.
    const away = 5000;
    context.save();
    context.translate(-away, 0);
    context.shadowColor = 'rgba(16, 66, 74, 0.3)';
    context.shadowBlur = 20 * scale;
    context.shadowOffsetX = (away + 10) * scale;
    context.shadowOffsetY = 20 * scale;
    context.strokeStyle = '#000';
    shade(parts, r * 1.9);
    shade([line({ x: tank.left - tank.dome * 0.8, y: tank.y }, { x: tank.right + tank.dome * 0.8, y: tank.y })], tank.radius * 1.9);
    plan.feeders.forEach(({ path }) => shade(path.parts, r * 0.5, 'butt'));
    context.restore();

    context.strokeStyle = 'rgba(236, 252, 247, 0.62)';
    shade(parts, r * 1.8);
    shade([line({ x: tank.left - tank.dome * 0.5, y: tank.y }, { x: tank.right + tank.dome * 0.5, y: tank.y })], tank.radius * 1.8);
  }

  MAIN.layout = { measure, draw };
})();
