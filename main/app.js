// Wires the hero together and runs its clock.
(() => {
  'use strict';
  const { createFlow, BOXES } = MAIN.flow;
  const { controls, layout } = MAIN;
  const el = (id) => document.getElementById(id);
  const hero = document.querySelector('.hero');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const perBox = controls.wanted / BOXES;

  const flow = createFlow(el('layer-flow'), { missing: controls.short / perBox, late: controls.lateQty / perBox });
  const headline = MAIN.headline.createHeadline(el('title'));
  const rack = MAIN.rack.createRack(el('rack'), el('supply-live'));
  const doors = [...document.querySelectorAll('.door')];
  const documents = SUPPLY.flow(controls.sale.id);
  const doneDocuments = documents.filter((step) => step.done).length;

  const needle = { value: 0, speed: 0, target: 0, shown: null };
  let paused = calm.matches;
  let visible = true;
  let frame = 0;
  let last = 0;
  let missing = 0;
  let onTime = false;
  let plumbing = null;

  // ---------- Clock ----------

  function wake() {
    if (frame || !plumbing || !visible || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function tick(time) {
    frame = 0;
    const seconds = Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;
    flow.step(seconds);
    headline.step(seconds);
    moveNeedle(seconds);
    flow.draw();
    if (!visible || document.hidden) return;
    if (paused ? headline.busy() : missing || flow.busy() || headline.busy() || needleBusy()) frame = requestAnimationFrame(tick);
  }

  function moveNeedle(seconds) {
    needle.speed += ((needle.target - needle.value) * 70 - needle.speed * 8) * seconds;
    needle.value += needle.speed * seconds;
    const tremble = missing && !paused ? Math.sin(last * 0.05) * 0.35 : 0;
    showNeedle(controls.angleOf(needle.value + tremble));
  }
  function showNeedle(angle) {
    if (angle === needle.shown) return;
    needle.shown = angle;
    el('needle').style.transform = `rotate(${angle.toFixed(2)}deg)`;
  }
  const needleBusy = () => Math.abs(needle.target - needle.value) > 0.02 || Math.abs(needle.speed) > 0.02;

  function settle() {
    flow.finish();
    headline.settle();
    needle.value = needle.target;
    needle.speed = 0;
    showNeedle(controls.angleOf(needle.value));
    flow.draw();
  }

  // ---------- Story ----------

  function knock(door) {
    if (paused || door === undefined) return;
    doors[door].animate([{ transform: 'none' }, { transform: `translateX(${plumbing.radius > 16 ? 4 : 0}px) scale(1.008)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }

  function refresh() {
    const result = controls.update();
    missing = result.missing;
    onTime = result.onTime;
    flow.restock(paused);
    const boxSources = controls.taps.flatMap((tap) => Array(Math.round((result.picks[tap.id] || 0) / perBox)).fill(tap.id));
    while (boxSources.length < controls.short / perBox) boxSources.push(null);
    flow.setSources(boxSources, (id) => plumbing.feeders[controls.taps.findIndex((tap) => tap.id === id)], paused);
    flow.shake(missing > 0 && !paused);
    press();
    if (result.complete) {
      flow.ship(() => {
        if (!paused) headline.release();
        flow.sendPapers(documents.length - doneDocuments, knock, paused);
      }, paused);
    }
    if (paused) settle();
    wake();
  }

  // Shows the shortage on the gauge and the lamp, and by squeezing the headline.
  function press() {
    el('lamp').classList.toggle('is-lit', !onTime);
    needle.target = missing;
    headline.press(missing / controls.short);
  }

  function setPaused(next) {
    paused = next;
    document.documentElement.classList.toggle('is-still', paused);
    el('pause').querySelector('span').textContent = paused ? 'Play motion' : 'Pause motion';
    el('pause').classList.toggle('is-paused', paused);
    rack.setInstant(paused);
    flow.shake(missing > 0 && !paused);
    if (paused) settle();
    wake();
  }

  // ---------- Layout ----------

  function lay() {
    plumbing = layout.measure(hero, controls.taps.map((tap) => tap.button.querySelector('.tap-knob')));
    flow.resize(plumbing, layout.draw(plumbing, el('layer-back'), el('layer-front')));
    flow.draw();
  }

  controls.fillTexts();
  controls.drawGauge();
  controls.buildTaps(refresh);
  MAIN.compare.buildObjectPage();
  MAIN.compare.buildControl();
  controls.update();
  el('pause').hidden = false;
  el('pause').addEventListener('click', () => setPaused(!paused));
  el('again').addEventListener('click', () => {
    controls.closeAll();
    refresh();
    controls.taps[0].button.focus();
  });
  calm.addEventListener('change', () => setPaused(calm.matches));
  document.addEventListener('visibilitychange', wake);
  el('title').addEventListener('pointerenter', wake);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(hero);

  document.fonts.ready.then(() => {
    lay();
    setPaused(calm.matches);
    if (paused) refresh();
    else {
      missing = controls.short;
      flow.open();
      flow.shake(true);
      flow.sendPapers(doneDocuments, knock, false);
      flow.after(1.9, press);
      wake();
    }
    let waiting = 0;
    let size = `${hero.clientWidth}x${hero.clientHeight}`;
    new ResizeObserver(() => {
      const next = `${hero.clientWidth}x${hero.clientHeight}`;
      if (next === size) return;
      size = next;
      clearTimeout(waiting);
      waiting = setTimeout(() => { lay(); wake(); }, 120);
    }).observe(hero);
  });
})();
