// The sourcing plan for the shortage: choose how many pieces come from where, and see date and cost.
// Used in the dialog on the sales order and on the Shortage desk.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const sourcing = (FE.sourcing = {});

  // Fills the shortage from the given sources, cheapest first, and respects minimum orders.
  const fill = (sources) => {
    const picks = {};
    let left = S.story.short;
    sources.filter((s) => s.min).forEach((s) => { const qty = Math.min(s.min, s.max); picks[s.id] = qty; left -= qty; });
    [...sources].sort((a, b) => a.extra - b.extra).forEach((s) => {
      const qty = Math.max(0, Math.min(left, s.max - (picks[s.id] || 0)));
      picks[s.id] = (picks[s.id] || 0) + qty;
      left -= qty;
    });
    return picks;
  };
  // Every combination of sources, filled this way and judged by the shared plan().
  const candidates = () => {
    const all = S.sources.filter((s) => s.max > 0);
    return Array.from({ length: 2 ** all.length - 1 }, (_, i) => all.filter((_s, bit) => (i + 1) & (1 << bit)))
      .map((set) => fill(set)).map((picks) => ({ picks, plan: S.plan(picks) })).filter((c) => c.plan.complete);
  };
  const best = (score, only = () => true) => candidates().filter(only).sort((a, b) => score(a.plan) - score(b.plan))[0]?.picks || {};
  sourcing.presets = [
    { key: 'cheap', label: 'Cheapest on time', picks: () => best((p) => p.total, (c) => c.plan.onTime) },
    { key: 'fast', label: 'Fastest', picks: () => best((p) => p.delivery * 1e6 + p.total) },
    { key: 'wait', label: 'Just wait', picks: () => ({ wait: S.story.short }) },
  ];

  // Returns { el, picks(), plan() }. onchange runs after every change.
  sourcing.create = ({ onchange } = {}) => {
    let picks = {};
    const need = S.story.short;
    const rows = new Map();
    const head = h('div', { class: 'splan__head', role: 'status', 'aria-live': 'polite' });
    const cover = h('div', { class: 'splan__cover' });
    const presets = h('div', { class: 'splan__presets', role: 'group', 'aria-label': 'Suggested plans' });

    const set = (id, value) => {
      const source = S.sources.find((s) => s.id === id);
      picks[id] = Math.max(0, Math.min(source.max, Math.round(value) || 0));
      update();
    };
    const row = (source, i) => {
      const range = h('input', { type: 'range', min: 0, max: Math.min(source.max, need), step: 1, value: 0, 'aria-label': `Pieces from ${source.name}`, oninput: () => set(source.id, Number(range.value)) });
      const field = h('input', { type: 'number', class: 'fld__in num', min: 0, max: source.max, value: 0, 'aria-label': `Pieces from ${source.name}, number`, onchange: () => set(source.id, Number(field.value)) });
      const less = ui.btn('', () => set(source.id, (picks[source.id] || 0) - 1), { kind: 'ghost', iconName: 'minus', title: `One less from ${source.name}` });
      const more = ui.btn('', () => set(source.id, (picks[source.id] || 0) + 1), { kind: 'ghost', iconName: 'plus', title: `One more from ${source.name}` });
      const limit = h('small', { class: 'dim' });
      const el = h('li', { class: 'ssrc', style: { '--tone': `var(--src${i})` } },
        h('span', { class: 'ssrc__i' }, icon(source.kind === 'transfer' ? 'truck' : source.id === 'wait' ? 'clock' : 'cart')),
        h('div', { class: 'ssrc__n' }, h('b', {}, source.name), limit),
        h('dl', { class: 'ssrc__f' }, h('div', {}, h('dt', {}, 'At the dock'), h('dd', {}, fmt.date(source.arrives))), h('div', {}, h('dt', {}, 'Extra each'), h('dd', {}, source.extra ? fmt.money(source.extra) : 'None'))),
        h('div', { class: 'ssrc__q' }, less, range, more, h('span', { class: 'fld' }, field)));
      rows.set(source.id, { source, range, field, less, more, limit, el });
      return el;
    };

    const update = () => {
      const plan = S.plan(picks);
      rows.forEach(({ source, range, field, less, more, limit, el }) => {
        const qty = picks[source.id] || 0;
        const problem = plan.problems.find((p) => p.source === source.id);
        range.value = qty; field.value = qty;
        range.style.setProperty('--at', `${(qty / Math.min(source.max, need)) * 100}%`);
        less.disabled = qty <= 0; more.disabled = qty >= source.max;
        el.classList.toggle('is-used', qty > 0);
        limit.textContent = problem ? problem.text.split(': ')[1] : `${source.max} available${source.min ? `, at least ${source.min}` : ''}`;
        limit.className = problem ? 'status--negative' : 'dim';
      });
      head.className = `splan__head ${!plan.complete ? '' : plan.onTime ? 'is-good' : 'is-bad'}`;
      head.replaceChildren(
        h('div', { class: 'splan__date' }, h('small', {}, `At ${S.customer(S.order(S.story.order).customer).name}`),
          h('b', {}, plan.complete ? fmt.date(plan.delivery) : plan.problems.length ? 'Not possible' : `${plan.missing} to go`),
          ui.status(!plan.complete ? 'Choose where the pieces come from' : plan.onTime ? 'On time' : `${FE.plural(plan.daysLate, 'working day')} late`, !plan.complete ? 0 : plan.onTime ? 3 : 1)),
        h('dl', { class: 'splan__cost' },
          h('div', {}, h('dt', {}, 'Extra purchase and transport cost'), h('dd', {}, fmt.money(plan.extraCost))),
          h('div', {}, h('dt', {}, 'Late fee'), h('dd', {}, plan.complete ? fmt.money(plan.lateFee) : '\u2013')),
          h('div', { class: 'is-total' }, h('dt', {}, 'Total'), h('dd', {}, plan.complete ? fmt.money(plan.total) : '\u2013'))));
      cover.replaceChildren(
        h('div', { class: 'splan__bar', role: 'img', 'aria-label': `${Math.min(plan.covered, need)} of ${need} pieces covered` },
          plan.used.map((s) => h('i', { style: { '--size': `${(s.qty / Math.max(need, plan.covered)) * 100}%`, '--tone': `var(--src${S.sources.findIndex((x) => x.id === s.id)})` } }, h('span', {}, s.qty)))),
        h('p', {}, h('b', {}, `${plan.covered} of ${need} pieces`), plan.spare ? `, ${plan.spare} more than needed` : ''));
      presets.replaceChildren(...sourcing.presets.map((preset) => {
        const same = JSON.stringify(clean(preset.picks())) === JSON.stringify(clean(picks));
        return h('button', { type: 'button', class: 'btn', 'aria-pressed': String(same), 'data-fk': `preset:${preset.key}`, onclick: () => { picks = { ...preset.picks() }; FE.keepFocus(update); } }, h('span', {}, preset.label));
      }));
      if (onchange) onchange(plan);
    };
    const clean = (p) => Object.entries(p).filter(([, qty]) => qty > 0).sort();
    const list = h('ul', { class: 'splan__list' }, S.sources.map((source, i) => ({ source, i })).filter(({ source }) => source.max > 0).map(({ source, i }) => row(source, i)));
    const el = h('div', { class: 'splan' }, head, cover, presets, list);
    update();
    return { el, picks: () => picks, plan: () => S.plan(picks) };
  };

  sourcing.confirm = (picks) => {
    const cover = store.applyPlan(picks);
    const { plan } = cover;
    const words = cover.docs.map((doc) => h('li', {}, icon('good'), h('span', {}, `${doc.type} ${doc.id}: ${doc.source.qty} pieces, ${fmt.date(doc.source.arrives)}`)));
    ui.dialog({
      title: 'The shortage is covered', state: 'positive', width: 460,
      body: [h('p', {}, `Sales order ${cover.order} reaches the customer on ${fmt.date(plan.delivery, true)}${plan.onTime ? ', on time' : `, ${FE.plural(plan.daysLate, 'working day')} late`}. Extra cost: ${fmt.money(plan.total)}.`), h('ul', { class: 'doclist' }, words)],
      buttons: [{ label: 'Done', kind: 'emph' }],
    });
  };
  sourcing.open = () => {
    const confirm = h('button', { type: 'button', class: 'btn btn--emph' }, 'Confirm plan');
    const planner = sourcing.create({ onchange: (plan) => { confirm.disabled = !plan.complete; } });
    const material = S.material(S.story.material);
    const dialog = ui.dialog({
      title: `${S.story.short} ${material.name}s are missing`, width: 760, cls: 'dlg--plan',
      body: [h('p', { class: 'dim splan__say' }, `Sales order ${S.story.order} is due on ${fmt.date(S.order(S.story.order).requested, true)}. The customer takes one complete delivery only. Each working day late costs ${fmt.money(S.LATE_FEE)}.`), planner.el],
      buttons: [{ label: 'Cancel' }],
    });
    confirm.addEventListener('click', () => { dialog.close(); sourcing.confirm(planner.picks()); });
    dialog.el.querySelector('.dlg__foot').prepend(confirm);
  };
})();
