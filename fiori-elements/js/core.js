// Small helpers every other file uses: DOM building, icons, dates and numbers.
(() => {
  'use strict';
  const FE = (window.FE = {});
  const S = window.SUPPLY;

  // h('button', { class: 'btn', onclick: fn, 'data-x': 'a' }, 'text', node, [nodes])
  // Children that are strings become text nodes, so data is never parsed as HTML.
  FE.h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else if (key === 'style' && typeof value === 'object') Object.entries(value).forEach(([k, v]) => el.style.setProperty(k, v));
      else if (key === 'value' && 'value' in el) el.value = value;
      else if (key === 'checked') el.checked = value;
      else el.setAttribute(key, value === true ? '' : value);
    });
    FE.add(el, kids);
    return el;
  };
  FE.add = (el, kids) => {
    kids.flat(Infinity).forEach((kid) => {
      if (kid === null || kid === undefined || kid === false) return;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    });
    return el;
  };
  FE.esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // For markup written in this project only (SVG drawings).
  FE.raw = (markup) => {
    const holder = document.createElement('template');
    holder.innerHTML = markup.trim();
    return holder.content.firstElementChild;
  };
  let counter = 0;
  FE.uid = (prefix = 'u') => `${prefix}${(counter += 1)}`;
  FE.clone = (value) => JSON.parse(JSON.stringify(value));
  FE.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  FE.phone = () => matchMedia('(max-width: 599px)').matches;
  FE.plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;

  // Icons: 20 by 20, drawn as strokes.
  const I = {
    home: '<path d="M3 9.5 10 3.5l7 6M5 8.3V16h3.6v-4.2h2.8V16H15V8.3"/>',
    back: '<path d="M12.5 4.5 7 10l5.5 5.5"/>',
    search: '<circle cx="8.8" cy="8.8" r="4.8"/><path d="m12.4 12.4 4.1 4.1"/>',
    close: '<path d="m5 5 10 10M15 5 5 15"/>',
    down: '<path d="m5 7.8 5 5 5-5"/>', up: '<path d="m5 12.2 5-5 5 5"/>',
    right: '<path d="m7.8 5 5 5-5 5"/>', left: '<path d="m12.2 5-5 5 5 5"/>',
    arrowup: '<path d="M10 16V4.5M5.5 9 10 4.5 14.5 9"/>', arrowdown: '<path d="M10 4v11.5M5.5 11l4.5 4.5 4.5-4.5"/>',
    gear: '<circle cx="10" cy="10" r="2.4"/><path d="M10 3v2.2M10 14.8V17M3 10h2.2M14.8 10H17M5.05 5.05l1.55 1.55M13.4 13.4l1.55 1.55M14.95 5.05 13.4 6.6M6.6 13.4l-1.55 1.55"/>',
    table: '<rect x="3.5" y="4" width="13" height="12" rx="1.5"/><path d="M3.5 8h13M3.5 12h13M8.5 8v8"/>',
    share: '<path d="M8 6H5.2A1.7 1.7 0 0 0 3.5 7.700v6.600A1.700 1.700 0 0 0 5.200 16h7.600a1.700 1.700 0 0 0 1.700-1.700V12M8.500 11.500c.300-3 2.200-4.700 5.500-4.700h2.500M13.500 3.800l3 3-3 3"/>',
    download: '<path d="M10 3.500v8.500M6.300 8.600 10 12.300l3.700-3.700M4 15.500h12"/>',
    fullscreen: '<path d="M11.800 4H16v4.200M8.200 16H4v-4.200M16 4l-4.800 4.800M4 16l4.800-4.800"/>',
    exitfull: '<path d="M11.400 4.400v4.200h4.200M8.600 15.600v-4.200H4.400M11.400 8.600 16 4M8.600 11.400 4 16"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="4.800" cy="10" r="1.500"/><circle cx="10" cy="10" r="1.500"/><circle cx="15.200" cy="10" r="1.500"/></g>',
    bell: '<path d="M5.500 13.500V9a4.500 4.500 0 0 1 9 0v4.500l1.300 1.300H4.200zM8.500 16.800h3"/>',
    good: '<circle cx="10" cy="10" r="6.700"/><path d="m7 10.200 2.100 2.100 4-4.400"/>',
    critical: '<path d="M10 3.600 17 16H3z"/><path d="M10 8.300v3.600M10 13.900v.1"/>',
    negative: '<path d="M7.300 3.500h5.400l3.800 3.800v5.400l-3.800 3.800H7.300l-3.800-3.800V7.300z"/><path d="M10 6.800v4M10 13.100v.1"/>',
    info: '<circle cx="10" cy="10" r="6.700"/><path d="M10 9.200v4M10 6.700v.1"/>',
    neutral: '<path d="m10 3.700 6.300 6.300-6.300 6.300L3.700 10z"/>',
    valuehelp: '<rect x="3.500" y="3.500" width="9" height="9" rx="1.200"/><path d="M15 7.500h1.500v9h-9V15"/>',
    minus: '<path d="M4.500 10h11"/>', plus: '<path d="M10 4.500v11M4.500 10h11"/>', check: '<path d="m4.500 10.500 3.700 3.700 7.500-8.200"/>',
    trash: '<path d="M4 6h12M8 6V4h4v2M5.500 6l.700 10.500h7.600L14.500 6M8.500 9v4.500M11.500 9v4.500"/>',
    copy: '<rect x="6.500" y="6.500" width="10" height="10" rx="1.500"/><path d="M13.500 6.500v-3h-10v10h3"/>',
    xray: '<path d="m10 3.200 7 3.700-7 3.700-7-3.700zM3 10.300l7 3.700 7-3.700M3 13.700l7 3.700 7-3.700"/>',
    puzzle: '<path d="M8 4.900a1.900 1.900 0 1 1 3.800 0V6h3.700v3.700h-1a1.900 1.900 0 1 0 0 3.800h1V17H4.500V6H8z"/>',
    block: '<path d="M3.500 6.500 10 3.300l6.500 3.200v7L10 16.700l-6.500-3.200zM3.500 6.500 10 9.800l6.500-3.300M10 9.800v6.900"/>',
    at: '<circle cx="10" cy="10" r="2.900"/><path d="M12.900 7v4.200c0 2.300 3.600 2.200 3.600-1.300A6.500 6.500 0 1 0 13.800 15"/>',
    reset: '<path d="M4.500 8.200a6 6 0 1 1-.2 3.800M4.200 4.200v4.200h4.200"/>',
    grip: '<g fill="currentColor" stroke="none"><circle cx="7.500" cy="5" r="1.300"/><circle cx="12.500" cy="5" r="1.300"/><circle cx="7.500" cy="10" r="1.300"/><circle cx="12.500" cy="10" r="1.300"/><circle cx="7.500" cy="15" r="1.300"/><circle cx="12.500" cy="15" r="1.300"/></g>',
    edit: '<path d="m4 16 .900-3.700L13 4.200l2.800 2.800-8.100 8.100zM11.500 5.700l2.800 2.800"/>',
    external: '<path d="M11.500 4H16v4.500M16 4l-6.500 6.500M13.500 11.500V16H4V6.500h4.500"/>',
    clock: '<circle cx="10" cy="10" r="6.700"/><path d="M10 6v4.200l2.800 1.700"/>',
    cart: '<path d="M3 4h2l2 8.500h7.500L16.500 7H6"/><circle cx="8" cy="15.500" r="1.200"/><circle cx="13.500" cy="15.500" r="1.200"/>',
    truck: '<path d="M2.500 5.500h9v8h-9zM11.500 8.500h3.200l2.800 2.700v2.300h-6"/><circle cx="6" cy="14.500" r="1.500"/><circle cx="14" cy="14.500" r="1.500"/>',
    invoice: '<path d="M5 3.500h10v13l-2-1.300-1.500 1.300-1.500-1.300-1.500 1.300L7 15.200l-2 1.300zM7.500 7h5M7.500 10h5"/>',
    order: '<rect x="4.500" y="4.500" width="11" height="12" rx="1.500"/><path d="M7.500 4.500V3h5v1.500M7.500 8.500h5M7.500 11.500h3"/>',
    request: '<path d="M4 4h12v9H9l-3.500 3v-3H4zM10 6.200v4.500M7.700 8.500h4.600"/>',
    chart: '<path d="M3.500 16.500h13M6 16V9.500M10 16V4M14 16v-9"/>',
    split: '<path d="M4 9V6M8 9V3.500M12 9V5M16 9V7"/><path d="M3.500 12h13M3.500 15.500h13"/>',
    link: '<path d="M8.500 11.500a3 3 0 0 0 4.300 0l2.500-2.500A3 3 0 0 0 11 4.700l-1 1M11.500 8.500a3 3 0 0 0-4.300 0L4.700 11A3 3 0 0 0 9 15.300l1-1"/>',
    bold: '<path d="M6.500 4.500h4a2.700 2.700 0 0 1 0 5.500h-4zM6.500 10h4.800a2.800 2.800 0 0 1 0 5.600H6.500z"/>', italic: '<path d="M9 4.500h5M6 15.500h5M12 4.500l-3.500 11"/>', bullets: '<path d="M8 5.500h8M8 10h8M8 14.500h8M4.500 5.500v.1M4.500 10v.1M4.500 14.500v.1"/>',
    stock: '<path d="M3 8.500 10 4l7 4.500V16H3zM6.500 16v-5h7v5M6.500 13.500h7"/>',
    scales: '<path d="M10 3.500v13M6 16.500h8M4 6h12M4 6l-2 5h4zM16 6l-2 5h4z"/>',
    board: '<rect x="3" y="4" width="4" height="12" rx="1"/><rect x="8" y="4" width="4" height="8" rx="1"/><rect x="13" y="4" width="4" height="10" rx="1"/>',
    desk: '<path d="M4 6h12M4 10h12M4 14h12"/><circle cx="7" cy="6" r="1.600" fill="var(--surface)"/><circle cx="13" cy="10" r="1.600" fill="var(--surface)"/><circle cx="9" cy="14" r="1.600" fill="var(--surface)"/>',
    eyeoff: '<path d="M3 10s2.600-4.500 7-4.500S17 10 17 10s-2.600 4.500-7 4.500S3 10 3 10zM4 16 16 4"/>',
    lock: '<rect x="4.500" y="9" width="11" height="7.500" rx="1.500"/><path d="M7 9V6.800a3 3 0 0 1 6 0V9"/>',
    contact: '<circle cx="10" cy="7" r="3"/><path d="M4 16.500c.500-3.500 3-5 6-5s5.500 1.500 6 5"/>',
    cube: '<path d="M10 3 16.500 6.500v7L10 17l-6.500-3.500v-7zM3.500 6.500 10 10l6.500-3.500M10 10v7"/>',
  };
  FE.icons = I;
  FE.iconMarkup = (name) => `<svg class="ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || ''}</svg>`;
  FE.icon = (name) => FE.raw(FE.iconMarkup(name));

  // Numbers and dates. Days count from SUPPLY.now, as in the shared data.
  const two = (n) => String(n).padStart(2, '0');
  FE.fmt = {
    money: S.money, num: (n) => S.number(n).replace('-', '\u2212'), date: S.date,
    short: (value) => (value < 1000 ? S.money(value) : new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: value < 1e6 ? 0 : 1 }).format(value)), // €690K
    pct: (part, whole) => (whole ? Math.round((part / whole) * 100) : 0),
    iso: (day) => { const d = S.at(day); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; },
    fromIso: (text) => { const d = new Date(`${text}T00:00`); return Number.isNaN(d.getTime()) ? null : Math.round((d - S.at(0)) / 86400000); },
    away: (day) => (day === 0 ? 'today' : day > 0 ? `in ${FE.plural(day, 'day')}` : `${FE.plural(-day, 'day')} ago`),
  };

  // Runs `draw` (which replaces part of the page) and puts keyboard focus back
  // on the control with the same data-fk afterwards.
  FE.keepFocus = (draw) => {
    const active = document.activeElement;
    const key = active && active.closest ? (active.dataset.fk || null) : null;
    const range = key && 'selectionStart' in active && typeof active.selectionStart === 'number' ? [active.selectionStart, active.selectionEnd] : null;
    draw();
    if (!key || document.activeElement === active) return;
    const next = document.querySelector(`[data-fk="${CSS.escape(key)}"]`);
    if (!next) return;
    next.focus({ preventScroll: true });
    if (range && 'setSelectionRange' in next) { try { next.setSelectionRange(...range); } catch (e) { /* not a text field */ } }
  };

  // Runs after the current click or Tab has finished. Drawing during a change event would
  // replace the very button the pointer is on, and the click would get lost.
  let down = false; const waiting = [];
  const flush = () => { while (waiting.length) waiting.shift()(); };
  if (window.addEventListener && document.addEventListener) {
    document.addEventListener('pointerdown', () => { down = true; }, true);
    ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, () => { down = false; setTimeout(flush, 0); }, true));
  }
  FE.soon = (fn) => { waiting.push(fn); if (!down) setTimeout(flush, 0); };

  // UI.CriticalityType: 0 neutral, 1 negative, 2 critical, 3 positive, 5 information.
  FE.critName = { 0: 'neutral', 1: 'negative', 2: 'critical', 3: 'positive', 5: 'info' };
  FE.critIcon = { neutral: 'neutral', negative: 'negative', critical: 'critical', positive: 'good', info: 'info' };

  const listeners = {};
  FE.on = (name, fn) => { (listeners[name] = listeners[name] || []).push(fn); };
  FE.emit = (name, data) => (listeners[name] || []).forEach((fn) => fn(data));

  // Marks a part of the screen for X-ray: which rule or extension draws it, and the label it gets.
  // `sub` regions sit inside another one and only show their label when pointed at or chosen.
  FE.x = (id, label, sub) => ({ 'data-x': id, 'data-xl': label, 'data-xs': sub ? 'sub' : null });
})();
