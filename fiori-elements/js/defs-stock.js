// Purchasing: Stock by Plant and Purchase Requisitions.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { fmt, store, act } = FE;
  const { field, money, qty, date, status, ref, micro, rating } = FE.def;
  const D = FE.draw;

  // Stock --------------------------------------------------------------------------------------------------
  const promised = (r) => S.promised(r.material, r.plant) + store.reserved(r.material, r.plant);
  const situation = (r) => (r.onHand < promised(r) ? { text: 'Short', crit: 1 } : r.onHand < r.reorder ? { text: 'Below reorder point', crit: 2 } : { text: 'Enough', crit: 3 });
  const canRequest = (r) => S.material(r.material).type !== 'FERT'; // Corvane makes the machines itself
  const incoming = (r) => store.incoming(r.material, r.plant);
  const ahead = (r) => { const low = store.lowest(r); const crit = low.left < 0 ? 1 : low.left < r.reorder ? 2 : 3; return { values: store.outlook(r).map((p) => p.left), limit: r.reorder, crit, text: `Lowest ${fmt.num(low.left)}, ${low.day ? fmt.date(low.day) : 'today'}` }; };
  const moveFields = {
    MRPElementDate: date('Date', (m) => m.day), MRPElementCategory: field('Type', (m) => m.kind), MRPElement: field('Document', (m) => m.doc, { type: 'ref', ref: 'order', format: String }), BusinessPartnerName: field('For or from', (m) => m.who),
    MRPElementOpenQuantity: qty('In or out', (m) => m.qty, { format: (v) => `${v > 0 ? '+' : '\u2212'}${fmt.num(Math.abs(v))}` }),
    MRPAvailableQuantity: qty('Available', (m) => (m.firm ? m.left : null), { format: (v) => (v === null ? 'Not ordered yet' : fmt.num(v)), crit: (m) => (m.firm && m.left < 0 ? 1 : 0) }),
  };
  const stockFields = {
    MaterialImage: field('Picture', (r) => r.material, { type: 'image' }),
    Material: ref('Material', (r) => r.material, 'material', { help: true }), Plant: ref('Plant', (r) => r.plant, 'plant', { fixed: true }), MaterialGroup: field('Material group', (r) => S.material(r.material).group, { fixed: true, options: [...new Set(S.materials.map((m) => m.group))] }),
    MatlWrhsStkQtyInMatlBaseUnit: qty('On hand', (r) => r.onHand), PromisedQuantity: qty('Promised', promised, { calc: true }), FreeQuantity: qty('Free', (r) => r.onHand - promised(r), { calc: true, crit: (r) => (r.onHand < promised(r) ? 1 : 0) }),
    OnOrderQuantity: qty('On the way', incoming, { calc: true }), ReorderThresholdQuantity: qty('Reorder point', (r) => r.reorder), StockStatus: status('Situation', situation, { calc: true, fixed: true, options: ['Short', 'Below reorder point', 'Enough'] }),
    StockAhead: micro('Next four weeks', 'Area', (r) => store.lowest(r).left - r.reorder, ahead, { calc: true, measures: ['MRPAvailableQuantity'], dimension: 'MRPElementDate' }),
    StockTrend: micro('Next four weeks', 'Line', (r) => store.lowest(r).left, ahead, { calc: true, measures: ['MRPAvailableQuantity'], dimension: 'MRPElementDate' }),
  };
  FE.defs.stock = {
    key: 'stock', kind: 'stock', area: 'MM', icon: 'stock', title: 'Stock by Plant', one: 'Material in a plant', many: 'Materials by plant', entity: 'MaterialStock', base: 'I_MaterialStock_2', service: 'StockService', list: 'MaterialStockList', page: 'MaterialStockObjectPage',
    rows: store.stockRows, fields: stockFields,
    search: (r) => [r.material, S.material(r.material).name, S.plant(r.plant).name].join(' '),
    filters: ['Material', 'Plant', 'StockStatus'], moreFilters: ['MaterialGroup'],
    columns: [
      { p: 'Material', imp: 'High', w: 11 }, { p: 'MaterialImage', imp: 'Medium', w: 4 }, { p: 'Plant', imp: 'High', w: 8 }, { ext: 'colStock', id: 'StockBar', label: 'Stock position', imp: 'High', w: 12, draw: (r) => D.stock({ onHand: r.onHand, promised: promised(r), incoming: incoming(r), reorder: r.reorder }) },
      { p: 'StockStatus', imp: 'High', w: 10 }, { p: 'StockAhead', imp: 'Medium', w: 9 }, { p: 'FreeQuantity', imp: 'Medium', w: 5 }, { p: 'MatlWrhsStkQtyInMatlBaseUnit', imp: 'Low', w: 6 }, { p: 'OnOrderQuantity', imp: 'Low', w: 6 }, { p: 'ReorderThresholdQuantity', imp: 'Low', w: 7 }, { p: 'MaterialGroup', imp: 'Low', w: 8 },
    ],
    rowCrit: (r) => ({ 1: 1, 2: 2 }[situation(r).crit] || 0), critField: 'StockStatus',
    sort: { p: 'Material', desc: false }, variants: [],
    tabs: [{ key: 'All', label: 'All' }, { key: 'Low', label: 'Needs attention', test: (r) => situation(r).crit < 3, where: ['StockStatus', 'Short, Below reorder point'] }, { key: 'Tree', label: 'By material group', tree: ['MaterialGroup', 'Material'] }],
    tree: { columns: ['FreeQuantity', 'MatlWrhsStkQtyInMatlBaseUnit', 'PromisedQuantity', 'OnOrderQuantity'], leaf: 'Plant' },
    actions: [
      { id: 'requestStock', ext: 'actRequest', label: 'Request more', enabled: (ids) => ids.length === 1 && canRequest(store.find('stock', ids[0])), run: (ids) => act.request(store.find('stock', ids[0])) },
      { id: 'showRequisitions', label: 'Purchase requisitions', intent: ['PurchaseRequisition', 'manage'], enabled: (ids) => ids.length === 1, run: (ids) => { const r = store.find('stock', ids[0]); FE.list.openWith('requisitions', { Material: [r.material], Plant: [r.plant] }); } },
    ],
    views: [{ ext: 'viewMatrix', key: 'Matrix', label: 'All plants at a glance', draw: (rows) => D.matrix(rows, situation) }],
    object: {
      title: (r) => S.material(r.material).name, sub: (r) => `${r.material} in ${S.plant(r.plant).name}`, avatar: (r) => D.picture(r.material, true), canEdit: () => false,
      subject: (r) => `${S.material(r.material).name} in ${S.plant(r.plant).name}: ${situation(r).text.toLowerCase()}`,
      actions: [{ id: 'requestStock', ext: 'actRequest', label: 'Request more', emph: true, shown: canRequest, run: (r) => act.request(r) }],
      headerFacets: [
        { id: 'StockStatus', label: 'Situation', term: 'DataPoint', p: 'StockStatus' },
        { id: 'FreeQuantity', label: 'Free', term: 'DataPoint', p: 'FreeQuantity', big: true },
        { id: 'Quantities', label: 'Quantities', term: 'FieldGroup', fields: [['On hand', 'MatlWrhsStkQtyInMatlBaseUnit'], ['Promised', 'PromisedQuantity']] },
        { id: 'StockTrend', label: 'Next four weeks', term: 'Chart', p: 'StockTrend', to: 'Requirements' },
      ],
      messages: (r) => { const low = store.lowest(r); return low.left < 0 ? { crit: 1, text: `${-low.left} pieces are missing on ${fmt.date(low.day)} if nothing changes.` } : low.left < r.reorder && low.day > 0 ? { crit: 2, text: `Stock falls below the reorder point of ${fmt.num(r.reorder)}. The lowest is ${fmt.num(low.left)} on ${fmt.date(low.day)}.` } : null; },
      sections: [
        { id: 'Projection', label: 'Stock over time', ext: 'secProjection', draw: (r) => D.projection(r) },
        { id: 'Requirements', label: 'Stock and requirements', table: { entity: 'SupplyDemandItem', nav: '_SupplyDemandItem', rows: store.moves, empty: 'Nothing is planned for this material in this plant.', fields: moveFields, columns: [{ p: 'MRPElementDate', w: 7 }, { p: 'MRPElementCategory', w: 9 }, { p: 'MRPElement', w: 8 }, { p: 'BusinessPartnerName', w: 11 }, { p: 'MRPElementOpenQuantity', w: 6 }, { p: 'MRPAvailableQuantity', w: 7 }] } },
        { id: 'Elsewhere', label: 'The other plants', ext: 'secElsewhere', draw: (r) => D.elsewhere(r) },
        { id: 'General', label: 'General information', forms: [{ id: 'MaterialData', label: 'Material', fields: ['Material', 'MaterialGroup', 'Plant'] }, { id: 'Planning', label: 'Planning', fields: ['ReorderThresholdQuantity', 'OnOrderQuantity'] }] },
      ],
    },
  };

  // Purchase requisitions ------------------------------------------------------------------------------------
  const isOpen = (r) => store.requisitionState(r).text === 'Open';
  const best = (r) => D.supply(r)[0];
  const sourceFields = {
    Supplier: ref('Supplier', (o) => o.supplier, 'supplier'), SupplierRating: rating('On-time rating', (o) => o.s.rating / 20), NetPriceAmount: money('Price', (o) => o.price), NetAmount: money('Net value', (o) => o.total),
    PlannedArrivalDate: date('Arrives', (o) => o.arrives, { crit: (o) => (o.late ? 1 : 0) }),
  };
  FE.defs.requisitions = {
    key: 'requisitions', kind: 'requisition', area: 'MM', icon: 'request', title: 'Purchase Requisitions', one: 'Purchase requisition', many: 'Purchase requisitions', entity: 'PurchaseRequisitionItem', base: 'I_PurchaseRequisitionTP', service: 'PurchaseService', list: 'PurchaseRequisitionList', page: 'PurchaseRequisitionObjectPage',
    rows: () => S.requisitions,
    fields: {
      PurchaseRequisition: field('Purchase requisition', (r) => r.id, { key: true }), MaterialImage: field('Picture', (r) => r.material, { type: 'image' }), Material: ref('Material', (r) => r.material, 'material', { help: true }), Plant: ref('Plant', (r) => r.plant, 'plant', { fixed: true }),
      RequestedQuantity: qty('Quantity', (r) => r.qty), DeliveryDate: date('Needed on', (r) => r.needed), PurchaseRequisitionItemText: field('Reason', (r) => r.reason), RequisitionerName: field('Requested by', (r) => r.requester),
      ProcessingStatus: status('Status', (r) => store.requisitionState(r), { fixed: true, options: ['Open', 'Closed'] }), FollowOnDocument: field('Followed by', (r) => store.requisitionState(r).info),
      OfferedPrices: micro('Prices', 'Comparison', (r) => best(r).price, (r) => ({ rows: D.supply(r).map((o) => ({ label: o.s.name, value: o.price, text: fmt.money(o.price), mark: o.best })) }), { calc: true, measures: ['NetPriceAmount'], dimension: 'Supplier' }),
    },
    search: (r) => [r.id, S.material(r.material).name, r.reason, r.requester].join(' '),
    filters: ['Material', 'Plant', 'ProcessingStatus'], moreFilters: ['DeliveryDate'],
    columns: [
      { p: 'PurchaseRequisition', imp: 'High', w: 8 }, { p: 'Material', imp: 'High', w: 10 }, { p: 'MaterialImage', imp: 'Low', w: 4 }, { p: 'RequestedQuantity', imp: 'High', w: 5 }, { p: 'ProcessingStatus', imp: 'High', w: 6 }, { p: 'DeliveryDate', imp: 'Medium', w: 7 },
      { ext: 'colSource', id: 'SuggestedSource', label: 'Suggested source', imp: 'High', w: 11, draw: (r) => D.suggest(isOpen(r) ? best(r) : null) }, { p: 'PurchaseRequisitionItemText', imp: 'Medium', w: 12 }, { p: 'FollowOnDocument', imp: 'Low', w: 12 }, { p: 'Plant', imp: 'Low', w: 8 }, { p: 'RequisitionerName', imp: 'Low', w: 8 },
    ],
    rowCrit: (r) => (isOpen(r) && D.orderBy(r) < 0 ? 2 : 0), critField: 'ProcessingStatus',
    sort: { p: 'DeliveryDate', desc: false }, variants: [], tabs: [{ key: 'All', label: 'All' }, { key: 'Open', label: 'Open', test: isOpen, where: ['ProcessingStatus', 'Open'] }],
    actions: [{ id: 'createPurchaseOrder', label: 'Create purchase order', enabled: (ids) => ids.length === 1 && isOpen(store.find('requisition', ids[0])), run: (ids) => act.convert(store.find('requisition', ids[0])) }],
    inline: { label: 'Create purchase order', shown: isOpen, run: (r) => act.convert(r) },
    views: [{ ext: 'viewNeeds', key: 'Needs', label: 'When to order', draw: (rows) => D.needs(rows, (r) => act.convert(r)) }],
    object: {
      title: (r) => `Purchase requisition ${r.id}`, sub: (r) => `${fmt.num(r.qty)} ${S.material(r.material).name}`, avatar: (r) => D.picture(r.material, true), canEdit: () => false,
      subject: (r) => `${r.id}, ${S.material(r.material).name}: needed on ${fmt.date(r.needed)}`,
      actions: [{ id: 'createPurchaseOrder', label: 'Create purchase order', emph: true, shown: isOpen, run: (r) => act.convert(r) }],
      headerFacets: [
        { id: 'ProcessingStatus', label: 'Status', term: 'DataPoint', p: 'ProcessingStatus' },
        { id: 'RequestedQuantity', label: 'Quantity', term: 'DataPoint', p: 'RequestedQuantity', big: true },
        { id: 'DeliveryDate', label: 'Needed on', term: 'DataPoint', p: 'DeliveryDate', big: true },
        { id: 'OrderBy', label: 'Order by', ext: 'hfOrderBy', draw: (r) => D.orderByFacet(r) },
        { id: 'OfferedPrices', label: 'Price for each piece', term: 'Chart', p: 'OfferedPrices', to: 'Sources' },
      ],
      messages: (r) => { if (!isOpen(r)) return null; return r.id === S.story.requisition && store.short(store.find('order', S.story.order)) > 0 ? { crit: 2, text: `These pieces are missing for sales order ${S.story.order}. Moving stock from other plants may be faster.`, link: { label: 'Compare all sources', id: S.story.order } } : null; },
      sections: [
        { id: 'Sources', label: 'Sources of supply', ext: 'secSources', draw: (r) => D.offers(r, isOpen(r) ? (supplier) => act.convert(r, supplier) : null) },
        { id: 'SourceTable', label: 'Sources of supply', unless: 'secSources', table: { entity: 'SourceOfSupply', nav: '_SourceOfSupply', rows: D.supply, empty: 'Nobody has supplied this material yet.', fields: sourceFields, columns: [{ p: 'Supplier', w: 11 }, { p: 'SupplierRating', w: 8 }, { p: 'NetPriceAmount', w: 6 }, { p: 'NetAmount', w: 7 }, { p: 'PlannedArrivalDate', w: 8 }] } },
        { id: 'General', label: 'General information', forms: [{ id: 'Request', label: 'Request', fields: ['Material', 'Plant', 'RequisitionerName', 'PurchaseRequisitionItemText'] }, { id: 'FollowUp', label: 'Follow-up', fields: ['ProcessingStatus', 'FollowOnDocument'] }] },
        { id: 'EarlierOrders', label: 'Ordered before', table: { entity: 'PurchaseOrderItem', nav: '_PurchasingHistory', rows: (r) => store.pastPrices(r.material, '9999999999'), empty: 'This material has not been ordered before.', fields: { PurchaseOrder: ref('Purchase order', (p) => p.id, 'purchase'), Supplier: ref('Supplier', (p) => p.supplier, 'supplier'), SupplierRating: rating('On-time rating', (p) => S.supplier(p.supplier).rating / 20), PurchaseOrderDate: date('Order date', (p) => p.day), NetPriceAmount: money('Net price', (p) => p.price) }, columns: [{ p: 'PurchaseOrder', w: 8 }, { p: 'Supplier', w: 11 }, { p: 'SupplierRating', w: 8 }, { p: 'PurchaseOrderDate', w: 7 }, { p: 'NetPriceAmount', w: 6 }] } },
        { id: 'History', label: 'History', ext: 'secHistory', draw: (r) => FE.op.history('requisition', r) },
      ],
    },
  };
})();
