'use strict';
const byId = id => document.getElementById(id);
const slider = byId('evening');
const reset = byId('reset-example');
const rounded = value => Number(value.toFixed(1));

function showEstimate() {
  const rate = Number(slider.value);
  const evening = 400 * rate / 100;
  const replies = 480 + evening;
  const raw = 100 * (360 + evening * 0.25) / replies;
  const gap = rounded(Math.abs(raw - 55));
  slider.setAttribute('aria-valuetext', rate + '%');
  byId('rate').value = rate + '%';
  byId('counts').textContent = evening + ' evening replies · ' + replies + ' total replies · ' + (replies / 10) + '% overall response';
  byId('raw').textContent = rounded(raw) + '%';
  byId('raw-bar').style.width = raw + '%';
  byId('gap').textContent = gap === 0
    ? 'Both estimates are 55%. The two groups responded at the same rate.'
    : 'The raw estimate is ' + gap + ' percentage point' + (gap === 1 ? '' : 's') + (raw > 55 ? ' higher.' : ' lower.');
}

slider.addEventListener('input', showEstimate);
reset.addEventListener('click', () => {
  slider.value = slider.defaultValue;
  showEstimate();
});
showEstimate();
slider.parentElement.hidden = false;
reset.hidden = false;
