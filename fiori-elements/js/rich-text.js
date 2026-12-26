// A small text editor with bold, italic and a list: what the RichTextEditor building block offers.
(() => {
  'use strict';
  const FE = window.FE;
  const { h, ui } = FE;
  // Only these tags stay in a note, whatever is pasted.
  const KEEP = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', UL: 'ul', LI: 'li', BR: 'br', P: 'p', DIV: 'p' };
  const copy = (from, to) => from.childNodes.forEach((n) => { if (n.nodeType === 3) { to.append(n.textContent); return; } if (n.nodeType !== 1 || ['SCRIPT', 'STYLE'].includes(n.tagName)) return; const tag = KEEP[n.tagName]; if (!tag) { copy(n, to); return; } const el = document.createElement(tag); copy(n, el); to.append(el); });
  const clean = (html) => { const doc = new DOMParser().parseFromString(html, 'text/html'); const out = h('div'); copy(doc.body, out); return out; };
  FE.richText = (id, value, onsave) => {
    const pad = h('div', { class: 'rte__p', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note for the driver', 'data-fk': id, 'data-empty': 'Write what the driver has to know' }, [...clean(value).childNodes]);
    const save = () => onsave(clean(pad.innerHTML).innerHTML);
    pad.addEventListener('input', save);
    pad.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    const tool = (command, iconName, title) => ui.btn('', () => { pad.focus(); document.execCommand(command); save(); }, { kind: 'ghost', iconName, title, fk: `${id}:${command}`, attrs: { onmousedown: (e) => e.preventDefault() } });
    return h('div', { class: 'rte', ...FE.x('bb:secNote:RichTextEditor', 'macros:RichTextEditor') }, h('div', { class: 'rte__t', role: 'toolbar', 'aria-label': 'Format' }, tool('bold', 'bold', 'Bold'), tool('italic', 'italic', 'Italic'), tool('insertUnorderedList', 'bullets', 'List')), pad);
  };
})();
