// The annotations this site uses: what each one does, and one place where its code can be seen.
// A place is an address, optionally with a tab, `visual` for the visual filters or `edit`, and the part to select there.
(() => {
  'use strict';
  const FE = window.FE;
  const { h, icon, ui } = FE;
  const VOC = 'https://github.com/SAP/odata-vocabularies/blob/main/vocabularies/';
  const OASIS = 'https://github.com/oasis-tcs/odata-vocabularies/blob/main/vocabularies/';

  const GROUPS = [
    ['The list', [
      ['UI.LineItem', 'The columns and buttons of a table.', 'sales', 'sales/LineItem'],
      ['UI.SelectionFields', 'The fields of the filter bar.', 'sales', 'sales/SelectionFields'],
      ['UI.SelectionVariant', 'A saved filter. Each tab is one.', 'sales', 'sales/SelectionVariant'],
      ['UI.PresentationVariant', 'How the table is sorted at the start.', 'sales', 'sales/LineItem'],
      ['UI.SelectionPresentationVariant', 'Filter, grouping and totals in one: the tab By supplier.', 'purchases:BySupplier', 'purchases/SelectionVariant'],
      ['UI.KPI', 'Key figures in the title, with a card.', 'billing', 'billing/KPI'],
      ['UI.Importance', 'Which columns stay when the screen is narrow.', 'sales', 'sales/col:AvailabilityStatus'],
      ['UI.HiddenFilter', 'Keeps a field out of the filters.', 'purchases', 'purchases/SelectionFields'],
      ['Hierarchy.RecursiveHierarchy', 'Turns a table into a tree.', 'stock:Tree', 'stock/Tree'],
      ['Aggregation.RecursiveHierarchy', 'Says which row is the parent of which.', 'stock:Tree', 'stock/Tree'],
    ]],
    ['The page of a document', [
      ['UI.HeaderInfo', 'Title, subtitle and picture.', '80002074', 'deliveries/HeaderInfo'],
      ['UI.HeaderFacets', 'What stands in the header.', '1000482', 'sales/HeaderFacets'],
      ['UI.Facets', 'The sections, in their order.', '1000482', 'sales/Facets'],
      ['UI.FieldGroup', 'A small form.', '80002073', 'deliveries/group:Shipment'],
      ['UI.Identification', 'The buttons in the title.', '1000482', 'sales/Identification'],
      ['UI.PartOfPreview', 'Hides details behind Show more.', '80002073', 'deliveries/more:ShipToContact'],
      ['UI.QuickViewFacets', 'The card behind a link.', 'sales', 'quick:customer'],
      ['Communication.Contact', 'A person with phone and email.', '80002073', 'deliveries/hf:ContactPerson'],
      ['Communication.Address', 'An address as a block of text.', '80002073', 'deliveries/hf:ShipToAddress'],
    ]],
    ['Charts and figures', [
      ['UI.Chart', 'A chart: eight small kinds, or a large one.', 'billing', 'billing/Chart'],
      ['UI.DataPoint', 'One figure, as a number, a bar or stars.', 'deliveries', 'deliveries/col:PickingProgress'],
      ['UI.Criticality', 'Colour and icon of a value.', 'sales', 'sales/LineItem'],
      ['UI.CriticalityCalculation', 'Works out the colour from limits.', 'billing', 'billing/col:CreditUse'],
      ['Analytics.AggregatedProperty', 'The sum a chart shows.', 'billing', 'billing/Chart'],
      ['Aggregation.ApplySupported', 'Says that the service can add up.', 'billing', 'billing/Chart'],
    ]],
    ['Buttons', [
      ['UI.DataFieldForAction', 'A button that calls an action of the service.', 'purchases', 'purchases/action:approve'],
      ['UI.DataFieldForActionGroup', 'Several actions behind one button.', 'deliveries', 'deliveries/actionGroup:Print'],
      ['UI.DataFieldForIntentBasedNavigation', 'A button that opens another app.', 'stock', 'stock/action:showRequisitions'],
      ['Determining', 'Part of UI.DataFieldForAction. Puts a button into the footer.', '5105600924', 'invoices/Determining'],
      ['UI.Emphasized', 'Makes the most important button stand out.', '80002074', 'deliveries/Identification'],
      ['UI.IsCopyAction', 'Marks the action that copies.', 'sales', 'sales/action:copyOrder'],
      ['Common.IsActionCritical', 'Asks before the action runs.', '90001484', 'billing/critical:cancelBillingDocument'],
      ['Core.OperationAvailable', 'When the action is offered.', 'purchases', 'purchases/action:approve'],
      ['UI.ParameterDefaultValue', 'Fills a field of the dialog.', 'billing', 'billing/action:postIncomingPayment'],
      ['Common.DefaultValuesFunction', 'Asks the service for the values to start with.', 'billing', 'billing/action:postIncomingPayment'],
      ['UI.ExcludeFromNavigationContext', 'Keeps a value out of the link to another app.', 'stock', 'stock/action:showRequisitions'],
    ]],
    ['One field', [
      ['Common.Label', 'The name of the field.', 'sales', 'sales/filter:SoldToParty'],
      ['Common.Text', 'The name that belongs to a number or key.', 'sales', 'sales/filter:SoldToParty'],
      ['UI.TextArrangement', 'Name, key or both.', 'sales', 'sales/filter:SoldToParty'],
      ['Common.ValueList', 'The value help, also as a visual filter.', 'billing:visual', 'billing/VisualFilter'],
      ['Common.ValueListWithFixedValues', 'A short list instead of a dialog.', 'sales', 'sales/filter:OverallSDProcessStatus'],
      ['UI.ConnectedFields', 'Two values with a sign between them.', '80002073', 'deliveries/child:Items'],
      ['UI.InputMask', 'Fixed places for typing, such as 1234-5678.', 'billing', 'billing/action:postIncomingPayment'],
      ['UI.Placeholder', 'The grey hint in an empty field.', 'billing', 'billing/action:postIncomingPayment'],
      ['UI.MultiLineText', 'A text with several lines.', '80002073', 'deliveries/more:ShipToContact'],
      ['UI.IsImageURL', 'Shows a picture instead of its address.', 'stock', 'stock/col:MaterialImage'],
      ['UI.DataFieldWithUrl', 'A link to another website.', '80002073', 'deliveries/group:Shipment'],
      ['Communication.IsEmailAddress', 'Makes an email address a link.', '80002073', 'deliveries/group:ShipToContact'],
      ['Communication.IsPhoneNumber', 'Makes a phone number a link.', '80002073', 'deliveries/group:ShipToContact'],
      ['Measures.ISOCurrency', 'The currency of an amount.', 'sales', 'sales/col:TotalNetAmount'],
      ['Measures.Unit', 'The unit of a quantity.', 'requisitions', 'requisitions/col:RequestedQuantity'],
      ['Common.SemanticObject', 'Offers the apps for this object.', '4500017712', 'purchases/group:DeliveryDates'],
      ['UI.Hidden', 'Needed by the page, but never shown.', 'sales', 'sales/LineItem'],
    ]],
    ['Changing data', [
      ['Common.DraftRoot', 'Keeps changes until you save.', '1000482:edit', 'sales/Draft'],
      ['Common.SideEffects', 'What to read again after a change.', '1000482:edit', 'sales/SideEffects'],
      ['Common.FieldControl', 'Which fields must be filled.', 'purchases', 'purchases/col:ScheduleLineDeliveryDate'],
      ['Core.Computed', 'A value nobody can type.', 'sales', 'sales/col:AvailabilityStatus'],
      ['Core.MediaType', 'The type of a file, for attachments.', '5105600924', 'invoices/child:Attachments'],
      ['Core.ContentDisposition', 'The file name of a download.', '5105600924', 'invoices/child:Attachments'],
      ['UI.UpdateHidden', 'Takes Edit away, for example once goods have left.', '1000482', 'sales/Identification'],
      ['UI.DeleteHidden', 'Takes Delete away.', '1000482', 'sales/Identification'],
    ]],
    ['What the service allows', [
      ['Common.SemanticKey', 'The number people know a document by.', '1000482', 'sales/HeaderInfo'],
      ['Capabilities.SearchRestrictions', 'Whether there is a search field.', 'sales', 'sales/SelectionFields'],
      ['Capabilities.FilterRestrictions', 'How a field can be filtered, such as one period.', 'sales', 'sales/SelectionFields'],
      ['Capabilities.InsertRestrictions', 'Whether there is a Create button.', 'purchases', 'purchases/LineItem'],
      ['Capabilities.UpdateRestrictions', 'Whether anything can be edited.', '90001484', 'billing/Identification'],
      ['Capabilities.DeleteRestrictions', 'Whether anything can be deleted.', 'sales', 'sales/LineItem'],
    ]],
  ];
  // Mentioned in the documentation of SAP Fiori elements, but without a place in this story.
  const MORE = ['UI.CreateHidden', 'UI.IsImage', 'UI.IsAIOperation', 'UI.DateTimeStyle', 'UI.DataFieldWithIntentBasedNavigation', 'UI.DataFieldWithNavigationPath', 'UI.DataFieldWithAction', 'Common.QuickInfo', 'Common.Masked', 'Common.FilterDefaultValue', 'Common.ValueListRelevantQualifiers', 'Common.SemanticObjectMapping', 'Common.Timezone', 'Core.Immutable', 'Core.AcceptableMediaTypes', 'Capabilities.NavigationRestrictions'];
  // In the vocabulary, but not found in that documentation.
  const SILENT = ['UI.GeoLocation', 'UI.Note', 'UI.QuickCreateFacets', 'UI.Badge', 'UI.Gallery', 'UI.CriticalityLabels', 'UI.AdaptationHidden', 'Common.DocumentationRef'];

  const list = GROUPS.flatMap(([, terms]) => terms.map(([term, text, place, part]) => ({ term, text, place, part })));
  // Some names are a kind of field or one property of it. They are explained where the vocabulary defines them.
  const source = (term) => { const ns = term.includes('.') ? term.split('.')[0] : 'UI'; return ['Core', 'Capabilities', 'Aggregation', 'Measures'].includes(ns) ? `${OASIS}Org.OData.${ns}.V1.md` : `${VOC}${ns}.md`; };
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const show = async ({ place, part }) => {
    const [open, state] = place.split(':'); const X = FE.xray;
    if (FE.defs[open]) { FE.list.set(open, { tab: state && state !== 'visual' ? state : 'All' }); Object.assign(FE.list.state(open), { open: true, visual: state === 'visual' }); }
    if (`#${open}` !== location.hash) { FE.app.go(open); await wait(60); } else FE.app.apply(true);
    if (FE.app.route.page === 'object') FE.op.set({ open: true });
    if (state === 'edit' && !FE.store.draft(open)) FE.op.edit();
    await wait(60);
    X.select(part);
    if (FE.phone()) return true;
    // A column or button without room on this screen: point at the place it belongs to.
    const app = part.split('/')[0]; FE.reach(part) || FE.reach(`${app}/Draft`) || FE.reach(`${app}/LineItem`); return true;
  };
  const names = (terms) => h('ul', { class: 'termlist' }, terms.map((t) => h('li', {}, t)));
  const view = () => [h('h2', {}, `${list.length} annotations`), h('p', {}, 'Annotations tell SAP Fiori elements what to draw. None of them needs own code. Names with DataField are kinds of entries inside the others. Press one to see its place and its code.'),
    GROUPS.map(([name, terms]) => h('section', { class: 'cat' }, h('h3', {}, name), h('ul', {}, terms.map(([term]) => { const t = list.find((q) => q.term === term); return h('li', { class: 'term' },
      h('button', { type: 'button', class: 'cat__t', 'data-fk': `term:${term}`, onclick: () => show(t) }, h('b', {}, term), h('small', {}, t.text)),
      h('a', { class: 'btn btn--ghost btn--icon', href: source(term), target: '_blank', rel: 'noopener', 'aria-label': `${term} in the vocabulary (new tab)` }, icon('external'))); })))),
    h('section', {}, h('h3', {}, 'Possible, but not used here'), h('p', { class: 'dim' }, 'The documentation of SAP Fiori elements describes these too.'), names(MORE)),
    h('section', {}, h('h3', {}, 'Defined, but not documented for Fiori elements'), h('p', { class: 'dim' }, 'The vocabulary has them. We found no mention in the documentation of SAP Fiori elements, so don\u2019t count on them.'), names(SILENT))];
  FE.terms = { list, view, show, MORE, SILENT };
})();
