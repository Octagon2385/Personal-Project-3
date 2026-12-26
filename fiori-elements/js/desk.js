// The Shortage desk: a page with its own layout, built from building blocks and own controls.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store, x } = FE;
  const { show } = FE.def;
  const desk = (FE.desk = {});
  const start = () => ({ id: S.story.order, plant: '', onlyShort: false });
  let state = start(); let planner = null; let confirmButton = null;
  desk.reset = () => { state = start(); planner = null; };

  const table = (rows) => {
    const def = FE.defs.sales; const cols = [['SalesOrder', 'Sales order'], ['SoldToParty', 'Customer'], ['RequestedDeliveryDate', 'Requested'], ['AvailabilityStatus', 'Availability']];
    const pick = (id) => { state.id = id; planner = null; desk.render(); };
    return h('div', { class: 'card' }, h('div', { class: 'tbar' }, h('h2', {}, `Orders to deliver (${rows.length})`)), h('div', { class: 'tablebox' }, h('table', { class: 'tbl tbl--sub', 'aria-label': 'Orders to deliver' },
      h('thead', {}, h('tr', {}, cols.map(([, label]) => h('th', { scope: 'col' }, label)))),
      h('tbody', {}, rows.map((o) => h('tr', { class: `row${o.id === state.id ? ' is-on' : ''}`, onclick: () => pick(o.id) }, cols.map(([p, label], i) => h('td', { 'data-l': label }, i ? (p === 'SoldToParty' ? S.customer(o.customer).name : show(def, p, o)) : h('button', { type: 'button', class: 'link', 'aria-pressed': String(o.id === state.id), 'data-fk': `desk:${o.id}`, onclick: (e) => { e.stopPropagation(); pick(o.id); } }, h('b', {}, o.id)))))),
        !rows.length && h('tr', {}, h('td', { colspan: 4, class: 'nodata' }, 'No order matches these filters.'))))));
  };
  const plan = () => {
    const confirm = ui.btn('Confirm plan', () => { const picks = planner.picks(); planner = null; FE.sourcing.confirm(picks); }, { kind: 'emph', fk: 'deskconfirm' });
    confirmButton = confirm;
    // The same planner stays while the visitor works on it, also when the page is drawn again.
    planner = planner || FE.sourcing.create({ onchange: (result) => { confirmButton.disabled = !result.complete; } });
    confirm.disabled = !planner.plan().complete;
    return h('div', { class: 'desk__plan' }, planner.el, h('div', { class: 'desk__go' }, confirm));
  };
  const detail = (o) => h('section', { class: 'card card__p desk__d', 'aria-label': `Sales order ${o.id}` },
    h('header', { class: 'desk__h' }, h('div', {}, h('h2', {}, S.customer(o.customer).name), h('p', { class: 'dim' }, h('a', { class: 'link', href: `#${o.id}` }, o.id), `, due ${fmt.date(o.requested, true)}`)), h('div', { class: 'desk__s', ...x('bb:desk:Status', 'macros:Status') }, show(FE.defs.sales, 'AvailabilityStatus', o))),
    store.short(o) && o.id === S.story.order ? h('div', {}, h('p', { class: 'desk__say' }, `One complete delivery only. Each working day late costs ${fmt.money(S.LATE_FEE)}.`), plan())
      : h('div', {}, h('ul', { class: 'desk__i' }, store.items(o).map((item) => h('li', {}, h('span', {}, `${fmt.num(item.qty)} \u00d7 ${S.material(item.material).name}`), FE.draw.availability(item)))), FE.draw.timeline(o)));

  desk.render = () => {
    if (desk.el.hidden) return;
    const open = S.orders.filter((o) => S.stages.indexOf(o.stage) < 2);
    const rows = open.filter((o) => (!state.plant || o.plant === state.plant) && (!state.onlyShort || store.short(o)));
    const order = open.find((o) => o.id === state.id) || rows[0] || open[0]; const top = desk.el.scrollTop;
    if (!order || !store.short(order)) planner = null;
    FE.keepFocus(() => desk.el.replaceChildren(
      h('header', { class: 'pt' }, h('div', { class: 'pt__t' }, h('h1', { tabindex: '-1' }, 'Shortage desk'), h('p', {}, 'Find what is missing and decide where it comes from.')), h('div', { class: 'pt__a' }, ui.btn('Open list report', () => FE.app.go('sales'), { kind: 'ghost', fk: 'desklist' }))),
      h('div', { class: 'body' }, h('div', { class: 'deskbox', ...x('ext:desk', 'Own page') },
        h('div', { class: 'card card__p deskfilter', ...x('bb:desk:FilterBar', 'macros:FilterBar') }, h('div', { class: 'ff' }, h('label', { for: 'dk-plant' }, 'Shipping plant'), ui.select('Shipping plant', [{ value: '', label: 'All' }, ...S.plants.map((p) => ({ value: p.id, label: p.name }))], state.plant, (v) => { state.plant = v; desk.render(); }, { id: 'dk-plant', fk: 'dk:plant' })), ui.switch('Only orders with missing pieces', state.onlyShort, (v) => { state.onlyShort = v; desk.render(); }, { fk: 'dk:short' })),
        h('div', { class: 'deskgrid' }, h('div', x('bb:desk:Table', 'macros:Table'), table(rows)), order ? detail(order) : h('p', { class: 'card card__p' }, icon('good'), ' Everything has been shipped.'))))));
    desk.el.scrollTop = top;
    desk.el.style.setProperty('--title-h', `${desk.el.querySelector('.pt').offsetHeight}px`);
    FE.emit('drawn', desk.el);
  };
  desk.attach = (el) => { desk.el = el; };
})();
