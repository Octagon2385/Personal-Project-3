// The home page, in the order of SAP's My Home: greeting, To-Dos, a tile for every app, Insights.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const home = (FE.home = { missing: null });
  let first = true; // the charts draw themselves once, when the page opens

  const card = (id, label, title, sub, ...body) => h('section', { class: 'card icard', 'aria-label': title, ...FE.x(id, label) }, h('header', {}, h('h3', {}, title), h('p', { class: 'dim' }, sub)), body);
  const nextOrders = () => {
    const rows = S.orders.filter((o) => S.stages.indexOf(o.stage) < 2).sort((a, b) => a.requested - b.requested).slice(0, 5);
    return card('std:insight', 'Insights card', 'Next orders due', h('a', { class: 'link', href: '#sales' }, 'Manage Sales Orders'),
      h('table', { class: 'icard__t', 'aria-label': 'Next orders due' }, h('thead', {}, h('tr', {}, ['Sales order', 'Requested', 'Availability'].map((name) => h('th', { scope: 'col' }, name)))),
        h('tbody', {}, rows.map((o) => { const { crit, text } = store.check(o); return h('tr', {}, h('td', {}, h('a', { class: 'link', href: `#${o.id}`, 'data-fk': `due:${o.id}` }, o.id), h('small', {}, S.customer(o.customer).name)), h('td', {}, fmt.date(o.requested)), h('td', {}, ui.status(text, crit))); }))));
  };
  const twoWeeks = () => card('own:outlook', 'Custom card', 'The next two weeks', 'Sales orders and purchase orders together', FE.draw.outlook((day) => FE.list.openWith('sales', {}, { RequestedDeliveryDate: day })));

  home.render = () => {
    if (home.el.hidden) return;
    const top = home.el.scrollTop;
    FE.keepFocus(() => home.el.replaceChildren(h('div', { class: `home${first ? ' is-first' : ''}` },
      home.missing && h('div', { class: 'strip strip--critical', role: 'alert' }, icon('critical'), h('p', {}, `There is no document or app called \u201c${home.missing}\u201d.`)),
      h('header', { class: 'home__h', ...FE.x('std:greeting', 'Greeting') }, h('h1', { tabindex: '-1' }, 'Good morning, Ines'), h('p', {}, fmt.date(0, true))),
      FE.todo.render(), FE.tiles.sections(),
      h('section', { class: 'insights', 'aria-label': 'Insights' }, h('h2', {}, 'Insights'), h('div', { class: 'insights__c' }, nextOrders(), twoWeeks())))));
    home.el.scrollTop = top; first = false;
    FE.emit('drawn', home.el);
  };
  home.attach = (el) => { home.el = el; };
})();
