// Local-only CSV adapter. A date is a calendar day in UTC, never a local timestamp.
(() => {
  'use strict';
  const maxBytes = 1024 * 1024;
  const day = 86_400_000;
  const maxOrders = 10_000_000;
  const at = (row, col, message) => {
    throw new Error(`Row ${row}, column ${col}. ${message}`);
  };

  // Newlines are invalid in every field of this schema. Counting physical lines
  // makes errors easy to locate in a spreadsheet, including for malformed quotes.
  function cells(line, row) {
    const result = [];
    let i = 0;
    while (i <= line.length) {
      const column = result.length + 1;
      if (column > 21) at(row, column, 'Use a date and no more than 20 market columns.');
      while (line[i] === ' ' || line[i] === '\t') i++;
      let value = '';
      if (line[i] === '"') {
        i++;
        while (true) {
          const end = line.indexOf('"', i);
          if (end < 0) at(row, column, 'Close the quoted field on the same line.');
          value += line.slice(i, end);
          i = end + 1;
          if (line[i] !== '"') break;
          value += '"';
          i++;
        }
        while (line[i] === ' ' || line[i] === '\t') i++;
        if (i < line.length && line[i] !== ',') at(row, column, 'Expected a comma after the closing quote.');
      } else {
        const end = line.indexOf(',', i);
        value = line.slice(i, end < 0 ? line.length : end);
        if (value.includes('"')) at(row, column, 'Enclose the entire field in quotes and double any embedded quotes.');
        i += value.length;
      }
      result.push(value.trim());
      i++;
    }
    return result;
  }

  function dimensions(rows, columns) {
    if (columns < 5 || columns > 20) throw new Error('Row 1 must contain a date column followed by 5 to 20 markets.');
    if (rows < 35 || rows > 365) throw new Error(`Supply 35 to 365 consecutive daily rows. Found ${rows} excluding the header.`);
  }

  function marketName(name, col, seen) {
    if (typeof name !== 'string' || !name.trim()) at(1, col, 'Enter a market name.');
    const label = name.trim().normalize('NFC');
    const key = label.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
    if (Array.from(label).length > 64) at(1, col, 'Shorten the market name to 64 characters or fewer.');
    // CSV quoting alone cannot prevent a spreadsheet from evaluating a formula.
    if (/^[=+@-]/u.test(key) || /[<>\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\uFFFD]/u.test(label) ||
        !/[\p{L}\p{N}]/u.test(label) || ['date', '__proto__', 'constructor', 'prototype'].includes(key)) {
      at(1, col, 'Use a plain market name without formulas, markup, hidden characters or reserved labels.');
    }
    if (seen.has(key)) at(1, col, `This market duplicates column ${seen.get(key)}. Give each market a unique name.`);
    seen.set(key, col);
    return label;
  }

  function validate(data) {
    if (!data || !Array.isArray(data.dates) || !Array.isArray(data.markets)) {
      throw new Error('Provide dates and a list of markets with daily orders.');
    }
    const { dates, markets } = data;
    dimensions(dates.length, markets.length);
    const seen = new Map();
    const labels = [];
    for (let j = 0; j < markets.length; j++) {
      const market = markets[j];
      labels.push(marketName(market?.name, j + 2, seen));
      if (!Array.isArray(market.values) || market.values.length !== dates.length) {
        throw new Error(`Column ${j + 2} needs exactly one order count for every date.`);
      }
    }
    let previous;
    for (let i = 0; i < dates.length; i++) {
      const date = dates[i];
      const row = i + 2;
      if (typeof date !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date)) {
        at(row, 1, 'Use a date in YYYY-MM-DD format.');
      }
      const time = Date.parse(date + 'T00:00:00Z');
      if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
        at(row, 1, 'Enter a valid calendar date.');
      }
      if (i && time <= previous) at(row, 1, 'Sort dates from earliest to latest and remove duplicates.');
      if (i && time - previous !== day) at(row, 1, 'Include every day. The sequence has a gap.');
      previous = time;
      for (let j = 0; j < markets.length; j++) {
        const value = markets[j].values[i];
        if (!Number.isInteger(value) || value < 0 || value > maxOrders) {
          at(row, j + 2, 'Enter a whole number of orders from 0 to 10,000,000.');
        }
      }
    }
    return labels;
  }

  function parse(csv) {
    if (typeof csv !== 'string' || !csv.trim()) throw new Error('Choose a nonempty UTF-8 CSV file.');
    if (csv.length > maxBytes || new TextEncoder().encode(csv).length > maxBytes) {
      throw new Error('Choose a CSV file no larger than 1 MiB.');
    }
    const lines = csv.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trimEnd().split('\n', 367);
    const header = cells(lines[0], 1);
    if (header[0].toLowerCase() !== 'date') at(1, 1, 'Name the first column “date” and separate columns with commas.');
    dimensions(lines.length - 1, header.length - 1);
    const data = { dates: [], markets: header.slice(1).map(name => ({ name, values: [] })) };
    for (let i = 1; i < lines.length; i++) {
      const fields = cells(lines[i], i + 1);
      if (fields.length !== header.length) {
        at(i + 1, Math.min(fields.length, header.length) + 1, `Expected ${header.length} columns and found ${fields.length}. Check for missing values or extra commas.`);
      }
      data.dates.push(fields[0]);
      data.markets.forEach((market, j) => {
        const raw = fields[j + 1];
        if (!/^\d+$/.test(raw)) at(i + 1, j + 2, 'Enter a nonnegative whole number of orders using digits only.');
        market.values.push(Number(raw));
      });
    }
    const labels = validate(data);
    data.markets.forEach((market, j) => { market.name = labels[j]; });
    return data;
  }

  function serialize(data) {
    const labels = validate(data);
    const escape = label => /[",]/.test(label) ? '"' + label.replace(/"/g, '""') + '"' : label;
    const rows = [['date', ...labels.map(escape)].join(',')];
    data.dates.forEach((date, i) => {
      rows.push([date, ...data.markets.map(market => market.values[i])].join(','));
    });
    return rows.join('\r\n') + '\r\n';
  }

  function checkWindow(data, start) {
    const labels = validate(data);
    if (!Number.isInteger(start) || start < 28 || data.dates.length - start < 7) {
      throw new Error('Choose a campaign start with at least 28 days before it and 7 days from launch onward.');
    }
    data.markets.forEach((market, j) => {
      if (!market.values.slice(0, start).some(value => value > 0)) {
        throw new Error(`Column ${j + 2} (${labels[j]}) needs at least one order before the campaign starts.`);
      }
    });
    return true;
  }

  globalThis.LiftData = Object.freeze({ parse, serialize, checkWindow });
})();
