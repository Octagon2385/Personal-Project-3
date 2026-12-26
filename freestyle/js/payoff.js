// After the plan is sent: the days run, goods arrive, the places fill, the order is packed and leaves.
(() => {
  'use strict';
  const { LIVE, SUPPLY } = window;
  const { story, stage, world, sound } = LIVE;
  let run = null;

  // Moves time from where it is to `goal` in `seconds`. Resolves early when the show is skipped.
  const flow = (show, goal, seconds) => new Promise((done) => { Object.assign(show, { from: story.clock.t, goal, seconds, began: 0, done }); stage.wake(); });
  stage.listen((name, step) => {
    if (name !== 'tick' || !run || !run.done) return;
    run.began += step;
    const k = Math.min(1, run.began / run.seconds);
    story.setTime(run.from + (run.goal - run.from) * k);
    if (k === 1) { const { done } = run; run.done = null; done(); }
  });

  async function play(say, finish) {
    const { main, receipts, packing, plan } = story.current();
    const last = Math.max(...receipts.map((entry) => entry.ready));
    const from = [...new Set(plan.used.map((entry) => entry.from))];
    const show = { skipped: false };
    run = show;
    world.state.show = true;
    LIVE.front.promise();
    story.setTime(0);
    sound.play('send');
    const end = () => {
      run = null;
      world.state.show = false;
      story.setTime(main.arrive + 0.08);
      sound.play(plan.onTime ? 'done' : 'late');
      LIVE.front.promise();
      finish();
    };
    show.end = end;
    if (stage.isCalm()) { stage.go('around', [[story.ORDER.customer, SUPPLY.story.plant], 5]); end(); return; }
    const stops = [
      ['The goods are on their way.', () => stage.go('around', [[...from, SUPPLY.story.plant], 6], 1.4), last - 0.75, Math.min(6.5, 2.6 + last * 0.3)],
      ['Goods receipt: the last grinders are checked in.', () => stage.go('order', [], 2.2), last - 0.06, 2.2],
      ['Every place is full.', null, last + 0.36, 3.6],
      ['Packed as one complete delivery.', null, packing[0] + 0.72, 2.4],
      ['Goods issue: the order leaves for Vennmouth.', () => stage.go('floor', [], 1.4), main.leave + 0.02, 2.6],
      ['', () => stage.go('around', [[SUPPLY.story.plant, story.ORDER.customer], 6], 2), main.arrive + 0.05, 4.6],
    ];
    for (const [text, look, goal, seconds] of stops) {
      if (text) say(text, true);
      if (look) look();
      await flow(show, goal, seconds);
      if (run !== show) return;
    }
    end();
  }
  function skip() {
    if (!run) return;
    const { end } = run;
    stage.go('around', [[SUPPLY.story.plant, story.ORDER.customer], 6], 0.6);
    end();
  }
  LIVE.payoff = { play, skip };
})();
