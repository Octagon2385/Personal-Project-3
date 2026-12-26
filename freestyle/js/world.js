// Turns the plan, the day and the selection into a list of things to draw, and of things to point at.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { clamp, lerp, smooth, rgb } = LIVE.math;
  const { land, warehouse: W, story, camera } = LIVE;
  const { UNIT, FLOOR } = W;
  const TINT = Object.fromEntries(Object.entries({ sd: '#a32c7c', mm: '#118087', mint: '#a8dcc4', lamp: '#ff4a24', white: '#ffffff', done: '#5fb394' }).map(([k, v]) => [k, rgb(v)]));

  const GRINDER = rgb('#8a3a70');
  // The ring under a planned grinder has the colour of its tray: Corvane's own plants mint, suppliers petrol.
  const sourceTint = (id) => (story.source(id).kind === 'transfer' ? TINT.mint : TINT.mm);

  let lists = new Map();
  let targets = [];
  const push = (name, x, y, z, yaw = 0, s = 1, tint = TINT.white, effect = 0, pitch = 0) => {
    if (!lists.has(name)) lists.set(name, []);
    const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s];
    lists.get(name).push(x, y, z, yaw, sx, sy, sz, pitch, tint[0], tint[1], tint[2], effect);
  };
  const inside = (name, x, y, z, yaw = 0, s = 1, tint, effect, pitch) => {
    const p = W.toMap(x, y, z);
    push(name, p[0], p[1], p[2], yaw, Array.isArray(s) ? s.map((v) => v * UNIT) : s * UNIT, tint, effect, pitch);
  };
  const target = (doc, x, y, z, r) => targets.push({ doc, x, y, z, r });

  /* ---------- which issues and documents belong to which place ---------- */
  const issues = SUPPLY.issues().map((issue) => {
    const kind = issue.type === 'match' ? 'bill' : issue.area === 'SD' ? 'order' : 'purchase';
    const po = kind === 'bill' ? SUPPLY.purchase(SUPPLY.bill(issue.doc).purchase) : SUPPLY.purchase(issue.doc);
    const at = issue.type === 'short' ? story.ORDER.plant : issue.area === 'SD' ? SUPPLY.order(issue.doc).customer : po.supplier;
    return { ...issue, kind, at };
  });
  const papers = Object.fromEntries(land.places.map(({ id, kind }) => [id,
    kind === 'customer' ? SUPPLY.orders.filter((entry) => entry.customer === id && entry.stage !== 'Paid').map((entry) => ({ kind: 'order', id: entry.id }))
      : kind === 'supplier' ? SUPPLY.purchases.filter((entry) => entry.supplier === id && entry.status !== 'Received').map((entry) => ({ kind: 'purchase', id: entry.id })) : []]));
  const issueOpen = (issue) => !(issue.type === 'short' && story.isCommitted());

  const state = { open: 0, seconds: 0, selected: null, carry: null, route: null, pops: new Map(), planning: false };
  const same = (a, b) => a && b && a.kind === b.kind && a.id === b.id;
  const lit = (doc) => (same(doc, state.selected) ? -1 : 0);

  /* ---------- the map ---------- */
  function beads(path, colour, from = 0, gap = 1.15) {
    const count = Math.floor(path.length / gap);
    const shift = (state.seconds * 0.55) % 1;
    for (let i = 0; i < count; i += 1) {
      const share = ((i + shift) * gap) / path.length;
      if (share < from) continue;
      const p = land.along(path, share);
      push('bead', p.x, p.y + 0.16, p.z, 0, smooth(0, 0.03, share) * smooth(1, 0.97, share) + 0.01, colour);
    }
  }
  function traffic(t) {
    const grow = lerp(1, 2.1, smooth(12, 80, camera.dist)) * UNIT;
    const { trips, main } = story.current();
    trips.forEach((trip) => {
      const planned = trip.source || trip === main;
      const share = story.progress(trip, t);
      const moving = share > 0 && share < 1;
      const waiting = share === 0 && (trip.source || (trip === main && t > trip.leave - 0.5));
      const there = share === 1 && t < trip.arrive + 0.45;
      const chosen = same(trip.doc, state.selected);
      if (!moving && !waiting && !there && !chosen) return;
      const path = land.route(trip.from, trip.to, trip.air);
      const colour = trip.area === 'SD' ? TINT.sd : TINT.mm;
      if (share < 1 && state.open < 0.5 && (moving || chosen || (planned && trip.source))) beads(path, colour, share);
      if (share === 1 && !there) return;
      if (share === 0 && !waiting) return;
      const p = land.along(path, share);
      push(trip.air ? 'plane' : 'truck', p.x, p.y + (trip.air ? 0.28 : 0.05), p.z, p.yaw, grow * (trip.air ? 0.85 : 1), colour, chosen ? -0.8 : 0, -p.climb * 0.7);
      target({ ...trip.doc, trip: trip.key }, p.x, p.y + 0.4, p.z, 1.1);
    });
  }
  function signs(t) {
    land.places.forEach((entry) => {
      const docs = papers[entry.id];
      docs.forEach((doc, i) => {
        const [x, z] = [entry.x + (i - (docs.length - 1) / 2) * 0.85 + 0.5, entry.z + 1.6];
        const trip = story.current().trips.find((item) => item.doc.kind === doc.kind && item.doc.id === doc.id);
        const done = trip && t > trip.arrive;
        push('badge', x, 0, z, 0, 0.85, done ? TINT.done : doc.kind === 'order' ? TINT.sd : TINT.mm, lit(doc));
        target(doc, x, 1, z, 0.6);
      });
      target({ kind: entry.kind, id: entry.id }, entry.x, 1, entry.z, entry.id === land.HOME.id ? 4 : 1.7);
    });
    issues.filter(issueOpen).forEach((issue) => {
      const home = land.place(issue.at);
      const [x, z] = home.id === land.HOME.id ? [home.x + 4.6, home.z + 4.1] : [home.x + 2.05, home.z + 0.5];
      push('alarm', x, 0, z, 0, home.id === land.HOME.id ? 1.5 : 1.15, TINT.white, 0);
      target({ kind: issue.kind, id: issue.doc }, x, 0.4, z, 0.8);
    });
  }

  /* ---------- the warehouse ---------- */
  // How far the finished order has moved out: 0 standing, 1 gone. Pallets follow one another.
  const away = (pallet, t) => smooth(0, 1, (t - (story.current().main.leave - 0.24) - (4 - pallet) * 0.025) / 0.13);
  function pop(key) {
    const start = state.pops.get(key);
    if (start === undefined) return 1;
    const k = (state.seconds - start) / 0.34;
    if (k >= 1) { state.pops.delete(key); return 1; }
    return Math.max(0.01, 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2);
  }
  function racks(t) {
    Object.values(W.racks).forEach((rack) => {
      const boxes = Math.min(rack.room, Math.ceil(story.racked(rack.id, t) / rack.size));
      const doc = { kind: 'material', id: rack.id };
      for (let i = 0; i < boxes; i += 1) { const p = W.shelfSpot(rack, i); inside(rack.id, p[0], p[1], p[2], 0, 1, GRINDER, lit(doc) * 0.35); }
      const p = W.toMap(rack.x, rack.levels, rack.z);
      target(doc, p[0], p[1], p[2], (rack.width / 2) * UNIT);
    });
  }
  function order(t) {
    const { filled, receipts, packing } = story.current();
    const own = story.places();
    const gone = W.PALLETS.map((_, i) => away(i, t));
    const slide = (pallet) => gone[pallet] * 44;
    const shown = (pallet, x) => x + slide(pallet) < 31;
    const glow = lit({ kind: 'order', id: story.ORDER.id }) * 0.25;

    W.PALLETS.forEach((x, i) => {
      if (!shown(i, x)) return;
      inside('pallet', x + slide(i), FLOOR, 13.5);
      inside('pallet', x + slide(i), FLOOR, 5.35, 0, [1, 1, 2.75]);
      const wrap = smooth(0, 1, (t - packing[0] - 0.08 - i * 0.1) / 0.16);
      if (wrap > 0) inside('shroud', x + slide(i), FLOOR + 0.27 + (1 - wrap) * 7, 13.5, 0, wrap < 0.05 ? 0.01 : 1);
    });
    W.machineSpots.forEach((p) => { if (shown(p.pallet, p.x)) inside('CM-200', p.x + slide(p.pallet), FLOOR + 0.29, p.z, 0, 1, TINT.white, glow); });
    W.ready.forEach((p) => { if (shown(p.pallet, p.x)) inside('GR-064', p.x + slide(p.pallet), FLOOR + 0.29, p.z, 0, 1, GRINDER, glow); });
    if (gone[4] < 0.8) {
      inside('pallet', W.KITS.x + gone[4] * 20, FLOOR, W.KITS.z);
      W.kitSpots.forEach((p) => inside('WF-010', p.x + gone[4] * 20, FLOOR + 0.29, p.z, 0, 1));
    }

    const queue = {};
    W.spots.forEach((p, i) => {
      if (!shown(p.pallet, p.x)) return;
      const receipt = receipts.find((entry) => entry.source === filled[i]);
      const n = (queue[receipt.source] = (queue[receipt.source] || 0) + 1) - 1;
      const x = p.x + slide(p.pallet);
      const y = FLOOR + 0.3;
      const start = receipt.ready + n * 0.006;
      const k = clamp((t - start) / 0.1);
      if (k < 1) inside('socket', x, y, p.z, 0, 1, own[i] ? sourceTint(own[i]) : TINT.lamp);
      if (t >= receipt.arrive && k < 1) {
        // Arrived goods wait at the dock until the receipt is checked, then hop to their place.
        const from = W.arrivals[arrivalIndex(receipts, receipt, n)];
        const e = smooth(0, 1, k);
        inside('GR-064', lerp(from.x, x, e), lerp(FLOOR, y, e) + Math.sin(Math.PI * k) * 5, lerp(from.z, p.z, e), 0, 1, GRINDER);
      } else if (k === 1) {
        inside('GR-064', x, y, p.z, 0, 1, GRINDER, glow);
      } else if (own[i]) {
        inside('GR-064', x, y, p.z, 0, pop(i), GRINDER, 0.55);
      }
    });
    inside('forklift', ...(t > receipts[0].arrive ? [-15.4, FLOOR, 2.4, 0.9] : [18.6, FLOOR, 2.2, 0.5]));
  }
  const arrivalIndex = (receipts, receipt, n) => receipts.slice(0, receipts.indexOf(receipt)).reduce((sum, entry) => sum + entry.qty, 0) + n;

  function offers() {
    const out = smooth(0.55, 1, state.open) * (story.isCommitted() ? 0 : 1);
    if (!out) return;
    Object.values(W.trays).forEach((tray) => {
      const { kind } = story.source(tray.id);
      const shake = state.shake && state.shake.id === tray.id ? Math.sin((state.seconds - state.shake.at) * 60) * 0.18 * clamp(1 - (state.seconds - state.shake.at) / 0.4) : 0;
      const y = FLOOR - (1 - out) * 3;
      inside(`tray-${tray.id}`, tray.x + shake, y, tray.z, 0, 1, kind === 'transfer' ? TINT.mint : TINT.mm, lit({ kind: 'source', id: tray.id }) * 0.3);
      const have = story.left(tray.id) - (state.carry && state.carry.id === tray.id ? 1 : 0);
      for (let i = 0; i < have; i += 1) { const p = W.traySpot(tray, i); inside('GR-064', p[0] + shake, y + 0.42, p[2], 0, out, GRINDER); }
    });
  }

  function compose(t) {
    lists = new Map();
    targets = [];
    ['ground', 'trees', 'buildings', 'counter'].forEach((name) => push(name, 0, 0, 0));
    traffic(t);
    signs(t);
    const lift = smooth(0, 1, state.open);
    inside('shell', 0, 0, 0);
    inside('lid', 0, W.H, -W.D / 2, 0, 1, TINT.white, 0, -lift * 1.86);
    inside('front', 0, FLOOR, W.D / 2 + 0.1, 0, 1, TINT.white, 0, (lift * Math.PI) / 2);
    if (state.open > 0) { racks(t); order(t); offers(); }
    if (state.carry) {
      const { x, z } = state.carry;
      const wobble = Math.sin(state.seconds * 7) * 0.05;
      if (state.open > 0.5) inside('GR-064', x, 2.6, z + 0.5, wobble, 1.35, GRINDER);
      else push('GR-064', x, 1.6, z, wobble, 2.6, GRINDER);
      if (state.carry.path) state.carry.path.forEach((p) => push('bead', p[0], p[1], p[2], 0, 1.1, TINT.mm));
    }
    return lists;
  }
  const busy = () => state.pops.size > 0 || !!state.carry || (state.shake && state.seconds - state.shake.at < 0.45);

  // The closest thing under a point on screen; small things win over the places they stand at.
  function pick(px, py, reach = 0) {
    let best = null;
    targets.forEach((item) => {
      const deep = state.open > 0.5;
      const indoor = item.doc.kind === 'material';
      if (deep !== indoor && !(deep && item.doc.trip)) return;
      const p = camera.project(item.x, item.y, item.z);
      if (!p) return;
      const r = Math.max(item.r * p.size, 14) + reach;
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < r && (!best || r < best.r)) best = { r, doc: item.doc };
    });
    return best && best.doc;
  }

  LIVE.world = { state, compose, busy, pick, issues, issueOpen, papers, targets: () => targets,  };
})();
