// The code box: a tab for each file, colours, and lines that light up when they change.
(() => {
  'use strict';
  const FE = window.FE;
  const { h, ui } = FE;
  // Groups in each rule: comment, string, value, name, keyword, number.
  const NEVER = '([^\\s\\S])';
  const TEXT = '("(?:[^"\\\\]|\\\\.)*"|`[^`]*`)';
  const RULES = {
    cds: "(\\/\\/.*)|('(?:[^']|'')*')|(#[A-Za-z]\\w*)|(@[A-Za-z][\\w.]*|\\b(?:UI|Common|Communication|Core|Measures|Capabilities|Aggregation|Hierarchy|Analytics)\\.[\\w.]+)|(\\b(?:annotate|with|true|false)\\b)|(\\b\\d+\\b)",
    xml: `(<!--.*?-->)|("[^"]*"?)|${NEVER}|(<\\/?[\\w:.]+|\\/?>)|(\\b[\\w:]+(?==))|${NEVER}`,
    json: `${NEVER}|("(?:[^"\\\\]|\\\\.)*"(?!\\s*:))|${NEVER}|("(?:[^"\\\\]|\\\\.)*"(?=\\s*:))|(\\b(?:true|false|null)\\b)|(\\b\\d+\\b)`,
    ts: `(\\/\\/.*|\\/\\*\\*.*)|${TEXT}|${NEVER}|(\\b(?:overrides|getExtensionAPI|editFlow|routing|viewState|share|intentBasedNavigation)\\b)|(\\b(?:import|from|export|default|class|extends|static|private|function|return|const|if|else|async|await|new|throw|this|void|as|true|false)\\b)|(\\b\\d+\\b)`,
    props: `${NEVER}|(=.*)|${NEVER}|(^[\\w.]+)|${NEVER}|${NEVER}`,
  };
  const NAMES = ['c', 's', 'v', 'n', 'k', 'd'];
  let last = { key: null, lines: [] };

  const draw = (text, lang, key) => {
    const lines = text.split('\n'); const old = last.key === key ? new Set(last.lines) : null;
    last = { key, lines };
    return h('pre', { class: 'code', tabindex: '0', 'aria-label': 'Code' }, h('code', {}, lines.map((line) => {
      const out = h('span', { class: `ln${old && !old.has(line) ? ' is-new' : ''}` }); let at = 0;
      for (const m of line.matchAll(new RegExp(RULES[lang], 'g'))) {
        out.append(line.slice(at, m.index)); at = m.index + m[0].length;
        out.append(h('span', { class: `t-${NAMES[m.slice(1).findIndex((group) => group !== undefined)]}` }, m[0]));
      }
      out.append(`${line.slice(at)}\n`);
      return out;
    })));
  };

  const chosen = {};
  // `group` keeps the chosen file while the visitor goes from part to part.
  FE.codeBox = (files, id, group, redraw) => {
    if (!files.length) return null;
    const now = files.find((f) => f.name === chosen[group]) || files.find((f) => f.own) || files[0];
    return h('section', { class: 'codebox', 'aria-label': 'Code' },
      h('div', { class: 'codebox__t' }, h('div', { class: 'codebox__f', role: 'group', 'aria-label': 'File' }, files.map((f) => h('button', { type: 'button', class: 'ctab', 'aria-pressed': String(f === now), 'data-fk': `file:${f.name}`, onclick: () => { chosen[group] = f.name; redraw(); } }, f.name))),
        ui.btn('', () => FE.copy(now.code, 'Code copied'), { kind: 'ghost', iconName: 'copy', title: 'Copy code', fk: 'copycode' })),
      now.path && h('p', { class: 'codebox__p' }, now.path), draw(now.code, now.lang, `${id}|${now.name}`));
  };
})();
