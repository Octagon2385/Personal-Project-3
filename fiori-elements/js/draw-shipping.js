// Own drawings for outbound deliveries: the dock, the load of a truck, and the way to the customer.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const D = FE.draw;
  const pct = (n) => `${Math.max(0, Math.min(100, n)).toFixed(2)}%`;
  const isOut = (o) => S.stages.indexOf(o.stage) >= 2;

  // The coming working days as docks, each with the deliveries that have to leave then.
  D.dock = (orders) => {
    const days = []; for (let day = 0; days.length < 5; day += 1) if (S.isWorkday(day)) days.push(day);
    return h('div', { class: 'dock' }, days.map((day) => {
      const list = orders.filter((o) => !isOut(o) && Math.max(0, store.leaves(o)) === day);
      return h('section', { class: `dock__d${day === 0 ? ' is-now' : ''}`, 'aria-label': fmt.date(day, true) }, h('h4', {}, day === 0 ? 'Today' : fmt.date(day), h('small', {}, list.length ? `${fmt.num(list.reduce((n, o) => n + store.kg(o), 0))} kg` : 'Nothing')),
        list.map((o) => {
          const [done, all] = store.pickTotal(o);
          return h('a', { class: 'dock__t', href: `#${o.delivery}`, 'data-fk': `dock:${o.delivery}` }, h('span', { class: 'dock__box', style: { '--size': pct((done / all) * 100) }, 'aria-hidden': 'true' }, icon('truck')), h('span', {}, h('b', {}, S.customer(o.customer).name), h('small', {}, done >= all ? 'Ready to load' : `${done} of ${all} picked`)));
        }));
    }));
  };
  D.dockLine = (orders) => { const list = orders.filter((o) => !isOut(o) && store.leaves(o) <= 0); return list.length ? `${FE.plural(list.length, 'delivery', 'deliveries')} must leave today, ${fmt.num(list.reduce((n, o) => n + store.kg(o), 0))} kg` : 'No delivery has to leave today'; };

  // One block for each item, as wide as it is heavy, and filled as far as it is picked.
  D.load = (order, heaviest) => { const lines = store.pickLines(order); const kg = store.kg(order); return h('div', { class: 'load' }, h('div', { class: 'load__b', role: 'img', 'aria-label': `${kg} kg. ${lines.map((l) => `${l.picked} of ${l.qty} ${S.material(l.material).name}`).join(', ')}`, style: { '--all': pct((Math.sqrt(kg) / Math.sqrt(heaviest)) * 100) } }, lines.map((l) => h('span', { style: { 'flex-grow': String(l.kg) } }, h('i', { style: { '--size': pct((l.picked / l.qty) * 100) } })))), h('small', {}, `${fmt.num(kg)} kg`)); };

  // The truck from above. Every piece is a block, sized by its weight, heavy ones first at the front wall.
  D.loadPlan = (order) => {
    const lines = store.pickLines(order).sort((a, b) => S.material(b.material).kg - S.material(a.material).kg);
    const total = lines.reduce((n, l) => n + l.qty, 0); const per = Math.ceil(total / 90);
    const blocks = lines.flatMap((l, tone) => { const kg = S.material(l.material).kg * per; const side = Math.max(1.125, Math.min(4.5, Math.sqrt(kg) * 0.44)); return Array.from({ length: Math.ceil(l.qty / per) }, (_, i) => h('i', { class: `tone${tone}${(i + 1) * per <= l.picked || (l.picked >= l.qty) ? '' : ' is-open'}`, style: { '--side': `${side.toFixed(2)}rem` } })); });
    const [done] = store.pickTotal(order);
    return h('div', { class: 'truck' },
      h('div', { class: 'truck__v', role: 'img', 'aria-label': `Truck with ${done} of ${total} pieces picked` }, h('div', { class: 'truck__cab' }, h('span', {}, 'Front')), h('div', { class: 'truck__bed' }, blocks), h('div', { class: 'truck__door' }, h('span', {}, 'Door'))),
      h('ul', { class: 'truck__k' }, lines.map((l, tone) => h('li', {}, h('i', { class: `tone${tone}` }), h('span', {}, h('b', {}, S.material(l.material).name), h('small', {}, `${l.picked} of ${l.qty} picked, ${fmt.num(l.kg)} kg`))))),
      h('p', { class: 'dim' }, `${per > 1 ? `One block is ${per} pieces. ` : ''}Outlined blocks are not picked yet. The heaviest pieces go to the front.`));
  };

  // The way on a line, for the tracking view.
  D.trip = (order) => { const t = store.trip(order); const from = S.plant(order.plant).name; const to = S.customer(order.customer); return h('div', { class: `trip crit--${FE.critName[t.crit]}` }, h('p', { class: 'trip__e' }, h('b', {}, from), h('small', {}, `${isOut(order) ? 'Left' : 'Leaves'} ${fmt.date(t.leave)}`)), h('div', { class: 'trip__l', role: 'img', 'aria-label': `${t.text}, ${Math.round(t.at * 100)}% of the way`, style: { '--from': pct(t.at * 100) } }, h('i'), h('span', {}, icon(t.at === 1 ? 'check' : 'truck'))), h('p', { class: 'trip__e' }, h('b', {}, to.city), h('small', {}, `${t.at === 1 ? 'Arrived' : 'Due'} ${fmt.date(t.arrive)}`))); };

  // The same way on the map of the shared data.
  D.route = (order) => {
    const a = S.plant(order.plant); const b = S.customer(order.customer); const t = store.trip(order); const c = D.bend(a, b);
    const at = (k) => ({ x: (1 - k) ** 2 * a.x + 2 * k * (1 - k) * c.x + k * k * b.x, y: (1 - k) ** 2 * a.y + 2 * k * (1 - k) * c.y + k * k * b.y });
    const part = `M${a.x} ${a.y}Q${a.x + (c.x - a.x) * t.at} ${a.y + (c.y - a.y) * t.at} ${at(t.at).x} ${at(t.at).y}`; const place = (p) => ({ '--x': `${p.x}%`, '--y': `${(p.y / 70) * 100}%` }); const now = at(t.at);
    return h('div', { class: 'routebox' }, h('div', { class: 'smap smap--route' },
      FE.raw(`<svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true">${D.LAND}<path class="smap__way" d="${D.curve(a, b)}"/><path class="smap__done" d="${part}"/></svg>`),
      h('div', { class: 'smap__plant', style: place(a) }, h('span', {}, icon('stock')), h('b', {}, a.name)),
      h('div', { class: `smap__c${b.x > 72 ? ' is-left' : ''}`, style: place(b) }, h('span', { class: 'smap__n' }, icon('home')), h('span', { class: 'smap__t' }, b.name)),
      t.at > 0 && t.at < 1 && h('div', { class: 'smap__truck', style: place(now), 'aria-hidden': 'true' }, icon('truck'))),
    h('p', {}, ui.status(t.text, t.crit), ' ', t.at === 1 ? `on ${fmt.date(t.arrive)}` : `Expected on ${fmt.date(t.arrive)}`));
  };

  // Delivery note and packing list, as they would be printed.
  D.note = (order, packing) => { const c = S.customer(order.customer); const r = S.reach[c.id]; return h('article', { class: 'paper' }, D.letterhead(packing ? 'Packing list' : 'Delivery note', order.delivery),
    h('div', { class: 'paper__a' }, h('address', {}, h('b', {}, c.name), h('br'), r.street, h('br'), c.city), h('dl', {}, [['Sales order', order.id], ['Your reference', order.reference], ['Delivery date', fmt.date(order.requested, true)]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))),
    h('table', {}, h('thead', {}, h('tr', {}, ['Item', 'Material', 'Quantity', packing ? 'Weight' : 'Received'].map((t, i) => h('th', { class: i > 1 ? 'num' : '', scope: 'col' }, t)))), h('tbody', {}, store.pickLines(order).map((l) => h('tr', {}, h('td', {}, l.item), h('td', {}, S.material(l.material).name), h('td', { class: 'num' }, fmt.num(l.qty)), h('td', { class: 'num' }, packing ? `${fmt.num(l.kg)} kg` : '________'))))),
    h('p', { class: 'paper__f' }, packing ? `Total weight ${fmt.num(store.kg(order))} kg` : 'Date and signature ______________________________')); };
  D.letterhead = (title, id) => h('header', { class: 'paper__h' }, h('p', {}, h('b', {}, 'Corvane'), h('small', {}, 'Coffee Machines')), h('h3', {}, title, h('small', {}, id)));
})();
