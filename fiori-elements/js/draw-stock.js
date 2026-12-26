// Own drawings for stock and purchase requisitions: stock over time, all plants at a glance, and sources of supply.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const D = FE.draw;
  const pct = (n) => `${Math.max(0, Math.min(100, n)).toFixed(2)}%`;

  // Stock for the next five weeks. The slider reads the value of a day.
  D.projection = (row) => {
    const days = 35; const points = store.outlook(row, days); const min = Math.min(0, ...points.map((p) => p.left)); const top = Math.max(...points.map((p) => p.left), row.reorder * 1.2, 1);
    const y = (v) => 96 - ((v - min) / (top - min)) * 90; const x = (day) => (day / days) * 100;
    const line = points.map((p, i) => (i ? `H${x(p.day).toFixed(1)}V${y(p.left).toFixed(1)}` : `M0 ${y(p.left).toFixed(1)}`)).join('');
    const mondays = [0, 7, 14, 21, 28];
    const out = h('output', { class: 'proj__o' }); const mark = h('b', { class: 'proj__m', 'aria-hidden': 'true' });
    const input = h('input', { type: 'range', min: 0, max: days, value: store.lowest(row).day, 'aria-label': 'Day', 'data-fk': 'proj', oninput: () => read() });
    const read = () => { const { day, left } = points[Number(input.value)]; const crit = left < 0 ? 1 : left < row.reorder ? 2 : 3; mark.style.setProperty('--from', pct(x(day))); mark.style.setProperty('--y', pct(y(left))); mark.className = `proj__m crit--${FE.critName[crit]}`; input.style.setProperty('--at', pct(x(day))); input.setAttribute('aria-valuetext', `${fmt.date(day)}: ${left} pieces`);
      const here = store.moves(row).filter((m) => m.firm && m.day === day); out.replaceChildren(h('b', {}, fmt.date(day, true)), ui.status(left < 0 ? `${-left} pieces missing` : `${fmt.num(left)} pieces`, crit), h('span', { class: 'dim' }, here.length ? here.map((m) => `${m.qty > 0 ? '+' : '\u2212'}${fmt.num(Math.abs(m.qty))} ${m.kind.toLowerCase()} ${m.doc}`).join(', ') : 'Nothing moves on this day')); };
    const el = h('div', { class: 'proj' }, h('div', { class: 'proj__c' }, FE.raw(`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${mondays.map((d) => `<path class="proj__g" d="M${x(d)} 0V100"/>`).join('')}<path class="proj__f" d="${line}V${y(0).toFixed(1)}H0Z"/><path class="proj__z" d="M0 ${y(0).toFixed(1)}H100"/><path class="proj__r" d="M0 ${y(row.reorder).toFixed(1)}H100"/><path class="proj__l" d="${line}"/></svg>`), h('span', { class: 'proj__rl', style: { '--y': pct(y(row.reorder)) } }, `Reorder point ${fmt.num(row.reorder)}`), mark), h('div', { class: 'slide proj__s' }, input), h('div', { class: 'proj__x', 'aria-hidden': 'true' }, mondays.map((d) => h('span', { style: { '--from': pct(x(d)) } }, d ? fmt.date(d).slice(4) : 'Today'))), out);
    read();
    return el;
  };

  // Every material in every plant. The colour says how far the stock on hand is above the reorder point.
  D.matrix = (rows, stateOf) => {
    const materials = [...new Set(rows.map((r) => r.material))]; const plants = S.plants.filter((p) => rows.some((r) => r.plant === p.id));
    return h('div', {}, h('div', { class: 'tablebox' }, h('table', { class: 'heat' }, h('caption', { class: 'sr' }, 'Stock that is free, by material and plant'), h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Material'), plants.map((p) => h('th', { scope: 'col' }, p.name)))),
      h('tbody', {}, materials.map((id) => h('tr', {}, h('th', { scope: 'row' }, D.picture(id), h('span', {}, S.material(id).name)), plants.map((p) => {
        const r = rows.find((q) => q.material === id && q.plant === p.id); if (!r) return h('td', {}, h('span', { class: 'dim' }, 'Filtered out'));
        const state = stateOf(r); const free = store.free(id, p.id); const times = r.onHand / r.reorder; const depth = Math.min(1, Math.max(0.12, times / 4));
        return h('td', {}, h('a', { class: `heat__c heat__c--${FE.critName[state.crit]}`, href: `#${r.id}`, 'data-fk': `heat:${r.id}`, style: { '--deep': `${Math.round(depth * 55)}%` }, 'aria-label': `${S.material(id).name} in ${p.name}: ${free} free, ${state.text}` }, state.crit < 3 && icon(FE.critIcon[FE.critName[state.crit]]), h('b', {}, fmt.num(free)), h('small', {}, state.crit < 3 ? state.text : `${times.toFixed(1)}\u00d7`)));
      })))))), h('p', { class: 'mapkey' }, 'Free pieces. The small number compares the stock on hand with the reorder point: 2.0\u00d7 is twice as much.'));
  };

  // Sources of supply for a requisition, side by side.
  D.supply = (r) => {
    const lead = store.leadTime(r.material); const offers = store.offers(r.material, r.qty); const best = Math.min(...offers.map((o) => o.price));
    return offers.map((offer) => { const s = S.supplier(offer.supplier); const days = offer.days ?? (lead ? lead.days : null); return { ...offer, s, arrives: days, late: days !== null && days > r.needed ? days - r.needed : 0, total: offer.price * r.qty, best: offer.price === best }; });
  };
  D.offers = (r, onpick) => h('ul', { class: 'supply' }, D.supply(r).map((o) => h('li', { class: `supply__c${o.late ? '' : ' is-good'}` }, h('h4', {}, o.s.name, h('small', {}, o.s.city)), D.stars(o.s.rating / 20), h('dl', { class: 'facts' }, ui.fact('Price', h('span', {}, `${fmt.money(o.price)} each`, o.best && h('small', { class: 'pill' }, 'Lowest'))), ui.fact('Net value', fmt.money(o.total)), ui.fact(o.days === null ? 'Arrives, as last time' : 'Arrives', o.arrives === null ? 'Not known' : fmt.date(o.arrives))), ui.status(o.late ? `${FE.plural(o.late, 'day')} too late` : 'In time', o.late ? 1 : 3), onpick && ui.btn('Order here', () => onpick(o.supplier), { fk: `offer:${o.supplier}`, attrs: { 'aria-label': `Order from ${o.s.name}` } }))));

  // The last day to order, from the time the supplier needed the last time.
  D.orderBy = (r) => { const lead = store.leadTime(r.material); return lead ? r.needed - lead.days : null; };
  D.orderByFacet = (r) => { const day = D.orderBy(r); if (store.requisitionState(r).text !== 'Open') return ui.status('Already ordered', 3); const late = day < 0; return h('div', { class: 'orderby' }, h('b', { class: `hf__v${late ? ' status--negative' : ''}` }, late ? `${FE.plural(-day, 'day')} ago` : fmt.date(day)), h('p', { class: 'dim' }, `The last order took ${store.leadTime(r.material).days} days`)); };
  D.needs = (rows, onpick) => {
    const open = rows.filter((r) => store.requisitionState(r).text === 'Open'); if (!open.length) return h('p', { class: 'dim' }, 'Every requisition in this list has been ordered.');
    const last = Math.max(...open.map((r) => r.needed)) + 3; const at = (day) => pct((Math.max(0, day) / last) * 100); const mondays = []; for (let d = 7; d < last; d += 7) mondays.push(d);
    return h('div', { class: 'needs' }, h('div', { class: 'needs__r needs__r--h', 'aria-hidden': 'true' }, h('span'), h('div', { class: 'needs__t' }, h('span', { style: { '--from': '0%' } }, 'Today'), mondays.map((d) => h('span', { style: { '--from': at(d) } }, fmt.date(d).slice(4))))),
      [...open].sort((a, b) => D.orderBy(a) - D.orderBy(b)).map((r) => { const by = D.orderBy(r); const late = by < 0; const text = late ? `Should have been ordered ${FE.plural(-by, 'day')} ago` : `Order by ${fmt.date(by)}`;
        return h('div', { class: `needs__r${late ? ' is-late' : ''}` }, h('p', {}, h('a', { class: 'link', href: `#${r.id}` }, `${fmt.num(r.qty)} ${S.material(r.material).name}`), ui.status(text, late ? 1 : by <= 7 ? 2 : 3)), h('div', { class: 'needs__t', role: 'img', 'aria-label': `${text}, needed on ${fmt.date(r.needed)}` }, h('i', { class: 'needs__free', style: { '--from': '0%', '--size': at(by) } }), h('i', { class: 'needs__lead', style: { '--from': at(by), '--size': pct(((r.needed - Math.max(0, by)) / last) * 100) } }), h('b', { style: { '--from': at(r.needed) } })), ui.btn('Order', () => onpick(r), { fk: `need:${r.id}`, attrs: { 'aria-label': `Create purchase order for ${r.id}` } })); }),
      h('p', { class: 'mapkey' }, h('span', { class: 'key key--free' }, 'Time to decide'), h('span', { class: 'key key--mm' }, 'Time the supplier needs')));
  };
})();
// Small parts for tables and sections.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, fmt, ui, store } = FE;
  const D = FE.draw;
  D.suggest = (offer) => (offer ? h('div', { class: 'suggest' }, h('b', {}, offer.s.name), h('small', {}, `${fmt.money(offer.price)}, ${offer.s.rating}% on time`)) : h('span', { class: 'dim' }, 'Ordered'));
  // The same material in the other plants, all bars on one scale.
  D.elsewhere = (row) => {
    const list = S.plants.map((p) => ({ p, onHand: S.onHand(row.material, p.id), promised: S.promised(row.material, p.id) + store.reserved(row.material, p.id), incoming: store.incoming(row.material, p.id), reorder: S.reorderPoint(row.material, p.id) }));
    return h('ul', { class: 'elsewhere' }, list.map(({ p, ...n }) => { const spare = Math.max(0, n.onHand - n.promised - n.reorder); return h('li', { class: p.id === row.plant ? 'is-here' : '' }, h('div', {}, p.id === row.plant ? h('b', {}, p.name) : h('a', { class: 'link', href: `#${row.material}/${p.id}` }, p.name), h('small', { class: 'dim' }, p.role)), D.stock(n), p.id === row.plant ? h('span', { class: 'dim' }, 'This plant') : ui.status(spare ? `${fmt.num(spare)} could be moved` : 'Nothing to spare', spare ? 3 : 0)); }));
  };
})();
