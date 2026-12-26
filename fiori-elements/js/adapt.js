// Key user adaptation: rename, move and hide sections and header fields while the app runs.
// Changes are a list, applied on top of what the app delivers, so they can be undone.
(() => {
  'use strict';
  const FE = window.FE;
  const { h, ui } = FE;
  const A = (FE.adapt = { on: false });
  const NAMES = { section: 'section', header: 'header field' };
  let changes = []; let undone = []; const shown = {}; const hidden = {};

  A.arrange = (kind, app, parts) => {
    if (!FE.ext.on('adaptUi')) return parts;
    const out = parts.map((part) => ({ ...part }));
    changes.filter((c) => c.kind === kind && c.app === app).forEach((c) => {
      const part = out.find((o) => o.id === c.id); if (!part) return;
      if (c.type === 'rename') part.label = c.label;
      if (c.type === 'hide' || c.type === 'show') part.gone = c.type === 'hide';
      if (c.type === 'move') {
        const seen = out.filter((o) => !o.gone); const other = seen[seen.indexOf(part) + c.by]; if (!other) return;
        out.splice(out.indexOf(part), 1); out.splice(out.indexOf(other) + (c.by > 0 ? 1 : 0), 0, part);
      }
    });
    hidden[kind] = out.filter((o) => o.gone);
    const list = out.filter((o) => !o.gone); shown[kind] = list.map((o) => o.id);
    return list;
  };
  const redraw = () => { FE.op.render(); bar(); };
  const push = (change) => { changes.push(change); undone = []; redraw(); };
  const rename = (kind, app, part) => {
    const input = FE.act.box({ type: 'text', value: part.label, maxlength: 40 });
    ui.dialog({ title: `Rename ${NAMES[kind]}`, width: 400, body: FE.act.field('Name', FE.act.wrap(input), { required: true }), buttons: [{ label: 'Rename', kind: 'emph', run: (close) => { const label = input.value.trim(); if (!label) { input.focus(); return; } close(); push({ kind, app, id: part.id, type: 'rename', label }); } }, { label: 'Cancel' }] });
  };
  A.handle = (kind, app, part) => {
    if (!A.on) return null;
    const at = shown[kind].indexOf(part.id); const across = kind === 'header';
    const btn = (what, name, run, off) => ui.btn('', run, { kind: 'ad', iconName: name, title: `${what} ${part.label}`, disabled: off, fk: `ad:${kind}:${part.id}:${name}` });
    const move = (by) => () => push({ kind, app, id: part.id, type: 'move', by });
    return h('div', { class: 'ad', 'data-pass': true, role: 'group', 'aria-label': `Adapt ${part.label}` }, btn('Rename', 'edit', () => rename(kind, app, part)), btn('Move back', across ? 'left' : 'up', move(-1), at === 0), btn('Move on', across ? 'right' : 'down', move(1), at === shown[kind].length - 1), btn('Hide', 'eyeoff', () => push({ kind, app, id: part.id, type: 'hide' }), shown[kind].length < 2));
  };
  A.hiddenParts = (app) => {
    const gone = A.on ? Object.entries(hidden).flatMap(([kind, list]) => list.map((part) => ({ kind, part }))) : [];
    return gone.length > 0 && h('div', { class: 'ad__add', 'data-pass': true }, h('p', {}, 'Hidden for everyone'), gone.map(({ kind, part }) => ui.btn(`Add ${part.label}`, () => push({ kind, app, id: part.id, type: 'show' }), { iconName: 'plus', kind: 'ghost', fk: `add:${part.id}` })));
  };
  const bar = () => {
    const host = document.getElementById('adaptbar'); host.hidden = !A.on;
    if (!A.on) { host.replaceChildren(); return; }
    FE.keepFocus(() => host.replaceChildren(h('p', {}, h('b', {}, 'Adapting the UI.'), ' Rename, move or hide sections and header fields. Everyone who uses the app gets your changes.'),
      ui.btn('Undo', () => { undone.push(changes.pop()); redraw(); }, { kind: 'ghost', disabled: !changes.length, fk: 'ad:undo' }), ui.btn('Redo', () => { changes.push(undone.pop()); redraw(); }, { kind: 'ghost', disabled: !undone.length, fk: 'ad:redo' }),
      ui.btn('Reset', () => { A.reset(); redraw(); }, { kind: 'ghost', disabled: !changes.length, fk: 'ad:reset' }), ui.btn('Save and exit', () => { A.stop(); ui.toast(changes.length ? `${FE.plural(changes.length, 'change')} saved for this session` : 'Nothing was changed'); }, { kind: 'emph', fk: 'ad:exit' })));
  };
  A.reset = () => { changes = []; undone = []; };
  A.start = () => { A.on = true; if (FE.app.route.page !== 'object') FE.app.go(window.SUPPLY.story.order); redraw(); };
  A.stop = () => { if (A.on) { A.on = false; redraw(); } };
})();
