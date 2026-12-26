// The register of extensions: what each one is, where it lives, its code and its documentation.
// Screens ask FE.ext.on(id) before they draw one, so switching it off really removes it.
(() => {
  'use strict';
  const FE = window.FE;
  const DOCS = 'https://github.com/SAP-docs/sapui5/blob/main/docs/06_SAP_Fiori_Elements/';
  FE.DOCS = DOCS;
  const NS = 'corvane.o2d.ext';

  // JSON with short objects kept on one line.
  const json = (v, d = 0) => {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    const list = Array.isArray(v); if (!Object.keys(v).length) return list ? '[]' : '{}';
    const flat = list ? `[${v.map((x) => json(x)).join(', ')}]` : `{ ${Object.entries(v).map(([k, x]) => `"${k}": ${json(x)}`).join(', ')} }`;
    if (flat.length < 48 && !flat.includes('\n')) return flat;
    const pad = '  '.repeat(d + 1);
    const body = list ? v.map((x) => pad + json(x, d + 1)) : Object.entries(v).map(([k, x]) => `${pad}"${k}": ${json(x, d + 1)}`);
    return `${list ? '[' : '{'}\n${body.join(',\n')}\n${'  '.repeat(d)}${list ? ']' : '}'}`;
  };
  FE.json = json;
  const indent = (text, n) => text.trim().split('\n').map((l) => (l ? '    '.repeat(n) + l : l)).join('\n');

  // Builders for the code samples ---------------------------------------------------------------
  const code = (FE.sample = {
    NS,
    fragment: (name) => `${NS}.fragment.${name}`,
    line: '@com.sap.vocabularies.UI.v1.LineItem',
    filters: '@com.sap.vocabularies.UI.v1.SelectionFields',
    group: (qualifier) => `@com.sap.vocabularies.UI.v1.FieldGroup#${qualifier}`,
    manifest: (page, settings) => ({ name: 'manifest.json', lang: 'json', path: `sap.ui5 / routing / targets / ${page} / options / settings`, code: json(settings) }),
    app: (path, value) => ({ name: 'manifest.json', lang: 'json', path, code: json(value) }),
    hookup: (template, name) => ({
      name: 'manifest.json', lang: 'json', path: 'sap.ui5 / extends / extensions',
      code: json({ 'sap.ui.controllerExtensions': { [`sap.fe.templates.${template}.${template}Controller`]: { controllerName: `${NS}.controller.${name}` } } }),
    }),
    xml: (name, body, ns = '') => ({
      name: `${name}.fragment.xml`, lang: 'xml', own: true,
      code: `<core:FragmentDefinition\n    xmlns="sap.m"\n    xmlns:core="sap.ui.core"${ns.split(' ').filter(Boolean).map((n) => `\n    ${n}`).join('')}>\n${indent(body, 1)}\n</core:FragmentDefinition>`,
    }),
    // A controller extension. `overrides` replaces hooks of the framework, `methods` are own handlers.
    ext: (template, name, { overrides, methods, imports = [] }) => ({
      name: `${name}.controller.ts`, lang: 'ts', own: true,
      code: [
        `import ExtensionAPI from "sap/fe/templates/${template}/ExtensionAPI";`,
        'import ControllerExtension from "sap/ui/core/mvc/ControllerExtension";',
        ...imports.map((path) => `import ${path.split('/').pop()} from "${path}";`),
        '', `/** @namespace ${NS}.controller */`,
        `export default class ${name} extends ControllerExtension<ExtensionAPI> {`,
        overrides && `    static overrides = {\n${indent(overrides, 2)}\n    };`, methods && indent(methods, 1), '}',
      ].filter((l) => l || l === '').join('\n'),
    }),
    module: (name, body, imports = []) => ({
      name: `${name}.ts`, lang: 'ts', own: true,
      code: [...['sap/fe/core/ExtensionAPI', ...imports].map((path) => `import ${path.split('/').pop()} from "${path}";`), '', body.trim()].join('\n'),
    }),
    doc: (label, slug) => ({ label, url: `${DOCS}${slug}.md` }),
    api: (name) => ({ label: `API reference: ${name.split('.').pop()}`, url: `https://ui5.sap.com/#/api/${name}` }),
    MACROS: 'xmlns:macros="sap.fe.macros"',
    OWN: 'xmlns:own="corvane.o2d.control"',
  });
  code.actions = code.doc('Adding custom actions', 'adding-custom-actions-using-extension-points-7619517');
  code.columns = code.doc('Adding custom columns to tables', 'adding-custom-columns-to-tables-b0e65da');
  code.sections = code.doc('Extension points for sections', 'extension-points-for-sections-on-the-object-page-92ad996');
  code.views = code.doc('Extension points for views on the list report', 'extension-points-for-views-on-the-list-report-page-eb37203');
  code.hooks = code.doc('Using custom code before standard operations', 'using-custom-code-before-standard-operations-877e5ff');

  // The register ------------------------------------------------------------------------------------
  const list = [];
  const ownLines = (e) => e.files.filter((f) => f.own).reduce((n, f) => n + f.code.split('\n').filter((l) => l.trim()).length, 0);
  const ext = (FE.ext = {
    list,
    groups: [['list', 'List report'], ['object', 'Object page'], ['logic', 'Behaviour'], ['page', 'Pages and layout'], ['user', 'Key users']],
    kinds: { fragment: 'XML fragment', controller: 'TypeScript', setting: 'Manifest only', page: 'Own page' },
    // Every entry: group, app, kind, name, point, affects, text, files, docs, and optionally since and tryIt.
    add: (id, entry) => list.push({ id, on: true, docs: [], ...entry }),
    get: (id) => list.find((e) => e.id === id),
    on: (id) => { const e = ext.get(id); if (!e) throw new Error(`Unknown extension ${id}`); return e.on; },
    set: (id, value) => { ext.get(id).on = value; FE.emit('ext', id); },
    all: (value) => { list.forEach((e) => { e.on = value; }); FE.emit('ext', null); },
    count: () => list.filter((e) => e.on).length,
    lines: () => list.filter((e) => e.on).reduce((n, e) => n + ownLines(e), 0),
    ownLines,
  });
})();
