// Runs the picture: when to draw, how sharp, where the camera is and how it gets there.
(() => {
  'use strict';
  const { LIVE } = window;
  const { clamp, ease, smooth } = LIVE.math;
  const { camera, world, story, land, warehouse: W, renderer, flat } = LIVE;

  const LEVELS = [
    { ratio: 2, shadow: 2048, samples: 16 }, { ratio: 1.5, shadow: 2048, samples: 12 }, { ratio: 1.25, shadow: 1024, samples: 9 },
    { ratio: 1, shadow: 1024, samples: 7 }, { ratio: 0.75, shadow: 1024, samples: 5 },
  ];
  const REST = 25000; // idle motion stops after this many milliseconds without input
  const GROUND = [0.52, 0.66, 0.60];
  const COUNTER = [0.86, 0.79, 0.84];

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = document.getElementById('scene');
  const plain = document.getElementById('flat');
  const listeners = [];
  let mode = 'none';
  let level = 0;
  let flight = null;
  let last = 0;
  let drawn = 0;
  let frame = 0;
  let dirty = true;
  let moved = true;
  let touched = performance.now();
  let motion = !calm.matches;
  let slow = [];
  const timing = { frames: 0, cpu: 0 };

  function build() {
    if (!renderer.start(scene)) return false;
    Object.entries(LIVE.models.meshes()).forEach(([name, shape]) => renderer.mesh(name, shape, name === 'bead' || name === 'socket' ? 'never' : 'always'));
    Object.values(W.trays).forEach((tray) => { const shape = new LIVE.Shape(); LIVE.models.tray(shape, tray.w, tray.d); renderer.mesh(`tray-${tray.id}`, shape); });
    Object.entries({ ground: land.ground(), trees: land.trees(), buildings: land.buildings(), counter: land.counter(), shell: W.shell(), lid: W.lid(), front: W.front() })
      .forEach(([name, shape]) => renderer.mesh(name, shape, ['ground', 'trees', 'buildings', 'counter'].includes(name) ? 'afar' : 'always'));
    renderer.printSheet(LIVE.models.printSheet());
    return true;
  }
  function use(next) {
    mode = next;
    camera.flat = mode === 'flat';
    camera.keep();
    scene.hidden = mode !== 'raised';
    plain.hidden = mode !== 'flat';
    document.body.dataset.mode = mode;
    resize();
  }
  function start() {
    let works = false;
    try { works = !/[?&]flat\b/.test(window.location.search) && build(); } catch (error) { console.warn('The 3D view could not start, so the flat view is used.', error); }
    use(works ? 'raised' : 'flat');
    if (works) document.fonts.load('800 40px Anybody').then(() => { if (mode === 'raised') { renderer.printSheet(LIVE.models.printSheet()); wake(); } });
    scene.addEventListener('webglcontextlost', (event) => { event.preventDefault(); use('flat'); });
    scene.addEventListener('webglcontextrestored', () => { try { if (build()) use('raised'); } catch { use('flat'); } });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else wake(); });
    calm.addEventListener('change', () => setMotion(!calm.matches));
    ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((name) => window.addEventListener(name, () => { touched = performance.now(); if (motion) request(); }, { passive: true }));
  }

  function resize() {
    camera.width = window.innerWidth;
    camera.height = window.innerHeight;
    [scene, plain].forEach((canvas) => {
      const ratio = Math.min(window.devicePixelRatio || 1, canvas === plain ? 2 : LEVELS[level].ratio);
      const size = [Math.round(camera.width * ratio), Math.round(camera.height * ratio)];
      if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
    });
    listeners.forEach((fn) => fn('resize'));
    if (home && !flight) { camera.inset = inset; Object.assign(camera, poses[home.name](...home.args)); }
    wake();
  }

  /* ---------- the loop ---------- */
  function request() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }
  function wake() { dirty = true; moved = true; request(); }
  const idling = () => motion && mode === 'raised' && performance.now() - touched < REST;
  function tick(now) {
    frame = 0;
    const step = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    if (last) measure(now - last);
    last = now;
    if (flight) glide(now);
    listeners.forEach((fn) => fn('tick', step));
    const lively = !!flight || story.clock.playing || world.busy();
    if (lively || dirty || (idling() && now - drawn > 31)) {
      if (lively || idling()) world.state.seconds += drawn ? Math.min(0.1, (now - drawn) / 1000) : step;
      const began = performance.now();
      draw(!moved && !lively);
      timing.cpu += performance.now() - began;
      timing.frames += 1;
      drawn = now;
      dirty = false;
      moved = false;
    }
    if (flight || story.clock.playing || world.busy() || dirty || idling()) request(); else last = 0;
  }
  function draw(still) {
    camera.update();
    const near = smooth(12, 7, Math.hypot(camera.x - land.HOME.x, camera.z - land.HOME.y));
    world.state.open = clamp((Math.log(80) - Math.log(camera.dist)) / (Math.log(80) - Math.log(40))) * near;
    const lists = world.compose(story.clock.t);
    if (mode === 'raised') {
      renderer.upload(lists);
      const pulse = motion ? 0.5 + 0.5 * Math.sin(world.state.seconds * 2.6) : 0.7;
      renderer.render(camera, { quality: LEVELS[level], pulse, still, ground: GROUND, clear: COUNTER });
    } else flat.draw(plain, lists);
    listeners.forEach((fn) => fn('draw'));
  }
  // Steps the quality down when frames keep coming late, and gives up on 3D when even that is too slow.
  function measure(gap) {
    if (gap > 2000 || mode !== 'raised') return;
    slow.push(gap);
    const total = slow.reduce((sum, v) => sum + v, 0);
    if (slow.length < 24 && !(slow.length > 4 && total > 1200)) return;
    const mean = slow.sort((a, b) => a - b).slice(1, -2).reduce((sum, v) => sum + v, 0) / (slow.length - 3);
    slow = [];
    if (mean > 23 && level < LEVELS.length - 1) { level += 1; resize(); } else if (mean > 130 && level === LEVELS.length - 1) use('flat');
  }

  /* ---------- the camera's places ---------- */
  const box = (x0, x1, z0, z1, y = 0) => [[x0, 0, z0], [x1, 0, z0], [x0, 0, z1], [x1, 0, z1], [x0, y, z0], [x1, y, z0]];
  const free = () => ({ w: camera.width - camera.inset.left - camera.inset.right, h: camera.height - camera.inset.top - camera.inset.bottom });
  const poses = {
    map() {
      const { w, h } = free();
      const portrait = w / h < 0.95;
      return camera.fit(box(portrait ? 2 : -1, 96, portrait ? 4 : 1, 73, 3), portrait ? { yaw: -1.2, pitch: 1.02, margin: 0.98 } : { yaw: -0.12, pitch: 0.86, margin: 1.0 });
    },
    warehouse() {
      const { w, h } = free();
      const tall = w / h < 1.3 || camera.width < 760;
      W.arrange(tall);
      const last = Math.max(...Object.values(W.trays).map((tray) => tray.z + tray.d / 2));
      const wide = tall ? 13.6 : 23.4;
      const points = [[-wide, 0, tall ? 3 : 0], [wide, 0, tall ? 3 : 0], [-wide, 0, last + 3.4], [wide, 0, last + 3.4], ...(tall || h < 560 ? [] : [[-8, 5, -8], [8, 5, -8]])].map((p) => W.toMap(...p));
      return camera.fit(points, { yaw: 0, pitch: tall ? 1.02 : 0.72, margin: 1.02 });
    },
    floor() { // the whole hall
      const points = [[-33, 0, -17], [33, 0, -17], [-33, 0, 21], [33, 0, 21], [-30, 8, -19], [30, 8, -19]].map((p) => W.toMap(...p));
      return camera.fit(points, { yaw: 0.16, pitch: 0.66 });
    },
    order() {
      const points = [[-14, 0, -2], [19, 0, -2], [-14, 0, 19], [19, 0, 19]].map((p) => W.toMap(...p));
      return camera.fit(points, { yaw: -0.14, pitch: 0.72 });
    },
    rack(id) {
      const rack = W.racks[id];
      const half = Math.max(5, rack.width / 2 + 1.5);
      const points = [-half, half].flatMap((x) => [[rack.x + x, 0, rack.z + 1.5], [rack.x + x, rack.levels * 1.95 + 2, rack.z + 1.5]]).map((p) => W.toMap(...p));
      return camera.fit(points, { yaw: 0, pitch: 0.42 });
    },
    around(ids, spread = 9) {
      const points = ids.map((id) => land.place(id)).flatMap((p) => box(p.x - spread, p.x + spread, p.z - spread * 0.8, p.z + spread * 0.8, 2));
      return camera.fit(points, { yaw: poses.map().yaw, pitch: 0.8 });
    },
  };
  // Goes to a pose and stays there when the free space changes, until the visitor moves the camera.
  let home = null;
  let inset = { ...camera.inset };
  function go(name, args = [], seconds = 1.7) {
    home = { name, args };
    const now = camera.inset;
    camera.inset = inset;
    const pose = poses[name](...args);
    camera.inset = now;
    return fly(pose, seconds);
  }
  // The opening move: from close above the warehouse out to the whole map.
  function arrive() {
    camera.inset = inset;
    const pose = poses.map();
    Object.assign(camera, pose);
    if (calm.matches) { wake(); return; }
    Object.assign(camera, { dist: pose.dist * 0.55, yaw: pose.yaw + 0.5, pitch: camera.flat ? pose.pitch : 0.55 });
    go('map', [], 2.6);
  }
  function setInset(next) {
    const same = Object.keys(next).every((key) => Math.abs(next[key] - inset[key]) < 1);
    inset = next;
    if (same) return;
    if (flight || home) { if (home) go(home.name, home.args, 0.7); } else fly(camera.pose(), 0.4);
  }
  function fly(pose, seconds) {
    if (calm.matches || !motion) { stop(); Object.assign(camera, pose, { inset }); wake(); return Promise.resolve(); }
    return new Promise((done) => {
      if (flight) flight.done();
      flight = { from: camera.pose(), to: pose, fromInset: { ...camera.inset }, began: performance.now(), length: seconds * 1000, done };
      moved = true;
      request();
    });
  }
  function glide(now) {
    const t = clamp((now - flight.began) / flight.length);
    Object.assign(camera, camera.between(flight.from, flight.to, ease(t)));
    camera.inset = Object.fromEntries(Object.keys(inset).map((key) => [key, flight.fromInset[key] + (inset[key] - flight.fromInset[key]) * ease(t)]));
    moved = true;
    if (t === 1) { const { done } = flight; flight = null; done(); }
  }
  function stop() { if (flight) { const { done } = flight; flight = null; done(); } }
  // The visitor takes over the camera.
  function take(change) { stop(); home = null; camera.inset = inset; change(); camera.keep(); wake(); }
  function setMotion(on) { motion = on; if (!on) stop(); touched = performance.now(); listeners.forEach((fn) => fn('motion')); wake(); }

  LIVE.stage = {
    start, arrive, wake, go, take, setInset, at: () => home && home.name, setMotion, isCalm: () => calm.matches || !motion, hasMotion: () => motion, listen: (fn) => listeners.push(fn),
    mode: () => mode, level: () => level, timing, isInside: () => world.state.open > 0.5,
  };
})();
