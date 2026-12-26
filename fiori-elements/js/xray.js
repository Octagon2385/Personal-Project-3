// X-ray turns the screen into an assembly drawing: every part gets a number, an outline that
// says whether it is generated or custom, and its code in the panel.
(() => {
  'use strict';
  const FE = window.FE;
  const { h, icon, ui } = FE;
  const ext = FE.ext;
  const X = FE.xray;
  const root = document.documentElement;
  const stage = () => document.getElementById('stage');
  const isSeen = (el) => el.offsetParent !== null && !el.closest('[hidden], .is-over');
  let using = false;

  // Numbers follow the order on the screen. Small parts inside others keep theirs for when they are pointed at.
  X.parts = () => {
    const ids = new Map();
    stage().querySelectorAll('[data-x]').forEach((el) => { if (isSeen(el) && !ids.has(el.dataset.x)) ids.set(el.dataset.x, ids.size + 1); });
    return [...ids].map(([id, n]) => ({ id, n }));
  };
  const decorate = () => {
    if (!X.on) return;
    const numbers = new Map(X.parts().map(({ id, n }) => [id, n]));
    stage().querySelectorAll('[data-x]').forEach((el) => {
      const id = el.dataset.x; const { look, name, icon: sign, home } = X.KINDS[X.kind(id)];
      el.classList.add('xr', `xr--${look}`); el.classList.toggle('xr--sub', !!el.dataset.xs); el.classList.toggle('is-selected', id === X.selected);
      el.querySelector(':scope > .xtag')?.remove();
      if (el.matches('button, a')) return;
      el.prepend(h('button', { type: 'button', class: `xtag xtag--${look}`, 'data-fk': `x:${id}`, tabindex: el.dataset.xs ? '-1' : null, 'aria-label': `Part ${numbers.get(id) || ''}, ${name}: ${el.dataset.xl}. Show ${home ? 'how it is made' : 'code'}`, onclick: (e) => { e.stopPropagation(); e.preventDefault(); X.select(id); } },
        h('span', { class: `ball ball--${look}` }, numbers.get(id) || icon(sign)), h('span', { class: 'xtag__l' }, el.dataset.xl)));
    });
  };
  const clean = () => stage().querySelectorAll('.xr').forEach((el) => { el.classList.remove('xr', 'xr--anno', 'xr--ext', 'xr--bb', 'xr--sub', 'is-selected', 'is-hint'); el.querySelector(':scope > .xtag')?.remove(); });
  X.hint = (id, on) => stage().querySelectorAll(`[data-x="${CSS.escape(id)}"]`).forEach((el) => el.classList.toggle('is-hint', on));
  X.select = (id) => {
    X.selected = id; X.tab = 'inspect'; X.open = true;
    stage().querySelectorAll('[data-x]').forEach((el) => el.classList.toggle('is-selected', el.dataset.x === id));
    X.panel(); FE.app.shell();
  };
  // After going to another page, a part that isn't there has nothing to say.
  X.moved = () => { if (!X.open || X.tab !== 'inspect') return; if (X.selected && X.kind(X.selected) !== 'ext' && !X.parts().some((p) => p.id === X.selected)) X.selected = null; X.panel(); };
  // Presses a control for the visitor, although presses select parts while X-ray is on.
  X.press = (el) => { using = true; el.click(); using = false; };
  X.jump = async (id) => {
    if (FE.phone()) X.open = false;
    X.selected = `ext:${id}`; X.tab = X.open ? 'inspect' : X.tab; X.panel();
    const found = await FE.jump(id);
    X.panel(); FE.app.shell();
    return found;
  };

  // While X-ray is on, pointing explains a part and pressing it opens the code. ---------------------------------
  const partOf = (e) => (X.on && !using && !e.target.closest('[data-pass], .xtag') ? e.target.closest('[data-x]') : null);
  const explain = (el, left, top) => { const id = el.dataset.x; const kind = X.kind(id); ui.tip(left, top, [kind === 'ext' ? ext.get(id.slice(4)).name : el.dataset.xl, `${X.KINDS[kind].name}. ${X.KINDS[kind].say}.`]); };
  let pointed = null;
  const point = (el) => { if (pointed === el) return; pointed?.classList.remove('is-pointed'); pointed = el; el?.classList.add('is-pointed'); if (!el) ui.tip(); };
  const listen = () => {
    const host = stage();
    host.addEventListener('click', (e) => { if (!X.on || using || e.target.closest('[data-pass], .xtag')) return; const el = partOf(e); e.preventDefault(); e.stopPropagation(); if (el) X.select(el.dataset.x); }, true);
    host.addEventListener('keydown', (e) => { if (!['Enter', ' '].includes(e.key)) return; const el = partOf(e); if (el) { e.preventDefault(); e.stopPropagation(); X.select(el.dataset.x); } }, true);
    host.addEventListener('pointermove', (e) => { if (!X.on || e.pointerType === 'touch') return; const el = e.target.closest('[data-pass]') ? null : e.target.closest('[data-x]'); point(el); if (el) explain(el, e.clientX, e.clientY); });
    host.addEventListener('pointerleave', () => point(null));
    host.addEventListener('focusin', (e) => { if (!X.on || !e.target.matches(':focus-visible')) return; const el = e.target.closest('[data-x]'); point(el); if (el) { const box = e.target.getBoundingClientRect(); explain(el, box.left + box.width / 2, box.top); } });
    host.addEventListener('focusout', () => X.on && point(null));
  };

  // Switching on: a light passes over the screen and leaves the drawing behind. -----------------------------------
  const apply = (on) => {
    X.on = on; root.dataset.xray = on ? 'on' : 'off'; X.selected = null; ui.tip();
    if (on) { X.tab = 'inspect'; X.open = innerWidth >= 1000; } else { clean(); X.open = false; }
    X.panel(); FE.app.apply(true); decorate(); X.panel();
  };
  const canMove = () => document.startViewTransition && !FE.reduced() && !document.hidden;
  X.set = (on) => {
    if (!canMove()) { apply(on); return; }
    root.classList.add('vt-scan', on ? 'vt-scan-on' : 'vt-scan-off');
    const end = () => root.classList.remove('vt-scan', 'vt-scan-on', 'vt-scan-off');
    document.startViewTransition(() => apply(on)).finished.then(end, end);
  };

  // All on or all off: the custom parts lift off the page, or settle on it. ------------------------------------------
  X.master = (on) => {
    const say = () => ui.toast(on ? `All ${ext.list.length} extensions are on` : 'Only the generated app is left');
    if (!canMove()) { ext.all(on); say(); return; }
    const style = h('style'); document.head.append(style); let names = [];
    const tag = () => {
      const seen = new Set();
      names = [...stage().querySelectorAll('[data-x^="ext:"]')].filter((el) => {
        const box = el.getBoundingClientRect(); const id = el.dataset.x;
        if (!isSeen(el) || el.matches('th') || seen.has(id) || box.bottom < 0 || box.top > innerHeight || el.parentElement.closest('[data-x^="ext:"]')) return false;
        seen.add(id); el.style.viewTransitionName = id.replace(':', '-'); return true;
      }).map((el) => el.style.viewTransitionName);
    };
    if (!on) tag();
    root.classList.add('vt-ext');
    const end = () => { root.classList.remove('vt-ext'); style.remove(); stage().querySelectorAll('[data-x]').forEach((el) => { el.style.viewTransitionName = ''; }); say(); };
    document.startViewTransition(() => {
      ext.all(on); if (on) tag();
      style.textContent = names.map((name, i) => (on ? `::view-transition-new(${name}){animation:part-in .45s cubic-bezier(.2,.9,.3,1) ${120 + i * 45}ms both}` : `::view-transition-old(${name}){animation:part-out .45s cubic-bezier(.5,0,.8,.4) ${i * 45}ms both}`)).join('');
    }).finished.then(end, end);
  };

  let waiting = 0;
  X.attach = () => {
    listen();
    FE.on('drawn', () => { if (X.on && !waiting) waiting = requestAnimationFrame(() => { waiting = 0; decorate(); }); });
    document.getElementById('panel').addEventListener('keydown', (e) => { if (e.key === 'Escape') X.close(); });
  };
})();
