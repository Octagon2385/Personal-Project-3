// The frame: routing, columns, shell bar, theme, search and notifications.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const ext = FE.ext;
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const app = (FE.app = { route: { page: 'home', app: null, id: null }, wide: false, isFull: false });
  const TWO_COLUMNS = 1120;
  const APPS = { order: 'sales', purchase: 'purchases', bill: 'invoices' };

  // Theme and density -----------------------------------------------------------------------------------
  const saved = (key, fallback) => { try { return localStorage.getItem(`corvane-fe-${key}`) || fallback; } catch (e) { return fallback; } };
  const keep = (key, value) => { try { localStorage.setItem(`corvane-fe-${key}`, value); } catch (e) { /* private window */ } };
  let theme = saved('theme', 'system'); let density = saved('density', matchMedia('(pointer: coarse)').matches ? 'cozy' : 'compact');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const paint = () => { root.dataset.theme = theme === 'system' ? (dark.matches ? 'dark' : 'light') : theme; root.dataset.density = density; };
  dark.addEventListener('change', paint); paint();

  // Routing: #sales, #1000482 or #desk. An own switch may add its state, as in #sales?days=1. ---------------
  const plain = (text) => { try { return decodeURIComponent(text); } catch (e) { return text; } };
  const parse = () => { const [path, query] = plain(location.hash.slice(1)).split('?'); return { path: path.trim(), query: new URLSearchParams(query || '') }; };
  const read = () => {
    const { path } = parse(); const kind = store.kindOf(path);
    if (APPS[kind]) return { page: 'object', app: APPS[kind], id: path };
    if (kind === 'requisition') return { page: 'list', app: 'requisitions', id: null, only: path };
    if (FE.defs[path]) return { page: 'list', app: path, id: null };
    if (path === 'desk' && ext.on('desk')) return { page: 'desk', app: null, id: null };
    return { page: 'home', app: null, id: null, missing: path && path !== 'home' && path !== 'desk' ? path : null };
  };
  const address = (path) => `#${path}${path === 'sales' && ext.on('viewState') && ext.on('toolbarDays') && FE.list.state('sales').days ? '?days=1' : ''}`;
  app.go = (path, replace) => {
    const to = address(path);
    if (to === location.hash) { app.apply(); return; }
    if (replace) { history.replaceState(null, '', to); app.apply(); } else location.hash = to;
  };
  // The state of the list goes into the address without a new step for the Back button.
  app.saveState = () => { if (app.route.page === 'list') history.replaceState(null, '', address(app.route.app)); };

  let share = Number(saved('split', 0.4)) || 0.4;
  app.full = (on) => { app.isFull = on; app.apply(true); };
  app.apply = (quiet) => {
    const before = app.route; const route = read(); const { query } = parse(); const { page } = route;
    if (before.id && before.id !== route.id && store.draft(before.id) && !store.changed(before.id)) { app.route = route; store.discard(before.id); }
    app.route = route; FE.home.missing = route.missing;
    if (route.app === 'sales' && page === 'list' && query.get('days') && ext.on('viewState')) FE.list.state('sales').days = true;
    if (route.only) FE.list.set('requisitions', { search: route.only });
    if (page !== 'object') FE.adapt.stop();
    app.wide = page === 'object' && ext.on('fcl') && $('stage').clientWidth >= TWO_COLUMNS;
    const two = app.wide && !app.isFull;
    const seen = { home: page === 'home', begin: page === 'list' || two, mid: page === 'object', desk: page === 'desk' };
    Object.entries(seen).forEach(([id, on]) => { $(id).hidden = !on; });
    $('sep').hidden = !two; $('cols').dataset.cols = two ? 'two' : 'one'; $('cols').style.setProperty('--begin', `${Math.round(share * 1000) / 10}%`);
    // Next to an open document the list shows its rows, not its filters.
    if (route.app) { const list = FE.list.state(route.app); if (two && before.page !== 'object') { app.reopen = list.open; list.open = false; } else if (!two && page === 'list' && before.page === 'object' && app.reopen) { list.open = true; app.reopen = false; } }
    draw(); shell();
    const def = FE.defs[route.app];
    document.title = page === 'object' ? def.object.title(store.draft(route.id) || store.find(def.kind, route.id)) : def ? def.title : page === 'desk' ? 'Shortage desk' : 'Order to Delivery';
    if (!quiet && (before.page !== page || before.id !== route.id || before.app !== route.app)) land(before, two);
    FE.xray.moved();
  };
  // Keyboard focus follows the visitor: to the title of a new page, or back to the row they came from.
  const land = (before, two) => {
    if (two && $('begin').contains(document.activeElement)) return;
    const { page } = app.route; const host = $({ home: 'home', list: 'begin', object: 'mid', desk: 'desk' }[page]);
    const row = page === 'list' && before.id && host.querySelector(`tr[data-id="${before.id}"]`);
    if (row) { row.tabIndex = 0; row.focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }); } else { if (page !== 'object') host.scrollTop = 0; host.querySelector('h1').focus({ preventScroll: true }); }
  };
  const draw = () => {
    const { page, app: key, id } = app.route;
    if (page === 'home') FE.home.render();
    if (page === 'desk') FE.desk.render();
    if (key) FE.list.show(key);
    if (page === 'object') FE.op.show(key, id);
  };

  // The line between the columns can be dragged, or moved with the arrow keys. ------------------------------
  const separator = () => {
    const sep = $('sep'); const cols = $('cols');
    const set = (value) => { share = Math.max(0.28, Math.min(0.62, value)); cols.style.setProperty('--begin', `${Math.round(share * 1000) / 10}%`); sep.setAttribute('aria-valuenow', Math.round(share * 100)); };
    sep.addEventListener('pointerdown', (e) => {
      e.preventDefault(); sep.setPointerCapture(e.pointerId); const box = cols.getBoundingClientRect();
      const move = (ev) => set((ev.clientX - box.left) / box.width); const up = () => { sep.removeEventListener('pointermove', move); keep('split', share); };
      sep.addEventListener('pointermove', move); sep.addEventListener('lostpointercapture', up, { once: true });
    });
    sep.addEventListener('keydown', (e) => { const by = { ArrowLeft: -0.04, ArrowRight: 0.04 }[e.key]; if (by) { e.preventDefault(); set(share + by); keep('split', share); } });
    set(share);
  };

  // Shell bar ------------------------------------------------------------------------------------------------------
  const bell = (anchor) => {
    const list = store.issues();
    const ref = ui.popover(anchor, h('div', { class: 'msgs' }, h('h3', {}, 'Notifications'), list.length ? h('ul', {}, list.map((n) => h('li', {}, h('button', { type: 'button', class: 'msg', onclick: () => { ref.close(); app.go(n.doc); } }, h('span', { class: 'status--critical' }, icon('critical')), h('span', {}, h('b', {}, n.text), h('small', {}, n.doc)))))) : h('p', { class: 'pop__empty' }, 'Nothing needs your attention.')), { label: 'Notifications', width: 360, align: 'end' });
  };
  app.reset = () => { store.reset(); FE.adapt.reset(); FE.list.reset(); FE.op.reset(); FE.desk.reset(); FE.todo.reset(); app.apply(true); ui.toast('The data is back to how it was'); };
  const user = (anchor) => ui.menu(anchor, [
    { heading: 'Ines Marlow, order desk' }, ext.on('adaptUi') && { icon: 'edit', label: 'Adapt UI', run: FE.adapt.start }, { icon: 'reset', label: 'Reset demo data', run: app.reset }, { divider: true },
    { heading: 'Theme' }, ...[['system', 'Same as the device'], ['light', 'Morning Horizon, light'], ['dark', 'Evening Horizon, dark']].map(([key, label]) => ({ label, checked: theme === key, run: () => { theme = key; keep('theme', key); paint(); } })),
    { heading: 'Density' }, ...[['compact', 'Compact'], ['cozy', 'Cozy']].map(([key, label]) => ({ label, checked: density === key, run: () => { density = key; keep('density', key); paint(); draw(); } })), { divider: true },
    { icon: 'external', label: 'Open Supply Live', href: '../freestyle/index.html' }, { icon: 'home', label: 'Back to the start page', href: '../index.html' },
  ], { label: 'User menu' });
  const switcher = (anchor) => ui.menu(anchor, [{ icon: 'home', label: 'Home', run: () => app.go('') }, { heading: 'Sales' }, ...['sales', 'deliveries', 'billing'].map(entry), ext.on('desk') && { icon: 'desk', label: 'Shortage desk', run: () => app.go('desk') }, { heading: 'Purchasing and stock' }, ...['purchases', 'invoices', 'requisitions', 'stock'].map(entry)], { label: 'Apps', align: 'start' });
  const entry = (key) => ({ icon: FE.defs[key].icon, label: FE.defs[key].title, run: () => app.go(key) });

  const search = () => {
    const places = ['sales', 'purchases', 'invoices', 'requisitions'];
    const list = h('ul', { class: 'found', 'aria-label': 'Results' }); const say = h('p', { class: 'dim', role: 'status' });
    const find = () => {
      const words = input.value.trim().toLowerCase(); let hits = [];
      if (words) hits = places.flatMap((key) => FE.defs[key].rows().filter((rec) => FE.defs[key].search(rec).toLowerCase().includes(words)).map((rec) => ({ key, rec })));
      say.textContent = words ? (hits.length ? FE.plural(hits.length, 'document') : 'Nothing found. Try a number, a customer or a material.') : 'Type a document number, a customer, a supplier or a material.';
      list.replaceChildren(...hits.slice(0, 12).map(({ key, rec }) => h('li', {}, h('button', { type: 'button', class: 'found__b', onclick: () => { dialog.close(); app.go(rec.id); } }, icon(FE.defs[key].icon), h('span', {}, h('b', {}, `${FE.defs[key].one} ${rec.id}`), h('small', {}, key === 'sales' ? S.customer(rec.customer).name : key === 'requisitions' ? S.material(rec.material).name : S.supplier(rec.supplier || S.purchase(rec.purchase).supplier).name))))));
    };
    const input = h('input', { class: 'fld__in', type: 'search', 'aria-label': 'Search documents', 'data-autofocus': true, oninput: find, onkeydown: (e) => { if (e.key === 'Enter') list.querySelector('button')?.click(); if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('button')?.focus(); } } });
    ui.arrows(list, '.found__b'); find();
    const dialog = ui.dialog({ title: 'Search', width: 520, cls: 'dlg--search', body: [h('span', { class: 'fld' }, input, icon('search')), say, list], buttons: [{ label: 'Close' }] });
  };
  const MARK = '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#bfe6d3"/><path d="M8 9h16v5H8z" fill="#46123a"/><path d="M10.500 17h8v4a4 4 0 0 1-8 0zM18.500 18h2.200a1.700 1.700 0 0 1 0 3.400h-2.200" fill="none" stroke="#46123a" stroke-width="2"/><circle cx="21" cy="11.500" r="1.400" fill="#ff5a36"/></svg>';
  const shell = () => {
    const def = FE.defs[app.route.app]; const n = store.issues().length; const X = FE.xray;
    const button = (name, label, run, extra = {}, ...kids) => h('button', { type: 'button', class: 'sbtn', title: label, 'aria-label': label, onclick: run, ...extra }, icon(name), kids);
    FE.keepFocus(() => $('shell').replaceChildren(
      h('a', { class: 'shell__back', href: '../index.html', title: 'Back to the start page', 'aria-label': 'Back to the start page' }, icon('back')),
      h('a', { class: 'shell__home', href: '#', title: 'Home', 'aria-label': 'Corvane, home', onclick: (e) => { e.preventDefault(); if (app.route.id) FE.act.leave(app.route.id, () => app.go('')); else app.go(''); } }, FE.raw(MARK), h('span', { class: 'shell__co' }, 'Corvane')),
      h('button', { type: 'button', class: 'shell__app', 'aria-haspopup': 'menu', 'data-fk': 'apps', onclick: (e) => switcher(e.currentTarget) }, h('span', {}, def ? def.title : app.route.page === 'desk' ? 'Shortage desk' : 'Home'), icon('down')), h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'shell__find', 'data-fk': 'find', 'aria-label': 'Search documents', onclick: search }, h('span', {}, 'Search documents'), icon('search')),
      h('button', { type: 'button', class: `xswitch${X.on ? ' is-on' : ''}`, role: 'switch', 'aria-checked': String(X.on), 'data-fk': 'xray', 'aria-label': 'X-ray', title: 'Show what draws each part', onclick: () => X.set(!X.on) }, icon('xray'), h('span', { class: 'xswitch__l' }, 'X-ray'), h('span', { class: 'sw__track', 'aria-hidden': 'true' })),
      button('puzzle', `Extensions, ${ext.count()} on`, () => X.toggle('ext'), { 'data-fk': 'exts', class: `sbtn${X.open && X.tab === 'ext' ? ' is-on' : ''}`, 'aria-expanded': String(X.open && X.tab === 'ext') }, h('span', { class: 'sbtn__l' }, 'Extensions'), h('span', { class: 'sbtn__n' }, ext.count())),
      button('bell', `Notifications, ${n}`, (e) => bell(e.currentTarget), { 'data-fk': 'bell', 'aria-haspopup': 'dialog' }, n > 0 && h('span', { class: 'sbtn__b' }, n)),
      h('button', { type: 'button', class: 'shell__me', 'data-fk': 'me', 'aria-haspopup': 'menu', 'aria-label': 'User menu, Ines Marlow', onclick: (e) => user(e.currentTarget) }, 'IM')));
  };
  app.shell = shell;

  FE.on('data', () => { if (app.route.id && !store.kindOf(app.route.id)) return; draw(); shell(); });
  FE.on('ext', () => { if (!ext.on('adaptUi')) FE.adapt.stop(); app.saveState(); app.apply(true); FE.xray.panel(); });

  document.addEventListener('DOMContentLoaded', () => {
    FE.home.attach($('home')); FE.list.attach($('begin')); FE.op.attach($('mid')); FE.desk.attach($('desk')); FE.xray.attach(); separator();
    let last = $('stage').clientWidth >= TWO_COLUMNS;
    new ResizeObserver(() => { const now = $('stage').clientWidth >= TWO_COLUMNS; if (now !== last) { last = now; app.apply(true); } }).observe($('stage'));
    // The Back button leaves an open dialog behind, so it closes first.
    addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close()); app.apply(); });
    app.apply(true);
  });
})();
