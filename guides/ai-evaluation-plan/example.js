'use strict';
const byId = id => document.getElementById(id);
const slider = byId('losses');
const reset = byId('reset-example');

function compareModels() {
  const losses = Number(slider.value);
  // The candidate has exactly four additional correct answers overall.
  const fixes = losses + 4;
  byId('count').value = losses;
  byId('fixes').textContent = fixes;
  byId('regressions').textContent = losses;
  byId('fix-bar').style.width = (5 * fixes) + '%';
  byId('loss-bar').style.width = (5 * losses) + '%';
  byId('rest').textContent = (80 - losses) + ' correct on both · ' + (16 - losses) + ' incorrect on both';
  byId('rule').textContent = losses > 5 ? 'Pause for review.' : 'Within the example limit.';
}

slider.addEventListener('input', compareModels);
reset.addEventListener('click', () => {
  slider.value = slider.defaultValue;
  compareModels();
});
compareModels();
slider.closest('.controls').hidden = false;
reset.hidden = false;
