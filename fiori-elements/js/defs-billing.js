// Sales: Billing Documents. The list is an analytical list page: key figures, visual filters, chart and table.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { fmt, store, act, h, ui } = FE;
  const { field, money, date, status, ref, qty, micro, multi, contact } = FE.def;
  const D = FE.draw;
  const rows = () => S.orders.filter((o) => o.invoice);
  const of = (ids) => ids.map((id) => store.find('invoice', id));
  const sum = (list) => list.reduce((n, o) => n + o.net, 0);
  const overdue = () => store.unpaid().filter((o) => store.payState(o).crit === 1);
  const byCustomer = (list) => S.customers.map((c) => ({ key: c.id, label: c.name, value: sum(list.filter((o) => o.customer === c.id)) })).filter((r) => r.value).sort((a, b) => b.value - a.value);
  const groups = (o) => { const map = new Map(); o.items.forEach((i) => { const g = S.material(i.material).group; map.set(g, (map.get(g) || 0) + i.qty * i.price); }); return [...map].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value); };
  const sales = FE.defs.sales.fields;

  FE.defs.billing = {
    key: 'billing', kind: 'invoice', area: 'SD', icon: 'invoice', title: 'Billing Documents', one: 'Billing document', many: 'Billing documents', entity: 'BillingDocument', base: 'I_BillingDocumentTP', service: 'OrderService', list: 'BillingDocumentList', page: 'BillingDocumentObjectPage',
    id: (o) => o.invoice, rows,
    fields: {
      BillingDocument: field('Billing document', (o) => o.invoice, { key: true }), SalesOrder: ref('Sales order', (o) => o.id, 'order'), DeliveryDocument: ref('Outbound delivery', (o) => o.delivery, 'delivery'),
      SoldToParty: sales.SoldToParty, ShippingPlant: sales.ShippingPlant,
      BillingDocumentDate: date('Billing date', store.billed), NetDueDate: date('Due on', store.dueDay, { crit: (o) => (store.payState(o).crit === 1 ? 1 : 0) }),
      Dates: multi('Billed and due', ['BillingDocumentDate', 'NetDueDate'], store.dueDay),
      InvoiceClearingStatus: status('Payment', store.payState, { fixed: true, options: ['Paid', 'Open', 'Overdue'] }),
      TotalNetAmount: money('Net value', (o) => o.net),
      CreditUse: micro('Credit used by customer', 'Bullet', (o) => { const c = S.credit(o.customer); return c.used / c.limit; }, (o) => { const { used, limit, over } = S.credit(o.customer); return { value: used, target: limit, max: Math.max(limit, used) * 1.12, text: over ? `${fmt.short(over)} over` : `${fmt.pct(used, limit)}% of ${fmt.short(limit)}`, crit: over ? 1 : used > limit * 0.8 ? 2 : 3 }; }, { calc: true, format: (v) => `${Math.round(v * 100)}%`, measures: ['CreditExposureAmount', 'CreditLimitAmount'] }),
      SoldGroups: micro('What was sold', 'Stacked', (o) => o.net, (o) => ({ rows: groups(o) }), { calc: true, measures: ['TotalNetAmount'], dimension: 'MaterialGroup' }),
      EarlierInvoices: micro('Invoices to this customer', 'Column', (o) => o.net, (o) => { const list = rows().filter((q) => q.customer === o.customer); return { rows: list.map((q) => ({ label: q.invoice, value: q.net, text: fmt.money(q.net), mark: q === o })), text: `${FE.plural(list.length, 'invoice')}, ${fmt.short(sum(list))}` }; }, { calc: true, measures: ['TotalNetAmount'], dimension: 'BillingDocument' }),
      CustomerPaymentTerms: sales.CustomerPaymentTerms, ContactPerson: contact('Contact', (o) => o.customer), PurchaseOrderByCustomer: sales.PurchaseOrderByCustomer,
      PhoneNumber: field('Phone', (o) => S.reach[o.customer].phone, { type: 'phone' }), EmailAddress: field('Email', (o) => S.reach[o.customer].mail, { type: 'mail' }),
      DunningLevel: field('Reminders', (o) => store.reminders(o), { format: (v) => (v ? String(v) : 'None') }),
    },
    search: (o) => [o.invoice, o.id, o.delivery, S.customer(o.customer).name, o.reference].join(' '),
    filters: ['SoldToParty', 'InvoiceClearingStatus', 'NetDueDate'], moreFilters: ['BillingDocumentDate', 'ShippingPlant'],
    visual: [
      { p: 'SoldToParty', title: 'Net value by customer', type: 'Bar', rows: (list) => byCustomer(list) },
      { p: 'InvoiceClearingStatus', title: 'Net value by payment', type: 'Bar', rows: (list) => ['Open', 'Overdue', 'Paid'].map((k) => ({ key: k, label: k, value: sum(list.filter((o) => store.payState(o).text === k)), crit: { Overdue: 1, Paid: 3 }[k] || 0 })) },
      { p: 'NetDueDate', title: 'Net value by due date', type: 'Line', rows: (list) => [...new Set(list.map(store.dueDay))].sort((a, b) => a - b).slice(-6).map((day) => ({ key: day, label: fmt.date(day).slice(4), value: sum(list.filter((o) => store.dueDay(o) === day)) })) },
    ],
    alp: { title: 'Net value', dims: [['SoldToParty', 'Customer', (o) => o.customer, (k) => S.customer(k).name], ['InvoiceClearingStatus', 'Payment', (o) => store.payState(o).text, String], ['ShippingPlant', 'Plant', (o) => o.plant, (k) => S.plant(k).name]], measure: 'TotalNetAmount', value: (o) => o.net },
    columns: [
      { p: 'BillingDocument', imp: 'High', w: 8 }, { p: 'SoldToParty', imp: 'High', w: 11 }, { p: 'InvoiceClearingStatus', imp: 'High', w: 7 }, { ext: 'colAgeing', id: 'Ageing', label: 'Time to pay', imp: 'High', w: 9, draw: (o) => D.age(o) },
      { p: 'Dates', imp: 'Medium', w: 8 }, { p: 'CreditUse', imp: 'Medium', w: 10 }, { p: 'TotalNetAmount', imp: 'High', w: 7 }, { p: 'SalesOrder', imp: 'Low', w: 7 }, { p: 'DeliveryDocument', imp: 'Low', w: 8 }, { p: 'ShippingPlant', imp: 'Low', w: 8, on: false },
    ],
    rowCrit: (o) => (store.payState(o).crit === 1 ? 1 : 0), critField: 'InvoiceClearingStatus',
    sort: { p: 'BillingDocument', desc: true },
    tabs: [{ key: 'All', label: 'All' }, { key: 'Unpaid', label: 'Not paid', test: (o) => o.stage === 'Billed', where: ['InvoiceClearingStatus', 'Open, Overdue'] }],
    variants: [{ id: 'overdue', name: 'Overdue', state: { filters: { InvoiceClearingStatus: ['Overdue'] } } }],
    tags: () => [
      { id: 'OpenReceivables', label: 'Open receivables', value: fmt.short(sum(store.unpaid())), crit: 0, rows: byCustomer(store.unpaid()), set: { tab: 'Unpaid' } },
      { id: 'OverdueReceivables', label: 'Overdue', value: fmt.short(sum(overdue())), crit: overdue().length ? 1 : 3, rows: byCustomer(overdue()), set: { filters: { InvoiceClearingStatus: ['Overdue'] } } },
    ],
    message: () => { const o = overdue()[0]; if (!o) return null; const held = S.orders.find((q) => q.customer === o.customer && store.blocked(q)); return { crit: held ? 2 : 1, text: `${S.customer(o.customer).name} owes ${fmt.money(o.net)} since ${fmt.date(store.dueDay(o))}.${held ? ` Because of that, sales order ${held.id} has a credit block.` : ''}`, label: 'Show it', set: { filters: { InvoiceClearingStatus: ['Overdue'] } } }; },
    actions: [
      { id: 'postIncomingPayment', label: 'Post incoming payment', enabled: (ids) => ids.length === 1 && act.canPay(of(ids)[0]), run: (ids) => act.pay(of(ids)[0]) },
      { id: 'sendReminder', ext: 'actRemind', label: 'Send reminder', enabled: (ids) => of(ids).some(act.canPay), run: (ids) => act.remind(ids) },
    ],
    views: [{ ext: 'viewMoney', key: 'Money', label: 'Money coming in', draw: (list) => D.moneyIn(list) }],

    object: {
      title: (o) => `Billing document ${o.invoice}`, sub: (o) => S.customer(o.customer).name, avatar: () => D.badge('invoice'), canEdit: () => false,
      subject: (o) => `${o.invoice}, ${S.customer(o.customer).name}: ${store.payState(o).text.toLowerCase()}, ${fmt.money(o.net)}`,
      actions: [
        { id: 'postIncomingPayment', label: 'Post incoming payment', emph: true, shown: act.canPay, run: (o) => act.pay(o) },
        { id: 'sendReminder', ext: 'actRemind', label: 'Send reminder', shown: act.canPay, run: (o) => act.remind([o.invoice]) },
        { id: 'cancelBillingDocument', label: 'Cancel billing document', critical: 'The delivery can be billed again afterwards.', shown: act.canPay, run: (o) => act.cancelBilling(o) },
      ],
      related: (o) => [['Sales order', o.id], ['Outbound delivery', o.delivery]],
      headerFacets: [
        { id: 'InvoiceClearingStatus', label: 'Payment', term: 'DataPoint', p: 'InvoiceClearingStatus' },
        { id: 'TotalNetAmount', label: 'Net value', term: 'DataPoint', p: 'TotalNetAmount', big: true },
        { id: 'TimeToPay', label: 'Time to pay', ext: 'hfAgeing', draw: (o) => h('div', { class: 'hf__p' }, D.age(o)) },
        { id: 'SoldGroups', label: 'What was sold', term: 'Chart', p: 'SoldGroups', to: 'ByMaterial' },
        { id: 'EarlierInvoices', label: 'Invoices to this customer', term: 'Chart', p: 'EarlierInvoices', to: 'Account' },
      ],
      messages: (o) => { if (store.payState(o).crit !== 1) return null; const held = S.orders.find((q) => q.customer === o.customer && store.blocked(q)); return { crit: 1, text: `${FE.plural(-store.dueDay(o), 'day')} overdue.${held ? ' It holds up another order of this customer.' : ''}`, link: held && { label: `Open sales order ${held.id}`, id: held.id } }; },
      sections: [
        { id: 'General', label: 'General information', forms: [
          { id: 'Document', label: 'Document', fields: ['SalesOrder', 'DeliveryDocument', 'BillingDocumentDate', 'PurchaseOrderByCustomer'] },
          { id: 'PaymentTerms', label: 'Payment', fields: ['SoldToParty', 'NetDueDate', 'CustomerPaymentTerms', 'DunningLevel'], hidden: ['ContactPerson', 'PhoneNumber', 'EmailAddress'] },
        ] },
        { id: 'Preview', label: 'Invoice', ext: 'secPaper', draw: (o) => h('div', { class: 'paperbox' }, D.invoice(o), ui.btn('Print', () => act.printInvoice(o), { fk: 'printinv' })) },
        { id: 'Items', label: 'Items', table: { entity: 'BillingDocumentItem', nav: '_Item', rows: (o) => o.items.map((i) => ({ ...i, plant: o.plant })), fields: { BillingDocumentItem: field('Item', (i) => i.item), MaterialImage: field('Picture', (i) => i.material, { type: 'image' }), Material: ref('Material', (i) => i.material, 'material'), BillingQuantity: qty('Quantity', (i) => i.qty), NetPriceAmount: money('Net price', (i) => i.price), NetAmount: money('Net value', (i) => i.qty * i.price) }, columns: [{ p: 'MaterialImage', w: 4 }, { p: 'Material', w: 13 }, { p: 'BillingQuantity', w: 6 }, { p: 'NetPriceAmount', w: 6 }, { p: 'NetAmount', w: 7 }] } },
        { id: 'ByMaterial', label: 'Value by material', chart: { entity: 'BillingDocumentItem', nav: '_Item', dimension: 'Material', measure: 'NetAmount', format: fmt.money, rows: (o) => o.items.map((i) => ({ key: i.material, label: S.material(i.material).name, value: i.qty * i.price })) } },
        { id: 'Account', label: 'Customer account', ext: 'secAccount', draw: (o) => D.account(o) },
        FE.def.attachments((o) => o.invoice),
        { id: 'History', label: 'History', ext: 'secHistory', draw: (o) => FE.op.history('invoice', o) },
      ],
    },
  };
})();
