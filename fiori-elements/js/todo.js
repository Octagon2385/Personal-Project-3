// The To-Dos on the home page: situations to look into and tasks to decide, one small card each.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const todo = (FE.todo = {});
  const START = { tab: 'situations', asking: null };
  let state = { ...START };

  // What a card says, and what to point at in the document it opens: a button, or a section with its extension.
  const CARDS = {
    short: (i) => { const o = store.find('order', i.doc); const late = store.daysLate(o); return { icon: 'negative', head: `${i.qty} ${S.material(i.material).name}s missing`, of: `${S.customer(o.customer).name}, order ${i.doc}`, text: late ? `${FE.plural(late, 'working day')} late, costs ${fmt.money(late * S.LATE_FEE)}` : `Due ${fmt.date(o.requested)}`, button: 'o:solveShortage' }; },
    late: (i) => { const p = store.find('purchase', i.doc); return { icon: 'clock', head: `Delivery ${FE.plural(i.days, 'working day')} late`, of: `${S.supplier(p.supplier).name}, order ${i.doc}`, text: `Wanted ${fmt.date(p.due)}, now ${fmt.date(p.confirmed)}`, section: ['secWaiting', 'Waiting'] }; },
    credit: (i) => { const o = store.find('order', i.doc); return { icon: 'lock', head: `${fmt.money(i.amount)} over the credit limit`, of: `${S.customer(o.customer).name}, order ${i.doc}`, text: `Blocked, but due ${fmt.date(o.requested)}`, button: 'o:releaseCreditBlock' }; },
    approval: (i) => { const p = store.find('purchase', i.doc); return { icon: 'order', head: `Approve ${fmt.money(i.amount)} of spare parts`, of: `${S.supplier(p.supplier).name}, order ${i.doc}`, decide: p }; },
    match: (i) => { const b = store.find('bill', i.doc); return { icon: 'scales', head: `Invoice is ${fmt.money(i.amount)} too high`, of: `${S.supplier(S.purchase(b.purchase).supplier).name}, ${i.doc}`, text: S.match(i.doc).rows.some((r) => r.qtyOver) ? 'More pieces billed than received' : 'The price is higher than ordered', section: ['secMatch', 'ThreeWayMatch'] }; },
  };
  const TABS = [
    { id: 'situations', label: 'Situations', types: ['short', 'late', 'credit'], x: ['std:situation', 'Situation'] }, // the most expensive first
    { id: 'tasks', label: 'Tasks', types: ['approval', 'match'], x: ['std:task', 'Task'] },
  ];
  const focus = (key) => FE.home.el.querySelector(`[data-fk="${key}"]`)?.focus({ preventScroll: true });
  const go = (next) => { Object.assign(state, next); todo.draw(); };

  // The link opens the document. Once it is there, show where to carry on.
  const guide = (doc, { button, section }) => setTimeout(() => {
    if (FE.app.route.id !== doc) return;
    if (button) FE.point(`[data-fk="${button}"]`); else if (FE.ext.on(section[0])) FE.op.toSection(section[1]);
  }, 60);

  // A decision is confirmed inside the card. A rejection also needs a reason.
  const buttons = () => h('div', { class: 'todo__b' }, [['approve', 'Approve'], ['reject', 'Reject']].map(([what, label]) => ui.btn(label, () => { go({ asking: what }); focus(what === 'reject' ? 'todo:reason' : 'todo:submit'); }, { fk: `todo:${what}`, attrs: { 'aria-haspopup': 'true' } })));
  const question = (p) => {
    const what = state.asking;
    const reason = what === 'reject' && FE.act.box({ type: 'text', maxlength: 60, placeholder: 'Reason', 'aria-label': 'Reason for rejecting', 'data-fk': 'todo:reason', oninput: () => { reason.removeAttribute('aria-invalid'); reason.parentElement.classList.remove('fld--negative'); } });
    const stop = () => { go({ asking: null }); focus(`todo:${what}`); };
    const submit = async (e) => {
      e.preventDefault(); const text = reason && reason.value.trim();
      if (reason && !text) { reason.value = ''; reason.placeholder = 'Enter a reason'; reason.setAttribute('aria-label', 'Reason for rejecting, required'); reason.setAttribute('aria-invalid', 'true'); reason.parentElement.classList.add('fld--negative'); reason.focus(); return; }
      const card = e.currentTarget.closest('.todo__c'); state.asking = null;
      if (!FE.reduced()) await card.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.94)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' }).finished;
      if (reason) store.reject(p, text); else store.approve(p);
      focus('todo:tasks');
    };
    return h('form', { class: 'todo__q', 'aria-labelledby': 'todo-q', onsubmit: submit, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); stop(); } } },
      reason ? FE.act.wrap(reason) : h('p', {}, `${fmt.money(p.net)}, sent to ${S.supplier(p.supplier).name}`),
      h('div', { class: 'todo__b' }, ui.btn('Submit', null, { kind: 'emph', fk: 'todo:submit', attrs: { type: 'submit' } }), ui.btn('Cancel', stop, { fk: 'todo:cancel' })));
  };

  const card = (issue, now) => {
    const c = CARDS[issue.type](issue); const asking = c.decide && state.asking;
    return h('li', { class: `todo__c todo__c--${issue.area}`, ...FE.x(...now.x) }, h('span', { class: now.id === 'situations' ? 'lamp' : 'todo__i' }, icon(c.icon)),
      h('div', { class: 'todo__t' }, asking ? [h('h3', { id: 'todo-q' }, `${asking === 'approve' ? 'Approve' : 'Reject'} order ${issue.doc}?`), question(c.decide)]
        : [h('h3', {}, h('a', { class: 'todo__a', href: `#${issue.doc}`, 'data-fk': `todo:${issue.doc}`, onclick: () => !c.decide && guide(issue.doc, c) }, c.head)), h('p', {}, c.of), c.text && h('p', { class: 'dim' }, c.text), c.decide && buttons()]),
      !asking && icon('right'));
  };
  const none = (text, button) => h('div', { class: 'todo__none' }, icon('good'), h('p', {}, text), button);

  todo.render = () => {
    const issues = store.issues(); const of = (t) => t.types.flatMap((type) => issues.filter((i) => i.type === type));
    const now = TABS.find((t) => t.id === state.tab); const other = TABS.find((t) => t !== now); const list = of(now); const left = of(other).length;
    if (!list.some((i) => i.type === 'approval')) state.asking = null;
    const bar = h('div', { class: 'tabs', role: 'tablist', 'aria-labelledby': 'todo-h', 'data-pass': true }, TABS.map((t) => h('button', { type: 'button', role: 'tab', class: 'tab', id: `todo-${t.id}`, 'aria-controls': 'todo-p', 'aria-selected': String(t === now), tabindex: t === now ? '0' : '-1', 'data-fk': `todo:${t.id}`, onclick: () => go({ tab: t.id, asking: null }) }, t.label, h('span', { class: 'tab__n' }, ` (${of(t).length})`))));
    ui.tabKeys(bar);
    return h('section', { class: 'todo', 'aria-labelledby': 'todo-h', ...FE.x('std:todos', 'To-Dos') },
      h('div', { class: 'todo__h' }, h('h2', { id: 'todo-h' }, 'To-Dos'), issues.length > 0 && bar),
      !issues.length ? none([h('b', {}, 'All decided. '), 'Every order has a date and every invoice an answer.'], ui.btn('Reset demo data', FE.app.reset, { iconName: 'reset', fk: 'todo:reset' }))
        : h('div', { id: 'todo-p', role: 'tabpanel', 'aria-labelledby': `todo-${now.id}` }, list.length ? h('ul', { class: 'todo__l' }, list.map((issue) => card(issue, now)))
          : none(`No open ${now.label.toLowerCase()}.`, ui.btn(`Show ${FE.plural(left, other.label.toLowerCase().slice(0, -1))}`, () => { go({ tab: other.id }); focus(`todo:${other.id}`); }, { fk: 'todo:other' }))));
  };
  // Draws only this part again, so the tiles stay as they are.
  todo.draw = () => { FE.keepFocus(() => FE.home.el.querySelector('.todo').replaceWith(todo.render())); FE.emit('drawn', FE.home.el); FE.xray.moved(); };
  todo.reset = () => { state = { ...START }; };
})();
