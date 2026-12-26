// What X-ray says about the home page: which parts come with SAP, which need own code, and how each one is made.
(() => {
  'use strict';
  const FE = window.FE;
  const c = FE.sample;

  const GUIDE = 'https://help.sap.com/doc/289ec1eb1a9b4efab8cb1bf60f6f8e03/202210.latest/en-US/bde12a271f0647e799b338574cda0808.pdf';
  const guide = (page, label) => ({ label: `Launchpad guide, page ${page}: ${label}`, url: `${GUIDE}#page=${page}` });
  const community = (label, path) => ({ label, url: `https://community.sap.com/t5/${path}` });
  const learning = (label, path) => ({ label, url: `https://learning.sap.com/courses/${path}` });
  const MY_HOME = community('Enabling My Home for SAP S/4HANA', 'technology-blog-posts-by-sap/sap-fiori-for-sap-s-4hana-empowering-your-homepage-enabling-my-home-for-sap/ba-p/13672904');
  const NEWS = community('What\u2019s new in SAP S/4HANA 2025', 'technology-blog-posts-by-sap/sap-user-experience-update-what-s-new-for-sap-s-4hana-2025-private-cloud/ba-p/14257694');
  const CARDS = c.doc('Cards for the Insights section of My Home', 'creating-cards-for-the-insights-cards-section-of-my-home-in-sap-s-4hana-cloud-public-edit-9b13559');
  const file = (name, path, value) => ({ name, lang: 'json', path, code: FE.json(value) });

  // The dynamic tile of Supplier Invoices, once as a setting and once as the answer of a service.
  const counting = () => {
    const def = FE.defs.invoices; const [field, value] = def.tabs[1].where; const { n, unit, say, crit } = FE.tiles.data('invoices');
    return [
      file('manifest.json', 'sap.app / crossNavigation / inbounds', { 'SupplierInvoice-manage': {
        semanticObject: 'SupplierInvoice', action: 'manage', title: def.title, icon: 'sap-icon://compare',
        indicatorDataSource: { dataSource: 'mainService', path: `${def.entity}/$count?$filter=${field} eq '${value}'`, refresh: 300 },
        signature: { parameters: {}, additionalParameters: 'allowed' },
      } }),
      file('Response', 'What a service of your own may return, to change more than the number', { title: def.title, icon: 'sap-icon://compare', number: n, numberUnit: unit, numberState: { 1: 'Negative', 2: 'Critical', 3: 'Positive' }[crit], info: say }),
    ];
  };
  const OWN_TILE = [{
    name: 'Component.ts', lang: 'ts', own: true,
    code: `import UIComponent from "sap/ui/core/UIComponent";
import GenericTile from "sap/m/GenericTile";
import TileContent from "sap/m/TileContent";
import { FrameType } from "sap/m/library";
import PieceDots from "corvane/tiles/control/PieceDots";

/** @namespace corvane.tiles.shortage */
export default class Component extends UIComponent {
    static metadata = {
        manifest: "json",
        interfaces: ["sap.ui.core.IAsyncContentCreation"]
    };

    createContent() {
        // The launchpad hands its functions to the tile.
        const { chip } = this.getComponentData() as TileData;
        chip.refresh.attachRefresh(() => this.getModel()?.refresh());

        return new GenericTile({
            header: "{i18n>title}",
            url: "#ShortageDesk-display",
            frameType: FrameType.TwoByOne,
            tileContent: new TileContent({
                content: new PieceDots({
                    needed: "{NeededQuantity}",
                    missing: "{MissingQuantity}"
                })
            })
        });
    }
}`,
  }, {
    name: 'chip.xml', lang: 'xml', own: true,
    code: `<?xml version="1.0" encoding="UTF-8"?>
<chip xmlns="http://schemas.sap.com/sapui2/services/Chip/1">
    <implementation>
        <sapui5>
            <basePath>./</basePath>
            <componentName virtualNamespace="true">corvane.tiles.shortage</componentName>
        </sapui5>
    </implementation>
    <appearance>
        <title>Pieces missing for an order</title>
    </appearance>
    <contracts>
        <consume id="refresh"/>
    </contracts>
</chip>`,
  }];
  const axis = (type, uid, values) => ({ type, uid, values });
  const OWN_CARD = [{ own: true, ...file('card.json', 'The card, as handed to showCardPreview', {
    'sap.app': { id: 'user.corvane.twoweeks', type: 'card' },
    'sap.insights': { parentAppId: 'corvane.o2d', cardType: 'RT', versions: { ui5: '1.153.0' } },
    'sap.card': {
      type: 'Analytical',
      data: { request: { url: '/odata/v4/order/NextTwoWeeks' }, path: '/value' },
      header: { title: 'The next two weeks' },
      content: {
        chartType: 'Column',
        dimensions: [{ name: 'Day', value: '{Day}' }],
        measures: [{ name: 'Orders due', value: '{OrdersDue}' }, { name: 'Deliveries', value: '{DeliveriesArriving}' }],
        feeds: [axis('Dimension', 'categoryAxis', ['Day']), axis('Measure', 'valueAxis', ['Orders due', 'Deliveries'])],
      },
    },
  }) }];

  const PARTS = {
    'std:greeting': { title: 'Greeting', sub: 'SAP My Home', text: 'My Home starts with a greeting. SAP added it with SAP S/4HANA 2025.', docs: [NEWS] },
    'std:todos': {
      title: 'To-Dos', sub: 'SAP My Home', text: 'The top of My Home. It collects open tasks and situations from all apps, so nobody has to open one app after the other to look for them. An administrator has to switch My Home on first.',
      here: 'SAP shows the tasks first. Here the situations come first, because they cost money.', docs: [MY_HOME, NEWS],
    },
    'std:situation': {
      title: 'Situation', sub: 'SAP Situation Handling', text: 'SAP watches the documents and warns the right people when something goes wrong. The card leads to the document.',
      how: ['Open the app Manage Situation Types and copy a template.', 'Set the conditions that trigger the warning.', 'Choose who gets it: a team, or the people a rule finds.', 'If no template fits, set up your own case in Manage Situation Types \u2013 Extended.'],
      here: 'After a card has opened its document, the button that helps lights up. Only the demo does that.',
      docs: [learning('Deploying Situation Handling', 'purchasing-in-sap-s-4hana/deploying-situation-handling'), community('Setting up your own case', 'enterprise-resource-planning-blog-posts-by-sap/custom-situation-cases-configure-a-simple-use-case-4-6/ba-p/13531008')],
    },
    'std:task': {
      title: 'Task', sub: 'SAP workflow', text: 'Work that waits for a decision. An approval can be answered right on the card.',
      how: ['Open the app Manage Workflows for Purchase Orders and create a workflow.', 'Set which orders it is for and who approves them.', 'Supplier invoices have an app of their own for this.'],
      here: 'In the order itself, Approve first asks whether the budget was checked. That question is own code of the purchase order app, so the card doesn\u2019t ask it.',
      chips: ['ext:onBeforeAction'], docs: [learning('Defining workflows in procurement', 'detailing-intelligent-procurement/defining-workflows-in-sourcing-and-procurement_a17030df-33b7-4c0e-a8c6-31ec490618e9'), NEWS],
    },
    'std:section': {
      title: 'Section', sub: 'Launchpad page', text: 'A launchpad page is made of sections, and a section holds the tiles. Pages belong to a space, and roles decide who sees which space.',
      how: ['Create the page in Manage Launchpad Pages, add sections and put apps into them.', 'Add the page to a space in Manage Launchpad Spaces.', 'Assign the space to a role.'],
      here: 'In SAP, My Home and a page of tiles are two pages. Here they share one.',
      docs: [guide(278, 'Manage Launchpad Pages'), guide(291, 'Manage Launchpad Spaces')],
    },
    'std:kpi': {
      title: 'KPI tile', sub: 'SAP Smart Business', text: 'A number on the left and a small chart on the right. Here the chart shows the customers or suppliers with the biggest share of that number.',
      how: ['Create a KPI, based on a CDS view.', 'Create an evaluation for it, with filters and limits.', 'In Configure KPI Tiles, choose Dual Tile and the comparison chart.'],
      docs: [{ label: 'Configure KPI Tiles', url: 'https://help.sap.com/saphelp_ssb/helpdata/en/81/22805554edb75de10000000a423f68/content.htm' }, guide(106, 'Tile types')],
    },
    'std:count': {
      title: 'Dynamic tile', sub: 'Live number', text: 'A normal tile that asks a service for its number. A setting in the app is enough for a count. To change the text or the colour too, the service has to return them.', files: counting,
      docs: [{ label: 'The manifest of an app', url: 'https://github.com/SAP-docs/sapui5/blob/main/docs/04_Essentials/manifest-descriptor-for-applications-components-and-libraries-be0cf40.md' }, guide(158, 'Dynamic Tiles'), guide(160, 'Response Values for Dynamic Tiles')],
    },
    'own:tile': {
      title: 'Custom tile', sub: 'Own tile type', text: 'No SAP tile shows single pieces as dots, or free and missing stock in one bar. An own tile type can. SAP calls it a mini UI5 app: a component that draws one tile and loads its own data.',
      how: ['Build the component. SAP recommends sap.m.GenericTile for the tile itself.', 'Describe it in chip.xml, with the launchpad functions it uses.', 'Register it in the tile catalogue on the server.', 'Implement the BAdI /UI2/BADI_FDM_CUST_TILE, so the launchpad tools know it.'],
      files: () => OWN_TILE, docs: [guide(578, 'Custom Tiles and Tile Types'), guide(598, 'Adding a tile type to the catalogue'), c.api('sap.m.GenericTile')],
    },
    'std:insight': {
      title: 'Insights card', sub: 'Made by the user', text: 'Users make such cards themselves. Above the table of an app they choose Add Card to Insights, and My Home shows the table as a card. Columns with own code are left out. The button comes with My Home, and this setting removes it.',
      files: () => [c.manifest(FE.defs.sales.list, { controlConfiguration: { [c.line]: { tableSettings: { enableAddCardToInsights: false } } } })],
      here: 'The tables in this demo don\u2019t have the button.', docs: [CARDS],
    },
    'own:outlook': {
      title: 'Custom card', sub: 'Own card for Insights', text: 'No table holds sales orders and purchase orders together, so no user can make this card from one. An app can offer it: own code describes the card and passes it to SAP\u2019s card service, which SAP still calls experimental.',
      files: () => OWN_CARD, here: 'From this file SAP would draw a plain column chart. The picture on this page is an own drawing.', docs: [c.api('sap.insights.CardHelperService'), CARDS],
    },
  };

  FE.homeParts = {
    info: (id) => { const { files, ...part } = PARTS[id]; return { chips: [], ...part, files: files ? files() : [] }; },
    title: (id) => PARTS[id]?.title,
    // What looks different in a real launchpad, for the end of the list of parts.
    notes: [
      { head: 'My Home and the tiles are two pages.', text: 'Users switch between them in the menu at the top. The demo shows both at once.' },
      { head: 'X-ray and Extensions aren\u2019t SAP buttons.', text: 'A launchpad plug-in can add up to three buttons to the bar at the top.', doc: guide(73, 'Customizing the Shell Bar') },
    ],
  };
})();
