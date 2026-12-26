// The order drawn twice: as a generated object page and as a hand-made control.
(() => {
  'use strict';
  const { story, order, customer, material, availability, plan, sources, date, money, number } = SUPPLY;

  function buildObjectPage() {
    const sale = order(story.order);
    const rows = availability(sale.id).map((item) => `
      <tr><td>${material(item.material).name}</td><td class="num">${item.qty}</td>
      <td class="num">${item.confirmed}</td><td>${item.short ? `<span class="short">${item.short} missing</span>` : 'Confirmed'}</td></tr>`).join('');
    const page = document.getElementById('object-page');
    page.innerHTML = `
      <div class="part" data-part="header"><strong>${sale.id}</strong><span>Sales order, ${customer(sale.customer).name}</span></div>
      <dl class="part" data-part="fields">
        <div><dt>Requested</dt><dd>${date(sale.requested)}</dd></div>
        <div><dt>Delivery</dt><dd>Complete only</dd></div>
        <div><dt>Net value</dt><dd>${money(sale.net)}</dd></div>
      </dl>
      <div class="part" data-part="items"><table>
        <thead><tr><th scope="col">Product</th><th scope="col" class="num">Ordered</th><th scope="col" class="num">In stock</th><th scope="col">Status</th></tr></thead>
        <tbody>${rows}</tbody></table></div>`;

    const buttons = [...document.querySelectorAll('#annotations button')];
    let pinned = 'items';
    const show = (name) => {
      page.querySelectorAll('.part').forEach((part) => part.classList.toggle('is-shown', part.dataset.part === name));
      buttons.forEach((button) => button.classList.toggle('is-shown', button.dataset.part === name));
    };
    const pin = (name) => {
      pinned = name;
      buttons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.part === name));
      show(name);
    };
    buttons.forEach((button) => {
      button.addEventListener('click', () => pin(button.dataset.part));
      button.addEventListener('pointerenter', () => show(button.dataset.part));
      button.addEventListener('pointerleave', () => show(pinned));
    });
    pin(pinned);
  }

  function buildControl() {
    const line = availability(story.order).find((item) => item.material === story.material);
    const holder = document.getElementById('pieces');
    const slider = document.getElementById('covered');
    const result = document.getElementById('covered-result');
    holder.innerHTML = Array.from({ length: line.qty }, () => '<i></i>').join('');
    const pieces = [...holder.children];
    slider.max = line.short;
    const nearest = sources.find((source) => source.id === '1020');
    const update = () => {
      const covered = Number(slider.value);
      pieces.forEach((piece, i) => {
        piece.className = i < line.confirmed ? 'in-stock' : i < line.confirmed + covered ? 'brought' : '';
      });
      slider.style.setProperty('--done', `${covered / line.short * 100}%`);
      const missing = plan({ wait: covered }).missing;
      result.textContent = missing ? `${number(line.qty - missing)} of ${line.qty} ready, ${missing} missing` : `All ${line.qty} ready`;
    };
    slider.value = nearest.max;
    slider.addEventListener('input', update);
    update();
  }

  MAIN.compare = { buildObjectPage, buildControl };
})();
