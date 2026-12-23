// Run with node --test export.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
require('./demo.js');
require('./model.js');
require('./export.js');

function snapshot(scenario = 'social', treated = 0, start = 56) {
  const data = LiftDemo.generate(scenario, treated, start);
  const fit = LiftModel.fit({ ...data, start, treated });
  const index = fit.weights[0].index;
  const reduced = LiftModel.fit({
    dates: data.dates, markets: data.markets.filter((_, i) => i !== index),
    start, treated: treated - Number(index < treated)
  });
  const sensitivity = { name: data.markets[index].name, impact: reduced.impact, lift: reduced.lift };
  return { data, fit, start, treated, scenario, spend: 24000, value: 58, sensitivity };
}

test('the two-page report includes a self-contained, accessible chart, attribution and assumptions', () => {
  const s = snapshot();
  const report = LiftExport.html(s);
  assert.equal(report.match(/<section class="page/g).length, 2);
  assert.match(report, /<svg [^>]*role="img"/);
  assert.match(report, /@page\{size:A4 portrait/);
  assert.match(report, /Simulated example/);
  assert.match(report, /Victor Odhiambo/);
  assert.ok(report.includes('Without ' + s.sensitivity.name));
  assert.ok(report.includes((s.fit.impact * 58 / 24000).toFixed(2) + '×'));
  assert.doesNotMatch(report, /<script|<link|<iframe|<img |\bfetch\(|\burl\(|NaN|Infinity|undefined/);
});

test('daily CSV starts the running total at launch and reconciles with both signed effects', () => {
  for (const scenario of ['stock', 'flat', 'social']) {
    const s = snapshot(scenario, 4, 42);
    const rows = LiftExport.daily(s).trim().split('\r\n').slice(1).map(r => r.split(','));
    assert.equal(rows.length, s.data.dates.length);
    const total = rows.slice(s.start).reduce((v, row) => v + Number(row[5]), 0);
    assert.ok(Math.abs(total - s.fit.impact) < 1e-8);
    assert.equal(Number(rows.at(-1)[6]), s.fit.impact);
    assert.equal(rows[s.start - 1][6], '');
    assert.equal(Number(rows[s.start][6]), s.fit.dailyGap[s.start]);
    assert.equal(rows[s.start][2], s.data.markets[s.treated].name);
    assert.equal(rows[s.start][7], 'Simulated data');
  }
});

test('diagnostic CSV preserves weight precision and identifies the correct control for every placebo', () => {
  const s = snapshot('social', 9);
  const rows = LiftExport.checks(s).trim().split('\r\n').slice(1).map(row => row.split(','));
  assert.deepEqual(rows[0].slice(0, 3), [s.data.markets[9].name, 'Test', '']);
  assert.equal(rows.length, s.data.markets.length);
  assert.ok(Math.abs(rows.reduce((sum, row) => sum + Number(row[2]), 0) - 1) < 1e-9);
  for (const p of s.fit.placebos) {
    const row = rows.find(r => r[0] === s.data.markets[p.index].name);
    assert.equal(Number(row[5]), p.ratio);
  }
});

test('safe export encodes arbitrary text, neutralizes formulas and quotes field separators', () => {
  const s = snapshot();
  s.scenario = 'csv';
  s.data.markets[0].name = '   =SUM(2,3)';
  s.data.markets[1].name = 'East, "North"';
  s.data.markets[2].name = '<img src=x onerror="bad()">';
  s.sensitivity.name = '</p><script>alert(1)</script>';
  const report = LiftExport.html(s);
  assert.match(report, /&lt;img/);
  assert.doesNotMatch(report, /<img|<script|Simulated example/);
  assert.ok(LiftExport.daily(s).includes(`"'   =SUM(2,3)"`));
  assert.ok(LiftExport.checks(s).includes(`"East, ""North"""`));
  assert.ok(LiftExport.checks(s).includes(`"'   =SUM(2,3)"`));
});

test('constant markets, zero baselines and unavailable inputs result in explicit missing fields', () => {
  const s = snapshot();
  const { dates, markets } = s.data;
  for (const m of markets) m.values = dates.map((_, i) => i < s.start ? 7 : 0);
  s.fit = LiftModel.fit({ dates, markets, start: s.start, treated: s.treated });
  s.sensitivity = null;
  s.spend = 0;
  s.value = null;
  s.scenario = 'csv';
  const report = LiftExport.html(s);
  assert.doesNotMatch(report, /NaN|Infinity|undefined|>null</);
  assert.match(report, /rank is unavailable/);
  assert.match(report, /No sensitivity estimate/);
  assert.match(report, /Incremental ROAS<\/span><strong class="">—/);
  assert.match(report, /Incremental revenue<\/span><strong class="">—/);
  assert.match(report, /Order lift<\/span><strong class="">—/);
  assert.equal(LiftExport.checks(s).split('\r\n')[1].split(',')[5], '');
});
