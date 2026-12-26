// The front panel at the bottom: a pressure gauge for the promise, and the days ahead.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { story, stage } = LIVE;
  const { clamp } = LIVE.math;
  const { money, date } = SUPPLY;
  const $ = (id) => document.getElementById(id);

  /* ---------- gauge: working days early or late ---------- */
  const EARLY = -4;
  const LATE = SUPPLY.plan({ wait: story.PLACES }).daysLate + 1;
  const angle = (late) => -130 + ((clamp(late, EARLY, LATE) - EARLY) / (LATE - EARLY)) * 260;
  const at = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r].map((v) => v.toFixed(1)).join(' '); };
  const arc = (r, a, b) => `M${at(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(r, b)}`;
  function drawGauge() {
    const ticks = Array.from({ length: LATE - EARLY + 1 }, (_, i) => `<path d="M${at(80, angle(EARLY + i))}L${at((EARLY + i) % 5 ? 73 : 69, angle(EARLY + i))}"/>`).join('');
    $('gauge').innerHTML = `<defs><linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#b9c3c9"/><stop offset="1" stop-color="#7d8a93"/></linearGradient></defs>
      <circle cx="100" cy="100" r="99" fill="url(#rim)"/><circle cx="100" cy="100" r="91" fill="#f7faf9"/>
      <g fill="none" stroke-width="9"><path d="${arc(83, angle(EARLY), angle(0.5))}" stroke="#4fa285"/><path d="${arc(83, angle(0.5), angle(LATE))}" stroke="#ff5a36"/></g>
      <g stroke="#46123a" stroke-width="2.200" stroke-linecap="round">${ticks}</g>
      <text x="100" y="146" id="gauge-number"></text><text x="100" y="165" id="gauge-unit"></text>
      <g id="needle"><path d="M97 116 99 32a1 1 0 0 1 2 0l2 84z" fill="#46123a"/></g><circle cx="100" cy="100" r="9" fill="#46123a"/><circle cx="100" cy="100" r="3.500" fill="#c9d1d6"/>`;
  }
  function earliness(plan) {
    return plan.daysLate || -SUPPLY.workdaysBetween(plan.delivery, story.ORDER.requested);
  }
  function promise() {
    const plan = story.result();
    const ahead = story.outlook();
    const late = earliness(ahead);
    $('needle').style.transform = `rotate(${angle(late)}deg)`;
    $('gauge-number').textContent = late > 0 ? late : late < 0 ? -late : 'On';
    $('gauge-unit').textContent = late ? `${Math.abs(late) === 1 ? 'day' : 'days'} ${late > 0 ? 'late' : 'early'}` : 'time';
    $('front').dataset.state = !plan.complete ? 'open' : plan.onTime ? 'good' : 'late';
    $('when').textContent = plan.complete ? `Arrives ${date(plan.delivery)}` : `${story.empty() || plan.problems.length ? (story.empty() ? `${story.empty()} ${story.empty() === 1 ? 'place' : 'places'} empty` : 'Below the minimum') : ''}`;
    $('what').textContent = plan.complete ? (plan.onTime ? `On time for ${money(plan.total)} extra` : `${money(plan.lateFee)} late fee, ${money(plan.total)} in all`)
      : `Left like this: ${date(ahead.delivery)}, ${ahead.total ? money(ahead.total) : 'no cost'}`;
    const [shut, show] = [story.isCommitted(), LIVE.world.state.show];
    $('send').hidden = shut;
    $('undo').hidden = shut;
    $('skip').hidden = !show;
    $('again').hidden = !shut || !!show;
    $('undo').disabled = !story.canUndo();
    $('send').disabled = !plan.complete;
  }

  /* ---------- days ---------- */
  function drawCells() {
    const { main, plan } = story.current();
    $('cells').innerHTML = Array.from({ length: story.DAYS + 1 }, (_, day) => {
      const real = SUPPLY.at(day);
      const events = story.events(day);
      const dots = ['SD', 'MM'].map((area) => { const n = events.filter((e) => e.area === area && !e.alert).length; return n ? `<i class="${area.toLowerCase()}" style="--n:${Math.min(3, n)}"></i>` : ''; }).join('');
      const marks = [!SUPPLY.isWorkday(day) && 'rest', day === story.ORDER.requested && 'wanted', day === Math.floor(main.arrive) && 'lands', plan.daysLate && day > story.ORDER.requested && day <= plan.delivery && 'overdue', real.getDay() === 1 && 'monday'].filter(Boolean).join(' ');
      return `<div class="${marks}"><b>${real.getDate()}</b>${dots}</div>`;
    }).join('');
    $('cells').style.setProperty('--days', story.DAYS + 1);
  }
  let shownDay = -1;
  let shownEvents = '';
  function days() {
    const day = Math.floor(story.clock.t);
    $('cells').style.setProperty('--at', story.clock.t / (story.DAYS + 1));
    $('play').dataset.on = story.clock.playing;
    $('play-name').textContent = story.clock.playing ? 'Pause the days' : 'Play the days';
    const events = story.events(day);
    const fee = story.feeSoFar(day);
    const text = events.map((e) => `<li><button type="button" class="${e.area.toLowerCase()}${e.alert ? ' flag' : ''}" data-doc="${e.doc.kind}:${e.doc.id}">${e.text}</button></li>`).join('')
      + (fee ? `<li class="fee">Late fee so far: ${money(fee)}</li>` : '') || `<li class="quiet">${SUPPLY.isWorkday(day) ? (day ? 'No arrivals or departures' : 'Today') : 'Weekend, trucks rest'}</li>`;
    if (text !== shownEvents) { $('events').innerHTML = text; shownEvents = text; }
    if (day === shownDay) return;
    shownDay = day;
    $('date').textContent = date(day);
    $('day').value = day;
    $('day').setAttribute('aria-valuetext', `${date(day, true)}. ${events.map((e) => e.text).join('. ')}`);
  }

  const SPEED = 0.9; // days a second
  function toggle() {
    const { clock } = story;
    if (!clock.playing && clock.t >= story.DAYS + 0.9) story.setTime(0);
    clock.playing = !clock.playing;
    days();
    stage.wake();
  }
  function start() {
    drawGauge();
    $('day').max = story.DAYS;
    $('day').addEventListener('input', (event) => { story.clock.playing = false; story.setDay(Number(event.target.value)); });
    $('play').addEventListener('click', toggle);
    story.on('time', () => { days(); stage.wake(); });
    story.on('plan', () => { promise(); drawCells(); days(); stage.wake(); });
    stage.listen((name, step) => {
      if (name !== 'tick' || !story.clock.playing) return;
      story.setTime(story.clock.t + step * SPEED);
      if (story.clock.t >= story.DAYS + 0.9) { story.clock.playing = false; days(); }
    });
    promise();
    drawCells();
    days();
  }
  LIVE.front = { start, promise };
})();
