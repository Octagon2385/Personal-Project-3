// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../shared/supply.js');

test('today is Monday 11 October 2027', () => {
  assert.equal(S.date(0, true), 'Monday 11 October 2027');
  assert.equal(S.date(11), 'Fri 22 Oct');
});

test('every reference points at something that exists', () => {
  S.orders.forEach((o) => {
    assert.ok(S.customer(o.customer) && S.plant(o.plant), o.id);
    o.items.forEach((i) => assert.ok(S.material(i.material), o.id));
  });
  S.purchases.forEach((p) => {
    assert.ok(S.supplier(p.supplier) && S.plant(p.plant), p.id);
    assert.equal(p.items.length, p.received.length, p.id);
    p.items.forEach((i) => assert.ok(S.material(i.material), p.id));
  });
  S.bills.forEach((b) => assert.equal(S.purchase(b.purchase).items.length, b.lines.length, b.id));
  S.requisitions.forEach((r) => assert.ok(S.material(r.material) && S.plant(r.plant), r.id));
  S.materials.forEach((m) => S.plants.forEach((p) => assert.ok(S.onHand(m.id, p.id) >= 0)));
});

test('every business date is a working day', () => {
  const days = [
    ...S.orders.flatMap((o) => [o.created, o.requested]),
    ...S.purchases.flatMap((p) => [p.created, p.due, p.confirmed ?? 0]),
    ...S.requisitions.map((r) => r.needed), ...S.bills.map((b) => b.date), ...S.sources.map((s) => s.arrives),
  ];
  days.forEach((day) => assert.ok(S.isWorkday(day), `${day} is ${S.date(day)}`));
});

test('only the planted problems show up', () => {
  assert.deepEqual(S.issues().map((i) => `${i.type} ${i.doc}`), [
    'credit 1000476', 'short 1000482', 'late 4500017702', 'approval 4500017712', 'match 5105600924', 'match 5105600929',
  ]);
});

test('purchase orders above the approval limit are the ones awaiting approval', () => {
  S.purchases.filter((p) => p.net > S.APPROVAL).forEach((p) => assert.equal(p.status, 'Awaiting approval', p.id));
});

test('the Larkspur order is 42 grinders short and everything else is in stock', () => {
  assert.deepEqual(S.availability('1000482').map((i) => i.short), [0, 42, 0]);
  assert.equal(S.story.short, 42);
  assert.deepEqual(S.sources.map((s) => s.max), [45, 24, 9, 60, 80, 15]);
});

test('waiting is late, air freight is on time, Sorano misses by one day', () => {
  assert.deepEqual([S.plan({ wait: 42 }).delivery, S.plan({ wait: 42 }).daysLate], [28, 11]);
  assert.equal(S.plan({ kessel: 42 }).onTime, true);
  assert.equal(S.plan({ kessel: 42 }).total, 2688);
  assert.equal(S.plan({ sorano: 42 }).daysLate, 1);
});

test('the cheapest plan that is on time mixes both transfers with air freight', () => {
  let best = null;
  for (let a = 0; a <= 24; a += 1) for (let b = 0; b <= 9; b += 1) for (let d = 0; d <= 15; d += 1) {
    const kessel = Math.max(0, 42 - a - b - d);
    const picks = { 1020: a, 1030: b, dray: d, kessel };
    const result = S.plan(picks);
    if (result.onTime && (!best || result.total < best.total)) best = { picks, total: result.total };
  }
  assert.deepEqual(best, { picks: { 1020: 24, 1030: 9, dray: 0, kessel: 9 }, total: 1134 });
});

test('a plan reports what is missing, too much or below the minimum', () => {
  assert.deepEqual([S.plan().missing, S.plan().delivery, S.plan().onTime], [42, null, false]);
  assert.equal(S.plan({ 1020: 30, kessel: 12 }).complete, false);
  assert.equal(S.plan({ sorano: 5, kessel: 37 }).problems.length, 1);
  assert.equal(S.plan({ kessel: 50 }).spare, 8);
});
