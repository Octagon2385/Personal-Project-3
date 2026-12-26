// Sales: Manage Sales Orders.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store, act } = FE;
  const { field, money, qty, date, status, ref } = FE.def;
  const D = FE.draw;
  const step = (o) => S.stages.indexOf(o.stage);

  const stageCrit = { Open: 0, Picking: 5, Shipped: 5, Billed: 3, Paid: 3 };
  const orderFields = {
    SalesOrder: field('Sales order', (o) => o.id, { key: true }),
    SoldToParty: ref('Sold-to party', (o) => o.customer, 'customer', { help: true }),
    PurchaseOrderByCustomer: field('Customer reference', (o) => o.reference, { edit: FE.def.textInput('Customer reference', (o) => o.reference, (o, v) => { o.reference = v; }), required: true }),
    ShippingPlant: ref('Shipping plant', (o) => o.plant, 'plant', { fixed: true }),
    CreationDate: date('Created on', (o) => o.created),
    RequestedDeliveryDate: date('Requested delivery date', (o) => o.requested, { edit: FE.def.dateInput('Requested delivery date', (o) => o.requested, (o, v) => { o.requested = v; }), required: true }),
    PromisedDeliveryDate: date('Promised delivery date', (o) => (o.items.length ? store.promise(o) : null), { calc: true }),
    TotalNetAmount: money('Net value', (o) => o.net),
    OverallSDProcessStatus: status('Status', (o) => ({ text: o.stage, crit: stageCrit[o.stage] }), { fixed: true, options: S.stages }),
    AvailabilityStatus: status('Availability', (o) => store.check(o), { calc: true, fixed: true, options: ['Missing', 'On the way', 'All in stock', 'Shipped complete'], match: (o, v) => (v === 'Missing' ? store.check(o).crit === 1 : v === 'On the way' ? store.check(o).crit === 5 : store.check(o).text === v) }),
    TotalCreditCheckStatus: status('Credit check', (o) => store.creditStatus(o), { fixed: true, options: ['Blocked', 'Released', 'Approved'] }),
    CompleteDeliveryIsDefined: field('Complete delivery only', (o) => o.together, { type: 'bool', format: (v) => (v ? 'Yes' : 'No'), edit: FE.def.boolInput('Complete delivery only', (o) => o.together, (o, v) => { o.together = v; }) }),
    CustomerPaymentTerms: field('Payment terms', (o) => S.customer(o.customer).terms),
    ContactPerson: field('Contact', (o) => S.customer(o.customer).contact),
  };

  const itemFields = {
    SalesOrderItem: field('Item', (i) => i.item),
    Material: ref('Material', (i) => i.material, 'material'),
    RequestedQuantity: qty('Quantity', (i) => i.qty),
    ConfdDelivQtyInOrderQtyUnit: qty('Confirmed', (i) => i.confirmed),
    NetPriceAmount: money('Net price', (i) => i.price),
    NetAmount: money('Net value', (i) => i.qty * i.price),
  };

  const filterByIssue = (o) => store.issueOf(o.id).length > 0;
  FE.defs.sales = {
    key: 'sales', kind: 'order', area: 'SD', icon: 'cart', title: 'Manage Sales Orders', one: 'Sales order', many: 'Sales orders',
    entity: 'SalesOrder', base: 'I_SalesOrderTP', service: 'OrderService', list: 'SalesOrderList', page: 'SalesOrderObjectPage',
    rows: () => S.orders, fields: orderFields,
    search: (o) => [o.id, S.customer(o.customer).name, o.reference, o.stage, ...o.items.map((i) => S.material(i.material).name)].join(' '),
    filters: ['SoldToParty', 'OverallSDProcessStatus', 'RequestedDeliveryDate'], moreFilters: ['ShippingPlant', 'AvailabilityStatus', 'TotalCreditCheckStatus', 'PurchaseOrderByCustomer'],
    customFilter: { ext: 'filterValue', label: 'Net value, at least', max: 100000, step: 5000, get: (o) => o.net },
    columns: [
      { p: 'SalesOrder', imp: 'High', w: 7 }, { p: 'SoldToParty', imp: 'High', w: 12 }, { p: 'OverallSDProcessStatus', imp: 'High', w: 7 },
      { p: 'AvailabilityStatus', imp: 'High', w: 9 }, { p: 'TotalNetAmount', imp: 'Medium', w: 7 }, { p: 'RequestedDeliveryDate', imp: 'Medium', w: 9, label: 'Requested' },
      { ext: 'colPromise', id: 'PromiseLine', label: 'Requested and promised', imp: 'High', w: 11, draw: (o) => D.promiseLine(o) },
      { p: 'TotalCreditCheckStatus', imp: 'Medium', w: 7 }, { p: 'PurchaseOrderByCustomer', imp: 'Low', w: 8, label: 'Reference' }, { p: 'ShippingPlant', imp: 'Low', w: 8, label: 'Plant' }, { p: 'CreationDate', imp: 'Low', w: 7, on: false },
    ],
    rowCrit: (o) => (store.short(o) ? 1 : store.blocked(o) ? 2 : 0), critField: 'AvailabilityStatus',
    sort: { p: 'SalesOrder', desc: true },
    tabs: [{ key: 'All', label: 'All' }, { key: 'Open', label: 'To deliver', test: (o) => step(o) < 2, where: ['OverallSDProcessStatus', 'Open, Picking'] }, { key: 'Attention', label: 'Needs attention', test: filterByIssue, where: ['AvailabilityStatus', 'Missing'] }],
    variants: [{ id: 'late', name: 'Due in the next two weeks', state: { dates: { RequestedDeliveryDate: 'next14' } } }, { id: 'larkspur', name: 'Larkspur Hotels', state: { filters: { SoldToParty: ['10100001'] } } }],
    create: () => act.createOrder(), massEdit: (ids) => act.massEdit(ids), menu: 'actMenu', menuLabel: 'Fulfil',
    actions: [
      { id: 'nextStep', label: 'Take next step', enabled: (ids) => ids.length > 0, run: (ids) => act.nextStep(ids) },
      { id: 'releaseCreditBlock', label: 'Release credit block', enabled: (ids) => ids.length === 1 && store.blocked(store.find('order', ids[0])), run: (ids) => act.release(store.find('order', ids[0])) },
      { id: 'copyOrder', label: 'Copy', copy: true, enabled: (ids) => ids.length === 1, run: (ids) => act.copyOrder(store.find('order', ids[0])) },
      { id: 'checkAvailability', ext: 'actCheck', label: 'Check availability', enabled: (ids) => ids.length > 0, run: (ids) => act.checkAvailability(ids) },
    ],
    kpis: () => {
      const open = S.orders.filter((o) => step(o) < 2);
      const missing = open.reduce((sum, o) => sum + store.short(o), 0); const blocked = open.filter(store.blocked).length;
      return [
        { label: 'Open value', value: fmt.money(open.reduce((sum, o) => sum + o.net, 0)), crit: 5, set: { tab: 'Open' } },
        { label: 'Pieces missing', value: missing, crit: missing ? 1 : 3, set: { filters: { AvailabilityStatus: ['Missing'] } } },
        { label: 'Credit blocks', value: blocked, crit: blocked ? 2 : 3, set: { filters: { TotalCreditCheckStatus: ['Blocked'] } } },
      ];
    },
    outlook: true, desk: true,
    views: [{ ext: 'viewBoard', key: 'Board', label: 'Board', draw: (rows) => FE.views.board(rows) }, { ext: 'viewMap', key: 'Map', label: 'Map', draw: (rows) => FE.views.map(rows) }],

    object: {
      title: (o) => `Sales order ${o.id}`, sub: (o) => S.customer(o.customer).name,
      canEdit: (o) => step(o) < 2,
      validate: (o) => [!o.reference && 'Enter a customer reference.', !o.items.length && 'Add at least one item.', o.items.some((i) => !(i.qty >= 1)) && 'Every quantity must be at least 1.', o.requested < 0 && 'The requested date is in the past.'].filter(Boolean),
      actions: [
        { id: 'solveShortage', ext: 'opSource', label: 'Solve shortage', emph: true, shown: (o) => o.id === S.story.order && store.short(o) > 0, run: () => FE.sourcing.open() },
        { id: 'releaseCreditBlock', label: 'Release credit block', emph: true, shown: (o) => store.blocked(o), run: (o) => act.release(o) },
        { id: 'nextStep', label: (o) => store.nextStep(o)?.label, shown: (o) => !!store.nextStep(o), hold: (o) => store.hold(o), run: (o) => act.nextStep([o.id]) },
      ],
      toolbar: { ext: 'opPromise', draw: (o) => { const late = store.daysLate(o); const day = store.promise(o); return h('span', { class: `promise promise--${day === null ? 'none' : late ? 'late' : 'good'}` }, icon(late || day === null ? 'critical' : 'good'), day === null ? 'No date yet' : late ? `${FE.plural(late, 'day')} late` : 'On time'); } },
      headerFacets: [
        { id: 'OverallSDProcessStatus', label: 'Status', term: 'DataPoint', p: 'OverallSDProcessStatus' },
        { id: 'AvailabilityStatus', label: 'Availability', term: 'DataPoint', p: 'AvailabilityStatus' },
        { id: 'TotalNetAmount', label: 'Net value', term: 'DataPoint', p: 'TotalNetAmount', big: true },
        { id: 'Dates', label: 'Dates', term: 'FieldGroup', fields: [['Requested', 'RequestedDeliveryDate'], ['Promised', 'PromisedDeliveryDate']] },
        { id: 'CreditGauge', label: 'Credit', ext: 'hfCredit', draw: (o) => D.credit(o) },
      ],
      messages: (o) => {
        const short = store.items(o).filter((i) => i.short); const late = store.daysLate(o);
        if (short.length) return { crit: 1, text: `${short.map((i) => `${i.short} of ${i.qty} ${S.material(i.material).name}s`).join(', ')} missing.${late ? ` If nothing changes, the order is ${FE.plural(late, 'working day')} late and costs ${fmt.money(late * S.LATE_FEE)}.` : ''}` };
        if (store.blocked(o)) return { crit: 2, text: `${S.customer(o.customer).name} is ${fmt.money(store.overLimit(o))} over its credit limit. The order can't be delivered until someone releases it.` };
        return null;
      },
      subject: (o) => `${o.id}, ${S.customer(o.customer).name}: ${store.check(o).text.toLowerCase()}`,
      watch: (before, after) => {
        if (before === after.requested) return null;
        const late = store.daysLate(after);
        return late === null ? null : late ? `${fmt.date(after.requested)}: ${FE.plural(late, 'working day')} late` : `${fmt.date(after.requested)} works, no late fee`;
      },
      sections: [
        { id: 'General', label: 'General information', forms: [
          { id: 'Customer', label: 'Customer', fields: ['SoldToParty', 'PurchaseOrderByCustomer', 'ContactPerson', 'CustomerPaymentTerms', 'TotalCreditCheckStatus'], inline: 'PurchaseOrderByCustomer', action: { ext: 'frmContact', label: 'Write to customer', run: (o) => act.writeToCustomer(o) } },
          { id: 'Delivery', label: 'Delivery', fields: ['RequestedDeliveryDate', 'PromisedDeliveryDate', 'CompleteDeliveryIsDefined', 'ShippingPlant', 'CreationDate'], custom: { ext: 'fldFee', after: 'RequestedDeliveryDate', label: 'If nothing changes', draw: (o) => { const late = store.daysLate(o); return late === null ? ui.status('No date yet', 2) : late ? ui.status(o.id === S.story.order ? `${fmt.money(late * S.LATE_FEE)} late fee for ${FE.plural(late, 'day')}` : `${FE.plural(late, 'day')} late`, 1) : ui.status('On time, no late fee', 3); } } },
        ] },
        { id: 'Items', label: 'Items', side: { ext: 'sideTerms', label: 'Delivery terms', draw: (o) => terms(o) }, table: {
          entity: 'SalesOrderItem', nav: '_Item', rows: (o) => store.items(o), fields: itemFields, addable: true,
          columns: [
            { p: 'SalesOrderItem', w: 4 }, { p: 'Material', w: 13 }, { p: 'RequestedQuantity', w: 6, editQty: true },
            { ext: 'colAvail', id: 'Availability', label: 'Availability', w: 12, draw: (i) => D.availability(i) },
            { p: 'ConfdDelivQtyInOrderQtyUnit', w: 6 }, { p: 'NetPriceAmount', w: 6 }, { p: 'NetAmount', w: 7 },
          ],
        } },
        { id: 'DocumentFlow', label: 'Document flow', ext: 'secFlow', draw: (o) => D.flow(store.flow(o), flowTarget(o)) },
        { id: 'Schedule', label: 'Delivery', subs: [
          { id: 'promiseTimeline', label: 'Promise timeline', ext: 'subTimeline', draw: (o) => D.timeline(o) },
          { id: 'Deliveries', label: 'Outbound delivery', table: { entity: 'OutboundDelivery', nav: '_OutboundDelivery', rows: (o) => (o.delivery ? [o] : []), empty: 'No delivery yet. It is created with Create delivery.', fields: () => FE.defs.deliveries.fields, opens: (o) => o.delivery, columns: [{ p: 'DeliveryDocument', w: 8, link: true }, { p: 'OverallGoodsMovementStatus', w: 9 }, { p: 'DeliveryDate', w: 8 }, { p: 'ShippingPlant', w: 9 }] } },
        ] },
        { id: 'Billing', label: 'Billing', table: { entity: 'BillingDocument', nav: '_BillingDocument', rows: (o) => (o.invoice ? [o] : []), empty: 'No billing document yet. It follows the goods issue.', fields: () => FE.defs.billing.fields, opens: (o) => o.invoice, columns: [{ p: 'BillingDocument', w: 8, link: true }, { p: 'BillingDocumentDate', w: 8 }, { p: 'NetDueDate', w: 8 }, { p: 'InvoiceClearingStatus', w: 8 }, { p: 'TotalNetAmount', w: 8 }] } },
        { id: 'History', label: 'History', ext: 'secHistory', draw: (o) => FE.op.history('order', o) },
      ],
    },
  };

  const terms = (o) => {
    const customer = S.customer(o.customer);
    const list = [o.together ? 'One complete delivery. No partial deliveries.' : 'Partial deliveries are fine.', `Paid within ${customer.terms.replace(' net', '')}.`];
    if (o.id === S.story.order) list.splice(1, 0, `Late fee of ${fmt.money(S.LATE_FEE)} for each working day.`);
    return h('ul', {}, list.map((text) => h('li', {}, text)));
  };
  const flowTarget = (o) => (s) => {
    if (['Purchase order'].includes(s.type) && store.find('purchase', s.id)) return () => FE.app.go(s.id);
    if (s.type === 'Goods receipt') { const receipt = store.receipts().find((r) => r.id === s.id); return receipt ? () => FE.app.go(receipt.purchase) : null; }
    if (s.type === 'Purchase requisition') return () => FE.app.go(s.id);
    if (['Outbound delivery', 'Invoice'].includes(s.type)) return () => FE.app.go(s.id);
    return s.id === o.id ? () => FE.op.toSection('Items') : null;
  };
})();
