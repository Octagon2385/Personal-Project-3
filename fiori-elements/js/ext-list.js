// Extensions of the list reports.
(() => {
  'use strict';
  const { ext, sample: c } = window.FE;
  const add = (id, entry) => ext.add(id, { group: 'list', kind: 'fragment', app: 'sales', ...entry });
  const SO = 'SalesOrderList'; const PO = 'PurchaseOrderList';
  const F = c.fragment;

  add('kpi', {
    name: 'Key figures in the page title', point: 'keyPerformanceIndicators', affects: 'Sales orders, title',
    text: 'Open value, missing pieces and credit blocks next to the title. Press one to filter the list.',
    files: [c.manifest(SO, { keyPerformanceIndicators: { openValue: { template: F('KpiOpenValue') }, missing: { template: F('KpiMissing') }, blocked: { template: F('KpiBlocked') } } }),
      c.xml('KpiMissing', `
<macros:KPITag
    id="kpiMissing"
    text="Pieces missing"
    number="{kpi>/missing}"
    status="Error"
    showIcon="true"
    press=".extension.${c.NS}.controller.SalesOrderList.onMissingPress" />`, c.MACROS),
      c.ext('ListReport', 'SalesOrderList', { methods: `
onMissingPress() {
    const api = this.base.getExtensionAPI();
    void api.setFilterValues("AvailabilityStatus", "EQ", "Missing");
}` })],
    docs: [c.doc('Creating key performance indicators', 'creating-key-performance-indicators-8874399'), c.doc('The KPITag building block', 'the-kpitag-building-block-a256bff')],
    tryIt: 'Press “Pieces missing”. The list shows only the orders behind the number.',
  });
  add('lrHeader', {
    name: 'Two-week outlook in the header', point: 'content.header.customHeader', affects: 'Sales orders, header',
    text: 'Goods that arrive and orders that are due, day by day. When the header is collapsed, one line of text takes its place.',
    files: [c.manifest(SO, { content: { header: { customHeader: { expandedHeaderFragment: F('Outlook'), collapsedHeaderFragment: F('OutlookLine') } } } }),
      c.xml('Outlook', `
<VBox width="100%">
    <Title text="The next two weeks" level="H3" />
    <own:Outlook
        id="outlook"
        days="{outlook>/days}"
        dayPress=".extension.${c.NS}.controller.SalesOrderList.onDayPress" />
</VBox>`, c.OWN),
      c.xml('OutlookLine', '<ObjectStatus title="Due this week" text="{outlook>/dueThisWeek}" />')],
    docs: [c.doc('Extension point for the list report header', 'extension-point-for-list-report-page-header-1ab83e6')],
  });
  add('filterValue', {
    name: 'Filter with a slider', point: 'SelectionFields / filterFields', affects: 'Sales orders, filter bar',
    text: 'Keeps orders from a chosen net value upwards. The small bars show how many orders lie in each range.',
    files: [c.manifest(SO, { controlConfiguration: { [c.filters]: { filterFields: { TotalNetAmount: { label: 'Net value, at least', template: F('ValueFilter'), availability: 'Default', position: { placement: 'After', anchor: 'RequestedDeliveryDate' } } } } } }),
      c.xml('ValueFilter', `
<Slider
    id="valueFilter"
    core:require="{ Value: 'sap/fe/macros/filter/type/Value' }"
    min="0" max="100000" step="5000"
    value="{
        path: 'filterValues>',
        type: 'Value',
        formatOptions: { operator: 'GE' }
    }" />`)],
    docs: [c.doc('Adding custom fields to the filter bar', 'adding-custom-fields-to-the-filter-bar-5fb9f57')],
  });
  add('colPromise', {
    name: 'Column with requested and promised date', point: 'LineItem / columns', affects: 'Sales orders, table',
    text: 'Both dates on one line of days, with the gap in red when the promise is late. Annotations can only show them as two dates.',
    files: [c.manifest(SO, { controlConfiguration: { [c.line]: { columns: { PromiseLine: { header: 'Requested and promised', width: '14rem', importance: 'High', template: F('PromiseLine'), properties: ['RequestedDeliveryDate', 'PromisedDeliveryDate'], position: { placement: 'After', anchor: 'DataField::RequestedDeliveryDate' } } } } } }),
      c.xml('PromiseLine', `
<own:PromiseLine
    requested="{RequestedDeliveryDate}"
    promised="{PromisedDeliveryDate}"
    late="{WorkingDaysLate}" />`, c.OWN)],
    docs: [c.columns],
  });
  add('colStock', {
    app: 'stock', name: 'Column with stock against the reorder point', point: 'LineItem / columns', affects: 'Stock, table',
    text: 'What is on hand, how much of it is promised, what is on its way, and the reorder point as a mark.',
    files: [c.manifest('MaterialStockList', { controlConfiguration: { [c.line]: { columns: { StockBar: { header: 'Stock position', width: '16rem', importance: 'High', template: F('StockBar'), properties: ['MatlWrhsStkQtyInMatlBaseUnit', 'PromisedQuantity', 'ReorderThresholdQuantity'], position: { placement: 'After', anchor: 'DataField::Plant' } } } } } }),
      c.xml('StockBar', `
<mc:BulletMicroChart size="Responsive" targetValue="{ReorderThresholdQuantity}">
    <mc:actual>
        <mc:BulletMicroChartData
            value="{MatlWrhsStkQtyInMatlBaseUnit}"
            color="{= \${FreeQuantity} &lt; 0 ? 'Error' : 'Good' }" />
    </mc:actual>
</mc:BulletMicroChart>`, 'xmlns:mc="sap.suite.ui.microchart"')],
    docs: [c.columns],
  });
  add('actCheck', {
    name: 'Table action with its own dialog', point: 'LineItem / actions', affects: 'Sales orders, table toolbar',
    text: 'Check availability compares all selected orders at once. It needs at least one selected row.',
    files: [c.manifest(SO, { controlConfiguration: { [c.line]: { actions: { checkAvailability: { text: 'Check availability', press: `${c.NS}.CheckAvailability.open`, enabled: `${c.NS}.CheckAvailability.isEnabled`, position: { placement: 'After', anchor: 'DataFieldForAction::OrderService.nextStep' } } } } } }),
      c.module('CheckAvailability', `
export function isEnabled(_: Context, selected: Context[]) {
    return selected.length > 0;
}

export async function open(this: ExtensionAPI, _: Context, selected: Context[]) {
    const dialog = await this.loadFragment({
        id: "checkAvailability",
        name: "${F('CheckAvailability')}",
        initialBindingContext: selected[0]
    }) as Dialog;
    this.addDependent(dialog);
    dialog.open();
}`, ['sap/m/Dialog', 'sap/ui/model/odata/v4/Context'])],
    docs: [c.actions, c.doc('Enabling custom actions', 'enabling-actions-added-using-extension-points-dd78aca')],
    tryIt: 'Select two or three orders, then choose Check availability.',
  });
  add('actMenu', {
    kind: 'setting', name: 'Actions grouped in a menu', point: 'LineItem / actions with menu', affects: 'Sales orders, table toolbar',
    text: 'Puts the generated and the custom actions under one button, so the toolbar stays short.',
    files: [c.manifest(SO, { controlConfiguration: { [c.line]: { actions: { fulfil: { text: 'Fulfil', menu: ['DataFieldForAction::OrderService.nextStep', 'DataFieldForAction::OrderService.releaseCreditBlock', 'checkAvailability'] } } } } })],
    docs: [c.doc('Actions', 'actions-cbf16c5')],
  });
  add('toolbarDays', {
    name: 'Switch in the table toolbar', point: 'LineItem / actions with template', affects: 'Sales orders, table toolbar',
    text: 'A control instead of a button. It shows dates as calendar days or as days from today.',
    files: [c.manifest(SO, { controlConfiguration: { [c.line]: { actions: { dateStyle: { template: F('DateStyle'), priority: 'Low', position: { placement: 'Before', anchor: 'StandardAction::Create' } } } } } }),
      c.xml('DateStyle', `
<SegmentedButton
    id="dateStyle"
    selectedKey="{view>/dateStyle}"
    selectionChange=".extension.${c.NS}.controller.SalesOrderList.onDateStyle">
    <items>
        <SegmentedButtonItem key="date" text="Dates" />
        <SegmentedButtonItem key="days" text="Days from today" />
    </items>
</SegmentedButton>`)],
    docs: [c.doc('Adding custom content to the table toolbar', 'adding-custom-content-to-the-table-toolbar-c452fa6')],
  });
  add('massEdit', {
    name: 'Own field in the mass edit dialog', point: 'enableMassEdit / customFragment', affects: 'Sales orders, Edit for several rows',
    text: 'The dialog changes the requested date of several orders. The added checkbox leaves out orders that must arrive complete.',
    files: [c.manifest(SO, { controlConfiguration: { [c.line]: { tableSettings: { enableMassEdit: { visibleFields: 'RequestedDeliveryDate', customFragment: F('MassEdit') } } } } }),
      c.xml('MassEdit', `
<form:FormContainer>
    <form:formElements>
        <form:FormElement label="Complete deliveries">
            <form:fields>
                <CheckBox id="skipComplete" text="Leave these orders as they are" selected="true" />
            </form:fields>
        </form:FormElement>
    </form:formElements>
</form:FormContainer>`, 'xmlns:form="sap.ui.layout.form"'),
      c.ext('ListReport', 'SalesOrderList', { overrides: `
editFlow: {
    customMassEditSave: async function (this: SalesOrderList, parameters) {
        const contexts = parameters.aContexts.filter(
            (context) => !context.getProperty("CompleteDeliveryIsDefined")
        );
        await this.base.editFlow.invokeAction("OrderService.changeRequestedDate", {
            contexts,
            parameterValues: parameters.oUpdateData
        });
    }
}` })],
    docs: [c.doc('Custom fields in the mass edit dialog', 'adding-custom-input-fields-to-the-mass-edit-dialog-fd26fee'), c.doc('Enabling mass edit', 'enabling-editing-using-a-dialog-mass-edit-965ef5b')],
    tryIt: 'Select open orders and choose Edit in the toolbar.',
  });
  add('viewBoard', {
    name: 'Board of orders by stage', point: 'views.paths with template', affects: 'Sales orders, tab',
    text: 'Orders as cards, from open to billed. Drag a card to the next column, or use its button, to take the next step.',
    files: [c.manifest(SO, { views: { showCounts: true, paths: [{ key: 'All', annotationPath: 'com.sap.vocabularies.UI.v1.SelectionVariant#All' }, { key: 'Board', label: 'Board', template: F('Board') }] } }),
      c.xml('Board', `
<HBox id="board" items="{board>/stages}">
    <List
        headerText="{board>name}"
        items="{path: 'board>orders', templateShareable: false}">
        <dragDropConfig>
            <dnd:DragDropInfo
                sourceAggregation="items"
                targetAggregation="items"
                drop=".extension.${c.NS}.controller.SalesOrderList.onDrop" />
        </dragDropConfig>
        <CustomListItem press="${c.NS}.Board.open" type="Active">
            <own:OrderCard order="{board>}" />
        </CustomListItem>
    </List>
</HBox>`, `xmlns:dnd="sap.ui.core.dnd" ${c.OWN}`)],
    docs: [c.views], tryIt: 'Move 1000478 from Open to Picking.',
  });
  add('viewMap', {
    name: 'Map of plants and customers', point: 'views.paths with template', affects: 'Sales orders, tab',
    text: 'Where the orders go and which plant they leave from. The filters of the list also apply here.',
    files: [c.manifest(SO, { views: { paths: [{ key: 'Map', label: 'Map', template: F('SupplyMap') }] } }),
      c.xml('SupplyMap', `
<own:SupplyMap
    id="supplyMap"
    plants="{/Plant}"
    orders="{/SalesOrder}"
    orderPress="${c.NS}.SupplyMap.open" />`, c.OWN)],
    docs: [c.views],
  });
  add('viewCalendar', {
    app: 'purchases', name: 'Receiving calendar', point: 'views.paths with template', affects: 'Purchase orders, tab',
    text: 'What arrives on which day, by plant. Late deliveries are marked, with a line back to the day they were due.',
    files: [c.manifest(PO, { views: { paths: [{ key: 'All', annotationPath: 'com.sap.vocabularies.UI.v1.SelectionVariant#All' }, { key: 'Calendar', label: 'Receiving calendar', template: F('ReceivingCalendar') }] } }),
      c.xml('ReceivingCalendar', `
<PlanningCalendar
    id="receivingCalendar"
    startDate="{calendar>/start}"
    rows="{calendar>/plants}"
    appointmentSelect="${c.NS}.ReceivingCalendar.open">
    <PlanningCalendarRow
        title="{calendar>name}"
        appointments="{path: 'calendar>deliveries', templateShareable: false}">
        <unified:CalendarAppointment
            startDate="{calendar>from}" endDate="{calendar>to}"
            title="{calendar>supplier}" type="{calendar>type}" />
    </PlanningCalendarRow>
</PlanningCalendar>`, 'xmlns:unified="sap.ui.unified"')],
    docs: [c.views],
  });
  add('viewSpend', {
    app: 'purchases', name: 'Chart and table on one tab', point: 'views.paths with building blocks', affects: 'Purchase orders, tab',
    text: 'A generated tab holds a chart or a table. This one places two building blocks together and lets the chart filter the table.',
    files: [c.manifest(PO, { views: { paths: [{ key: 'Spend', label: 'Spend', template: F('Spend') }] } }),
      c.xml('Spend', `
<VBox>
    <macros:Chart
        id="spendChart"
        contextPath="/PurchaseOrder"
        metaPath="@com.sap.vocabularies.UI.v1.Chart#Spend"
        selectionMode="Multiple"
        selectionChange="${c.NS}.Spend.onSelect" />
    <macros:Table
        id="spendTable"
        contextPath="/PurchaseOrder"
        metaPath="@com.sap.vocabularies.UI.v1.LineItem"
        readOnly="true" />
</VBox>`, c.MACROS)],
    docs: [c.views, c.doc('The Chart building block', 'the-chart-building-block-52d065a'), c.doc('The Table building block', 'the-table-building-block-3801656')],
    tryIt: 'Press a bar. The table below keeps only that supplier.',
  });
  add('globalDesk', {
    kind: 'controller', name: 'Button that opens an own page', point: 'content.header.actions', affects: 'Sales orders, title',
    text: 'A global action needs no selected row. This one goes to the Shortage desk.',
    files: [c.manifest(SO, { content: { header: { actions: { shortageDesk: { text: 'Shortage desk', press: `.extension.${c.NS}.controller.SalesOrderList.openShortageDesk` } } } } }),
      c.ext('ListReport', 'SalesOrderList', { methods: `
openShortageDesk() {
    void this.base.getExtensionAPI().getRouting().navigateToRoute("ShortageDesk");
}` })],
    docs: [c.actions, c.api('sap.fe.core.controllerextensions.Routing')],
  });
  add('msgStrip', {
    app: 'invoices', kind: 'controller', name: 'Message above the table', point: 'extensionAPI.setCustomMessage', affects: 'Supplier invoices and billing documents, list',
    text: 'Says how much was billed too much in total, with a link that filters the list to those invoices. The billing documents have one about overdue money.',
    files: [c.hookup('ListReport', 'SupplierInvoiceList'), c.ext('ListReport', 'SupplierInvoiceList', { overrides: `
onAfterRendering: function (this: SupplierInvoiceList) {
    const total = this.getView().getModel("match")?.getProperty("/over");
    this.base.getExtensionAPI().setCustomMessage({
        message: \`\${total} EUR billed too much. Decide before the next payment run.\`,
        type: "Warning"
    }, "All");
}` })],
    docs: [c.doc('Adding a custom message strip', 'adding-a-custom-message-strip-to-list-report-page-analytical-list-page-and-object-page-0fdbefb'), c.api('sap.fe.templates.ListReport.ExtensionAPI')],
  });
})();
