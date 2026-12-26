// The taps, the gauge and the result. All sums come from SUPPLY.plan.
(() => {
  'use strict';
  const { story, sources, order, material, customer, supplier, purchase, plant, plan, money } = SUPPLY;
  const el = (id) => document.getElementById(id);

  const date = (day) => SUPPLY.date(day).replace(/ /g, '\u00a0');

  const sale = order(story.order);
  const late = purchase(story.purchase);
  const wanted = sale.items.find((item) => item.material === story.material).qty;

  // Transfers fill the gap first. Air freight and waiting both cover the rest, so only one can be open.
  const taps = [
    { id: '1020', name: plant('1020').name },
    { id: '1030', name: plant('1030').name },
    { id: 'kessel', name: 'By air', rest: true },
    { id: 'wait', name: 'Wait', rest: true },
  ].map((tap) => ({ ...tap, source: sources.find((source) => source.id === tap.id), open: false, qty: 0 }));

  function share(isOpen) {
    let left = story.short;
    return Object.fromEntries(taps.filter(isOpen).map((tap) => {
      const qty = Math.min(tap.source.max, left);
      left -= qty;
      return [tap.id, qty];
    }));
  }

  // The lowest total of every combination of taps that is on time.
  const cheapest = Math.min(...Array.from({ length: 2 ** taps.length }, (_, mask) => plan(share((tap) => mask & (1 << taps.indexOf(tap)))))
    .filter((result) => result.onTime).map((result) => result.total));

  // "Duetta 2 espresso machine" becomes "espresso machine", and "Water filter kit" starts in lower case.
  function plainName(id) {
    const name = material(id).name.replace(/^Duetta \d /, '');
    return name.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase());
  }

  function fillTexts() {
    const list = sale.items.map((item) => `${item.qty} ${plainName(item.material)}s`);
    const buyer = customer(sale.customer);
    const maker = supplier(late.supplier);
    el('story').textContent = `${buyer.name} wants ${list[0]}, ${list[1]} and ${list[2]} in one delivery by ${date(sale.requested)}. The warehouse is ${story.short} grinders short, so nothing can leave. Open the taps to cover the gap.`;
    el('supplier-name').textContent = maker.name;
    el('supplier-note').textContent = `${late.items[0].qty} grinders, due ${date(late.confirmed)}`;
    el('warehouse-name').textContent = `${plant(story.plant).name} warehouse`;
    el('warehouse-note').textContent = `Order ${sale.id}`;
    el('customer-name').textContent = buyer.name;
    el('customer-note').textContent = `Due ${date(sale.requested)}`;
  }

  function buildTaps(onChange) {
    taps.forEach((tap) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tap';
      button.innerHTML = '<span class="tap-knob"><span class="tap-handle"></span></span><span class="tap-name"></span><span class="tap-qty"></span><span class="tap-cost"></span>';
      button.querySelector('.tap-name').textContent = tap.name;
      button.addEventListener('click', () => {
        tap.open = !tap.open;
        if (tap.open && tap.rest) taps.forEach((other) => { if (other.rest && other !== tap) other.open = false; });
        onChange();
      });
      tap.button = button;
      el('taps').append(button);
    });
  }

  function closeAll() {
    taps.forEach((tap) => { tap.open = false; });
  }

  function update() {
    const picks = share((tap) => tap.open);
    taps.forEach((tap) => {
      const qty = picks[tap.id] || 0;
      tap.button.setAttribute('aria-pressed', tap.open);
      tap.button.querySelector('.tap-qty').textContent = tap.open ? `${qty} added` : `up to ${tap.source.max}`;
      tap.button.querySelector('.tap-cost').textContent = tap.source.extra ? `${money(tap.source.extra)} each` : date(tap.source.arrives);
    });
    const result = plan(picks);
    const [main, more] = describe(result);
    el('status-main').textContent = main;
    el('status-more').textContent = more;
    el('again').hidden = !result.complete;
    el('gauge').setAttribute('aria-label', `Gauge: ${result.missing} grinders missing`);
    return { ...result, picks };
  }

  function describe(result) {
    if (!result.covered) return [`${result.missing} grinders missing`, 'Open a tap to bring some in.'];
    if (!result.complete) return [`${result.missing} grinders still missing`, `${money(result.extraCost)} in extra costs so far.`];
    if (!result.onTime) return [`Late, ${date(result.delivery)}`, `${result.daysLate} working days late, which costs ${money(result.total)}.`];
    return [`On time, ${date(result.delivery)}`, `${money(result.total)} extra. ${result.total === cheapest ? 'It cannot be done for less.' : 'It can be done for less.'}`];
  }

  // The gauge runs from 0 to the ordered quantity over 240 degrees.
  function drawGauge() {
    const marks = [];
    for (let value = 0; value <= wanted; value += 5) {
      const turn = angleOf(value);
      const major = value % 20 === 0;
      marks.push(`<path class="${major ? 'mark-major' : 'mark'}" d="M60 8v${major ? 9 : 5}" transform="rotate(${turn} 60 60)"/>`);
      if (major) {
        const radians = (turn - 90) * Math.PI / 180;
        marks.push(`<text x="${(60 + Math.cos(radians) * 33).toFixed(1)}" y="${(60 + Math.sin(radians) * 33 + 5).toFixed(1)}">${value}</text>`);
      }
    }
    el('gauge-marks').innerHTML = marks.join('');
  }
  const angleOf = (value) => -120 + value / wanted * 240;

  MAIN.controls = { taps, fillTexts, buildTaps, closeAll, update, drawGauge, angleOf, sale, lateQty: late.items[0].qty, wanted, short: story.short };
})();
