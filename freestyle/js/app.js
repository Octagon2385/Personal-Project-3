// Connects the scene, the panels, the address and the buttons.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { story, stage, world, papers, land, labels } = LIVE;
  const $ = (id) => document.getElementById(id);
  const [dock, body] = [$('dock'), $('dock-body')];
  let panel = null; // plan, find, built, result or a document
  let opener = null;

  let hintTimer = 0;
  function say(text, loud) {
    $('say').textContent = text;
    $('hint').textContent = text;
    $('hint').hidden = !text;
    layout();
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { $('hint').hidden = true; layout(); }, loud ? 5000 : 3600);
  }

  /* ---------- free space for the scene ---------- */
  const narrow = () => window.innerWidth < 760;
  function layout() {
    const front = $('front').getBoundingClientRect();
    const top = $('top').getBoundingClientRect();
    const open = !dock.hidden;
    const opening = $('opening');
    const sheet = !narrow() ? 0 : open ? dock.offsetHeight : opening.hidden ? 0 : opening.offsetHeight + 20;
    document.documentElement.style.setProperty('--front', `${front.height}px`);
    document.documentElement.style.setProperty('--top', `${top.height}px`);
    stage.setInset({ top: top.height + 6, left: opening.hidden || window.innerWidth < 960 ? 0 : Math.min(340, window.innerWidth * 0.235), bottom: front.height + sheet, right: open && !narrow() ? dock.offsetWidth : 0 });
    labels.avoid([$('opening'), $('hint'), $('gauge'), $('top')].filter((element) => element.getBoundingClientRect().width));
    stage.wake();
  }

  /* ---------- the panel ---------- */
  function show(next, { focus = true } = {}) {
    if (dock.hidden && focus) opener = document.activeElement;
    panel = next;
    world.state.planning = next === 'plan';
    dock.hidden = !next;
    document.body.dataset.panel = next ? (typeof next === 'string' ? next : 'paper') : '';
    document.querySelectorAll('[data-panel]').forEach((button) => button.setAttribute('aria-expanded', button.dataset.panel === next));
    if (next) {
      $('opening').hidden = true;
      if (next === 'plan') { body.innerHTML = papers.planPage(); papers.planUpdate(body); } else if (next === 'find') { body.innerHTML = papers.findPage(); papers.findUpdate(body); } else if (next === 'built') body.innerHTML = papers.builtPage();
      else if (next === 'result') body.innerHTML = papers.resultPage();
      else body.innerHTML = papers.pages[next.kind](next.id);
      dock.scrollTop = 0;
      if (focus) (next === 'find' && !narrow() ? $('query') : body).focus({ preventScroll: true });
    } else {
      select(null);
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    }
    layout();
  }
  function select(doc) {
    world.state.selected = doc;
    const hash = doc && doc.kind === 'order' ? `#${doc.id}` : '';
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash || window.location.pathname + window.location.search);
  }
  // Opens a document and shows where it is in the model.
  function open(doc, focus = true) {
    if (doc.kind === 'source') {
      select(doc);
      show('plan', { focus });
      const row = body.querySelector(`[data-source="${doc.id}"]`);
      row.scrollIntoView({ block: 'nearest' });
      if (focus) row.querySelector('input').focus({ preventScroll: true });
      return;
    }
    select(doc.kind === 'delivery' ? { kind: 'order', id: doc.id } : doc);
    show(doc, { focus });
    look(doc);
  }
  function look(doc) {
    const find = { order: SUPPLY.order, delivery: SUPPLY.order, purchase: SUPPLY.purchase }[doc.kind];
    if (doc.kind === 'material') return stage.go('rack', [doc.id]);
    if (find) {
      const entry = find(doc.id);
      return stage.go('around', [[entry.plant, entry.customer || entry.supplier], 5]);
    }
    const id = doc.kind === 'bill' ? SUPPLY.purchase(SUPPLY.bill(doc.id).purchase).supplier : doc.id;
    return id === land.HOME.id ? stage.go('floor') : stage.go('around', [[id], 9]);
  }
  function enter(view, panelToo = true) {
    $('opening').hidden = true;
    if (narrow() && panel) show(null, { focus: false });
    if (view === 'warehouse' && panelToo && !story.isCommitted() && !narrow() && panel !== 'plan') show('plan', { focus: false });
    layout();
    stage.go(view === 'warehouse' && story.isCommitted() ? 'floor' : view, [], 2.4);
  }

  /* ---------- sending the plan ---------- */
  let sliding = 0; // waits for the slider to rest before speaking
  function send() {
    if (!story.result().complete) return;
    story.clock.playing = false;
    clearTimeout(sliding);
    story.commit();
    select(null);
    show(null);
    LIVE.payoff.play(say, () => { say(story.result().onTime ? 'Delivered on time.' : 'Delivered late.'); show('result'); });
    $('skip').focus({ preventScroll: true });
  }
  function again() {
    story.setTime(0);
    story.reopen();
    show(narrow() ? null : 'plan', { focus: false });
    enter('warehouse');
    say('The plan is open again. Change it, or start over.');
  }

  /* ---------- events ---------- */
  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { dataset } = button;
    if (dataset.go) enter(dataset.go);
    else if (dataset.panel) {
      if (panel === dataset.panel) show(null);
      else if (dataset.panel === 'plan' && story.isCommitted()) show(world.state.show ? null : 'result');
      else show(dataset.panel);
    } else if (dataset.panelLink) { if (!narrow()) show('plan'); enter('warehouse'); } else if (dataset.doc) { const [kind, id] = dataset.doc.split(':'); open({ kind, id }); } else if (dataset.step) {
      const { source } = button.closest('[data-source]').dataset;
      story.setQty(source, story.used(source) + Number(dataset.step));
      LIVE.sound.play(dataset.step > 0 ? 'set' : 'lift', story.used(source));
      if (button.disabled) button.parentElement.querySelector('input').focus();
    } else if ('again' in dataset || button.id === 'again') again();
    else if (button.id === 'begin') enter('warehouse');
    else if (button.id === 'close') show(null);
    else if (button.id === 'undo') { story.undo(); LIVE.sound.play('lift'); } else if (button.id === 'reset') { story.reset(); say('All 42 places are empty again.'); body.focus({ preventScroll: true }); } else if (button.id === 'send') send();
    else if (button.id === 'skip') LIVE.payoff.skip();
    else if (button.id === 'motion') stage.setMotion(!stage.hasMotion());
    else if (button.id === 'sound') button.setAttribute('aria-pressed', LIVE.sound.toggle());
  });
  body.addEventListener('input', (event) => {
    if (event.target.id === 'query') { papers.findUpdate(body); return; }
    const { source } = event.target.closest('[data-source]').dataset;
    const goal = Number(event.target.value);
    const had = story.used(source);
    story.setQty(source, goal);
    const got = story.used(source);
    if (got !== goal) { event.target.value = got; if (!story.empty()) say('All 42 places are full. Take some back first.'); }
    if (got !== had) LIVE.sound.play(got > had ? 'set' : 'lift', got);
    clearTimeout(sliding);
    sliding = setTimeout(() => { $('say').textContent = `${got} from ${labels.sourceName(source)}. ${$('when').textContent}. ${$('what').textContent}`; }, 500);
  });
  dock.addEventListener('scroll', () => dock.toggleAttribute('data-scrolled', dock.scrollTop > 8), { passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel) { event.preventDefault(); show(null); }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.target.matches('[type=search]')) { event.preventDefault(); story.undo(); }
  });

  story.on('plan', () => { if (panel === 'plan') papers.planUpdate(body); else if (panel && panel.kind) body.innerHTML = papers.pages[panel.kind](panel.id); });
  let paperDay = 0;
  story.on('time', () => {
    const day = story.clock.t;
    if (!panel || !panel.kind || Math.abs(day - paperDay) < 0.2) return;
    paperDay = day;
    const line = body.querySelector('.now');
    if (!line) return;
    const next = document.createElement('div');
    next.innerHTML = papers.pages[panel.kind](panel.id);
    line.textContent = next.querySelector('.now').textContent;
  });

  let inside = null;
  stage.listen((name) => {
    if (name === 'resize') layout();
    if (name === 'motion') { $('motion').setAttribute('aria-pressed', !stage.hasMotion()); if (!stage.hasMotion() && story.clock.playing) $('play').click(); }
    if (name === 'draw' && inside !== stage.isInside()) {
      inside = stage.isInside();
      document.body.dataset.view = inside ? 'warehouse' : 'map';
      document.querySelectorAll('[data-go]').forEach((button) => button.setAttribute('aria-pressed', (button.dataset.go === 'warehouse') === inside));
    }
  });
  function follow() {
    const id = window.location.hash.slice(1);
    if (SUPPLY.order(id)) open({ kind: 'order', id }, false);
  }
  window.addEventListener('hashchange', follow);

  const who = SUPPLY.customer(story.ORDER.customer);
  $('opening-title').textContent = `${who.name} is missing ${story.PLACES} grinders`;
  $('opening-text').textContent = `Its order is due in ${who.city} on ${SUPPLY.date(story.ORDER.requested, true).replace(/ \d+$/, '')}, and the purchase order that should bring them is late. Find them somewhere else.`;
  LIVE.input.connect({ say, choose: (doc) => { if (doc) open(doc, false); } });
  LIVE.front.start();
  stage.start();
  new ResizeObserver(layout).observe($('front'));
  new ResizeObserver(layout).observe(dock);
  layout();
  stage.go('map', [], 0.01);
  follow();
  if (!SUPPLY.order(window.location.hash.slice(1))) stage.arrive();
})();
