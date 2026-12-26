// Writes the annotations behind the generated parts, as CDS and as OData XML, from the same
// definitions that draw the screens. FE.anno(id) explains one part, such as "sales/LineItem".
(() => {
  'use strict';
  const FE = window.FE;

  // The few pieces annotations are made of ------------------------------------------------------------
  const path = (p) => ({ t: 'path', p });
  const prop = (p) => ({ t: 'prop', p });
  const target = (p) => ({ t: 'anno', p });
  const en = (type, m) => ({ t: 'enum', type, m });
  const note = (text) => ({ t: 'note', text });
  const rec = (type, props, annos = {}) => ({ t: 'rec', type, props: Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined && v !== null)), annos });
  const pad = (n) => '    '.repeat(n);
  const quote = (s) => `'${String(s).replace(/'/g, "''")}'`;

  const cds = (v, d) => {
    if (typeof v === 'string') return quote(v);
    if (typeof v !== 'object') return String(v);
    if (Array.isArray(v)) {
      if (v.length === 1 && (['prop', 'nav'].includes(v[0].t) || typeof v[0] === 'string')) return `[${cds(v[0], 0)}]`;
      return `[\n${v.map((x) => (x.t === 'note' ? `${pad(d + 1)}// ${x.text}` : `${pad(d + 1)}${cds(x, d + 1)},`)).join('\n')}\n${pad(d)}]`;
    }
    if (['path', 'prop', 'nav'].includes(v.t)) return v.p.replace(/\//g, '.');
    if (v.t === 'anno') return quote(v.p);
    if (v.t === 'enum') return `#${v.m}`;
    const parts = [...(v.type ? [`$Type: ${quote(v.type)}`] : []), ...Object.entries(v.props).map(([k, x]) => `${k}: ${cds(x, d + 1)}`), ...Object.entries(v.annos).map(([k, x]) => `@${k}: ${cds(x, d + 1)}`)];
    const flat = `{ ${parts.join(', ')} }`;
    return parts.length <= 2 && flat.length < 62 && !flat.includes('\n') ? flat : `{\n${parts.map((p) => `${pad(d + 1)}${p},`).join('\n')}\n${pad(d)}}`;
  };
  const inline = (v) => {
    if (typeof v === 'string') return `String="${FE.esc(v)}"`;
    if (typeof v === 'boolean') return `Bool="${v}"`;
    if (typeof v === 'number') return `Int="${v}"`;
    return { path: () => `Path="${v.p}"`, prop: () => `PropertyPath="${v.p}"`, anno: () => `AnnotationPath="${FE.esc(v.p)}"`, enum: () => `EnumMember="${v.type}/${v.m}"` }[v.t]?.() || null;
  };
  const xml = (v, d) => {
    if (Array.isArray(v)) return `${pad(d)}<Collection>\n${v.map((x) => xml(x, d + 1)).join('\n')}\n${pad(d)}</Collection>`;
    if (v.t === 'note') return `${pad(d)}<!-- ${FE.esc(v.text)} -->`;
    if (v.t === 'prop') return `${pad(d)}<PropertyPath>${v.p}</PropertyPath>`;
    if (v.t === 'nav') return `${pad(d)}<NavigationPropertyPath>${v.p}</NavigationPropertyPath>`;
    if (v.t === 'anno') return `${pad(d)}<AnnotationPath>${FE.esc(v.p)}</AnnotationPath>`;
    if (typeof v === 'string') return `${pad(d)}<String>${FE.esc(v)}</String>`;
    const kids = Object.entries(v.props).map(([k, x]) => (Array.isArray(x) || !inline(x) ? `${pad(d + 1)}<PropertyValue Property="${k}">\n${xml(x, d + 2)}\n${pad(d + 1)}</PropertyValue>` : `${pad(d + 1)}<PropertyValue Property="${k}" ${inline(x)}/>`));
    Object.entries(v.annos).forEach(([k, x]) => kids.push(`${pad(d + 1)}<Annotation Term="${k}" ${inline(x)}/>`));
    return `${pad(d)}<Record${v.type ? ` Type="${v.type}"` : ''}>\n${kids.join('\n')}\n${pad(d)}</Record>`;
  };
  // blocks: [{ on: 'SalesOrder', element: 'SoldToParty', items: [{ term, q, value, annos }] }]
  const toCds = (ns, blocks) => blocks.map((b) => {
    const d = b.element ? 2 : 1;
    const items = b.items.flatMap((it) => [`${pad(d)}${it.term}${it.q ? ` #${it.q}` : ''}: ${cds(it.value, d)}`, ...Object.entries(it.annos || {}).map(([k, v]) => `${pad(d)}${it.term}.@${k}: ${cds(v, d)}`)]).join(',\n');
    return b.element ? `annotate ${ns}.${b.on} with {\n    ${b.element} @(\n${items}\n    );\n};` : `annotate ${ns}.${b.on} with @(\n${items}\n);`;
  }).join('\n\n');
  const toXml = (ns, blocks) => blocks.map((b) => `<Annotations Target="${ns}.${b.on}${b.element ? `/${b.element}` : ''}">\n${b.items.map((it) => {
    const open = `    <Annotation Term="${it.term}"${it.q ? ` Qualifier="${it.q}"` : ''}`;
    const extra = Object.entries(it.annos || {}).map(([k, v]) => `\n        <Annotation Term="${k}" ${inline(v)}/>`).join('');
    if (!Array.isArray(it.value) && inline(it.value)) return extra ? `${open} ${inline(it.value)}>${extra}\n    </Annotation>` : `${open} ${inline(it.value)}/>`;
    return `${open}>\n${xml(it.value, 2)}${extra}\n    </Annotation>`;
  }).join('\n')}\n</Annotations>`).join('\n\n');

  // Annotations from a definition -------------------------------------------------------------------------
  const on = (entity, ...items) => [{ on: entity, items }];
  const importance = (level) => (level ? { 'UI.Importance': en('UI.ImportanceType', level) } : {});
  const crit = (fields, p) => (fields[p] && fields[p].crit ? path(`${p}Criticality`) : undefined);
  const dataField = (fields, { p, imp, label }) => rec('UI.DataField', { Value: path(p), Label: label, Criticality: crit(fields, p), CriticalityRepresentation: fields[p].type === 'status' ? en('UI.CriticalityRepresentationType', 'WithIcon') : undefined }, importance(imp));
  const action = (def, a) => rec('UI.DataFieldForAction', { Action: `${def.service}.${a.id}`, Label: typeof a.label === 'string' ? a.label : 'Next step' });
  const generated = (parts) => parts.filter((part) => !part.ext);
  // The columns and filters as chosen on the screen or in the X-ray panel.
  const columnsNow = (d) => { const mine = FE.list.state(d.key).cols; const all = generated(d.columns); return mine ? mine.map((id) => all.find((c) => c.p === id)).filter(Boolean) : all.filter((c) => c.on !== false); };
  const filtersNow = (d) => FE.list.state(d.key).fields || d.filters;
  const more = (n, one) => (n > 0 ? [note(`${FE.plural(n, one)}`)] : []);
  const SHARED = {
    customer: ['Customer', ['CustomerName', 'CityName', 'CustomerPaymentTerms', 'CreditLimitAmount']],
    supplier: ['Supplier', ['SupplierName', 'CityName', 'OnTimeRate']],
    plant: ['Plant', ['PlantName', 'PlantRole']],
    material: ['Product', ['ProductName', 'ProductGroup', 'NetPriceAmount']],
  };

  const parts = {
    SelectionFields: (d) => ({ term: 'UI.SelectionFields', text: 'Lists the properties that start as filters. Users can add others with Adapt filters.', blocks: on(d.entity, { term: 'UI.SelectionFields', value: filtersNow(d).map(prop) }) }),
    filter: (d, p) => {
      const f = d.fields[p];
      if (f.type !== 'ref' && !f.options) return { term: 'Common.Label', sub: f.label, text: f.type === 'date' ? 'The type Edm.Date is enough: the filter offers fixed days and ranges by itself.' : 'A plain filter. The type of the property decides which control is drawn.', blocks: [{ on: d.entity, element: p, items: [{ term: 'Common.Label', value: f.label }] }] };
      const fixed = f.fixed || f.options; const from = f.ref ? SHARED[f.ref][0] : `${p}Value`;
      return {
        term: 'Common.ValueList', sub: f.label, text: fixed ? 'Few values that rarely change, so the filter is a list to choose from.' : 'Many values, so the field also opens a dialog where you can search.',
        blocks: [{ on: d.entity, element: p, items: [{ term: 'Common.Label', value: f.label },
          ...(f.ref ? [{ term: 'Common.Text', value: path(`_${p}/${SHARED[f.ref][1][0]}`), annos: { 'UI.TextArrangement': en('UI.TextArrangementType', 'TextOnly') } }] : []),
          ...(fixed ? [{ term: 'Common.ValueListWithFixedValues', value: true }] : []),
          { term: 'Common.ValueList', value: rec(null, { CollectionPath: from, Parameters: [rec('Common.ValueListParameterInOut', { LocalDataProperty: prop(p), ValueListProperty: f.ref ? from : 'Text' }), ...(f.ref ? [rec('Common.ValueListParameterDisplayOnly', { ValueListProperty: SHARED[f.ref][1][0] })] : [])] }) }] }],
      };
    },
    SelectionVariant: (d) => ({
      term: 'UI.SelectionVariant', text: 'One tab for each variant named in the manifest. The numbers come from the setting showCounts.',
      blocks: on(d.entity, ...d.tabs.map((t) => ({ term: 'UI.SelectionVariant', q: t.key, value: rec(null, { Text: t.label, SelectOptions: t.where && [rec(null, { PropertyName: prop(t.where[0]), Ranges: t.where[1].split(', ').map((low) => rec(null, { Sign: en('UI.SelectionRangeSignType', 'I'), Option: en('UI.SelectionRangeOptionType', 'EQ'), Low: low })) })] }) }))),
      manifest: { views: { showCounts: true, paths: d.tabs.map((t) => ({ key: t.key, annotationPath: `com.sap.vocabularies.UI.v1.SelectionVariant#${t.key}` })) } },
    }),
    LineItem: (d) => ({
      term: 'UI.LineItem', text: `Columns and actions of the table, in this order. In SAP S/4HANA the released CDS view ${d.base} would supply the data.`,
      blocks: on(d.entity, { term: 'UI.LineItem', value: [...generated(d.actions).map((a) => action(d, a)), ...columnsNow(d).map((c) => dataField(d.fields, c))], annos: d.critField ? { 'UI.Criticality': path(`${d.critField}Criticality`) } : {} },
        { term: 'UI.PresentationVariant', value: rec(null, { SortOrder: [rec('Common.SortOrderType', { Property: prop(d.sort.p), Descending: d.sort.desc })], Visualizations: [target('@UI.LineItem')] }) }),
      chips: ['HeaderInfo', 'SelectionFields'],
    }),
    col: (d, p) => {
      const cols = generated(d.columns); const i = cols.findIndex((c) => c.p === p); const f = d.fields[p];
      return { term: 'UI.DataField', sub: cols[i].label || f.label, text: f.calc ? 'One record in UI.LineItem. The service calculates this value, so it isn\u2019t a field of the SAP document.' : f.type === 'status' ? 'One record in UI.LineItem. Criticality picks the colour and the icon.' : 'One record in UI.LineItem. Importance decides what stays when the screen gets narrow.', blocks: on(d.entity, { term: 'UI.LineItem', value: [...more(i, 'column before this one'), dataField(d.fields, cols[i]), ...more(cols.length - i - 1, 'column after it')] }), chips: ['LineItem', ...(f.ref && SHARED[f.ref] ? [`quick:${f.ref}`] : [])] };
    },
    action: (d, id) => ({ term: 'UI.DataFieldForAction', sub: d.actions.find((a) => a.id === id).label, text: 'An action of the service, placed in UI.LineItem. It becomes a button above the table, and is active when the service allows it for the selected rows.', blocks: on(d.entity, { term: 'UI.LineItem', value: [action(d, d.actions.find((a) => a.id === id)), note('columns follow')] }), chips: ['LineItem'] }),
    massEdit: (d) => ({ term: 'enableMassEdit', plain: true, text: 'A setting of the table. The dialog and the saving are generated.', manifest: { controlConfiguration: { '@com.sap.vocabularies.UI.v1.LineItem': { tableSettings: { selectionMode: 'Multi', enableMassEdit: { visibleFields: 'RequestedDeliveryDate' } } } } }, docs: [{ label: 'Enabling mass edit', url: `${FE.DOCS}enabling-editing-using-a-dialog-mass-edit-965ef5b.md` }], chips: ['ext:massEdit'] }),
    HeaderInfo: (d) => { const [first, second] = generated(d.columns); return { term: 'UI.HeaderInfo', text: 'Names the object. Used above the table and as the title of the object page.', blocks: on(d.entity, { term: 'UI.HeaderInfo', value: rec(null, { TypeName: d.one, TypeNamePlural: d.many, Title: rec('UI.DataField', { Value: path(first.p) }), Description: rec('UI.DataField', { Value: path(second.p) }) }) }) }; },
    Identification: (d) => ({ term: 'UI.Identification', text: 'Actions of the service that belong to the whole document. They become buttons in the title.', blocks: on(d.entity, { term: 'UI.Identification', value: generated(d.object.actions).map((a) => action(d, a)) }) }),
    HeaderFacets: (d) => ({ term: 'UI.HeaderFacets', text: 'The key facts at the top. Each one points to another annotation that says what it shows.', blocks: on(d.entity, { term: 'UI.HeaderFacets', value: generated(d.object.headerFacets).map((f) => rec('UI.ReferenceFacet', { ID: f.id, Target: target(`@UI.${f.term}#${f.id}`), Label: f.term === 'FieldGroup' ? f.label : undefined })) }), chips: generated(d.object.headerFacets).map((f) => `hf:${f.id}`) }),
    hf: (d, id) => {
      const f = d.object.headerFacets.find((q) => q.id === id);
      if (f.term === 'FieldGroup') return { term: 'UI.FieldGroup', sub: f.label, text: 'A group of fields, shown as label and value.', blocks: on(d.entity, { term: 'UI.FieldGroup', q: id, value: rec(null, { Data: f.fields.map(([label, p]) => rec('UI.DataField', { Value: path(p), Label: label })) }) }), chips: ['HeaderFacets'] };
      return { term: 'UI.DataPoint', sub: f.label, text: f.progress ? 'A value out of a target, shown as a progress bar.' : 'One value that stands out. Criticality gives it a colour and an icon.', blocks: on(d.entity, { term: 'UI.DataPoint', q: id, value: rec(null, { Value: path(f.progress ? 'GoodsReceiptQuantity' : f.p), Title: f.label, TargetValue: f.progress ? path('OrderQuantity') : undefined, Visualization: f.progress ? en('UI.VisualizationType', 'Progress') : undefined, Criticality: f.p && crit(d.fields, f.p) }) }), chips: ['HeaderFacets'] };
    },
    Facets: (d) => ({ term: 'UI.Facets', text: 'The sections of the page, in this order. The bar with their names comes from the same list.', blocks: on(d.entity, { term: 'UI.Facets', value: generated(d.object.sections).map(facet) }), chips: generated(d.object.sections).map((s) => `facet:${s.id}`) }),
    facet: (d, id) => { const list = generated(d.object.sections); const s = list.find((q) => q.id === id); return { term: 'UI.Facets', sub: s.label, text: s.forms ? 'A collection of field groups. Each group becomes a small form.' : 'Points to the table of a child entity.', blocks: on(d.entity, { term: 'UI.Facets', value: [facet(s), ...more(list.length - 1, 'other section')] }), chips: ['Facets', ...(s.forms ? s.forms.map((f) => `group:${f.id}`) : [`child:${id}`])] }; },
    group: (d, id) => { const [s, f] = d.object.sections.flatMap((q) => (q.forms || []).map((g) => [q, g])).find(([, g]) => g.id === id); const edit = f.fields.some((p) => d.fields[p].edit); return { term: 'UI.FieldGroup', sub: f.label, text: `Fields that belong together.${edit ? ' While editing, each field that may change turns into the input for its type.' : ''}`, blocks: on(d.entity, { term: 'UI.FieldGroup', q: id, value: rec(null, { Data: f.fields.map((p) => rec('UI.DataField', { Value: path(p) })) }) }), chips: [`facet:${s.id}`, ...(d.key === 'sales' && edit ? ['SideEffects'] : [])] }; },
    child: (d, id) => { const { table, label } = tableOf(d, id); const fields = typeof table.fields === 'function' ? table.fields() : table.fields; return { term: 'UI.LineItem', sub: label, text: `The same term as the main table, on the entity ${table.entity} that hangs below the document.`, blocks: on(table.entity, { term: 'UI.LineItem', value: generated(table.columns).map((c) => dataField(fields, c)) }), chips: ['Facets'] }; },
    Draft: (d) => ({ term: 'Common.DraftRoot', text: 'Turns on drafts: every change is kept on the server until you save or discard it. In CAP the short form is @odata.draft.enabled.', blocks: on(d.entity, { term: 'Common.DraftRoot', value: rec(null, { EditAction: `${d.service}.draftEdit`, PreparationAction: `${d.service}.draftPrepare`, ActivationAction: `${d.service}.draftActivate` }) }), chips: d.key === 'sales' ? ['SideEffects', 'ext:onBeforeSave'] : [] }),
    SideEffects: (d) => ({ term: 'Common.SideEffects', text: 'Says what to read again after a change. Edit the date or a quantity, and promise, availability and net value follow.', blocks: on(d.entity, { term: 'Common.SideEffects', q: 'DateOrItem', value: rec(null, { SourceProperties: [prop('RequestedDeliveryDate')], SourceEntities: [{ t: 'nav', p: '_Item' }], TargetProperties: ['PromisedDeliveryDate', 'AvailabilityStatus', 'TotalNetAmount'] }) }), chips: ['group:Delivery'] }),
  };
  const facet = (s) => {
    if (s.forms) return rec('UI.CollectionFacet', { ID: s.id, Label: s.label, Facets: s.forms.map((f) => rec('UI.ReferenceFacet', { ID: f.id, Label: f.label, Target: target(`@UI.FieldGroup#${f.id}`) })) });
    if (s.subs) return rec('UI.CollectionFacet', { ID: s.id, Label: s.label, Facets: generated(s.subs).map((q) => rec('UI.ReferenceFacet', { ID: q.id, Label: q.label, Target: target(`${q.table.nav}/@UI.LineItem`) })) });
    return rec('UI.ReferenceFacet', { ID: s.id, Label: s.label, Target: target(`${s.table.nav}/@UI.LineItem`) });
  };
  const tableOf = (d, id) => d.object.sections.flatMap((s) => [s, ...(s.subs || [])]).find((s) => s.id === id && s.table) || d.object.sections.find((s) => s.id === id).subs.find((s) => s.table);
  const quick = (what) => {
    const [entity, fields] = SHARED[what];
    return { term: 'UI.QuickViewFacets', sub: entity, text: `Press a ${what} anywhere in the app and this card opens. It is defined once, on the entity ${entity}.`, blocks: on(entity, { term: 'UI.QuickViewFacets', value: [rec('UI.ReferenceFacet', { Label: entity, Target: target('@UI.FieldGroup#Card') })] }, { term: 'UI.FieldGroup', q: 'Card', value: rec(null, { Data: fields.map((p) => rec('UI.DataField', { Value: path(p) })) }) }), chips: what === 'material' ? ['ext:navTargets', 'ext:navContext'] : [] };
  };
  const VOC = 'https://github.com/SAP/odata-vocabularies/blob/main/vocabularies/';

  FE.anno = (id) => {
    const isQuick = id.startsWith('quick:');
    const [key, rest] = isQuick ? ['sales', id] : id.split('/');
    const def = FE.defs[key]; const [head, arg] = rest.split(':');
    const part = isQuick ? quick(arg) : parts[head](def, arg);
    const files = []; const page = ['SelectionFields', 'SelectionVariant', 'LineItem', 'massEdit'].includes(head) ? def.list : def.page;
    if (part.blocks) files.push({ name: 'CDS', lang: 'cds', code: toCds(def.service, part.blocks) }, { name: 'XML', lang: 'xml', code: toXml(def.service, part.blocks) });
    if (part.manifest) files.push(FE.sample.manifest(page, part.manifest));
    return {
      title: part.term, sub: part.sub, text: part.text, files,
      chips: (part.chips || []).map((c) => (/^(ext|quick):/.test(c) ? c : `${key}/${c}`)),
      docs: part.docs || [{ label: `${part.term} in the vocabulary`, url: `${VOC}${part.term.split('.')[0]}.md` }],
    };
  };
  // A short name for one part, for lists and links.
  FE.anno.label = (id) => {
    if (id.startsWith('ext:')) return FE.ext.get(id.slice(4)).name;
    const [head, arg] = id.split('/').pop().split(':');
    const names = { SelectionFields: 'Filter bar', SelectionVariant: 'Tabs', LineItem: 'Table', HeaderInfo: 'Title', Identification: 'Actions in the title', HeaderFacets: 'Header', Facets: 'Sections', Draft: 'Draft', SideEffects: 'Side effects', massEdit: 'Mass edit', action: 'Table action' };
    if (names[head]) return names[head];
    const { sub } = FE.anno(id);
    return head === 'quick' ? `Card: ${sub}` : head === 'group' ? `Form: ${sub}` : head === 'child' ? `Table: ${sub}` : sub;
  };
})();
