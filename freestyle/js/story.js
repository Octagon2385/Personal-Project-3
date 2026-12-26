// What the visitor has decided, and what the world looks like on any day because of it.
// Time counts in days from SUPPLY's day 0, with a fraction for the time of day.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { clamp } = LIVE.math;
  const { story, sources, addWorkdays, isWorkday, TRANSIT, RECEIVE, PACK } = SUPPLY;

  const ORDER = SUPPLY.order(story.order);
  const PLACES = story.short;
  const DAYS = SUPPLY.plan({ wait: PLACES }).delivery + 2;
  const LEAVES = 0.3; // deliveries leave in the morning
  const LANDS = 0.42; // and goods arrive before noon
  const NOON = 0.5;

  const source = (id) => sources.find((entry) => entry.id === id);
  const listeners = {};
  const on = (name, fn) => (listeners[name] = listeners[name] || []).push(fn);
  const emit = (name, detail) => (listeners[name] || []).forEach((fn) => fn(detail));

  /* ---------- the plan ---------- */
  let places = Array(PLACES).fill(null); // the source of the grinder planned for each empty place
  let history = [];
  let before = null;
  let committed = false;

  const picks = () => {
    const count = {};
    places.forEach((id) => { if (id) count[id] = (count[id] || 0) + 1; });
    return count;
  };
  const used = (id) => places.filter((entry) => entry === id).length;
  const left = (id) => source(id).max - used(id);
  const empty = () => places.filter((entry) => !entry).length;
  const result = () => SUPPLY.plan(picks());

  // Places still empty are filled by the late purchase order, because it is coming anyway.
  function outlook() {
    const plan = result();
    if (plan.complete) return plan;
    const sound = picks();
    plan.problems.forEach((problem) => { delete sound[problem.source]; });
    const covered = Object.values(sound).reduce((sum, qty) => sum + qty, 0);
    return SUPPLY.plan({ ...sound, wait: (sound.wait || 0) + PLACES - covered });
  }

  // One gesture is one step to undo, however many places it touches.
  function begin() { before = before || places.slice(); }
  function end() {
    if (before && before.some((id, i) => id !== places[i])) history.push(before);
    before = null;
    emit('plan');
  }
  function fill(index, id) {
    if (committed || places[index] || left(id) < 1) return false;
    places[index] = id;
    emit('plan');
    return true;
  }
  function clear(index) {
    if (committed || !places[index]) return null;
    const id = places[index];
    places[index] = null;
    emit('plan');
    return id;
  }
  function setQty(id, qty) {
    if (committed) return;
    begin();
    const goal = clamp(qty, 0, Math.min(source(id).max, used(id) + empty()));
    while (used(id) < goal) places[places.indexOf(null)] = id;
    while (used(id) > goal) places[places.lastIndexOf(id)] = null;
    end();
  }
  function undo() { if (!committed && history.length) { places = history.pop(); emit('plan'); } }
  function reset() { begin(); places = Array(PLACES).fill(null); end(); }
  function commit() { if (result().complete) { committed = true; emit('commit'); emit('plan'); } }
  function reopen() { committed = false; emit('plan'); }

  // The cheapest plan that is on time. For every possible last arrival, find the lowest cost of
  // filling all places with sources that arrive by then, and let SUPPLY.plan judge the date.
  const best = (() => {
    let winner = null;
    new Set(sources.map((entry) => entry.arrives)).forEach((limit) => {
      let table = Array(PLACES + 1).fill(null);
      table[0] = { cost: 0, picks: {} };
      sources.filter((entry) => entry.arrives <= limit).forEach((entry) => {
        const next = table.slice();
        table.forEach((row, have) => {
          if (!row) return;
          for (let qty = Math.max(1, entry.min); qty <= entry.max && have + qty <= PLACES; qty += 1) {
            const cost = row.cost + qty * entry.extra;
            if (!next[have + qty] || cost < next[have + qty].cost) next[have + qty] = { cost, picks: { ...row.picks, [entry.id]: qty } };
          }
        });
        table = next;
      });
      const plan = table[PLACES] && SUPPLY.plan(table[PLACES].picks);
      if (plan && plan.onTime && (!winner || plan.total < winner.total)) winner = plan;
    });
    return winner;
  })();

  /* ---------- time ---------- */
  function startFor(day, workdays) {
    let start = day;
    while (addWorkdays(start, workdays) > day || !isWorkday(start)) start -= 1;
    return start;
  }
  // Trucks rest at weekends, so their progress counts working time only.
  function worked(t) {
    const day = Math.floor(t);
    let count = 0;
    for (let d = -14; d < day; d += 1) if (isWorkday(d)) count += 1;
    return count + (isWorkday(day) ? t - day : 0);
  }
  function progress(trip, t) {
    if (t <= trip.leave) return 0;
    if (t >= trip.arrive) return 1;
    if (trip.air) return (t - trip.leave) / (trip.arrive - trip.leave);
    return (worked(t) - worked(trip.leave)) / (worked(trip.arrive) - worked(trip.leave));
  }

  const held = new Set(SUPPLY.issues().filter((issue) => issue.type === 'credit').map((issue) => issue.doc));

  const outbound = SUPPLY.orders.filter((entry) => ['Shipped', 'Picking', 'Open'].includes(entry.stage) && entry.id !== ORDER.id && !held.has(entry.id)).map((entry) => {
    const near = SUPPLY.customer(entry.customer).city === SUPPLY.plant(entry.plant).name;
    return {
      key: `d${entry.id}`, area: 'SD', doc: { kind: 'order', id: entry.id }, from: entry.plant, to: entry.customer, items: entry.items,
      leave: near ? entry.requested + 0.08 : startFor(entry.requested, TRANSIT) + LEAVES, arrive: entry.requested + LANDS,
    };
  });
  const inbound = SUPPLY.purchases.filter((entry) => entry.status === 'Confirmed').map((entry) => ({
    key: `p${entry.id}`, area: 'MM', doc: { kind: 'purchase', id: entry.id }, from: entry.supplier, to: entry.plant, items: entry.items,
    leave: startFor(entry.confirmed, TRANSIT) + LEAVES, arrive: entry.confirmed + LANDS,
  }));
  const relief = (entry, qty) => ({
    key: `s${entry.id}`, area: 'MM', source: entry.id, doc: { kind: 'source', id: entry.id }, from: entry.from, to: story.plant, qty, air: entry.id === 'kessel',
    leave: entry.id === 'kessel' ? entry.arrives - 0.7 : startFor(entry.arrives, TRANSIT) + LEAVES, arrive: entry.arrives + LANDS,
  });

  // Everything that depends on the plan, worked out once per change.
  let view = null;
  function current() {
    if (view) return view;
    const plan = outlook();
    const reliefs = plan.used.filter((entry) => entry.id !== 'wait').map((entry) => relief(entry, entry.qty));
    const receipts = plan.used.map((entry) => ({ source: entry.id, qty: entry.qty, arrive: entry.arrives + LANDS, ready: addWorkdays(entry.arrives, RECEIVE) + LANDS }));
    const packing = addWorkdays(plan.lastArrival, RECEIVE);
    const leave = addWorkdays(plan.lastArrival, RECEIVE + PACK);
    const main = {
      key: 'larkspur', area: 'SD', doc: { kind: 'order', id: ORDER.id }, from: story.plant, to: ORDER.customer, items: ORDER.items,
      leave: leave + LEAVES, arrive: plan.delivery + LANDS,
    };
    const trips = [...outbound, ...inbound, ...reliefs, main];
    // Which source each empty place is waiting for, planned or by default.
    const filled = places.map((id) => (id && plan.used.some((entry) => entry.id === id) ? id : 'wait'));
    view = { plan, trips, main, receipts, filled, packing: [packing + LANDS, leave + 0.05] };
    return view;
  }
  on('plan', () => { view = null; });

  // Stock in Aldermoor's racks: without what is already set aside for the story's order.
  const aside = Object.fromEntries(SUPPLY.availability(ORDER.id).map((item) => [item.material, item.confirmed]));
  function racked(material, t) {
    let count = SUPPLY.onHand(material, story.plant) - (aside[material] || 0);
    outbound.forEach((trip) => {
      if (trip.from !== story.plant || trip.leave > t || SUPPLY.order(trip.doc.id).stage === 'Shipped') return;
      trip.items.forEach((item) => { if (item.material === material) count -= item.qty; });
    });
    inbound.forEach((trip) => {
      if (trip.to !== story.plant || addWorkdays(Math.floor(trip.arrive), RECEIVE) + LANDS > t) return;
      const taken = trip.doc.id === story.purchase ? (current().plan.used.find((entry) => entry.id === 'wait') || { qty: 0 }).qty : 0;
      trip.items.forEach((item) => { if (item.material === material) count += item.qty - taken; });
    });
    return count;
  }

  const goods = (items) => items.map((item) => `${item.qty} × ${SUPPLY.material(item.material).name}`).join(', ');
  const placeName = (id) => (SUPPLY.plant(id) || SUPPLY.customer(id) || SUPPLY.supplier(id)).name;

  // What happens on one day, in order.
  function events(day) {
    const { trips, plan, receipts, main } = current();
    const found = [];
    const add = (t, area, doc, text) => { if (Math.floor(t) === day && t > 0) found.push({ t, area, doc, text }); };
    trips.forEach((trip) => {
      if (trip.area === 'SD') {
        if (trip !== main && SUPPLY.order(trip.doc.id).stage !== 'Shipped') add(trip.leave, 'SD', trip.doc, `Goods issue for ${placeName(trip.to)}, sales order ${trip.doc.id}`);
        if (trip === main) add(trip.leave, 'SD', trip.doc, `Goods issue for ${placeName(trip.to)}, the whole order`);
        add(trip.arrive, 'SD', trip.doc, `Delivered to ${placeName(trip.to)}, sales order ${trip.doc.id}`);
      } else if (trip.source) {
        add(trip.leave, 'MM', trip.doc, `${trip.qty} grinders leave ${placeName(trip.from)}${trip.air ? ' by air' : ''}`);
        add(trip.arrive, 'MM', trip.doc, `${trip.qty} grinders arrive from ${placeName(trip.from)}`);
      } else {
        add(trip.arrive, 'MM', trip.doc, `${placeName(trip.from)} delivers to ${placeName(trip.to)}: ${goods(trip.items)}`);
      }
    });
    receipts.forEach((entry) => add(entry.ready, 'MM', { kind: 'source', id: entry.source }, `Goods receipt checked: ${entry.qty} grinders for Larkspur`));
    if (day === ORDER.requested) found.push({ t: day + 0.99, area: 'SD', doc: { kind: 'order', id: ORDER.id }, text: plan.onTime ? 'Larkspur asked for its order today' : 'Larkspur wanted its order today. Late fees start', alert: !plan.onTime });
    return found.sort((a, b) => a.t - b.t);
  }
  const feeSoFar = (day) => {
    const late = SUPPLY.workdaysBetween(ORDER.requested, Math.min(day, current().plan.delivery));
    return Math.max(0, late) * SUPPLY.LATE_FEE;
  };

  const clock = { t: 0, playing: false };
  function setTime(t) { clock.t = clamp(t, 0, DAYS + 0.99); emit('time'); }
  const setDay = (day) => setTime(day <= 0 ? 0 : day + NOON);

  LIVE.story = {
    ORDER, PLACES, DAYS, source, on, emit, places: () => places, picks, used, left, empty, result, outlook, current, best,
    begin, end, fill, clear, setQty, undo, reset, commit, reopen, canUndo: () => history.length > 0, isCommitted: () => committed,
    clock, setTime, setDay, progress, racked, events, feeSoFar, held, goods, placeName,
  };
})();
