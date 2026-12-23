/* LiftScope | Synthetic control for a single market and one intervention date.
   No dependencies, network calls, random draws or persistent state. */
(function () {
  'use strict';

  const RIDGE = 0.0001;
  const DAY = 86400000;
  const sum = a => a.reduce((s, x) => s + x, 0);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const zeros = n => Array(n).fill(0);

  function validate({ dates, markets, treated, start }) {
    if (!Array.isArray(dates) || dates.length < 35 || dates.length > 365)
      throw new RangeError('Use 35 to 365 daily observations.');
    if (!Array.isArray(markets) || markets.length < 5 || markets.length > 20)
      throw new RangeError('Use 5 to 20 distinct markets.');
    if (!Number.isInteger(treated) || treated < 0 || treated >= markets.length)
      throw new RangeError('Choose one campaign market.');
    if (!Number.isInteger(start) || start < 28 || dates.length - start < 7)
      throw new RangeError('Allow at least 28 days before launch and 7 days from launch.');
    let previous;
    for (const date of dates) {
      const ms = typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date)
        ? Date.parse(date + 'T00:00:00Z') : NaN;
      if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date ||
          (previous !== undefined && ms - previous !== DAY))
        throw new RangeError('Dates must be consecutive calendar days in YYYY-MM-DD order.');
      previous = ms;
    }
    const names = new Set();
    for (const market of markets) {
      const name = typeof market?.name === 'string' ? market.name.trim().toLowerCase() : '';
      if (!name || names.has(name)) throw new RangeError('Each market needs a unique name.');
      names.add(name);
      if (!Array.isArray(market.values) || market.values.length !== dates.length)
        throw new RangeError('Supply one order count per market per day.');
      for (const value of market.values) {
        if (!Number.isInteger(value) || value < 0 || value > 10000000)
          throw new RangeError('Daily orders must be whole numbers from 0 to 10,000,000.');
      }
      if (sum(market.values.slice(0, start)) === 0)
        throw new RangeError('Each market needs at least one order before launch.');
    }
  }

  // Euclidean projection onto w >= 0, sum(w) = 1, by thresholding.
  function project(v) {
    const sorted = v.slice().sort((a, b) => b - a);
    let prefix = 0, threshold = 0;
    for (let k = 0; k < sorted.length; k++) {
      prefix += sorted[k];
      threshold = (prefix - 1) / (k + 1);
      if (k + 1 === sorted.length || sorted[k + 1] <= threshold) break;
    }
    return v.map(x => Math.max(0, x - threshold));
  }

  // On a fixed face F of the simplex, the stationary point is proportional
  // to Q_FF^(-1) 1. Ridge makes this system positive definite even for clones.
  function faceSolution(Q, face) {
    const n = face.length;
    const L = Array.from({ length: n }, () => zeros(n));
    const x = zeros(n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        let r = Q[face[i]][face[j]];
        for (let k = 0; k < j; k++) r -= L[i][k] * L[j][k];
        L[i][j] = i === j ? Math.sqrt(r) : r / L[j][j];
      }
      x[i] = 1;
      for (let j = 0; j < i; j++) x[i] -= L[i][j] * x[j];
      x[i] /= L[i][i];
    }
    for (let i = n - 1; i >= 0; i--) {
      for (let j = i + 1; j < n; j++) x[i] -= L[j][i] * x[j];
      x[i] /= L[i][i];
    }
    const w = zeros(Q.length), total = sum(x);
    face.forEach((j, i) => { w[j] = x[i] / total; });
    return w;
  }

  function solve(Q) {
    const n = Q.length;
    const bound = Math.max(...Q.map(row => sum(row.map(Math.abs))));
    let w = Array(n).fill(1 / n);
    // A row-sum bound on the gradient's Lipschitz constant gives a safe step.
    for (let step = 0; step < 8; step++) {
      w = project(Q.map((row, i) => w[i] - dot(row, w) / bound));
    }
    let face = w.flatMap((x, i) => x > 0 ? [i] : []);
    for (let step = 0; step < 10 * n + 20; step++) {
      const u = faceSolution(Q, face);
      // Stay feasible on the way to the stationary point. Drop the first
      // coordinate to reach the boundary, then solve on the smaller face.
      let leaving = -1, fraction = 1;
      for (const i of face) {
        if (u[i] < -1e-12) {
          const t = w[i] / (w[i] - u[i]);
          if (t < fraction) { fraction = t; leaving = i; }
        }
      }
      if (leaving !== -1) {
        w = w.map((x, i) => Math.max(0, x + fraction * (u[i] - x)));
        w[leaving] = 0;
        face = face.filter(i => i !== leaving);
        continue;
      }
      w = u.map(x => Math.max(0, x));
      const total = sum(w);
      w = w.map(x => x / total);
      const gradient = Q.map(row => dot(row, w));
      const minimum = Math.min(...gradient);
      // Simplex duality gap for 0.5 * w'Qw. No excluded donor can improve
      // this solution when the weighted gradient equals its minimum.
      if (dot(w, gradient) - minimum <= 1e-11 * Math.max(1, bound)) return w;
      const entering = gradient.indexOf(minimum);
      if (face.includes(entering)) break;
      face.push(entering);
    }
    throw new Error('The market weights did not converge. Check the pre-launch series.');
  }

  function fit(input) {
    validate(input || {});
    const { markets, treated, start } = input;
    const controls = markets.map((_, i) => i).filter(i => i !== treated);
    const means = markets.map(m => sum(m.values.slice(0, start)) / start);
    const scaled = markets.map((m, i) => m.values.map(v => v / means[i]));

    function estimate(target) {
      // The campaign market is never allowed into a placebo donor pool.
      const donors = controls.filter(i => i !== target);
      const actual = markets[target].values.slice();
      // Since weights sum to one, fitting a weighted series to the target
      // equals minimizing w'Qw for pre-period donor-minus-target contrasts.
      const D = donors.map(j => scaled[j].slice(0, start).map((x, t) => x - scaled[target][t]));
      const Q = D.map((a, i) => D.map((b, j) => dot(a, b) / start + (i === j ? RIDGE : 0)));
      const w = solve(Q);
      const expected = actual.map((_, t) =>
        means[target] * donors.reduce((s, j, k) => s + w[k] * scaled[j][t], 0));
      const dailyGap = actual.map((x, t) => x - expected[t]);
      const rms = a => Math.sqrt(dot(a, a) / a.length);
      const preRmspe = rms(dailyGap.slice(0, start));
      const postRmspe = rms(dailyGap.slice(start));
      const ratio = preRmspe > 1e-10 * means[target] ? postRmspe / preRmspe : null;
      const weights = donors.map((index, i) => ({ index, weight: w[i] }))
        .sort((a, b) => b.weight - a.weight || a.index - b.index);
      return { actual, expected, dailyGap, preRmspe, postRmspe, ratio, weights };
    }

    const result = estimate(treated);
    const { actual, expected, dailyGap, ratio } = result;
    const errors = actual.slice(0, start).flatMap((x, t) => x ? [Math.abs(dailyGap[t]) / x] : []);
    const preMape = 100 * sum(errors) / errors.length;
    const totalActual = sum(actual.slice(start)), totalExpected = sum(expected.slice(start));
    const impact = totalActual - totalExpected;
    const lift = totalExpected > 0 ? 100 * impact / totalExpected : null;
    const placebos = controls.map(index => {
      const { ratio, preRmspe, postRmspe } = estimate(index);
      return { index, ratio, preRmspe, postRmspe };
    });
    // Descriptive upper-tail rank only. The treated and placebo fits have
    // different donor counts. Do not interpret this as a calibrated p-value.
    const pValue = ratio === null || placebos.some(p => p.ratio === null)
      ? null : (1 + placebos.filter(p => p.ratio >= ratio).length) / markets.length;
    return { ...result, preMape, totalActual, totalExpected, impact, lift, placebos, pValue };
  }

  const api = Object.freeze({ fit });
  globalThis.LiftModel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
