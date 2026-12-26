// Sales: Outbound Deliveries. A delivery is read from the sales order it belongs to.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { fmt, ui, store, act, h } = FE;
  const { field, qty, date, status, ref, micro, multi, progress, connected, contact } = FE.def;
  const D = FE.draw;
  const isOut = (o) => S.stages.indexOf(o.stage) >= 2;
  const rows = () => S.orders.filter((o) => o.delivery);
  const reach = (o) => S.reach[o.customer];
  const of = (ids) => ids.map((id) => store.find('delivery', id));
  const doors = () => (store.state().doors = store.state().doors || {});
  const notes = () => (store.state().notes = store.state().notes || {});

  const print = [{ id: 'printDeliveryNote', label: 'Delivery note', enabled: (ids) => ids.length === 1, run: (ids) => act.deliveryNote(of(ids)[0]) }, { id: 'printPackingList', label: 'Packing list', enabled: (ids) => ids.length === 1, run: (ids) => act.packingList(of(ids)[0]) }];
  const itemFields = {
    MaterialImage: field('Picture', (l) => l.material, { type: 'image' }),
    DeliveryDocumentItem: field('Item', (l) => l.item), Material: ref('Material', (l) => l.material, 'material'),
    ActualDeliveryQuantity: qty('Quantity', (l) => l.qty), PickedQuantity: qty('Picked', (l) => l.picked),
    PickedOfOrdered: connected('Picked / ordered', ['PickedQuantity', 'ActualDeliveryQuantity'], '{0} / {1}', (l) => l.picked),
    PickingProgress: progress('Progress', (l) => [l.picked, l.qty], { crit: (l) => (l.picked >= l.qty ? 3 : l.picked ? 2 : 0) }),
    ItemGrossWeight: qty('Weight', (l) => l.kg, { format: (v) => `${fmt.num(v)} kg`, unit: true }),
  };

  FE.defs.deliveries = {
    key: 'deliveries', kind: 'delivery', area: 'SD', icon: 'truck', title: 'Outbound Deliveries', one: 'Outbound delivery', many: 'Outbound deliveries', entity: 'OutboundDelivery', base: 'I_OutboundDeliveryTP_2', service: 'OrderService', list: 'OutboundDeliveryList', page: 'OutboundDeliveryObjectPage',
    id: (o) => o.delivery, rows,
    fields: {
      DeliveryDocument: field('Outbound delivery', (o) => o.delivery, { key: true }),
      SalesOrder: ref('Sales order', (o) => o.id, 'order'), SoldToParty: FE.defs.sales.fields.SoldToParty, ShippingPlant: FE.defs.sales.fields.ShippingPlant,
      ShipToCity: field('City', (o) => S.customer(o.customer).city),
      ShipTo: multi('Ship-to party', ['SoldToParty', 'ShipToCity'], (o) => S.customer(o.customer).name),
      PlannedGoodsIssueDate: date('Goods issue on', (o) => store.leaves(o), { crit: (o) => (!isOut(o) && store.leaves(o) <= 0 ? 2 : 0) }),
      DeliveryDate: date('Delivery date', (o) => o.requested),
      OverallGoodsMovementStatus: status('Goods issue', (o) => (isOut(o) ? { text: 'Posted', crit: 3 } : { text: 'Not posted', crit: 0 }), { fixed: true, options: ['Posted', 'Not posted'] }),
      OverallPickingStatus: status('Picking', (o) => store.pickState(o), { calc: true, fixed: true, options: ['Not started', 'Partly picked', 'Picked'] }),
      PickingProgress: progress('Picked', store.pickTotal, { crit: (o) => store.pickState(o).crit }),
      PickedShare: micro('Picked', 'Radial', (o) => store.pickTotal(o)[0], (o) => { const [value, target] = store.pickTotal(o); return { value, target, text: `${fmt.num(value)} of ${fmt.num(target)} pieces`, crit: store.pickState(o).crit }; }, { calc: true, measures: ['PickedQuantity', 'ActualDeliveryQuantity'] }),
      HeaderGrossWeight: qty('Weight', (o) => store.kg(o), { calc: true, unit: true, format: (v) => `${fmt.num(v)} kg` }),
      TransportStatus: status('Transport', (o) => store.trip(o), { calc: true, fixed: true, options: ['In the warehouse', 'On the road', 'Arrives today', 'Delivered'] }),
      ContactPerson: contact('Contact', (o) => o.customer), PhoneNumber: field('Phone', (o) => reach(o).phone, { type: 'phone' }), EmailAddress: field('Email', (o) => reach(o).mail, { type: 'mail' }),
      StreetName: field('Street', (o) => reach(o).street), ShippingInstruction: field('Instructions', (o) => reach(o).dock, { type: 'long' }),
      TrackingURL: field('Tracking', (o) => `../freestyle/index.html#${o.id}`, { type: 'url', format: () => 'Follow it in Supply Live' }),
      TotalNetAmount: FE.defs.sales.fields.TotalNetAmount,
    },
    search: (o) => [o.delivery, o.id, S.customer(o.customer).name, S.customer(o.customer).city, ...o.items.map((i) => S.material(i.material).name)].join(' '),
    filters: ['SoldToParty', 'ShippingPlant', 'OverallPickingStatus', 'PlannedGoodsIssueDate'], moreFilters: ['TransportStatus', 'OverallGoodsMovementStatus', 'DeliveryDate'],
    columns: [
      { p: 'DeliveryDocument', imp: 'High', w: 8 }, { p: 'ShipTo', imp: 'High', w: 11 }, { p: 'PickingProgress', imp: 'High', w: 8 }, { ext: 'colLoad', id: 'LoadBar', label: 'Load', imp: 'High', w: 9, draw: (o) => D.load(o, Math.max(...rows().map(store.kg))) },
      { p: 'HeaderGrossWeight', imp: 'Medium', w: 6, unless: 'colLoad' }, { p: 'TransportStatus', imp: 'High', w: 9 }, { p: 'PlannedGoodsIssueDate', imp: 'Medium', w: 8 }, { p: 'DeliveryDate', imp: 'Medium', w: 8 }, { p: 'SalesOrder', imp: 'Medium', w: 7 }, { p: 'ContactPerson', imp: 'Low', w: 8 }, { p: 'ShippingPlant', imp: 'Low', w: 8 }, { p: 'TotalNetAmount', imp: 'Low', w: 7, on: false },
    ],
    rowCrit: (o) => (!isOut(o) && store.leaves(o) <= 0 && store.pickState(o).crit !== 3 ? 2 : 0), critField: 'OverallPickingStatus',
    sort: { p: 'DeliveryDocument', desc: true },
    tabs: [{ key: 'All', label: 'All' }, { key: 'ToShip', label: 'To pick and ship', test: (o) => !isOut(o), where: ['OverallGoodsMovementStatus', 'Not posted'] }, { key: 'ByPlant', label: 'By plant', group: 'ShippingPlant', total: 'HeaderGrossWeight' }],
    variants: [{ id: 'today', name: 'Leaves today', state: { dates: { PlannedGoodsIssueDate: 'today' } } }],
    header: { ext: 'dockBoard', title: 'What has to leave', open: () => D.dock(rows()), closed: () => D.dockLine(rows()) },
    actions: [
      { id: 'postGoodsIssue', label: 'Post goods issue', emph: true, enabled: (ids) => of(ids).some((o) => o.stage === 'Picking'), run: (ids) => act.nextStep(of(ids).filter((o) => o.stage === 'Picking').map((o) => o.id)) },
      { id: 'pickTogether', ext: 'actPickTogether', label: 'Pick together', enabled: (ids) => act.canPickTogether(ids), run: (ids) => act.pickTogether(ids) },
      { id: 'Print', label: 'Print', menu: print },
    ],
    views: [{ ext: 'viewTracking', key: 'Tracking', label: 'On the road', draw: (list) => { const moving = [...list].sort((a, b) => Math.abs(store.trip(a).arrive) - Math.abs(store.trip(b).arrive)).filter((o) => isOut(o) && store.trip(o).at < 1).concat(list.filter((o) => !isOut(o))); return moving.length ? h('ul', { class: 'trips' }, moving.map((o) => h('li', {}, h('div', { class: 'trips__h' }, h('a', { class: 'link', href: `#${o.delivery}` }, o.delivery), h('b', {}, S.customer(o.customer).name), ui.status(store.trip(o).text, store.trip(o).crit, { showIcon: false })), D.trip(o)))) : h('p', { class: 'dim' }, 'Every delivery in this list has arrived.'); } }],

    object: {
      title: (o) => `Outbound delivery ${o.delivery}`, sub: (o) => S.customer(o.customer).name, avatar: () => D.badge('truck'), canEdit: () => false,
      subject: (o) => `${o.delivery}, ${S.customer(o.customer).name}: ${store.trip(o).text.toLowerCase()}`,
      actions: [
        { id: 'confirmPicking', label: 'Pick', emph: true, x: 'opPick', shown: (o) => !isOut(o) && store.pickState(o).crit !== 3, run: (o) => act.pick(o) },
        { id: 'postGoodsIssue', label: 'Post goods issue', emph: (o) => store.pickState(o).crit === 3, x: 'guardIssue', shown: (o) => o.stage === 'Picking', run: (o) => act.nextStep([o.id]) },
        { id: 'createBillingDocument', label: 'Create billing document', emph: true, shown: (o) => o.stage === 'Shipped', run: (o) => act.nextStep([o.id]) },
        { id: 'Print', label: 'Print', menu: print },
        { id: 'reverseGoodsIssue', label: 'Reverse goods issue', critical: 'The stock is put back with movement type 602, and the delivery is open again.', shown: (o) => o.stage === 'Shipped' && store.trip(o).at < 1, run: (o) => act.reverseIssue(o) },
      ],
      related: (o) => [['Sales order', o.id], o.invoice && ['Billing document', o.invoice]].filter(Boolean),
      headerFacets: [
        { id: 'PickedShare', label: 'Picked', term: 'Chart', p: 'PickedShare', to: 'Items' },
        { id: 'TransportStatus', label: 'Transport', term: 'DataPoint', p: 'TransportStatus' },
        { id: 'HeaderGrossWeight', label: 'Weight', term: 'DataPoint', p: 'HeaderGrossWeight', big: true },
        { id: 'Dates', label: 'Dates', term: 'FieldGroup', fields: [['Goods issue', 'PlannedGoodsIssueDate'], ['Delivery', 'DeliveryDate']] },
        { id: 'ShipToAddress', label: 'Ship to', term: 'Address', text: (o) => [S.customer(o.customer).name, reach(o).street, S.customer(o.customer).city] },
        { id: 'ContactPerson', label: 'Contact', term: 'Contact', p: 'ContactPerson' },
      ],
      messages: (o) => (!isOut(o) && store.leaves(o) <= 0 && store.pickState(o).crit !== 3 ? { crit: 2, text: `The truck has to leave today to arrive on ${fmt.date(o.requested)}. ${store.pickTotal(o)[1] - store.pickTotal(o)[0]} pieces are not picked yet.` } : null),
      sections: [
        { id: 'Items', label: 'Items', table: { entity: 'OutboundDeliveryItem', nav: '_Item', rows: store.pickLines, fields: itemFields, columns: [{ p: 'MaterialImage', w: 4 }, { p: 'Material', w: 12 }, { p: 'PickedOfOrdered', w: 7 }, { p: 'PickingProgress', w: 9 }, { p: 'ItemGrossWeight', w: 6 }] } },
        { id: 'LoadPlan', label: 'Load plan', ext: 'secLoad', draw: (o) => D.loadPlan(o) },
        { id: 'Route', label: 'Route', ext: 'secRoute', draw: (o) => D.route(o) },
        { id: 'General', label: 'Shipping', forms: [
          { id: 'Shipment', label: 'Shipment', fields: ['SalesOrder', 'ShippingPlant', 'PlannedGoodsIssueDate', 'OverallPickingStatus', 'TrackingURL'], custom: { ext: 'fldDoor', after: 'ShippingPlant', label: 'Loading door', bb: 'AlwaysEditableField', draw: (o) => (isOut(o) ? doors()[o.delivery] || h('span', { class: 'dim' }, 'Not recorded') : ui.select('Loading door', [{ value: '', label: 'Choose a door' }, ...['Door 1', 'Door 2', 'Door 3', 'Door 4'].map((d) => ({ value: d, label: d }))], doors()[o.delivery] || '', (v) => { doors()[o.delivery] = v; if (v) store.note(o.delivery, 'Loading door', v); store.done(v ? `${v} for delivery ${o.delivery}` : 'No door'); }, { hideLabel: true, fk: 'door' })) } },
          { id: 'ShipToContact', label: 'Ship-to party', fields: ['SoldToParty', 'ContactPerson', 'PhoneNumber', 'EmailAddress'], hidden: ['StreetName', 'ShipToCity', 'ShippingInstruction'] },
        ] },
        { id: 'DriverNote', label: 'Note for the driver', ext: 'secNote', draw: (o) => FE.richText(`note:${o.delivery}`, notes()[o.delivery] || '', (html) => { notes()[o.delivery] = html; }) },
        { id: 'History', label: 'History', ext: 'secHistory', draw: (o) => FE.op.history('delivery', o) },
      ],
    },
  };
})();
