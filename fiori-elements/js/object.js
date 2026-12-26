// The object page engine: title, header facets, sections and edit mode with a draft.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store, x } = FE;
  const ext = FE.ext;
  const { active, show } = FE.def;
  const op = (FE.op = {});
  const blank = () => ({ id: null, key: null, open: true, section: null, more: [], side: false, inline: false, messageClosed: false });
  let O = blank(); let fresh = false; let lockedUntil = 0;
  const kind = () => FE.defs[O.key].kind;
  const editing = () => !!store.draft(O.id);
  const current = () => store.find(kind(), O.id);

  // Changing a draft --------------------------------------------------------------------------------------
  const changed = () => FE.soon(() => op.render());
  // Runs a change on the draft, and lets own code watch the requested date.
  const edit = (field) => field.edit(store.draft(O.id), () => {
    const watch = FE.defs[O.key].object.watch;
    if (watch && ext.on('watchDate')) { const text = store.withDraft(O.id, (rec) => watch(O.requested, rec)); if (text) ui.toast(text); }
    O.requested = store.draft(O.id).requested;
    changed();
  });
  op.edit = () => { O.requested = store.edit(kind(), O.id).requested; O.inline = false; op.render(); };
  const addItem = () => {
    let material = S.materials[0].id;
    const qty = FE.act.box({ type: 'number', min: 1, value: 1, class: 'fld__in num' });
    ui.dialog({
      title: 'Add item', width: 440, body: h('div', { class: 'formgrid' }, FE.act.field('Material', ui.select('Material', S.materials.map((m) => ({ value: m.id, label: `${m.name}, ${fmt.money(m.price)}` })), material, (v) => { material = v; }), { required: true }), FE.act.field('Quantity', FE.act.wrap(qty), { required: true })),
      buttons: [{ label: 'Add', kind: 'emph', run: (close) => {
        const n = Number(qty.value); if (!Number.isInteger(n) || n < 1) { qty.focus(); ui.toast('Enter a whole number from 1'); return; }
        const { items } = store.draft(O.id);
        items.push({ item: Math.max(0, ...items.map((i) => i.item)) + 10, material, qty: n, price: S.material(material).price });
        close(); op.render();
      } }, { label: 'Cancel' }],
    });
  };
  const errors = () => FE.defs[O.key].object.validate(store.draft(O.id));
  const save = async () => {
    const list = errors();
    if (list.length) { ui.dialog({ title: 'The document can\u2019t be saved yet', state: 'negative', width: 420, body: h('ul', { class: 'doclist' }, list.map((text) => h('li', {}, icon('negative'), h('span', {}, text)))), buttons: [{ label: 'Close', kind: 'emph' }] }); return; }
    const { id } = O;
    if (kind() === 'order' && ext.on('onBeforeSave')) {
      const text = store.withDraft(id, (o) => { const short = store.short(o); const over = store.overLimit(o); return [short && `${short} pieces are missing.`, over && `The customer is ${fmt.money(over)} over its credit limit.`].filter(Boolean).join(' '); });
      if (text && !(await ui.ask({ title: 'Save this order?', text, ok: 'Save anyway' }))) return;
    }
    store.save(id);
  };
  const discard = async () => {
    const { id } = O; const isNew = store.isNew(id);
    if (store.changed(id) && !(await ui.ask({ title: 'Discard this draft?', text: isNew ? 'The new sales order will be deleted.' : 'Your changes will be lost.', ok: 'Discard' }))) return;
    if (isNew) FE.app.go(O.key, true);
    store.discard(id);
  };

  // Fields and forms -----------------------------------------------------------------------------------------
  const formField = (def, rec, p, form) => {
    const f = def.fields[p]; const input = editing() && f.edit;
    const inline = form.inline === p && ext.on('inlineEdit') && !editing() && def.object.canEdit(rec);
    let body = input ? edit(f) : show(def, p, rec, { form: true });
    if (inline && O.inline) {
      const box = FE.act.box({ type: 'text', maxlength: 35, value: f.get(rec), 'aria-label': f.label, 'data-fk': 'inline' });
      const done = () => { O.inline = false; if (box.value.trim() && box.value.trim() !== f.get(rec)) store.setReference(rec, box.value.trim()); else op.render(); focus('[data-fk="pencil"]'); };
      const stop = () => { O.inline = false; op.render(); focus('[data-fk="pencil"]'); };
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); if (e.key === 'Escape') stop(); });
      body = h('span', { class: 'inline' }, FE.act.wrap(box), ui.btn('', done, { iconName: 'check', title: 'Save', kind: 'ghost', fk: 'inlineok' }), ui.btn('', stop, { iconName: 'close', title: 'Cancel', kind: 'ghost', fk: 'inlineno' }));
    } else if (inline) body = h('span', { class: 'inline' }, h('span', {}, body), ui.btn('', () => { O.inline = true; op.render(); focus('[data-fk="inline"]'); }, { iconName: 'edit', title: `Edit ${f.label.toLowerCase()}`, kind: 'ghost', fk: 'pencil' }));
    return h('div', { class: 'ffield', ...(inline ? x('ext:inlineEdit', 'Inline edit', true) : {}) }, h('dt', {}, f.label, input && f.required && h('i', { class: 'req', 'aria-hidden': 'true' }, ' *')), h('dd', {}, body));
  };
  const focus = (selector) => { const el = op.el.querySelector(selector); if (el) el.focus({ preventScroll: true }); };
  const forms = (def, rec, section) => h('div', { class: 'forms' }, section.forms.map((form) => {
    const { custom, action } = form; const all = form.hidden && O.more.includes(form.id);
    const own = custom && ext.on(custom.ext) && h('div', { class: 'ffield', ...x(`ext:${custom.ext}`, 'Custom field') }, h('dt', {}, custom.label), h('dd', custom.bb ? x(`bb:${custom.ext}:${custom.bb}`, `macros:${custom.bb}`, true) : {}, custom.draw(rec)));
    return h('div', { class: 'form', ...x(`${def.key}/group:${form.id}`, 'UI.FieldGroup') },
      h('div', { class: 'form__h' }, h('h3', {}, form.label), action && ext.on(action.ext) && (!action.shown || action.shown(rec)) && h('div', { class: 'xwrap', ...x(`ext:${action.ext}`, 'Form action') }, ui.btn(action.label, () => action.run(rec), { kind: 'ghost', fk: `fa:${form.id}` }))),
      h('dl', { class: 'form__g' }, [...form.fields, ...(all ? form.hidden : [])].map((p) => [formField(def, rec, p, form), own && custom.after === p && own])),
      form.hidden && h('div', { class: 'xwrap', ...x(`${def.key}/more:${form.id}`, 'UI.PartOfPreview', true) }, ui.btn(all ? 'Show less' : 'Show more', () => { O.more = all ? O.more.filter((id) => id !== form.id) : [...O.more, form.id]; op.render(); }, { kind: 'ghost', fk: `more:${form.id}`, attrs: { 'aria-expanded': String(!!all) } })));
  }));

  // Tables inside the page --------------------------------------------------------------------------------------
  const table = (def, rec, section) => {
    const t = section.table; const fields = typeof t.fields === 'function' ? t.fields() : t.fields; const rows = t.rows(rec);
    const isItems = section.id === 'Items' && editing(); const cols = active(t.columns).filter((c) => !c.unless || !ext.on(c.unless)).map((c) => ({ ...c, label: c.label || fields[c.p].label }));
    const cell = (row, col) => {
      if (col.draw) return col.draw(row);
      if (isItems && col.editQty) {
        const item = store.draft(O.id).items.find((i) => i.item === row.item);
        const input = FE.act.box({ type: 'number', min: 1, value: item.qty, class: 'fld__in num', 'aria-label': `Quantity of ${S.material(row.material).name}`, 'data-fk': `qty:${row.item}`, onchange: () => { const n = Number(input.value); if (Number.isInteger(n) && n > 0) item.qty = n; else ui.toast('Enter a whole number from 1'); changed(); } });
        return FE.act.wrap(input);
      }
      if (col.link) return h('a', { class: 'link', href: `#${t.opens(row)}` }, fields[col.p].text(row));
      return show({ fields }, col.p, row);
    };
    const remove = (row) => { const draft = store.draft(O.id); draft.items = draft.items.filter((i) => i.item !== row.item); if (draft.received) draft.received = draft.items.map(() => 0); op.render(); };
    const side = section.side && ext.on(section.side.ext) ? section.side : null;
    const id = section.id;
    const card = h('div', { class: 'card' },
      h('div', { class: 'tbar' }, h('h3', {}, `${section.label} (${rows.length})`), h('span', { class: 'grow' }), side && h('div', { class: 'xwrap', ...(O.side ? {} : x(`ext:${side.ext}`, 'Side content')) }, ui.btn(side.label, () => { O.side = !O.side; op.render(); }, { kind: 'ghost', fk: 'side', attrs: { 'aria-pressed': String(O.side) } })), t.button && ui.btn(t.button.label, () => t.button.run(rec), { kind: 'ghost', iconName: 'plus', fk: `tb:${section.id}` }), isItems && t.addable && ui.btn('Add item', addItem, { kind: 'ghost', iconName: 'plus', fk: 'additem' })),
      h('div', { class: 'tablebox' }, h('table', { class: 'tbl tbl--sub', 'aria-label': section.label }, h('thead', {}, h('tr', {}, cols.map((c) => h('th', { scope: 'col', class: c.p && fields[c.p].num ? 'num' : '', ...(c.ext ? x(`ext:${c.ext}`, 'Custom column', true) : {}) }, c.label)), isItems && h('th', {}, h('span', { class: 'sr' }, 'Delete')))),
        h('tbody', {}, rows.map((row) => h('tr', {}, cols.map((c) => h('td', { class: c.p && fields[c.p].num ? 'num' : '', 'data-l': c.label }, cell(row, c))), isItems && h('td', { class: 'c-act' }, ui.btn('', () => remove(row), { kind: 'ghost', iconName: 'trash', title: `Delete ${S.material(row.material).name}`, disabled: rows.length < 2, fk: `rm:${row.item}` })))),
          !rows.length && h('tr', {}, h('td', { class: 'nodata', colspan: cols.length + 1 }, t.empty || 'No items yet. Add the first one.'))))));
    const region = h('div', section.ext ? {} : x(`${def.key}/child:${id}`, 'UI.LineItem'), card);
    return side && O.side ? h('div', { class: 'withside' }, region, h('aside', { class: 'side', 'aria-label': side.label, ...x(`ext:${side.ext}`, 'Side content') }, h('h3', {}, side.label), side.draw(rec))) : region;
  };

  op.history = (what, rec) => h('ol', { class: 'history' }, store.history(what, rec).map((entry) => h('li', { class: `history__i crit--${FE.critName[entry.crit]}` }, h('div', {}, h('b', {}, entry.title), entry.fresh && h('span', { class: 'history__new' }, 'New'), h('p', {}, entry.text)), h('small', { class: 'dim' }, `${entry.fresh ? 'Just now' : fmt.date(entry.day)}, ${entry.by}`))));

  // Page parts --------------------------------------------------------------------------------------------------------
  const facetBody = (def, rec, f) => {
    if (f.text) return h('address', { class: 'hf__a' }, f.text(rec).map((line) => h('span', {}, line)));
    if (f.draw) return f.draw(rec, editing());
    if (f.fields) return h('dl', { class: 'hf__g' }, f.fields.map(([label, p]) => h('div', {}, h('dt', {}, `${label}:`), h('dd', {}, show(def, p, rec, { form: true })))));
    if (f.progress) { const [done, all] = f.progress(rec); return h('div', { class: 'hf__p' }, FE.draw.received(done, all)); }
    const field = def.fields[f.p]; if (['micro', 'rating', 'progress'].includes(field.type) || field.ref === 'contact') return show(def, f.p, rec, { form: true });
    const c = field.crit ? field.crit(rec) : undefined;
    return field.type === 'status' ? ui.status(field.text(rec), c, { big: true }) : h('span', { class: `hf__v${c ? ` status--${FE.critName[c]}` : ''}` }, field.text(rec));
  };
  const xFacet = (def, f) => (f.ext ? x(`ext:${f.ext}`, 'Custom header facet') : x(`${def.key}/hf:${f.id}`, ['Contact', 'Address'].includes(f.term) ? `Communication.${f.term}` : `UI.${f.term}`, true));
  const sectionBody = (def, rec, s) => {
    if (s.draw) return h('div', { class: 'card card__p' }, s.draw(rec));
    if (s.forms) return h('div', { class: 'card card__p' }, forms(def, rec, s));
    if (s.table) return table(def, rec, s);
    if (s.chart) { const rows = s.chart.rows(rec); return h('div', { class: `card card__p tone-${def.area.toLowerCase()}`, ...x(`${def.key}/chart:${s.id}`, 'UI.Chart') }, FE.draw.bars(rows, { label: s.label, format: s.chart.format })); }
    return active(s.subs).map((sub) => h('div', { class: 'sub', id: `sub-${sub.id}`, ...(sub.ext ? x(`ext:${sub.ext}`, 'Custom subsection') : {}) }, !sub.table && h('h3', {}, sub.label), sub.table ? table(def, rec, sub) : h('div', { class: 'card card__p' }, sub.draw(rec))));
  };
  const xSection = (def, s) => (s.ext ? x(`ext:${s.ext}`, 'Custom section') : s.table || s.chart ? {} : x(`${def.key}/facet:${s.id}`, 'UI.Facets', true));

  // Actions of the title and the footer: a menu, a question first, or straight away.
  const actionButton = (def, rec, a) => {
    const own = a.ext || (a.x && ext.on(a.x) ? a.x : null); const hold = a.hold && a.hold(rec); const emph = typeof a.emph === 'function' ? a.emph(rec) : a.emph; const label = typeof a.label === 'function' ? a.label(rec) : a.label;
    const run = a.critical ? async () => { if (await ui.ask({ title: `${label}?`, text: a.critical, ok: label })) a.run(rec); } : () => a.run(rec);
    const [part, term] = a.menu ? [`objectGroup:${a.id}`, 'UI.DataFieldForActionGroup'] : a.critical ? [`critical:${a.id}`, 'Common.IsActionCritical'] : a.footer ? ['Determining', 'Determining action'] : ['Identification', 'UI.DataFieldForAction'];
    const mark = own ? x(`ext:${own}`, 'Custom action') : x(`${def.key}/${part}`, term, true);
    if (a.menu) return h('div', { class: 'xwrap', 'data-prio': '5', ...mark }, h('button', { type: 'button', class: 'btn btn--ghost', 'aria-haspopup': 'menu', 'data-fk': `o:${a.id}`, onclick: (e) => ui.menu(e.currentTarget, a.menu.map((m) => ({ label: m.label, run: () => m.run([O.id]) })), { label: a.label }) }, h('span', {}, a.label), icon('down')));
    return h('div', { class: 'xwrap', 'data-prio': emph ? '1' : a.critical ? '6' : '3', ...mark }, ui.btn(label, run, { kind: a.footer ? { 1: 'neg', 3: 'pos' }[a.crit] : emph ? 'emph' : 'ghost', fk: `o:${a.id}`, title: hold || null }));
  };
  const actionsOf = (def, rec, foot) => active(def.object.actions).filter((a) => !!a.footer === foot && (!a.shown || a.shown(rec)));

  const title = (def, rec) => {
    const o = def.object; const isEdit = editing(); const kids = [];
    const { toolbar } = o;
    if (!isEdit) {
      actionsOf(def, rec, false).forEach((a) => kids.push(actionButton(def, rec, a)));
      if (o.canEdit(rec)) kids.push(ui.btn('Edit', op.edit, { kind: 'ghost', fk: 'o:edit' }));
    }
    const ids = FE.list.ids(); const at = ids.indexOf(O.id);
    const step = (d, name, label) => at >= 0 && ui.btn('', () => FE.app.go(ids[at + d]), { kind: 'ghost', iconName: name, title: label, disabled: !ids[at + d], fk: `o:${name}` });
    return h('header', { class: 'pt pt--op' },
      o.avatar && o.avatar(rec),
      h('div', { class: 'pt__t', ...x(`${def.key}/HeaderInfo`, 'UI.HeaderInfo', true) }, h('h1', { tabindex: '-1' }, store.isNew(O.id) ? `New sales order ${O.id}` : o.title(rec)), h('p', {}, o.sub(rec), isEdit && h('span', { class: 'draft' }, ' Draft'))),
      ui.overflow(h('div', { class: 'pt__a', role: 'toolbar', 'aria-label': 'Header actions' }, toolbar && ext.on(toolbar.ext) && !isEdit && h('div', { class: 'xwrap', 'data-prio': '7', ...x(`ext:${toolbar.ext}`, 'Toolbar content') }, toolbar.draw(rec)), kids, !isEdit && o.related && h('div', { class: 'xwrap', 'data-prio': '5', ...x(`${def.key}/Related`, 'showRelatedApps', true) }, h('button', { type: 'button', class: 'btn btn--ghost', 'aria-haspopup': 'menu', 'data-fk': 'o:related', onclick: (e) => ui.menu(e.currentTarget, o.related(rec).map(([label, id]) => ({ icon: 'link', label: `${label} ${id}`, run: () => FE.app.go(id) })), { label: 'Related apps' }) }, h('span', {}, 'Related apps'), icon('down'))), !isEdit && ui.btn('', (e) => FE.act.share(e.currentTarget, { title: o.title(rec), subject: o.subject(rec) }), { kind: 'ghost', iconName: 'share', title: 'Share', fk: 'o:share', attrs: ext.on('share') ? { ...x('ext:share', 'Share override', true), 'data-prio': '6' } : { 'data-prio': '6' } }))),
      h('div', { class: 'pt__nav' }, step(-1, 'up', 'Previous document'), step(1, 'down', 'Next document'),
        FE.app.wide && ui.btn('', () => FE.app.full(!FE.app.isFull), { kind: 'ghost', iconName: FE.app.isFull ? 'exitfull' : 'fullscreen', title: FE.app.isFull ? 'Show the list next to it' : 'Full screen', fk: 'o:full' }),
        ui.btn('', () => FE.act.leave(O.id, () => FE.app.go(O.key)), { kind: 'ghost', iconName: 'close', title: 'Close', fk: 'o:close' })));
  };
  const message = (def, rec) => {
    const m = ext.on('opMessage') && !O.messageClosed && rec.items?.length !== 0 && def.object.messages && def.object.messages(rec); if (!m) return null;
    return h('div', { class: `strip strip--${FE.critName[m.crit]}`, role: 'note', ...x('ext:opMessage', 'Custom message') }, icon(FE.critIcon[FE.critName[m.crit]]), h('p', {}, m.text, m.link && [' ', h('a', { class: 'link', href: `#${m.link.id}` }, m.link.label)]), ui.btn('', () => { O.messageClosed = true; op.render(); }, { kind: 'ghost', iconName: 'close', title: 'Close message' }));
  };
  const footer = (def, rec) => {
    if (!editing()) { const list = actionsOf(def, rec, true); return list.length ? h('footer', { class: 'foot foot--act', role: 'toolbar', 'aria-label': 'Decision' }, h('span', { class: 'grow' }), list.map((a) => actionButton(def, rec, a))) : null; }
    const list = errors();
    return h('footer', { class: 'foot', role: 'toolbar', 'aria-label': 'Draft actions', ...x(`${def.key}/Draft`, 'Common.DraftRoot', true) },
      h('p', { class: 'foot__s', role: 'status' }, list.length ? ui.status(FE.plural(list.length, 'problem'), 1) : store.changed(O.id) ? 'Draft saved' : 'No changes yet'), h('span', { class: 'grow' }),
      kind() === 'order' && ext.on('footCheck') && h('div', { class: 'xwrap', ...x('ext:footCheck', 'Footer action') }, ui.btn('Check order', () => FE.act.checkOrder(O.id), { kind: 'ghost', fk: 'check' })),
      ui.btn(store.isNew(O.id) ? 'Create' : 'Save', save, { kind: 'emph', fk: 'save' }), ui.btn('Discard draft', discard, { kind: 'ghost', fk: 'discard' }));
  };

  // Sections and the bar with their names -----------------------------------------------------------------------------
  const mark = () => op.el.querySelectorAll('.anchors .tab').forEach((b) => b.setAttribute('aria-current', String(b.dataset.sec === O.section)));
  const barHeight = () => op.el.querySelector('.pt').offsetHeight + op.el.querySelector('.anchors').offsetHeight;
  op.toSection = (id) => {
    const target = op.el.querySelector(`#sec-${id}`); if (!target) return;
    O.section = id; mark(); lockedUntil = performance.now() + 700;
    op.el.scrollTo({ top: target.offsetTop - barHeight() - 4, behavior: FE.reduced() ? 'auto' : 'smooth' });
  };
  const spy = () => {
    if (!O.id || lockedUntil > performance.now()) return;
    const sections = [...op.el.querySelectorAll('.sec')]; if (!sections.length) return;
    const line = op.el.scrollTop + barHeight() + 40;
    const atEnd = op.el.scrollTop > 0 && op.el.scrollTop + op.el.clientHeight >= op.el.scrollHeight - 4;
    const now = atEnd ? sections[sections.length - 1] : [...sections].reverse().find((s) => s.offsetTop <= line) || sections[0];
    if (now.dataset.sec === O.section) return;
    O.section = now.dataset.sec; mark();
    const bar = op.el.querySelector('.anchors'); const tab = bar.querySelector(`[data-sec="${O.section}"]`);
    bar.scrollLeft = tab.offsetLeft - bar.clientWidth / 2 + tab.offsetWidth / 2;
  };

  const build = (def, rec) => {
    const facets = FE.adapt.arrange('header', def.key, active(def.object.headerFacets)); const sections = FE.adapt.arrange('section', def.key, active(def.object.sections));
    if (!sections.some((s) => s.id === O.section)) O.section = sections[0].id;
    return [
      title(def, rec), message(def, rec),
      h('div', { class: 'ph', 'data-open': String(O.open) }, O.open && h('div', { class: 'hfs', ...x(`${def.key}/HeaderFacets`, 'UI.HeaderFacets') }, facets.map((f) => h('section', { class: 'hf', 'aria-label': f.label, ...xFacet(def, f) }, FE.adapt.handle('header', def.key, f), h('h2', { class: 'hf__l' }, f.to && sections.some((s) => s.id === f.to) ? h('button', { type: 'button', class: 'link', 'data-fk': `hfto:${f.id}`, title: `Go to ${sections.find((s) => s.id === f.to).label}`, onclick: () => op.toSection(f.to) }, f.label) : f.label), facetBody(def, rec, f)))),
        h('div', { class: 'grip' }, h('button', { type: 'button', class: 'grip__b', 'data-fk': 'o:grip', 'aria-expanded': String(O.open), 'aria-label': O.open ? 'Collapse header' : 'Expand header', onclick: () => { O.open = !O.open; op.render(); } }, icon(O.open ? 'up' : 'down')))),
      h('nav', { class: 'anchors', 'aria-label': 'Sections', ...x(`${def.key}/Facets`, 'UI.Facets') }, sections.map((s) => h('button', { type: 'button', class: 'tab', 'data-sec': s.id, 'data-fk': `sec:${s.id}`, 'aria-current': String(s.id === O.section), onclick: () => op.toSection(s.id) }, s.label))),
      h('div', { class: 'body body--op' }, sections.map((s) => h('section', { class: 'sec', id: `sec-${s.id}`, 'data-sec': s.id, 'aria-label': s.label, ...xSection(def, s) }, h('div', { class: 'sec__h' }, h('h2', {}, s.label), FE.adapt.handle('section', def.key, s)), sectionBody(def, rec, s))), FE.adapt.hiddenParts(def.key)),
      footer(def, rec),
    ];
  };
  op.render = () => {
    if (!O.id || op.el.closest('[hidden]')) return;
    const def = FE.defs[O.key];
    FE.keepFocus(() => {
      const top = fresh ? 0 : op.el.scrollTop; const left = fresh ? 0 : op.el.querySelector('.anchors')?.scrollLeft || 0; fresh = false;
      op.el.replaceChildren(...store.withDraft(O.id, (rec) => build(def, rec)).filter(Boolean));
      op.el.style.setProperty('--title-h', `${op.el.querySelector('.pt').offsetHeight}px`);
      op.el.scrollTop = top; op.el.querySelector('.anchors').scrollLeft = left;
    });
    op.el.querySelector('.pt__a').refit();
    FE.emit('drawn', op.el);
  };
  op.show = (key, id) => { if (O.id !== id) { O = { ...blank(), id, key }; O.requested = (store.draft(id) || current()).requested; fresh = true; } op.render(); };
  op.set = (values) => { Object.assign(O, values); op.render(); };
  op.reset = () => { O = blank(); };
  op.attach = (el) => {
    op.el = el; let last = 0;
    el.addEventListener('scroll', spy, { passive: true });
    new ResizeObserver(() => { const title0 = el.querySelector('.pt'); if (!title0 || Math.abs(el.clientWidth - last) < 2) return; last = el.clientWidth; el.style.setProperty('--title-h', `${title0.offsetHeight}px`); }).observe(el);
  };
})();
