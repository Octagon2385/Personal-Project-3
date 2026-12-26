// Pointer, touch and keyboard control of the scene, including moving grinders by hand.
(() => {
  'use strict';
  const { LIVE } = window;
  const { camera, stage, story, world, warehouse: W, labels, land } = LIVE;
  const surface = document.getElementById('surface');
  const pointers = new Map();
  let gesture = null;
  let say = () => {};
  let choose = () => {};

  const PLACE_Y = (W.FLOOR + 0.5) * W.UNIT;
  const floorAt = (x, y) => { const p = camera.ground(x, y, PLACE_Y); return W.fromMap(p.x, p.z); };
  const unit = () => camera.pixels * W.UNIT; // pixels per warehouse unit

  function trayAt(x, y) {
    const [u, v] = floorAt(x, y);
    return Object.values(W.trays).find((tray) => {
      const [w, d] = [tray.w, tray.d].map((size) => Math.max(size / 2 + 0.3, 22 / unit()));
      return Math.abs(u - tray.x) < w && v > tray.z - d - 1 && v < tray.z + d;
    });
  }
  const spotNear = (u, v, reach) => W.spots.map((p, i) => ({ i, d: Math.hypot(p.x - u, p.z - v) })).filter((p) => p.d < reach).sort((a, b) => a.d - b.d);

  /* ---------- moving grinders ---------- */
  function grab(id, x, y, inside) {
    if (story.left(id) < 1) { refuse(id); return null; }
    story.begin();
    world.state.carry = { id, x: 0, z: 0 };
    return { type: 'carry', id, inside, moved: 0, from: [x, y] };
  }
  function refuse(id) {
    const { max } = story.source(id);
    world.state.shake = { id, at: world.state.seconds };
    LIVE.sound.play('stop');
    say(`${labels.sourceName(id)} has no more. ${max} is the most it can send.`);
    stage.wake();
  }
  function carry(x, y) {
    const { id, inside } = gesture;
    if (!inside) {
      const p = camera.ground(x, y, 0.5);
      const from = land.place(story.source(id).from);
      const [dx, dz] = [p.x - from.x, p.z - from.z];
      const n = Math.floor(Math.hypot(dx, dz) / 1.4);
      Object.assign(world.state.carry, { x: p.x, z: p.z, path: Array.from({ length: n }, (_, i) => { const t = (i + 1) / (n + 1); return [from.x + dx * t, 0.5 + Math.sin(Math.PI * t) * 2.5, from.z + dz * t]; }) });
      gesture.over = Math.hypot(p.x - land.HOME.x, p.z - land.HOME.y) < 7;
      stage.wake();
      return;
    }
    const [u, v] = floorAt(x, y);
    const [pu, pv] = gesture.spot || [u, v];
    const steps = Math.max(1, Math.ceil(Math.hypot(u - pu, v - pv) / 0.4));
    const reach = Math.max(0.62, Math.min(1.1, 11 / unit()));
    for (let k = 1; k <= steps; k += 1) {
      spotNear(pu + ((u - pu) * k) / steps, pv + ((v - pv) * k) / steps, reach).forEach(({ i }) => {
        if (story.places()[i]) return;
        if (story.fill(i, id)) { gesture.moved += 1; world.state.pops.set(i, world.state.seconds); LIVE.sound.play('set', gesture.moved); } else if (!gesture.refused) { gesture.refused = true; refuse(id); }
      });
    }
    gesture.spot = [u, v];
    Object.assign(world.state.carry, { x: u, z: v });
    stage.wake();
  }
  function lift(x, y) {
    const [u, v] = floorAt(x, y);
    spotNear(u, v, Math.max(0.62, 10 / unit())).forEach(({ i }) => { if (story.clear(i)) { gesture.moved += 1; LIVE.sound.play('lift'); } });
    stage.wake();
  }
  const count = (n) => `${n} ${n === 1 ? 'grinder' : 'grinders'}`;
  function drop() {
    const { type, id, inside, over } = gesture;
    if (type === 'carry') {
      world.state.carry = null;
      if (!inside && over) {
        const had = story.used(id);
        for (let i = 0; i < story.PLACES && story.left(id); i += 1) if (story.fill(i, id)) gesture.moved += 1;
        if (story.used(id) > had) LIVE.sound.play('set', 3);
      }
      story.end();
      if (gesture.moved) { if (!gesture.refused) say(`${count(gesture.moved)} from ${labels.sourceName(id)}. ${story.empty() ? `${story.empty()} places still empty.` : 'All 42 places are full.'}`); } else say(inside ? 'Drag the grinders over the red empty places.' : 'Drop the grinders on Aldermoor.');
    } else {
      story.end();
      say(`${count(gesture.moved)} taken back.`);
    }
    stage.wake();
  }

  /* ---------- pointers ---------- */
  const under = (x, y, touch) => labels.hit(x, y, touch ? 6 : 0) || world.pick(x, y, touch ? 10 : 0);
  function down(event) {
    if (event.button > 2) return;
    surface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      if (gesture && (gesture.type === 'carry' || gesture.type === 'lift')) drop();
      gesture = { type: 'pinch', ...spread() };
      return;
    }
    if (pointers.size > 2) return;
    const [x, y, touch] = [event.clientX, event.clientY, event.pointerType === 'touch'];
    const free = event.button === 0 && !story.isCommitted() && !world.state.show;
    const doc = labels.hit(x, y, touch ? 4 : 0);
    if (free && stage.isInside()) {
      const tray = doc && doc.kind === 'source' ? W.trays[doc.id] : !doc && trayAt(x, y);
      if (tray) { gesture = grab(tray.id, x, y, true); if (gesture) carry(x, y); return; }
      const [u, v] = floorAt(x, y);
      const near = !doc && spotNear(u, v, Math.max(0.62, 12 / unit())).find(({ i }) => story.places()[i]);
      if (near) { story.begin(); gesture = { type: 'lift', moved: 0 }; lift(x, y); return; }
    } else if (free && world.state.planning) {
      const at = doc || world.pick(x, y, touch ? 10 : 0);
      const id = at && (at.kind === 'source' ? at.id : at.kind === 'supplier' || at.kind === 'plant' ? ['kessel', '1020', '1030', 'sorano', 'dray'].find((key) => story.source(key).from === at.id) : null);
      if (id) { gesture = grab(id, x, y, false); if (gesture) carry(x, y); return; }
    }
    gesture = { type: event.button === 2 || event.shiftKey ? 'turn' : 'pan', x, y, far: 0, touch, grip: camera.ground(x, y), began: performance.now() };
  }
  function spread() {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  function zoom(x, y, factor) {
    stage.take(() => {
      const before = camera.ground(x, y);
      camera.dist *= factor;
      camera.keep();
      camera.update();
      const after = camera.ground(x, y);
      camera.x += before.x - after.x;
      camera.z += before.z - after.z;
    });
  }
  function move(event) {
    const at = pointers.get(event.pointerId);
    const [x, y] = [event.clientX, event.clientY];
    if (!at) { if (event.pointerType === 'mouse') point(x, y); return; }
    const [dx, dy] = [x - at.x, y - at.y];
    Object.assign(at, { x, y });
    if (!gesture) return;
    if (gesture.type === 'pinch') {
      if (pointers.size < 2) return;
      const next = spread();
      zoom(next.x, next.y, gesture.gap / next.gap);
      stage.take(() => {
        const [a, b] = [camera.ground(gesture.x, gesture.y), camera.ground(next.x, next.y)];
        camera.x += a.x - b.x;
        camera.z += a.z - b.z;
        camera.yaw += Math.atan2(Math.sin(next.angle - gesture.angle), Math.cos(next.angle - gesture.angle));
      });
      Object.assign(gesture, next);
    } else if (gesture.type === 'carry') carry(x, y);
    else if (gesture.type === 'lift') lift(x, y);
    else {
      gesture.far += Math.abs(dx) + Math.abs(dy);
      if (gesture.far < 6) return;
      surface.dataset.grip = 'true';
      stage.take(() => {
        if (gesture.type === 'turn') { camera.yaw -= dx * 0.006; camera.pitch += dy * 0.005; return; }
        const p = camera.ground(x, y);
        camera.x += gesture.grip.x - p.x;
        camera.z += gesture.grip.z - p.z;
      });
      camera.update();
    }
  }
  function up(event) {
    if (!pointers.delete(event.pointerId) || !gesture) return;
    delete surface.dataset.grip;
    if (gesture.type === 'carry' || gesture.type === 'lift') drop();
    else if (gesture.type !== 'pinch' && gesture.far < 6 && event.type === 'pointerup') choose(under(gesture.x, gesture.y, gesture.touch));
    gesture = pointers.size && gesture.type === 'pinch' ? { type: 'pan', far: 9, grip: camera.ground(...Object.values([...pointers.values()][0])) } : null;
    if (event.pointerType === 'mouse') point(event.clientX, event.clientY);
  }
  function point(x, y) {
    const doc = under(x, y);
    const [u, v] = floorAt(x, y);
    const grabbable = !story.isCommitted() && (stage.isInside() ? trayAt(x, y) || spotNear(u, v, 0.62).some(({ i }) => story.places()[i]) : doc && doc.kind === 'source');
    surface.style.cursor = grabbable ? 'grab' : doc ? 'pointer' : '';
    const was = world.state.hover;
    if ((was && was.id) !== (doc && doc.id)) { world.state.hover = doc || null; stage.wake(); }
  }
  function wheel(event) {
    event.preventDefault();
    const amount = event.deltaMode ? event.deltaY * 30 : event.deltaY;
    if (gesture) return;
    zoom(event.clientX, event.clientY, Math.exp(Math.max(-140, Math.min(140, amount)) * 0.0022));
  }
  function key(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = camera.dist * 0.05;
    const slide = (r, f) => () => stage.take(() => { const [s, c] = [Math.sin(camera.yaw), Math.cos(camera.yaw)]; camera.x += (r * c + f * s) * step; camera.z += (f * c - r * s) * step; });
    const middle = [camera.inset.left + (camera.width - camera.inset.left - camera.inset.right) / 2, camera.inset.top + (camera.height - camera.inset.top - camera.inset.bottom) / 2];
    const keys = {
      ArrowLeft: slide(-1, 0), ArrowRight: slide(1, 0), ArrowUp: slide(0, -1), ArrowDown: slide(0, 1),
      '+': () => zoom(...middle, 0.85), '=': () => zoom(...middle, 0.85), '-': () => zoom(...middle, 1.18),
      q: () => stage.take(() => { camera.yaw -= 0.12; }), e: () => stage.take(() => { camera.yaw += 0.12; }),
    };
    const act = keys[event.key] || keys[event.key.toLowerCase()];
    if (act) { event.preventDefault(); act(); }
  }

  surface.addEventListener('pointerdown', down);
  surface.addEventListener('pointermove', move);
  surface.addEventListener('pointerup', up);
  surface.addEventListener('pointercancel', up);
  surface.addEventListener('pointerleave', () => { if (!gesture && world.state.hover) { world.state.hover = null; stage.wake(); } });
  surface.addEventListener('wheel', wheel, { passive: false });
  surface.addEventListener('contextmenu', (event) => event.preventDefault());
  surface.addEventListener('keydown', key);

  LIVE.input = { connect(handlers) { say = handlers.say; choose = handlers.choose; } };
})();
