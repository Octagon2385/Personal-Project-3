// Extensions of the object pages.
(() => {
  'use strict';
  const { ext, sample: c } = window.FE;
  const add = (id, entry) => ext.add(id, { group: 'object', kind: 'fragment', app: 'sales', ...entry });
  const SO = 'SalesOrderObjectPage'; const PO = 'PurchaseOrderObjectPage'; const INV = 'SupplierInvoiceObjectPage';
  const F = c.fragment;

  add('hfCredit', {
    name: 'Credit gauge in the header', point: 'content.header.facets', affects: 'Sales order, header',
    text: 'Credit used by this customer against the limit, with the share of this order marked. A data point can show the number, not the part that belongs to the order.',
    files: [c.manifest(SO, { content: { header: { facets: { CreditGauge: { template: F('CreditGauge'), title: 'Credit', position: { placement: 'After', anchor: 'AvailabilityStatus' }, flexSettings: { designtime: 'not-adaptable-visibility' } } } } } }),
      c.xml('CreditGauge', `
<VBox binding="{_SoldToParty}">
    <own:CreditGauge
        limit="{CreditLimitAmount}"
        used="{CreditExposureAmount}"
        order="{TotalNetAmount}" />
</VBox>`, c.OWN)],
    docs: [c.doc('Extension points for header facets', 'extension-points-for-object-page-header-facets-61cf0ee')],
  });
  add('opSource', {
    kind: 'controller', name: 'Solve the shortage, a dialog', point: 'content.header.actions', affects: 'Sales order 1000482, header',
    text: 'Compares every way to get the missing pieces and shows date and cost while you choose. Generated dialogs only ask for parameters.',
    files: [c.manifest(SO, { content: { header: { actions: { solveShortage: { text: 'Solve shortage', press: `.extension.${c.NS}.controller.SalesOrderPage.solveShortage`, visible: '{= %{MissingQuantity} > 0 }', position: { placement: 'Before', anchor: 'DataFieldForAction::OrderService.nextStep' } } } } } }),
      c.ext('ObjectPage', 'SalesOrderPage', { imports: ['sap/m/Dialog'], methods: `
async solveShortage() {
    const api = this.base.getExtensionAPI();
    const dialog = await api.loadFragment({
        id: "sourcing",
        name: "${F('Sourcing')}",
        controller: this
    }) as Dialog;
    api.addDependent(dialog);
    dialog.open();
}

async onConfirmPlan() {
    const api = this.base.getExtensionAPI();
    await api.getEditFlow().invokeAction("OrderService.applySourcingPlan", {
        contexts: api.getBindingContext(),
        parameterValues: this.getPicks(),
        skipParameterDialog: true
    });
}` })],
    docs: [c.actions, c.api('sap.fe.core.controllerextensions.EditFlow')],
    tryIt: 'Press Solve shortage, then “Cheapest on time”.',
  });
  add('opPromise', {
    name: 'Own content in the header toolbar', point: 'content.header.actions with template', affects: 'Sales order, title',
    text: 'Any control can sit between the header actions. This one says whether the customer gets the goods on time.',
    files: [c.manifest(SO, { content: { header: { actions: { promise: { template: F('Promise'), position: { placement: 'Before', anchor: 'fe::StandardAction::Edit' } } } } } }),
      c.xml('Promise', `
<HBox alignItems="Center" class="sapUiTinyMarginEnd">
    <layoutData>
        <OverflowToolbarLayoutData priority="Low" />
    </layoutData>
    <ObjectStatus
        text="{PromiseText}"
        state="{= \${WorkingDaysLate} > 0 ? 'Error' : 'Success' }"
        inverted="true" />
</HBox>`)],
    docs: [c.doc('Adding custom content to the header toolbar', 'adding-custom-content-to-the-header-toolbar-of-the-object-page-3bde79d')],
  });
  add('secFlow', {
    name: 'Document flow section', point: 'content.body.sections', affects: 'Sales order, section',
    text: 'Every document from order to payment as a graph: sales on one lane, purchasing on the other. Press one to open it.',
    files: [c.manifest(SO, { content: { body: { sections: { DocumentFlow: { title: 'Document flow', template: F('DocumentFlow'), position: { placement: 'After', anchor: 'Items' } } } } } }),
      c.xml('DocumentFlow', `
<graph:Graph
    id="documentFlow"
    orientation="LeftRight"
    nodes="{flow>/nodes}"
    lines="{flow>/lines}">
    <graph:nodes>
        <graph:Node
            key="{flow>key}" title="{flow>type}" description="{flow>id}"
            status="{flow>status}" group="{flow>area}"
            press="${c.NS}.DocumentFlow.open" />
    </graph:nodes>
    <graph:lines>
        <graph:Line from="{flow>from}" to="{flow>to}" />
    </graph:lines>
</graph:Graph>`, 'xmlns:graph="sap.suite.ui.commons.networkgraph"')],
    docs: [c.sections],
  });
  add('subTimeline', {
    name: 'Promise timeline inside a generated section', point: 'sections.Schedule.subSections', affects: 'Sales order, Delivery',
    text: 'A subsection in the generated section Delivery. It shows each step on a line of days, from the sources to the customer.',
    files: [c.manifest(SO, { content: { body: { sections: { Schedule: { subSections: { promiseTimeline: { title: 'Promise timeline', template: F('PromiseTimeline'), position: { placement: 'Before', anchor: 'Deliveries' } } } } } } } }),
      c.xml('PromiseTimeline', `
<own:PromiseTimeline
    requested="{RequestedDeliveryDate}"
    promised="{PromisedDeliveryDate}"
    steps="{path: '_ScheduleStep', parameters: {\$orderby: 'StartDate'}}" />`, c.OWN)],
    docs: [c.doc('Extension points for subsections', 'extension-points-for-subsections-on-the-object-page-ce8d468')],
  });
  add('fldFee', {
    name: 'Own field in a generated form', point: 'FieldGroup#Delivery / fields', affects: 'Sales order, General information',
    text: 'Late fee as a result, not as a number to look up. It follows the date and the quantities while you edit.',
    files: [c.manifest(SO, { controlConfiguration: { [c.group('Delivery')]: { fields: { lateFee: { label: 'If nothing changes', template: F('LateFee'), position: { placement: 'After', anchor: 'DataField::RequestedDeliveryDate' } } } } } }),
      c.xml('LateFee', `
<ObjectStatus
    id="lateFee"
    text="{LateFeeText}"
    icon="{= \${WorkingDaysLate} > 0 ? 'sap-icon://alert' : 'sap-icon://sys-enter-2' }"
    state="{= \${WorkingDaysLate} > 0 ? 'Error' : 'Success' }" />`)],
    docs: [c.doc('Extension points for forms', 'extension-points-for-forms-on-the-object-page-4e49753')],
  });
  add('frmContact', {
    kind: 'controller', name: 'Action inside a form', point: 'FieldGroup#Customer / actions', affects: 'Sales order, General information',
    text: 'Write to customer opens a message that is already filled in with the promised date.',
    files: [c.manifest(SO, { controlConfiguration: { [c.group('Customer')]: { actions: { writeToCustomer: { text: 'Write to customer', press: `${c.NS}.CustomerMessage.open`, visible: true, enabled: true, inline: true } } } } }),
      c.module('CustomerMessage', `
export async function open(this: ExtensionAPI) {
    const dialog = await this.loadFragment({
        id: "customerMessage",
        name: "${F('CustomerMessage')}"
    }) as Dialog;
    this.addDependent(dialog);
    dialog.open();
}`, ['sap/m/Dialog'])],
    docs: [c.actions],
  });
  add('colAvail', {
    name: 'Availability bar in the items', point: '_Item/LineItem / columns', affects: 'Sales order, Items',
    text: 'How much of each item is in stock, on its way and missing. It is drawn again when you change a quantity.',
    files: [c.manifest(SO, { controlConfiguration: { [`_Item/${c.line}`]: { columns: { Availability: { header: 'Availability', width: '14rem', importance: 'High', template: F('ItemAvailability'), properties: ['ConfdDelivQtyInOrderQtyUnit', 'RequestedQuantity', 'PlannedQuantity'], position: { placement: 'After', anchor: 'DataField::RequestedQuantity' } } } } } }),
      c.xml('ItemAvailability', `
<own:AvailabilityBar
    requested="{RequestedQuantity}"
    confirmed="{ConfdDelivQtyInOrderQtyUnit}"
    planned="{PlannedQuantity}" />`, c.OWN)],
    docs: [c.columns],
  });
  add('sideTerms', {
    name: 'Side content next to the items', point: 'sections.Items.sideContent', affects: 'Sales order, Items',
    text: 'Dynamic side content stays hidden until someone asks for it. The button Delivery terms in the table toolbar shows it.',
    files: [c.manifest(SO, { controlConfiguration: { [`_Item/${c.line}`]: { actions: { deliveryTerms: { text: 'Delivery terms', press: `${c.NS}.DeliveryTerms.toggle` } } } }, content: { body: { sections: { Items: { sideContent: { template: F('DeliveryTerms'), equalSplit: false } } } } } }),
      c.module('DeliveryTerms', `
export function toggle(this: ExtensionAPI) {
    this.showSideContent("Items");
}`),
      c.xml('DeliveryTerms', `
<List items="{_DeliveryTerm}">
    <StandardListItem title="{DeliveryTermText}" wrapping="true" />
</List>`)],
    docs: [c.doc('Adding dynamic side content to sections', 'adding-dynamic-side-content-to-object-page-sections-8e01a46')],
  });
  add('hfApproval', {
    app: 'purchases', name: 'Header facet with its own edit version', point: 'facets with templateEdit', affects: 'Purchase order, header',
    text: 'Shows the value against the approval limit. While you edit, another fragment shows what the order would need after saving.',
    files: [c.manifest(PO, { content: { header: { facets: { Approval: { title: 'Approval', template: F('Approval'), templateEdit: F('ApprovalEdit'), position: { placement: 'After', anchor: 'TotalNetAmount' } } } } } }),
      c.xml('ApprovalEdit', `
<own:ApprovalMeter
    value="{TotalNetAmount}"
    limit="{settings>/approvalLimit}"
    text="{= \${TotalNetAmount} > \${settings>/approvalLimit}
        ? 'Will need approval' : 'No approval needed' }" />`, c.OWN)],
    docs: [c.doc('Extension points for header facets', 'extension-points-for-object-page-header-facets-61cf0ee')],
    tryIt: 'Open 4500017712, press Edit and lower a quantity until the value is under the limit.',
  });
  add('colReceived', {
    app: 'purchases', name: 'Received quantity as a bar', point: '_PurchaseOrderItem/LineItem / columns', affects: 'Purchase order, Items',
    text: 'Ordered against received for each item.',
    files: [c.manifest(PO, { controlConfiguration: { [`_PurchaseOrderItem/${c.line}`]: { columns: { Received: { header: 'Received', width: '12rem', template: F('ReceivedBar'), properties: ['GoodsReceiptQuantity', 'OrderQuantity'], position: { placement: 'After', anchor: 'DataField::OrderQuantity' } } } } } }),
      c.xml('ReceivedBar', `
<ProgressIndicator
    percentValue="{= \${GoodsReceiptQuantity} / \${OrderQuantity} * 100 }"
    displayValue="{GoodsReceiptQuantity} of {OrderQuantity}"
    state="{= \${GoodsReceiptQuantity} === \${OrderQuantity} ? 'Success' : 'None' }" />`)],
    docs: [c.columns],
  });
  add('opReceive', {
    app: 'purchases', kind: 'controller', name: 'Goods receipt per item', point: 'EditFlow.securedExecution', affects: 'Purchase order, header',
    text: 'Asks for the quantity of each item and shows the stock before and after. Without it, the generated action posts everything that is still open.',
    files: [c.manifest(PO, { content: { header: { actions: { goodsReceipt: { text: 'Post goods receipt', press: `.extension.${c.NS}.controller.PurchaseOrderPage.postGoodsReceipt`, visible: '{= %{OpenQuantity} > 0 }' } } } } }),
      c.ext('ObjectPage', 'PurchaseOrderPage', { methods: `
async onPostConfirmed() {
    const editFlow = this.base.getExtensionAPI().getEditFlow();
    await editFlow.securedExecution(() => this.createMaterialDocument(), {
        busy: { set: true, check: true },
        updatesDocument: true
    });
}

private async createMaterialDocument() {
    const model = this.base.getExtensionAPI().getModel() as ODataModel;
    const receipt = model.bindContext("/postGoodsReceipt(...)");
    receipt.setParameter("PurchaseOrder", this.purchaseOrder);
    receipt.setParameter("Items", this.quantities);
    await receipt.invoke();
}`, imports: ['sap/ui/model/odata/v4/ODataModel'] })],
    docs: [c.api('sap.fe.core.controllerextensions.EditFlow'), c.actions], since: '1.90',
    tryIt: 'Open 4500017695 and post the last 40 filter kits. The invoice that failed now matches.',
  });
  add('secWaiting', {
    app: 'purchases', name: 'Section with data from another app', point: 'content.body.sections', affects: 'Purchase order, section',
    text: 'Sales orders that wait for these materials. A buyer sees who is hit when a delivery slips.',
    files: [c.manifest(PO, { content: { body: { sections: { Waiting: { title: 'Who is waiting', template: F('Waiting'), position: { placement: 'After', anchor: 'Items' } } } } } }),
      c.xml('Waiting', `
<macros:Table
    id="waitingOrders"
    contextPath="/PurchaseOrder/_DependentSalesOrder"
    metaPath="@com.sap.vocabularies.UI.v1.LineItem#Waiting"
    readOnly="true" />`, c.MACROS)],
    docs: [c.sections, c.doc('The Table building block', 'the-table-building-block-3801656')],
  });
  add('secSupplier', {
    app: 'purchases', name: 'One section with two subsections', point: 'sections with subSections', affects: 'Purchase order, section',
    text: 'How reliable the supplier is compared with the others, and what was ordered there before.',
    files: [c.manifest(PO, { content: { body: { sections: { SupplierRecord: { title: 'Supplier record', position: { placement: 'After', anchor: 'GoodsReceipts' }, subSections: { onTime: { title: 'Delivered on time', template: F('OnTime') }, earlier: { title: 'Orders with this supplier', template: F('EarlierOrders'), position: { placement: 'After', anchor: 'onTime' } } } } } } } }),
      c.xml('OnTime', `
<mc:ComparisonMicroChart scale="%" minValue="0" maxValue="100" size="Responsive">
    <mc:data>
        <mc:ComparisonMicroChartData
            title="{supplier>name}" value="{supplier>onTimeRate}" />
    </mc:data>
</mc:ComparisonMicroChart>`, 'xmlns:mc="sap.suite.ui.microchart"')],
    docs: [c.sections],
  });
  add('secMatch', {
    app: 'invoices', name: 'Three-way match section', point: 'content.body.sections', affects: 'Supplier invoice, section',
    text: 'Purchase order, goods receipt and invoice side by side, line by line. The number that breaks the match stands out, with its cost.',
    files: [c.manifest(INV, { content: { body: { sections: { ThreeWayMatch: { title: 'Three-way match', template: F('ThreeWayMatch'), position: { placement: 'Before', anchor: 'Items' } } } } } }),
      c.xml('ThreeWayMatch', `
<own:ThreeWayMatch
    id="threeWayMatch"
    items="{path: '_SupplierInvoiceItemPurOrdRef', templateShareable: false}">
    <own:MatchItem
        ordered="{OrderQuantity}" received="{GoodsReceiptQuantity}"
        billed="{QuantityInPurchaseOrderUnit}"
        orderPrice="{NetPriceAmount}" billPrice="{InvoicePriceAmount}" />
</own:ThreeWayMatch>`, c.OWN)],
    docs: [c.sections],
  });
  add('secHistory', {
    name: 'History section', point: 'content.body.sections', affects: 'Sales orders, purchase orders, invoices',
    text: 'What happened to this document. Whatever you do in the app is added to it.',
    files: [c.manifest(SO, { content: { body: { sections: { History: { title: 'History', template: F('History') } } } } }),
      c.xml('History', `
<suite:Timeline
    id="history"
    showHeaderBar="false"
    content="{path: '_ChangeLog', sorter: {path: 'ChangedAt', descending: true}}">
    <suite:TimelineItem
        dateTime="{ChangedAt}" title="{Title}"
        text="{Description}" userName="{ChangedBy}" />
</suite:Timeline>`, 'xmlns:suite="sap.suite.ui.commons"')],
    docs: [c.sections],
  });
  add('footCheck', {
    kind: 'controller', name: 'Action in the footer while editing', point: 'content.footer.actions', affects: 'Sales order, edit mode',
    text: 'Check order tests stock, date and credit for the draft, without saving it.',
    files: [c.manifest(SO, { content: { footer: { actions: { checkOrder: { text: 'Check order', press: `.extension.${c.NS}.controller.SalesOrderPage.checkOrder`, visible: '{= ${ui>/isEditable} === true }' } } } } }),
      c.ext('ObjectPage', 'SalesOrderPage', { methods: `
async checkOrder() {
    const api = this.base.getExtensionAPI();
    await api.getEditFlow().invokeAction("OrderService.checkOrder", {
        contexts: api.getBindingContext()
    });
}` })],
    docs: [c.actions],
  });
})();
