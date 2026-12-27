// All inputs are illustrative. Keep the initial result visible without JavaScript.
const formats = {
  'statistical-consulting': n => '±' + (98 / Math.sqrt(n)).toFixed(1) + ' points',
  'survey-data-audit': n => ((50 * (100 - n) - 99 * n) / 100).toFixed(1),
  'research-data-analysis': share => (40 + 0.4 * share).toFixed(0) + '%',
  'ai-evaluation': lost => (2 + 2 * lost) + ' changes',
  'monitoring-evaluation': n => n === 100 ? '80%' : (n * 8 / 10) + '–' + (100 - n * 2 / 10) + '%',
  'survey-sampling': rate => Math.ceil(60000 / rate).toLocaleString('en-US') + ' contacts',
  'fraud-analytics': rate => (200 - 2 * rate) + ' targeted'
};
const card = document.querySelector('[data-scenario]');
const format = formats[card.dataset.scenario];
const input = card.querySelector('#amount');
function calculate() {
  const amount = input.valueAsNumber;
  const display = amount.toLocaleString('en-US') + input.dataset.unit;
  card.querySelector('#reading').textContent = display;
  input.setAttribute('aria-valuetext', display);
  card.querySelector('#answer').value = format(amount);
}
input.disabled = false;
input.addEventListener('input', calculate);
calculate();
