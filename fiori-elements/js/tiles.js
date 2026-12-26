// The tiles on the home page: one for every app, in the sizes of the SAP Fiori launchpad.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, store } = FE;
  const tiles = (FE.tiles = {});

  const isOpen = (o) => S.stages.indexOf(o.stage) < 2;
  const total = (list, value) => list.reduce((sum, item) => sum + value(item), 0);
  const inStage = (stage) => S.orders.filter((o) => o.stage === stage);
  // The chart of a KPI tile splits up its number: the partners with the biggest share of it.
  const top = (title, partners, value) => FE.draw.compare(title, partners.map((p) => ({ label: p.name, value: value(p.id) })).filter((r) => r.value).sort((a, b) => b.value - a.value).slice(0, 3).map((r) => ({ ...r, text: fmt.short(r.value) })));
  const KPI = ['std:kpi', 'KPI tile']; const COUNT = ['std:count', 'Dynamic tile']; const OWN = ['own:tile', 'Custom tile'];

  // n with its unit, one line to say more, and a chart for the wide ones. crit colours a number that needs attention.
  const TILES = {
    sales: () => {
      const open = S.orders.filter(isOpen); const value = (list) => total(list, (o) => o.net);
      return { x: KPI, n: fmt.short(value(open)), unit: 'to deliver', say: FE.plural(open.length, 'order'), art: top('Top customers', S.customers, (id) => value(open.filter((o) => o.customer === id))) };
    },
    deliveries: () => ({ x: COUNT, n: inStage('Picking').length, unit: 'being picked', say: `${inStage('Shipped').length} left to bill` }),
    billing: () => ({ x: COUNT, n: inStage('Billed').length, unit: 'unpaid', say: `worth ${fmt.money(total(inStage('Billed'), (o) => o.net))}` }),
    desk: () => {
      const n = S.orders.filter((o) => isOpen(o) && store.short(o)).length; const { order, material } = S.story;
      const item = store.items(store.find('order', order)).find((i) => i.material === material);
      return { x: OWN, n, unit: n === 1 ? 'order short' : 'orders short', crit: n ? 1 : 3, say: 'Compare sources and decide', art: item && FE.draw.units(`${S.material(material).name}s for ${order}`, item) };
    },
    purchases: () => {
      const open = S.purchases.filter(store.canReceive); const value = (list) => total(list, store.openValue);
      const waiting = S.purchases.filter((p) => p.status === 'Awaiting approval').length;
      return { x: KPI, n: fmt.short(value(open)), unit: 'to receive', say: `${FE.plural(open.length, 'order')}${waiting ? `, plus ${waiting} to approve` : ''}`, art: top('Top suppliers', S.suppliers, (id) => value(open.filter((p) => p.supplier === id))) };
    },
    invoices: () => {
      const list = S.bills.filter(store.undecided);
      return { x: COUNT, n: list.length, unit: 'to decide', crit: list.length ? 2 : 3, say: list.length ? `${fmt.money(total(list, (b) => S.match(b.id).over))} billed too much` : 'All are checked' };
    },
    requisitions: () => {
      const open = S.requisitions.filter((r) => store.requisitionState(r).text === 'Open');
      return { x: COUNT, n: open.length, unit: 'open', say: open.length ? `Next: ${fmt.date(Math.min(...open.map((r) => r.needed)))}` : 'All are ordered' };
    },
    stock: () => {
      const def = FE.defs.stock; const n = def.rows().filter(def.tabs[1].test).length; const { material } = S.story;
      const planned = (o) => total(store.items(o).filter((i) => i.material === material), (i) => i.planned);
      const rows = S.plants.map((p) => ({ name: p.name, onHand: S.onHand(material, p.id), promised: S.promised(material, p.id) + store.reserved(material, p.id), coming: total(S.orders.filter((o) => o.plant === p.id), planned) }));
      return { x: OWN, n, unit: 'below plan', crit: n ? 2 : 3, say: `${S.materials.length} materials in ${S.plants.length} plants`, art: FE.draw.plants(S.material(material).name, rows) };
    },
  };
  // Wide, two squares, wide: twelve cells in each row.
  const SECTIONS = [['Sales', ['sales', 'deliveries', 'billing', 'desk']], ['Purchasing and stock', ['purchases', 'invoices', 'requisitions', 'stock']]];

  const seen = {}; // the numbers of the last visit, to show which ones have changed
  const tile = (key) => {
    const { title, area, icon: name } = FE.defs[key] || { title: 'Shortage desk', area: 'SD', icon: 'desk' };
    const { x, n, unit, say, crit, art } = TILES[key](); const changed = key in seen && seen[key] !== n; seen[key] = n;
    return h('li', { class: `tile tile--${area}${art ? ' tile--wide' : ''}`, ...FE.x(...x) }, h('a', { class: 'tile__a', href: `#${key}`, 'data-fk': `tile:${key}` },
      h('h3', {}, title),
      h('div', { class: 'tile__t' }, h('p', { class: 'tile__n' }, icon(name), h('b', { class: `${crit ? `status--${FE.critName[crit]}` : ''}${changed ? ' is-changed' : ''}` }, n)), h('p', {}, unit), h('p', { class: 'dim' }, say)),
      art));
  };
  tiles.data = (key) => TILES[key]();
  tiles.sections = () => SECTIONS.map(([name, keys]) => h('section', { class: 'space', 'aria-label': name, ...FE.x('std:section', 'Section') },
    h('h2', {}, name), h('ul', { class: 'tiles' }, keys.filter((key) => key !== 'desk' || FE.ext.on('desk')).map(tile))));
})();
