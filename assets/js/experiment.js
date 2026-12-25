// These views select published rows. No interpolation, browser simulation or external API.
const dialog = document.getElementById('experiment');
const percent = new Intl.NumberFormat('en', {
  style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, roundingMode: 'halfEven'
});
const pct = n => n > 0 && n < 0.0005 ? '<0.1%' : percent.format(n);

// Each question defines a fixed comparison, with the final row highlighted.
const studies = {
  privacy: {
    topic: 'Survey privacy',
    question: 'How often do 95% intervals capture the truth?',
    intro: 'Compare synthetic survey methods across 22 indicators. A smaller privacy budget adds more noise to protect participants.',
    controls: [
      ['Survey size', { small: '5,000 people', base: '20,000 people', large: '80,000 people' }, 'base'],
      ['Privacy budget (ε)', { '0.5': '0.5', '1.0': '1', '2.0': '2', '4.0': '4', '8.0': '8' }, '1.0']
    ],
    rows: { dp_plugin: 'One file', dp_naive: 'Ten files, noise ignored', dp_aware: 'Noise modelled, learned tables', dp_aware_wl: 'Noise modelled, planned tables' },
    target: 95,
    compare(data, [scenario, eps]) {
      const records = data.filter(row => row.scenario === scenario && row.eps === eps);
      const series = Object.keys(this.rows).map(method => records.find(row => row.method === method));
      const planned = series.at(-1);
      return {
        title: 'Share of intervals covering the true value',
        detail: `${+planned.reps} simulated surveys · 95% target`,
        values: series.map(row => +row.coverage),
        note: `With ten files and tables planned around the analysis, coverage reached ${pct(+planned.coverage)}. The median interval was ${(+planned.median_rel_length).toFixed(1)} times as wide as in the original survey.`
      };
    }
  },
  mules: {
    topic: 'Fraud detection',
    question: 'What does a second look uncover?',
    intro: 'After the first 100 investigations, each team audits 400 randomly selected accounts. It checks those same accounts again for evidence of activity in the original month.',
    controls: [
      ['Scenario', { base: 'Base case', report_low: 'Few reports', report_high: 'Many reports', recruited_low: 'Mostly new accounts', recruited_high: 'Mostly recruited', drift: 'Slow transfers', drift_retrained: 'Slow, retrained' }, 'drift'],
      ['Initial ranking', { baseline: 'Network only', device: 'Network + device' }, 'device'],
      ['Evidence timing', { conservative: 'Conservative', central: 'Central', optimistic: 'Optimistic' }, 'central']
    ],
    rows: { 0: 'First audit', 30: 'After 30 days', 60: 'After 60 days' },
    compare(data, [scenario, model, sensitivity]) {
      const records = data.filter(row => row.scenario === scenario && row.model === model && row.sensitivity === sensitivity);
      const values = Object.keys(this.rows).map(day => +records.find(row => row.day === day).any);
      const change = ((values[2] - values[0]) * 100).toFixed(1);
      return {
        title: 'Audits confirming at least one missed case',
        detail: '200 simulated audits · cumulative share',
        values,
        note: (values[2] === values[0]
          ? 'Repeating the audit left the share with at least one confirmation unchanged.'
          : `By day 60, the share of audits with a confirmation rose by ${change} percentage ${change === '1.0' ? 'point' : 'points'}.`) +
          ' The two follow-ups cost 800 extra reviews per audit. Unconfirmed accounts remain unresolved.'
      };
    }
  },
  insurance: {
    topic: 'Agricultural insurance',
    question: 'Which losses does insurance miss?',
    intro: 'Compare payouts from a weather station, satellite rainfall and an index combining four signals. In the final design, farmers can request a harvest audit.',
    controls: [
      ['Scenario', { base: 'Base case', convective: 'Patchy rain', pests: 'Frequent pests', cloudy: 'Cloudy imagery', short_record: 'Short survey history', warming: 'Hotter and drier', strategic: 'Many unfounded requests' }, 'base'],
      ['Loss measure', { missed_unit: 'Severe area losses', missed_farm: 'Farm disasters' }, 'missed_unit']
    ],
    rows: { station: 'Weather station', sat_rain: 'Satellite rainfall', fusion: 'Four signals', fusion_audit: 'Four signals + audits' },
    compare(data, [scenario, measure]) {
      const records = data.filter(row => row.scenario === scenario);
      const series = Object.keys(this.rows).map(product => records.find(row => row.product === product));
      const area = measure === 'missed_unit';
      return {
        title: area ? 'Severe area losses with payouts below 10%' : 'Farm disasters with payouts below 5%',
        detail: `${+series[0].n_reps} simulated regions · lower is better`,
        values: series.map(row => +row[measure]),
        note: (area ? 'A severe loss means an area lost at least 45% of its normal harvest.' : 'A farm disaster means a harvest below half of normal.') +
          ` Payouts are measured against the insured amount. The final design audited ${pct(+series.at(-1).survey_rate)} of areas per season.`
      };
    }
  }
};

const cache = new Map();
async function dataset(url) {
  if (cache.has(url.href)) return cache.get(url.href);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Unavailable dataset');
  // The three study summaries contain only unquoted identifiers and numeric fields.
  const [header, ...lines] = (await response.text()).trim().split(/\r?\n/);
  const columns = header.split(',');
  const data = lines.map(line => {
    const values = line.split(',');
    if (values.length !== columns.length) throw new Error('Unexpected data format');
    return Object.fromEntries(columns.map((key, i) => [key, values[i]]));
  });
  if (!data.length || !columns.includes('scenario')) throw new Error('Missing results');
  cache.set(url.href, data);
  return data;
}

function buildComparison(panel, study, data) {
  const controls = study.controls.map(([label, choices, initial]) => `
    <label>${label}
      <select>${Object.entries(choices).map(([id, text]) =>
        `<option value="${id}"${id === initial ? ' selected' : ''}>${text}</option>`
      ).join('')}</select>
    </label>`).join('');
  panel.innerHTML = `
    <div class="xp-controls">${controls}</div>
    <figure class="xp-chart">
      <figcaption><strong></strong><span></span></figcaption>
      <ul>${Object.values(study.rows).map(label => `
        <li><span>${label}</span><span class="xp-track" aria-hidden="true"><i></i></span><b></b></li>`
      ).join('')}</ul>
    </figure>
    <p class="xp-note" role="status" aria-atomic="true"></p>`;
  const chart = panel.querySelector('figure');
  if (study.target) chart.style.setProperty('--xp-target', study.target + '%');
  function update() {
    const choices = Array.from(panel.querySelectorAll('select'), el => el.value);
    const result = study.compare(data, choices);
    chart.querySelector('strong').textContent = result.title;
    chart.querySelector('figcaption span').textContent = result.detail;
    chart.querySelectorAll('li').forEach((row, i) => {
      const value = result.values[i];
      if (!(value >= 0 && value <= 1)) throw new Error('Result out of range');
      row.querySelector('i').style.width = (value * 100) + '%';
      row.querySelector('b').textContent = pct(value);
    });
    panel.querySelector('.xp-note').textContent = result.note;
  }
  panel.addEventListener('change', update);
  update();
}

async function openExperiment(trigger, key) {
  const study = studies[key];
  const csv = new URL(`../../data/research/${key}.csv`, import.meta.url);
  dialog.dataset.study = key;
  dialog.innerHTML = `
    <div class="xp-sheet">
      <div class="xp-head">
        <span>${study.topic}</span>
        <button type="button" autofocus aria-label="Close experiment">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m3 3 12 12M3 15 15 3"/></svg>
        </button>
      </div>
      <h2 id="experiment-title">${study.question}</h2>
      <p class="xp-intro">${study.intro}</p>
      <div class="xp-panel"><p role="status">Loading published results…</p></div>
      <div class="xp-links">
        <a class="xp-demo">Open full demo <span aria-hidden="true">↗</span></a>
        <a class="xp-paper">Read paper</a>
        <a class="xp-data" download>Download CSV</a>
      </div>
    </div>`;
  dialog.querySelector('.xp-demo').href = trigger.href;
  dialog.querySelector('.xp-paper').href = new URL('paper.html', trigger.href);
  dialog.querySelector('.xp-data').href = csv;
  dialog.querySelector('button').onclick = () => dialog.close();
  const panel = dialog.querySelector('.xp-panel');
  dialog.showModal();
  dialog.scrollTop = 0;
  try {
    buildComparison(panel, study, await dataset(csv));
  } catch {
    panel.innerHTML = '<p role="alert">The comparison could not load. Open the full demo below or try again later.</p>';
  }
}

if (dialog && typeof dialog.showModal === 'function') {
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const trigger = event.target.closest('a[data-experiment][href]');
    if (!trigger || !Object.hasOwn(studies, trigger.dataset.experiment)) return;
    event.preventDefault();
    openExperiment(trigger, trigger.dataset.experiment);
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}
