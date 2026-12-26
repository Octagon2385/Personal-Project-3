// Parts that some list reports have on top of the table: key figure tags, visual filters, a chart, and a tree.
(() => {
  'use strict';
  const FE = window.FE;
  const { h, icon, fmt, ui, x } = FE;
  const D = FE.draw;
  const parts = (FE.listParts = {});

  // UI.KPI: a tag in the title. Pressing it opens a card with a chart and a way to the list.
  parts.tags = (d, apply) => d.tags && h('div', { class: 'kpis', ...x(`${d.key}/KPI`, 'UI.KPI') }, d.tags().map((t) => h('button', { type: 'button', class: `kpi kpi--${FE.critName[t.crit]}`, 'aria-haspopup': 'dialog', 'data-fk': `tag:${t.id}`, onclick: (e) => {
    const ref = ui.popover(e.currentTarget, h('div', { class: 'qv' }, h('div', { class: 'qv__top' }, h('div', {}, h('h3', {}, t.label), h('p', { class: 'hf__v' }, t.value))), t.rows.length ? D.bars(t.rows, { label: `${t.label} by customer`, format: fmt.money }) : h('p', { class: 'dim' }, 'Nothing here.'), h('ul', { class: 'qv__links' }, h('li', {}, h('button', { type: 'button', class: 'link', onclick: () => { ref.close(); apply(t.set); } }, 'Show in the list')))), { label: t.label, width: 380 });
  } }, t.crit > 0 && icon(FE.critIcon[FE.critName[t.crit]]), h('span', { class: 'kpi__l' }, t.label), h('b', {}, t.value))));

  // Visual filters: small charts that are filters. SAP offers bars, and lines for dates.
  const line = (v, state, change) => {
    const rows = v.rows; const top = Math.max(...rows.map((r) => r.value), 1); const at = (i) => ((i + 0.5) / rows.length) * 100; const up = (r) => 68 - (r.value / top) * 58;
    return h('div', { class: 'vline', role: 'group', 'aria-label': v.title }, FE.raw(`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${rows.map((r, i) => `${i ? 'L' : 'M'}${at(i).toFixed(1)} ${up(r).toFixed(1)}`).join('')}"/></svg>`),
      rows.map((r) => h('button', { type: 'button', 'aria-pressed': String(state.dates[v.p] === r.key), 'aria-label': `${r.label}: ${fmt.money(r.value)}`, 'data-fk': `vl:${r.key}`, onclick: () => change((s) => { if (s.dates[v.p] === r.key) delete s.dates[v.p]; else s.dates[v.p] = r.key; }) }, h('i', { style: { '--yy': (up(r) / 100).toFixed(3) } }), h('b', {}, fmt.short(r.value)), h('small', {}, r.label))));
  };
  parts.visual = (d, state, change) => h('div', { class: 'vfilters', role: 'search', 'aria-label': 'Visual filters', ...x(`${d.key}/VisualFilter`, 'Common.ValueList') }, d.visual.map((v) => {
    const rows = v.rows(d.rows()); const picked = state.filters[v.p] || [];
    return h('section', { class: 'vfilter' }, h('h3', {}, v.title), v.type === 'Line' ? line({ ...v, rows }, state, change) : D.bars(rows.slice(0, 4), { label: v.title, picked, format: fmt.short, onpick: (k) => change((s) => { const next = picked.includes(k) ? picked.filter((q) => q !== k) : [...picked, k]; if (next.length) s.filters[v.p] = next; else delete s.filters[v.p]; }) }),
      rows.length > 4 && v.type !== 'Line' && h('small', { class: 'dim' }, `The top 4 of ${rows.length}`), v.type === 'Line' && h('small', { class: 'dim' }, `The last ${rows.length} due dates`));
  }));

  // Chart of an analytical list page. The chosen bars filter the table below.
  parts.chart = (d, state, rows, redraw) => {
    const { dims, value, title } = d.alp; const [p, , key, name] = dims.find(([q]) => q === state.dim) || dims[0];
    const sums = new Map(); rows.forEach((r) => sums.set(key(r), (sums.get(key(r)) || 0) + value(r)));
    const bars = [...sums].map(([k, v]) => ({ key: k, label: name(k), value: v })).sort((a, b) => b.value - a.value);
    const picked = state.picked.filter((k) => sums.has(k)); const pick = (k) => { state.picked = picked.includes(k) ? picked.filter((q) => q !== k) : [...picked, k]; redraw(); };
    return { rows: picked.length ? rows.filter((r) => picked.includes(key(r))) : rows,
      el: h('section', { class: 'card alp', ...x(`${d.key}/Chart`, 'UI.Chart') }, h('div', { class: 'tbar tbar--wrap' }, h('h2', {}, title), h('span', { class: 'grow' }), picked.length > 0 && ui.btn('Clear selection', () => { state.picked = []; redraw(); }, { kind: 'ghost', fk: 'alpclear' }), ui.segmented('Show by', dims.map(([q, label]) => ({ value: q, label })), p, (v) => { state.dim = v; state.picked = []; redraw(); }, { fk: 'dim' })), h('div', { class: 'card__p tone-sd' }, bars.length ? D.bars(bars, { label: `${title}. Press a bar to filter the table.`, picked, onpick: pick, format: fmt.money }) : h('p', { class: 'dim' }, 'Nothing to show.'))) };
  };
  parts.layout = (d, state, redraw) => d.alp && ui.segmented('Chart and table', [{ value: 'both', label: 'Chart and table', icon: 'split' }, { value: 'chart', label: 'Chart only', icon: 'chart' }, { value: 'table', label: 'Table only', icon: 'table' }], state.layout, (v) => { state.layout = v; redraw(); }, { fk: 'alp' });

  // Tree table: groups that open and close, with sums. The leaves open their page.
  parts.tree = (d, state, rows, levels, redraw) => {
    const cols = d.tree.columns; const { fields } = d; const body = [];
    const sum = (list, p) => list.reduce((n, r) => n + fields[p].get(r), 0); const closed = (id) => state.closed.has(id);
    const walk = (list, depth, path) => {
      if (depth === levels.length) { list.forEach((r) => { const id = d.id ? d.id(r) : r.id; body.push(h('tr', { class: 'row', role: 'row', 'aria-level': depth + 1, 'data-id': id, tabindex: '-1', 'data-fk': `row:${id}`, onclick: () => FE.app.go(id) }, h('td', { style: { '--in': depth } }, h('span', { class: 'tree__l' }, h('a', { class: 'link', href: `#${id}`, 'data-fk': `leaf:${id}` }, fields[d.tree.leaf].text(r)))), cols.map((p) => h('td', { class: 'num' }, FE.def.show(d, p, r))))); }); return; }
      const f = fields[levels[depth]]; const groups = new Map(); list.forEach((r) => { const k = f.get(r); groups.set(k, [...(groups.get(k) || []), r]); });
      groups.forEach((mine, k) => { const id = `${path}/${k}`; const open = !closed(id);
        body.push(h('tr', { class: 'tree__g', role: 'row', 'aria-level': depth + 1, 'aria-expanded': String(open) }, h('td', { style: { '--in': depth } }, h('button', { type: 'button', class: 'tree__b', 'aria-expanded': String(open), 'data-fk': `tree:${id}`, onclick: () => { if (open) state.closed.add(id); else state.closed.delete(id); redraw(); } }, icon(open ? 'down' : 'right'), h('b', {}, f.text(mine[0])))), cols.map((p) => h('td', { class: 'num' }, fmt.num(sum(mine, p))))));
        if (open) walk(mine, depth + 1, id); });
    };
    walk(rows, 0, '');
    return h('div', { class: 'tablebox' }, h('table', { class: 'tbl tbl--tree', role: 'treegrid', 'aria-label': `${d.many} by ${fields[levels[0]].label.toLowerCase()}` }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Group, material, plant'), cols.map((p) => h('th', { scope: 'col', class: 'num' }, fields[p].label)))), h('tbody', {}, body.length ? body : h('tr', {}, h('td', { colspan: cols.length + 1, class: 'nodata' }, 'No data found.')))));
  };
})();
