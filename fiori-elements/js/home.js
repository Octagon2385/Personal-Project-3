// The launchpad: what needs a person today, then a tile for every app with live numbers.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const home = (FE.home = { missing: null });
  const isOpen = (o) => S.stages.indexOf(o.stage) < 2;

  // Each problem with what it costs or blocks, and the button that deals with it.
  const TASKS = {
    short: (i) => { const o = store.find('order', i.doc); const c = S.customer(o.customer); const late = store.daysLate(o); return { kind: 'Shortage', head: `${i.qty} grinders are missing for ${c.name}`, text: `Due ${fmt.date(o.requested)}. ${late ? `Now ${FE.plural(late, 'working day')} late, which costs ${fmt.money(late * S.LATE_FEE)}.` : ''}`, crit: 1, icon: 'cube', label: 'Solve shortage', run: () => (FE.ext.on('opSource') ? FE.sourcing.open() : FE.app.go(i.doc)) }; },
    credit: (i) => { const o = store.find('order', i.doc); return { kind: 'Credit block', head: `${S.customer(o.customer).name} is ${fmt.money(i.amount)} over its limit`, text: `Sales order over ${fmt.money(o.net)}, due ${fmt.date(o.requested)}.`, crit: 2, icon: 'lock', label: 'Release', run: () => FE.act.release(o) }; },
    late: (i) => { const p = store.find('purchase', i.doc); return { kind: 'Late delivery', head: `${S.supplier(p.supplier).name} slips by ${FE.plural(i.days, 'working day')}`, text: `Wanted ${fmt.date(p.due)}, now confirmed for ${fmt.date(p.confirmed)}.`, crit: 1, icon: 'clock', label: 'See who is waiting', run: () => { FE.app.go(i.doc); if (FE.ext.on('secWaiting')) setTimeout(() => FE.op.toSection('Waiting'), 60); } }; },
    approval: (i) => { const p = store.find('purchase', i.doc); return { kind: 'Approval', head: `${fmt.money(i.amount)} of spare parts to approve`, text: `${S.supplier(p.supplier).name}. The limit without approval is ${fmt.money(S.APPROVAL)}.`, crit: 2, icon: 'order', label: 'Approve', run: () => FE.act.approve(p) }; },
    match: (i) => { const b = store.find('bill', i.doc); const byQty = S.match(i.doc).rows.some((r) => r.qtyOver); return { kind: 'Invoice check', head: `${S.supplier(S.purchase(b.purchase).supplier).name} billed ${fmt.money(i.amount)} too much`, text: `${byQty ? 'More pieces billed than received' : 'The price is higher than ordered'}. Payment is due ${fmt.date(b.due)}.`, crit: 2, icon: 'scales', label: 'Compare', run: () => { FE.app.go(i.doc); if (FE.ext.on('secMatch')) setTimeout(() => FE.op.toSection('ThreeWayMatch'), 60); } }; },
  };
  const ORDER = ['short', 'late', 'credit', 'approval', 'match']; // the most expensive first
  const task = (issue, first) => {
    const t = TASKS[issue.type](issue);
    return h('li', { class: `task task--${issue.area}${first ? ' is-first' : ''}` },
      h('p', { class: 'task__k' }, h('span', { class: 'lamp' }, icon(FE.critIcon[FE.critName[t.crit]])), t.kind, h('a', { class: 'link', href: `#${issue.doc}` }, issue.doc)),
      h('h3', {}, t.head), h('p', { class: 'dim' }, t.text), ui.btn(t.label, t.run, { kind: first ? 'emph' : '', fk: `task:${issue.type}:${issue.doc}` }));
  };

  const gauge = (label, drawing) => h('div', { class: 'tile__g' }, h('small', {}, label), drawing);
  const stockBar = (material, plant) => FE.draw.stock({ onHand: S.onHand(material, plant), promised: S.promised(material, plant) + store.reserved(material, plant), incoming: store.incoming(material, plant), reorder: S.reorderPoint(material, plant) });
  const TILES = {
    sales: () => { const open = S.orders.filter(isOpen); return { n: open.length, unit: 'to deliver', say: `${fmt.money(open.reduce((sum, o) => sum + o.net, 0))} open value`, art: FE.draw.columns(S.stages.map((stage) => ({ value: S.orders.filter((o) => o.stage === stage).length })), S.stages.map((stage) => `${stage}: ${S.orders.filter((o) => o.stage === stage).length}`).join(', ')) }; },
    deliveries: () => { const n = S.orders.filter((o) => o.stage === 'Picking').length; return { n, unit: 'being picked', say: `${S.orders.filter((o) => o.stage === 'Shipped').length} shipped, not billed yet` }; },
    billing: () => { const list = S.orders.filter((o) => o.stage === 'Billed'); return { n: list.length, unit: 'unpaid', say: `${fmt.money(list.reduce((sum, o) => sum + o.net, 0))} to come in` }; },
    purchases: () => { const list = S.purchases.filter(store.canReceive); return { n: list.length, unit: 'to receive', say: `${S.purchases.filter((p) => p.status === 'Awaiting approval').length} waiting for approval`, art: FE.draw.columns(S.suppliers.map((s) => ({ value: S.purchases.filter((p) => p.supplier === s.id).reduce((sum, p) => sum + p.net, 0) })), 'Net value by supplier') }; },
    requisitions: () => { const n = S.requisitions.filter((r) => store.requisitionState(r).text === 'Open').length; return { n, unit: 'open', say: 'Waiting for a purchase order' }; },
    stock: () => { const def = FE.defs.stock; const n = def.rows().filter(def.tabs[1].test).length; return { n, unit: 'below plan', say: `${S.materials.length} materials in ${S.plants.length} plants`, art: gauge(`${S.material(S.story.material).name}, ${S.plant(S.story.plant).name}`, stockBar(S.story.material, S.story.plant)) }; },
    invoices: () => { const n = S.bills.filter(store.undecided).length; return { n, unit: 'to decide', say: `${S.bills.length} supplier invoices` }; },
  };
  const tile = (key) => {
    const def = FE.defs[key]; const t = TILES[key]();
    return h('li', { class: t.art ? 'is-wide' : '' }, h('a', { class: `tile tile--${def.area}`, href: `#${key}`, 'data-fk': `tile:${key}` }, h('h3', {}, def.title), h('span', { class: 'tile__i' }, icon(def.icon)), h('p', { class: 'tile__n' }, h('b', {}, t.n), ' ', t.unit), h('p', { class: 'dim' }, t.say), t.art));
  };
  const deskTile = () => {
    if (!FE.ext.on('desk')) return null;
    const n = S.orders.filter((o) => isOpen(o) && store.short(o)).length; const item = store.items(store.find('order', S.story.order)).find((i) => i.material === S.story.material);
    return h('li', { class: 'is-wide' }, h('a', { class: 'tile tile--desk', href: '#desk', 'data-fk': 'tile:desk' }, h('h3', {}, 'Shortage desk'), h('span', { class: 'tile__i' }, icon('desk')), h('p', { class: 'tile__n' }, h('b', {}, n), n === 1 ? ' order short' : ' orders short'), h('p', { class: 'dim' }, 'Compare sources and decide'), item && gauge(`Grinders for ${S.story.order}`, FE.draw.availability(item))));
  };

  home.render = () => {
    if (home.el.hidden) return;
    const issues = store.issues().sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type)); const top = home.el.scrollTop;
    const group = (area, name, keys, extra) => h('section', { class: `space space--${area}` }, h('h2', {}, name), h('ul', { class: 'tiles' }, keys.map(tile), extra));
    FE.keepFocus(() => home.el.replaceChildren(h('div', { class: 'home' },
      home.missing && h('div', { class: 'strip strip--critical', role: 'alert' }, icon('critical'), h('p', {}, `There is no document or app called \u201c${home.missing}\u201d.`)),
      h('header', { class: 'home__h' }, h('h1', { tabindex: '-1' }, 'Good morning, Ines'), h('p', {}, `${fmt.date(0, true)}. ${issues.length ? `${FE.plural(issues.length, 'thing needs', 'things need')} a decision.` : 'Nothing is waiting for you.'}`)),
      h('section', { class: 'today', 'aria-label': 'Needs you today' }, issues.length ? h('ul', { class: 'tasks' }, issues.map((issue, i) => task(issue, i === 0 && issue.type === 'short'))) : h('div', { class: 'alldone' }, icon('good'), h('div', {}, h('h2', {}, 'All decided'), h('p', {}, 'Every order has a date and every invoice an answer.')), ui.btn('Reset demo data', FE.app.reset, { iconName: 'reset' }))),
      h('div', { class: 'spaces' }, group('SD', 'Sales', ['sales', 'deliveries', 'billing'], deskTile()), group('MM', 'Purchasing and stock', ['purchases', 'invoices', 'requisitions', 'stock'])),
      h('section', { class: 'card card__p' }, h('h2', { class: 'home__s' }, 'The next two weeks'), FE.draw.outlook((day) => FE.list.openWith('sales', {}, { RequestedDeliveryDate: day }))))));
    home.el.scrollTop = top;
  };
  home.attach = (el) => { home.el = el; };
})();
