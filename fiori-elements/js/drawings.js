// Drawings that annotations can't produce. All of them take plain values and return an element.
// Lengths are percentages, so every drawing fits the space it gets.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const D = (FE.draw = {});

  const pct = (value) => `${Math.max(0, Math.min(100, value)).toFixed(2)}%`;
  const bar = (cls, from, size, extra = {}) => h('i', { class: cls, style: { '--from': pct(from), '--size': pct(size) }, ...extra });
  const figure = (cls, label, ...kids) => h('div', { class: cls, role: 'img', 'aria-label': label }, kids);

  // Small bars for table cells ---------------------------------------------------------------------
  D.availability = ({ qty, confirmed, planned, short, free }) => {
    const text = short ? `${short} missing` : planned ? `${planned} on the way` : free === null ? 'Shipped' : 'In stock';
    const crit = short ? 1 : planned ? 5 : free === null ? 0 : 3;
    return h('div', { class: 'avail' },
      figure('meter', `${confirmed} of ${qty} in stock, ${planned} on the way, ${short} missing`,
        bar('meter__good', 0, (confirmed / qty) * 100), bar('meter__plan', (confirmed / qty) * 100, (planned / qty) * 100),
        bar('meter__miss', ((confirmed + planned) / qty) * 100, (short / qty) * 100)),
      ui.status(text, crit));
  };
  D.received = (done, qty) => h('div', { class: 'avail' },
    figure('meter', `${done} of ${qty} received`, bar('meter__good', 0, (done / qty) * 100)),
    h('span', { class: 'avail__n' }, `${fmt.num(done)} of ${fmt.num(qty)}`));

  D.stock = ({ onHand, promised, incoming, reorder }) => {
    const scale = Math.max(onHand + incoming, promised, reorder * 1.6) || 1;
    const at = (n) => (n / scale) * 100;
    const free = onHand - promised;
    return h('div', { class: 'stockbar' },
      figure('meter meter--stock', `${onHand} on hand, ${promised} promised, ${incoming} on the way, reorder point ${reorder}`,
        bar('meter__free', 0, at(onHand)), bar('meter__promised', 0, at(Math.min(promised, onHand))), bar('meter__plan', at(onHand), at(incoming)),
        promised > onHand && bar('meter__miss', at(onHand), at(promised - onHand)),
        h('b', { class: 'meter__mark', style: { '--from': pct(at(reorder)) } })),
      h('small', {}, free < 0 ? `${fmt.num(-free)} short` : `${fmt.num(free)} free`, incoming ? `, ${fmt.num(incoming)} coming` : ''));
  };

  // Requested and promised date on one line of days, from today to the end of the horizon.
  D.promiseLine = (order, horizon = 28) => {
    const promised = store.promise(order);
    const late = store.daysLate(order);
    if (S.stages.indexOf(order.stage) >= 2) return h('span', { class: 'dim' }, `Shipped for ${fmt.date(order.requested)}`);
    const at = (day) => (Math.max(0, Math.min(horizon, day)) / horizon) * 100;
    const text = promised === null ? 'No date yet' : late ? `${FE.plural(late, 'working day')} late` : 'On time';
    return h('div', { class: 'pline' },
      figure('pline__t', `Requested ${fmt.date(order.requested)}, promised ${promised === null ? 'not known' : fmt.date(promised)}`,
        promised !== null && late > 0 && bar('pline__gap', at(order.requested), at(promised) - at(order.requested)),
        h('b', { class: 'pline__req', style: { '--from': pct(at(order.requested)) } }),
        promised !== null && h('b', { class: `pline__pro${late ? ' is-late' : ''}`, style: { '--from': pct(at(promised)) } })),
      h('small', { class: late || promised === null ? 'status--negative' : '' }, text));
  };

  // Header drawings ---------------------------------------------------------------------------------
  D.credit = (order) => {
    const { limit, used, over } = S.credit(order.customer);
    const counts = order.stage !== 'Paid';
    const scale = Math.max(limit * 1.12, used * 1.04);
    const own = counts ? Math.min(order.net, used) : 0;
    const at = (n) => (n / scale) * 100;
    return h('div', { class: 'credit' },
      figure(`credit__b${over ? ' is-over' : ''}`, `${fmt.money(used)} of ${fmt.money(limit)} used, ${fmt.money(own)} by this order`,
        bar('credit__other', 0, at(used - own)), bar('credit__own', at(used - own), at(own)), h('b', { class: 'credit__limit', style: { '--from': pct(at(limit)) } })),
      h('p', {}, h('b', { class: over ? 'status--negative' : '' }, over ? `${fmt.money(over)} over` : `${fmt.money(limit - used)} left`), ` of ${fmt.money(limit)}`),
      h('p', { class: 'credit__k' }, h('span', { class: 'key key--own' }, 'This order'), h('span', { class: 'key key--other' }, 'Other orders')));
  };
  D.approval = (purchase, editing) => {
    const over = purchase.net > S.APPROVAL;
    const scale = Math.max(S.APPROVAL * 1.3, purchase.net * 1.05);
    const text = editing ? (over ? 'Will need approval' : 'No approval needed after saving')
      : purchase.status === 'Awaiting approval' ? 'Waiting for approval' : purchase.status === 'Rejected' ? 'Rejected' : over ? 'Approved' : 'Below the limit';
    return h('div', { class: 'credit' },
      figure(`credit__b${over ? ' is-high' : ''}`, `${fmt.money(purchase.net)} against an approval limit of ${fmt.money(S.APPROVAL)}`,
        bar('credit__own', 0, (purchase.net / scale) * 100), h('b', { class: 'credit__limit', style: { '--from': pct((S.APPROVAL / scale) * 100) } })),
      h('p', {}, h('b', {}, text)), h('p', { class: 'dim' }, `Limit ${fmt.money(S.APPROVAL)}`));
  };

  // Outlook: what arrives and what is due, for the next ten working days. ------------------------------
  D.outlookDays = () => {
    const days = [];
    for (let day = 0; days.length < 10; day += 1) if (S.isWorkday(day)) days.push(day);
    return days.map((day) => ({
      day,
      due: S.orders.filter((o) => S.stages.indexOf(o.stage) < 2 && o.requested === day),
      arriving: S.purchases.filter((p) => p.confirmed === day && ['Confirmed', 'Partly received'].includes(p.status) && store.openQty(p) > 0),
    }));
  };
  D.outlook = (onpick, picked) => h('div', { class: 'outlook', role: 'group', 'aria-label': 'Orders due and deliveries arriving, by day' },
    h('p', { class: 'outlook__k' }, h('span', { class: 'key key--sd' }, 'Orders due'), h('span', { class: 'key key--mm' }, 'Deliveries arriving')),
    h('div', { class: 'outlook__d' }, D.outlookDays().map(({ day, due, arriving }) => {
      const bad = due.some((o) => store.short(o));
      return h('button', {
        type: 'button', class: `oday${bad ? ' is-bad' : ''}`, 'aria-pressed': String(picked === day), 'data-fk': `day:${day}`, onclick: () => onpick(day),
        'aria-label': `${fmt.date(day, true)}: ${FE.plural(due.length, 'order')} due, ${arriving.length} arriving${bad ? ', pieces missing' : ''}`,
      },
      h('span', { class: 'oday__d' }, fmt.date(day).split(' ').slice(0, 2).join(' ')),
      h('span', { class: 'oday__n oday__n--sd' }, due.length || '\u2013', bad && icon('critical')),
      h('span', { class: 'oday__n oday__n--mm' }, arriving.length || '\u2013'));
    })));

  // Promise timeline: sources, goods receipt, packing, transport, and the day the customer asked for. ---
  D.timeline = (order) => {
    const rows = [];
    const cover = store.cover(order);
    const waits = !cover && order.id === S.story.order && store.short(order);
    const plan = cover ? cover.plan : waits ? S.plan({ wait: S.story.short }) : null;
    const promised = store.promise(order);
    if (plan) {
      plan.used.forEach((source) => rows.push({ label: source.name, from: 0, to: source.arrives, kind: source.kind === 'transfer' ? 'move' : 'buy', text: `${source.qty} pieces, ${fmt.date(source.arrives)}` }));
      const checked = S.addWorkdays(plan.lastArrival, S.RECEIVE + S.PACK);
      rows.push({ label: 'Goods receipt and packing', from: plan.lastArrival, to: checked, kind: 'work', text: `Until ${fmt.date(checked)}` });
      rows.push({ label: 'Transport to the customer', from: checked, to: plan.delivery, kind: 'ship', text: `Arrives ${fmt.date(plan.delivery)}` });
    } else if (promised !== null) {
      const pick = S.stages.indexOf(order.stage) >= 2 ? order.requested : Math.max(0, order.requested - 3);
      rows.push({ label: 'Reserved in stock', from: Math.min(0, order.created), to: pick, kind: 'move', text: `Plant ${S.plant(order.plant).name}` });
      rows.push({ label: 'Picking and transport', from: pick, to: order.requested, kind: 'ship', text: `Arrives ${fmt.date(order.requested)}` });
    } else return h('p', { class: 'dim' }, 'There is no promised date yet, because pieces are missing.');
    const first = Math.min(0, ...rows.map((r) => r.from));
    const last = Math.max(order.requested, ...rows.map((r) => r.to)) + 2;
    const at = (day) => ((day - first) / (last - first)) * 100;
    const ticks = [];
    for (let day = first; day <= last; day += 1) if (((day % 7) + 7) % 7 === 0) ticks.push(day);
    const late = store.daysLate(order);
    return h('div', { class: 'tline' },
      h('div', { class: 'tline__r tline__r--h' }, h('span'), h('div', { class: 'tline__t' }, ticks.map((day) => h('span', { class: 'tline__tick', style: { '--from': pct(at(day)) } }, day === 0 ? 'Today' : fmt.date(day).slice(4))))),
      rows.map((row) => h('div', { class: 'tline__r' }, h('span', { class: 'tline__l' }, row.label, h('small', {}, row.text)),
        h('div', { class: 'tline__t' }, ticks.map((day) => h('s', { style: { '--from': pct(at(day)) } })), bar(`tline__b tline__b--${row.kind}`, at(row.from), Math.max(1.5, at(row.to) - at(row.from)))))),
      h('div', { class: 'tline__r tline__r--f' }, h('span', { class: 'tline__l' }, h('b', {}, late ? `${FE.plural(late, 'working day')} late` : 'On time'), h('small', {}, `Requested ${fmt.date(order.requested)}`)),
        h('div', { class: 'tline__t' }, late > 0 && bar('tline__gap', at(order.requested), at(promised) - at(order.requested)),
          h('b', { class: 'tline__flag', style: { '--from': pct(at(order.requested)) } }), h('b', { class: `tline__flag tline__flag--p${late ? ' is-late' : ''}`, style: { '--from': pct(at(promised)) } }))));
  };

  // Document flow: a line of documents, sales above and purchasing below. ---------------------------------
  D.flow = (steps, onopen) => {
    const lanes = { SD: 'Sales', MM: 'Purchasing and stock', FI: 'Finance' };
    const used = Object.keys(lanes).filter((area) => steps.some((s) => s.area === area));
    const next = steps.findIndex((s) => !s.done);
    return h('div', { class: 'dflow', style: { '--cols': steps.length, '--rows': used.length } },
      used.map((area, i) => h('p', { class: `dflow__lane dflow__lane--${area}`, style: { '--row': i + 1 } }, lanes[area])),
      h('ol', { class: 'dflow__s', 'aria-label': 'Documents, oldest first' }, steps.map((step, i) => {
        const open = step.id && onopen(step);
        const row = used.indexOf(step.area) + 1;
        const before = i ? used.indexOf(steps[i - 1].area) + 1 : row;
        const body = [h('span', { class: 'dnode__i' }, icon(step.done ? 'check' : i === next ? 'clock' : 'neutral')), h('b', {}, step.type), h('span', { class: 'dnode__n' }, step.id || (i === next ? 'Next step' : 'Not yet')), step.info && h('small', {}, step.info)];
        const attrs = { class: `dnode dnode--${step.area}${step.done ? ' is-done' : ''}${i === next ? ' is-next' : ''}` };
        return h('li', { style: { '--col': i + 1, '--row': row, '--drop': row - before }, class: i ? `dstep${row > before ? ' is-down' : row < before ? ' is-up' : ''}` : 'dstep is-first' },
          open ? h('button', { type: 'button', ...attrs, onclick: open, 'aria-label': `Open ${step.type} ${step.id}` }, body) : h('div', attrs, body));
      })));
  };

  // Three-way match: ordered, received, billed. ----------------------------------------------------------------
  D.match = (bill) => {
    const { rows, over, ok } = S.match(bill.id);
    const head = (text, name) => h('div', { class: 'match__h' }, icon(name), text);
    const cell = (label, qty, price, bad = {}) => h('div', { class: `match__c${bad.qty || bad.price ? ' is-bad' : ''}` }, h('small', { class: 'match__m' }, label),
      h('span', { class: bad.qty ? 'match__x' : '' }, `${fmt.num(qty)} pieces`), price !== null && h('span', { class: bad.price ? 'match__x' : 'dim' }, `${fmt.money(price)} each`));
    return h('div', { class: 'match' },
      h('div', { class: 'match__r match__r--h', 'aria-hidden': 'true' }, h('span', {}, 'Material'), head('Purchase order', 'order'), head('Goods receipt', 'truck'), head('Invoice', 'invoice'), h('span', {}, 'Result')),
      rows.map((row) => {
        const diff = row.billed * row.billPrice - Math.min(row.billed, row.received) * Math.min(row.billPrice, row.orderPrice);
        const why = row.qtyOver ? `${row.qtyOver} billed but not received` : row.priceOver ? `${fmt.money(row.priceOver)} more for each piece` : 'Matches';
        return h('div', { class: 'match__r' }, h('b', {}, S.material(row.material).name),
          cell('Ordered', row.ordered, row.orderPrice), cell('Received', row.received, null, { qty: row.qtyOver }), cell('Billed', row.billed, row.billPrice, { qty: row.qtyOver, price: row.priceOver }),
          h('div', { class: 'match__e' }, ui.status(why, diff ? 1 : 3), diff > 0 && h('b', {}, `${fmt.money(diff)} too much`)));
      }),
      h('p', { class: `match__sum${ok ? '' : ' is-bad'}` }, ok ? 'All three documents agree.' : `The invoice asks for ${fmt.money(bill.net)}. ${fmt.money(bill.net - over)} is covered by the order and the goods receipt, ${fmt.money(over)} is not.`));
  };

  // Horizontal bars, for charts and comparisons. ----------------------------------------------------------------
  D.bars = (rows, { label, picked = [], onpick, format = fmt.num, max } = {}) => {
    const top = max || Math.max(...rows.map((r) => r.value), 1);
    return h('div', { class: 'bars', role: 'group', 'aria-label': label }, rows.map((row) => {
      const body = [h('span', { class: 'bars__l' }, row.label), h('span', { class: 'bars__t' }, bar(`bars__b${row.mark ? ' is-mark' : ''}`, 0, (row.value / top) * 100)), h('span', { class: 'bars__v' }, format(row.value))];
      if (!onpick) return h('div', { class: 'bars__r' }, body);
      const on = picked.includes(row.key);
      return h('button', { type: 'button', class: `bars__r${picked.length && !on ? ' is-dim' : ''}`, 'aria-pressed': String(on), 'data-fk': `bar:${row.key}`, onclick: () => onpick(row.key) }, body);
    }));
  };
  D.histogram = (values, step, top, from) => {
    const bins = Array.from({ length: Math.ceil(top / step) }, (_, i) => values.filter((v) => v >= i * step && (v < (i + 1) * step || i === Math.ceil(top / step) - 1)).length);
    const max = Math.max(...bins, 1);
    return h('span', { class: 'histo', 'aria-hidden': 'true' }, bins.map((n, i) => h('i', { class: i * step >= from ? 'on' : '', style: { '--size': `${n ? Math.max(12, (n / max) * 100) : 0}%` } })));
  };

  // Map of plants and customers, on the invented map of the shared data (100 by 70). -------------------------------
  D.LAND = '<path class="smap__land" d="M4 30Q7 12 22 6T48 5 72 10 92 14Q99 26 94 39T82 57 66 66 38 68 14 62 4 46Q1 38 4 30Z"/><path class="smap__river" d="M30 3Q36 18 44 26T52 44 47 69"/>';
  D.bend = (a, b) => ({ x: (a.x + b.x) / 2 + (b.y - a.y) * 0.14, y: (a.y + b.y) / 2 - (b.x - a.x) * 0.14 });
  D.curve = (a, b) => { const c = D.bend(a, b); return `M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`; };
  D.map = (orders, onopen) => {
    const open = orders.filter((o) => S.stages.indexOf(o.stage) < 3);
    const groups = S.customers.map((c) => ({ c, list: open.filter((o) => o.customer === c.id) })).filter((g) => g.list.length);
    const lines = groups.flatMap(({ c, list }) => [...new Set(list.map((o) => o.plant))].map((id) => {
      const mine = list.filter((o) => o.plant === id);
      return `<path class="smap__l${mine.some((o) => store.short(o)) ? ' is-bad' : ''}" d="${D.curve(S.plant(id), c)}"/>`;
    }));
    const cover = S.sources && store.state().transfers.map((t) => `<path class="smap__move" d="${D.curve(S.plant(t.from), S.plant(t.to))}"/>`);
    const at = (place) => ({ '--x': `${place.x}%`, '--y': `${(place.y / 70) * 100}%` });
    return h('div', { class: 'smap' },
      FE.raw(`<svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true">${D.LAND}${lines.join('')}${(cover || []).join('')}</svg>`),
      S.plants.map((p) => h('div', { class: 'smap__plant', style: at(p) }, h('span', {}, icon('stock')), h('b', {}, p.name))),
      groups.map(({ c, list }) => {
        const bad = list.some((o) => store.short(o)); const block = list.some((o) => store.blocked(o));
        return h('button', {
          type: 'button', class: `smap__c${bad || block ? ' is-bad' : ''}${c.x > 72 ? ' is-left' : ''}`, style: at(c), 'data-fk': `map:${c.id}`, onclick: (e) => onopen(e.currentTarget, c, list),
          'aria-label': `${c.name}, ${FE.plural(list.length, 'open order')}${bad ? ', pieces missing' : ''}${block ? ', credit block' : ''}`,
        }, h('span', { class: 'smap__n' }, list.length), h('span', { class: 'smap__t' }, c.name));
      }));
  };

  // Receiving calendar: three weeks, one row for each plant. ----------------------------------------------------------
  D.calendar = (purchases, onopen) => {
    const days = [];
    for (let day = 0; day < 26; day += 1) if (S.isWorkday(day)) days.push(day);
    const plants = S.plants.map((p) => ({ p, list: purchases.filter((o) => o.plant === p.id && o.confirmed >= 0 && o.confirmed !== null && store.openQty(o) > 0 && o.status !== 'Rejected') }));
    return h('div', { class: 'cal__wrap', tabindex: '0', role: 'region', 'aria-label': 'Receiving calendar, scrolls sideways' }, h('table', { class: 'cal' },
      h('caption', { class: 'sr' }, 'Deliveries by plant and day'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Plant'), days.map((day) => h('th', { scope: 'col', class: `${day === 0 ? 'is-now' : ''}${day % 7 === 0 ? ' is-mon' : ''}` }, h('small', {}, fmt.date(day).slice(0, 3)), h('span', {}, fmt.date(day).split(' ')[1]))))),
      h('tbody', {}, plants.map(({ p, list }) => h('tr', {}, h('th', { scope: 'row' }, p.name, h('small', {}, p.id)), days.map((day) => {
        const here = list.filter((o) => o.confirmed === day);
        const due = list.filter((o) => o.due === day && store.lateDays(o) > 1);
        return h('td', { class: `${day === 0 ? 'is-now' : ''}${day % 7 === 0 ? ' is-mon' : ''}` },
          due.map((o) => h('span', { class: 'cal__ghost', title: `${o.id} was due here` }, 'Was due')),
          here.map((o) => h('button', { type: 'button', class: `cal__e${store.lateDays(o) > 1 ? ' is-late' : ''}`, 'data-fk': `cal:${o.id}`, onclick: () => onopen(o.id) }, h('b', {}, S.supplier(o.supplier).name), h('span', {}, `${fmt.num(store.openQty(o))} pieces`), store.lateDays(o) > 1 && h('span', { class: 'cal__late' }, icon('critical'), `${store.lateDays(o)} days late`))));
      }))))));
  };

  // For the wide tiles on the home page ------------------------------------------------------------------------------
  // Up to three bars with names and values, like the comparison tile of SAP Smart Business.
  D.compare = (title, rows) => {
    const top = Math.max(...rows.map((r) => r.value), 1);
    return figure('cmp', `${title}: ${rows.map((r) => `${r.label} ${r.text || r.value}`).join(', ')}`, h('small', {}, title),
      rows.map((r) => h('p', {}, h('span', {}, r.label), h('b', {}, r.text || r.value), bar('cmp__b', 0, (r.value / top) * 100))));
  };
  // A dot for every piece: filled when it is in stock or on the way, an empty ring when it is missing.
  D.units = (title, { qty, confirmed, planned, short, free }) => {
    const per = Math.ceil(qty / 60) || 1; const dots = Math.ceil(qty / per); const here = Math.floor(confirmed / per); const coming = Math.floor(planned / per);
    const text = short || planned ? [`${confirmed} in stock`, planned && `${planned} on the way`, short && `${short} missing`].filter(Boolean).join(', ') : `All ${qty} ${free === null ? 'shipped' : 'in stock'}`;
    return figure('units', `${title}: ${text}`, h('small', {}, title),
      h('div', { class: 'units__d' }, Array.from({ length: dots }, (_, i) => h('i', { class: i < here ? '' : i < here + coming ? 'is-coming' : 'is-missing', style: { '--i': i } }))),
      h('p', {}, text, per > 1 && `. One dot is ${per} pieces.`));
  };
  // One material in every plant, all on the same scale: promised, free, on the way and short.
  D.plants = (title, list) => {
    const rows = list.map((r) => { const gap = Math.max(0, r.promised - r.onHand); const coming = Math.min(gap, r.coming); return { ...r, coming, short: gap - coming, text: gap > coming ? `${fmt.num(gap - coming)} short` : gap ? `${fmt.num(gap)} on the way` : `${fmt.num(r.onHand - r.promised)} free` }; });
    const top = Math.max(...rows.map((r) => Math.max(r.onHand, r.promised)), 1); const at = (n) => (n / top) * 100;
    return figure('plants', `${title}: ${rows.map((r) => `${r.name} ${r.text}`).join(', ')}`, h('small', {}, title),
      rows.map((r) => h('p', { class: r.short ? 'is-short' : '' }, h('span', {}, r.name), h('b', {}, r.text),
        h('span', { class: 'meter' }, bar('meter__free', 0, at(r.onHand)), bar('meter__promised', 0, at(Math.min(r.promised, r.onHand))), r.coming > 0 && bar('meter__plan', at(r.onHand), at(r.coming)), r.short > 0 && bar('meter__miss', at(r.onHand + r.coming), at(r.short))))));
  };
})();
