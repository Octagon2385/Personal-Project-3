// Purchasing: Manage Purchase Orders, Supplier Invoices, Purchase Requisitions, Stock by Plant.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store, act } = FE;
  const { field, money, qty, date, status, ref } = FE.def;
  const D = FE.draw;

  // Purchase orders ------------------------------------------------------------------------------------
  const purchaseFields = {
    PurchaseOrder: field('Purchase order', (p) => p.id, { key: true }),
    Supplier: ref('Supplier', (p) => p.supplier, 'supplier', { help: true }),
    Plant: ref('Plant', (p) => p.plant, 'plant', { fixed: true }),
    PurchasingProcessingStatus: status('Status', (p) => ({ text: p.status, crit: store.purchaseCrit[p.status] }), { fixed: true, options: Object.keys(store.purchaseCrit) }),
    PurchaseOrderDate: date('Order date', (p) => p.created),
    ScheduleLineDeliveryDate: date('Requested delivery', (p) => p.due, { edit: FE.def.dateInput('Requested delivery', (p) => p.due, (p, v) => { p.due = v; }), required: true }),
    ConfirmedDeliveryDate: date('Confirmed delivery', (p) => p.confirmed, { crit: (p) => (store.lateDays(p) > 1 && store.canReceive(p) ? 1 : 0) }),
    TotalNetAmount: money('Net value', (p) => p.net, { calc: true }),
    OpenQuantity: qty('Open quantity', (p) => (p.status === 'Rejected' ? 0 : store.openQty(p)), { calc: true }),
    ForSalesOrder: ref('For sales order', (p) => p.forOrder || null, 'order', { calc: true, format: (v) => v || 'None' }),
  };
  const purchaseItems = (p) => p.items.map((item, i) => ({ ...item, received: p.received[i], plant: p.plant }));
  const billsOf = (p) => S.bills.filter((b) => b.purchase === p.id);
  const waiting = (p) => {
    const materials = p.items.map((i) => i.material);
    return S.orders.filter((o) => o.plant === p.plant && S.stages.indexOf(o.stage) < 2 && o.items.some((i) => materials.includes(i.material)));
  };
  const supplierRows = (p) => S.suppliers.map((s) => ({ key: s.id, label: s.name, value: s.rating, mark: s.id === p.supplier })).sort((a, b) => b.value - a.value);

  FE.defs.purchases = {
    key: 'purchases', kind: 'purchase', area: 'MM', icon: 'order', title: 'Manage Purchase Orders', one: 'Purchase order', many: 'Purchase orders',
    entity: 'PurchaseOrder', base: 'I_PurchaseOrderTP_2', service: 'PurchaseService', list: 'PurchaseOrderList', page: 'PurchaseOrderObjectPage',
    rows: () => S.purchases, fields: purchaseFields,
    search: (p) => [p.id, S.supplier(p.supplier).name, p.status, ...p.items.map((i) => S.material(i.material).name)].join(' '),
    filters: ['Supplier', 'PurchasingProcessingStatus', 'ConfirmedDeliveryDate'], moreFilters: ['Plant', 'ScheduleLineDeliveryDate'],
    columns: [
      { p: 'PurchaseOrder', imp: 'High', w: 8 }, { p: 'Supplier', imp: 'High', w: 12 }, { p: 'PurchasingProcessingStatus', imp: 'High', w: 10 }, { p: 'ScheduleLineDeliveryDate', imp: 'Medium', w: 9, label: 'Requested' },
      { p: 'ConfirmedDeliveryDate', imp: 'High', w: 9, label: 'Confirmed' }, { p: 'OpenQuantity', imp: 'Medium', w: 7 }, { p: 'TotalNetAmount', imp: 'Medium', w: 7 }, { p: 'Plant', imp: 'Low', w: 8 }, { p: 'PurchaseOrderDate', imp: 'Low', w: 8 },
    ],
    rowCrit: (p) => (p.status === 'Awaiting approval' || (store.canReceive(p) && store.lateDays(p) > 1) ? 2 : p.status === 'Rejected' ? 1 : 0), critField: 'PurchasingProcessingStatus',
    sort: { p: 'PurchaseOrder', desc: true },
    tabs: [{ key: 'All', label: 'All' }, { key: 'ToReceive', label: 'To receive', test: store.canReceive, where: ['PurchasingProcessingStatus', 'Sent, Confirmed, Partly received'] }, { key: 'Approval', label: 'To approve', test: (p) => p.status === 'Awaiting approval', where: ['PurchasingProcessingStatus', 'Awaiting approval'] }],
    variants: [{ id: 'grinders', name: 'Grinders from Kessel', state: { filters: { Supplier: ['20300001'] } } }],
    actions: [
      { id: 'approve', label: 'Approve', enabled: (ids) => ids.length === 1 && store.find('purchase', ids[0]).status === 'Awaiting approval', run: (ids) => act.approve(store.find('purchase', ids[0])) },
      { id: 'postGoodsReceipt', label: 'Post goods receipt', enabled: (ids) => ids.length === 1 && store.canReceive(store.find('purchase', ids[0])), run: (ids) => act.receive(store.find('purchase', ids[0])) },
    ],
    views: [{ ext: 'viewCalendar', key: 'Calendar', label: 'Receiving calendar', draw: (rows) => FE.views.calendar(rows) }, { ext: 'viewSpend', key: 'Spend', label: 'Spend', draw: (rows, host) => FE.views.spend(rows, host) }],
    // The invoice a buyer probably looks for when opening a finished purchase order.
    detour: (p) => { const bill = billsOf(p).find(store.undecided); return bill && { id: bill.id, title: `Invoice ${bill.id} failed the match`, text: `${S.supplier(p.supplier).name} billed ${fmt.money(S.match(bill.id).over)} too much for this purchase order. Do you want to open the invoice?`, ok: 'Open the invoice', no: 'Open the purchase order' }; },

    object: {
      title: (p) => `Purchase order ${p.id}`, sub: (p) => S.supplier(p.supplier).name,
      canEdit: (p) => ['Awaiting approval', 'Sent'].includes(p.status),
      validate: (p) => [p.items.some((i) => !(i.qty >= 1)) && 'Every quantity must be at least 1.', !p.items.length && 'Keep at least one item.', p.due < 0 && 'The requested delivery is in the past.'].filter(Boolean),
      actions: [
        { id: 'approve', label: 'Approve', emph: true, shown: (p) => p.status === 'Awaiting approval', run: (p) => act.approve(p) },
        { id: 'reject', label: 'Reject', shown: (p) => p.status === 'Awaiting approval', run: (p) => act.reject(p) },
        { id: 'postGoodsReceipt', label: 'Post goods receipt', emph: true, shown: store.canReceive, x: 'opReceive', run: (p) => act.receive(p) },
      ],
      headerFacets: [
        { id: 'PurchasingProcessingStatus', label: 'Status', term: 'DataPoint', p: 'PurchasingProcessingStatus' },
        { id: 'TotalNetAmount', label: 'Net value', term: 'DataPoint', p: 'TotalNetAmount', big: true },
        { id: 'Approval', label: 'Approval', ext: 'hfApproval', draw: (p, editing) => D.approval(p, editing) },
        { id: 'Dates', label: 'Delivery', term: 'FieldGroup', fields: [['Requested', 'ScheduleLineDeliveryDate'], ['Confirmed', 'ConfirmedDeliveryDate']] },
        { id: 'OpenQuantity', label: 'Received', term: 'DataPoint', progress: (p) => [p.received.reduce((a, b) => a + b, 0), p.items.reduce((sum, i) => sum + i.qty, 0)] },
      ],
      messages: (p) => {
        const late = store.lateDays(p);
        if (p.status === 'Awaiting approval') return { crit: 2, text: `${fmt.money(p.net)} is above the limit of ${fmt.money(S.APPROVAL)}. The supplier gets the order after someone approves it.` };
        if (store.canReceive(p) && late > 1) return { crit: 1, text: `${S.supplier(p.supplier).name} confirmed ${fmt.date(p.confirmed)}, ${FE.plural(late, 'working day')} later than requested.` };
        const bill = billsOf(p).find(store.undecided);
        return bill ? { crit: 2, text: `Invoice ${bill.id} for this order failed the three-way match.`, link: { label: 'Open the invoice', id: bill.id } } : null;
      },
      subject: (p) => `${p.id}, ${S.supplier(p.supplier).name}: ${p.status.toLowerCase()}`,
      sections: [
        { id: 'General', label: 'General information', forms: [
          { id: 'Order', label: 'Order', fields: ['Supplier', 'Plant', 'PurchaseOrderDate', 'PurchasingProcessingStatus'] },
          { id: 'DeliveryDates', label: 'Delivery', fields: ['ScheduleLineDeliveryDate', 'ConfirmedDeliveryDate', 'ForSalesOrder'] },
        ] },
        { id: 'Items', label: 'Items', table: {
          entity: 'PurchaseOrderItem', nav: '_PurchaseOrderItem', rows: purchaseItems,
          fields: { PurchaseOrderItem: field('Item', (i) => i.item), Material: ref('Material', (i) => i.material, 'material'), OrderQuantity: qty('Order quantity', (i) => i.qty), GoodsReceiptQuantity: qty('Received', (i) => i.received), NetPriceAmount: money('Net price', (i) => i.price), NetAmount: money('Net value', (i) => i.qty * i.price) },
          columns: [{ p: 'PurchaseOrderItem', w: 4 }, { p: 'Material', w: 13 }, { p: 'OrderQuantity', w: 7, editQty: true }, { ext: 'colReceived', id: 'Received', label: 'Received', w: 11, draw: (i) => D.received(i.received, i.qty) }, { p: 'GoodsReceiptQuantity', w: 6, unless: 'colReceived' }, { p: 'NetPriceAmount', w: 6 }, { p: 'NetAmount', w: 7 }],
        } },
        { id: 'Waiting', label: 'Who is waiting', ext: 'secWaiting', table: { entity: 'SalesOrder', nav: '_DependentSalesOrder', rows: waiting, empty: 'No open sales order needs these materials from this plant.', fields: () => FE.defs.sales.fields, columns: [{ p: 'SalesOrder', w: 7, link: true }, { p: 'SoldToParty', w: 12 }, { p: 'AvailabilityStatus', w: 9 }, { p: 'RequestedDeliveryDate', w: 8 }, { p: 'TotalNetAmount', w: 7 }], opens: (o) => o.id } },
        { id: 'Confirmations', label: 'Supplier confirmation', table: { entity: 'SupplierConfirmation', nav: '_SupplierConfirmation', rows: (p) => (p.confirmed === null ? [] : p.items.map((i) => ({ ...i, day: p.confirmed, due: p.due }))), empty: 'The supplier has not confirmed a date yet.',
          fields: { PurchaseOrderItem: field('Item', (i) => i.item), DeliveryDate: date('Confirmed delivery', (i) => i.day), ConfirmedQuantity: qty('Confirmed quantity', (i) => i.qty), ScheduleLineDeliveryDate: date('Requested delivery', (i) => i.due) },
          columns: [{ p: 'PurchaseOrderItem', w: 5 }, { p: 'ConfirmedQuantity', w: 8 }, { p: 'ScheduleLineDeliveryDate', w: 9 }, { p: 'DeliveryDate', w: 9 }] } },
        { id: 'GoodsReceipts', label: 'Goods receipts', table: { entity: 'MaterialDocument', nav: '_GoodsReceipt', rows: (p) => store.receipts(p.id).flatMap((r) => r.lines.map((line) => ({ ...line, doc: r.id, day: r.day, by: r.by }))).reverse(), empty: 'Nothing has been received yet.',
          fields: { MaterialDocument: field('Material document', (r) => r.doc), Material: ref('Material', (r) => r.material, 'material'), PostingDate: date('Posting date', (r) => r.day), QuantityInBaseUnit: qty('Quantity', (r) => r.qty), GoodsMovementType: field('Movement type', () => '101'), CreatedByUser: field('Posted by', (r) => r.by) },
          columns: [{ p: 'MaterialDocument', w: 8 }, { p: 'Material', w: 12 }, { p: 'QuantityInBaseUnit', w: 6 }, { p: 'GoodsMovementType', w: 7 }, { p: 'PostingDate', w: 8 }, { p: 'CreatedByUser', w: 10 }] } },
        { id: 'SupplierRecord', label: 'Supplier record', ext: 'secSupplier', subs: [
          { id: 'onTime', label: 'Delivered on time, last year', draw: (p) => D.bars(supplierRows(p), { label: 'Share of purchase orders delivered on time', format: (v) => `${v}%`, max: 100 }) },
          { id: 'earlier', label: 'Orders with this supplier', draw: (p) => h('ul', { class: 'links' }, S.purchases.filter((x) => x.supplier === p.supplier && x.id !== p.id).reverse().map((x) => h('li', {}, h('a', { class: 'link', href: `#${x.id}` }, x.id), h('span', {}, `${fmt.date(x.created)}, ${fmt.money(x.net)}`), ui.status(x.status, store.purchaseCrit[x.status], { showIcon: false })))) },
        ] },
        { id: 'History', label: 'History', ext: 'secHistory', draw: (p) => FE.op.history('purchase', p) },
      ],
    },
  };

  // Supplier invoices --------------------------------------------------------------------------------------
  const po = (b) => S.purchase(b.purchase);
  const over = (b) => S.match(b.id).over;
  const billFields = {
    SupplierInvoice: field('Supplier invoice', (b) => b.id, { key: true }),
    InvoicingParty: ref('Supplier', (b) => po(b).supplier, 'supplier', { help: true }),
    PurchaseOrder: ref('Purchase order', (b) => b.purchase, 'purchase'),
    DocumentDate: date('Invoice date', (b) => b.date), NetDueDate: date('Due on', (b) => b.due),
    InvoiceGrossAmount: money('Invoice amount', (b) => b.net),
    DifferenceAmount: money('Difference', over, { calc: true, format: (v) => (v ? fmt.money(v) : 'None'), crit: (b) => (over(b) ? 1 : 0) }),
    MatchStatus: status('Three-way match', (b) => (S.match(b.id).ok ? { text: 'Matches', crit: 3 } : { text: S.match(b.id).rows.some((r) => r.qtyOver) ? 'Quantity differs' : 'Price differs', crit: 1 }), { calc: true, fixed: true, options: ['Matches', 'Price differs', 'Quantity differs'] }),
    SupplierInvoiceStatus: status('Status', (b) => store.billState(b), { fixed: true, options: ['Free for payment', 'Needs a decision', 'Accepted', 'Blocked for payment'] }),
    PaymentBlockingReason: field('Payment block', (b) => (store.decision(b)?.what === 'block' ? 'R, invoice verification' : 'None')),
    PaidPlant: ref('Plant', (b) => po(b).plant, 'plant'),
  };
  FE.defs.invoices = {
    key: 'invoices', kind: 'bill', area: 'MM', icon: 'scales', title: 'Supplier Invoices', one: 'Supplier invoice', many: 'Supplier invoices',
    entity: 'SupplierInvoice', base: 'I_SupplierInvoiceTP', service: 'InvoiceService', list: 'SupplierInvoiceList', page: 'SupplierInvoiceObjectPage',
    rows: () => S.bills, fields: billFields,
    search: (b) => [b.id, b.purchase, S.supplier(po(b).supplier).name].join(' '),
    filters: ['InvoicingParty', 'SupplierInvoiceStatus', 'NetDueDate'], moreFilters: ['MatchStatus'],
    columns: [
      { p: 'SupplierInvoice', imp: 'High', w: 9 }, { p: 'InvoicingParty', imp: 'High', w: 11 }, { p: 'MatchStatus', imp: 'High', w: 9 }, { p: 'DifferenceAmount', imp: 'High', w: 7 },
      { p: 'SupplierInvoiceStatus', imp: 'High', w: 11 }, { p: 'InvoiceGrossAmount', imp: 'Medium', w: 8 }, { p: 'PurchaseOrder', imp: 'Medium', w: 8 }, { p: 'NetDueDate', imp: 'Medium', w: 7 }, { p: 'DocumentDate', imp: 'Low', w: 7 },
    ],
    rowCrit: (b) => (store.undecided(b) ? 2 : 0), critField: 'SupplierInvoiceStatus',
    sort: { p: 'SupplierInvoice', desc: true },
    tabs: [{ key: 'All', label: 'All' }, { key: 'Decide', label: 'To decide', test: store.undecided, where: ['SupplierInvoiceStatus', 'Needs a decision'] }], variants: [],
    message: () => { const list = S.bills.filter(store.undecided); return list.length ? { crit: 2, text: `${FE.plural(list.length, 'supplier')} billed ${fmt.money(list.reduce((sum, b) => sum + over(b), 0))} too much. Decide before the next payment run.`, label: 'Show them', set: { tab: 'Decide' } } : null; },
    actions: [
      { id: 'accept', label: 'Accept', enabled: (ids) => ids.length === 1 && store.undecided(store.find('bill', ids[0])), run: (ids) => act.accept(store.find('bill', ids[0])) },
      { id: 'block', label: 'Block for payment', enabled: (ids) => ids.length === 1 && store.undecided(store.find('bill', ids[0])), run: (ids) => act.block(store.find('bill', ids[0])) },
    ],
    object: {
      title: (b) => `Supplier invoice ${b.id}`, sub: (b) => S.supplier(po(b).supplier).name, canEdit: () => false,
      actions: [
        { id: 'block', label: 'Block for payment', emph: true, shown: store.undecided, run: (b) => act.block(b) },
        { id: 'accept', label: 'Accept', shown: (b) => store.undecided(b) || store.decision(b)?.what === 'block', run: (b) => act.accept(b) },
      ],
      headerFacets: [
        { id: 'SupplierInvoiceStatus', label: 'Status', term: 'DataPoint', p: 'SupplierInvoiceStatus' },
        { id: 'InvoiceGrossAmount', label: 'Invoice amount', term: 'DataPoint', p: 'InvoiceGrossAmount', big: true },
        { id: 'DifferenceAmount', label: 'Difference', term: 'DataPoint', p: 'DifferenceAmount', big: true },
        { id: 'Payment', label: 'Payment', term: 'FieldGroup', fields: [['Due on', 'NetDueDate'], ['Block', 'PaymentBlockingReason']] },
      ],
      messages: (b) => {
        if (!store.undecided(b)) return null;
        const row = S.match(b.id).rows.find((r) => r.qtyOver || r.priceOver); const name = S.material(row.material).name;
        return { crit: 2, text: row.qtyOver ? `${row.billed} pieces of ${name} were billed, but only ${row.received} have arrived.` : `${name} was ordered at ${fmt.money(row.orderPrice)} and billed at ${fmt.money(row.billPrice)}.` };
      },
      subject: (b) => `${b.id}, ${S.supplier(po(b).supplier).name}: ${store.billState(b).text.toLowerCase()}`,
      sections: [
        { id: 'General', label: 'General information', forms: [
          { id: 'Invoice', label: 'Invoice', fields: ['InvoicingParty', 'PurchaseOrder', 'DocumentDate'] },
          { id: 'PaymentData', label: 'Payment', fields: ['NetDueDate', 'PaymentBlockingReason', 'MatchStatus'] },
        ] },
        { id: 'ThreeWayMatch', label: 'Three-way match', ext: 'secMatch', draw: (b) => D.match(b) },
        { id: 'Items', label: 'Items', table: { entity: 'SuplrInvcItemPurOrdRef', nav: '_SupplierInvoiceItemPurOrdRef', rows: (b) => S.match(b.id).rows.map((r, i) => ({ ...r, item: (i + 1) * 10, plant: po(b).plant })),
          fields: { SupplierInvoiceItem: field('Item', (r) => r.item), Material: ref('Material', (r) => r.material, 'material'), QuantityInPurchaseOrderUnit: qty('Billed quantity', (r) => r.billed), InvoicePriceAmount: money('Billed price', (r) => r.billPrice), SupplierInvoiceItemAmount: money('Amount', (r) => r.billed * r.billPrice) },
          columns: [{ p: 'SupplierInvoiceItem', w: 5 }, { p: 'Material', w: 13 }, { p: 'QuantityInPurchaseOrderUnit', w: 8 }, { p: 'InvoicePriceAmount', w: 8 }, { p: 'SupplierInvoiceItemAmount', w: 8 }] } },
        { id: 'History', label: 'History', ext: 'secHistory', draw: (b) => FE.op.history('bill', b) },
      ],
    },
  };

  // Purchase requisitions ------------------------------------------------------------------------------------
  FE.defs.requisitions = {
    key: 'requisitions', kind: 'requisition', area: 'MM', icon: 'request', title: 'Purchase Requisitions', one: 'Purchase requisition', many: 'Purchase requisitions', entity: 'PurchaseRequisitionItem', base: 'I_PurchaseRequisitionTP', service: 'PurchaseService', list: 'PurchaseRequisitionList',
    rows: () => S.requisitions,
    fields: {
      PurchaseRequisition: field('Purchase requisition', (r) => r.id, { key: true }), Material: ref('Material', (r) => r.material, 'material', { help: true }), Plant: ref('Plant', (r) => r.plant, 'plant', { fixed: true }),
      RequestedQuantity: qty('Quantity', (r) => r.qty), DeliveryDate: date('Needed on', (r) => r.needed), PurchaseRequisitionItemText: field('Reason', (r) => r.reason), RequisitionerName: field('Requested by', (r) => r.requester),
      ProcessingStatus: status('Status', (r) => store.requisitionState(r), { fixed: true, options: ['Open', 'Closed'] }), FollowOnDocument: field('Followed by', (r) => store.requisitionState(r).info),
    },
    search: (r) => [r.id, S.material(r.material).name, r.reason, r.requester].join(' '),
    filters: ['Material', 'Plant', 'ProcessingStatus'],
    columns: [{ p: 'PurchaseRequisition', imp: 'High', w: 9 }, { p: 'Material', imp: 'High', w: 11 }, { p: 'RequestedQuantity', imp: 'High', w: 6 }, { p: 'ProcessingStatus', imp: 'High', w: 7 }, { p: 'DeliveryDate', imp: 'Medium', w: 7 }, { p: 'PurchaseRequisitionItemText', imp: 'Medium', w: 13 }, { p: 'FollowOnDocument', imp: 'Medium', w: 12 }, { p: 'Plant', imp: 'Low', w: 8 }, { p: 'RequisitionerName', imp: 'Low', w: 8 }],
    sort: { p: 'DeliveryDate', desc: false }, tabs: [{ key: 'All', label: 'All' }, { key: 'Open', label: 'Open', test: (r) => store.requisitionState(r).text === 'Open', where: ['ProcessingStatus', 'Open'] }], variants: [],
    actions: [{ id: 'createPurchaseOrder', label: 'Create purchase order', enabled: (ids) => ids.length === 1 && store.requisitionState(store.find('requisition', ids[0])).text === 'Open', run: (ids) => act.convert(store.find('requisition', ids[0])) }],
    inline: { label: 'Create purchase order', shown: (r) => store.requisitionState(r).text === 'Open', run: (r) => act.convert(r) },
  };

  // Stock --------------------------------------------------------------------------------------------------------
  const promised = (r) => S.promised(r.material, r.plant) + store.reserved(r.material, r.plant);
  const situation = (r) => (r.onHand < promised(r) ? { text: 'Short', crit: 1 } : r.onHand < r.reorder ? { text: 'Below reorder point', crit: 2 } : { text: 'Enough', crit: 3 });
  FE.defs.stock = {
    key: 'stock', area: 'MM', icon: 'stock', title: 'Stock by Plant', one: 'Material in a plant', many: 'Materials by plant', entity: 'MaterialStock', base: 'I_MaterialStock_2', service: 'StockService', list: 'MaterialStockList',
    rows: () => S.materials.flatMap((m) => S.plants.map((p) => ({ id: `${m.id}/${p.id}`, material: m.id, plant: p.id, onHand: S.onHand(m.id, p.id), reorder: S.reorderPoint(m.id, p.id) }))),
    fields: {
      Material: ref('Material', (r) => r.material, 'material', { help: true }), Plant: ref('Plant', (r) => r.plant, 'plant', { fixed: true }), MaterialGroup: field('Material group', (r) => S.material(r.material).group, { fixed: true, options: [...new Set(S.materials.map((m) => m.group))] }),
      MatlWrhsStkQtyInMatlBaseUnit: qty('On hand', (r) => r.onHand), PromisedQuantity: qty('Promised', promised, { calc: true }), FreeQuantity: qty('Free', (r) => r.onHand - promised(r), { calc: true, crit: (r) => (r.onHand < promised(r) ? 1 : 0) }),
      OnOrderQuantity: qty('On the way', (r) => store.incoming(r.material, r.plant), { calc: true }), ReorderThresholdQuantity: qty('Reorder point', (r) => r.reorder), StockStatus: status('Situation', situation, { calc: true, fixed: true, options: ['Short', 'Below reorder point', 'Enough'] }),
    },
    search: (r) => [r.material, S.material(r.material).name, S.plant(r.plant).name].join(' '),
    filters: ['Material', 'Plant', 'StockStatus'], moreFilters: ['MaterialGroup'],
    columns: [
      { p: 'Material', imp: 'High', w: 12 }, { p: 'Plant', imp: 'High', w: 8 }, { ext: 'colStock', id: 'StockBar', label: 'Stock position', imp: 'High', w: 13, draw: (r) => D.stock({ onHand: r.onHand, promised: promised(r), incoming: store.incoming(r.material, r.plant), reorder: r.reorder }) },
      { p: 'StockStatus', imp: 'High', w: 10 }, { p: 'MatlWrhsStkQtyInMatlBaseUnit', imp: 'Medium', w: 6 }, { p: 'FreeQuantity', imp: 'Medium', w: 6 }, { p: 'OnOrderQuantity', imp: 'Low', w: 6 }, { p: 'ReorderThresholdQuantity', imp: 'Low', w: 7 }, { p: 'MaterialGroup', imp: 'Low', w: 8 },
    ],
    rowCrit: (r) => ({ 1: 1, 2: 2 }[situation(r).crit] || 0), critField: 'StockStatus',
    sort: { p: 'Material', desc: false }, tabs: [{ key: 'All', label: 'All' }, { key: 'Low', label: 'Needs attention', test: (r) => situation(r).crit < 3, where: ['StockStatus', 'Short, Below reorder point'] }], variants: [], actions: [],
  };
})();
