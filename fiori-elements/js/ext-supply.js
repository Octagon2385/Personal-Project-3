// Extensions of stock, purchase requisitions and purchase orders.
(() => {
  'use strict';
  const { ext, sample: c } = window.FE;
  const F = c.fragment;
  const add = (id, entry) => ext.add(id, { app: 'stock', kind: 'fragment', group: 'list', ...entry });
  const page = (id, entry) => add(id, { group: 'object', ...entry });
  const STOCK = 'MaterialStockObjectPage'; const REQ = 'PurchaseRequisitionObjectPage';
  const section = (target, key, title, name, position) => c.manifest(target, { content: { body: { sections: { [key]: { title, template: F(name), position } } } } });

  add('viewMatrix', {
    name: 'All plants at a glance', point: 'views.paths with template', affects: 'Stock, tab',
    text: 'Materials down, plants across. The deeper the colour, the further the free stock is above the reorder point.',
    files: [c.manifest('MaterialStockList', { views: { paths: [{ key: 'Matrix', label: 'All plants at a glance', template: F('StockMatrix') }] } }), c.xml('StockMatrix', `
<own:HeatMap
    id="stockMatrix"
    items="{/MaterialStock}"
    row="{Material}"
    column="{Plant}"
    value="{FreeQuantity}"
    state="{StockStatusCriticality}" />`, c.OWN)],
    docs: [c.views],
  });
  add('actRequest', {
    kind: 'controller', name: 'Request more, with a proposal', point: 'LineItem / actions', affects: 'Stock, list and page',
    text: 'Reads the lowest stock of the next weeks and proposes how much is needed and when. It is off for machines, because Corvane makes those itself.',
    files: [c.manifest('MaterialStockList', { controlConfiguration: { [c.line]: { actions: { requestStock: { text: 'Request more', press: `${c.NS}.RequestStock.open`, enabled: `${c.NS}.RequestStock.isEnabled`, requiresSelection: true } } } } }),
      c.module('RequestStock', `
export function isEnabled(context: Context, selected: Context[]) {
    return selected.length === 1 && selected[0].getProperty("ProcurementType") === "F";
}

export async function open(this: ExtensionAPI, context: Context, selected: Context[]) {
    const { quantity, day } = await propose(selected[0]);
    await this.getEditFlow().invokeAction("StockService.createRequisition", {
        contexts: selected[0],
        parameterValues: [
            { name: "RequestedQuantity", value: quantity },
            { name: "DeliveryDate", value: day }
        ]
    });
}`, ['sap/ui/model/odata/v4/Context'])],
    docs: [c.actions, c.api('sap.fe.core.controllerextensions.EditFlow')],
    tryIt: 'Open the rotary pump in Aldermoor and press Request more.',
  });
  page('secProjection', {
    name: 'Stock over time', point: 'content.body.sections', affects: 'Stock, section',
    text: 'Stock day by day, with the reorder point as a dashed line. Move the slider to read a day and what moves on it.',
    files: [section(STOCK, 'Projection', 'Stock over time', 'Projection', { placement: 'Before', anchor: 'Requirements' }), c.xml('Projection', `
<own:StockProjection
    id="projection"
    start="{MatlWrhsStkQtyInMatlBaseUnit}"
    limit="{ReorderThresholdQuantity}"
    moves="{path: '_SupplyDemandItem', sorter: {path: 'MRPElementDate'}}" />`, c.OWN)],
    docs: [c.sections],
    tryIt: 'Move the slider to 20 October, the day the grinders for Larkspur have to leave.',
  });
  page('secElsewhere', {
    name: 'The other plants', point: 'content.body.sections', affects: 'Stock, section',
    text: 'The same material in every plant on one scale, and how much could be moved without falling below the reorder point.',
    files: [section(STOCK, 'Elsewhere', 'The other plants', 'Elsewhere', { placement: 'After', anchor: 'Requirements' }), c.xml('Elsewhere', `
<List items="{path: '_SameMaterial', templateShareable: false}">
    <CustomListItem>
        <own:StockBar
            onHand="{MatlWrhsStkQtyInMatlBaseUnit}"
            promised="{PromisedQuantity}"
            reorderPoint="{ReorderThresholdQuantity}" />
    </CustomListItem>
</List>`, c.OWN)],
    docs: [c.sections],
  });
  add('viewNeeds', {
    app: 'requisitions', name: 'When to order', point: 'views.paths with template', affects: 'Purchase requisitions, tab',
    text: 'Counts back from the day the goods are needed by the time the supplier took for the last order. What should have been ordered already comes first.',
    files: [c.manifest('PurchaseRequisitionList', { views: { paths: [{ key: 'Needs', label: 'When to order', template: F('Needs') }] } }), c.xml('Needs', `
<own:OrderByLines
    id="needs"
    items="{path: '/PurchaseRequisitionItem', filters: [{path: 'ProcessingStatus', operator: 'EQ', value1: 'N'}]}"
    needed="{DeliveryDate}"
    leadTime="{PlannedDeliveryDurationInDays}" />`, c.OWN)],
    docs: [c.views],
  });
  add('colSource', {
    app: 'requisitions', name: 'Suggested source', point: 'LineItem / columns', affects: 'Purchase requisitions, table',
    text: 'The supplier with the lowest price, and how often they deliver on time.',
    files: [c.manifest('PurchaseRequisitionList', { controlConfiguration: { [c.line]: { columns: { SuggestedSource: { header: 'Suggested source', width: '13rem', importance: 'High', template: F('SuggestedSource'), position: { placement: 'After', anchor: 'DataField::DeliveryDate' } } } } } }), c.xml('SuggestedSource', `
<ObjectIdentifier
    title="{_BestSource/SupplierName}"
    text="{_BestSource/NetPriceAmount}, {_BestSource/OnTimeRate}% on time" />`)],
    docs: [c.columns],
  });
  page('secSources', {
    app: 'requisitions', name: 'Sources of supply, side by side', point: 'content.body.sections', affects: 'Purchase requisition, section',
    text: 'Price, rating and arrival of each supplier on a card, with a button that orders there. Switched off, the generated table takes its place.',
    files: [section(REQ, 'Sources', 'Sources of supply', 'Sources', { placement: 'Before', anchor: 'General' }), c.xml('Sources', `
<f:GridList id="sources" items="{path: '_SourceOfSupply', templateShareable: false}">
    <f:GridListItem>
        <VBox class="sapUiSmallMargin">
            <Title text="{_Supplier/SupplierName}" />
            <RatingIndicator value="{SupplierRating}" editable="false" />
            <Button text="Order here" press=".extension.${c.NS}.controller.RequisitionPage.onOrder" />
        </VBox>
    </f:GridListItem>
</f:GridList>`, 'xmlns:f="sap.f"')],
    docs: [c.sections],
  });
  page('hfOrderBy', {
    app: 'requisitions', name: 'Last day to order', point: 'content.header.facets', affects: 'Purchase requisition, header',
    text: 'The date that matters for a buyer. It is calculated from the last order, so there is no field for it.',
    files: [c.manifest(REQ, { content: { header: { facets: { OrderBy: { template: F('OrderBy'), title: 'Order by', position: { placement: 'After', anchor: 'DeliveryDate' } } } } } }), c.xml('OrderBy', `
<ObjectNumber
    number="{LatestOrderDate}"
    state="{= \${DaysToOrder} &lt; 0 ? 'Error' : 'None' }" />`)],
    docs: [c.doc('Extension points for header facets', 'extension-points-for-object-page-header-facets-61cf0ee')],
  });
  page('opChase', {
    app: 'purchases', kind: 'controller', name: 'Ask for an earlier date', point: 'FieldGroup#DeliveryDates / actions', affects: 'Purchase order, General information',
    text: 'Only there when the supplier is late. The message names both dates and the pieces that are still open.',
    files: [c.manifest('PurchaseOrderObjectPage', { controlConfiguration: { [c.group('DeliveryDates')]: { actions: { chase: { text: 'Ask for an earlier date', press: `${c.NS}.Chase.open`, visible: '{= %{WorkingDaysLate} > 1 }', inline: true } } } } }),
      c.module('Chase', `
export async function open(this: ExtensionAPI) {
    const dialog = await this.loadFragment({
        id: "chase",
        name: "${F('SupplierMessage')}"
    }) as Dialog;
    this.addDependent(dialog);
    dialog.open();
}`, ['sap/m/Dialog'])],
    docs: [c.actions],
  });
})();
