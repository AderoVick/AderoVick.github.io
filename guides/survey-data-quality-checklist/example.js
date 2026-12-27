'use strict';
const byId = id => document.getElementById(id);
const duplicate = byId('duplicate');
const missing = byId('missing');
const longTrip = byId('long-trip');
const options = [duplicate, missing, longTrip];
const reset = byId('reset-example');

function recalculate() {
  // A04 was never asked. Each option removes exactly one numeric entry.
  const minutes = [12, 18, 25, 30];
  if (!duplicate.checked) minutes.push(18);
  if (!missing.checked) minutes.push(-99);
  if (!longTrip.checked) minutes.push(95);
  const total = minutes.reduce((a, b) => a + b, 0);
  const mean = total / minutes.length;
  byId('mean').textContent = Number(mean.toFixed(2)) + ' min';
  // Scale is −10 to 40. The impossible negative mean is part of the lesson.
  const bar = byId('mean-bar');
  bar.style.width = (2 * Math.abs(mean)) + '%';
  bar.style.marginLeft = (20 + 2 * Math.min(0, mean)) + '%';
  bar.classList.toggle('weighted', mean < 0);
  byId('math').textContent = total + ' minutes ÷ ' + minutes.length + ' entries';

  let note;
  if (!duplicate.checked && !missing.checked) note = 'The duplicate and missing code are still in the calculation.';
  else if (!missing.checked) note = 'The missing code still counts as negative travel time.';
  else if (!duplicate.checked) note = 'A02 still counts twice.';
  else if (longTrip.checked) note = 'Sensitivity check only. The 95-minute trip was confirmed.';
  else note = 'Corrected result for the five participants who reported a travel time.';
  byId('verdict').textContent = note;
}

for (const input of options) input.addEventListener('change', recalculate);
reset.addEventListener('click', () => {
  for (const input of options) input.checked = false;
  recalculate();
});
recalculate();
duplicate.closest('.controls').hidden = false;
reset.hidden = false;
