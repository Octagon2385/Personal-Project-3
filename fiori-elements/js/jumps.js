// Where each extension can be seen: which screen to open, how to prepare it, and what to point at.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { ui, store } = FE;
  const DOC = { sales: S.story.order, purchases: S.story.purchase, invoices: '5105600924', deliveries: '80002074', billing: '90001484', stock: 'GR-064/1010', requisitions: '10004419' };
  const APPROVAL = '4500017712'; const PARTLY = '4500017695';
  const press = (selector) => () => { const el = visible(selector); if (el) { el.scrollIntoView({ block: 'center' }); FE.xray.press(el); } };
  const materialLink = '#mid [data-quick="material"]';

  // open: an app or a document. tab: a tab of the list. at: what to point at, otherwise the part itself.
  // before runs once the page is there, and may open a dialog. again looks a second time after that.
  const PLACES = {
    actCheck: { at: '[data-fk="menu"], [data-x="ext:actCheck"]', then: () => FE.ext.on('actMenu') && press('[data-fk="menu"]')() },
    massEdit: { before: () => FE.act.massEdit(S.orders.filter((o) => S.stages.indexOf(o.stage) < 2).slice(0, 4).map((o) => o.id)) },
    viewBoard: { tab: 'Board' }, viewMap: { tab: 'Map' }, viewCalendar: { tab: 'Calendar' }, viewSpend: { tab: 'Spend' },
    viewTracking: { tab: 'Tracking' }, viewMoney: { tab: 'Money' }, viewPayRun: { tab: 'PayRun' }, viewMatrix: { tab: 'Matrix' }, viewNeeds: { tab: 'Needs' },
    guardIssue: { at: '[data-fk="o:postGoodsIssue"]' }, secRoute: { open: '80002073' },
    texts: { state: { search: 'no such order' } },
    globalDesk: {}, viewState: { open: 'sales', at: '[data-x="ext:toolbarDays"]' }, rowNav: { open: 'purchases', at: 'tr[data-id="4500017690"]' },
    hfApproval: { open: APPROVAL }, colReceived: { open: PARTLY },
    opReceive: { open: () => (store.canReceive(store.find('purchase', PARTLY)) ? PARTLY : S.purchases.find(store.canReceive)?.id || PARTLY) },
    onBeforeAction: { open: APPROVAL, before: press('[data-fk="o:approve"]') },
    sideTerms: { before: () => FE.op.set({ side: true }) },
    opPromise: { before: () => FE.app.full(true) },
    footCheck: { before: () => FE.op.edit() }, onBeforeSave: { before: () => FE.op.edit(), at: '[data-fk="save"]' }, watchDate: { before: () => FE.op.edit(), at: '[data-fk="ed:Requested delivery date"]' },
    navTargets: { before: press(materialLink) }, navContext: { before: press(materialLink) },
    share: { at: '[data-fk="o:share"]' }, fcl: { at: '#sep' }, desk: { open: 'desk' }, adaptUi: { before: () => FE.adapt.start(), at: '.ad' },
  };
  const visible = (selector) => [...document.querySelectorAll(selector)].find((el) => el.offsetParent !== null && !el.closest('[hidden], .panel, .is-over'));

  const point = (el) => {
    el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.6 ? 'start' : 'center', behavior: FE.reduced() ? 'auto' : 'smooth' });
    el.classList.remove('is-found'); void el.offsetWidth; el.classList.add('is-found');
    setTimeout(() => el.classList.remove('is-found'), 2600);
  };
  // Shows a part. One that has moved into the menu of a toolbar is shown by that menu.
  const reach = (selector) => {
    const el = visible(selector); if (el) { point(el); return el; }
    const over = [...document.querySelectorAll(selector)].find((q) => q.matches('button.is-over') || q.closest('.is-over')?.querySelector('button'));
    const more = over && over.closest('.tbar, .pt__a')?.querySelector('.bar__more');
    if (more) point(more);
    return more || null;
  };
  const frame = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });

  FE.point = reach;
  FE.reach = (id) => reach(`[data-x="${CSS.escape(id)}"]`);
  FE.jump = async (id) => {
    const e = FE.ext.get(id); if (!e.on) return null;
    const place = PLACES[id] || {}; const isList = e.group === 'list' || id === 'texts';
    const open = typeof place.open === 'function' ? place.open() : place.open || (isList ? e.app : DOC[e.app]);
    if (isList || FE.defs[open]) { FE.list.set(open, { tab: place.tab || 'All', ...(place.state || {}) }); Object.assign(FE.list.state(open), { open: true, messageClosed: false }); }
    if (id === 'fcl') FE.app.isFull = false;
    if (`#${open}` !== location.hash) { FE.app.go(open); await new Promise((done) => { setTimeout(done, 60); }); } else FE.app.apply(true);
    if (FE.app.route.page === 'object') FE.op.set({ open: true, messageClosed: false });
    await frame();
    if (place.before) { place.before(); await frame(); }
    const found = reach(place.at || `[data-x="ext:${id}"]`);
    if (place.then) place.then();
    if (!found) ui.toast(['fcl', 'opPromise'].includes(id) ? `${e.name}: this needs a wider window` : `${e.name}: nothing to show right now. Reset the demo data to see it.`);
    return found;
  };
})();
