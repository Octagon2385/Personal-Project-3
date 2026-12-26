// Own drawings for billing documents and supplier invoices: money over time, the paper, and the accounts.
(() => {
  'use strict';
  const FE = window.FE;
  const S = window.SUPPLY;
  const { h, icon, fmt, ui, store } = FE;
  const D = FE.draw;
  const pct = (n) => `${Math.max(0, Math.min(100, n)).toFixed(2)}%`;

  // Amounts stacked by the week they are due. entries: { id, name, amount, day, crit, held }
  D.weeks = (entries, { late, verb }) => {
    const week = (day) => Math.floor(day / 7); const last = Math.max(3, ...entries.map((e) => week(e.day)));
    const columns = [{ label: late, list: entries.filter((e) => e.day < 0), bad: true }, ...Array.from({ length: last + 1 }, (_, i) => ({ label: i ? `Week of ${fmt.date(i * 7).slice(4)}` : 'This week', list: entries.filter((e) => e.day >= 0 && week(e.day) === i) }))].filter((c) => !c.bad || c.list.length);
    const sum = (list) => list.reduce((n, e) => n + e.amount, 0); const top = Math.max(...columns.map((c) => sum(c.list)), 1);
    let running = 0;
    return h('div', { class: 'weeks', tabindex: '0', role: 'region', 'aria-label': 'Amounts by week, scrolls sideways' }, columns.map((c) => {
      const mine = sum(c.list.filter((e) => !e.held)); running += mine;
      return h('section', { class: `weeks__c${c.bad ? ' is-late' : ''}`, 'aria-label': c.label },
        h('div', { class: 'weeks__s' }, c.list.map((e) => h('a', { class: `weeks__b crit--${FE.critName[e.crit || 0]}${e.held ? ' is-held' : ''}`, href: `#${e.id}`, 'data-fk': `wk:${e.id}`, style: { '--tall': `${Math.max(3.25, (e.amount / top) * 13).toFixed(2)}rem` } }, h('b', {}, e.name), h('span', {}, fmt.money(e.amount)), e.held && h('small', {}, e.held)))),
        h('h4', {}, c.label), h('p', {}, mine ? fmt.money(mine) : 'Nothing'), h('small', { class: 'dim' }, `${fmt.short(running)} ${verb}`));
    }));
  };
  const entry = (o) => ({ id: o.invoice, name: S.customer(o.customer).name, amount: o.net, day: store.dueDay(o), crit: store.dueDay(o) < 0 ? 1 : 0 });
  D.moneyIn = (orders) => { const open = orders.filter((o) => o.stage === 'Billed'); return open.length ? D.weeks(open.map(entry), { late: 'Overdue', verb: 'in by then' }) : h('p', { class: 'dim' }, 'Every billing document in this list is paid.'); };
  D.moneyOut = (bills) => (bills.length ? D.weeks(bills.map((b) => ({ id: b.id, name: S.supplier(S.purchase(b.purchase).supplier).name, amount: b.net, day: b.due, crit: store.undecided(b) ? 2 : 0, held: store.undecided(b) ? 'Needs a decision' : store.decision(b)?.what === 'block' ? 'Blocked' : null })), { late: 'Too late', verb: 'paid by then' }) : h('p', { class: 'dim' }, 'No supplier invoice matches the filters.'));

  // From the billing date to the due date, with today on the line.
  D.age = (order) => {
    if (order.stage === 'Paid') return ui.status('Paid', 3);
    const from = store.billed(order); const due = store.dueDay(order); const late = due < 0; const span = Math.max(due, 0) - from || 1; const at = (day) => ((day - from) / span) * 100;
    return h('div', { class: `age${late ? ' is-late' : ''}` }, h('div', { class: 'age__t', role: 'img', 'aria-label': `Billed ${fmt.date(from)}, due ${fmt.date(due)}` }, h('i', { style: { '--from': '0%', '--size': pct(at(late ? due : 0)) } }), late && h('i', { class: 'age__late', style: { '--from': pct(at(due)), '--size': pct(100 - at(due)) } }), h('b', { style: { '--from': pct(at(due)) } })), h('small', { class: late ? 'status--negative' : '' }, late ? `${FE.plural(-due, 'day')} overdue` : due === 0 ? 'Due today' : `${FE.plural(due, 'day')} left`));
  };

  // The invoice as the customer gets it.
  D.invoice = (order) => { const c = S.customer(order.customer); const r = S.reach[c.id]; return h('article', { class: 'paper' }, D.letterhead('Invoice', order.invoice),
    h('div', { class: 'paper__a' }, h('address', {}, h('b', {}, c.name), h('br'), r.street, h('br'), c.city), h('dl', {}, [['Invoice date', fmt.date(store.billed(order), true)], ['Your reference', order.reference], ['Sales order', order.id], ['Delivery', order.delivery]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))),
    h('table', {}, h('thead', {}, h('tr', {}, ['Material', 'Quantity', 'Price', 'Amount'].map((t, i) => h('th', { class: i ? 'num' : '', scope: 'col' }, t)))), h('tbody', {}, order.items.map((l) => h('tr', {}, h('td', {}, S.material(l.material).name), h('td', { class: 'num' }, fmt.num(l.qty)), h('td', { class: 'num' }, fmt.money(l.price)), h('td', { class: 'num' }, fmt.money(l.qty * l.price))))), h('tfoot', {}, h('tr', {}, h('th', { colspan: 3, scope: 'row' }, 'Net total'), h('td', { class: 'num' }, fmt.money(order.net))))),
    h('p', { class: 'paper__f' }, `Payable by ${fmt.date(store.dueDay(order), true)}, ${c.terms}.`), order.stage === 'Paid' && h('p', { class: 'paper__stamp' }, 'Paid')); };

  // The account of a customer. Built as a component of its own, so that several apps can show it.
  D.account = (order) => {
    const { limit, used, over } = S.credit(order.customer); const list = S.orders.filter((o) => o.customer === order.customer && o.invoice);
    const overdue = list.filter((o) => store.payState(o).crit === 1);
    return h('div', { class: 'account' }, h('dl', { class: 'facts facts--row' }, [['Credit limit', fmt.money(limit)], ['Used by open documents', fmt.money(used)], [over ? 'Over the limit' : 'Left', fmt.money(over || limit - used)], ['Overdue', overdue.length ? fmt.money(overdue.reduce((n, o) => n + o.net, 0)) : 'Nothing']].map(([k, v], i) => h('div', {}, h('dt', {}, k), h('dd', { class: (i === 2 && over) || (i === 3 && overdue.length) ? 'status--negative' : '' }, v)))),
      list.length ? h('ul', { class: 'links' }, [...list].reverse().map((o) => h('li', {}, o === order ? h('b', {}, `${o.invoice}, this one`) : h('a', { class: 'link', href: `#${o.invoice}` }, o.invoice), h('span', {}, `${fmt.money(o.net)}, due ${fmt.date(store.dueDay(o))}`), ui.status(store.payState(o).text, store.payState(o).crit, { showIcon: false })))) : h('p', { class: 'dim' }, 'This customer has no billing documents yet.'));
  };

  // What a supplier invoice posts, as T-accounts. Simplified: one price difference account, no tax.
  D.posting = (bill) => {
    const { rows } = S.match(bill.id); const total = (fn) => rows.reduce((n, r) => n + fn(r), 0);
    const receipt = total((r) => r.received * r.orderPrice); const cleared = total((r) => r.billed * r.orderPrice); const diff = bill.net - cleared;
    const account = (name, no, debit, credit, foot) => h('section', { class: 'taccount' }, h('h4', {}, name, h('small', {}, no)), h('div', { class: 'taccount__t' }, h('div', {}, h('small', {}, 'Debit'), debit.map(([text, v]) => h('p', {}, h('span', {}, text), h('b', {}, fmt.money(v))))), h('div', {}, h('small', {}, 'Credit'), credit.map(([text, v]) => h('p', {}, h('span', {}, text), h('b', {}, fmt.money(v)))))), h('p', { class: 'taccount__f' }, foot));
    const rest = cleared - receipt;
    return h('div', {}, h('div', { class: 'taccounts' },
      account('GR/IR clearing', 'Goods receipt and invoice receipt', [['This invoice', cleared]], [['Goods receipts', receipt]], ui.status(rest ? `${fmt.money(rest)} waits for goods` : 'Balanced', rest ? 2 : 3)),
      diff > 0 && account('Price differences', 'Billed above the order price', [['This invoice', diff]], [], ui.status(`${fmt.money(diff)} more than ordered`, 1)),
      account('Supplier', S.supplier(S.purchase(bill.purchase).supplier).name, [], [['This invoice', bill.net]], ui.status(store.billState(bill).text, store.billState(bill).crit))),
    h('p', { class: 'dim' }, 'Simplified: one entry for each account, without tax.'));
  };
  D.print = (paper) => { const box = h('div', { class: 'printbox' }, paper); document.body.append(box); addEventListener('afterprint', () => box.remove(), { once: true }); print(); };
})();
