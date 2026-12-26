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
  // With `action`, and `param` for one of its parameters, the block belongs to an action of the entity.
  const toCds = (ns, blocks) => blocks.map((b) => {
    const d = b.element || b.action ? 2 : 1;
    const items = b.items.flatMap((it) => [`${pad(d)}${it.term}${it.q ? ` #${it.q}` : ''}: ${cds(it.value, d)}`, ...Object.entries(it.annos || {}).map(([k, v]) => `${pad(d)}${it.term}.@${k}: ${cds(v, d)}`)]).join(',\n');
    if (b.action) return b.param ? `annotate ${ns}.${b.on} with actions {\n    ${b.action}(${b.param} @(\n${items}\n    ));\n};` : `annotate ${ns}.${b.on} with actions {\n    ${b.action} @(\n${items}\n    );\n};`;
    return b.element ? `annotate ${ns}.${b.on} with {\n    ${b.element} @(\n${items}\n    );\n};` : `annotate ${ns}.${b.on} with @(\n${items}\n);`;
  }).join('\n\n');
  const toXml = (ns, blocks) => blocks.map((b) => `<Annotations Target="${ns}.${b.action ? `${b.action}(${ns}.${b.on})${b.param ? `/${b.param}` : ''}` : b.on}${b.element ? `/${b.element}` : ''}">\n${b.items.map((it) => {
    const open = `    <Annotation Term="${it.term}"${it.q ? ` Qualifier="${it.q}"` : ''}`;
    const extra = Object.entries(it.annos || {}).map(([k, v]) => `\n        <Annotation Term="${k}" ${inline(v)}/>`).join('');
    if (!Array.isArray(it.value) && inline(it.value)) return extra ? `${open} ${inline(it.value)}>${extra}\n    </Annotation>` : `${open} ${inline(it.value)}/>`;
    return `${open}>\n${xml(it.value, 2)}${extra}\n    </Annotation>`;
  }).join('\n')}\n</Annotations>`).join('\n\n');

  // Annotations from a definition -------------------------------------------------------------------------
  const on = (entity, ...items) => [{ on: entity, items }];
  const importance = (level) => (level ? { 'UI.Importance': en('UI.ImportanceType', level) } : {});
  const crit = (fields, p) => (fields[p] && fields[p].crit ? path(`${p}Criticality`) : undefined);
  const CHART = { Radial: 'Donut', Harvey: 'Pie', Bullet: 'Bullet', Area: 'Area', Line: 'Line', Column: 'Column', Stacked: 'BarStacked', Comparison: 'Bar' };
  const TARGET = { micro: 'UI.Chart', rating: 'UI.DataPoint', progress: 'UI.DataPoint', multi: 'UI.FieldGroup', connected: 'UI.ConnectedFields' };
  const dataField = (fields, col) => {
    const f = fields[col.p]; const annos = importance(col.imp);
    if (f.ref === 'contact') return rec('UI.DataFieldForAnnotation', { Target: target('_Contact/@Communication.Contact'), Label: col.label || f.label }, annos);
    if (f.type === 'url') return rec('UI.DataFieldWithUrl', { Url: path(col.p), Value: path('SalesOrder'), Label: f.label }, annos);
    return TARGET[f.type] ? rec('UI.DataFieldForAnnotation', { Target: target(`@${TARGET[f.type]}#${col.p}`), Label: col.label || f.label }, annos) : plainField(fields, col);
  };
  // The annotations a DataFieldForAnnotation points to.
  const behind = (fields, p) => {
    const f = fields[p];
    if (f.type === 'micro') { const [value, goal] = f.measures; return [{ term: 'UI.Chart', q: p, value: rec(null, { ChartType: en('UI.ChartType', CHART[f.chart]), Title: f.label, Dimensions: f.dimension && [prop(f.dimension)], Measures: [prop(value)], MeasureAttributes: [rec('UI.ChartMeasureAttributeType', { Measure: prop(value), Role: en('UI.ChartMeasureRoleType', 'Axis1'), DataPoint: target(`@UI.DataPoint#${p}`) })] }) }, { term: 'UI.DataPoint', q: p, value: rec(null, { Value: path(value), TargetValue: goal && path(goal), ...(f.chart === 'Bullet' ? { CriticalityCalculation: rec(null, { ImprovementDirection: en('UI.ImprovementDirectionType', 'Minimize'), ToleranceRangeHighValue: path('CreditWarningAmount'), DeviationRangeHighValue: path(goal) }) } : { Criticality: path(`${p}Criticality`) }) }) }]; }
    if (f.type === 'rating') return [{ term: 'UI.DataPoint', q: p, value: rec(null, { Value: path(p), TargetValue: 5, Visualization: en('UI.VisualizationType', 'Rating') }) }];
    if (f.type === 'progress') return [{ term: 'UI.DataPoint', q: p, value: rec(null, { Value: path('PickedQuantity'), TargetValue: path('ActualDeliveryQuantity'), Visualization: en('UI.VisualizationType', 'Progress'), Criticality: path(`${p}Criticality`) }) }];
    if (f.type === 'multi') return [{ term: 'UI.FieldGroup', q: p, value: rec(null, { Data: f.parts.map((q) => rec('UI.DataField', { Value: path(q) })) }) }];
    if (f.type === 'connected') return [{ term: 'UI.ConnectedFields', q: p, value: rec(null, { Label: f.label, Template: f.template.replace('{0}', '{first}').replace('{1}', '{second}'), Data: rec(null, { first: rec('UI.DataField', { Value: path(f.parts[0]) }), second: rec('UI.DataField', { Value: path(f.parts[1]) }) }) }) }];
    return [];
  };
  const CONTACT = { on: 'Customer', items: [{ term: 'Communication.Contact', value: rec(null, { fn: path('ContactPersonName'), tel: [rec(null, { type: en('Communication.PhoneType', 'work'), uri: path('PhoneNumber') })], email: [rec(null, { type: en('Communication.ContactInformationType', 'work'), address: path('EmailAddress') })] }) }] };
  // What belongs to the property itself: unit, currency, picture, link, whether it may change.
  const element = (entity, fields, p, all) => {
    const f = fields[p]; const items = [];
    const put = (term, value, annos) => items.push({ term, value, annos });
    if (f.type === 'money') put('Measures.ISOCurrency', path('TransactionCurrency'));
    if (f.type === 'qty') put('Measures.Unit', path(f.unit ? 'WeightUnit' : 'BaseUnit'));
    if (f.type === 'image') put('UI.IsImageURL', true);
    if (f.type === 'long') put('UI.MultiLineText', true);
    if (f.type === 'mail') put('Communication.IsEmailAddress', true);
    if (f.type === 'phone') put('Communication.IsPhoneNumber', true);
    if (f.info) put('Common.QuickInfo', f.info);
    if (f.required) put('Common.FieldControl', en('Common.FieldControlType', 'Mandatory'));
    if (f.calc && !TARGET[f.type]) put('Core.Computed', true);
    if (SHARED[f.ref]) put('Common.Text', path(`_${p}/${SHARED[f.ref][1][0]}`), { 'UI.TextArrangement': en('UI.TextArrangementType', 'TextOnly') });
    if (OBJECTS[f.ref]) put('Common.SemanticObject', OBJECTS[f.ref]);
    if (all && items.length) items.unshift({ term: 'Common.Label', value: f.label });
    return items.length ? [{ on: entity, element: p, items }] : [];
  };
  const OBJECTS = { order: 'SalesOrder', purchase: 'PurchaseOrder', delivery: 'OutboundDelivery', invoice: 'BillingDocument' };
  const plainField = (fields, { p, imp, label }) => rec('UI.DataField', { Value: path(p), Label: label, Criticality: crit(fields, p), CriticalityRepresentation: fields[p].type === 'status' ? en('UI.CriticalityRepresentationType', 'WithIcon') : undefined }, importance(imp));
  const action = (def, a, more = {}) => {
    const Label = typeof a.label === 'string' ? a.label : 'Next step';
    if (a.menu) return rec('UI.DataFieldForActionGroup', { ID: a.id, Label, Actions: a.menu.map((m) => action(def, m)) });
    if (a.intent) return rec('UI.DataFieldForIntentBasedNavigation', { SemanticObject: a.intent[0], Action: a.intent[1], Label, RequiresContext: true });
    return rec('UI.DataFieldForAction', { Action: `${def.service}.${a.id}`, Label, Determining: a.footer, Criticality: a.crit && en('UI.CriticalityType', a.crit === 1 ? 'Negative' : 'Positive'), ...more }, { ...(a.emph ? { 'UI.Emphasized': true } : {}), ...(a.copy ? { 'UI.IsCopyAction': true } : {}) });
  };
  // What belongs to the action itself: when it is offered, whether it asks first, and its parameters.
  const operation = (d, a) => {
    const items = [{ term: 'Core.OperationAvailable', value: path(`in/${a.id[0].toUpperCase()}${a.id.slice(1)}_ac`) }];
    if (a.critical) items.push({ term: 'Common.IsActionCritical', value: true });
    if (a.id !== 'postIncomingPayment') return [{ on: d.entity, action: a.id, items }];
    items.push({ term: 'Common.DefaultValuesFunction', value: `${d.service}.getDefaultsForPayment` });
    return [{ on: d.entity, action: a.id, items }, { on: d.entity, action: a.id, param: 'ValueDate', items: [{ term: 'Common.Label', value: 'Value date' }, { term: 'UI.ParameterDefaultValue', value: path('in/CurrentDate') }] },
      { on: d.entity, action: a.id, param: 'BankReference', items: [{ term: 'Common.Label', value: 'Bank reference' }, { term: 'UI.Placeholder', value: 'Eight digits from the bank statement' }, { term: 'UI.InputMask', value: rec(null, { Mask: '****-****', PlaceholderSymbol: '_', Rules: [rec(null, { MaskSymbol: '*', RegExp: '[0-9]' })] }) }] }];
  };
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
    SelectionFields: (d) => ({ term: 'UI.SelectionFields', text: 'Lists the properties that start as filters. Users can add others with Adapt filters.', blocks: [...on(d.entity, { term: 'UI.SelectionFields', value: filtersNow(d).map(prop) }, { term: 'Capabilities.SearchRestrictions', value: rec(null, { Searchable: true }) }, ...dates(d)), ...hiddenFilter(d)] }),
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
      term: 'UI.SelectionVariant', text: `One tab for each variant named in the manifest. The numbers come from the setting showCounts.${d.tabs.some((t) => t.group) ? ' A tab that also groups its rows points to a selection variant and a presentation variant together.' : ''}`,
      blocks: on(d.entity, ...d.tabs.flatMap((t) => (t.group ? [{ term: 'UI.SelectionPresentationVariant', q: t.key, value: rec(null, { Text: t.label, SelectionVariant: rec('UI.SelectionVariantType', {}), PresentationVariant: rec('UI.PresentationVariantType', { GroupBy: [prop(t.group)], Total: [prop(t.total)], Visualizations: [target('@UI.LineItem')] }) }) }] : [])), ...d.tabs.filter((t) => !t.group && !t.tree).map((t) => ({ term: 'UI.SelectionVariant', q: t.key, value: rec(null, { Text: t.label, SelectOptions: t.where && [rec(null, { PropertyName: prop(t.where[0]), Ranges: t.where[1].split(', ').map((low) => rec(null, { Sign: en('UI.SelectionRangeSignType', 'I'), Option: en('UI.SelectionRangeOptionType', 'EQ'), Low: low })) })] }) }))),
      manifest: { views: { showCounts: true, paths: d.tabs.map((t) => ({ key: t.key, annotationPath: `com.sap.vocabularies.UI.v1.${t.group ? 'SelectionPresentationVariant' : t.tree ? 'LineItem' : 'SelectionVariant'}#${t.key}` })) } },
    }),
    LineItem: (d) => ({
      term: 'UI.LineItem', text: `Columns and actions of the table, in this order. In SAP S/4HANA the released CDS view ${d.base} would supply the data.`,
      blocks: on(d.entity, { term: 'UI.LineItem', value: [...generated(d.actions).map((a) => action(d, a)), ...(d.inline ? [action(d, d.actions[0], { Inline: true })] : []), ...columnsNow(d).map((c) => dataField(d.fields, c))], annos: d.critField ? { 'UI.Criticality': path(`${d.critField}Criticality`) } : {} },
        { term: 'UI.PresentationVariant', value: rec(null, { SortOrder: [rec('Common.SortOrderType', { Property: prop(d.sort.p), Descending: d.sort.desc })], Visualizations: [target('@UI.LineItem')] }) },
        ...(d.create ? [] : [{ term: 'Capabilities.InsertRestrictions', value: rec(null, { Insertable: false }) }]), { term: 'Capabilities.DeleteRestrictions', value: rec(null, { Deletable: false }) }).concat(d.critField ? [{ on: d.entity, element: `${d.critField}Criticality`, items: [{ term: 'UI.Hidden', value: true }] }] : []),
      chips: ['HeaderInfo', 'SelectionFields'],
    }),
    col: (d, p) => {
      const cols = generated(d.columns); const i = cols.findIndex((c) => c.p === p); const f = d.fields[p];
      return { term: FE.def.term(f), sub: cols[i].label || f.label, text: SAY[f.type] || (f.ref === 'contact' ? 'The name is a link that opens the contact card: phone, email and address.' : null) || (f.calc ? 'One record in UI.LineItem. The service calculates this value, so it isn\u2019t a field of the SAP document.' : f.type === 'status' ? 'One record in UI.LineItem. Criticality picks the colour and the icon.' : 'One record in UI.LineItem. Importance decides what stays when the screen gets narrow.'), blocks: [...on(d.entity, { term: 'UI.LineItem', value: [...more(i, 'column before this one'), dataField(d.fields, cols[i]), ...more(cols.length - i - 1, 'column after it')] }, ...behind(d.fields, p)), ...(f.ref === 'contact' ? [CONTACT] : []), ...element(d.entity, d.fields, p)], chips: ['LineItem', ...(f.ref && SHARED[f.ref] ? [`quick:${f.ref}`] : [])] };
    },
    action: (d, id) => {
      const a = d.actions.find((q) => q.id === id); const blocks = on(d.entity, { term: 'UI.LineItem', value: [action(d, a), note('columns follow')] });
      if (a.intent) return { term: 'UI.DataFieldForIntentBasedNavigation', sub: a.label, text: 'Opens another app with the material and plant of the chosen row as filters. The target is a semantic object and an action, not an address. Values marked to be left out are not passed on.', blocks: [...blocks, { on: d.entity, element: 'FreeQuantity', items: [{ term: 'UI.ExcludeFromNavigationContext', value: true }] }], chips: ['LineItem'] };
      return { term: 'UI.DataFieldForAction', sub: a.label, text: `An action of the service, placed in UI.LineItem. It becomes a button above the table, and is active when the service allows it for the selected rows.${a.copy ? ' SAP Fiori elements places a copy action next to Create.' : ''}${id === 'postIncomingPayment' ? ' The dialog comes from the parameters: their defaults, the hint and the mask are annotations.' : ''}`, blocks: [...blocks, ...operation(d, a)], chips: ['LineItem'] };
    },
    actionGroup: (d, id) => ({ term: 'UI.DataFieldForActionGroup', sub: d.actions.find((a) => a.id === id).label, text: 'Several actions behind one button. It saves room when they belong together.', blocks: on(d.entity, { term: 'UI.LineItem', value: [action(d, d.actions.find((a) => a.id === id)), note('columns follow')] }), docs: [doc('Actions', 'actions-cbf16c5')], chips: ['LineItem'] }),
    KPI: (d) => ({ term: 'UI.KPI', text: 'Key figures in the title, without own code. Press one for a card with a chart. The service has to support aggregation.', blocks: on(d.entity, ...d.tags().flatMap((t) => [{ term: 'UI.KPI', q: t.id, value: rec(null, { ID: t.id, DataPoint: rec('UI.DataPointType', { Value: path('TotalNetAmount'), Title: t.label, Criticality: en('UI.CriticalityType', t.crit === 1 ? 'Negative' : t.crit === 3 ? 'Positive' : 'Neutral') }), SelectionVariant: rec('UI.SelectionVariantType', { SelectOptions: [rec(null, { PropertyName: prop('InvoiceClearingStatus'), Ranges: [rec(null, { Sign: en('UI.SelectionRangeSignType', 'I'), Option: en('UI.SelectionRangeOptionType', 'EQ'), Low: t.id === 'OverdueReceivables' ? 'Overdue' : 'Open' })] })] }), Detail: rec('UI.KPIDetailType', { SemanticObject: 'BillingDocument', Action: 'manage' }) }) }])), manifest: { keyPerformanceIndicators: Object.fromEntries(d.tags().map((t) => [t.id, { entitySet: d.entity, qualifier: t.id }])) }, docs: [doc('KPI tags in analytical services', 'creating-key-performance-indicator-tags-in-analytical-services-d80a360')], chips: ['ext:kpi'] }),
    VisualFilter: (d) => ({ term: 'Common.ValueList', sub: 'Visual filters', text: 'Filters drawn as small charts. Each one is a value list whose presentation variant names a chart. SAP offers bar charts, and line charts for dates.',
      blocks: d.visual.slice(0, 1).flatMap((v) => [{ on: d.entity, element: v.p, items: [{ term: 'Common.ValueList', q: 'Visual', value: rec(null, { CollectionPath: d.entity, PresentationVariantQualifier: v.p, Parameters: [rec('Common.ValueListParameterInOut', { LocalDataProperty: prop(v.p), ValueListProperty: v.p })] }) }] }, { on: d.entity, items: [{ term: 'UI.PresentationVariant', q: v.p, value: rec(null, { Visualizations: [target(`@UI.Chart#${v.p}`)] }) }, { term: 'UI.Chart', q: v.p, value: rec(null, { ChartType: en('UI.ChartType', v.type), Title: v.title, Dimensions: [prop(v.p)], DynamicMeasures: [target('@Analytics.AggregatedProperty#NetValue')] }) }] }]),
      manifest: { controlConfiguration: { '@com.sap.vocabularies.UI.v1.SelectionFields': { layout: 'CompactVisual', initialLayout: 'Compact', filterFields: Object.fromEntries(d.visual.map((v) => [v.p, { visualFilter: { valueList: 'com.sap.vocabularies.Common.v1.ValueList#Visual' } }])) } } }, docs: [doc('Visual filters', 'visual-filters-1714720'), doc('Configuring the visual filter bar', 'configuring-the-visual-filter-bar-33f3d80')], chips: ['SelectionFields'] }),
    Chart: (d) => ({ term: 'UI.Chart', text: 'With a chart next to the table, the list report becomes an analytical list page. What you choose in the chart filters the table.', blocks: on(d.entity, { term: 'UI.Chart', value: chartOf(d.alp.title, d.alp.dims[0][0]) }, { term: 'Aggregation.ApplySupported', value: rec(null, { Transformations: ['aggregate', 'groupby', 'filter'], GroupableProperties: d.alp.dims.map(([p]) => prop(p)), AggregatableProperties: [rec(null, { Property: prop(d.alp.measure) })] }) }, aggregated(d.alp.measure)), manifest: { views: { paths: [{ primary: [{ annotationPath: 'com.sap.vocabularies.UI.v1.Chart' }], secondary: [{ annotationPath: 'com.sap.vocabularies.UI.v1.LineItem' }], defaultPath: 'both' }] } }, docs: [doc('Analytical list page', 'analytical-list-page-3d33684'), doc('Configuring charts', 'configuring-charts-653ed0f')], chips: ['LineItem', 'VisualFilter', 'KPI'] }),
    Tree: (d) => ({ term: 'Hierarchy.RecursiveHierarchy', sub: 'Tree table', text: 'Rows that open and close, with sums. The service supplies the hierarchy; the manifest chooses the tree table.', blocks: on(d.entity, { term: 'Aggregation.RecursiveHierarchy', q: 'StockTree', value: rec(null, { NodeProperty: path('NodeID'), ParentNavigationProperty: { t: 'nav', p: '_Parent' } }) }, { term: 'Hierarchy.RecursiveHierarchy', q: 'StockTree', value: rec(null, { LimitedDescendantCount: path('LimitedDescendantCount'), DistanceFromRoot: path('DistanceFromRoot'), DrillState: path('DrillState') }) }, { term: 'UI.LineItem', q: 'Tree', value: [d.tree.leaf, ...d.tree.columns].map((p) => dataField(d.fields, { p })) }), manifest: { controlConfiguration: { '@com.sap.vocabularies.UI.v1.LineItem#Tree': { tableSettings: { type: 'TreeTable', hierarchyQualifier: 'StockTree' } } } }, docs: [doc('Example: adding columns to a tree table', 'example-adding-columns-to-a-tree-table-on-the-list-report-page-b903da5')], chips: ['LineItem'] }),
    massEdit: (d) => ({ term: 'enableMassEdit', plain: true, text: 'A setting of the table. The dialog and the saving are generated.', manifest: { controlConfiguration: { '@com.sap.vocabularies.UI.v1.LineItem': { tableSettings: { selectionMode: 'Multi', enableMassEdit: { visibleFields: 'RequestedDeliveryDate' } } } } }, docs: [{ label: 'Enabling mass edit', url: `${FE.DOCS}enabling-editing-using-a-dialog-mass-edit-965ef5b.md` }], chips: ['ext:massEdit'] }),
    HeaderInfo: (d) => { const [first, second] = generated(d.columns); return { term: 'UI.HeaderInfo', text: 'Names the object. Used above the table and as the title of the object page.', blocks: on(d.entity, { term: 'UI.HeaderInfo', value: rec(null, { TypeName: d.one, TypeNamePlural: d.many, Title: rec('UI.DataField', { Value: path(first.p) }), Description: rec('UI.DataField', { Value: path(second.p === 'ShipTo' ? 'SoldToParty' : second.p) }), ...(d.object.avatar ? (d.fields.MaterialImage ? { ImageUrl: path('MaterialImage') } : { TypeImageUrl: d.key === 'deliveries' ? 'sap-icon://shipping-status' : 'sap-icon://sales-order' }) : {}) }) }, { term: 'Common.SemanticKey', value: [prop(first.p)] }) }; },
    Identification: (d) => ({ term: 'UI.Identification', text: 'Actions of the service that belong to the whole document. They become buttons in the title. The most important one is emphasized.', blocks: on(d.entity, { term: 'UI.Identification', value: generated(d.object.actions).map((a) => action(d, a)) }, ...(d.object.canEdit({ items: [] }) === false ? [{ term: 'Capabilities.UpdateRestrictions', value: rec(null, { Updatable: false }) }] : [{ term: 'UI.UpdateHidden', value: path('IsLocked') }, { term: 'UI.DeleteHidden', value: true }])).concat(d.key === 'billing' ? operation(d, d.object.actions[0]) : []), chips: generated(d.object.actions).filter((a) => a.critical).map((a) => `critical:${a.id}`) }),
    Determining: (d) => ({ term: 'Determining', sub: 'UI.DataFieldForAction', text: 'Actions that finish the work on this page stand in the footer, always in reach. Criticality makes one positive and the other negative.', blocks: on(d.entity, { term: 'UI.Identification', value: d.object.actions.filter((a) => a.footer).map((a) => action(d, a)) }), docs: [doc('Defining determining actions', 'defining-determining-actions-1743323'), doc('Setting the criticality for actions', 'setting-the-criticality-for-actions-12f2ba2')], chips: ['HeaderInfo'] }),
    critical: (d, id) => { const a = d.object.actions.find((q) => q.id === id); return { term: 'Common.IsActionCritical', sub: a.label, text: 'The question before the action comes from one annotation. No dialog had to be written.', blocks: operation(d, a), docs: [doc('Adding confirmation popovers for actions', 'adding-confirmation-popovers-for-actions-87130de')], chips: ['Identification'] }; },
    objectGroup: (d, id) => ({ term: 'UI.DataFieldForActionGroup', sub: d.object.actions.find((a) => a.id === id).label, text: 'Several actions behind one button in the title.', blocks: on(d.entity, { term: 'UI.Identification', value: [action(d, d.object.actions.find((a) => a.id === id))] }), docs: [doc('Actions', 'actions-cbf16c5')], chips: ['HeaderInfo'] }),
    Related: () => ({ term: 'showRelatedApps', plain: true, text: 'A setting of the page. SAP Fiori elements looks up which other apps exist for this object and lists them.', manifest: { showRelatedApps: true }, docs: [doc('Enabling the related apps button', 'enabling-the-related-apps-button-8dcfe2e')] }),
    more: (d, id) => { const f = d.object.sections.flatMap((s) => s.forms || []).find((q) => q.id === id); return { term: 'UI.PartOfPreview', sub: f.label, text: 'Details that few people need. A facet that is not part of the preview stays behind Show more.', blocks: [...on(d.entity, { term: 'UI.Facets', value: [rec('UI.ReferenceFacet', { ID: `${id}More`, Target: target(`@UI.FieldGroup#${id}More`) }, { 'UI.PartOfPreview': false })] }, { term: 'UI.FieldGroup', q: `${id}More`, value: rec(null, { Data: f.hidden.map((p) => dataField(d.fields, { p })) }) }), ...f.hidden.flatMap((p) => element(d.entity, d.fields, p))], docs: [doc('Showing and hiding content in facets', 'showing-and-hiding-content-in-object-page-facets-9fcea86')], chips: [`group:${id}`] }; },
    chart: (d, id) => { const s = d.object.sections.find((q) => q.id === id); const c = s.chart; return { term: 'UI.Chart', sub: s.label, text: 'A section that is a chart. The facet points to the chart of the child entity, and the entity has to support aggregation.', blocks: [...on(d.entity, { term: 'UI.Facets', value: [facet(s)] }), ...on(c.entity, { term: 'UI.Chart', value: chartOf(s.label, c.dimension) }, { term: 'Aggregation.ApplySupported', value: rec(null, { Transformations: ['aggregate', 'groupby'], GroupableProperties: [prop(c.dimension)], AggregatableProperties: [rec(null, { Property: prop(c.measure) })] }) }, aggregated(c.measure))], docs: [doc('Adding a chart facet to an object page', 'adding-a-chart-facet-to-an-object-page-6495eab')], chips: ['Facets'] }; },
    HeaderFacets: (d) => ({ term: 'UI.HeaderFacets', text: 'The key facts at the top. Each one points to another annotation that says what it shows.', blocks: on(d.entity, { term: 'UI.HeaderFacets', value: generated(d.object.headerFacets).map((f) => rec('UI.ReferenceFacet', { ID: f.id, Target: target({ Contact: '_Contact/@Communication.Contact', Address: '_ShipToParty/@Communication.Address' }[f.term] || `@UI.${f.term}#${f.id}`), Label: f.term === 'DataPoint' ? undefined : f.label })) }), chips: generated(d.object.headerFacets).map((f) => `hf:${f.id}`) }),
    hf: (d, id) => {
      const f = d.object.headerFacets.find((q) => q.id === id);
      const field = f.p && d.fields[f.p]; const nav = f.to ? { manifest: { controlConfiguration: { [`@com.sap.vocabularies.UI.v1.${f.term}#${id}`]: { navigation: { targetSections: { sectionId: f.to } } } } } } : {};
      if (f.term === 'Contact') return { term: 'Communication.Contact', sub: f.label, text: 'A person with phone and email. The name opens the contact card.', blocks: [...on(d.entity, { term: 'UI.HeaderFacets', value: [rec('UI.ReferenceFacet', { ID: id, Label: f.label, Target: target('_Contact/@Communication.Contact') })] }), CONTACT], docs: [doc('Adding a contact facet', 'adding-a-contact-facet-a6a8c0c')], chips: ['HeaderFacets'] };
      if (f.term === 'Address') return { term: 'Communication.Address', sub: f.label, text: 'An address as a block of text. The service supplies it already put together, so every country looks right.', blocks: [...on(d.entity, { term: 'UI.HeaderFacets', value: [rec('UI.ReferenceFacet', { ID: id, Label: f.label, Target: target('_ShipToParty/@Communication.Address') })] }), ...on('Customer', { term: 'Communication.Address', value: rec(null, { label: path('PostalAddress'), type: en('Communication.ContactInformationType', 'work') }) })], docs: [doc('Address facet in the object page header', 'address-facet-in-the-object-page-header-0b73cbb')], chips: ['HeaderFacets'] };
      if (f.term === 'Chart') return { term: 'UI.Chart', sub: f.label, text: `${SAY.micro}${f.to ? ' The title is a link to the section with the details; that takes one entry in the manifest.' : ''}`, blocks: on(d.entity, ...behind(d.fields, f.p)), ...nav, docs: [doc(...MICRO[field.chart])], chips: ['HeaderFacets'] };
      if (field && field.type === 'rating') return { term: 'UI.DataPoint', sub: f.label, text: SAY.rating, blocks: on(d.entity, ...behind(d.fields, f.p)), docs: [doc('Rating indicator facet in the header', 'rating-indicator-facet-in-the-object-page-header-bcc12cb')], chips: ['HeaderFacets'] };
      if (f.term === 'FieldGroup') return { term: 'UI.FieldGroup', sub: f.label, text: 'A group of fields, shown as label and value.', blocks: on(d.entity, { term: 'UI.FieldGroup', q: id, value: rec(null, { Data: f.fields.map(([label, p]) => rec('UI.DataField', { Value: path(p), Label: label })) }) }), chips: ['HeaderFacets'] };
      return { term: 'UI.DataPoint', sub: f.label, text: f.progress ? 'A value out of a target, shown as a progress bar.' : 'One value that stands out. Criticality gives it a colour and an icon.', blocks: on(d.entity, { term: 'UI.DataPoint', q: id, value: rec(null, { Value: path(f.progress ? 'GoodsReceiptQuantity' : f.p), Title: f.label, TargetValue: f.progress ? path('OrderQuantity') : undefined, Visualization: f.progress ? en('UI.VisualizationType', 'Progress') : undefined, Criticality: f.p && crit(d.fields, f.p) }) }), ...nav, chips: ['HeaderFacets'] };
    },
    Facets: (d) => ({ term: 'UI.Facets', text: 'The sections of the page, in this order. The bar with their names comes from the same list.', blocks: on(d.entity, { term: 'UI.Facets', value: generated(d.object.sections).map(facet) }), chips: generated(d.object.sections).map((s) => `facet:${s.id}`) }),
    facet: (d, id) => { const list = generated(d.object.sections); const s = list.find((q) => q.id === id); return { term: 'UI.Facets', sub: s.label, text: s.forms ? 'A collection of field groups. Each group becomes a small form.' : s.chart ? 'Points to the chart of a child entity.' : 'Points to the table of a child entity.', blocks: on(d.entity, { term: 'UI.Facets', value: [facet(s), ...more(list.length - 1, 'other section')] }), chips: ['Facets', ...(s.forms ? s.forms.map((f) => `group:${f.id}`) : [`child:${id}`])] }; },
    group: (d, id) => { const [s, f] = d.object.sections.flatMap((q) => (q.forms || []).map((g) => [q, g])).find(([, g]) => g.id === id); const edit = f.fields.some((p) => d.fields[p].edit); return { term: 'UI.FieldGroup', sub: f.label, text: `Fields that belong together.${edit ? ' While editing, each field that may change turns into the input for its type.' : ''}`, blocks: [...on(d.entity, { term: 'UI.FieldGroup', q: id, value: rec(null, { Data: f.fields.map((p) => dataField(d.fields, { p })) }) }), ...f.fields.flatMap((p) => element(d.entity, d.fields, p))], chips: [`facet:${s.id}`, ...(d.key === 'sales' && edit ? ['SideEffects'] : [])] }; },
    child: (d, id) => { const { table, label } = tableOf(d, id); const fields = typeof table.fields === 'function' ? table.fields() : table.fields; return { term: 'UI.LineItem', sub: label, text: `The same term as the main table, on the entity ${table.entity} that hangs below the document.`, blocks: [...on(table.entity, { term: 'UI.LineItem', value: generated(table.columns).map((c) => dataField(fields, c)) }, ...table.columns.filter((c) => c.p).flatMap((c) => behind(fields, c.p))), ...(table.stream ? STREAM(table.entity) : table.columns.filter((c) => c.p && ['image', 'connected'].includes(fields[c.p].type)).flatMap((c) => element(table.entity, fields, c.p)))], ...(table.stream ? { docs: [doc('Enabling stream support', 'enabling-stream-support-b236d32'), doc('Enabling the upload', 'enabling-the-upload-functionality-d59dbec')] } : {}), chips: ['Facets'] }; },
    Draft: (d) => ({ term: 'Common.DraftRoot', text: 'Turns on drafts: every change is kept on the server until you save or discard it. In CAP the short form is @odata.draft.enabled.', blocks: on(d.entity, { term: 'Common.DraftRoot', value: rec(null, { EditAction: `${d.service}.draftEdit`, PreparationAction: `${d.service}.draftPrepare`, ActivationAction: `${d.service}.draftActivate` }) }), chips: d.key === 'sales' ? ['SideEffects', 'ext:onBeforeSave'] : [] }),
    SideEffects: (d) => ({ term: 'Common.SideEffects', text: 'Says what to read again after a change. Edit the date or a quantity, and promise, availability and net value follow.', blocks: on(d.entity, { term: 'Common.SideEffects', q: 'DateOrItem', value: rec(null, { SourceProperties: [prop('RequestedDeliveryDate')], SourceEntities: [{ t: 'nav', p: '_Item' }], TargetProperties: ['PromisedDeliveryDate', 'AvailabilityStatus', 'TotalNetAmount'] }) }), chips: ['group:Delivery'] }),
  };
  const doc = (label, slug) => FE.sample.doc(label, slug);
  const MICRO = { Radial: ['Radial micro chart', 'radial-micro-chart-1d7cebc'], Harvey: ['Harvey micro chart', 'harvey-micro-chart-de4f8bf'], Bullet: ['Bullet micro chart', 'bullet-micro-chart-b915166'], Area: ['Area micro chart', 'area-micro-chart-1467f2b'], Line: ['Line micro chart', 'line-micro-chart-e5cb2af'], Column: ['Column micro chart', 'column-micro-chart-1a4ecb8'], Stacked: ['Stacked bar micro chart', 'stacked-bar-micro-chart-9c93837'], Comparison: ['Comparison micro chart', 'comparison-micro-chart-9d126f1'] };
  const SAY = {
    micro: 'A small chart without own code. UI.Chart chooses the kind, UI.DataPoint supplies value, target and colour.', rating: 'A data point drawn as stars. TargetValue says how many there are.', progress: 'A data point drawn as a progress bar: a value out of a target.',
    multi: 'Several fields below each other in one column, from a field group.', connected: 'Two values as one text. The template says what stands between them.', image: 'The property holds the address of a picture, and one annotation shows it.',
  };
  const chartOf = (title, dimension) => rec(null, { Title: title, ChartType: en('UI.ChartType', 'Bar'), Dimensions: [prop(dimension)], DynamicMeasures: [target('@Analytics.AggregatedProperty#NetValue')] });
  const aggregated = (measure) => ({ term: 'Analytics.AggregatedProperty', q: 'NetValue', value: rec(null, { Name: 'NetValue', AggregationMethod: 'sum', AggregatableProperty: prop(measure) }) });
  const STREAM = (entity) => [{ on: entity, element: 'Content', items: [{ term: 'Core.MediaType', value: path('MediaType') }, { term: 'Core.ContentDisposition', value: rec(null, { Filename: path('FileName') }) }] }];
  const dates = (d) => { const list = [...d.filters, ...(d.moreFilters || [])].filter((p) => d.fields[p].type === 'date'); return list.length ? [{ term: 'Capabilities.FilterRestrictions', value: rec(null, { FilterExpressionRestrictions: list.map((p) => rec(null, { Property: prop(p), AllowedExpressions: 'SingleRange' })) }) }] : []; };
  // Fields that make no sense as a filter are left out of Adapt filters.
  const hiddenFilter = (d) => { const p = Object.keys(d.fields).find((q) => ['micro', 'image'].includes(d.fields[q].type)); return p ? [{ on: d.entity, element: p, items: [{ term: 'UI.HiddenFilter', value: true }] }] : []; };
  const facet = (s) => {
    if (s.chart) return rec('UI.ReferenceFacet', { ID: s.id, Label: s.label, Target: target(`${s.chart.nav}/@UI.Chart`) });
    if (s.forms) return rec('UI.CollectionFacet', { ID: s.id, Label: s.label, Facets: s.forms.map((f) => rec('UI.ReferenceFacet', { ID: f.id, Label: f.label, Target: target(`@UI.FieldGroup#${f.id}`) })) });
    if (s.subs) return rec('UI.CollectionFacet', { ID: s.id, Label: s.label, Facets: generated(s.subs).map((q) => rec('UI.ReferenceFacet', { ID: q.id, Label: q.label, Target: target(`${q.table.nav}/@UI.LineItem`) })) });
    return rec('UI.ReferenceFacet', { ID: s.id, Label: s.label, Target: target(`${s.table.nav}/@UI.LineItem`) });
  };
  const tableOf = (d, id) => d.object.sections.flatMap((s) => [s, ...(s.subs || [])]).find((s) => s.id === id && s.table) || d.object.sections.find((s) => s.id === id).subs.find((s) => s.table);
  const quickContact = () => ({ term: 'Communication.Contact', sub: 'Contact', text: 'Press a name and the contact card opens. It is defined once, on the entity Customer.', blocks: [CONTACT], docs: [doc('Adding a contact quick view to a table', 'adding-a-contact-quick-view-to-a-table-677fbde')] });
  const quick = (what) => {
    const [entity, fields] = SHARED[what];
    return { term: 'UI.QuickViewFacets', sub: entity, text: `Press a ${what} anywhere in the app and this card opens. It is defined once, on the entity ${entity}.`, blocks: on(entity, { term: 'UI.QuickViewFacets', value: [rec('UI.ReferenceFacet', { Label: entity, Target: target('@UI.FieldGroup#Card') })] }, { term: 'UI.FieldGroup', q: 'Card', value: rec(null, { Data: fields.map((p) => rec('UI.DataField', { Value: path(p) })) }) }), chips: what === 'material' ? ['ext:navTargets', 'ext:navContext'] : [] };
  };
  const VOC = 'https://github.com/SAP/odata-vocabularies/blob/main/vocabularies/';

  FE.anno = (id) => {
    const isQuick = id.startsWith('quick:');
    const [key, rest] = isQuick ? ['sales', id] : id.split('/');
    const def = FE.defs[key]; const [head, arg] = rest.split(':');
    const part = isQuick ? (arg === 'contact' ? quickContact() : quick(arg)) : parts[head](def, arg);
    const files = []; const page = ['SelectionFields', 'SelectionVariant', 'LineItem', 'massEdit', 'KPI', 'VisualFilter', 'Chart', 'Tree'].includes(head) ? def.list : def.page;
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
    const names = { SelectionFields: 'Filter bar', SelectionVariant: 'Tabs', LineItem: 'Table', HeaderInfo: 'Title', Identification: 'Actions in the title', HeaderFacets: 'Header', Facets: 'Sections', Draft: 'Draft', SideEffects: 'Side effects', massEdit: 'Mass edit', KPI: 'Key figures', VisualFilter: 'Visual filters', Chart: 'Chart', Tree: 'Tree table', Determining: 'Actions in the footer', Related: 'Related apps' };
    if (names[head]) return names[head];
    const { sub } = FE.anno(id);
    return head === 'quick' ? `Card: ${sub}` : head === 'action' ? `Action: ${sub}` : head === 'more' ? `Show more: ${sub}` : head === 'group' ? `Form: ${sub}` : head === 'child' ? `Table: ${sub}` : sub;
  };
})();
