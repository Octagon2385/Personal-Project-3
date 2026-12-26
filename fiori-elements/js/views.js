// Own views of the list reports: board, map, receiving calendar, and chart with table.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store, x } = FE;
  FE.views = {};

  // Orders as cards by stage. Dragging a card one column to the right takes the next step.
  FE.views.board = (rows) => {
    const stages = S.stages.slice(0, 4);
    const next = (order) => stages[stages.indexOf(order.stage) + 1];
    const drop = (id, stage) => {
      const order = store.find('order', id);
      if (order.stage === stage) return;
      if (next(order) !== stage) { ui.toast(`${id} can only move to ${next(order) || 'Paid, once the customer has paid'}`); return; }
      FE.act.nextStep([id]);
    };
    const card = (order) => {
      const check = store.check(order); const step = next(order) && store.nextStep(order); const hold = step && store.hold(order);
      return h('li', { class: `bcard crit--${FE.critName[store.short(order) ? 1 : store.blocked(order) ? 2 : 0]}`, draggable: step ? 'true' : null, 'data-card': order.id, ondragstart: (e) => { e.dataTransfer.setData('text/plain', order.id); e.dataTransfer.effectAllowed = 'move'; } },
        h('a', { class: 'link', href: `#${order.id}` }, order.id), h('b', {}, S.customer(order.customer).name),
        h('p', {}, `${fmt.money(order.net)}, ${fmt.date(order.requested)}`),
        S.stages.indexOf(order.stage) < 2 && ui.status(store.blocked(order) ? 'Credit block' : check.text, store.blocked(order) ? 2 : check.crit),
        step && ui.btn(step.label, () => FE.act.nextStep([order.id]), { fk: `card:${order.id}`, title: hold || null, attrs: { 'aria-label': `${step.label} for ${order.id}` } }));
    };
    return h('div', { class: 'board' }, stages.map((stage) => {
      const mine = rows.filter((o) => o.stage === stage);
      const column = h('section', { class: 'bcol', 'aria-label': stage }, h('h3', {}, stage, h('span', {}, mine.length)), h('ul', {}, mine.map(card)), !mine.length && h('p', { class: 'dim' }, 'No orders'));
      column.addEventListener('dragover', (e) => { e.preventDefault(); column.classList.add('is-over-card'); });
      column.addEventListener('dragleave', (e) => { if (!column.contains(e.relatedTarget)) column.classList.remove('is-over-card'); });
      column.addEventListener('drop', (e) => { e.preventDefault(); column.classList.remove('is-over-card'); const id = e.dataTransfer.getData('text/plain'); if (store.find('order', id)) drop(id, stage); });
      return column;
    }));
  };

  FE.views.map = (rows) => h('div', {}, FE.draw.map(rows, (anchor, customer, list) => {
    const ref = ui.popover(anchor, h('div', { class: 'qv' }, h('div', { class: 'qv__top' }, h('div', {}, h('h3', {}, customer.name), h('p', {}, customer.city))), h('ul', { class: 'links' }, list.map((o) => h('li', {}, h('a', { class: 'link', href: `#${o.id}`, onclick: () => ref.close() }, o.id), h('span', {}, `${fmt.date(o.requested)}, ${o.stage}`), ui.status(store.check(o).text, store.check(o).crit, { showIcon: false }))))), { label: customer.name, width: 340 });
  }), h('p', { class: 'mapkey' }, h('span', { class: 'key key--plant' }, 'Plant'), h('span', { class: 'key key--sd' }, 'Customer with open orders'), h('span', { class: 'key key--bad' }, 'Pieces missing or credit block')));

  FE.views.calendar = (rows) => {
    const unknown = rows.filter((p) => p.confirmed === null && p.status !== 'Rejected');
    return h('div', {}, FE.draw.calendar(rows, (id) => FE.app.go(id)),
      unknown.length > 0 && h('div', { class: 'calnote' }, h('h3', {}, 'No confirmed date yet'), h('ul', { class: 'links' }, unknown.map((p) => h('li', {}, h('a', { class: 'link', href: `#${p.id}` }, p.id), h('span', {}, S.supplier(p.supplier).name), ui.status(p.status, store.purchaseCrit[p.status], { showIcon: false }))))));
  };

  // Net value by supplier. The chart filters the table below it.
  FE.views.spend = (rows, width) => {
    const state = FE.list.state('purchases');
    const totals = S.suppliers.map((s) => ({ key: s.id, label: s.name, value: rows.filter((p) => p.supplier === s.id && p.status !== 'Rejected').reduce((sum, p) => sum + p.net, 0) })).filter((r) => r.value).sort((a, b) => b.value - a.value);
    const picked = state.picked.filter((id) => totals.some((r) => r.key === id));
    const pick = (id) => { state.picked = picked.includes(id) ? picked.filter((k) => k !== id) : [...picked, id]; FE.list.render(); };
    const chosen = picked.length ? rows.filter((p) => picked.includes(p.supplier)) : rows;
    return h('div', { class: 'spend' },
      h('section', x('bb:viewSpend:Chart', 'macros:Chart'), h('h3', {}, 'Net value by supplier'), totals.length ? FE.draw.bars(totals, { label: 'Net value by supplier. Press a bar to filter the table.', picked, onpick: pick, format: fmt.money }) : h('p', { class: 'dim' }, 'No purchase orders match the filters.')),
      h('section', x('bb:viewSpend:Table', 'macros:Table'), h('div', { class: 'spend__h' }, h('h3', {}, `Purchase orders (${chosen.length})`), picked.length > 0 && ui.btn('Show all', () => { state.picked = []; FE.list.render(); }, { kind: 'ghost', iconName: 'close', fk: 'spendall' })), FE.list.table(chosen, { width, simple: true }).el));
  };
})();
