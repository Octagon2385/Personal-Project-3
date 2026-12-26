// Extensions of the outbound deliveries.
(() => {
  'use strict';
  const { ext, sample: c } = window.FE;
  const LIST = 'OutboundDeliveryList'; const PAGE = 'OutboundDeliveryObjectPage'; const F = c.fragment;
  const add = (id, entry) => ext.add(id, { app: 'deliveries', kind: 'fragment', group: 'list', ...entry });
  const page = (id, entry) => add(id, { group: 'object', ...entry });
  const section = (key, title, name, position) => c.manifest(PAGE, { content: { body: { sections: { [key]: { title, template: F(name), position } } } } });

  add('dockBoard', {
    name: 'Dock board in the header', point: 'content.header.customHeader', affects: 'Deliveries, header',
    text: 'The next five working days as docks, with the trucks that have to leave. The colour in each box rises with what has been picked.',
    files: [c.manifest(LIST, { content: { header: { customHeader: { expandedHeaderFragment: F('DockBoard'), collapsedHeaderFragment: F('DockLine') } } } }),
      c.xml('DockBoard', `
<VBox width="100%">
    <Title text="What has to leave" level="H3" />
    <own:DockBoard
        id="dockBoard"
        days="{dock>/days}"
        deliveryPress=".extension.${c.NS}.controller.DeliveryList.onDeliveryPress" />
</VBox>`, c.OWN), c.xml('DockLine', '<Text text="{dock>/summary}" />')],
    docs: [c.doc('Extension point for the list report header', 'extension-point-for-list-report-page-header-1ab83e6')],
    tryIt: 'Press a truck to open its delivery, pick something, and come back.',
  });
  add('colLoad', {
    name: 'Column with the load', point: 'LineItem / columns', affects: 'Deliveries, table',
    text: 'One block for each item, as wide as it is heavy and filled as far as it is picked. A micro chart has one measure, this has two.',
    files: [c.manifest(LIST, { controlConfiguration: { [c.line]: { columns: { LoadBar: { header: 'Load', width: '10rem', importance: 'High', template: F('LoadBar'), properties: ['HeaderGrossWeight'], position: { placement: 'After', anchor: 'DataFieldForAnnotation::DataPoint::PickingProgress' } } } } } }),
      c.xml('LoadBar', `
<own:LoadBar
    items="{path: '_Item', templateShareable: false}"
    weight="{HeaderGrossWeight}" />`, c.OWN)],
    docs: [c.columns],
  });
  add('actPickTogether', {
    kind: 'controller', name: 'Pick several deliveries together', point: 'LineItem / actions', affects: 'Deliveries, table toolbar',
    text: 'Adds up what the chosen deliveries need and sorts it by plant and material, so one walk is enough. A generated action treats each row alone.',
    files: [c.manifest(LIST, { controlConfiguration: { [c.line]: { actions: { pickTogether: { text: 'Pick together', press: `${c.NS}.PickTogether.open`, enabled: `${c.NS}.PickTogether.isEnabled`, requiresSelection: true, position: { placement: 'After', anchor: 'DataFieldForAction::OrderService.postGoodsIssue' } } } } } }),
      c.module('PickTogether', `
export function isEnabled(context: Context, selected: Context[]) {
    return selected.length > 1;
}

export async function open(this: ExtensionAPI, context: Context, selected: Context[]) {
    const dialog = await this.loadFragment({
        id: "pickTogether",
        name: "${F('PickTogether')}",
        contextPath: "/OutboundDelivery"
    }) as Dialog;
    dialog.setModel(new JSONModel(await sumByMaterial(selected)), "walk");
    dialog.open();
}`, ['sap/ui/model/odata/v4/Context', 'sap/ui/model/json/JSONModel', 'sap/m/Dialog'])],
    docs: [c.actions, c.doc('The ExtensionAPI', 'using-the-extensionapi-bd2994b')],
    tryIt: 'Select deliveries 80002074 and 80002075, then press Pick together.',
  });
  add('viewTracking', {
    name: 'On the road', point: 'views.paths with template', affects: 'Deliveries, tab',
    text: 'Every delivery that has not arrived, as a line from the plant to the customer with the truck on it.',
    files: [c.manifest(LIST, { views: { paths: [{ key: 'Tracking', label: 'On the road', template: F('Tracking') }] } }),
      c.xml('Tracking', `
<List id="tracking" items="{path: '/OutboundDelivery', parameters: {$filter: 'TransportProgress lt 1'}}">
    <CustomListItem type="Navigation" press=".extension.${c.NS}.controller.DeliveryList.onDeliveryPress">
        <own:TripLine
            from="{_ShippingPlant/PlantName}"
            to="{_ShipToParty/CityName}"
            progress="{TransportProgress}" />
    </CustomListItem>
</List>`, c.OWN)],
    docs: [c.views],
  });
  page('opPick', {
    kind: 'controller', name: 'Picking screen', point: 'content.header.actions', affects: 'Delivery, header',
    text: 'Pieces are counted with large buttons, for a tablet in the warehouse. Without it, the generated action confirms everything at once.',
    files: [c.manifest(PAGE, { content: { header: { actions: { pick: { text: 'Pick', press: `.extension.${c.NS}.controller.DeliveryPage.onPick`, visible: "{= %{OverallPickingStatus} !== 'C' }" } } } } }),
      c.ext('ObjectPage', 'DeliveryPage', { imports: ['sap/m/Dialog'], methods: `
async onPick() {
    const api = this.base.getExtensionAPI();
    const dialog = await api.loadFragment({ id: "pick", name: "${F('Pick')}", controller: this }) as Dialog;
    api.addDependent(dialog);
    dialog.open();
}

async onSavePicked() {
    const api = this.base.getExtensionAPI();
    await api.getEditFlow().invokeAction("OrderService.confirmPicking", {
        contexts: api.getBindingContext(),
        parameterValues: this.getPicked(),
        skipParameterDialog: true
    });
}` })],
    docs: [c.actions, c.doc('The ExtensionAPI', 'using-the-extensionapi-bd2994b')],
  });
  page('secLoad', {
    name: 'Load plan', point: 'content.body.sections', affects: 'Delivery, section',
    text: 'The truck from above, with a block for every piece. Outlined blocks are still on the shelf.',
    files: [section('LoadPlan', 'Load plan', 'LoadPlan', { placement: 'After', anchor: 'Items' }), c.xml('LoadPlan', `
<own:LoadPlan
    id="loadPlan"
    items="{path: '_Item', sorter: {path: '_Material/GrossWeight', descending: true}}" />`, c.OWN)],
    docs: [c.sections],
  });
  page('secRoute', {
    name: 'Route on a map', point: 'content.body.sections', affects: 'Delivery, section',
    text: 'From the plant to the customer. While the truck is on the road, the map shows how far it has come.',
    files: [section('Route', 'Route', 'Route', { placement: 'After', anchor: 'LoadPlan' }), c.xml('Route', `
<own:RouteMap
    id="route"
    from="{_ShippingPlant/PlantName}"
    to="{_ShipToParty/CustomerName}"
    progress="{TransportProgress}" />`, c.OWN)],
    docs: [c.sections],
    tryIt: 'Open 80002073: that truck is on its way.',
  });
  page('fldDoor', {
    name: 'A field that is always editable', point: 'FieldGroup#Shipment / fields', affects: 'Delivery, Shipping',
    text: 'The loading door can be set at any time, without Edit and Save. Good for one value that changes often.',
    files: [c.manifest(PAGE, { controlConfiguration: { [c.group('Shipment')]: { fields: { door: { label: 'Loading door', template: F('LoadingDoor'), position: { placement: 'After', anchor: 'DataField::ShippingPlant' } } } } } }),
      c.xml('LoadingDoor', `
<macros:AlwaysEditableField
    id="loadingDoor"
    metaPath="LoadingDoor"
    value="{dock>/door}" />`, c.MACROS)],
    docs: [c.doc('The AlwaysEditableField building block', 'the-alwayseditablefield-building-block-67add6d'), c.doc('Extension points for forms', 'extension-points-for-forms-on-the-object-page-4e49753')],
  });
  page('secNote', {
    name: 'Note with formatted text', point: 'content.body.sections', affects: 'Delivery, section',
    text: 'An editor with bold, italic and lists. Annotations offer a text field with several lines, but no formatting.',
    files: [section('DriverNote', 'Note for the driver', 'DriverNote', { placement: 'After', anchor: 'General' }), c.xml('DriverNote', `
<macros:RichTextEditor
    id="driverNote"
    value="{note>/html}" />`, c.MACROS)],
    docs: [c.doc('The RichTextEditor building block', 'the-richtexteditor-building-block-7bd2767'), c.sections],
  });
  add('guardIssue', {
    group: 'logic', kind: 'controller', name: 'Question before the goods issue', point: 'editFlow.onBeforeExecuteAction', affects: 'Deliveries and sales orders',
    text: 'Counts what is not picked yet and offers to confirm it. Without it, the service only sends an error.',
    files: [c.hookup('ObjectPage', 'DeliveryPage'), c.ext('ObjectPage', 'DeliveryPage', { overrides: `
editFlow: {
    onBeforeExecuteAction: async function (this: DeliveryPage, action: string) {
        if (action !== "OrderService.postGoodsIssue") {
            return;
        }
        const open = await this.countUnpicked();
        if (open > 0 && !(await this.askToConfirm(open))) {
            return Promise.reject();
        }
    }
}` })],
    docs: [c.hooks],
    tryIt: 'Press Post goods issue while pieces are still missing from the truck.',
  });
})();
