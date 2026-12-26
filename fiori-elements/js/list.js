// The list report engine: title, header with filters, tabs, table and own views, drawn from a definition.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, x } = FE;
  const ext = FE.ext;
  const { active, show } = FE.def;
  const list = (FE.list = {});
  let host = null; let key = null;

  // State of each app --------------------------------------------------------------------------------------
  const blank = () => ({ filters: {}, dates: {}, search: '', value: 0, tab: 'All', sort: null, cols: null, fields: null, group: null });
  const states = {};
  list.state = (app) => (states[app] = states[app] || { ...blank(), variant: 'std', limit: 20, selected: new Set(), open: !FE.phone(), days: false, picked: [], extra: [], messageClosed: false, layout: 'both', visual: false, dim: null, closed: new Set() });
  const L = () => list.state(key);
  const def = () => FE.defs[key];
  const COUNTED = Object.keys(blank());
  const snap = (state) => JSON.stringify(COUNTED.map((k) => state[k]));
  const variants = () => [{ id: 'std', name: 'Standard', state: {} }, ...def().variants, ...L().extra];
  const variant = () => variants().find((v) => v.id === L().variant) || variants()[0];
  const dirty = () => snap(L()) !== snap({ ...blank(), ...variant().state });
  const pickVariant = (id) => { Object.assign(L(), blank(), { variant: id }); Object.assign(L(), FE.clone(variant().state), { limit: 20 }); list.render(); };
  list.set = (app, state) => { const all = list.state(app); Object.assign(all, blank(), { variant: 'std', limit: 20, picked: [], open: !FE.phone() }, state); all.selected.clear(); };
  // Opens an app with certain filters, as a link with a navigation context does.
  list.openWith = (app, filters, dates = {}) => { list.set(app, { filters, dates }); FE.app.go(app); };
  list.reset = () => Object.keys(states).forEach((app) => delete states[app]);

  // Filtering ------------------------------------------------------------------------------------------------
  const DATES = [['any', 'Any date', () => true], ['past', 'Before today', (d) => d < 0], ['today', 'Today', (d) => d === 0], ['next7', 'Next 7 days', (d) => d >= 0 && d <= 7], ['next14', 'Next 14 days', (d) => d >= 0 && d <= 14], ['later', 'Later than that', (d) => d > 14]];
  const dateTest = (value) => (typeof value === 'number' ? (d) => d === value : DATES.find(([k]) => k === value)[2]);
  const idOf = (rec) => (def().id ? def().id(rec) : rec.id);
  list.ids = () => { const t = tabOf(); return grouped(sorted(list.rows()), (t && t.group) || L().group).map(idOf); };
  const tabOf = () => def().tabs.find((t) => t.key === L().tab);
  const grouped = (rows, p) => { if (!p) return rows; const f = def().fields[p]; return [...rows].sort((a, b) => f.text(a).localeCompare(f.text(b))); };
  const raw = (rec, p) => def().fields[p].get(rec);
  const passes = (rec, state = L()) => {
    const d = def();
    if (state.search && !state.search.toLowerCase().split(/\s+/).every((word) => d.search(rec).toLowerCase().includes(word))) return false;
    for (const [p, values] of Object.entries(state.filters)) {
      const f = d.fields[p];
      if (typeof values === 'string') { if (!f.text(rec).toLowerCase().includes(values.toLowerCase())) return false; } else if (values.length && !values.some((v) => (f.match ? f.match(rec, v) : f.get(rec) === v))) return false;
    }
    for (const [p, value] of Object.entries(state.dates)) { const day = raw(rec, p); if (day === null || day === undefined || !dateTest(value)(day)) return false; }
    return !(d.customFilter && ext.on(d.customFilter.ext) && state.value && d.customFilter.get(rec) < state.value);
  };
  const inTab = (rec, tab) => { const t = def().tabs.find((q) => q.key === tab); return !t || !t.test || t.test(rec); };
  list.rows = (tab = L().tab) => def().rows().filter((rec) => passes(rec) && inTab(rec, tab));
  const sort = () => L().sort || def().sort;
  const sorted = (rows) => {
    const { p, desc } = sort(); const f = def().fields[p];
    const value = (rec) => (f.type === 'ref' ? f.text(rec) : f.get(rec) ?? Infinity);
    return [...rows].sort((a, b) => { const m = value(a); const n = value(b); return (typeof m === 'number' && typeof n === 'number' ? m - n : String(m).localeCompare(String(n))) * (desc ? -1 : 1); });
  };
  const activeFilters = () => Object.values(L().filters).filter((v) => v.length).length + Object.keys(L().dates).length + (L().search ? 1 : 0) + (def().customFilter && ext.on(def().customFilter.ext) && L().value ? 1 : 0);
  const change = (fn) => { fn(L()); L().limit = 20; list.render(); };
  const setFilter = (p, value) => change((s) => { if (value && value.length) s.filters[p] = value; else delete s.filters[p]; });
  const clear = () => change((s) => Object.assign(s, { filters: {}, dates: {}, search: '', value: 0 }));

  // Filter bar -------------------------------------------------------------------------------------------------
  const shownFields = () => L().fields || def().filters;
  const options = (p) => {
    const f = def().fields[p];
    if (f.options) return f.options.map((k) => ({ key: k, text: k }));
    const source = { customer: S.customers, supplier: S.suppliers, plant: S.plants, material: S.materials }[f.ref];
    return source.map((rec) => ({ key: rec.id, text: rec.name, info: rec.id, city: rec.city || rec.group || '' }));
  };
  const valueHelp = (p) => ui.valueHelp({
    title: def().fields[p].label, multi: true, value: L().filters[p] || [], rows: options(p),
    columns: [{ key: 'text', label: 'Name' }, { key: 'info', label: 'Number' }, { key: 'city', label: def().fields[p].ref === 'material' ? 'Group' : 'City' }], onpick: (v) => setFilter(p, v),
  });
  const filterField = (p) => {
    const f = def().fields[p]; const id = FE.uid('ff'); const fk = `f:${p}`;
    let control;
    if (f.type === 'date') {
      const value = L().dates[p] ?? 'any';
      const all = DATES.map(([k, label]) => ({ value: k, label }));
      if (typeof value === 'number') all.push({ value: String(value), label: fmt.date(value) });
      control = ui.select(f.label, all, String(value), (v) => change((s) => { if (v === 'any') delete s.dates[p]; else s.dates[p] = /^\d+$/.test(v) ? Number(v) : v; }), { fk, id });
    } else if (f.options || f.type === 'ref') {
      control = ui.multi({ label: f.label, options: options(p), value: L().filters[p] || [], fk, id, onchange: (v) => setFilter(p, v), help: f.help ? () => valueHelp(p) : null });
    } else {
      const input = h('input', { class: 'fld__in', type: 'text', id, 'data-fk': fk, value: L().filters[p] || '', oninput: () => setFilter(p, input.value.trim()) });
      control = h('span', { class: 'fld' }, input);
    }
    return h('div', { class: 'ff', ...x(`${key}/filter:${p}`, 'Filter field', true) }, h('label', { for: id }, f.label), control);
  };
  const sliderFilter = () => {
    const c = def().customFilter; const id = FE.uid('ff'); const out = h('output', { class: 'slide__v' });
    const say = () => { const v = Number(input.value); out.textContent = v ? fmt.money(v) : 'Any'; input.setAttribute('aria-valuetext', out.textContent); input.style.setProperty('--at', `${(v / c.max) * 100}%`); bars.replaceWith((bars = histogram(v))); };
    const histogram = (from) => FE.draw.histogram(def().rows().filter((rec) => inTab(rec, L().tab)).map(c.get), c.step, c.max, from);
    let bars = h('span');
    const input = h('input', { type: 'range', min: 0, max: c.max, step: c.step, id, value: L().value, 'data-fk': 'f:value', oninput: () => say(), onchange: () => change((s) => { s.value = Number(input.value); }) });
    const el = h('div', { class: 'ff ff--slide', ...x(`ext:${c.ext}`, 'Custom filter') }, h('label', { for: id }, c.label), h('span', { class: 'slide' }, h('span', { class: 'slide__w' }, bars, input), out));
    say();
    return el;
  };
  const adaptFilters = () => {
    const all = [...def().filters, ...(def().moreFilters || [])]; let now = [...shownFields()];
    ui.dialog({
      title: 'Adapt filters', width: 420,
      body: h('div', { class: 'checks' }, all.map((p) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: now.includes(p), onchange: (e) => { now = all.filter((q) => (q === p ? e.target.checked : now.includes(q))); } }), h('span', { class: 'box' }, icon('check')), h('span', {}, def().fields[p].label)))),
      buttons: [{ label: 'OK', kind: 'emph', run: (close) => { close(); change((s) => { all.filter((p) => !now.includes(p)).forEach((p) => { delete s.filters[p]; delete s.dates[p]; }); s.fields = now; }); } }, { label: 'Reset', run: (close) => { close(); change((s) => { s.fields = null; }); } }, { label: 'Cancel' }],
    });
  };
  const filterBar = () => {
    const search = h('input', { class: 'fld__in', type: 'search', placeholder: 'Search', 'aria-label': `Search ${def().many.toLowerCase()}`, value: L().search, 'data-fk': 'f:search', oninput: () => change((s) => { s.search = search.value; }) });
    const n = activeFilters();
    return h('div', { class: 'fbar', role: 'search', 'aria-label': 'Filters', ...x(`${key}/SelectionFields`, 'UI.SelectionFields') },
      h('div', { class: 'fbar__f' }, h('div', { class: 'ff' }, h('span', { class: 'ff__gap', 'aria-hidden': 'true' }), h('span', { class: 'fld' }, search, icon('search'))), shownFields().map(filterField), def().customFilter && ext.on(def().customFilter.ext) && sliderFilter()),
      h('div', { class: 'fbar__a' }, visualSwitch(), ui.btn('Clear', clear, { kind: 'ghost', disabled: !n, fk: 'clear' }), ui.btn(`Adapt filters${n ? ` (${n})` : ''}`, adaptFilters, { kind: 'ghost', fk: 'adapt' })));
  };

  const visualSwitch = () => def().visual && ui.segmented('Kind of filter', [{ value: false, label: 'Compact filters', icon: 'desk' }, { value: true, label: 'Visual filters', icon: 'chart' }], L().visual, (v) => { L().visual = v; list.render(); }, { fk: 'visual' });
  const visualBar = () => h('div', { class: 'fbar fbar--v' }, FE.listParts.visual(def(), L(), change), h('div', { class: 'fbar__a' }, visualSwitch(), ui.btn('Clear', clear, { kind: 'ghost', disabled: !activeFilters(), fk: 'clear' })));

  // Columns -----------------------------------------------------------------------------------------------------
  const allColumns = () => active(def().columns.map((c) => ({ ...c, on: true, start: c.on !== false }))).filter((c) => !c.unless || !ext.on(c.unless)).map((c) => ({ ...c, id: c.id || c.p, label: c.label || def().fields[c.p].label }));
  const columns = () => { const all = allColumns(); const mine = L().cols; return mine ? mine.map((id) => all.find((c) => c.id === id)).filter(Boolean) : all.filter((c) => c.start); };
  // Which columns fit: low importance goes first, then medium, then high ones move below the row.
  const layout = (cols, rem) => {
    const inline = new Set(cols); const popin = []; let hidden = 0;
    const total = () => [...inline].reduce((n, c) => n + c.w, 0);
    const drop = (imps, into) => { for (let i = cols.length - 1; i > 0 && total() > rem; i -= 1) if (inline.has(cols[i]) && imps.includes(cols[i].imp)) { inline.delete(cols[i]); if (into) popin.unshift(cols[i]); else hidden += 1; } };
    drop(['Low'], false); drop(['Medium'], false); drop(['High'], true);
    return { inline: cols.filter((c) => inline.has(c)), popin: cols.filter((c) => popin.includes(c)), hidden };
  };
  const cell = (rec, col) => (col.draw ? col.draw(rec) : show(def(), col.p, rec));
  const headMenu = (anchor, col) => ui.menu(anchor, [
    col.p ? { icon: 'arrowup', label: 'Sort ascending', run: () => change((s) => { s.sort = { p: col.p, desc: false }; }) } : { label: 'Own columns can\u2019t be sorted', disabled: true },
    col.p && { icon: 'arrowdown', label: 'Sort descending', run: () => change((s) => { s.sort = { p: col.p, desc: true }; }) },
    col.p && (def().fields[col.p].options || def().fields[col.p].type === 'ref') && !(tabOf() || {}).group && { icon: 'bullets', label: L().group === col.p ? 'Stop grouping' : 'Group by this column', run: () => change((s) => { s.group = s.group === col.p ? null : col.p; }) },
    { divider: true }, { icon: 'gear', label: 'Column settings', run: settings },
  ], { label: col.label, align: 'start' });
  const settings = () => {
    const all = allColumns(); const on = columns().map((c) => c.id); const use = new Set(on);
    const order = [...on, ...all.map((c) => c.id).filter((id) => !on.includes(id))];
    const body = h('ul', { class: 'order' });
    const draw = () => body.replaceChildren(...order.map((id, i) => {
      const { label } = all.find((c) => c.id === id);
      const move = (d) => { const [it] = order.splice(i, 1); order.splice(i + d, 0, it); FE.keepFocus(draw); };
      return h('li', {}, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: use.has(id), 'data-fk': `c:${id}`, onchange: (e) => { if (e.target.checked) use.add(id); else use.delete(id); } }), h('span', { class: 'box' }, icon('check')), h('span', {}, label)),
        ui.btn('', () => move(-1), { kind: 'ghost', iconName: 'up', title: `Move ${label} up`, disabled: i === 0, fk: `up:${id}` }), ui.btn('', () => move(1), { kind: 'ghost', iconName: 'down', title: `Move ${label} down`, disabled: i === order.length - 1, fk: `dn:${id}` }));
    }));
    draw();
    ui.dialog({ title: 'Columns', width: 440, body, buttons: [{ label: 'OK', kind: 'emph', run: (close) => { const cols = order.filter((id) => use.has(id)); if (!cols.length) { ui.toast('Keep at least one column'); return; } close(); change((s) => { s.cols = cols.join() === allColumns().filter((c) => c.start).map((c) => c.id).join() ? null : cols; }); } }, { label: 'Reset', run: (close) => { close(); change((s) => { s.cols = null; }); } }, { label: 'Cancel' }] });
  };

  // Table --------------------------------------------------------------------------------------------------------
  list.open = async (rec) => {
    const detour = def().detour && ext.on('rowNav') && def().detour(rec);
    if (detour && await ui.ask({ title: detour.title, state: 'info', text: detour.text, ok: detour.ok, cancel: detour.no })) { FE.app.go(detour.id); return; }
    FE.app.go(idOf(rec));
  };
  list.table = (rows, { width, simple } = {}) => {
    const d = def(); const s = sort(); const s2 = L(); const select = !simple && d.actions.length > 0; const nav = !!d.object;
    const { inline, popin, hidden } = layout(columns(), width / 16 - (select ? 3 : 0) - (nav ? 2 : 0) - 1);
    const shown = simple ? rows : rows.slice(0, L().limit); const span = inline.length + (select ? 1 : 0) + (nav ? 1 : 0); const chosen = L().selected;
    const toggle = (id) => { if (chosen.has(id)) chosen.delete(id); else chosen.add(id); list.render(); };
    const numeric = (col) => (col.p && d.fields[col.p].num ? 'num' : '');
    const body = h('tbody'); const tab = tabOf(); const by = !simple && ((tab && tab.group) || s2.group); let last = null;
    const groupRow = (rec) => { const f = d.fields[by]; const text = f.text(rec); if (text === last) return; last = text; const mine = rows.filter((r) => f.text(r) === text); const total = tab && tab.total && d.fields[tab.total]; body.append(h('tr', { class: 'grouprow' }, h('th', { colspan: span, scope: 'rowgroup' }, `${f.label}: ${text} (${mine.length})`, total && h('span', {}, `${total.label} ${total.format(mine.reduce((n, r) => n + total.get(r), 0))}`)))); };
    shown.forEach((rec, i) => {
      if (by) groupRow(rec);
      const id = idOf(rec); const on = chosen.has(id); const here = nav && FE.app.route.id === id;
      const cls = `${nav ? 'row' : 'line'} crit--${FE.critName[d.rowCrit ? d.rowCrit(rec) : 0]}${on ? ' is-on' : ''}${here ? ' is-nav' : ''}`;
      const open = nav ? () => list.open(rec) : null; const label = d.fields[d.columns[0].p].text(rec);
      body.append(h('tr', { class: cls, tabindex: nav ? (i === 0 ? '0' : '-1') : null, 'aria-current': here ? 'true' : null, 'aria-selected': select ? String(on) : null, 'data-id': id, 'data-fk': `row:${id}`, onclick: open },
        select && h('td', { class: 'c-sel', onclick: (e) => e.stopPropagation() }, h('label', { class: 'check check--cell' }, h('input', { type: 'checkbox', checked: on, 'aria-label': `Select ${label}`, 'data-fk': `sel:${id}`, onchange: () => toggle(id) }), h('span', { class: 'box' }, icon('check')))),
        inline.map((col, n) => h('td', { class: numeric(col) }, n === 0 ? h('b', {}, cell(rec, col), FE.store.draft(id) && h('small', { class: 'draft' }, ' Draft')) : cell(rec, col))),
        nav && h('td', { class: 'c-nav' }, icon('right'))));
      const inlineAction = d.inline && d.inline.shown(rec);
      if (popin.length || inlineAction) body.append(h('tr', { class: `${cls} popin`, onclick: open }, select && h('td', { class: 'c-sel' }), h('td', { colspan: span - (select ? 1 : 0) }, h('dl', {}, popin.map((col) => h('div', { ...(col.ext && i === 0 ? x(`ext:${col.ext}`, 'Custom column', true) : {}) }, h('dt', {}, `${col.label}:`), h('dd', {}, cell(rec, col))))), inlineAction && ui.btn(d.inline.label, (e) => { e.stopPropagation(); d.inline.run(rec); }, { fk: `in:${id}` }))));
    });
    const ghosts = simple ? [] : FE.store.newDrafts(d.kind);
    ghosts.forEach((draft) => body.prepend(h('tr', { class: 'row crit--info', tabindex: '-1', 'data-id': draft.id, onclick: () => FE.app.go(draft.id) }, select && h('td', { class: 'c-sel' }), h('td', { colspan: inline.length }, h('b', {}, draft.id, h('small', { class: 'draft' }, ' New draft, not saved yet'))), nav && h('td', { class: 'c-nav' }, icon('right')))));
    if (!rows.length) {
      const own = d.key === 'sales' && ext.on('texts');
      body.append(h('tr', {}, h('td', { colspan: span, class: 'nodata' }, h('b', own ? x('ext:texts', 'Own text', true) : {}, own ? 'No sales order matches. Try fewer filters, or search by customer.' : 'No data found. Try adjusting the filter or search criteria.'), activeFilters() > 0 && ui.btn('Clear filters', clear, { fk: 'nodata' }))));
    }
    body.addEventListener('keydown', (e) => {
      const row = e.target.closest('tr[data-id]'); if (!row || e.target !== row) return;
      const all = [...body.querySelectorAll('tr[data-id][tabindex]')]; const at = all.indexOf(row);
      const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
      if (go !== undefined) { e.preventDefault(); const next = all[Math.max(0, Math.min(all.length - 1, go))]; row.tabIndex = -1; next.tabIndex = 0; next.focus(); next.scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') { e.preventDefault(); row.click(); }
      if (e.key === ' ' && select) { e.preventDefault(); toggle(row.dataset.id); }
    });
    const allOn = rows.length > 0 && rows.every((rec) => chosen.has(idOf(rec)));
    const head = h('thead', {}, h('tr', {}, select && h('th', { class: 'c-sel' }, h('label', { class: 'check check--cell' }, h('input', { type: 'checkbox', checked: allOn, 'aria-label': 'Select all', 'data-fk': 'sel:all', onchange: () => { rows.forEach((rec) => (allOn ? chosen.delete(idOf(rec)) : chosen.add(idOf(rec)))); list.render(); } }), h('span', { class: 'box' }, icon('check')))),
      inline.map((col) => { const is = col.p && s.p === col.p; return h('th', { class: numeric(col), scope: 'col', 'aria-sort': is ? (s.desc ? 'descending' : 'ascending') : null, style: inline.length > 1 ? { width: `${col.w}rem` } : null, ...x(col.ext ? `ext:${col.ext}` : `${key}/col:${col.p}`, col.ext ? 'Custom column' : FE.def.term(d.fields[col.p]), true) }, h('button', { type: 'button', class: 'colhead', 'aria-haspopup': 'menu', 'data-fk': `h:${col.id}`, onclick: (e) => headMenu(e.currentTarget, col) }, h('span', {}, col.label), is && icon(s.desc ? 'arrowdown' : 'arrowup'))); }),
      nav && h('th', { class: 'c-nav' }, h('span', { class: 'sr' }, 'Open'))));
    const more = !simple && rows.length > L().limit && h('button', { type: 'button', class: 'morerows', 'data-fk': 'more', onclick: () => { L().limit += 20; list.render(); } }, h('b', {}, 'More'), h('span', {}, `${L().limit} of ${rows.length}`));
    return { el: [h('div', { class: 'tablebox' }, h('table', { class: 'tbl tbl--main', 'aria-label': d.many }, head, body)), more], hidden };
  };

  // Toolbar ---------------------------------------------------------------------------------------------------------
  const exportCsv = (rows) => {
    const cols = columns().filter((c) => c.p);
    const csv = [cols.map((c) => c.label), ...rows.map((rec) => cols.map((c) => def().fields[c.p].text(rec)))].map((line) => line.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' })), download: `${key}.csv` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    ui.toast(`${FE.plural(rows.length, 'row')} exported`);
  };
  const toolbar = (rows, hidden) => {
    const d = def(); const s = L(); const ids = rows.map(idOf).filter((id) => s.selected.has(id)); const kids = [];
    const all = active(d.actions);
    if (d.menu && ext.on(d.menu)) {
      kids.push(h('div', { class: 'xwrap', ...x(`ext:${d.menu}`, 'Action menu') }, h('button', { type: 'button', class: 'btn btn--ghost', 'aria-haspopup': 'menu', 'data-fk': 'menu', onclick: (e) => ui.menu(e.currentTarget, all.filter((a) => !a.menu && !a.copy).map((a) => ({ label: a.label, run: () => a.run(ids), disabled: !a.enabled(ids) })), { label: d.menuLabel, align: 'start' }) }, h('span', {}, d.menuLabel), icon('down'))));
    }
    all.filter((a) => a.copy || !(d.menu && ext.on(d.menu))).forEach((a) => kids.push(a.menu ? h('div', { class: 'xwrap', ...x(`${key}/actionGroup:${a.id}`, 'UI.DataFieldForActionGroup', true) }, h('button', { type: 'button', class: 'btn btn--ghost', 'aria-haspopup': 'menu', 'data-fk': `a:${a.id}`, onclick: (e) => ui.menu(e.currentTarget, a.menu.map((m) => ({ label: m.label, run: () => m.run(ids), disabled: !m.enabled(ids) })), { label: a.label, align: 'start' }) }, h('span', {}, a.label), icon('down'))) : h('div', { class: 'xwrap', ...x(a.ext ? `ext:${a.ext}` : `${key}/action:${a.id}`, a.ext ? 'Custom action' : a.intent ? 'UI.DataFieldForIntentBasedNavigation' : 'UI.DataFieldForAction', !a.ext) }, ui.btn(a.label, () => a.run(ids), { kind: a.emph && a.enabled(ids) ? 'emph' : 'ghost', disabled: !a.enabled(ids), fk: `a:${a.id}` }))));
    if (d.massEdit) kids.push(h('div', { class: 'xwrap', ...x(`${key}/massEdit`, 'enableMassEdit', true) }, ui.btn('Edit', () => d.massEdit(ids), { kind: 'ghost', disabled: ids.length < 2, title: 'Edit several orders at once', fk: 'mass' })));
    if (d.key === 'sales' && ext.on('toolbarDays')) kids.push(h('div', { class: 'xwrap', 'data-prio': '7', ...x('ext:toolbarDays', 'Toolbar content') }, ui.segmented('Show dates as', [{ value: false, label: 'Dates' }, { value: true, label: 'Days from today' }], s.days, (v) => { s.days = v; list.render(); FE.app.saveState(); }, { fk: 'days' })));
    if (d.alp) kids.push(h('div', { class: 'xwrap', 'data-prio': '6' }, FE.listParts.layout(d, s, list.render)));
    if (d.create) kids.push(h('div', { class: 'xwrap', 'data-prio': '1' }, ui.btn('Create', d.create, { kind: 'ghost', fk: 'create' })));
    return ui.overflow(h('div', { class: 'tbar', role: 'toolbar', 'aria-label': 'Table actions' },
      h('h2', { 'data-keep': true, ...x(`${key}/HeaderInfo`, 'UI.HeaderInfo', true) }, `${d.many} (${rows.length})`), ids.length > 0 && h('span', { class: 'tbar__sel', 'data-keep': true }, `${ids.length} selected`), h('span', { class: 'grow', 'data-keep': true }), kids,
      ui.btn('', settings, { kind: 'ghost', iconName: 'gear', title: hidden ? `Column settings. ${FE.plural(hidden, 'column does', 'columns do')} not fit.` : 'Column settings', fk: 'settings', attrs: { 'data-short': 'Column settings' } }), ui.btn('', () => exportCsv(rows), { kind: 'ghost', iconName: 'download', title: 'Export as CSV', fk: 'export' })));
  };

  // Tabs ----------------------------------------------------------------------------------------------------------------
  const views = () => active(def().views || []);
  const tabs = () => {
    const all = [...def().tabs.map((t) => ({ ...t, count: list.rows(t.key).length })), ...views()];
    if (all.length < 2) return null;
    if (!all.some((t) => t.key === L().tab)) L().tab = 'All';
    const el = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Views', ...x(`${key}/SelectionVariant`, 'UI.SelectionVariant') }, all.map((t) => h('button', {
      type: 'button', role: 'tab', class: 'tab', id: `tab-${t.key}`, 'aria-selected': String(t.key === L().tab), 'aria-controls': 'view', tabindex: t.key === L().tab ? '0' : '-1', 'data-fk': `tab:${t.key}`,
      onclick: () => change((s) => { s.tab = t.key; }), ...(t.ext ? x(`ext:${t.ext}`, 'Custom view') : {}),
    }, t.label, t.count !== undefined && h('span', { class: 'tab__n' }, ` (${t.count})`))));
    ui.tabKeys(el);
    return el;
  };

  // Page ----------------------------------------------------------------------------------------------------------------------
  const variantMenu = (anchor) => {
    const ref = ui.popover(anchor, h('div', { class: 'vm' }, h('h3', {}, 'My views'), h('div', { class: 'menu', role: 'menu' }, variants().map((v) => h('button', { type: 'button', class: 'menu__item', role: 'menuitemradio', 'aria-checked': String(v.id === variant().id), onclick: () => { ref.close(); pickVariant(v.id); } }, h('span', { class: 'menu__ic' }, v.id === variant().id && icon('check')), v.name))),
      h('div', { class: 'vm__foot' }, ui.btn('Save as', () => { ref.close(); saveAs(); }, { kind: 'ghost' }))), { label: 'My views', width: 300 });
  };
  const saveAs = () => {
    const name = FE.act.box({ type: 'text', maxlength: 40, 'data-autofocus': true });
    ui.dialog({ title: 'Save view', width: 400, body: FE.act.field('Name', FE.act.wrap(name), { required: true }), buttons: [{ label: 'Save', kind: 'emph', run: (close) => { if (!name.value.trim()) { name.focus(); return; } const id = FE.uid('v'); L().extra.push({ id, name: name.value.trim(), state: FE.clone(Object.fromEntries(COUNTED.map((k) => [k, L()[k]]))) }); L().variant = id; close(); list.render(); ui.toast('View saved for this session'); } }, { label: 'Cancel' }] });
  };
  const kpis = () => def().kpis && ext.on('kpi') && h('div', { class: 'kpis', ...x('ext:kpi', 'Key figures') }, def().kpis().map((k) => h('button', { type: 'button', class: `kpi kpi--${FE.critName[k.crit]}`, 'data-fk': `kpi:${k.label}`, onclick: () => { list.set(key, k.set); list.render(); } }, icon(FE.critIcon[FE.critName[k.crit]]), h('span', { class: 'kpi__l' }, k.label), h('b', {}, k.value))));
  const applySet = (set) => { list.set(key, set); list.render(); };
  // A header that is described in the definition: what it shows when open, and the line when closed.
  const ownHeader = () => { const o = def().header; return o && ext.on(o.ext) && (L().open ? h('section', { class: 'hbox', ...x(`ext:${o.ext}`, 'Custom header') }, h('h3', {}, o.title), o.open()) : h('p', { class: 'outline', ...x(`ext:${o.ext}`, 'Collapsed header') }, o.closed())); };
  const outlook = () => {
    if (!def().outlook || !ext.on('lrHeader')) return null;
    if (!L().open) { const due = FE.draw.outlookDays().slice(0, 5).reduce((n, d) => n + d.due.length, 0); return h('p', { class: 'outline', ...x('ext:lrHeader', 'Collapsed header') }, `${FE.plural(due, 'order')} due in the next five working days`); }
    return h('section', { class: 'hbox', ...x('ext:lrHeader', 'Custom header') }, h('h3', {}, 'The next two weeks'), FE.draw.outlook((day) => change((s) => { if (s.dates.RequestedDeliveryDate === day) delete s.dates.RequestedDeliveryDate; else s.dates.RequestedDeliveryDate = day; }), L().dates.RequestedDeliveryDate));
  };
  const message = () => {
    const m = def().message && ext.on('msgStrip') && !L().messageClosed && def().message(); if (!m) return null;
    return h('div', { class: `strip strip--${FE.critName[m.crit]}`, role: 'note', ...x('ext:msgStrip', 'Custom message') }, icon(FE.critIcon[FE.critName[m.crit]]), h('p', {}, m.text, ' ', h('button', { type: 'button', class: 'link', onclick: () => { Object.assign(L(), blank(), m.set); list.render(); } }, m.label)), ui.btn('', () => { L().messageClosed = true; list.render(); }, { kind: 'ghost', iconName: 'close', title: 'Close message' }));
  };
  let width = 0;
  list.render = () => {
    const d = def(); if (!d || host.closest('[hidden]')) return;
    width = host.clientWidth; const top = host.scrollTop;
    const inner = width - 2 * parseFloat(getComputedStyle(host).getPropertyValue('--px')) * 16;
    const tabBar = tabs(); const tab = tabOf(); const rows = grouped(sorted(list.rows()), (tab && tab.group) || L().group); const view = views().find((v) => v.key === L().tab);
    [...L().selected].forEach((id) => { if (!d.rows().some((r) => idOf(r) === id)) L().selected.delete(id); });
    let content;
    if (view) content = h('section', { class: 'card card__p', ...x(`ext:${view.ext}`, 'Custom view') }, view.draw(rows, inner - 32));
    else if (tab && tab.tree) content = h('section', { class: 'card', ...x(`${key}/Tree`, 'TreeTable') }, h('div', { class: 'tbar' }, h('h2', {}, `${d.many} (${rows.length})`), h('span', { class: 'grow' }), ui.btn('Close all', () => { rows.forEach((r) => L().closed.add(`/${d.fields[tab.tree[0]].get(r)}`)); list.render(); }, { kind: 'ghost', fk: 'treeclose' }), ui.btn('Open all', () => { L().closed.clear(); list.render(); }, { kind: 'ghost', fk: 'treeopen' })), FE.listParts.tree(d, L(), rows, tab.tree, list.render));
    else {
      const chart = d.alp && L().layout !== 'table' ? FE.listParts.chart(d, L(), rows, list.render) : null; const shown = chart ? chart.rows : rows;
      const table = list.table(shown, { width: inner }); const card = h('section', { class: 'card card--table', ...x(`${key}/LineItem`, 'UI.LineItem') }, toolbar(shown, table.hidden), !(d.alp && L().layout === 'chart') && table.el);
      content = [chart && chart.el, card];
    }
    FE.keepFocus(() => host.replaceChildren(
      h('header', { class: 'pt' }, h('div', { class: 'pt__t' }, h('h1', { tabindex: '-1' }, h('button', { type: 'button', class: 'vm__b', 'aria-haspopup': 'dialog', 'data-fk': 'vm', onclick: (e) => variantMenu(e.currentTarget) }, h('span', {}, variant().name, dirty() && h('i', { title: 'Changed' }, '*')), icon('down')), h('span', { class: 'sr' }, `, ${d.title}`))),
        kpis(), FE.listParts.tags(d, applySet),
        h('div', { class: 'pt__a' }, d.desk && ext.on('globalDesk') && ext.on('desk') && h('div', { class: 'xwrap', ...x('ext:globalDesk', 'Global action') }, ui.btn('Shortage desk', () => FE.app.go('desk'), { fk: 'desk' })),
          ui.btn('', () => { L().open = !L().open; list.render(); }, { kind: 'ghost', iconName: L().open ? 'up' : 'down', title: L().open ? 'Collapse header' : 'Expand header', fk: 'collapse', attrs: { 'aria-expanded': String(L().open) } }),
          ui.btn('', (e) => FE.act.share(e.currentTarget, { title: d.title, subject: `${d.title}: ${FE.plural(rows.length, 'result')}` }), { kind: 'ghost', iconName: 'share', title: 'Share', fk: 'share' }))),
      h('div', { class: `ph${L().open ? '' : ' is-closed'}` }, outlook(), ownHeader(), L().open && (d.visual && L().visual ? visualBar() : filterBar())),
      h('div', { class: 'body' }, message(), tabBar, h('div', tabBar ? { id: 'view', role: 'tabpanel', 'aria-labelledby': `tab-${L().tab}` } : {}, content))));
    host.scrollTop = top;
    host.style.setProperty('--title-h', `${host.querySelector('.pt').offsetHeight}px`);
    host.querySelectorAll('.tbar').forEach((bar) => bar.refit && bar.refit());
    FE.emit('drawn', host);
  };
  // For the X-ray panel: which columns and filters are on, and a way to change them.
  list.choices = (app, what) => {
    const d = FE.defs[app]; const s = list.state(app); const isColumn = what === 'cols';
    const all = isColumn ? d.columns.filter((c) => c.p).map((c) => c.p) : [...d.filters, ...(d.moreFilters || [])];
    const start = isColumn ? active(d.columns).map((c) => c.id || c.p) : d.filters;
    const now = s[what] || start;
    return all.map((p) => ({ label: d.fields[p].label, on: now.includes(p), toggle: () => {
      const next = now.includes(p) ? now.filter((q) => q !== p) : [...now, p];
      if (!next.length) return;
      s[what] = next.join() === start.join() ? null : isColumn ? next : all.filter((q) => next.includes(q));
      list.render();
    } }));
  };
  list.show = (app) => { if (key !== app) { key = app; host.scrollTop = 0; } list.render(); };
  list.attach = (el) => {
    host = el; list.el = el;
    new ResizeObserver(() => { if (key && host.clientWidth && Math.abs(host.clientWidth - width) > 2) list.render(); }).observe(el);
  };
})();
