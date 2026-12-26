// What each app shows. A definition holds what annotations and manifest would hold:
// fields, columns, filters, facets and actions. The list and object page engines draw it,
// and annotations.js writes the CDS for it.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui } = FE;
  FE.defs = {};
  const defs = (FE.def = {});

  // Field builders. get returns the raw value used to filter and sort, text what is shown.
  defs.field = (label, get, more = {}) => ({ label, get, text: (rec) => String(more.format ? more.format(get(rec), rec) : get(rec) ?? '\u2013'), ...more });
  const field = defs.field;
  defs.money = (label, get, more) => field(label, get, { type: 'money', num: true, format: (v) => fmt.money(v), ...more });
  defs.qty = (label, get, more) => field(label, get, { type: 'qty', num: true, format: (v) => fmt.num(v), ...more });
  defs.date = (label, get, more) => field(label, get, { type: 'date', format: (v) => (v === null || v === undefined ? 'Not known' : fmt.date(v)), ...more });
  defs.status = (label, get, more) => field(label, (rec) => get(rec).text, { type: 'status', crit: (rec) => get(rec).crit, ...more });
  // A key that is shown as text and opens a quick view: Common.Text plus UI.QuickViewFacets.
  defs.ref = (label, get, what, more) => field(label, get, { type: 'ref', ref: what, format: (id) => defs.names[what](id), ...more });
  defs.names = {
    customer: (id) => S.customer(id).name, supplier: (id) => S.supplier(id).name, plant: (id) => S.plant(id).name, material: (id) => S.material(id).name,
    order: String, purchase: String, bill: String,
  };

  // The content of one field in display mode, for table cells and forms.
  defs.show = (def, name, rec, { form } = {}) => {
    const f = def.fields[name]; const text = f.text(rec); const raw = f.get(rec);
    if (raw === null || raw === undefined || raw === '') return h('span', { class: 'dim' }, text || '\u2013');
    if (f.type === 'status') return ui.status(text, f.crit(rec));
    if (f.type === 'ref' && ['order', 'purchase', 'bill'].includes(f.ref)) return h('a', { class: 'link', href: `#${raw}`, onclick: (e) => e.stopPropagation() }, text);
    if (f.type === 'ref') return ui.link(text, (anchor) => FE.quickView(f.ref, raw, anchor, { rec, def }), { 'data-quick': f.ref, ...FE.x(`quick:${f.ref}`, 'UI.QuickViewFacets', true) });
    if (f.type === 'date' && !form && FE.days()) return h('span', {}, raw === 0 ? 'Today' : fmt.away(raw));
    if (f.crit) return ui.status(text, f.crit(rec), { showIcon: false });
    return text;
  };
  // Dates as days from today: the switch in the toolbar of the sales orders.
  FE.days = () => FE.ext.on('toolbarDays') && FE.app.route.app === 'sales' && FE.list.state('sales').days;

  // Custom parts are left out while their extension is off.
  defs.active = (parts) => parts.filter((part) => part && (!part.ext || FE.ext.on(part.ext)) && part.on !== false);

  // Quick views -----------------------------------------------------------------------------------------
  const quick = (title, sub, facts, more) => h('div', { class: 'qv' }, h('div', { class: 'qv__top' }, h('span', { class: 'qv__av', 'aria-hidden': 'true' }, icon(more.icon)), h('div', {}, h('h3', {}, title), h('p', {}, sub))),
    h('dl', { class: 'facts' }, facts.map(([label, value]) => ui.fact(label, value))), more.links && h('ul', { class: 'qv__links' }, more.links.filter(Boolean).map((link) => h('li', {}, link))));
  FE.quickView = (what, id, anchor, { rec } = {}) => {
    let ref = null;
    const link = (text, run, extra) => h('button', { type: 'button', class: 'link', onclick: () => { ref.close(); run(); }, ...extra }, text);
    const live = (hash) => FE.ext.on('navTargets') && h('a', { class: 'link', href: `../freestyle/index.html${hash}`, ...FE.x('ext:navTargets', 'Added link') }, 'Show in Supply Live', icon('external'));
    const views = {
      customer: () => { const c = S.customer(id); const { limit, used } = S.credit(id); return quick(c.name, `Customer ${c.id}`, [['Contact', c.contact], ['City', c.city], ['Payment terms', c.terms], ['Credit limit', fmt.money(limit)], ['Credit used', fmt.money(used)]], { icon: 'contact', links: [link('All sales orders of this customer', () => FE.list.openWith('sales', { SoldToParty: [id] }))] }); },
      supplier: () => { const s = S.supplier(id); return quick(s.name, `Supplier ${s.id}`, [['City', s.city], ['Supplies', s.supplies], ['Delivered on time', `${s.rating}%`], ['Purchase orders', S.purchases.filter((p) => p.supplier === id).length]], { icon: 'contact', links: [link('All purchase orders with this supplier', () => FE.list.openWith('purchases', { Supplier: [id] }))] }); },
      plant: () => { const p = S.plant(id); return quick(p.name, `Plant ${p.id}`, [['Role', p.role], ['Open sales orders', S.orders.filter((o) => o.plant === id && S.stages.indexOf(o.stage) < 2).length]], { icon: 'stock', links: [link('Stock in this plant', () => FE.list.openWith('stock', { Plant: [id] }))] }); },
      material: () => {
        const m = S.material(id); const plant = rec && rec.plant;
        const go = () => FE.list.openWith('stock', { Material: [id], ...(plant && FE.ext.on('navContext') ? { Plant: [plant] } : {}) });
        return quick(m.name, `Material ${m.id}`, [['Group', m.group], ['Net price', fmt.money(m.price)], ...S.plants.map((p) => [`Free in ${p.name}`, fmt.num(FE.store.free(id, p.id))])], { icon: 'cube', links: [link('Stock by plant', go, FE.ext.on('navContext') ? FE.x('ext:navContext', 'Adapted navigation') : {}), live(rec && rec.requested !== undefined ? `#${rec.id}` : '')] });
      },
    };
    ref = ui.popover(anchor, views[what](), { width: 340, label: defs.names[what](id) });
    if (ref) FE.emit('drawn', ref.el);
  };

  // Form controls for edit mode. ----------------------------------------------------------------------------
  defs.dateInput = (label, get, set) => (rec, changed) => {
    const input = h('input', { type: 'date', class: 'fld__in', min: fmt.iso(0), value: fmt.iso(get(rec)), 'aria-label': label, 'data-fk': `ed:${label}`, onchange: () => { const day = fmt.fromIso(input.value); if (day !== null) { set(rec, day); changed(); } } });
    return h('span', { class: 'fld' }, input);
  };
  defs.textInput = (label, get, set) => (rec, changed) => {
    const input = h('input', { type: 'text', class: 'fld__in', maxlength: 35, value: get(rec), 'aria-label': label, 'data-fk': `ed:${label}`, onchange: () => { set(rec, input.value.trim()); changed(); } });
    return h('span', { class: 'fld' }, input);
  };
  defs.boolInput = (label, get, set) => (rec, changed) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: get(rec), 'data-fk': `ed:${label}`, 'aria-label': label, onchange: (e) => { set(rec, e.target.checked); changed(); } }), h('span', { class: 'box' }, icon('check')), h('span', {}, 'Yes'));
})();
