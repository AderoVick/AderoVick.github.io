// Run from this directory with node model.test.cjs. No external dependencies.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { fit } = require('./model.js');

const sum = xs => xs.reduce((s, x) => s + x, 0);
const close = (x, y, eps = 1e-8) => assert.ok(Math.abs(x - y) <= eps, x + ' vs ' + y);

// Starts in February of a leap year to exercise UTC calendar validation.
function panel(makeValue, count = 5, days = 35, start = 28, treated = 0) {
  const dates = Array.from({ length: days }, (_, d) =>
    new Date(Date.UTC(2024, 1, 10 + d)).toISOString().slice(0, 10));
  const markets = Array.from({ length: count }, (_, i) => ({
    name: 'Region ' + i,
    values: dates.map((_, d) => makeValue(i, d))
  }));
  return { dates, markets, start, treated };
}

const observed = (i, d) => 80 + 5 * i + (d % 7) * 3 + (i * d * 11 + d + i) % 17;

test('browser script, CommonJS and frozen inputs produce the same fit', () => {
  assert.equal(globalThis.LiftModel.fit, fit);
  const context = {};
  runInNewContext(readFileSync(require.resolve('./model.js'), 'utf8'), context);
  const input = panel(observed, 12, 84, 56, 3);
  input.markets.forEach(m => { Object.freeze(m.values); Object.freeze(m); });
  Object.freeze(input.markets);
  Object.freeze(input.dates);
  Object.freeze(input);
  const a = fit(input), b = context.LiftModel.fit(input);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  a.actual[0] = -1;
  assert.equal(input.markets[3].values[0], observed(3, 0));
});

test('known 20% increase, level rescaling, perfect-fit rank withheld', () => {
  const f = fit(panel((i, d) => i === 0 ? (d < 28 ? 100 : 120) : 25 * i));
  assert.equal(f.actual.length, 35);
  assert.equal(f.dailyGap.length, 35);
  f.expected.forEach(x => close(x, 100));
  f.dailyGap.forEach((x, d) => close(x, d < 28 ? 0 : 20));
  f.weights.forEach(({ weight }) => close(weight, 0.25));
  close(f.preRmspe, 0);
  close(f.postRmspe, 20);
  close(f.totalActual, 840);
  close(f.totalExpected, 700);
  close(f.impact, 140);
  close(f.lift, 20);
  assert.equal(f.ratio, null);
  assert.equal(f.pValue, null);
  assert.ok(f.placebos.every(p => p.ratio === null));
});

test('analytical ridge optimum for one varying and three identical controls', () => {
  const data = panel((i, d) => {
    if (d >= 28) return i === 1 ? 200 : 100;
    return 100 + [4, 10, 0, 0, 0][i] * (d % 2 ? 1 : -1);
  });
  // Objective = (0.1x - 0.04)^2 + 0.0001(x^2 + (1-x)^2 / 3).
  const x = (0.1 * 0.04 + 0.0001 / 3) / (0.1 ** 2 + 4 * 0.0001 / 3);
  const f = fit(data);
  f.weights.forEach(p => close(p.weight, p.index === 1 ? x : (1 - x) / 3));
  close(f.totalExpected, 7 * (100 + 100 * x));
  close(f.postRmspe, 100 * x);
  assert.ok(f.lift < 0);
  // An unattainable pre-trajectory must not induce short selling.
  data.markets[0].values = data.dates.map((_, d) => d % 2 ? 130 : 70);
  const boundary = fit(data);
  boundary.weights.forEach(p => close(p.weight, p.index === 1 ? 1 : 0));
});

test('no post-period leakage or treatment contamination of placebo fits', () => {
  const input = panel(observed, 12, 84, 56, 2);
  const original = fit(input);
  const shifted = structuredClone(input);
  shifted.markets.forEach((m, i) => m.values.fill(i === 2 ? 180 : 75, input.start));
  assert.deepEqual(fit(shifted).weights, original.weights);
  assert.equal(fit(shifted).preRmspe, original.preRmspe);
  const newTreated = structuredClone(input);
  newTreated.markets[2].values.fill(1500);
  assert.deepEqual(fit(newTreated).placebos, original.placebos);
  const scaled = structuredClone(input);
  scaled.markets[5].values = scaled.markets[5].values.map(v => 10 * v);
  const refit = fit(scaled);
  refit.expected.forEach((x, d) => close(x, original.expected[d]));
});

test('zero actuals excluded from MAPE and zero post baseline returns null lift', () => {
  const f = fit(panel((i, d) => {
    if (i > 0) return d < 28 ? 10 : 0;
    return d < 28 ? (d % 2 ? 2 : 0) : 5;
  }));
  close(f.preMape, 50);
  close(f.preRmspe, 1);
  close(f.postRmspe, 5);
  close(f.ratio, 5);
  close(f.totalExpected, 0);
  close(f.impact, 35);
  assert.equal(f.lift, null);
  assert.equal(f.pValue, null);
});

test('in-space rank includes the observed market and is nondirectional', () => {
  for (const sign of [-1, 1]) {
    const f = fit(panel((i, d) => observed(i, d) + (i === 0 && d >= 56 ? 75 * sign : 0),
      12, 84, 56));
    assert.equal(f.placebos.length, 11);
    assert.equal(f.pValue, 1 / 12);
    assert.equal(Math.sign(f.impact), sign);
    close(f.ratio, f.postRmspe / f.preRmspe);
    f.placebos.forEach(p => {
      assert.notEqual(p.index, 0);
      close(p.ratio, p.postRmspe / p.preRmspe);
      assert.ok(p.ratio < f.ratio);
    });
    close(f.impact, sum(f.dailyGap.slice(56)));
    close(f.lift, 100 * f.impact / f.totalExpected);
  }
  const tie = fit(panel((i, d) => d < 28 ? observed(i, d) : 0));
  assert.equal(tie.ratio, 0);
  assert.equal(tie.pValue, 1);
});

test('independent gradient certificate for dense, sparse and duplicate panels', () => {
  let seed = 1041;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  for (let k = 0; k < 24; k++) {
    const n = 5 + k % 16, days = k === 15 ? 365 : 35 + 3 * k, start = days - 7;
    const input = panel((i, d) => {
      if (k % 3 === 0) return i % 2 ? 7 : observed(i, d);
      if (k % 3 === 1) return d === i ? 10000000 : (rand() < 0.85 ? 0 : 2);
      return 1 + Math.floor(rand() * 400);
    }, n, days, start, k % n);
    const f = fit(input);
    assert.equal(f.weights.length, n - 1);
    assert.equal(new Set(f.weights.map(p => p.index)).size, n - 1);
    close(sum(f.weights.map(p => p.weight)), 1, 1e-11);
    const targetMean = sum(f.actual.slice(0, start)) / start;
    const gradient = f.weights.map(({ index, weight }, j) => {
      assert.notEqual(index, input.treated);
      assert.ok(weight >= 0 && weight <= 1);
      if (j > 0) assert.ok(f.weights[j - 1].weight >= weight);
      const series = input.markets[index].values.slice(0, start);
      const mean = sum(series) / start;
      return 0.0001 * weight - sum(series.map((v, d) => v / mean * f.dailyGap[d] / targetMean)) / start;
    });
    const dualGap = sum(gradient.map((g, j) => g * f.weights[j].weight)) - Math.min(...gradient);
    assert.ok(dualGap < 1e-8, 'Suboptimal simplex point, gap = ' + dualGap);
    assert.ok(f.expected.every(x => Number.isFinite(x) && x >= 0));
    if (f.pValue !== null)
      close(f.pValue, (1 + f.placebos.filter(p => p.ratio >= f.ratio).length) / n);
  }
});

test('reject invalid dates, missing days, malformed values and unusable pre-periods', () => {
  for (const change of [
    p => { p.start = 27; }, p => { p.start = 29; }, p => { p.treated = 5; },
    p => { p.treated = 1.5; }, p => { p.dates[0] = '2024-02-30'; },
    p => { p.dates[8] = p.dates[7]; }, p => { p.dates.splice(11, 1); },
    p => { p.markets[0].name = ' '; }, p => { p.markets[1].name = ' REGION 0'; },
    p => { p.markets[3].values.fill(0, 0, p.start); },
    p => { p.markets[0].values.pop(); }, p => { delete p.markets[0].values[1]; },
    ...[NaN, Infinity, null, '9', -1, 2.2, 10000001].map(x => p => { p.markets[1].values[2] = x; })
  ]) {
    const p = panel(observed);
    change(p);
    assert.throws(() => fit(p), RangeError);
  }
  for (const p of [panel(observed, 4), panel(observed, 21), panel(observed, 5, 366)])
    assert.throws(() => fit(p), RangeError);
});
