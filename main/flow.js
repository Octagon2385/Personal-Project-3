// The boxes and documents that move through the pipes.
// A box is a 1/20 share of its order line, so 20 boxes per product fill the warehouse tank.
(() => {
  'use strict';
  const { pointAt } = MAIN.geometry;
  const BOXES = 20;
  const kinds = ['machine', 'grinder', 'kit'];
  const easeOut = (p) => 1 - (1 - p) ** 3;
  const easeIn = (p) => p * p;
  const linear = (p) => p;
  const landing = (p) => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
  const mix = (a, b, p) => a + (b - a) * p;

  function createFlow(canvas, { missing, late }) {
    const context = canvas.getContext('2d');
    const boxes = Array.from({ length: BOXES * 3 }, (_, i) => ({ kind: kinds[Math.floor(i / BOXES)], slot: i, source: 'stock', legs: [] }));
    const gaps = boxes.slice(BOXES * 2 - missing, BOXES * 2);
    gaps.forEach((box) => { box.source = null; });
    let papers = [];
    let events = [];
    let plan = null;
    let scale = 1;
    let sprites = null;
    let now = 0;
    let gone = false;
    let shaking = false;

    const pipeSize = () => plan.radius * 1.22;
    const speed = () => plan.radius * 19;
    const slotOf = (box) => plan.slots[box.slot];

    function resize(nextPlan, nextScale) {
      finish();
      plan = nextPlan;
      scale = nextScale;
      canvas.width = Math.round(plan.width * scale);
      canvas.height = Math.round(plan.height * scale);
      sprites = makeSprites(pipeSize() * scale);
    }

    // ---------- Movements. Each leg gives a place for progress p from 0 to 1. ----------

    const alongPipe = (path, from, to) => (p) => ({ ...pointAt(path, mix(from, to, p)), size: pipeSize() });

    function slide(from, to) {
      return (p) => ({ x: mix(from.x, to.x, p), y: mix(from.y, to.y, p), angle: 0, size: mix(from.size, to.size, p) });
    }

    function dropIn(box, start) {
      const slot = slotOf(box);
      return [{ start, time: 0.32, ease: landing, place: (p) => ({ x: slot.x, y: slot.y, angle: 0, size: Math.max(0, slot.size * p) }) }];
    }

    function fromSupplier(box, start, from) {
      const { supply } = plan;
      const time = (supply.length - from) / speed();
      const door = { ...pointAt(supply, supply.length), size: pipeSize() };
      return [
        { start, time, ease: linear, place: alongPipe(supply, from, supply.length) },
        { start: start + time, time: 0.5, ease: easeOut, place: slide(door, slotOf(box)) },
      ];
    }

    function fromFeeder(box, start, feeder) {
      const slot = slotOf(box);
      const below = { x: feeder.x, y: feeder.y + slot.size, size: slot.size };
      const above = { x: feeder.x, y: feeder.y - slot.size * 1.2, size: slot.size };
      return [
        { start, time: 0.16, ease: easeIn, place: slide(below, above) },
        { start: start + 0.16, time: 0.5, ease: easeOut, place: slide(above, slot) },
      ];
    }

    function toCustomer(box, start) {
      const route = plan.routes[0];
      const door = { ...pointAt(route, 0), size: pipeSize() };
      const time = plan.customerAt / speed();
      return [
        { start, time: 0.34, ease: easeIn, place: slide(slotOf(box), door) },
        { start: start + 0.34, time, ease: linear, place: alongPipe(route, 0, plan.customerAt), last: true },
      ];
    }

    // ---------- What the page can ask for ----------

    // Fills the tank with what is in stock. The boxes that are late stop in the supplier's pipe.
    function open() {
      let grinder = 0;
      boxes.filter((box) => box.source === 'stock').forEach((box) => {
        if (box.kind === 'grinder') { box.legs = fromSupplier(box, 0.5 + grinder * 0.11, plan.radius * 2); grinder += 1; }
        else box.legs = dropIn(box, (slotOf(box).x - plan.tank.left) / (plan.tank.right - plan.tank.left) * 0.7 + (box.slot % 4) * 0.05);
      });
    }

    // sources names where each missing box comes from, or null while nobody brings it.
    function setSources(sources, feederOf, still) {
      let order = 0;
      gaps.forEach((box, i) => {
        if (box.source === sources[i]) return;
        box.source = sources[i];
        box.legs = [];
        if (!box.source || still) return;
        const start = now + order * 0.055;
        order += 1;
        box.legs = box.source === 'wait' ? fromSupplier(box, start, jamAt(i)) : fromFeeder(box, start, feederOf(box.source));
      });
    }

    function sendPapers(count, onArrive, still) {
      if (still) { onArrive(); return; }
      for (let i = 0; i < count; i += 1) {
        plan.routes.forEach((path, door) => {
          const distance = path.length - plan.customerAt;
          const start = now + i * 0.24;
          papers.push({ mm: i % 2 === 1, start, time: distance / speed() * 1.25, place: alongPipe(path, plan.customerAt, path.length) });
          events.push({ at: start + distance / speed() * 1.25, run: () => onArrive(door) });
        });
      }
    }

    function ship(onLeft, still) {
      const start = Math.max(now, ...boxes.map(endOf)) + 0.3;
      const queue = [...boxes].sort((a, b) => slotOf(b).x - slotOf(a).x || slotOf(a).y - slotOf(b).y);
      gone = true;
      if (still) {
        queue.forEach((box) => { box.legs = []; });
        onLeft();
        return;
      }
      queue.forEach((box, i) => { box.legs = [...box.legs, ...toCustomer(box, start + i * 0.05)]; });
      events.push({ at: start + 0.4, run: onLeft });
    }

    function restock(still) {
      if (!gone) return;
      gone = false;
      events = [];
      papers = [];
      boxes.forEach((box) => { box.legs = still || box.source !== 'stock' ? [] : dropIn(box, now + (box.slot % 20) * 0.012); });
      gaps.forEach((box) => { box.source = null; });
    }

    const after = (seconds, run) => { events.push({ at: now + seconds, run }); };

    // Jumps to the end of everything that is under way.
    function finish() {
      boxes.forEach((box) => { box.legs = []; });
      events.forEach((event) => event.run());
      events = [];
      papers = [];
    }

    // ---------- Every frame ----------

    const endOf = (box) => box.legs.reduce((end, leg) => Math.max(end, leg.start + leg.time), 0);
    const jamAt = (i) => plan.supply.length - plan.radius * 3.4 - i * plan.radius * 1.42;

    function step(seconds) {
      now += seconds;
      const due = events.filter((event) => event.at <= now);
      events = events.filter((event) => event.at > now);
      due.forEach((event) => event.run());
      papers = papers.filter((paper) => paper.start + paper.time > now);
    }

    const busy = () => events.length > 0 || papers.length > 0 || boxes.some((box) => endOf(box) > now);

    function placeOf(box) {
      if (!box.source) return null;
      if (!box.legs.length) return gone ? null : { ...slotOf(box), angle: 0 };
      const leg = [...box.legs].reverse().find((each) => each.start <= now);
      if (!leg) return box.legs[0].place(0);
      const p = Math.min(1, (now - leg.start) / leg.time);
      return leg.last && p === 1 ? null : leg.place(leg.ease(p));
    }

    function put(sprite, { x, y, angle, size }) {
      const width = size * scale;
      context.setTransform(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), x * scale, y * scale);
      context.drawImage(sprite, -width / 2, -width / 2, width, width);
    }

    function draw() {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);

      const pulse = shaking ? 0.72 + 0.28 * Math.sin(now * 4) : 1;
      boxes.forEach((box) => { if (!placeOf(box)) drawGap(slotOf(box), !box.source, pulse); });

      const used = gaps.filter((box) => box.source === 'wait').length;
      const push = shaking ? Math.max(0, Math.sin(now * 2.1)) ** 8 * Math.sin(now * 44) * 1.6 : 0;
      for (let i = used; i < late; i += 1) {
        const at = jamAt(i) + push * (1 - i / late);
        if (at > 0) put(sprites.grinder, { ...pointAt(plan.supply, at), size: pipeSize() });
      }
      boxes.forEach((box) => {
        const place = placeOf(box);
        if (place && place.size > 0.5) put(sprites[box.kind], place);
      });
      papers.forEach((paper) => {
        if (paper.start <= now) put(paper.mm ? sprites.paperBuy : sprites.paperSell, paper.place((now - paper.start) / paper.time));
      });
    }

    function drawGap(slot, isMissing, pulse) {
      const size = slot.size * 0.84 * scale;
      context.setTransform(1, 0, 0, 1, (slot.x - slot.size * 0.42) * scale, (slot.y - slot.size * 0.42) * scale);
      context.globalAlpha = isMissing ? pulse : 0.35;
      context.fillStyle = isMissing ? 'rgba(255, 90, 54, 0.5)' : 'transparent';
      context.strokeStyle = isMissing ? '#c92c06' : '#0d5a4a';
      context.lineWidth = (isMissing ? 1.6 : 1) * scale;
      context.fillRect(0, 0, size, size);
      context.strokeRect(0, 0, size, size);
      context.globalAlpha = 1;
    }

    return {
      resize, open, setSources, sendPapers, ship, restock, after, finish, step, draw, busy,
      shake: (on) => { shaking = on; },
      isGone: () => gone,
    };
  }

  function makeSprites(size) {
    const box = (face, shade, tape, across = false) => sprite(size, (context, s) => {
      context.fillStyle = shade;
      context.fillRect(0, 0, s, s);
      context.fillStyle = face;
      context.fillRect(0, 0, s, s * 0.86);
      context.fillStyle = tape;
      if (across) context.fillRect(0, s * 0.36, s, s * 0.2);
      else context.fillRect(s * 0.4, 0, s * 0.2, s * 0.86);
      context.fillStyle = 'rgba(255, 255, 255, 0.45)';
      context.fillRect(0, 0, s, s * 0.08);
    });
    const paper = (colour) => sprite(size, (context, s) => {
      context.fillStyle = '#ffffff';
      context.fillRect(s * 0.02, s * 0.14, s * 0.96, s * 0.72);
      context.fillStyle = colour;
      context.fillRect(s * 0.02, s * 0.14, s * 0.24, s * 0.72);
      context.fillStyle = '#56636c';
      [0.3, 0.47, 0.64].forEach((y, i) => context.fillRect(s * 0.36, s * y, s * (i === 2 ? 0.32 : 0.5), s * 0.07));
    });
    return {
      machine: box('#8a1f66', '#5c1144', '#d98fc0'),
      grinder: box('#0a6b70', '#06484c', '#7cc7c4'),
      kit: box('#f7faf9', '#a9b9b9', '#c98ab6', true),
      paperSell: paper('#8a1f66'),
      paperBuy: paper('#0a6b70'),
    };
  }

  function sprite(size, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(size);
    canvas.height = canvas.width;
    paint(canvas.getContext('2d'), canvas.width);
    return canvas;
  }

  MAIN.flow = { createFlow, BOXES };
})();
