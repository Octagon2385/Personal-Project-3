// What annotations alone can draw: micro charts, rating stars, progress bars, pictures and contact links.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt } = FE;
  const D = FE.draw;
  const figure = (cls, label, ...kids) => h('div', { class: cls, role: 'img', 'aria-label': label }, kids);
  const clamp = (n) => Math.max(0, Math.min(100, n));
  const pct = (n) => `${clamp(n).toFixed(2)}%`;

  const arc = (share) => { // a slice of a circle with radius 16 around 20, 20, starting at the top
    const a = Math.min(share, 0.9999) * 2 * Math.PI;
    return `M20 20V4A16 16 0 ${a > Math.PI ? 1 : 0} 1 ${(20 + 16 * Math.sin(a)).toFixed(2)} ${(20 - 16 * Math.cos(a)).toFixed(2)}Z`;
  };
  // Points as a path in a box of 100 by 40. Stock changes in steps, so lines are drawn as steps.
  const steps = (values, top) => values.map((v, i) => { const x = (i / Math.max(1, values.length - 1)) * 100; const y = 38 - (Math.max(0, v) / top) * 34; return i ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `M0 ${y.toFixed(1)}`; }).join('');
  const box = (markup) => FE.raw(`<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${markup}</svg>`);
  const say = (text, crit) => h('small', { class: crit ? `status--${FE.critName[crit]}` : '' }, text);

  // Each chart takes plain values. `text` is what stands next to the picture, `crit` its colour.
  const CHARTS = {
    // #Donut: how much of a whole is done.
    Radial: ({ value, target, text, crit = 0 }) => {
      const share = target ? value / target : 0; const len = 2 * Math.PI * 16;
      return figure(`mc mc--radial crit--${FE.critName[crit]}`, `${value} of ${target}, ${fmt.pct(value, target)}%`,
        FE.raw(`<svg viewBox="0 0 40 40" aria-hidden="true"><circle class="mc__rest" cx="20" cy="20" r="16"/><circle class="mc__on" cx="20" cy="20" r="16" stroke-dasharray="${(share * len).toFixed(2)} ${len.toFixed(2)}" transform="rotate(-90 20 20)"/></svg>`), h('b', {}, `${fmt.pct(value, target)}%`), text && say(text, crit));
    },
    // #Pie: the same as a pie, small enough for a table cell.
    Harvey: ({ value, target, text, crit = 0 }) => figure(`mc mc--harvey crit--${FE.critName[crit]}`, `${value} of ${target}`,
      FE.raw(`<svg viewBox="0 0 40 40" aria-hidden="true"><circle class="mc__rest" cx="20" cy="20" r="16"/>${value ? `<path class="mc__on" d="${arc(value / target)}"/>` : ''}</svg>`), say(text)),
    // #Bullet: a value against a target.
    Bullet: ({ value, target, max, text, crit = 0 }) => { const top = max || Math.max(value, target) * 1.12; return figure(`mc mc--bullet crit--${FE.critName[crit]}`, text, h('span', { class: 'mc__track' }, h('i', { style: { '--size': pct((value / top) * 100) } }), h('b', { style: { '--from': pct((target / top) * 100) } })), say(text, crit)); },
    // #Area and #Line: values over time, with the threshold as a dashed line.
    Area: ({ values, limit, text, crit = 0 }) => { const top = Math.max(...values, limit * 1.15, 1); const line = steps(values, top); const y = (38 - (limit / top) * 34).toFixed(1); return figure(`mc mc--area crit--${FE.critName[crit]}`, text, box(`<path class="mc__fill" d="${line}V40H0Z"/><path class="mc__line" d="${line}"/><path class="mc__limit" d="M0 ${y}H100"/>`), say(text, crit)); },
    Line: ({ values, limit, text, crit = 0 }) => { const top = Math.max(...values, limit * 1.15, 1); const y = (38 - (limit / top) * 34).toFixed(1); return figure(`mc mc--area crit--${FE.critName[crit]}`, text, box(`<path class="mc__line" d="${steps(values, top)}"/><path class="mc__limit" d="M0 ${y}H100"/>`), say(text, crit)); },
    // #Column: one column for each entry.
    Column: ({ rows, text }) => { const top = Math.max(...rows.map((r) => r.value), 1); return figure('mc mc--column', rows.map((r) => `${r.label}: ${r.text}`).join(', '), h('span', { class: 'mc__cols' }, rows.map((r) => h('i', { class: `crit--${FE.critName[r.crit || 0]}${r.mark ? ' is-mark' : ''}`, style: { '--size': pct((r.value / top) * 100) } }))), say(text)); },
    // #BarStacked: the parts of a sum.
    Stacked: ({ rows }) => { const sum = rows.reduce((n, r) => n + r.value, 0) || 1; return figure('mc mc--stacked', rows.map((r) => `${r.label} ${fmt.pct(r.value, sum)}%`).join(', '), h('span', { class: 'mc__track' }, rows.map((r, i) => h('i', { class: `tone${i}`, style: { '--size': pct((r.value / sum) * 100) } }))), h('span', { class: 'mc__key' }, rows.map((r, i) => h('small', { class: `tone${i}` }, `${r.label} ${fmt.pct(r.value, sum)}%`)))); },
    // #Bar: up to three values next to each other.
    Comparison: ({ rows }) => { const top = Math.max(...rows.map((r) => r.value), 1); return figure('mc mc--compare', rows.map((r) => `${r.label}: ${r.text}`).join(', '), rows.slice(0, 3).map((r) => h('span', { class: r.mark ? 'is-mark' : '' }, h('small', {}, r.label), h('b', {}, r.text), h('i', { style: { '--size': pct((r.value / top) * 100) } })))); },
  };
  D.micro = (kind, data) => (data ? CHARTS[kind](data) : h('span', { class: 'dim' }, '\u2013'));

  D.stars = (value) => h('span', { class: 'stars', role: 'img', 'aria-label': `${value} of 5` }, h('span', { style: { '--size': pct((value / 5) * 100) } }), h('small', { class: 'dim' }, value.toFixed(1)));
  D.progress = ([value, target], crit = 0) => h('div', { class: `prog crit--${FE.critName[crit]}` }, figure('prog__b', `${value} of ${target}`, h('i', { style: { '--size': pct(target ? (value / target) * 100 : 0) } })), h('small', {}, `${fmt.num(value)} of ${fmt.num(target)}`));

  // Pictures of the materials, drawn here because the mockup has no photos.
  const steam = '<path d="M17 7q-2-2 0-4M23 7q-2-2 0-4" fill="none" stroke="var(--p2)" stroke-width="1.500"/>';
  const PICTURES = {
    'CM-300': `${steam}<rect x="4" y="9" width="32" height="10" rx="2.500" fill="var(--p1)"/><rect x="7" y="19" width="26" height="9" fill="var(--p3)"/><path d="M10 19v4h4v-4M18 19v4h4v-4M26 19v4h4v-4" fill="var(--p2)"/><rect x="4" y="28" width="32" height="6" rx="1.500" fill="var(--p1)"/>`,
    'CM-200': `${steam}<rect x="6" y="9" width="28" height="10" rx="2.500" fill="var(--p1)"/><rect x="9" y="19" width="22" height="9" fill="var(--p3)"/><path d="M12 19v4h5v-4M23 19v4h5v-4" fill="var(--p2)"/><rect x="6" y="28" width="28" height="6" rx="1.500" fill="var(--p1)"/>`,
    'CM-100': `<path d="M20 7q-2-2 0-4" fill="none" stroke="var(--p2)" stroke-width="1.500"/><rect x="10" y="9" width="20" height="10" rx="2.500" fill="var(--p1)"/><rect x="13" y="19" width="14" height="9" fill="var(--p3)"/><path d="M17 19v4h6v-4" fill="var(--p2)"/><rect x="10" y="28" width="20" height="6" rx="1.500" fill="var(--p1)"/>`,
    'CM-050': '<path d="M11 5h18v6H11z" fill="var(--p1)"/><path d="M14 11h12l-3 8h-6z" fill="var(--p2)"/><path d="M13 21h12v9a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3z" fill="var(--p3)"/><path d="M13 26h12v4a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3z" fill="var(--p1)"/><path d="M25 23h3v5h-3" fill="none" stroke="var(--p1)" stroke-width="1.500"/>',
    'GR-064': '<path d="M12 4h16l-3 10H15z" fill="var(--p3)"/><path d="M13.500 9h13L25 14H15z" fill="var(--p2)"/><rect x="13" y="14" width="14" height="14" rx="2" fill="var(--p1)"/><path d="M20 20h9v3h-9z" fill="var(--p2)"/><rect x="10" y="30" width="20" height="5" rx="1.500" fill="var(--p1)"/>',
    'WF-010': '<rect x="15" y="4" width="10" height="4" rx="1" fill="var(--p1)"/><rect x="12" y="8" width="16" height="27" rx="4" fill="var(--p3)"/><path d="M20 15c3 4 4.500 5.800 4.500 8a4.500 4.500 0 0 1-9 0c0-2.200 1.500-4 4.500-8z" fill="var(--p2)"/>',
    'BK-012': '<path d="M9 15h16v6a8 8 0 0 1-16 0z" fill="var(--p1)"/><path d="M25 16h9v3h-9z" fill="var(--p2)"/><rect x="13" y="5" width="8" height="4" rx="1" fill="var(--p2)"/><path d="M15.500 9h3v6h-3z" fill="var(--p3)"/><path d="M11 32h18" stroke="var(--p3)" stroke-width="3"/>',
    'MP-020': '<path d="M11 9h15l2 22a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="var(--p3)"/><path d="M11 9 7 7v5l3.500 2zM26.500 14h5v11h-4" fill="none" stroke="var(--p1)" stroke-width="2"/><path d="M10.700 18h16l1 13a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="var(--p2)"/>',
    'CL-005': '<path d="M7 14h26v20H7z" fill="var(--p3)"/><path d="M7 14l5-6h16l5 6z" fill="var(--p1)"/><path d="M17 8h6v11h-6z" fill="var(--p2)"/>',
    'SP-BLR': '<rect x="6" y="12" width="28" height="17" rx="8" fill="var(--p2)"/><path d="M12 12V7M20 12V7M28 12V7M12 29v5M28 29v5" stroke="var(--p1)" stroke-width="2.500"/><path d="M14 12v17M26 12v17" stroke="var(--p3)" stroke-width="1.500"/>',
    'SP-GRP': '<circle cx="18" cy="17" r="11" fill="var(--p3)"/><circle cx="18" cy="17" r="6.500" fill="var(--p1)"/><circle cx="18" cy="17" r="2.500" fill="var(--p3)"/><path d="m26 25 8 9" stroke="var(--p2)" stroke-width="4"/>',
    'SP-PMP': '<rect x="5" y="13" width="17" height="15" rx="3" fill="var(--p1)"/><circle cx="28" cy="20.500" r="7" fill="var(--p2)"/><path d="M28 13.500V8M28 27.500V33M9 17h9M9 20.500h9M9 24h9" stroke="var(--p3)" stroke-width="2"/>',
    'SP-GSK': '<circle cx="17" cy="19" r="11.500" fill="none" stroke="var(--p1)" stroke-width="4"/><circle cx="26" cy="25" r="7" fill="none" stroke="var(--p2)" stroke-width="3"/>',
  };
  PICTURES['GR-083'] = PICTURES['GR-064'];
  D.picture = (material, big) => h('span', { class: `pic${big ? ' pic--big' : ''} pic--${S.material(material).group.split(' ')[0].toLowerCase()}`, role: 'img', 'aria-label': S.material(material).name }, FE.raw(`<svg viewBox="0 0 40 40" aria-hidden="true">${PICTURES[material]}</svg>`));
  D.badge = (name) => h('span', { class: 'pic pic--big pic--icon', 'aria-hidden': 'true' }, icon(name));
})();
