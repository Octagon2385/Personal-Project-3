// Extensions that change behaviour, pages and layout.
(() => {
  'use strict';
  const { ext, sample: c } = window.FE;
  const logic = (id, entry) => ext.add(id, { group: 'logic', kind: 'controller', app: 'sales', ...entry });
  const page = (id, entry) => ext.add(id, { group: 'page', kind: 'setting', app: 'sales', ...entry });
  const flow = c.api('sap.fe.core.controllerextensions.EditFlow');

  logic('onBeforeSave', {
    name: 'Ask before saving a problem', point: 'editFlow.onBeforeSave', affects: 'Sales order, Save',
    text: 'If pieces are missing or the credit limit is passed, the app asks first. Rejecting the promise keeps the user in edit mode.',
    files: [c.hookup('ObjectPage', 'SalesOrderPage'), c.ext('ObjectPage', 'SalesOrderPage', { imports: ['sap/m/MessageBox'], overrides: `
editFlow: {
    onBeforeSave: function (parameters) {
        const order = parameters.context.getObject();
        if (!order.MissingQuantity && !order.CreditOverrunAmount) {
            return Promise.resolve();
        }
        return new Promise<void>((resolve, reject) => {
            MessageBox.warning(order.CheckText, {
                title: "Save this order?",
                actions: ["Save anyway", MessageBox.Action.CANCEL],
                onClose: (action) => action === "Save anyway" ? resolve() : reject()
            });
        });
    }
}` })],
    docs: [c.hooks, flow], tryIt: 'Press Save. The grinders are still missing, so the app asks first.',
  });
  logic('onBeforeAction', {
    app: 'purchases', name: 'A last check before approving', point: 'editFlow.onBeforeExecuteAction', affects: 'Purchase order, Approve',
    text: 'After the user presses Approve and before the request is sent, own code asks for a confirmation that the budget was checked.', since: '1.153',
    files: [c.hookup('ObjectPage', 'PurchaseOrderPage'), c.ext('ObjectPage', 'PurchaseOrderPage', { overrides: `
editFlow: {
    onBeforeExecuteAction: async function (this: PurchaseOrderPage, parameters) {
        if (parameters?.actionName !== "PurchaseService.approve") {
            return;
        }
        const confirmed = await this.askForBudgetCheck(parameters.contexts);
        if (!confirmed) {
            MessageToast.show("Nothing was approved");
            throw new Error("cancelled"); // the action is not sent
        }
    }
}`, imports: ['sap/m/MessageToast'] })],
    docs: [flow, c.doc('Extending standard and custom actions', 'extending-standard-annotation-based-and-custom-actions-17ab7f9')],
    tryIt: 'Press Approve on 4500017712.',
  });
  logic('rowNav', {
    app: 'purchases', name: 'Send the user to where the work is', point: 'routing.onBeforeNavigation', affects: 'Purchase orders, open a row',
    text: 'Opening a purchase order whose invoice failed the match offers that invoice instead. Returning true stops the normal navigation.', since: '1.86',
    files: [c.hookup('ListReport', 'PurchaseOrderList'), c.ext('ListReport', 'PurchaseOrderList', { overrides: `
routing: {
    onBeforeNavigation: async function (this: PurchaseOrderList, info) {
        const invoice = info.bindingContext.getProperty("FailedSupplierInvoice");
        if (!invoice || !(await this.askForInvoice(invoice))) {
            return false; // carry on as usual
        }
        await this.base.getExtensionAPI().getRouting().navigateToRoute(
            "SupplierInvoiceObjectPage", { key: invoice }
        );
        return true;
    }
}` })],
    docs: [c.doc('Replacing standard navigation in a table', 'replacing-standard-navigation-in-a-table-a12ad60'), c.api('sap.fe.core.controllerextensions.Routing')],
    tryIt: 'Open the marked row.',
  });
  logic('viewState', {
    name: 'Remember an own switch in the address', point: 'viewState.retrieveAdditionalStates', affects: 'Sales orders, address',
    text: 'The switch Days from today is an own control, so own code has to save its state. It then survives a reload and a shared link.',
    files: [c.hookup('ListReport', 'SalesOrderList'), c.ext('ListReport', 'SalesOrderList', { overrides: `
viewState: {
    retrieveAdditionalStates: function (this: SalesOrderList, states) {
        states.dateStyle = this.getView().getModel("view")?.getProperty("/dateStyle");
    },
    applyAdditionalStates: function (this: SalesOrderList, states) {
        if (states?.dateStyle) {
            (this.getView().getModel("view") as JSONModel)
                .setProperty("/dateStyle", states.dateStyle);
        }
    }
}`, methods: `
onDateStyle() {
    this.base.getExtensionAPI().updateAppState();
}`, imports: ['sap/ui/model/json/JSONModel'] })],
    docs: [c.doc('Custom state handling', 'custom-state-handling-for-extended-apps-89fa878'), c.api('sap.fe.core.controllerextensions.ViewState')],
    tryIt: 'Choose Days from today and reload the page.',
  });
  logic('opMessage', {
    name: 'Message on the object page', point: 'extensionAPI.showMessages', affects: 'All object pages, under the title',
    text: 'When the page has its data, own code checks the document and shows the problem between title and header.',
    files: [c.hookup('ObjectPage', 'SalesOrderPage'), c.ext('ObjectPage', 'SalesOrderPage', { imports: ['sap/ui/core/message/Message', 'sap/ui/core/message/MessageType'], overrides: `
routing: {
    onAfterBinding: async function (this: SalesOrderPage, context) {
        const api = this.base.getExtensionAPI();
        const order = await context.requestObject();
        if (!order.MissingQuantity) {
            api.hideMessage();
            return;
        }
        api.showMessages([new Message({
            message: order.CheckText,
            type: MessageType.Error
        })]);
    }
}` })],
    docs: [c.doc('Adding a custom message strip', 'adding-a-custom-message-strip-to-list-report-page-analytical-list-page-and-object-page-0fdbefb'), c.api('sap.fe.templates.ObjectPage.ExtensionAPI')],
  });
  logic('watchDate', {
    name: 'React when a value changes', point: 'extensionAPI.watchProperty', affects: 'Sales order, edit mode',
    text: 'Own code watches the requested date. As soon as it changes, a message says what the new date does to the late fee.',
    files: [c.hookup('ObjectPage', 'SalesOrderPage'), c.ext('ObjectPage', 'SalesOrderPage', { imports: ['sap/m/MessageToast'], overrides: `
onInit: function (this: SalesOrderPage) {
    this.base.getExtensionAPI().watchProperty(
        "RequestedDeliveryDate",
        (newValue, oldValue, isInitial, context) => {
            if (!isInitial) {
                MessageToast.show(context.getProperty("LateFeeText"));
            }
        }
    );
}` })],
    docs: [c.doc('Reacting when properties are updated', 'extension-point-for-reacting-when-properties-are-updated-in-the-back-end-ee31761')],
    tryIt: 'Change the requested date in the form.',
  });
  logic('share', {
    name: 'A useful subject line when sharing', point: 'share.adaptShareMetadata', affects: 'Object pages, Share',
    text: 'Send email then starts with the document, the customer and the state instead of the page title.', since: '1.93',
    files: [c.hookup('ObjectPage', 'SalesOrderPage'), c.ext('ObjectPage', 'SalesOrderPage', { overrides: `
share: {
    adaptShareMetadata: function (this: SalesOrderPage, metadata) {
        const order = this.getView().getBindingContext()?.getObject();
        metadata.email.title =
            \`\${order.SalesOrder}, \${order.SoldToPartyName}: \${order.CheckText}\`;
        return metadata;
    }
}` })],
    docs: [c.doc('The Share functionality', 'the-share-functionality-022bf0d'), c.api('sap.fe.core.controllerextensions.Share')],
  });
  logic('navTargets', {
    name: 'Extra link in a popover', point: 'intentBasedNavigation.adaptNavigationTargets', affects: 'Popover of every material',
    text: 'Press a material: its popover gets a link to the warehouse in Supply Live, the freestyle app.', since: '1.152',
    files: [c.hookup('ObjectPage', 'SalesOrderPage'), c.ext('ObjectPage', 'SalesOrderPage', { overrides: `
intentBasedNavigation: {
    adaptNavigationTargets: function (targets, info) {
        if (info.semanticObjects.includes("Material")) {
            targets.push({
                semanticObject: "SupplyLive",
                action: "display",
                text: "Show in Supply Live",
                initiallyVisible: true
            });
        }
    }
}` })],
    docs: [c.doc('Modifying navigation targets in link popovers', 'creating-an-extension-to-modify-navigation-targets-in-semantic-link-popovers-449d3b0'), c.api('sap.fe.core.controllerextensions.IntentBasedNavigation')],
  });
  logic('navContext', {
    name: 'Take the plant along when navigating', point: 'intentBasedNavigation.adaptNavigationContext', affects: 'Link from a material to Stock',
    text: 'The link Stock by plant opens the stock list with the material as a filter. Own code adds the plant of the order.', since: '1.86',
    files: [c.hookup('ObjectPage', 'SalesOrderPage'), c.ext('ObjectPage', 'SalesOrderPage', { overrides: `
intentBasedNavigation: {
    adaptNavigationContext: function (this: SalesOrderPage, selection, info) {
        if (info.semanticObject === "MaterialStock") {
            const plant = this.getView().getBindingContext()?.getProperty("ShippingPlant");
            selection.addSelectOption("Plant", "I", "EQ", plant);
        }
    }
}` })],
    docs: [c.doc('Modifying the navigation context', 'creating-an-extension-to-modify-properties-in-the-navigation-context-199a496'), c.api('sap.fe.core.controllerextensions.IntentBasedNavigation')],
    tryIt: 'Follow Stock by plant in the popover, and look at the filters.',
  });

  page('desk', {
    kind: 'page', name: 'Shortage desk, an own page', point: 'sap.fe.core.fpm', affects: 'A page of its own',
    text: 'The layout is written by hand. The filter, the table and the status on it still come from annotations, as building blocks.',
    files: [c.app('sap.ui5 / routing / targets', { ShortageDesk: { type: 'Component', id: 'ShortageDesk', name: 'sap.fe.core.fpm', options: { settings: { viewName: `${c.NS}.view.ShortageDesk`, contextPath: '/SalesOrder', navigation: { SalesOrder: { detail: { route: 'SalesOrderObjectPage' } } } } } } }),
      { name: 'ShortageDesk.view.xml', lang: 'xml', own: true, code: `<mvc:View
    xmlns="sap.m"
    xmlns:mvc="sap.ui.core.mvc"
    xmlns:macros="sap.fe.macros"
    xmlns:own="corvane.o2d.control"
    controllerName="${c.NS}.view.ShortageDesk">
    <macros:Page title="Shortage desk">
        <macros:FilterBar
            id="deskFilter"
            metaPath="@com.sap.vocabularies.UI.v1.SelectionFields#Desk"
            liveMode="true" />
        <macros:Table
            id="deskTable"
            metaPath="@com.sap.vocabularies.UI.v1.LineItem#Desk"
            filterBar="deskFilter"
            selectionMode="Single"
            selectionChange=".onOrderSelected" />
        <VBox id="deskDetail">
            <macros:Status metaPath="@com.sap.vocabularies.UI.v1.DataPoint#AvailabilityStatus" />
            <own:SourcingPlan
                id="plan"
                missing="{MissingQuantity}"
                sources="{_SupplySource}"
                confirm=".onConfirmPlan" />
        </VBox>
    </macros:Page>
</mvc:View>` },
      { name: 'ShortageDesk.controller.ts', lang: 'ts', own: true, code: `import PageController from "sap/fe/core/PageController";
import Table, { Table$SelectionChangeEvent } from "sap/fe/macros/Table";

/** @namespace ${c.NS}.view */
export default class ShortageDesk extends PageController {
    onOrderSelected(event: Table$SelectionChangeEvent) {
        const [context] = (event.getSource() as Table).getSelectedContexts();
        this.byId("deskDetail")?.setBindingContext(context);
    }
}` }],
    docs: [c.doc('Custom page', 'custom-page-0210497'), c.doc('Building blocks', 'building-blocks-24c1304'), c.doc('The FilterBar building block', 'the-filterbar-building-block-7838611')],
  });
  page('fcl', {
    name: 'Flexible column layout', point: 'sap.f.routing.Router', affects: 'Every list with a detail page',
    text: 'On a wide screen the list stays next to the open document. No code, only another root view and router.',
    files: [c.app('sap.ui5', { rootView: { viewName: 'sap.fe.core.rootView.Fcl', type: 'XML', async: true, id: 'appRootView' }, routing: { config: { routerClass: 'sap.f.routing.Router', flexibleColumnLayout: { defaultTwoColumnLayoutType: 'TwoColumnsMidExpanded', defaultThreeColumnLayoutType: 'ThreeColumnsMidExpanded' } } } })],
    docs: [c.doc('Enabling the flexible column layout', 'enabling-the-flexible-column-layout-e762257')],
  });
  page('inlineEdit', {
    name: 'Edit one field without edit mode', point: 'inlineEdit / enabledFields', affects: 'Sales order, Customer reference',
    text: 'A pencil next to the field changes just this value. The rest of the page stays as it is.', since: '1.136',
    files: [c.manifest('SalesOrderObjectPage', { inlineEdit: { enabledFields: ['PurchaseOrderByCustomer'] } })],
    docs: [c.doc('Inline edit', 'inline-edit-bb56175')],
  });
  page('texts', {
    name: 'Own words for standard texts', point: 'enhanceI18n', affects: 'Sales orders, empty list',
    text: 'Standard texts such as the one for an empty table can be replaced key by key.',
    files: [c.manifest('SalesOrderList', { enhanceI18n: 'i18n/salesOrderList.properties' }),
      { name: 'salesOrderList.properties', lang: 'props', own: true, code: 'T_TABLE_AND_CHART_NO_DATA_TEXT_WITH_FILTER=No sales order matches. Try fewer filters, or search by customer.' }],
    docs: [c.doc('Localization of UI texts', 'localization-of-ui-texts-b8cb649')],
  });
  ext.add('adaptUi', {
    group: 'user', kind: 'setting', app: 'sales', name: 'Adapt UI without code', point: 'flexEnabled', affects: 'Sections and header fields',
    text: 'Key users can rename, move and hide sections and header fields while the app runs. The changes are stored apart from the app.',
    files: [c.app('sap.ui5', { flexEnabled: true })],
    docs: [c.doc('Enabling an app for key user adaptation', 'enabling-an-app-for-key-user-adaptation-ccd45ba'), c.doc('Key user adaptation', 'extending-delivered-apps-with-key-user-adaptation-59bfd31')],
    tryIt: 'Use the small buttons next to each section title.',
  });
})();
