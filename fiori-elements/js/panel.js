// The panel on the right: inspect one part, the catalogue of extensions, and the limits.
(() => {
  'use strict';
  const FE = window.FE;
  const { h, icon, ui } = FE;
  const ext = FE.ext;
  const X = (FE.xray = { on: false, open: false, tab: 'inspect', selected: null });
  const el = () => document.getElementById('panel');

  // The first three are for the apps, the last two for the home page. `look` is the way they are outlined.
  X.KINDS = {
    anno: { look: 'anno', icon: 'at', name: 'Generated', say: 'SAP draws it from an annotation' }, ext: { look: 'ext', icon: 'puzzle', name: 'Custom', say: 'Own code in a documented place' }, bb: { look: 'bb', icon: 'block', name: 'Building block', say: 'Placed by own code, drawn by SAP' },
    std: { look: 'anno', icon: 'gear', name: 'Standard', say: 'Comes with SAP, set up without code', home: true }, own: { look: 'ext', icon: 'puzzle', name: 'Custom', say: 'Own code in a documented place', home: true },
  };
  X.kind = (id) => (id.match(/^(ext|bb|std|own):/) || [])[1] || 'anno';
  X.look = (id) => X.KINDS[X.kind(id)].look;
  const key = (kind) => h('span', { class: `xkey xkey--${X.KINDS[kind].look}` }, icon(X.KINDS[kind].icon));
  const label = (id) => FE.homeParts.title(id) || FE.anno.label(id);

  // Everything the panel says about one part ---------------------------------------------------------------
  const BLOCKS = {
    Chart: ['the-chart-building-block-52d065a', 'Reads UI.Chart and draws the chart with its toolbar.'], Table: ['the-table-building-block-3801656', 'Reads UI.LineItem and draws the table, with sorting, filtering and loading.'],
    FilterBar: ['the-filterbar-building-block-7838611', 'Reads UI.SelectionFields and filters the table it is linked to.'], Status: ['the-status-building-block-8d8d810', 'Reads one UI.DataPoint and shows its value, colour and icon.'],
    AlwaysEditableField: ['the-alwayseditablefield-building-block-67add6d', 'A field that can be changed without Edit. Your code saves the value.'], RichTextEditor: ['the-richtexteditor-building-block-7bd2767', 'A text editor with formatting. The app chooses the buttons.'],
  };
  X.info = (id) => {
    if (X.KINDS[X.kind(id)].home) return FE.homeParts.info(id);
    if (X.kind(id) === 'ext') { const e = ext.get(id.slice(4)); return { title: e.name, sub: `${ext.kinds[e.kind]}, ${e.point}`, text: e.text, files: e.files, docs: e.docs, ext: e, chips: [] }; }
    if (X.kind(id) === 'bb') {
      const [, owner, block] = id.split(':'); const e = ext.get(owner); const [slug, text] = BLOCKS[block];
      const tag = e.files.map((f) => f.code.match(new RegExp(`^ *<macros:${block}\\b[\\s\\S]*?/>`, 'm'))).find(Boolean)[0]; const indent = tag.match(/^ */)[0].length;
      const code = tag.split('\n').map((line) => line.slice(indent)).join('\n');
      return { title: `macros:${block}`, sub: `Inside ${e.name}`, text, files: [{ name: 'XML', lang: 'xml', code }], docs: [FE.sample.doc(`The ${block} building block`, slug)], chips: [`ext:${owner}`] };
    }
    return FE.anno(id);
  };
  const outside = (d) => h('a', { class: 'link', href: d.url, target: '_blank', rel: 'noopener' }, d.label, icon('external'), h('span', { class: 'sr' }, ' (new tab)'));
  const chips = (list) => h('div', { class: 'chips' }, list.map((id) => h('button', { type: 'button', class: 'chip', 'data-fk': `chip:${id}`, onclick: () => { X.select(id); FE.reach(id); } }, label(id))));
  // Columns and filters can be switched here: the screen and the annotation change together.
  const choices = (id) => {
    const [app, part] = id.split('/'); const what = { LineItem: 'cols', SelectionFields: 'fields' }[part]; if (!what) return null;
    return h('fieldset', { class: 'livebox' }, h('legend', {}, what === 'cols' ? 'Try it: change the columns' : 'Try it: change the filters'), FE.list.choices(app, what).map((c) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.on, 'data-fk': `live:${c.label}`, onchange: () => { c.toggle(); X.panel(); } }), h('span', { class: 'box' }, icon('check')), h('span', {}, c.label))));
  };
  const details = (id) => {
    const info = X.info(id); const kind = X.kind(id); const e = info.ext;
    return [h('button', { type: 'button', class: 'xback', 'data-fk': 'xback', onclick: () => X.select(null) }, icon('left'), 'All parts'),
      h('div', { class: 'xhead' }, key(kind), h('div', {}, h('p', { class: 'xhead__k' }, X.KINDS[kind].name), h('h2', { tabindex: '-1' }, info.title), info.sub && h('p', { class: 'dim' }, info.sub))), h('p', {}, info.text),
      e && h('dl', { class: 'xfacts' }, h('div', {}, h('dt', {}, 'Affects'), h('dd', {}, e.affects)), h('div', {}, h('dt', {}, 'Own code'), h('dd', {}, ext.ownLines(e) ? FE.plural(ext.ownLines(e), 'line') : 'None')), e.since && h('div', {}, h('dt', {}, 'Needs SAPUI5'), h('dd', {}, `${e.since} or later`))),
      e && h('div', { class: 'xact' }, ui.switch('Switched on', e.on, (on) => ext.set(e.id, on), { fk: 'xon' }), ui.btn('Show it', () => X.jump(e.id), { fk: 'xjump', disabled: !e.on, iconName: 'right' })),
      e && e.tryIt && h('p', { class: 'xtry' }, h('b', {}, 'Try it. '), e.tryIt),
      info.how && h('section', {}, h('h3', {}, kind === 'own' ? 'How to build it' : 'How to set it up'), h('ol', { class: 'steps' }, info.how.map((step) => h('li', {}, step)))),
      choices(id), FE.codeBox(info.files, id, kind, X.panel),
      info.here && h('p', { class: 'xtry' }, h('b', {}, 'Good to know. '), info.here),
      info.chips.length > 0 && h('section', {}, h('h3', {}, 'Belongs with'), chips(info.chips)), h('section', {}, h('h3', {}, 'Read more'), h('ul', { class: 'docs' }, info.docs.map((d) => h('li', {}, outside(d)))))];
  };
  const index = () => {
    const parts = X.parts(); const home = FE.app.route.page === 'home'; const own = parts.filter((p) => X.look(p.id) !== 'anno').length; const rest = parts.length - own;
    const row = ({ id, n }) => h('li', {}, h('button', { type: 'button', class: 'xpart', 'data-fk': `part:${id}`, onclick: () => { X.select(id); FE.reach(id); }, onpointerenter: () => X.hint(id, true), onpointerleave: () => X.hint(id, false) },
      h('span', { class: `ball ball--${X.look(id)}` }, n), h('span', {}, X.kind(id) === 'bb' ? `macros:${id.split(':')[2]}` : label(id)), h('small', {}, X.KINDS[X.kind(id)].name)));
    return [h('h2', {}, 'What draws this screen'),
      h('p', {}, home ? `${rest} parts come with SAP, ${own} are custom. Point at a part to see what it is, press it to see how it is made.` : `${rest} parts are generated, ${own} are custom. Point at a part to see what it is, press it to see the code.`),
      h('ul', { class: 'xlegend' }, Object.entries(X.KINDS).filter(([, k]) => !!k.home === home).map(([kind, k]) => h('li', {}, key(kind), h('span', {}, h('b', {}, k.name), h('small', {}, k.say))))),
      h('ol', { class: 'xparts' }, parts.map(row)),
      home && [h('section', {}, h('h3', {}, 'Different in a real launchpad'), h('ul', { class: 'says' }, FE.homeParts.notes.map(({ head, text, doc }) => h('li', {}, h('b', {}, head), h('p', {}, text), doc && outside(doc))))),
        h('section', {}, h('h3', {}, 'Look inside an app'), h('div', { class: 'chips' }, ['sales', 'purchases', 'invoices'].map((app) => h('button', { type: 'button', class: 'chip', 'data-fk': `in:${app}`, onclick: () => FE.app.go(app) }, FE.defs[app].title))))]];
  };

  // Catalogue ---------------------------------------------------------------------------------------------------
  const item = (e) => h('li', { class: `cat__i${e.on ? '' : ' is-off'}`, 'data-cat': e.id },
    h('button', { type: 'button', class: 'cat__t', 'data-fk': `cat:${e.id}`, onclick: () => X.select(`ext:${e.id}`) }, h('b', {}, e.name), h('small', {}, `${ext.kinds[e.kind]}, ${ext.ownLines(e) ? FE.plural(ext.ownLines(e), 'line') : 'no code'}. ${e.affects}${e.since ? `. From ${e.since}` : ''}`)),
    ui.btn('Show', () => X.jump(e.id), { kind: 'ghost', disabled: !e.on, fk: `jump:${e.id}`, attrs: { 'aria-label': `Show ${e.name}` } }), ui.switch(e.name, e.on, (on) => ext.set(e.id, on), { hideLabel: true, fk: `on:${e.id}` }));
  const catalogue = () => {
    const n = ext.count(); const total = ext.list.length;
    const big = (on, name, say) => h('button', { type: 'button', class: 'mbtn', 'aria-pressed': String(n === (on ? total : 0)), 'data-fk': `master:${on}`, onclick: () => X.master(on) }, h('b', {}, name), h('small', {}, say));
    return [h('h2', {}, `${total} extensions`), h('p', {}, 'Every place where own code or own settings take over from what SAP generates. Switch one off to see the page without it.'),
      h('div', { class: 'master', role: 'group', 'aria-label': 'All extensions' }, big(false, 'As generated', 'All off'), big(true, 'Fully extended', 'All on')),
      h('p', { class: 'dim' }, `${n} of ${total} are on, with ${FE.fmt.num(ext.lines())} lines of own code in the samples. Own controls such as the map and the timeline come on top.`),
      ext.groups.map(([group, name]) => h('section', { class: 'cat' }, h('h3', {}, name), h('ul', {}, ext.list.filter((e) => e.group === group).map(item))))];
  };

  // Limits ----------------------------------------------------------------------------------------------------------
  const GUIDE = 'https://github.com/SAP-docs/sapui5/blob/main/docs/02_Read-Me-First/';
  const FACTS = [
    ['Extensions are the last resort.', 'Use them \u201cwith caution and only if you cannot produce the required behavior by other means\u201d.', `${FE.DOCS}read-before-extending-a-generated-app-d9c146a.md`, 'Read before extending'],
    ['What you add is yours to look after.', 'Layout, data binding and busy handling inside an extension are the job of the app, not of SAP.', `${FE.DOCS}read-before-extending-a-generated-app-d9c146a.md`, 'Read before extending'],
    ['Only the extensionAPI is supported.', 'Code that reaches into generated controls may break with a later SAPUI5 version.', `${FE.DOCS}using-the-extensionapi-bd2994b.md`, 'Using the ExtensionAPI'],
    ['The look is not an API.', 'Generated HTML and CSS may change in patch and minor releases, so own styling on them is not safe.', `${GUIDE}compatibility-rules-91f0873.md`, 'Compatibility rules'],
    ['A list report keeps one generated view.', 'It can\u2019t be made of own tabs alone.', `${FE.DOCS}extension-points-for-views-on-the-list-report-page-eb37203.md`, 'Views on the list report'],
  ];
  const OPINION = [
    ['The order of the page is fixed.', 'Title, header, sections. A screen that is neither a list nor a document has to fight it.'],
    ['A live picture doesn\u2019t belong in a section.', 'The map here is a drawing in a box. A warehouse you can walk through, or a plan you drag into shape, needs the whole screen.'],
    ['An own page can do anything, at a price.', 'Once nothing on it is a building block, you carry the framework and get nothing back.'],
    [`${ext.list.length} extensions are too many.`, 'This app shows the range. A real one should need a handful.'],
  ];
  const limits = () => [h('h2', {}, 'Where Fiori elements stops'),
    h('section', {}, h('h3', {}, 'From the documentation'), h('ul', { class: 'says' }, FACTS.map(([head, text, url, name]) => h('li', {}, h('b', {}, head), h('p', {}, text), h('a', { class: 'link', href: url, target: '_blank', rel: 'noopener' }, name, icon('external')))))),
    h('section', {}, h('h3', {}, 'Our own view'), h('ul', { class: 'says' }, OPINION.map(([head, text]) => h('li', {}, h('b', {}, head), h('p', {}, text))))),
    h('a', { class: 'golive', href: `../freestyle/index.html#${window.SUPPLY.story.order}` }, h('b', {}, 'Open Supply Live'), h('span', {}, 'The same shortage in a freestyle UI5 app.'), icon('external')),
    h('p', { class: 'dim' }, 'SAP\u2019s advice: \u201cusing as much SAP Fiori elements as possible and as much freestyle SAPUI5 as needed\u201d. ', h('a', { class: 'link', href: `${GUIDE}developing-apps-with-modern-concepts-guidance-for-developers-4cb54eb.md`, target: '_blank', rel: 'noopener' }, 'Guidance for developers', icon('external')))];

  // The panel itself --------------------------------------------------------------------------------------------------
  const TABS = [['inspect', 'Inspect', () => (X.selected ? details(X.selected) : index())], ['ext', 'Extensions', catalogue], ['terms', 'Annotations', () => FE.terms.view()], ['limits', 'Limits', limits]];
  const tabBar = () => {
    const bar = h('div', { class: 'panel__t', role: 'tablist', 'aria-label': 'Panel' }, TABS.map(([id, name]) => h('button', { type: 'button', role: 'tab', class: 'tab', id: `pt-${id}`, 'aria-selected': String(X.tab === id), 'aria-controls': 'panelbody', tabindex: X.tab === id ? '0' : '-1', 'data-fk': `pt:${id}`, onclick: () => X.show(id) }, name)));
    ui.tabKeys(bar);
    return bar;
  };
  let drawn = '';
  X.panel = () => {
    const host = el(); host.hidden = !X.open; document.documentElement.dataset.panel = X.open ? 'open' : 'closed';
    if (!X.open) { host.replaceChildren(); drawn = ''; return; }
    const now = `${X.tab}|${X.selected}`; const top = drawn === now ? host.querySelector('.panel__b').scrollTop : 0; drawn = now;
    FE.keepFocus(() => host.replaceChildren(h('div', { class: 'panel__h' }, tabBar(), ui.btn('', X.close, { kind: 'ghost', iconName: 'close', title: 'Close panel', fk: 'pclose' })),
      h('div', { class: 'panel__b', id: 'panelbody', role: 'tabpanel', 'aria-labelledby': `pt-${X.tab}`, tabindex: '-1' }, TABS.find(([id]) => id === X.tab)[2]())));
    host.querySelector('.panel__b').scrollTop = top;
  };
  X.show = (tab) => { X.tab = tab; X.open = true; X.panel(); FE.app.shell(); };
  X.toggle = (tab) => { if (X.open && X.tab === tab) X.close(); else X.show(tab); };
  X.close = () => { X.open = false; X.panel(); FE.app.shell(); document.querySelector(`[data-fk="${X.on ? 'xray' : 'exts'}"]`).focus({ preventScroll: true }); };
})();
