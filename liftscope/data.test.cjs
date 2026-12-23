// Run with node --test data.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
require('./data.js');
const { parse, serialize, checkWindow } = globalThis.LiftData;

function fixture(days = 35, count = 5) {
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(Date.UTC(2024, 1, 20 + i)).toISOString().slice(0, 10));
  const markets = Array.from({ length: count }, (_, j) => ({
    name: 'Region ' + (j + 1),
    values: dates.map((_, i) => i + j)
  }));
  return { dates, markets };
}

const baseline = serialize(fixture());
const header = 'date,Region 1,Region 2,Region 3,Region 4,Region 5';
const first = '2024-02-20,0,1,2,3,4';
const newName = label => baseline.replace('Region 1', () => label);

test('handles UTF-8, optional BOM, whitespace, quoting and all common line endings', () => {
  const input = baseline.replace(header, '\uFEFF "DATE" , Київ , København, "Lagos, ""West""" ,東京, Sa\u0303o Paulo ')
    .replace(first, ' "2024-02-20" , "0" , 1 , 002, 3, 4 ');
  for (const newline of ['\r\n', '\r', '\n']) {
    const result = parse(input.replaceAll('\r\n', newline));
    assert.deepEqual(result.markets.map(m => m.name), ['Київ', 'København', 'Lagos, "West"', '東京', 'São Paulo']);
    assert.deepEqual(result.markets.map(m => m.values[0]), [0, 1, 2, 3, 4]);
    assert.equal(result.dates[9], '2024-02-29');
    assert.deepEqual(parse(serialize(result)), result);
  }
});

test('round-trips both size limits, leap days, zero and maximum orders', () => {
  for (const data of [fixture(), fixture(365, 20)]) {
    data.markets[0].values[1] = 10_000_000;
    assert.deepEqual(parse(serialize(data).trimEnd()), data);
    assert.equal(checkWindow(data, 28), true);
    assert.equal(checkWindow(data, data.dates.length - 7), true);
  }
});

test('reports malformed quoting and missing fields with row and column coordinates', () => {
  for (const label of ['"missing quote', '"label"oops', 'wrong"quote']) {
    assert.throws(() => parse(newName(label)), /Row 1, column 2/);
  }
  assert.throws(() => parse(baseline.replace(first, '2024-02-20,0,1,2,3')), /Row 2, column 6/);
  assert.throws(() => parse(baseline.replace(first, first + ',')), /Row 2, column 7/);
  assert.throws(() => parse(baseline.replace(first, '')), /Row 2, column/);
  assert.throws(() => parse(baseline.replace('date,', 'period,')), /Row 1, column 1/);
});

test('rejects duplicate, unsafe, empty, malformed and overly long names on input and export', () => {
  for (const label of ['REGION  2', 'Ｒｅｇｉｏｎ ２']) {
    assert.throws(() => parse(newName(label)), /Row 1, column 3.*duplicates column 2/);
    const duplicate = fixture();
    duplicate.markets[0].name = label;
    assert.throws(() => serialize(duplicate), /Row 1, column 3.*duplicates column 2/);
  }
  for (const label of ['date', '  ', '=SUM(2)', ' +1', '-x', '@a', '＝2+1',
    'Market\u202Etest', 'test\u0000', 'test\uFFFD', 'x'.repeat(65), '<img>', '__proto__']) {
    assert.throws(() => parse(newName(label)), /Row 1, column 2/);
    const unsafe = fixture();
    unsafe.markets[0].name = label;
    assert.throws(() => serialize(unsafe), /Row 1, column 2/);
  }
  assert.throws(() => parse(newName('"  =SUM(1,2)"')), /Row 1, column 2/);
  assert.throws(() => parse(baseline.replace('Region 1,Region 2', 'Léon,Le\u0301on')), /column 3.*duplicates/);
});

test('rejects impossible dates, duplicate days, unsorted rows and missing days', () => {
  for (const invalid of ['2024-2-20', '0000-01-01', '2023-02-29', '2024-02-31', '2024-00-01', '2024-02-20T00:00Z']) {
    assert.throws(() => parse(baseline.replace('2024-02-20', invalid)), /Row 2, column 1/);
  }
  for (const invalid of ['2024-02-20', '2024-02-19', '2024-02-22']) {
    assert.throws(() => parse(baseline.replace('2024-02-21', invalid)), /Row 3, column 1/);
  }
});

test('forbids blanks, decimals, signed counts, exponents and oversized values', () => {
  for (const raw of ['', ' ', '-1', '+12', '3.5', '0x1', '1e3', 'NaN', 'Infinity', '10000001', '"2,500"', '=A10']) {
    assert.throws(() => parse(baseline.replace(first, '2024-02-20,0,1,' + raw + ',3,4')), /Row 2, column 4/);
  }
  const broken = fixture();
  broken.markets[2].values[4] = '=1';
  assert.throws(() => serialize(broken), /Row 6, column 4/);
  broken.markets[2].values.pop();
  assert.throws(() => serialize(broken), /Column 4/);
});

test('enforces date and market counts and caps UTF-8 bytes', () => {
  for (const csv of ['', '  ', null]) assert.throws(() => parse(csv), /nonempty/);
  assert.throws(() => parse('é'.repeat(524289)), /1 MiB/);
  assert.throws(() => parse(baseline.replace(first + '\r\n', '')), /35 to 365/);
  assert.throws(() => parse(serialize(fixture(365)) + first), /35 to 365/);
  assert.throws(() => parse(baseline.replace(',Region 5', '')), /5 to 20/);
  assert.throws(() => parse(serialize(fixture(35, 20)).replace('Region 20', 'Region 20,Region 21')), /column 22/);
  assert.throws(() => serialize(fixture(366)), /35 to 365/);
});

test('requires enough data on either side and positive pre-campaign volume in every market', () => {
  const data = fixture(84, 10);
  for (const start of [27, 78, 30.5, NaN, '28', undefined, -1]) {
    assert.throws(() => checkWindow(data, start), /28 days.*7 days/);
  }
  data.markets[6].values.fill(0, 0, 56);
  assert.throws(() => checkWindow(data, 56), /Column 8.*Region 7/);
  assert.equal(checkWindow(data, 57), true);
});
