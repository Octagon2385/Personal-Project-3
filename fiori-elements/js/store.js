// The session: documents a visitor changes, drafts, and what follows from them.
// All rules come from ../shared/supply.js. Its lists are changed in memory only, and reset() puts them back.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { fmt } = FE;
  const LISTS = { order: S.orders, purchase: S.purchases, requisition: S.requisitions, bill: S.bills };
  const store = (FE.store = {});

  const start = FE.clone({ lists: LISTS, stock: S.stock, sources: S.sources, short: S.story.short });
  const blank = () => ({ cover: null, transfers: [], released: {}, decisions: {}, closed: {}, receipts: [], history: {}, drafts: {} });
  let now = blank();
  store.state = () => now;

  store.reset = () => {
    Object.entries(LISTS).forEach(([kind, list]) => list.splice(0, list.length, ...FE.clone(start.lists[kind])));
    Object.assign(S.stock, FE.clone(start.stock));
    S.sources.forEach((source, i) => Object.assign(source, start.sources[i]));
    S.story.short = start.short;
    now = blank();
    now.receipts = pastReceipts();
  };

  // Documents that are read from another one: a delivery and an invoice from their sales order, stock from
  // material and plant. chain.js adds them.
  store.derived = {};
  store.find = (kind, id) => (LISTS[kind] ? LISTS[kind].find((rec) => rec.id === String(id)) : store.derived[kind](String(id)));
  store.kindOf = (id) => [...Object.keys(LISTS), ...Object.keys(store.derived)].find((kind) => store.find(kind, id) || now.drafts[id]?.kind === kind);
  const next = (ids) => String(Math.max(...ids.filter(Boolean).map(Number)) + 1);
  const nextPurchase = () => next([...S.purchases.map((p) => p.id), ...now.transfers.map((t) => t.id)]);

  // History -----------------------------------------------------------------------------------
  const note = (id, title, text, crit = 5) => { (now.history[id] = now.history[id] || []).unshift({ day: 0, title, text, crit, by: 'You', fresh: true }); };
  store.note = note;
  const done = (message) => { sync(); FE.emit('data'); if (message) FE.ui.toast(message); };

  store.done = done;

  // Goods receipts posted before today, one for each purchase order with deliveries.
  function pastReceipts() {
    return S.purchases.filter((p) => p.received.some(Boolean)).map((p, i) => ({
      id: String(5000012301 + i), purchase: p.id, day: p.confirmed, by: 'Goods-in, Aldermoor',
      lines: p.items.map((item, n) => ({ material: item.material, qty: p.received[n] })).filter((line) => line.qty),
    }));
  }
  store.receipts = (purchaseId) => now.receipts.filter((r) => !purchaseId || r.purchase === purchaseId);

  // Sales orders --------------------------------------------------------------------------------
  store.items = (order) => S.availability(order.id).map((item) => {
    const cover = now.cover;
    const planned = cover && cover.order === order.id && item.material === cover.material ? Math.min(item.short, cover.plan.covered) : 0;
    return { ...item, planned, short: item.short - planned };
  });
  store.short = (order) => store.items(order).reduce((sum, item) => sum + item.short, 0);
  store.planned = (order) => store.items(order).reduce((sum, item) => sum + item.planned, 0);
  store.cover = (order) => (now.cover && now.cover.order === order.id ? now.cover : null);
  store.overLimit = (order) => (order.stage === 'Open' ? S.credit(order.customer).over : 0);
  store.blocked = (order) => store.overLimit(order) > 0 && !now.released[order.id];
  store.released = (order) => now.released[order.id];

  // The day an order can reach the customer. null means that nobody can say yet.
  store.promise = (order) => {
    if (S.stages.indexOf(order.stage) >= 2) return order.requested;
    if (store.short(order)) return order.id === S.story.order ? S.plan({ wait: S.story.short }).delivery : null;
    const cover = store.cover(order);
    return cover && store.planned(order) ? cover.plan.delivery : order.requested;
  };
  store.daysLate = (order) => { const day = store.promise(order); return day === null ? null : S.workdaysBetween(order.requested, day); };

  store.check = (order) => {
    const step = S.stages.indexOf(order.stage);
    if (!order.items.length) return { crit: 0, text: 'No items yet' };
    if (step >= 2) return { crit: 0, text: 'Shipped complete' };
    const short = store.short(order);
    if (short) return { crit: 1, text: `${short} missing` };
    if (store.planned(order)) return { crit: 5, text: `${store.planned(order)} on the way` };
    return { crit: 3, text: 'All in stock' };
  };
  store.creditStatus = (order) => {
    if (store.blocked(order)) return { crit: 1, text: 'Blocked' };
    if (store.released(order)) return { crit: 3, text: 'Released' };
    return { crit: 3, text: 'Approved' };
  };

  // Why the next step can't be done yet, or null when it can.
  store.hold = (order) => {
    if (now.drafts[order.id]) return 'Save or discard the draft first';
    if (store.blocked(order)) return 'The order has a credit block';
    if (store.short(order)) return `${store.short(order)} pieces are missing`;
    if (store.planned(order)) return `Waiting for ${store.planned(order)} pieces, due ${fmt.date(store.cover(order).plan.lastArrival)}`;
    return null;
  };
  const STEPS = {
    Open: { label: 'Create delivery', act: 'createDelivery' },
    Picking: { label: 'Post goods issue', act: 'postGoodsIssue' },
    Shipped: { label: 'Create billing document', act: 'createBilling' },
  };
  store.nextStep = (order) => STEPS[order.stage] || null;

  store.createDelivery = (order) => {
    order.stage = 'Picking';
    order.delivery = next(S.orders.map((o) => o.delivery));
    note(order.delivery, 'Outbound delivery created', `For sales order ${order.id}`);
    note(order.id, 'Outbound delivery created', `Delivery ${order.delivery} from plant ${order.plant}`);
    done(`Outbound delivery ${order.delivery} created`);
  };
  store.postGoodsIssue = (order) => {
    order.items.forEach((item) => { S.stock[item.material][order.plant][0] -= item.qty; });
    order.stage = 'Shipped';
    order.issued = 0;
    note(order.delivery, 'Goods issue posted', 'Movement type 601. The stock is reduced.', 3);
    note(order.id, 'Goods issue posted', 'Movement type 601. The stock is reduced.', 3);
    done(`Goods issue posted for delivery ${order.delivery}`);
  };
  store.createBilling = (order) => {
    order.stage = 'Billed';
    order.invoice = next(S.orders.map((o) => o.invoice));
    order.billed = 0;
    note(order.invoice, 'Billing document created', `For delivery ${order.delivery}`);
    note(order.id, 'Billing document created', `Invoice ${order.invoice} over ${fmt.money(order.net)}`);
    done(`Billing document ${order.invoice} created`);
  };
  store.release = (order, reason) => {
    now.released[order.id] = { reason, over: store.overLimit(order) };
    note(order.id, 'Credit block released', reason, 3);
    done(`Sales order ${order.id} is released`);
  };

  // The shortage -----------------------------------------------------------------------------------
  // Transfers can't take more than what is free now, and the shortage itself moves with the stock.
  function sync() {
    S.sources.filter((source) => source.kind === 'transfer').forEach((source) => {
      source.max = Math.max(0, store.free(S.story.material, source.from));
    });
    const order = store.find('order', S.story.order);
    if (order && !now.cover) {
      const item = S.availability(order.id).find((line) => line.material === S.story.material);
      S.story.short = item ? item.short : 0;
    }
  }
  store.reserved = (material, plant) => now.transfers.filter((t) => t.from === plant && t.material === material).reduce((sum, t) => sum + t.qty, 0);
  store.free = (material, plant) => S.onHand(material, plant) - S.promised(material, plant) - store.reserved(material, plant);
  store.incoming = (material, plant) => S.purchases.filter((p) => p.plant === plant && p.status !== 'Rejected').reduce((sum, p) => sum + p.items.reduce((n, item, i) => n + (item.material === material ? item.qty - p.received[i] : 0), 0), 0)
    + now.transfers.filter((t) => t.to === plant && t.material === material).reduce((sum, t) => sum + t.qty, 0);

  const addPurchase = (fields) => {
    const purchase = { id: nextPurchase(), created: 0, received: fields.items.map(() => 0), ...fields };
    purchase.net = store.net(purchase);
    purchase.status = purchase.net > S.APPROVAL ? 'Awaiting approval' : purchase.confirmed === null ? 'Sent' : 'Confirmed';
    S.purchases.push(purchase);
    return purchase;
  };
  store.applyPlan = (picks) => {
    const plan = S.plan(picks);
    const { order, material, plant } = S.story;
    const docs = plan.used.map((source) => {
      if (source.id === 'wait') return { type: 'Purchase order', id: S.story.purchase, source };
      if (source.kind === 'transfer') {
        const transfer = { id: nextPurchase(), from: source.from, to: plant, material, qty: source.qty, arrives: source.arrives };
        now.transfers.push(transfer);
        return { type: 'Stock transport order', id: transfer.id, source };
      }
      const purchase = addPurchase({
        supplier: source.from, plant, due: source.arrives, confirmed: source.arrives, forOrder: order,
        items: [{ item: 10, material, qty: source.qty, price: S.material(material).cost + source.extra }],
      });
      note(purchase.id, 'Purchase order created', `For sales order ${order}`);
      return { type: 'Purchase order', id: purchase.id, source };
    });
    now.cover = { order, material, plan, docs };
    now.closed[S.story.requisition] = `Covered for sales order ${order}`;
    note(order, 'Shortage solved', `${plan.used.map((s) => `${s.qty}: ${s.name}`).join('. ')}. Extra cost ${fmt.money(plan.total)}.`, 3);
    done();
    return now.cover;
  };

  // Purchasing ---------------------------------------------------------------------------------------
  store.net = (rec) => rec.items.reduce((sum, item) => sum + item.qty * item.price, 0);
  store.openQty = (purchase) => purchase.items.reduce((sum, item, i) => sum + item.qty - purchase.received[i], 0);
  store.openValue = (purchase) => purchase.items.reduce((sum, item, i) => sum + (item.qty - purchase.received[i]) * item.price, 0);
  store.canReceive = (purchase) => ['Confirmed', 'Partly received', 'Sent'].includes(purchase.status);
  store.purchaseCrit = { 'Awaiting approval': 2, Sent: 0, Confirmed: 5, 'Partly received': 2, Received: 3, Rejected: 1 };
  store.lateDays = (purchase) => (purchase.confirmed === null || purchase.confirmed === undefined ? 0 : S.workdaysBetween(purchase.due, purchase.confirmed));
  store.approve = (purchase) => {
    purchase.status = purchase.confirmed === null ? 'Sent' : 'Confirmed';
    note(purchase.id, 'Approved', `${fmt.money(purchase.net)} approved and sent to ${S.supplier(purchase.supplier).name}`, 3);
    done(`Purchase order ${purchase.id} is approved and sent`);
  };
  store.reject = (purchase, reason) => {
    purchase.status = 'Rejected';
    note(purchase.id, 'Rejected', reason, 1);
    done(`Purchase order ${purchase.id} is rejected`);
  };
  store.receive = (purchase, quantities) => {
    const lines = purchase.items.map((item, i) => ({ material: item.material, qty: quantities[i], i })).filter((line) => line.qty > 0);
    lines.forEach((line) => { purchase.received[line.i] += line.qty; S.stock[line.material][purchase.plant][0] += line.qty; });
    purchase.status = store.openQty(purchase) > 0 ? 'Partly received' : 'Received';
    const receipt = { id: next(now.receipts.map((r) => r.id)), purchase: purchase.id, day: 0, by: 'You', lines: lines.map(({ material, qty }) => ({ material, qty })) };
    now.receipts.push(receipt);
    S.bills.filter((b) => b.purchase === purchase.id && now.decisions[b.id]?.what === 'block' && S.match(b.id).ok).forEach((b) => {
      delete now.decisions[b.id];
      note(b.id, 'Payment block removed', 'The missing goods have arrived, so the invoice matches', 3);
    });
    note(purchase.id, 'Goods receipt posted', `Material document ${receipt.id}, movement type 101: ${lines.map((l) => `${l.qty} ${l.material}`).join(', ')}`, 3);
    done(`Material document ${receipt.id} posted. The stock is updated.`);
  };

  // Who can supply a material: everyone it was bought from before, and the sources of the shortage.
  store.offers = (material, qty) => {
    const offers = new Map();
    S.purchases.forEach((p) => p.items.forEach((item) => {
      if (item.material === material) offers.set(p.supplier, { supplier: p.supplier, price: item.price, days: null, from: `Last bought on ${fmt.date(p.created)}` });
    }));
    if (material === S.story.material) {
      S.sources.filter((s) => s.kind === 'purchase' && s.id !== 'wait' && s.max >= qty && s.min <= qty).forEach((s) => {
        offers.set(s.from, { supplier: s.from, price: S.material(material).cost + s.extra, days: s.arrives, from: s.name });
      });
    }
    return [...offers.values()].sort((a, b) => a.price - b.price);
  };
  store.convert = (requisition, offer, qty) => {
    const purchase = addPurchase({
      supplier: offer.supplier, plant: requisition.plant, due: Math.max(requisition.needed, offer.days || 0), confirmed: null, requisition: requisition.id,
      items: [{ item: 10, material: requisition.material, qty, price: offer.price }],
    });
    now.closed[requisition.id] = `Purchase order ${purchase.id}`;
    note(purchase.id, 'Purchase order created', `From purchase requisition ${requisition.id}`);
    done();
    return purchase;
  };
  store.requisitionState = (req) => (now.closed[req.id] ? { crit: 3, text: 'Closed', info: now.closed[req.id] } : { crit: 0, text: 'Open', info: '' });

  // Supplier invoices ----------------------------------------------------------------------------------
  store.billState = (bill) => {
    const decision = now.decisions[bill.id];
    if (decision && decision.what === 'block') return { crit: 1, text: 'Blocked for payment' };
    if (decision) return { crit: 3, text: 'Accepted' };
    return S.match(bill.id).ok ? { crit: 3, text: 'Free for payment' } : { crit: 2, text: 'Needs a decision' };
  };
  store.undecided = (bill) => !S.match(bill.id).ok && !now.decisions[bill.id];
  store.decide = (bill, what, reason) => {
    const { over } = S.match(bill.id);
    now.decisions[bill.id] = { what, reason };
    if (what === 'block') note(bill.id, 'Blocked for payment', reason, 1);
    else note(bill.id, 'Difference accepted', `${fmt.money(over)} over. ${reason}`, 3);
    done(what === 'block' ? `Invoice ${bill.id} is blocked for payment` : `Invoice ${bill.id} is free for payment`);
  };
  store.decision = (bill) => now.decisions[bill.id];

  // What still needs a person: the shared list without everything that has been handled here.
  // A late delivery counts for as long as a sales order is short of what it brings.
  const isMissed = (purchase) => S.orders.some((order) => order.plant === purchase.plant && store.items(order).some((item) => item.short && purchase.items.some((i) => i.material === item.material)));
  store.issues = () => S.issues().filter((issue) => {
    if (issue.type === 'short') { const order = store.find('order', issue.doc); return store.items(order).some((item) => item.material === issue.material && item.short); }
    if (issue.type === 'late') return isMissed(store.find('purchase', issue.doc));
    if (issue.type === 'credit') return !now.released[issue.doc];
    if (issue.type === 'match') return !now.decisions[issue.doc];
    return true;
  });
  store.issueOf = (id) => store.issues().filter((issue) => issue.doc === id);

  // The documents behind a sales order, with those created in this session.
  store.flow = (order) => {
    const steps = S.flow(order.id);
    const cover = store.cover(order);
    if (!cover) return received(steps);
    const start0 = steps.findIndex((step) => step.type === 'Purchase order');
    if (start0 < 0) return steps;
    const receipts = steps.findIndex((step) => step.type === 'Goods receipt');
    const docs = cover.docs.map((doc) => ({ type: doc.type, id: doc.id, area: 'MM', done: true, info: `${doc.source.qty} pieces` }));
    steps.splice(start0, receipts - start0 + 1, ...docs, { type: 'Goods receipt', id: null, area: 'MM', done: false });
    return received(steps);
  };
  // The goods receipt is done once something was posted for one of the purchase orders in the flow.
  const received = (steps) => {
    const receipt = steps.find((step) => step.type === 'Goods receipt');
    const posted = receipt && now.receipts.find((r) => steps.some((step) => step.id === r.purchase));
    if (posted) Object.assign(receipt, { id: posted.id, done: true });
    return steps;
  };

  store.pastOf = {};
  store.history = (kind, rec) => {
    const past = [];
    const add = (day, title, text, by) => { if (day <= 0) past.push({ day, title, text, by, crit: 0 }); };
    if (kind === 'order') {
      add(rec.created, 'Sales order created', `Customer reference ${rec.reference}`, S.customer(rec.customer).contact);
      if (rec.id === S.story.order) add(rec.created, 'Purchase requisition created', `${S.story.requisition} for the missing grinders`, 'Planning run');
    }
    if (kind === 'purchase') {
      add(rec.created, 'Purchase order created', `${FE.plural(rec.items.length, 'item')} for plant ${rec.plant}`, 'Purchasing');
      store.receipts(rec.id).filter((r) => r.by !== 'You').forEach((r) => add(r.day, 'Goods receipt posted', `Material document ${r.id}`, r.by));
    }
    if (kind === 'bill') {
      add(rec.date, 'Invoice received', `For purchase order ${rec.purchase}`, S.supplier(S.purchase(rec.purchase).supplier).name);
      if (!S.match(rec.id).ok) add(rec.date, 'Three-way match failed', 'The invoice differs from the order or the goods receipt', 'Invoice verification');
    }
    const own = store.pastOf[kind]; if (own) own(rec, add);
    const key = { delivery: rec.delivery, invoice: rec.invoice }[kind] || rec.id;
    return [...(now.history[key] || []), ...past.reverse().sort((a, b) => b.day - a.day)];
  };

  // Drafts -----------------------------------------------------------------------------------------------
  store.draft = (id) => now.drafts[id]?.rec || null;
  store.edit = (kind, id) => { if (!now.drafts[id]) now.drafts[id] = { kind, rec: FE.clone(store.find(kind, id)), isNew: false }; return now.drafts[id].rec; };
  store.isNew = (id) => !!now.drafts[id]?.isNew;
  store.newDrafts = (kind) => Object.values(now.drafts).filter((d) => d.isNew && d.kind === kind).map((d) => d.rec);
  store.changed = (id) => { const d = now.drafts[id]; return !!d && (d.isNew || JSON.stringify(d.rec) !== JSON.stringify(store.find(d.kind, id))); };
  store.newOrder = ({ customer, plant, requested, reference }) => {
    const id = next([...S.orders.map((o) => o.id), ...Object.keys(now.drafts).filter((key) => now.drafts[key].kind === 'order')]);
    now.drafts[id] = { kind: 'order', isNew: true, rec: { id, customer, plant, created: 0, requested, stage: 'Open', reference, items: [], together: false, net: 0, delivery: null, invoice: null } };
    return id;
  };
  store.discard = (id) => { delete now.drafts[id]; done(); };
  store.save = (id) => {
    const { kind, rec, isNew } = now.drafts[id];
    rec.net = store.net(rec);
    delete now.drafts[id];
    if (isNew) LISTS[kind].push(rec); else Object.assign(store.find(kind, id), rec);
    const saved = store.find(kind, id);
    if (kind === 'purchase' && saved.status === 'Awaiting approval' && saved.net <= S.APPROVAL) {
      saved.status = 'Sent';
      note(id, 'No approval needed', `${fmt.money(saved.net)} is within the limit of ${fmt.money(S.APPROVAL)}`, 3);
    }
    if (kind === 'purchase' && saved.status === 'Sent' && saved.net > S.APPROVAL) saved.status = 'Awaiting approval';
    note(id, isNew ? 'Sales order created' : 'Changed', isNew ? `Customer reference ${rec.reference}` : `New net value ${fmt.money(rec.net)}`);
    done(isNew ? `Sales order ${id} created` : 'Your changes are saved');
  };
  // Runs `fn` as if the draft were already saved, so the shared rules see the edited values.
  store.withDraft = (id, fn) => {
    const draft = now.drafts[id];
    if (!draft) return fn(store.find(store.kindOf(id), id));
    const list = LISTS[draft.kind];
    const at = list.findIndex((rec) => rec.id === id);
    const active = list[at];
    draft.rec.net = store.net(draft.rec);
    if (at < 0) list.push(draft.rec); else list[at] = draft.rec;
    try { return fn(draft.rec); } finally { if (at < 0) list.pop(); else list[at] = active; }
  };
  store.massEdit = (ids, requested, skipComplete) => {
    const orders = ids.map((id) => store.find('order', id)).filter((o) => S.stages.indexOf(o.stage) < 2 && !now.drafts[o.id]);
    const changed = orders.filter((o) => !(skipComplete && o.together));
    changed.forEach((o) => { o.requested = requested; note(o.id, 'Requested date changed', `Now ${fmt.date(requested)}`); });
    done(`${FE.plural(changed.length, 'sales order')} changed`);
  };
  store.setReference = (order, reference) => { order.reference = reference; note(order.id, 'Customer reference changed', reference); done('Saved'); };

  now.receipts = pastReceipts();
})();
