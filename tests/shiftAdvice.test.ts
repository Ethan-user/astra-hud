import assert from 'node:assert/strict';
import test from 'node:test';

import { advise, ecoGear, perfGear, rpmAt } from '../src/obd/shiftAdvice.ts';

// A six-speed learned table, rpm per km/h, first gear first.
const RATIOS = [95, 52, 34, 25, 20, 17];

test('rpm is speed times the gear ratio', () => {
  assert.equal(rpmAt(50, 34), 1700);
});

test('eco picks the tallest gear that still clears the floor', () => {
  // 68 km/h: 6th = 1156, 5th = 1360, 4th = 1700, 3rd = 2312.
  assert.equal(ecoGear(68, RATIOS, 1600), 4);
  // 30 km/h: 3rd = 1020, 2nd = 1560, 1st = 2850 -> only first clears.
  assert.equal(ecoGear(30, RATIOS, 1600), 1);
  assert.equal(ecoGear(0, RATIOS, 1600), null);
  assert.equal(ecoGear(68, [], 1600), null);
});

test('perf picks the shortest gear that stays under the ceiling', () => {
  // 68 km/h: 1st = 6460 (over 6000), 2nd = 3536.
  assert.equal(perfGear(68, RATIOS, 6000), 2);
  // 20 km/h: 1st = 1900, so first is usable.
  assert.equal(perfGear(20, RATIOS, 6000), 1);
  assert.equal(perfGear(68, [], 6000), null);
});

test('advise reports current gear, eco, perf and a shift direction', () => {
  // 68 km/h in 4th at 1700 rpm.
  const advice = advise({ speedKmh: 68, rpm: 1700, ratios: RATIOS });
  assert.equal(advice.current, 4);
  assert.equal(advice.eco, 4);
  assert.equal(advice.perf, 2);
  assert.equal(advice.shift, 'down');

  // Same speed in 2nd: below the eco gear, so shift up.
  const short = advise({ speedKmh: 68, rpm: 3536, ratios: RATIOS, throttle: 20, coolant: 90 });
  assert.equal(short.current, 2);
  assert.equal(short.shift, 'up');
});

test('load or throttle raises the eco floor', () => {
  assert.equal(advise({ speedKmh: 68, rpm: 2312, ratios: RATIOS, throttle: 10 }).eco, 4);
  assert.equal(advise({ speedKmh: 68, rpm: 2312, ratios: RATIOS, throttle: 60 }).eco, 3);
  assert.equal(advise({ speedKmh: 68, rpm: 2312, ratios: RATIOS, load: 70 }).eco, 3);
});

test('a cold engine suppresses eco advice but keeps perf', () => {
  const cold = advise({ speedKmh: 68, rpm: 1700, ratios: RATIOS, coolant: 40 });
  assert.equal(cold.eco, null);
  assert.equal(cold.perf, 2);
  assert.equal(cold.shift, null);
});

test('no learned ratios means no advice', () => {
  const none = advise({ speedKmh: 68, rpm: 1700, ratios: [] });
  assert.deepEqual(none, { current: null, eco: null, perf: null, shift: null });
});
