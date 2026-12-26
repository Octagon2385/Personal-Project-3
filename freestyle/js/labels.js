// Name plates over the scene. They never catch the pointer: input.js asks which plate is under it.
// Screen readers get the same information from the panels.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { camera, land, warehouse: W, world, story, stage } = LIVE;
  const layer = document.getElementById('labels');
  const plates = new Map();
  const SHORT = { wait: `Order ${SUPPLY.story.purchase}`, kessel: 'Kessel, by air', dray: 'Dray Catering' };
  const sourceName = (id) => SHORT[id] || story.placeName(story.source(id).from);

  function plate(key) {
    if (!plates.has(key)) {
      const node = document.createElement('div');
      node.className = 'plate';
      layer.append(node);
      plates.set(key, { node, html: '', kind: '' });
    }
    return plates.get(key);
  }

  const sourcesAt = (id) => SUPPLY.sources.filter((entry) => entry.from === id);
  function wanted() {
    const list = [];
    const { selected, hover, planning } = world.state;
    if (stage.isInside()) {
      if (!story.isCommitted()) {
        Object.values(W.trays).forEach((tray) => {
          const entry = story.source(tray.id);
          const left = story.left(tray.id);
          list.push({ key: `t${tray.id}`, rank: 1, doc: { kind: 'source', id: tray.id }, at: W.toMap(tray.x, 0, tray.z + tray.d / 2 + 0.5), below: true, kind: entry.kind === 'transfer' ? 'own' : 'mm', html: `<b>${sourceName(tray.id)}</b><span>${left} left${camera.width < 760 ? '' : `, ${SUPPLY.date(entry.arrives)}`}</span>` });
        });
        const empty = story.empty();
        if (empty) list.push({ key: 'empty', rank: 0, doc: { kind: 'order', id: story.ORDER.id }, at: W.toMap(7.4, 3, 11.6), kind: 'alert', html: `<b>${empty} empty ${empty === 1 ? 'place' : 'places'}</b>` });
      }
      if (hover && hover.kind === 'material') {
        const rack = W.racks[hover.id];
        list.push({ key: 'hover', rank: 0, doc: hover, at: W.toMap(rack.x, rack.levels * 1.95 + 2.4, rack.z), kind: 'plain', html: `<b>${SUPPLY.material(hover.id).name}</b><span>${SUPPLY.number(story.racked(hover.id, story.clock.t))} on the racks</span>` });
      }
      return list;
    }
    const open = world.issues.filter(world.issueOpen);
    land.places.forEach((entry) => {
      const issue = open.find((item) => item.at === entry.id);
      const chosen = selected && selected.id === entry.id;
      const pointed = hover && hover.id === entry.id;
      const isHome = entry.id === land.HOME.id;
      const doc = { kind: entry.kind, id: entry.id };
      const text = isHome && issue ? `${story.empty()} grinders missing` : issue ? { credit: 'Over credit limit', late: 'Late delivery', approval: 'Needs approval', match: 'Invoice too high' }[issue.type] : '';
      const offers = planning && !story.isCommitted() ? sourcesAt(entry.id) : [];
      list.push({
        key: entry.id, doc: isHome && issue ? { kind: 'order', id: issue.doc } : issue ? { kind: issue.kind, id: issue.doc } : doc, rank: isHome || chosen || pointed ? 0 : offers.length ? 1 : issue ? 2 : entry.kind === 'plant' ? 3 : 4,
        at: [entry.x, isHome ? 1.6 : 4.1, entry.z], kind: entry.kind === 'plant' ? 'own' : entry.kind === 'supplier' ? 'mm' : 'sd', alert: !!issue, html: `<b>${entry.name}</b>${text && !offers.length ? `<span>${text}</span>` : ''}`,
      });
      offers.forEach((offer, i) => list.push({ key: `o${offer.id}`, rank: 1, doc: { kind: 'source', id: offer.id }, at: [entry.x, 0, entry.z + 3.1 + i * 0.01], shift: i * 38, below: true, kind: 'offer', html: `<b>${story.left(offer.id)}</b><span>${offer.id === 'wait' ? 'on order' : offer.id === 'kessel' ? 'by air' : 'to send'}</span>` }));
    });
    return list;
  }

  let shown = [];
  function draw() {
    const placed = [];
    const { inset } = camera;
    const area = { l: inset.left + 4, t: inset.top + 2, r: camera.width - inset.right - 4, b: camera.height - inset.bottom - 4 };
    const seen = new Set();
    wanted().sort((a, b) => a.rank - b.rank).forEach((item) => {
      const p = camera.project(...item.at);
      if (!p || p.x < area.l || p.x > area.r || p.y < area.t || p.y > area.b) return;
      const it = plate(item.key);
      if (it.html !== item.html) { it.node.innerHTML = item.html; it.html = item.html; it.w = 0; }
      const kind = `plate ${item.kind}${item.alert ? ' alert' : ''}`;
      if (it.kind !== kind) { it.node.className = kind; it.kind = kind; it.w = 0; }
      if (!it.w) { it.node.hidden = false; it.w = it.node.offsetWidth; it.h = it.node.offsetHeight; }
      const x = Math.round(Math.min(area.r - it.w / 2, Math.max(area.l + it.w / 2, p.x)));
      const base = Math.round(p.y + (item.shift || 0) + (item.below ? 0 : -it.h));
      // Plates under a tray may slip lower to find room. Trouble on the map may sit under its building.
      const box = (item.below ? [0, 20, 40, 60] : item.alert ? [0, it.h + 34] : [0]).map((slip) => ({ l: x - it.w / 2, r: x + it.w / 2, t: base + slip, b: base + slip + it.h, doc: item.doc }))
        .find((b) => b.t >= area.t && b.b <= area.b && !placed.some((o) => b.l < o.r + 3 && b.r > o.l - 3 && b.t < o.b + 2 && b.b > o.t - 2) && !blocked(b));
      if (!box) return;
      placed.push(box);
      seen.add(item.key);
      it.node.hidden = false;
      it.node.style.transform = `translate(${x}px, ${box.t}px) translateX(-50%)`;
    });
    plates.forEach((it, key) => { if (!seen.has(key)) it.node.hidden = true; });
    shown = placed;
  }
  // Boxes of interface that float over the scene.
  let blocks = [];
  const blocked = (box) => blocks.some((o) => box.l < o.right && box.r > o.left && box.t < o.bottom && box.b > o.top);
  function avoid(elements) { blocks = elements.map((element) => element.getBoundingClientRect()).filter((rect) => rect.width); }
  const hit = (x, y, reach = 0) => { const box = shown.find((o) => x > o.l - reach && x < o.r + reach && y > o.t - reach && y < o.b + reach); return box && box.doc; };

  stage.listen((name) => { if (name === 'draw') draw(); });
  document.fonts.ready.then(() => { plates.forEach((it) => { it.w = 0; }); stage.wake(); });
  LIVE.labels = { hit, avoid, sourceName, shown: () => shown };
})();
