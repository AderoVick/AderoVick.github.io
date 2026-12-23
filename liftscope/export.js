// LiftScope | Browser-only exports. All values come from the snapshot at export time.
(() => {
  'use strict';
  const scenarios = {
    social: 'Paid social launch', flat: 'No added effect',
    stock: 'Stock disruption', csv: 'Imported orders'
  };
  const source = s => s.scenario === 'csv' ? 'Imported CSV' : 'Simulated data';
  const esc = value => String(value).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const finite = Number.isFinite;
  const dash = '—';
  const number = (value, precision = 1, signed = false) => {
    if (!finite(value)) return dash;
    const compact = Math.abs(value) >= 1e7;
    const options = compact
      ? { notation: 'compact', maximumSignificantDigits: 4 }
      : { maximumFractionDigits: precision };
    return value.toLocaleString('en-US', { ...options, signDisplay: signed ? 'exceptZero' : 'auto' });
  };
  const money = value => !finite(value) ? dash :
    (value < 0 ? '−' : '') + '$' + number(Math.abs(value), 2);
  const pct = (value, signed = false) => finite(value) ? number(value, 2, signed) + '%' : dash;
  const multiple = value => finite(value) ? number(value, 2) + '×' : dash;
  const dateLabel = (iso, showYear = true) =>
    new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', {
      timeZone: 'UTC', day: 'numeric', month: 'short', year: showYear ? 'numeric' : undefined
    });

  function diagnostics(s) {
    const { fit, treated, data } = s;
    const placebos = new Map(fit.placebos.map(p => [p.index, p]));
    return [{ name: data.markets[treated].name, role: 'Test', weight: null, stats: fit },
      ...fit.weights.map(({ index, weight }) => ({
        name: data.markets[index].name, role: 'Control', weight, stats: placebos.get(index)
      }))];
  }

  // Quoting protects delimiters, while an apostrophe neutralizes formula-like text.
  // Keep numeric fields numeric, especially real negative estimates.
  function csvField(value) {
    if (value == null) return '';
    if (typeof value === 'number') return finite(value) ? String(value) : '';
    let cell = String(value);
    if (/^[\s\p{Cf}]*[=+@-]|^[\t\r\n]/u.test(cell.normalize('NFKC'))) cell = "'" + cell;
    return /[",\n\r]/.test(cell) ? '"' + cell.replaceAll('"', '""') + '"' : cell;
  }
  const csv = rows => rows.map(row => row.map(csvField).join(',')).join('\r\n') + '\r\n';

  function daily(s) {
    const { data, fit, treated, start } = s;
    let running = 0;
    const rows = data.dates.map((date, i) => {
      const post = i >= start;
      if (post) running += fit.dailyGap[i];
      if (i === data.dates.length - 1) running = fit.impact; // Match the unrounded difference of totals.
      return [date, post ? 'Campaign' : 'Before', data.markets[treated].name, fit.actual[i],
        fit.expected[i], fit.dailyGap[i], post ? running : null, source(s)];
    });
    return csv([['date', 'period', 'market', 'actual_orders', 'baseline_orders',
      'gap_orders', 'cumulative_incremental_orders', 'source'], ...rows]);
  }

  function checks(s) {
    const rows = diagnostics(s).map(({ name, role, weight, stats }) =>
      [name, role, weight, stats.preRmspe, stats.postRmspe, stats.ratio,
        s.data.dates[s.start], s.data.dates.at(-1), source(s)]);
    return csv([['market', 'role', 'weight_fraction', 'pre_rmspe_orders', 'post_rmspe_orders',
      'post_pre_rmspe_ratio', 'campaign_start', 'campaign_end', 'source'], ...rows]);
  }

  function chart({ data, start, fit }) {
    const all = fit.actual.concat(fit.expected);
    const lo = Math.min(...all), hi = Math.max(...all);
    const raw = Math.max((hi - lo) / 4, hi * 0.04, 0.25);
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = ([1, 2, 2.5, 5, 10].find(v => v >= raw / power) ?? 10) * power;
    const bottom = Math.max(0, Math.floor(lo / step - 0.15) * step);
    const lines = Math.max(2, Math.ceil((hi - bottom) / step + 0.15));
    const top = bottom + lines * step;
    const x = i => 60 + 618 * i / (data.dates.length - 1);
    const y = n => 169 - 141 * (n - bottom) / (top - bottom);
    const launch = x(start);
    const path = values => values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ',' + y(v).toFixed(2)).join('');
    const grid = Array.from({ length: lines + 1 }, (_, i) => {
      const value = bottom + i * step;
      return `<path d="M60 ${y(value)}H678" stroke="#d8e0e9"/><text x="51" y="${y(value) + 4}" text-anchor="end">${number(value, 2)}</text>`;
    }).join('');
    const ticks = Array.from({ length: 7 }, (_, k) => {
      const i = Math.round(k * (data.dates.length - 1) / 6);
      return `<text x="${x(i)}" y="190" text-anchor="${k === 6 ? 'end' : 'middle'}">${dateLabel(data.dates[i], false)}</text>`;
    }).join('');
    return `<svg viewBox="0 0 692 201" role="img" aria-labelledby="chart-name chart-note" xmlns="http://www.w3.org/2000/svg">
      <title id="chart-name">Daily orders and estimated baseline</title>
      <desc id="chart-note">Launch on ${dateLabel(data.dates[start])}. During the campaign, ${number(fit.totalActual)} actual orders compared with ${number(fit.totalExpected)} expected orders.</desc>
      <rect x="${launch}" y="28" width="${678 - launch}" height="141" fill="#fff0e8"/>
      <g fill="#485c75" font-size="11" font-family="Arial,sans-serif">
        ${grid}${ticks}
        <path d="M${launch} 22V169" stroke="#ce4816" stroke-dasharray="3 3"/>
        <text x="${launch}" y="15" fill="#a5370e" text-anchor="${launch > 558 ? 'end' : 'start'}" font-weight="bold">Launch · ${dateLabel(data.dates[start], false)}</text>
      </g>
      <g fill="none" stroke-linejoin="round" stroke-linecap="round">
        <path d="${path(fit.actual)}" stroke="#f65b21" stroke-width="2.8"/>
        <path d="${path(fit.expected)}" stroke="#193453" stroke-width="2" stroke-dasharray="5 4"/>
      </g>
    </svg>`;
  }

  const styles = `
    *{box-sizing:border-box}
    body{margin:0;background:#edf1f6;color:#11223b;font:14px/1.5 Arial,sans-serif;font-variant-numeric:tabular-nums}
    .page{max-width:850px;margin:28px auto;padding:46px 52px;background:white;box-shadow:0 12px 38px #11223b12;overflow-wrap:anywhere}
    header,footer,.line,.legend,.brand{display:flex;align-items:center;justify-content:space-between;gap:12px}
    header,footer{border-bottom:1px solid #ced8e3;padding-bottom:14px;font-size:12px;color:#536780}
    .brand{gap:8px;font-size:20px;letter-spacing:-.8px;color:#11223b;font-weight:bold}
    .brand svg{width:26px}
    h1,h2,p{margin:0}
    h1{font-size:32px;line-height:1.13;letter-spacing:-1px;margin:8px 0}
    h2{font-size:17px;letter-spacing:-.4px;margin:0 0 5px}
    p{color:#43536c}
    .label{margin-top:24px;font-size:11px;letter-spacing:1.3px;font-weight:bold;text-transform:uppercase;color:#a5370e}
    .intro{font-size:16px;margin-top:8px;color:#11223b}
    .metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:22px 0 15px;background:#11223b;color:white;border-radius:12px;padding:20px 0}
    .kpi{padding:0 15px;border-left:1px solid #42516a}
    .kpi:first-child{border:0}
    .kpi strong{display:block;font-size:23px;letter-spacing:-.7px;line-height:1.25}
    .kpi .tight{font-size:18px}
    .kpi span{display:block;font-size:12px;color:#dce6f2;margin-bottom:6px}
    .summary{font-size:12px;color:#43536c}
    .plot{margin:24px 0 18px}
    .plot svg{display:block;width:100%;height:auto;margin-top:12px}
    .legend{font-size:12px;color:#43536c;gap:18px}
    .legend span:before{content:'';display:inline-block;width:20px;border-top:3px solid #f65b21;margin-right:6px;vertical-align:middle}
    .legend span+span:before{border-top:2px dashed #193453}
    .line h2{margin:0}
    .notes{display:grid;grid-template-columns:1fr 1fr;gap:28px;border-top:1px solid #d8e0e9;padding-top:18px;margin-top:16px;font-size:13px}
    .notes p+p{margin-top:6px}
    .explain{border-left:3px solid #ff682e;background:#fff6f0;padding:14px 16px;margin-top:18px;font-size:13px}
    .explain strong{display:block;margin-bottom:3px}
    footer{border:0;border-top:1px solid #d8e0e9;padding:16px 0 0;margin-top:25px;flex-wrap:wrap}
    a{color:#193453;text-underline-offset:3px}
    table{width:100%;border-collapse:collapse;table-layout:fixed;margin:18px 0 10px;font-size:13px}
    th,td{padding:8px;text-align:right;border-bottom:1px solid #d8e0e9;line-height:1.35}
    th:first-child{text-align:left;width:32%}
    thead th{text-align:right;background:#edf1f6;color:#324560;font-size:12px}
    tbody th{font-weight:500}
    tbody tr:first-child{background:#fff3eb}
    tbody tr:first-child th{font-weight:bold}
    .bar{height:3px;display:block;background:#e2eaf4;margin-top:4px}
    .bar i{display:block;background:#ff682e;height:100%}
    .fine{font-size:12px;color:#536780}
    .detail h2{margin-top:18px}
    @media screen and (max-width:650px){
      .page{padding:22px 17px;margin:0 auto 15px}
      .metrics,.notes{grid-template-columns:1fr 1fr;row-gap:18px}
      .notes{grid-template-columns:1fr}
      .line{align-items:flex-start;flex-direction:column}
      .brand{font-size:18px}
      h1{font-size:27px}
      .kpi strong{font-size:20px}
      .kpi:nth-child(3){border:0}
      th,td,thead th{font-size:11px;padding:6px 3px}
      th:first-child{width:30%}
      .report-id{text-align:right}
    }
    @page{size:A4 portrait;margin:13mm}
    @media print{
      *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{font-size:10pt;background:white}
      .page{padding:0;margin:0;max-width:none;box-shadow:none}
      .page+.page{break-before:page}
      header,footer{font-size:8.5pt;padding-bottom:9px}
      .label,.plot,.metrics,footer{margin-top:16px}
      .intro{font-size:11pt}
      h1{font-size:22pt}
      .kpi strong{font-size:16pt}
      .kpi .tight{font-size:12pt}
      .kpi{padding:0 12px}
      .metrics{padding:14px 0}
      .notes,.explain{font-size:9.5pt}
      .notes{padding-top:14px}
      .fine,.summary,.kpi span{font-size:8.5pt}
      th,td{padding:6px;font-size:9pt}
      .dense th,.dense td{padding:4px 5px;font-size:8pt}
      thead th{font-size:8.5pt}
      h2{break-after:avoid}
      tr,.plot,.notes,.explain,footer,.metrics{break-inside:avoid}
    }`;

  const top = (s, page) => `<header>
    <div class="brand"><svg viewBox="0 0 40 40" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="40" rx="12" fill="#ff682e"/><path d="M10 29V21M20 29V15M30 29V9" stroke="white" stroke-width="4" stroke-linecap="round"/></svg>LiftScope</div>
    <span class="report-id">${source(s)} &nbsp; / &nbsp; ${page}</span></header>`;
  const foot = `<footer><span>Built by <a href="https://aderovick.github.io/portfolio/">Victor Odhiambo Adero</a></span>
    <a href="https://aderovick.github.io/liftscope/">Open LiftScope</a>
    <a href="https://aderovick.github.io/research-consulting/">Discuss a campaign test</a></footer>`;
  const metric = (label, value) => `<div class="kpi"><span>${label}</span><strong class="${value.length > 10 ? 'tight' : ''}">${value}</strong></div>`;
  function table(s) {
    const rows = diagnostics(s).map(({ role, name, weight, stats }) =>
      `<tr><th scope="row">${esc(name)}${role === 'Test' ? ' · Test' : ''}</th>
      <td>${weight == null ? dash : pct(100 * weight) + '<span class="bar" aria-hidden="true"><i style="width:' + Number(weight) * 100 + '%"></i></span>'}</td>
      <td>${number(stats.preRmspe, 2)}</td><td>${number(stats.postRmspe, 2)}</td><td>${multiple(stats.ratio)}</td></tr>`).join('');
    return `<table class="${s.data.markets.length > 15 ? 'dense' : ''}">
      <thead><tr><th scope="col">Market</th><th scope="col">Weight</th><th scope="col">Pre error</th><th scope="col">Post error</th><th scope="col">Post / pre</th></tr></thead>
      <tbody>${rows}</tbody></table>`;
  }

  function html(s) {
    const { data, fit, start, treated, spend, value, sensitivity } = s;
    const { dates, markets } = data;
    const name = esc(markets[treated].name);
    const description = scenarios[s.scenario] || source(s);
    const window = dateLabel(dates[start]) + ' – ' + dateLabel(dates.at(-1));
    const revenue = finite(value) ? fit.impact * value : null;
    const roas = finite(revenue) && finite(spend) && spend > 0 ? revenue / spend : null;
    const preMean = fit.actual.slice(0, start).reduce((sum, x) => sum + x, 0) / start;
    const rankNote = finite(fit.pValue)
      ? `${Math.round(fit.pValue * markets.length)} of ${markets.length} markets, including the test, had a post/pre error ratio at least as high as the test (${multiple(fit.ratio)}).`
      : 'The rank is unavailable because at least one market had nearly zero pre-launch error.';
    const refit = sensitivity
      ? `Without ${esc(sensitivity.name)}, the largest contributor, the estimate is ${number(sensitivity.impact, 1, true)} orders (${pct(sensitivity.lift, true)} lift).`
      : 'No sensitivity estimate is available. The refit requires at least five markets after removing the top contributor.';
    const scenarioNote = {
      social: 'This simulation adds orders after launch. The estimated lift can differ from the simulated effect.',
      stock: 'This simulation reduces available stock. The order shortfall illustrates how supply problems can resemble a campaign effect.',
      flat: 'This simulation adds no campaign effect. A nonzero gap shows how imperfect matching can create an apparent effect.',
      csv: 'The analysis uses the daily totals provided. Review any changes in reporting, stock or pricing around launch.'
    }[s.scenario] || '';
    return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${name} | LiftScope campaign report</title><style>${styles}</style></head>
<body><main>
  <section class="page">
    ${top(s, '01 &nbsp; Campaign impact')}
    <div class="label">${esc(description)} &nbsp; · &nbsp; ${dates.length - start} campaign days</div>
    <h1>${name} campaign impact</h1><p>${window} &nbsp; · &nbsp; ${start} days of pre-launch data &nbsp; · &nbsp; ${markets.length - 1} control markets</p>
    <p class="intro">The test market recorded <strong>${number(fit.totalActual)} orders</strong>. The model estimated <strong>${number(fit.totalExpected)} orders</strong> without the campaign.</p>
    <div class="metrics">
      ${metric('Incremental orders', number(fit.impact, 1, true))}
      ${metric('Order lift', pct(fit.lift, true))}
      ${metric('Incremental revenue', money(revenue))}
      ${metric('Incremental ROAS', multiple(roas))}
    </div>
    <p class="summary">Ad spend ${money(spend)} &nbsp; · &nbsp; Average order value ${money(value)} &nbsp; · &nbsp; Currency USD</p>
    <figure class="plot">
      <figcaption class="line"><h2>Daily orders</h2><div class="legend"><span>Actual</span><span>Estimated baseline</span></div></figcaption>
      ${chart(s)}
      <p class="fine">${dateLabel(dates[0])} – ${dateLabel(dates.at(-1))}. Shading marks the campaign window.</p>
    </figure>
    <div class="notes">
      <div><h2>How well did it match?</h2>
        <p>Before launch, the root mean squared prediction error was ${number(fit.preRmspe, 2)} orders, or ${pct(100 * fit.preRmspe / preMean)} of daily mean orders.</p>
        <p>${rankNote}</p></div>
      <div><h2>How sensitive is the estimate?</h2>
        <p>${refit}</p>
        <p>A large shift means the estimate depends heavily on one comparison market.</p></div>
    </div>
    <div class="explain"><strong>${s.scenario === 'csv' ? 'Before interpreting the gap' : 'Simulated example'}</strong>
      <p>${esc(scenarioNote)} The comparison assumes unaffected controls and no other local shock in the test market.</p></div>
    ${foot}
  </section>
  <section class="page detail">
    ${top(s, '02 &nbsp; Model checks')}
    <div class="label">${esc(description)} &nbsp; · &nbsp; ${window}</div>
    <h1>Market diagnostics</h1>
    <p>${name} is the test market. Control weights apply to the normalized order series. Errors are in daily orders.</p>
    ${table(s)}
    <p class="fine">Rounded weights can sum to slightly more or less than 100%. A dash marks an unavailable or inapplicable result.</p>
    <h2>How the baseline works</h2>
    <p>Each series is divided by its pre-launch mean. The model fits nonnegative weights summing to one to minimize the pre-launch mean squared gap plus 0.0001 times the sum of squared weights. It holds the weights fixed after launch and scales the estimate back to test-market orders.</p>
    <h2>Reading the placebo check</h2>
    <p>Pre and post errors are root mean squared prediction errors. Each control takes a turn as a placebo test, excluding the actual test market. The post/pre ratio measures a change in fit in either direction. The comparison groups differ, so the rank is descriptive and cannot establish statistical significance.</p>
    <h2>Revenue assumptions</h2>
    <p>Order lift divides incremental orders by estimated baseline orders. Incremental revenue multiplies the order gap by the assumed order value. Incremental ROAS divides that revenue by positive ad spend. Costs and margins are excluded. Missing inputs and zero denominators leave the relevant estimates blank.</p>
    ${foot}
  </section>
</main></body></html>`;
  }

  // A separate document keeps dashboard styles and any open dialog out of the print job.
  function print(snapshot) {
    const report = html(snapshot);
    const frame = document.createElement('iframe');
    frame.title = 'LiftScope print report';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;left:-12000px;top:0;width:810px;height:1120px;border:0;pointer-events:none';
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => frame.remove(), 180000);
      function remove() {
        clearTimeout(timeout);
        frame.remove();
      }
      frame.addEventListener('load', () => {
        try {
          const target = frame.contentWindow;
          target.addEventListener('afterprint', () => setTimeout(remove, 0), { once: true });
          target.focus();
          target.print();
          resolve();
        } catch (error) {
          remove();
          reject(error);
        }
      }, { once: true });
      frame.srcdoc = report;
      document.body.appendChild(frame);
    });
  }

  globalThis.LiftExport = Object.freeze({ html, print, daily, checks });
})();
