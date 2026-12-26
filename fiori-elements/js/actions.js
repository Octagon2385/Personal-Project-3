// What the buttons do: parameter dialogs, checks before an action, and messages.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const ext = FE.ext;
  const act = (FE.act = {});

  const field = (label, control, { required, hint } = {}) => h('label', { class: 'pfield' }, h('span', {}, label, required && h('i', { class: 'req', 'aria-hidden': 'true' }, ' *')), control, hint && h('small', { class: 'dim' }, hint));
  const box = (attrs) => h('input', { class: 'fld__in', ...attrs });
  const area = (value, attrs = {}) => { const t = h('textarea', { class: 'fld__in', rows: 4, ...attrs }); t.value = value; return t; };
  const wrap = (control, cls = '') => h('span', { class: `fld ${cls}` }, control);
  // Marks a field as wrong and puts the reason below it.
  const invalid = (control, text) => {
    const host = control.closest('.fld'); const label = control.closest('.pfield');
    host.classList.add('fld--negative');
    control.setAttribute('aria-invalid', 'true');
    label.querySelector('.pfield__e')?.remove();
    label.append(h('small', { class: 'pfield__e status--negative', role: 'alert' }, text));
    control.focus();
    control.addEventListener('input', () => { host.classList.remove('fld--negative'); control.removeAttribute('aria-invalid'); label.querySelector('.pfield__e')?.remove(); }, { once: true });
  };
  act.field = field; act.wrap = wrap; act.box = box; act.area = area; act.invalid = invalid;

  // Asks for a reason, as generated dialogs do for an action with one parameter.
  const reasonDialog = ({ title, text, ok, kind = 'emph', label = 'Reason', value = '', run }) => {
    const input = area(value, { required: true, 'data-autofocus': true });
    ui.dialog({
      title, width: 460, body: [text && h('p', { class: 'dlgsay' }, text), field(label, wrap(input, 'fld--area'), { required: true })],
      buttons: [{ label: ok, kind, run: (close) => { if (!input.value.trim()) { invalid(input, 'Enter a reason'); return; } close(); run(input.value.trim()); } }, { label: 'Cancel' }],
    });
  };

  // Sales ---------------------------------------------------------------------------------------------
  act.nextStep = async (ids) => {
    const orders = ids.map((id) => store.find('order', id)).filter(store.nextStep);
    const ready = orders.filter((o) => !store.hold(o));
    const held = orders.filter((o) => store.hold(o));
    if (!ready.length) {
      ui.dialog({ title: 'Nothing can be done yet', state: 'critical', width: 440, body: h('ul', { class: 'doclist' }, held.map((o) => h('li', {}, icon('critical'), h('span', {}, `${o.id}: ${store.hold(o)}`)))), buttons: [{ label: 'Close', kind: 'emph' }] });
      return;
    }
    // A goods issue needs everything picked. The own check offers to confirm the rest first.
    const unpicked = ready.filter((o) => o.stage === 'Picking' && store.pickState(o).crit !== 3);
    if (unpicked.length) {
      const [done, all] = unpicked.map(store.pickTotal).reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]);
      const extra = h('div', ext.on('guardIssue') ? FE.x('ext:guardIssue', 'Check before the action') : {}, h('p', { class: 'dim' }, unpicked.map((o) => `Delivery ${o.delivery}`).join(', ')));
      if (!ext.on('guardIssue')) { ui.dialog({ title: 'Goods issue can\u2019t be posted', state: 'negative', width: 440, body: [h('p', {}, 'Picking is not finished. Confirm the picked quantities first.'), extra], buttons: [{ label: 'Close', kind: 'emph' }] }); return; }
      if (!(await ui.ask({ title: `${all - done} of ${FE.plural(all, 'piece')} not picked yet`, text: 'Confirm them as picked and post the goods issue?', ok: 'Confirm and post', extra }))) return;
    }
    ready.forEach((o) => store[store.nextStep(o).act](o));
    if (ids.length > 1) ui.toast(`${FE.plural(ready.length, 'sales order')} moved on${held.length ? `, ${held.length} on hold` : ''}`);
  };
  act.release = (order) => {
    const { limit, used, over } = S.credit(order.customer);
    reasonDialog({
      title: 'Release credit block', ok: 'Release', value: '',
      text: `${S.customer(order.customer).name} uses ${fmt.money(used)} of ${fmt.money(limit)}, which is ${fmt.money(over)} over. The reason is kept in the history.`,
      run: (reason) => store.release(order, reason),
    });
  };
  act.checkAvailability = (ids) => {
    const orders = ids.map((id) => store.find('order', id));
    ui.dialog({
      title: 'Availability', width: 640, cls: 'dlg--flush',
      body: h('div', { class: 'checklist' }, orders.map((order) => h('section', {}, h('h3', {}, `${order.id}, ${S.customer(order.customer).name}`),
        h('ul', {}, store.items(order).map((item) => h('li', {}, h('span', {}, `${fmt.num(item.qty)} \u00d7 ${S.material(item.material).name}`), FE.draw.availability(item))))))),
      buttons: [{ label: 'Close', kind: 'emph' }],
    });
  };
  act.massEdit = (ids) => {
    const date = box({ type: 'date', value: '', min: fmt.iso(0), required: true, 'data-autofocus': true });
    const open = ids.map((id) => store.find('order', id)).filter((o) => S.stages.indexOf(o.stage) < 2);
    let skip = true;
    const complete = open.filter((o) => o.together).length;
    ui.dialog({
      title: `Edit ${FE.plural(ids.length, 'object')}`, width: 460,
      body: h('div', { class: 'formgrid' }, field('Requested delivery date', wrap(date), { required: true }),
        ext.on('massEdit') && h('div', FE.x('ext:massEdit', 'Own field in mass edit'), h('p', { class: 'dim' }, 'Complete deliveries'), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: skip, onchange: (e) => { skip = e.target.checked; } }), h('span', { class: 'box' }, icon('check')), h('span', {}, `Leave these orders as they are (${complete})`))),
        open.length < ids.length && h('p', { class: 'dim' }, `${FE.plural(ids.length - open.length, 'order has', 'orders have')} already been shipped and can't be changed.`)),
      buttons: [{ label: 'Save', kind: 'emph', run: (close) => { const day = date.value ? fmt.fromIso(date.value) : null; if (day === null || day < 0) { invalid(date, day === null ? 'Enter a date' : 'Choose today or later'); return; } close(); store.massEdit(ids, day, ext.on('massEdit') && skip); } }, { label: 'Cancel' }],
    });
  };
  act.createOrder = () => {
    const customer = ui.select('Sold-to party', [{ value: '', label: 'Choose a customer' }, ...S.customers.map((c) => ({ value: c.id, label: `${c.name} (${c.id})` }))], '', () => {});
    const plant = ui.select('Shipping plant', S.plants.map((p) => ({ value: p.id, label: `${p.name} (${p.id})` })), '1010', () => {});
    const date = box({ type: 'date', min: fmt.iso(0), value: fmt.iso(S.addWorkdays(0, 10)) });
    const reference = box({ type: 'text', maxlength: 35 });
    ui.dialog({
      title: 'New sales order', width: 480,
      body: h('div', { class: 'formgrid' }, field('Sold-to party', customer, { required: true }), field('Shipping plant', plant, { required: true }), field('Requested delivery date', wrap(date), { required: true }), field('Customer reference', wrap(reference), { required: true })),
      buttons: [{ label: 'Create', kind: 'emph', run: (close) => {
        const who = customer.querySelector('select'); const day = date.value ? fmt.fromIso(date.value) : null;
        if (!who.value) { invalid(who, 'Choose a customer'); return; }
        if (day === null || day < 0) { invalid(date, 'Choose today or later'); return; }
        if (!reference.value.trim()) { invalid(reference, 'Enter the reference of the customer'); return; }
        const id = store.newOrder({ customer: who.value, plant: plant.querySelector('select').value, requested: day, reference: reference.value.trim() });
        close(); FE.app.go(id);
      } }, { label: 'Cancel' }],
    });
  };
  act.writeToCustomer = (order) => {
    const customer = S.customer(order.customer); const day = store.promise(order); const late = store.daysLate(order);
    const text = `Hello ${customer.contact},\n\n${day === null ? `we are still working on a date for your order ${order.reference}.` : `your order ${order.reference} will reach you on ${fmt.date(day, true)}${late ? `. That is ${FE.plural(late, 'working day')} later than you asked for, and we are looking for a faster way` : ', as agreed'}.`}\n\nKind regards\nCorvane Coffee Machines`;
    const body = area(text, { rows: 9, 'data-autofocus': true });
    ui.dialog({ title: `Message to ${customer.name}`, width: 520, body: field('Text', wrap(body, 'fld--area'), { hint: 'Nothing is sent from this mockup. Copy the text to use it.' }), buttons: [{ label: 'Copy text', kind: 'emph', run: (close) => { FE.copy(body.value, 'Message copied'); close(); } }, { label: 'Close' }] });
  };
  act.checkOrder = (id) => {
    const lines = store.withDraft(id, (order) => {
      const short = store.short(order); const late = store.daysLate(order); const { over } = S.credit(order.customer);
      return [
        !order.items.length ? [1, 'The order has no items yet'] : short ? [1, `${short} pieces are missing`] : [3, 'Every item can be delivered'],
        order.items.length > 0 && (late === null ? [2, 'There is no promised date yet'] : late ? [1, `${FE.plural(late, 'working day')} late: ${fmt.date(store.promise(order))} instead of ${fmt.date(order.requested)}`] : [3, `On time for ${fmt.date(order.requested)}`]),
        over ? [2, `The customer would be ${fmt.money(over)} over the credit limit`] : [3, 'Within the credit limit'],
      ].filter(Boolean);
    });
    ui.dialog({ title: 'Check result', state: FE.critName[Math.min(...lines.map(([crit]) => crit))], width: 440, body: h('ul', { class: 'doclist' }, lines.map(([crit, text]) => h('li', {}, ui.status(text, crit)))), buttons: [{ label: 'Close', kind: 'emph' }] });
  };

  // Purchasing -------------------------------------------------------------------------------------------
  act.approve = (purchase) => {
    if (!ext.on('onBeforeAction')) { store.approve(purchase); return; }
    let sure = false;
    const ok = h('button', { type: 'button', class: 'btn btn--emph', disabled: true }, 'Approve');
    const dialog = ui.dialog({
      title: `Approve ${fmt.money(purchase.net)}?`, width: 460,
      body: h('div', FE.x('ext:onBeforeAction', 'Check before the action'), h('p', { class: 'dlgsay' }, `Purchase order ${purchase.id} to ${S.supplier(purchase.supplier).name} is ${fmt.money(purchase.net - S.APPROVAL)} above the approval limit.`),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', 'data-autofocus': true, onchange: (e) => { sure = e.target.checked; ok.disabled = !sure; } }), h('span', { class: 'box' }, icon('check')), h('span', {}, 'I have checked the budget'))),
      buttons: [{ label: 'Cancel' }], onclose: () => { if (!sure || !dialog.approved) ui.toast('Nothing was approved'); },
    });
    ok.addEventListener('click', () => { dialog.approved = true; dialog.close(); store.approve(purchase); });
    dialog.el.querySelector('.dlg__foot').prepend(ok);
  };
  act.reject = (purchase) => reasonDialog({ title: `Reject purchase order ${purchase.id}`, ok: 'Reject', kind: 'neg', run: (reason) => store.reject(purchase, reason) });
  act.receive = async (purchase) => {
    const open = purchase.items.map((item, i) => item.qty - purchase.received[i]);
    const early = purchase.confirmed !== null && purchase.confirmed > 0;
    if (!ext.on('opReceive')) {
      if (await ui.ask({ title: 'Post goods receipt', state: 'info', text: `This posts everything that is still open: ${purchase.items.map((item, i) => `${open[i]} ${S.material(item.material).name}`).join(', ')}.`, ok: 'Post' })) store.receive(purchase, open);
      return;
    }
    const inputs = [];
    const rows = purchase.items.map((item, i) => {
      const now = S.onHand(item.material, purchase.plant);
      const after = h('b', {}, fmt.num(now + open[i]));
      const input = box({ type: 'number', min: 0, max: open[i], value: open[i], class: 'fld__in num', 'aria-label': `Received quantity of ${S.material(item.material).name}`, oninput: () => { after.textContent = fmt.num(now + (Number(input.value) || 0)); } });
      inputs.push(input);
      return h('li', { class: 'grrow' }, h('div', {}, h('b', {}, S.material(item.material).name), h('small', { class: 'dim' }, `${fmt.num(purchase.received[i])} of ${fmt.num(item.qty)} received so far`)),
        field('Received now', wrap(input)), h('p', { class: 'grrow__s' }, h('small', { class: 'dim' }, `Stock in ${S.plant(purchase.plant).name}`), h('span', {}, `${fmt.num(now)} \u2192 `, after)));
    });
    ui.dialog({
      title: `Goods receipt for ${purchase.id}`, width: 560,
      body: h('div', FE.x('ext:opReceive', 'Own dialog'), early && h('p', { class: 'strip strip--critical' }, icon('critical'), h('span', {}, `The supplier confirmed ${fmt.date(purchase.confirmed)}. Post only what has really arrived.`)),
        h('ul', { class: 'grrows' }, rows), h('p', { class: 'dim' }, 'Movement type 101, goods receipt for a purchase order into unrestricted-use stock.')),
      buttons: [{ label: 'Post', kind: 'emph', run: (close) => {
        const bad = inputs.find((input, i) => input.value === '' || !Number.isInteger(Number(input.value)) || Number(input.value) < 0 || Number(input.value) > open[i]);
        if (bad) { invalid(bad, `Enter a whole number from 0 to ${bad.max}`); return; }
        if (inputs.every((input) => Number(input.value) === 0)) { invalid(inputs[0], 'Enter at least one quantity'); return; }
        close(); store.receive(purchase, inputs.map((input) => Number(input.value)));
      } }, { label: 'Cancel' }],
    });
  };
  act.convert = (requisition, supplier) => {
    const material = S.material(requisition.material);
    const qty = box({ type: 'number', min: 1, value: requisition.qty, class: 'fld__in num' });
    let offers = []; let chosen = 0;
    const total = h('p', { class: 'convert__t', role: 'status' });
    const list = h('div', { role: 'radiogroup', 'aria-label': 'Supplier', class: 'offers' });
    const sum = () => { const n = (Number(qty.value) || 0) * (offers[chosen]?.price || 0); total.replaceChildren(`Net value ${fmt.money(n)}`, n > S.APPROVAL ? ', needs approval' : ''); };
    const draw = () => {
      offers = store.offers(requisition.material, Number(qty.value) || 1); chosen = Math.min(chosen, Math.max(0, offers.length - 1));
      if (supplier) { chosen = Math.max(0, offers.findIndex((o) => o.supplier === supplier)); supplier = null; }
      list.replaceChildren(...offers.map((offer, i) => h('label', { class: 'offer' }, h('input', { type: 'radio', name: 'offer', checked: i === chosen, onchange: () => { chosen = i; sum(); } }), h('span', { class: 'dot' }),
        h('span', { class: 'offer__n' }, h('b', {}, S.supplier(offer.supplier).name), h('small', {}, `${offer.from}. ${S.supplier(offer.supplier).rating}% on time.`)), h('b', {}, fmt.money(offer.price)))));
      sum();
    };
    qty.addEventListener('input', draw); draw();
    ui.dialog({
      title: 'Create purchase order', width: 540,
      body: h('div', { class: 'formgrid' }, h('p', {}, `Purchase requisition ${requisition.id}: ${material.name} for plant ${S.plant(requisition.plant).name}, needed on ${fmt.date(requisition.needed)}.`),
        requisition.id === S.story.requisition && S.story.short > 0 && !store.state().cover && h('p', { class: 'strip strip--info' }, icon('info'), h('span', {}, `This is the shortage on sales order ${S.story.order}. `, h('button', { type: 'button', class: 'link', onclick: () => { dialog.close(); FE.app.go(S.story.order); } }, 'Compare all sources there'))),
        field('Quantity', wrap(qty), { required: true }), h('div', { class: 'pfield' }, h('span', {}, 'Supplier and price for each piece'), list), total),
      buttons: [{ label: 'Create', kind: 'emph', run: (close) => {
        const n = Number(qty.value);
        if (!Number.isInteger(n) || n < 1) { invalid(qty, 'Enter a whole number from 1'); return; }
        close();
        const purchase = store.convert(requisition, offers[chosen], n);
        FE.app.go(purchase.id);
        ui.toast(`Purchase order ${purchase.id} created`);
      } }, { label: 'Cancel' }],
    });
    const dialog = { close: () => document.querySelector('dialog[open]').close() };
  };

  // Supplier invoices ----------------------------------------------------------------------------------------
  act.block = (bill) => reasonDialog({ title: `Block invoice ${bill.id} for payment`, ok: 'Block for payment', text: `${S.supplier(S.purchase(bill.purchase).supplier).name} is not paid until someone removes the block.`, value: '', run: (reason) => store.decide(bill, 'block', reason) });
  act.accept = (bill) => reasonDialog({ title: `Accept ${fmt.money(S.match(bill.id).over)} difference`, ok: 'Accept', text: `${fmt.money(bill.net)} will be paid on ${fmt.date(bill.due)}.`, run: (reason) => store.decide(bill, 'accept', reason) });

  // Drafts and sharing -------------------------------------------------------------------------------------------
  // Leaving a page with changes: keep the draft, discard it, or stay.
  act.leave = (id, go) => {
    if (!store.draft(id)) { go(); return; }
    if (!store.changed(id)) { store.discard(id); go(); return; }
    ui.dialog({
      title: 'You have unsaved changes', state: 'critical', width: 440, body: h('p', {}, 'Keep the draft to carry on later, or discard it.'),
      buttons: [{ label: 'Keep draft', kind: 'emph', run: (close) => { close(); go(); ui.toast('Draft kept'); } }, { label: 'Discard draft', run: (close) => { close(); store.discard(id); go(); } }, { label: 'Cancel' }],
    });
  };
  act.share = (anchor, { title, subject }) => {
    const named = ext.on('share');
    const mail = `mailto:?subject=${encodeURIComponent(named ? subject : title)}&body=${encodeURIComponent(location.href)}`;
    const ref = ui.popover(anchor, h('div', { class: 'share' },
      h('p', { class: 'dim' }, 'Subject of the email'), h('p', {}, h('b', {}, named ? subject : title)),
      h('div', { class: 'share__b' }, h('a', { class: 'btn', href: mail }, 'Send email'), ui.btn('Copy link', () => { ref.close(); FE.copy(location.href, 'Link copied'); }))), { label: 'Share', width: 320, align: 'end' });
  };
  FE.copy = async (text, message) => {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const field0 = h('textarea', { class: 'sr' }); field0.value = text;
      (document.querySelector('dialog[open]') || document.body).append(field0); field0.select(); document.execCommand('copy'); field0.remove();
    }
    ui.toast(message);
  };
})();
