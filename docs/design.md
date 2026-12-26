# Design and plan

## Intent

A portfolio piece: the same SAP sales (SD) and purchasing (MM) work shown as an SAP Fiori elements app and as a freestyle UI5 app. It should impress on sight, and people who know SAP should find it believable.

## Story

Corvane Coffee Machines makes espresso machines and buys in the grinders it sells with them. Larkspur Hotels ordered 60 machines, 60 K64 grinders and 120 filter kits (sales order 1000482), wants them on Friday 22 October, and accepts one complete delivery only. 42 grinders are missing, and the purchase order that should bring them (4500017702) has slipped to 2 November.

The visitor can fix it: move stock from another plant, buy by air, buy from someone else, or mix them. The cheapest plan that is on time is 24 from Castelmar, 9 from Brindle Quay and 9 by air, for €1,134. Waiting costs €27,500 in late fees.

Smaller problems to find: a customer over its credit limit (1000476), a purchase order awaiting approval (4500017712), and two supplier invoices that fail the three-way match (5105600924 on price, 5105600929 on quantity).

## Approaches considered

| Approach | Trade-off |
|---|---|
| Plain HTML, CSS and JavaScript mockups (chosen) | Full design freedom and no setup, but not real UI5 code |
| Real SAPUI5 apps | Reusable code, but slower to build and harder to make striking |
| Adding to Personal Project 2 | Less setup, but its design and data belong to a port |

## Rules for every page

- Plain HTML, CSS and JavaScript with relative links and classic scripts. Pages must work from `file://` and from a GitHub Pages subfolder: no ES modules, no `fetch`, no CDN, no dependencies.
- All business data and rules come from `shared/supply.js`. Pages don't edit it, repeat its numbers or work out results it already provides.
- Sales is plum (`--sd`), purchasing is petrol (`--mm`), and the lamp colour (`--lamp`) means something needs attention. Colour is never the only signal.
- Exactly one element per page has `view-transition-name: door`.
- Both sites open a sales order from the address, such as `#1000482`.
- Works from 360 to 1920 pixels wide, with mouse, touch and keyboard, with reduced motion, and with text contrast of at least 4.5:1.
- No SAP logo and no SAP "72" font. Each page says it is a mockup, that the data is invented, and that it is not affiliated with SAP.
- It must not look like Personal Project 2: no sea charts, flags or split-line hero.

## Home page of the Fiori elements site

It follows My Home in SAP S/4HANA, so that people who know SAP find their way at once.

- From top to bottom: greeting, To-Dos, apps, Insights. The To-Dos take one row, and all eight app tiles fit on a laptop screen without scrolling.
- The tiles have the launchpad's own sizes. Their numbers change with what the visitor does.
- The number and the chart of a KPI tile show the same measure, as in SAP Smart Business.
- A To-Do opens the document with the problem and points at the button that solves it.
- X-ray marks what comes with SAP and what needs own code. Custom are the tiles for the shortage desk and the stock, and the card with the next two weeks.
- What the X-ray panel says about SAP has a source, linked in the panel. In SAP, My Home and the pages with tiles are separate; the panel says that the demo shows both at once.

## Apps of the Fiori elements site

The site teaches what a Fiori elements app can do, so no app may look like plain standard.

- Every list and every document page has extensions of its own, and each app shows something the others don't: the loading board for deliveries, chart and visual filters for billing documents, a tree and a heat map for stock, order-by dates for requisitions.
- Whatever an annotation can draw is drawn from an annotation. Own code is for the rest.
- Every generated part shows its CDS and XML in X-ray. The Annotations tab lists each term with one place where its code really contains it, and names the terms that aren't used.
- An annotation or extension point is only shown if SAP's documentation for OData V4 describes it.

## Parts

| Part | Files | Done when |
|---|---|---|
| Shared data | `shared/`, `tests/` | `node --test` passes |
| Main page | `index.html`, `main/` | Both doors work, and the order's journey plays, can be controlled, and has a still version |
| Fiori elements: Order to Delivery | `fiori-elements/` | Seven apps with lists and document pages, each with its own extensions, catalogues of extensions and annotations, X-ray mode, and the shortage can be solved |
| Freestyle: Supply Live | `freestyle/` | 3D warehouse and supply map, and the shortage can be solved by hand with the date and cost updating live |
| Integration | all | Checked together in a browser, then published |
