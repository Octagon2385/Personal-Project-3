// The rest of the chain: picking and transport, payment, stock over time, and new requisitions.
// It adds to the store what the delivery, billing, stock and requisition apps need.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { fmt, store } = FE;
  const own = (name) => (store.state()[name] = store.state()[name] || {});
  const step = (order) => S.stages.indexOf(order.stage);

  // Outbound deliveries -----------------------------------------------------------------------------
  store.derived.delivery = (id) => S.orders.find((o) => o.delivery === id);
  store.picked = (order, line) => (step(order) >= 2 ? line.qty : { ...S.picks[order.id], ...own('picked')[order.id] }[line.item] || 0);
  store.pickLines = (order) => order.items.map((line) => ({ ...line, picked: store.picked(order, line), kg: S.material(line.material).kg * line.qty, plant: order.plant }));
  store.pickTotal = (order) => store.pickLines(order).reduce(([done, all], line) => [done + line.picked, all + line.qty], [0, 0]);
  store.kg = (order) => Math.round(store.pickLines(order).reduce((sum, line) => sum + line.kg, 0) * 10) / 10;
  store.pickState = (order) => { const [done, all] = store.pickTotal(order); return done >= all ? { text: 'Picked', crit: 3 } : done ? { text: 'Partly picked', crit: 2 } : { text: 'Not started', crit: 0 }; };
  store.pick = (order, quantities, message) => {
    const mine = (own('picked')[order.id] = { ...S.picks[order.id], ...own('picked')[order.id] });
    Object.entries(quantities).forEach(([item, qty]) => { mine[item] = qty; });
    const [done, all] = store.pickTotal(order);
    if (done >= all) store.note(order.delivery, 'Picking finished', `${FE.plural(all, 'piece')} ready for loading`, 3);
    store.done(message);
  };
  const before = (day, count) => { let at = day; for (let left = count; left > 0;) { at -= 1; if (S.isWorkday(at)) left -= 1; } return at; };
  // The truck leaves two working days before the goods have to be there.
  store.leaves = (order) => (step(order) >= 2 && order.issued !== undefined ? order.issued : before(order.requested, S.TRANSIT));
  store.trip = (order) => {
    const leave = store.leaves(order); const arrive = order.requested;
    if (step(order) < 2) return { leave, arrive, at: 0, text: 'In the warehouse', crit: 0 };
    if (step(order) > 2 || arrive < 0) return { leave, arrive, at: 1, text: 'Delivered', crit: 3 };
    return { leave, arrive, at: Math.max(0.06, Math.min(0.94, (0 - leave) / Math.max(1, arrive - leave))), text: arrive === 0 ? 'Arrives today' : 'On the road', crit: 5 };
  };
  store.reverseIssue = (order) => {
    order.items.forEach((item) => { S.stock[item.material][order.plant][0] += item.qty; });
    own('picked')[order.id] = Object.fromEntries(order.items.map((item) => [item.item, item.qty]));
    order.stage = 'Picking'; delete order.issued;
    store.note(order.delivery, 'Goods issue reversed', 'Movement type 602. The stock is back.', 2);
    store.note(order.id, 'Goods issue reversed', `Delivery ${order.delivery}, movement type 602`, 2);
    store.done(`Goods issue for delivery ${order.delivery} reversed`);
  };
  store.pastOf.delivery = (order, add) => {
    add(Math.min(0, before(store.leaves(order), 1)), 'Outbound delivery created', `For sales order ${order.id}`, 'Order desk');
    if (step(order) >= 2 && order.issued === undefined) add(store.leaves(order), 'Goods issue posted', 'Movement type 601. The stock is reduced.', `Shipping, ${S.plant(order.plant).name}`);
    if (step(order) > 2) add(order.requested, 'Goods delivered', S.customer(order.customer).name, 'Carrier');
  };

  // Billing documents -----------------------------------------------------------------------------------
  store.derived.invoice = (id) => S.orders.find((o) => o.invoice === id);
  store.billed = (order) => (order.billed === undefined ? order.requested : order.billed);
  store.terms = (order) => parseInt(S.customer(order.customer).terms, 10);
  store.dueDay = (order) => store.billed(order) + store.terms(order);
  store.payState = (order) => (order.stage === 'Paid' ? { text: 'Paid', crit: 3 } : store.dueDay(order) < 0 ? { text: 'Overdue', crit: 1 } : { text: 'Open', crit: 0 });
  store.unpaid = () => S.orders.filter((o) => o.stage === 'Billed');
  store.reminders = (order) => own('reminders')[order.invoice] || 0;
  store.remind = (order) => {
    own('reminders')[order.invoice] = store.reminders(order) + 1;
    store.note(order.invoice, `Payment reminder ${store.reminders(order)}`, `To ${S.customer(order.customer).contact}`);
    store.done(`Reminder ${store.reminders(order)} for invoice ${order.invoice} is noted`);
  };
  // Posts the payment and returns the orders whose credit block goes away with it.
  store.pay = (order, day, reference) => {
    const blocked = S.orders.filter((o) => o.customer === order.customer && store.blocked(o));
    order.stage = 'Paid'; order.paid = day;
    store.note(order.invoice, 'Incoming payment posted', `${fmt.money(order.net)}, value date ${fmt.date(day)}. ${reference}`, 3);
    store.note(order.id, 'Payment received', `Invoice ${order.invoice}`, 3);
    store.done(`Invoice ${order.invoice} is paid`);
    return blocked.filter((o) => !store.blocked(o));
  };
  store.cancelBilling = (order) => {
    const { invoice } = order;
    order.stage = 'Shipped'; order.invoice = null; delete order.billed;
    store.note(order.id, 'Billing document cancelled', `Invoice ${invoice}. The delivery can be billed again.`, 2);
    store.done(`Billing document ${invoice} is cancelled. The delivery can be billed again.`);
  };
  store.pastOf.invoice = (order, add) => {
    if (order.billed === undefined) add(store.billed(order), 'Billing document created', `For delivery ${order.delivery}`, 'Billing run');
    if (order.stage === 'Paid' && order.paid === undefined) add(Math.min(-1, store.dueDay(order)), 'Incoming payment posted', fmt.money(order.net), 'Accounts receivable');
  };

  // Stock over time: what goes out, what comes in, and what is left after each. -----------------------------
  store.stockRows = () => S.materials.flatMap((m) => S.plants.map((p) => ({ id: `${m.id}/${p.id}`, material: m.id, plant: p.id, onHand: S.onHand(m.id, p.id), reorder: S.reorderPoint(m.id, p.id) })));
  store.derived.stock = (id) => store.stockRows().find((row) => row.id === id);
  store.moves = ({ material, plant, onHand }) => {
    const list = [];
    const add = (day, kind, doc, qty, who, firm = true) => list.push({ day: Math.max(0, day), kind, doc, qty, who, firm });
    S.orders.filter((o) => o.plant === plant && step(o) < 2).forEach((o) => o.items.filter((i) => i.material === material).forEach((i) => add(store.leaves(o), step(o) ? 'Delivery' : 'Sales order', step(o) ? o.delivery : o.id, -i.qty, S.customer(o.customer).name)));
    S.purchases.filter((p) => p.plant === plant && p.status !== 'Rejected').forEach((p) => p.items.forEach((i, n) => { const open = i.material === material ? i.qty - p.received[n] : 0; if (open) add(p.confirmed === null ? p.due : p.confirmed, 'Purchase order', p.id, open, S.supplier(p.supplier).name, p.status !== 'Awaiting approval'); }));
    store.state().transfers.filter((t) => t.material === material).forEach((t) => { if (t.to === plant) add(t.arrives, 'Stock transport order', t.id, t.qty, `From ${S.plant(t.from).name}`); if (t.from === plant) add(0, 'Stock transport order', t.id, -t.qty, `To ${S.plant(t.to).name}`); });
    S.requisitions.filter((r) => r.plant === plant && r.material === material && store.requisitionState(r).text === 'Open').forEach((r) => add(r.needed, 'Purchase requisition', r.id, r.qty, r.requester, false));
    // Goods that arrive on a day are there before the ones that leave on it.
    list.sort((a, b) => a.day - b.day || b.qty - a.qty);
    let left = onHand;
    return list.map((m) => { if (m.firm) left += m.qty; return { ...m, id: `${m.kind}${m.doc}`, left }; });
  };
  // Stock at the end of each day, for the drawings.
  store.outlook = (row, days = 28) => { const moves = store.moves(row).filter((m) => m.firm); return Array.from({ length: days + 1 }, (_, day) => ({ day, left: moves.filter((m) => m.day <= day).reduce((n, m) => n + m.qty, row.onHand) })); };
  store.lowest = (row) => store.outlook(row, 35).reduce((low, now) => (now.left < low.left ? now : low));

  // Purchase requisitions ----------------------------------------------------------------------------------------
  store.request = (row, qty, needed, reason) => {
    const id = String(Math.max(...S.requisitions.map((r) => Number(r.id))) + 1);
    S.requisitions.push({ id, material: row.material, plant: row.plant, qty, needed, reason, requester: 'You' });
    store.note(id, 'Purchase requisition created', `${fmt.num(qty)} pieces, needed on ${fmt.date(needed)}`);
    store.done(`Purchase requisition ${id} created`);
    return id;
  };
  store.pastOf.requisition = (r, add) => { if (r.requester !== 'You') add(-3, 'Purchase requisition created', r.reason, r.requester); };
  // How long the supplier needed the last time, from order to confirmed date.
  store.leadTime = (material) => { const last = [...S.purchases].reverse().find((p) => p.confirmed !== null && p.items.some((i) => i.material === material)); return last ? { days: last.confirmed - last.created, purchase: last } : null; };
  // Every price a material was bought for before a purchase order, newest first.
  store.pastPrices = (material, purchase) => S.purchases.filter((p) => p.id < purchase).flatMap((p) => p.items.filter((i) => i.material === material).map((i) => ({ id: p.id, day: p.created, price: i.price, supplier: p.supplier }))).reverse();
})();
