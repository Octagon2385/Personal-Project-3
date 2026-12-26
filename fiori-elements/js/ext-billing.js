// Extensions of the billing documents and the supplier invoices.
(() => {
  'use strict';
  const { ext, sample: c } = window.FE;
  const LIST = 'BillingDocumentList'; const PAGE = 'BillingDocumentObjectPage'; const F = c.fragment;
  const add = (id, entry) => ext.add(id, { app: 'billing', kind: 'fragment', group: 'list', ...entry });
  const page = (id, entry) => add(id, { group: 'object', ...entry });

  add('viewMoney', {
    name: 'Money coming in', point: 'views.paths with template', affects: 'Billing documents, tab',
    text: 'Open invoices stacked by the week they are due, with the running total below. What is overdue stands in front.',
    files: [c.manifest(LIST, { views: { paths: [{ key: 'Money', label: 'Money coming in', template: F('MoneyIn') }] } }), c.xml('MoneyIn', `
<own:WeekStacks
    id="moneyIn"
    items="{path: '/BillingDocument', filters: [{path: 'InvoiceClearingStatus', operator: 'NE', value1: 'C'}]}"
    day="{NetDueDate}"
    amount="{TotalNetAmount}"
    itemPress=".extension.${c.NS}.controller.BillingList.onInvoicePress" />`, c.OWN)],
    docs: [c.views],
  });
  add('colAgeing', {
    name: 'Column with the time to pay', point: 'LineItem / columns', affects: 'Billing documents, table',
    text: 'From the billing date to the due date, with today on the line. Red is the part after the due date.',
    files: [c.manifest(LIST, { controlConfiguration: { [c.line]: { columns: { Ageing: { header: 'Time to pay', width: '11rem', importance: 'High', template: F('Ageing'), properties: ['BillingDocumentDate', 'NetDueDate', 'InvoiceClearingStatus'], position: { placement: 'After', anchor: 'DataField::InvoiceClearingStatus' } } } } } }),
      c.xml('Ageing', `
<own:AgeLine
    from="{BillingDocumentDate}"
    due="{NetDueDate}"
    paid="{= \${InvoiceClearingStatus} === 'C' }" />`, c.OWN)],
    docs: [c.columns],
  });
  add('actRemind', {
    kind: 'controller', name: 'Payment reminder', point: 'LineItem / actions', affects: 'Billing documents, list and page',
    text: 'Writes the message from the invoice and lets you change it. With several invoices chosen, one follows the other.',
    files: [c.manifest(LIST, { controlConfiguration: { [c.line]: { actions: { sendReminder: { text: 'Send reminder', press: `${c.NS}.Reminder.open`, enabled: `${c.NS}.Reminder.isEnabled`, requiresSelection: true } } } } }),
      c.module('Reminder', `
export function isEnabled(context: Context, selected: Context[]) {
    return selected.some((invoice) => invoice.getProperty("InvoiceClearingStatus") !== "C");
}

export async function open(this: ExtensionAPI, context: Context, selected: Context[]) {
    for (const invoice of selected) {
        const dialog = await this.loadFragment({
            id: "reminder", name: "${F('Reminder')}", initialBindingContext: invoice
        }) as Dialog;
        dialog.open();
        await this.whenClosed(dialog);
    }
}`, ['sap/ui/model/odata/v4/Context', 'sap/m/Dialog'])],
    docs: [c.actions],
  });
  page('hfAgeing', {
    name: 'Time to pay in the header', point: 'content.header.facets', affects: 'Billing document, header',
    text: 'The same own control as in the list, now in the header. Written once, used in two places.',
    files: [c.manifest(PAGE, { content: { header: { facets: { TimeToPay: { template: F('Ageing'), title: 'Time to pay', position: { placement: 'After', anchor: 'TotalNetAmount' } } } } } }), c.xml('Ageing', `
<own:AgeLine
    from="{BillingDocumentDate}"
    due="{NetDueDate}"
    paid="{= \${InvoiceClearingStatus} === 'C' }" />`, c.OWN)],
    docs: [c.doc('Extension points for header facets', 'extension-points-for-object-page-header-facets-61cf0ee')],
  });
  page('secPaper', {
    name: 'The invoice as the customer sees it', point: 'content.body.sections', affects: 'Billing document, section',
    text: 'The printed page inside the app, ready for the printer.',
    files: [c.manifest(PAGE, { content: { body: { sections: { Preview: { title: 'Invoice', template: F('InvoicePaper'), position: { placement: 'After', anchor: 'General' } } } } } }), c.xml('InvoicePaper', `
<VBox>
    <own:InvoicePaper id="paper" document="{BillingDocument}" items="{path: '_Item'}" />
    <Button text="Print" icon="sap-icon://print" press=".extension.${c.NS}.controller.BillingPage.onPrint" />
</VBox>`, c.OWN)],
    docs: [c.sections],
  });
  page('secAccount', {
    kind: 'setting', name: 'Customer account, a reuse component', point: 'sections with embeddedComponent', affects: 'Billing document, section',
    text: 'A component with its own model and code, built once and embedded in any app. The page only tells it which customer to show.',
    files: [c.manifest(PAGE, { content: { body: { sections: { Account: { title: 'Customer account', embeddedComponent: { name: 'corvane.reuse.account', settings: { customer: '{SoldToParty}' } }, position: { placement: 'After', anchor: 'ByMaterial' } } } } } }),
      c.app('sap.ui5 / dependencies', { components: { 'corvane.reuse.account': { lazy: true } } })],
    docs: [c.doc('Including reuse components on an object page', 'including-reuse-components-on-an-object-page-d869d7a')],
  });
  add('viewPayRun', {
    app: 'invoices', name: 'Payment run', point: 'views.paths with template', affects: 'Supplier invoices, tab',
    text: 'What has to be paid in which week. Invoices without a decision are hatched and not part of the total.',
    files: [c.manifest('SupplierInvoiceList', { views: { paths: [{ key: 'PayRun', label: 'Payment run', template: F('PaymentRun') }] } }), c.xml('PaymentRun', `
<own:WeekStacks
    id="paymentRun"
    items="{/SupplierInvoice}"
    day="{NetDueDate}"
    amount="{InvoiceGrossAmount}"
    held="{= !!\${PaymentBlockingReason} }" />`, c.OWN)],
    docs: [c.views],
  });
  page('secPosting', {
    app: 'invoices', name: 'What the invoice posts', point: 'content.body.sections', affects: 'Supplier invoice, section',
    text: 'The entries as T-accounts: the GR/IR clearing account, price differences and the supplier. A quantity that was billed but not received stays open on the clearing account.',
    files: [c.manifest('SupplierInvoiceObjectPage', { content: { body: { sections: { Posting: { title: 'What it posts', template: F('Posting'), position: { placement: 'After', anchor: 'Items' } } } } } }), c.xml('Posting', `
<own:TAccounts
    id="posting"
    entries="{path: '_JournalEntryItem', templateShareable: false}" />`, c.OWN)],
    docs: [c.sections],
    tryIt: 'Compare 5105600924 (price) with 5105600929 (quantity).',
  });
})();
