// Buttons of deliveries, billing documents, stock and requisitions.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, fmt, ui, store, act } = FE;
  const ext = FE.ext;
  const D = FE.draw;
  const { field, box, wrap, area, invalid } = act;
  const find = (kind, ids) => ids.map((id) => store.find(kind, id));
  const isOpen = (o) => o.stage === 'Picking' && store.pickState(o).crit !== 3;

  // Outbound deliveries ------------------------------------------------------------------------------
  const pickAll = (o) => store.pick(o, Object.fromEntries(o.items.map((i) => [i.item, i.qty])), `Everything for delivery ${o.delivery} is picked`);
  // A picking screen for the warehouse: big targets, one row for each material.
  act.pick = (o) => {
    if (!ext.on('opPick')) { pickAll(o); return; }
    const now = Object.fromEntries(store.pickLines(o).map((l) => [l.item, l.picked]));
    const list = h('ul', { class: 'pickrows' });
    const draw = () => FE.keepFocus(() => list.replaceChildren(...store.pickLines(o).map((l) => {
      const n = now[l.item]; const name = S.material(l.material).name; const set = (v) => { now[l.item] = Math.max(0, Math.min(l.qty, v)); draw(); };
      return h('li', { class: n >= l.qty ? 'is-done' : '' }, D.picture(l.material), h('div', {}, h('b', {}, name), h('small', { class: 'dim' }, `${fmt.num(S.onHand(l.material, o.plant))} on hand in ${S.plant(o.plant).name}`)),
        h('div', { class: 'stepper' }, ui.btn('', () => set(n - 1), { iconName: 'minus', title: `One ${name} less`, disabled: n === 0, fk: `pk-:${l.item}` }), h('output', { 'aria-label': `${name} picked` }, h('b', {}, n), ` of ${l.qty}`), ui.btn('', () => set(n + 1), { iconName: 'plus', title: `One ${name} more`, disabled: n >= l.qty, fk: `pk+:${l.item}` })),
        ui.btn('All', () => set(l.qty), { iconName: 'check', disabled: n >= l.qty, fk: `pkall:${l.item}`, attrs: { 'aria-label': `All ${name} picked` } }));
    })));
    draw();
    ui.dialog({ title: `Pick delivery ${o.delivery}`, width: 600, body: h('div', FE.x('ext:opPick', 'Own dialog'), list), buttons: [{ label: 'Save', kind: 'emph', run: (close) => { close(); store.pick(o, now, `Picked quantities of delivery ${o.delivery} saved`); } }, { label: 'Cancel' }] });
  };
  // One walk through the warehouse for several deliveries.
  act.pickTogether = (ids) => {
    const list = find('delivery', ids).filter(isOpen); const rows = new Map();
    list.forEach((o) => store.pickLines(o).filter((l) => l.picked < l.qty).forEach((l) => { const key = `${o.plant}/${l.material}`; const row = rows.get(key) || { material: l.material, plant: o.plant, qty: 0, list: [] }; row.qty += l.qty - l.picked; row.list.push(`${l.qty - l.picked} for ${o.delivery}`); rows.set(key, row); }));
    ui.dialog({ title: `Pick ${FE.plural(list.length, 'delivery', 'deliveries')} together`, width: 560, body: h('div', FE.x('ext:actPickTogether', 'Own dialog'), h('p', { class: 'dlgsay' }, 'One walk, sorted by plant and material.'), h('ul', { class: 'pickrows' }, [...rows.values()].sort((a, b) => a.plant.localeCompare(b.plant)).map((r) => h('li', {}, D.picture(r.material), h('div', {}, h('b', {}, `${fmt.num(r.qty)} \u00d7 ${S.material(r.material).name}`), h('small', { class: 'dim' }, `${S.plant(r.plant).name}: ${r.list.join(', ')}`)))))),
      buttons: [{ label: 'Confirm as picked', kind: 'emph', run: (close) => { close(); list.forEach(pickAll); ui.toast(`${FE.plural(list.length, 'delivery', 'deliveries')} picked`); } }, { label: 'Cancel' }] });
  };
  act.canPickTogether = (ids) => ids.length > 1 && find('delivery', ids).some(isOpen);
  const paper = (title, sheet) => ui.dialog({ title, width: 720, cls: 'dlg--paper', body: sheet(), buttons: [{ label: 'Print', kind: 'emph', run: () => D.print(sheet()) }, { label: 'Close' }] });
  act.deliveryNote = (o) => paper(`Delivery note ${o.delivery}`, () => D.note(o, false));
  act.packingList = (o) => paper(`Packing list ${o.delivery}`, () => D.note(o, true));
  act.reverseIssue = (o) => store.reverseIssue(o);

  // Billing documents -----------------------------------------------------------------------------------
  // The generated dialog for an action with parameters. The reference has a mask, so only digits fit.
  act.pay = (o) => {
    const date = box({ type: 'date', max: fmt.iso(0), min: fmt.iso(store.billed(o)), value: fmt.iso(0) });
    const ref = box({ type: 'text', inputmode: 'numeric', placeholder: 'Eight digits from the bank statement', autocomplete: 'off', 'data-autofocus': true, oninput: () => { const d = ref.value.replace(/\D/g, '').slice(0, 8); ref.value = d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d; } });
    ui.dialog({ title: 'Post incoming payment', width: 460, body: h('div', { class: 'formgrid' }, h('p', {}, `${S.customer(o.customer).name} pays ${fmt.money(o.net)} for invoice ${o.invoice}.`), field('Value date', wrap(date), { required: true }), field('Bank reference', wrap(ref), { required: true, hint: 'Format 1234-5678' })),
      buttons: [{ label: 'Post', kind: 'emph', run: (close) => {
        const day = date.value ? fmt.fromIso(date.value) : null;
        if (day === null || day > 0 || day < store.billed(o)) { invalid(date, `Choose a day from ${fmt.date(store.billed(o))} to today`); return; }
        if (!/^\d{4}-\d{4}$/.test(ref.value)) { invalid(ref, 'Enter all eight digits'); return; }
        close(); const freed = store.pay(o, day, `Bank reference ${ref.value}`);
        if (freed.length) ui.toast(`Invoice ${o.invoice} is paid. The credit block on sales order ${freed.map((f) => f.id).join(', ')} is gone.`);
      } }, { label: 'Cancel' }] });
  };
  act.canPay = (o) => o.stage === 'Billed';
  act.remind = (ids) => {
    const list = find('invoice', ids).filter(act.canPay); let at = 0;
    const show = () => { const o = list[at]; const c = S.customer(o.customer); const due = store.dueDay(o); const n = store.reminders(o) + 1;
      const text = area(`Hello ${c.contact},\n\n${due < 0 ? `invoice ${o.invoice} over ${fmt.money(o.net)} was due on ${fmt.date(due, true)}. We have not seen your payment yet.` : `a short note that invoice ${o.invoice} over ${fmt.money(o.net)} is due on ${fmt.date(due, true)}.`}\n\nIf it is already on its way, please ignore this message.\n\nKind regards\nCorvane Coffee Machines`, { rows: 9, 'data-autofocus': true });
      ui.dialog({ title: `${n > 1 ? `Reminder ${n}` : 'Reminder'} to ${c.name}`, width: 540, body: h('div', FE.x('ext:actRemind', 'Own dialog'), list.length > 1 && h('p', { class: 'dim' }, `${at + 1} of ${list.length}`), field('Text', wrap(text, 'fld--area'), { hint: 'Nothing is sent from this mockup. The text is copied and the reminder noted.' })),
        buttons: [{ label: 'Copy and note', kind: 'emph', run: (close) => { FE.copy(text.value, 'Copied'); close(); store.remind(o); at += 1; if (list[at]) show(); } }, { label: 'Cancel' }] }); };
    if (list.length) show();
  };
  act.cancelBilling = (o) => { FE.app.go('billing'); store.cancelBilling(o); };
  act.printInvoice = (o) => D.print(D.invoice(o));

  // Stock and requisitions --------------------------------------------------------------------------------
  act.request = (row) => {
    const low = store.lowest(row); const gap = Math.max(0, row.reorder * 2 - low.left); const material = S.material(row.material);
    const qty = box({ type: 'number', min: 1, value: gap || row.reorder, class: 'fld__in num', 'data-autofocus': true }); const day = box({ type: 'date', min: fmt.iso(0), value: fmt.iso(low.left < row.reorder ? Math.max(1, low.day) : S.addWorkdays(0, 10)) });
    ui.dialog({ title: `Request ${material.name}`, width: 460, body: h('div', { class: 'formgrid', ...FE.x('ext:actRequest', 'Own dialog') }, h('p', {}, low.left < row.reorder ? `Stock in ${S.plant(row.plant).name} falls to ${fmt.num(low.left)} on ${fmt.date(low.day)}. The reorder point is ${fmt.num(row.reorder)}.` : `Stock in ${S.plant(row.plant).name} stays above the reorder point of ${fmt.num(row.reorder)}.`), field('Quantity', wrap(qty), { required: true, hint: gap ? 'Proposed: enough to reach twice the reorder point' : null }), field('Needed on', wrap(day), { required: true })),
      buttons: [{ label: 'Create requisition', kind: 'emph', run: (close) => { const n = Number(qty.value); const d = day.value ? fmt.fromIso(day.value) : null; if (!Number.isInteger(n) || n < 1) { invalid(qty, 'Enter a whole number from 1'); return; } if (d === null || d < 0) { invalid(day, 'Choose today or later'); return; } close(); FE.app.go(store.request(row, n, d, 'Stock below the reorder point')); } }, { label: 'Cancel' }] });
  };
  act.chase = (p) => { const s = S.supplier(p.supplier); const text = area(`Hello,\n\nwe asked for purchase order ${p.id} by ${fmt.date(p.due, true)}, and you confirmed ${fmt.date(p.confirmed, true)}. That is ${FE.plural(store.lateDays(p), 'working day')} later.\n\nCan you send a part of it earlier? ${p.items.map((i, n) => `${i.qty - p.received[n]} ${S.material(i.material).name}`).join(', ')} are still open.\n\nKind regards\nCorvane Coffee Machines`, { rows: 10, 'data-autofocus': true });
    ui.dialog({ title: `Message to ${s.name}`, width: 540, body: field('Text', wrap(text, 'fld--area'), { hint: 'Nothing is sent from this mockup. Copy the text to use it.' }), buttons: [{ label: 'Copy text', kind: 'emph', run: (close) => { FE.copy(text.value, 'Message copied'); close(); } }, { label: 'Close' }] }); };
  // A new draft with the same customer and items: an action with UI.IsCopyAction.
  act.copyOrder = (o) => { const id = store.newOrder({ customer: o.customer, plant: o.plant, requested: S.addWorkdays(0, 10), reference: `Copy of ${o.reference}`.slice(0, 35) }); const draft = store.draft(id); draft.items = o.items.map(({ item, material, qty }) => ({ item, material, qty, price: S.material(material).price })); draft.together = o.together; draft.net = store.net(draft); FE.app.go(id); };

  // Files a visitor adds stay in this browser tab. ----------------------------------------------------------
  store.files = (id) => ((store.state().files = store.state().files || {})[id] || []);
  act.upload = (id) => { const input = h('input', { type: 'file', hidden: true, onchange: () => { const file = input.files[0]; input.remove(); if (!file) return; const { files = {} } = store.state(); files[id] = [...(files[id] || []), { name: file.name, type: file.type || 'Unknown', kb: Math.max(1, Math.round(file.size / 1024)), url: URL.createObjectURL(file) }]; store.state().files = files; store.done(`${file.name} added`); } }); document.body.append(input); input.click(); };
})();
