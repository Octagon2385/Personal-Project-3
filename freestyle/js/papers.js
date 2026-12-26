// What the side panel says about each document, company and material, and the panel for the shortage.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { story, world, labels } = LIVE;
  const { money, number, date } = SUPPLY;

  const link = (kind, id, text) => `<button type="button" class="link" data-doc="${kind}:${id}">${text}</button>`;
  const facts = (rows) => `<dl class="facts">${rows.filter(Boolean).map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  const head = (area, type, title, sub) => `<header class="${area}"><p>${type}</p><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</header>`;
  const alert = (text, extra = '') => `<div class="alert"><p>${text}</p>${extra}</div>`;
  const alerts = (kind, id) => world.issues.filter((issue) => issue.kind === kind && issue.doc === id && world.issueOpen(issue));
  const trip = (doc) => story.current().trips.find((item) => item.doc.kind === doc.kind && item.doc.id === doc.id);
  const bill = (po) => SUPPLY.bills.find((entry) => entry.purchase === po);

  // Where a shipment is on the day chosen on the strip.
  function now(entry) {
    const { t } = story.clock;
    const day = date(Math.floor(t));
    if (!entry) return '';
    const [from, to] = [story.placeName(entry.from), story.placeName(entry.to)];
    const text = t >= entry.arrive ? `delivered to ${to}` : t > entry.leave ? `on the road from ${from} to ${to}` : entry.area === 'SD' ? `still at ${from}` : `not yet sent by ${from}`;
    return `<p class="now">${day}: ${text}.</p>`;
  }

  const pages = {
    order(id) {
      const entry = SUPPLY.order(id);
      const who = SUPPLY.customer(entry.customer);
      const items = SUPPLY.availability(id);
      const isStory = id === story.ORDER.id;
      const ship = trip({ kind: 'order', id });
      const credit = SUPPLY.credit(who.id);
      const needs = entry.stage === 'Open' || entry.stage === 'Picking';
      return head('sd', 'Sales order', id, `${link('customer', who.id, who.name)}, ${who.city}`)
        + alerts('order', id).map((issue) => alert(issue.text, isStory ? '<button type="button" class="primary" data-panel-link="plan">Solve the shortage</button>' : '<p>The order stays open until the credit block is released, so no delivery is created.</p>')).join('')
        + now(ship)
        + facts([
          ['Status', entry.stage], ['Wanted on', date(entry.requested)],
          ship && needs && ['Goods issue planned', date(Math.floor(ship.leave))], ship && needs && ['Arrives', date(Math.floor(ship.arrive))],
          ['Ships from', link('plant', entry.plant, SUPPLY.plant(entry.plant).name)], ['Customer reference', entry.reference], ['Net value', money(entry.net)],
          ['Credit used', `${money(credit.used)} of ${money(credit.limit)}`], entry.together && ['Delivery', 'Complete delivery only'],
        ])
        + `<h3>Items</h3><ul class="items">${items.map((item) => {
          const covered = isStory && item.short && story.isCommitted() ? item.short : 0;
          const missing = item.short - covered;
          return `<li><span>${link('material', item.material, SUPPLY.material(item.material).name)}</span><b>${number(item.qty)}</b><meter min="0" max="${item.qty}" value="${item.qty - missing}" aria-label="Confirmed"></meter><small>${needs ? `${missing ? `<strong>${number(missing)} missing</strong>, ` : ''}${number(item.confirmed)} from stock${covered ? `, ${covered} on the way` : ''}` : 'Goods issued'}</small></li>`;
        }).join('')}</ul>`
        + `<h3>Document flow</h3><ol class="flow">${SUPPLY.flow(id).map((step) => `<li class="${step.area.toLowerCase()}${step.done ? ' done' : ''}"><span>${step.type}</span>${step.id ? (step.type === 'Purchase order' ? link('purchase', step.id, step.id) : step.type === 'Outbound delivery' ? link('delivery', id, step.id) : `<b>${step.id}</b>`) : '<i>Not yet</i>'}</li>`).join('')}</ol>`
        + `<p class="more"><a href="../fiori-elements/index.html#${id}">Open this order in Fiori elements</a></p>`;
    },
    delivery(orderId) {
      const entry = SUPPLY.order(orderId);
      const issue = SUPPLY.flow(orderId).find((step) => step.type === 'Goods issue');
      const ship = trip({ kind: 'order', id: orderId });
      return head('sd', 'Outbound delivery', entry.delivery, `For ${link('customer', entry.customer, SUPPLY.customer(entry.customer).name)}`)
        + now(ship)
        + facts([
          ['Sales order', link('order', orderId, orderId)], ['Ships from', link('plant', entry.plant, SUPPLY.plant(entry.plant).name)],
          ['Goods issue', issue.done ? `Posted, ${issue.id}` : ship ? `Planned for ${date(Math.floor(ship.leave))}` : 'Not posted'], ['Wanted on', date(entry.requested)],
        ])
        + `<h3>Items</h3><ul class="items">${entry.items.map((item) => `<li><span>${link('material', item.material, SUPPLY.material(item.material).name)}</span><b>${number(item.qty)}</b></li>`).join('')}</ul>`;
    },
    purchase(id) {
      const entry = SUPPLY.purchase(id);
      const paper = bill(id);
      return head('mm', 'Purchase order', id, link('supplier', entry.supplier, SUPPLY.supplier(entry.supplier).name))
        + alerts('purchase', id).map((issue) => alert(issue.text, issue.type === 'approval' ? `<p>Orders above ${money(SUPPLY.APPROVAL)} wait for a manager before they are sent.</p>` : `<p>${link('order', story.ORDER.id, `Sales order ${story.ORDER.id}`)} needs these grinders.</p>`)).join('')
        + now(trip({ kind: 'purchase', id }))
        + facts([['Status', entry.status], ['Asked for', date(entry.due)], ['Confirmed by supplier', entry.confirmed === null ? 'Not yet' : date(entry.confirmed)], ['Deliver to', link('plant', entry.plant, SUPPLY.plant(entry.plant).name)], ['Net value', money(entry.net)]])
        + `<h3>Items</h3><ul class="items">${entry.items.map((item, i) => `<li><span>${link('material', item.material, SUPPLY.material(item.material).name)}</span><b>${number(item.qty)}</b><meter min="0" max="${item.qty}" value="${entry.received[i]}" aria-label="Received"></meter><small>${number(entry.received[i])} received, ${money(item.price)} each</small></li>`).join('')}</ul>`
        + (paper ? `<p class="more">${link('bill', paper.id, `Supplier invoice ${paper.id}`)}</p>` : '');
    },
    bill(id) {
      const entry = SUPPLY.bill(id);
      const { rows, over } = SUPPLY.match(id);
      const po = SUPPLY.purchase(entry.purchase);
      return head('mm', 'Supplier invoice', id, link('supplier', po.supplier, SUPPLY.supplier(po.supplier).name))
        + (over ? alert(`Billed ${money(over)} too much`, '<p>The three-way match failed, so the invoice is blocked for payment.</p>') : '')
        + facts([['Purchase order', link('purchase', po.id, po.id)], ['Invoice date', date(entry.date)], ['Due', date(entry.due)], ['Amount', money(entry.net)]])
        + `<h3>Three-way match</h3>${rows.map((row) => `<table class="match"><caption>${SUPPLY.material(row.material).name}</caption><tr><th scope="col">Ordered</th><th scope="col">Received</th><th scope="col">Billed</th></tr><tr><td>${number(row.ordered)}<small>${money(row.orderPrice)}</small></td><td>${number(row.received)}</td><td class="${row.qtyOver || row.priceOver ? 'bad' : ''}">${number(row.billed)}<small>${money(row.billPrice)}</small></td></tr></table>${row.qtyOver ? `<p>${number(row.qtyOver)} more billed than received.</p>` : ''}${row.priceOver ? `<p>${money(row.priceOver)} more per piece than ordered.</p>` : ''}`).join('')}`;
    },
    material(id) {
      const entry = SUPPLY.material(id);
      const [orders, purchases] = [
        SUPPLY.orders.filter((o) => (o.stage === 'Open' || o.stage === 'Picking') && o.items.some((item) => item.material === id)),
        SUPPLY.purchases.filter((p) => p.status !== 'Received' && p.items.some((item) => item.material === id))];
      const type = { FERT: 'Finished product', HAWA: 'Trading goods', ERSA: 'Spare part' }[entry.type];
      return head('mm', 'Material', entry.name, `${id}, ${type.toLowerCase()}`)
        + `<h3>Stock today</h3><ul class="items">${SUPPLY.plants.map((plant) => {
          const [have, taken] = [SUPPLY.onHand(id, plant.id), SUPPLY.promised(id, plant.id)];
          const low = have < SUPPLY.reorderPoint(id, plant.id);
          return `<li><span>${link('plant', plant.id, plant.name)}</span><b>${number(have)}</b><meter min="0" max="${Math.max(have, taken)}" value="${Math.max(0, have - taken)}" aria-label="Not promised"></meter><small>${taken > have ? `<strong>${number(taken - have)} more promised than in stock</strong>` : `${number(have - taken)} not promised yet`}${low ? `, <strong>below the reorder point of ${SUPPLY.reorderPoint(id, plant.id)}</strong>` : ''}</small></li>`;
        }).join('')}</ul>`
        + facts([['Group', entry.group], ['Net sales price', money(entry.price)], ['Standard price', money(entry.cost)], ['Weight', `${entry.kg} kg`]])
        + papers('Open sales orders', 'order', orders) + papers('Open purchase orders', 'purchase', purchases);
    },
    plant(id) {
      const entry = SUPPLY.plant(id);
      const open = SUPPLY.orders.filter((o) => o.plant === id && (o.stage === 'Open' || o.stage === 'Picking'));
      return head('sd', 'Plant', entry.name, `${id}, ${entry.role.toLowerCase()}`)
        + papers('Sales orders to deliver', 'order', open)
        + papers('Purchase orders coming in', 'purchase', SUPPLY.purchases.filter((p) => p.plant === id && p.status !== 'Received'))
        + `<h3>Stock on hand</h3><ul class="items short">${SUPPLY.materials.map((m) => `<li><span>${link('material', m.id, m.name)}</span><b>${number(SUPPLY.onHand(m.id, id))}</b></li>`).join('')}</ul>`;
    },
    customer(id) {
      const entry = SUPPLY.customer(id);
      const credit = SUPPLY.credit(id);
      return head('sd', 'Customer', entry.name, `${entry.city}, contact ${entry.contact}`)
        + (credit.over ? alert(`${money(credit.over)} over its credit limit`) : '')
        + `<h3>Credit</h3><meter class="wide" min="0" max="${credit.limit}" high="${credit.limit * 0.9}" value="${credit.used}" aria-label="Credit used"></meter><p>${money(credit.used)} used of ${money(credit.limit)}</p>`
        + facts([['Customer number', id], ['Payment terms', entry.terms]])
        + papers('Sales orders', 'order', SUPPLY.orders.filter((o) => o.customer === id));
    },
    supplier(id) {
      const entry = SUPPLY.supplier(id);
      const orders = SUPPLY.purchases.filter((p) => p.supplier === id);
      const paid = orders.map((p) => bill(p.id)).filter(Boolean);
      return head('mm', 'Supplier', entry.name, `${entry.city}, ${entry.supplies.toLowerCase()}`)
        + facts([['Supplier number', id], ['Delivered on time last year', `${entry.rating}%`]])
        + papers('Purchase orders', 'purchase', orders)
        + (paid.length ? `<h3>Supplier invoices</h3><ul class="docs">${paid.map((b) => `<li><button type="button" data-doc="bill:${b.id}"><b>${b.id}</b><span>${money(b.net)}</span>${alerts('bill', b.id).length ? '<em>Does not match</em>' : ''}</button></li>`).join('')}</ul>` : '');
    },
  };
  const row = (kind, entry) => {
    const flagged = alerts(kind, entry.id).length;
    return `<li><button type="button" data-doc="${kind}:${entry.id}"><b>${entry.id}</b><span>${story.placeName(kind === 'order' ? entry.customer : entry.supplier)}, ${date(kind === 'order' ? entry.requested : entry.confirmed ?? entry.due)}</span><em class="${flagged ? 'flag' : ''}">${kind === 'order' ? entry.stage : entry.status}</em></button></li>`;
  };
  const papers = (title, kind, list) => (list.length ? `<h3>${title}</h3><ul class="docs">${list.map((entry) => row(kind, entry)).join('')}</ul>` : '');

  /* ---------- the shortage ---------- */
  function planPage() {
    return head('', '', `${story.PLACES} missing grinders`, `${link('order', story.ORDER.id, `Sales order ${story.ORDER.id}`)}, due ${date(story.ORDER.requested)}`)
      + `<ul class="sources">${SUPPLY.sources.map((entry) => `<li data-source="${entry.id}">
        <h3>${labels.sourceName(entry.id)}</h3><output></output>
        <button type="button" data-step="-1" aria-label="One less from ${labels.sourceName(entry.id)}">&minus;</button>
        <input type="range" min="0" max="${entry.max}" value="0" aria-label="Grinders from ${labels.sourceName(entry.id)}, at most ${entry.max}" aria-describedby="about-${entry.id}">
        <button type="button" data-step="1" aria-label="One more from ${labels.sourceName(entry.id)}">+</button>
        <p id="about-${entry.id}">${entry.kind === 'transfer' ? 'Stock transfer' : entry.id === 'wait' ? 'On order' : 'New order'}, here ${date(entry.arrives)}, ${entry.extra ? `${money(entry.extra)} extra each` : 'no extra cost'}${entry.min ? `. At least ${entry.min}` : ''}<span class="wrong"></span></p></li>`).join('')}</ul>
      <div class="sum" id="sum"></div>
      <button type="button" class="plain" id="reset">Start over</button>`;
  }
  function planUpdate(body) {
    const plan = story.result();
    const shut = story.isCommitted();
    SUPPLY.sources.forEach((entry) => {
      const item = body.querySelector(`[data-source="${entry.id}"]`);
      const used = story.used(entry.id);
      const input = item.querySelector('input');
      if (Number(input.value) !== used) input.value = used;
      input.style.setProperty('--full', `${(used / entry.max) * 100}%`);
      input.disabled = shut;
      item.querySelector('output').textContent = `${used} of ${entry.max}`;
      item.classList.toggle('used', used > 0);
      const [less, more] = item.querySelectorAll('[data-step]');
      less.disabled = shut || !used;
      more.disabled = shut || used >= entry.max || !story.empty();
      const problem = plan.problems.find((p) => p.source === entry.id);
      item.querySelector('.wrong').textContent = problem ? `Only ${used} chosen. The minimum is ${entry.min}.` : '';
    });
    const ahead = story.outlook();
    const rows = [['Extra cost', money(ahead.extraCost)], [ahead.daysLate ? `Late fee, ${ahead.daysLate} working ${ahead.daysLate === 1 ? 'day' : 'days'}` : 'Late fee', money(ahead.lateFee)], ['Total', money(ahead.total)]];
    body.querySelector('#sum').innerHTML = `${plan.complete ? '' : `<p>If the other ${plan.missing || story.PLACES} wait for purchase order ${SUPPLY.story.purchase}:</p>`}<dl>${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
    body.querySelector('#reset').disabled = shut || !Object.keys(story.picks()).length;
  }
  function resultPage() {
    const plan = story.result();
    const { best } = story;
    const cheapest = plan.onTime && plan.total === best.total;
    const mix = plan.used.map((entry) => `<li><b>${entry.qty}</b> ${labels.sourceName(entry.id)}</li>`).join('');
    const verdict = cheapest ? 'You found the cheapest plan that arrives on time.'
      : plan.onTime ? `On time. A cheaper mix exists: ${money(best.total)} would do it, ${money(plan.total - best.total)} less.`
        : `Larkspur charges ${money(plan.lateFee)} for ${plan.daysLate} working ${plan.daysLate === 1 ? 'day' : 'days'}. An on-time mix costs ${money(best.total)}.`;
    return head(plan.onTime ? 'good' : 'sd', 'Delivered to Vennmouth', plan.onTime ? 'On time' : `${plan.daysLate} ${plan.daysLate === 1 ? 'day' : 'days'} late`, date(plan.delivery, true))
      + `<p class="verdict${cheapest ? ' best' : ''}">${cheapest ? '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><path d="m12 20.500 5.500 5.500L28.500 15"/></svg>' : ''}${verdict}</p><ul class="mix">${mix}</ul>`
      + facts([['Extra cost', money(plan.extraCost)], ['Late fee', money(plan.lateFee)], ['Total', money(plan.total)], ['Waiting would have cost', money(SUPPLY.plan({ wait: story.PLACES }).total)]])
      + `<button type="button" class="primary" data-again>Try another mix</button><p class="more">${link('order', story.ORDER.id, `Open sales order ${story.ORDER.id}`)}</p><p class="more"><a href="../fiori-elements/index.html#${story.ORDER.id}">See it in Fiori elements</a></p>`;
  }

  /* ---------- find ---------- */
  const groups = [
    ['Needs attention', world.issues.map((issue) => [issue.kind, issue.doc, issue.text, `${{ order: 'Sales order', purchase: 'Purchase order', bill: 'Supplier invoice' }[issue.kind]} ${issue.doc}`, 'flag'])],
    ['Sales orders', SUPPLY.orders.map((o) => ['order', o.id, o.id, `${SUPPLY.customer(o.customer).name}, ${o.stage}`, 'sd'])],
    ['Outbound deliveries', SUPPLY.orders.filter((o) => o.delivery).map((o) => ['delivery', o.id, o.delivery, SUPPLY.customer(o.customer).name, 'sd'])],
    ['Purchase orders', SUPPLY.purchases.map((p) => ['purchase', p.id, p.id, `${SUPPLY.supplier(p.supplier).name}, ${p.status}`, 'mm'])],
    ['Supplier invoices', SUPPLY.bills.map((b) => ['bill', b.id, b.id, SUPPLY.supplier(SUPPLY.purchase(b.purchase).supplier).name, 'mm'])],
    ['Materials', SUPPLY.materials.map((m) => ['material', m.id, m.name, m.id, 'mm'])],
    ['Plants', SUPPLY.plants.map((p) => ['plant', p.id, p.name, p.role, 'sd'])],
    ['Customers', SUPPLY.customers.map((c) => ['customer', c.id, c.name, c.city, 'sd'])],
    ['Suppliers', SUPPLY.suppliers.map((s) => ['supplier', s.id, s.name, s.city, 'mm'])],
  ];
  const findPage = () => `${head('', '', 'Find', '')}<label class="search"><span>Number, name or city</span><input type="search" id="query" autocomplete="off"></label><div id="found"></div>`;
  function findUpdate(body) {
    const query = body.querySelector('#query').value.trim().toLowerCase();
    let total = 0;
    body.querySelector('#found').innerHTML = groups.map(([title, list]) => {
      const hits = list.filter((item) => !query || `${title} ${item[1]} ${item[2]} ${item[3]}`.toLowerCase().includes(query));
      total += hits.length;
      return hits.length ? `<details ${query || title === 'Needs attention' || title === 'Sales orders' ? 'open' : ''}><summary>${title}<b>${hits.length}</b></summary><ul class="docs">${hits.map(([kind, id, name, sub, tone]) => `<li><button type="button" data-doc="${kind}:${id}" class="${tone}"><b>${name}</b><span>${sub}</span></button></li>`).join('')}</ul></details>` : '';
    }).join('') || '<p>Nothing matches. Try a sales order such as 1000482, a material or a city.</p>';
    return total;
  }

  const builtPage = () => `${head('', '', 'How this would be built in UI5', '')}
    <p>This page is a mockup in plain JavaScript. In a freestyle SAPUI5 app the model would be one custom control, and everything around it standard.</p>
    <h3>The control</h3>
    <p><code>SupplyModel</code> extends <code>sap.ui.core.Control</code>. Its metadata has properties such as <code>day</code> and <code>selectedKey</code>, aggregations such as <code>shipments</code> and <code>places</code>, and events such as <code>placeFill</code>.</p>
    <p>Its renderer sets <code>apiVersion: 2</code> and writes a wrapper, a <code>canvas</code> and a text alternative with <code>openStart</code>, <code>attr</code>, <code>openEnd</code> and <code>close</code>. <code>onAfterRendering</code> starts WebGL and registers with <code>sap.ui.core.ResizeHandler</code>. <code>exit</code> stops the loop and deregisters. Changes that only need a new frame skip a new rendering by passing <code>true</code> as the third argument of <code>setProperty</code>.</p>
    <h3>The data</h3>
    <p>Orders, stock and deliveries come from an OData V4 service through <code>sap.ui.model.odata.v4.ODataModel</code>. The unfinished plan lives in a <code>JSONModel</code>, so the sliders and the model are bound to the same numbers.</p>
    <h3>The controller</h3>
    <p>It handles routes such as a sales order in the address, undo and commit. Dates, costs and limits are worked out in the back end. Commit calls an action that creates the stock transfers and purchase orders.</p>
    <h3>Why not Fiori elements?</h3>
    <p>Lists, forms and approvals belong there. This view earns custom code because moving goods between places is the task itself.</p>`;

  LIVE.papers = { pages, planPage, planUpdate, resultPage, findPage, findUpdate, builtPage };
})();
