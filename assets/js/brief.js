// The brief stays in this page until the visitor chooses to copy it or open email.
function initBrief(dialog) {
  if (!dialog?.showModal || dialog.dataset.ready) return;
  const address = window.ADEROVICK_CONFIG?.email || 'bornfacevictor@gmail.com';
  const services = ':is(#services, #serviceGrid) .service-row';
  const general = 'Project Consultation';
  const examples = new Map([
    ['Research & Survey Support', 'We need a sampling plan to compare employment rates in six counties.'],
    ['Data Cleaning & Validation', 'We need to check for duplicate records across three survey rounds.'],
    ['Statistical Analysis', 'Did our training programme improve employment outcomes after six months?'],
    ['Dashboards & Reporting', 'Our field managers need a weekly dashboard showing which sites need support.'],
    ['AI Model Evaluation', 'How often does our model give a correct answer for the wrong reason?'],
    ['Analytical Web Tool', 'We want an interactive calculator for comparing insurance payouts.']
  ]);
  document.querySelectorAll(services + ' a[href^="mailto:"]').forEach(a => a.textContent = 'Prepare a brief');
  dialog.innerHTML = `
    <div class="brief-body">
      <div class="brief-top">
        <span class="brief-step"></span>
        <button type="button" class="brief-close" aria-label="Close project brief">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" stroke-width="1.6"/></svg>
        </button>
      </div>
      <h2 id="briefTitle" tabindex="-1" autofocus></h2>
      <form autocomplete="off">
        <label>What do you need help with?
          <select name="service"></select>
        </label>
        <label>What question are you trying to answer?
          <textarea name="question" rows="4" required maxlength="600" aria-describedby="briefPrivacy"></textarea>
        </label>
        <p id="briefPrivacy">Leave out personal records and confidential data.</p>
        <div class="brief-pair">
          <label>Data available
            <select name="resources">
              <option>To discuss</option>
              <option>No data yet</option>
              <option>Collecting data</option>
              <option>Ready for analysis</option>
              <option>Not applicable</option>
            </select>
          </label>
          <label>Target timeline
            <select name="timeline">
              <option>Flexible</option>
              <option>Within a week</option>
              <option>2–4 weeks</option>
              <option>1–3 months</option>
              <option>Over 3 months</option>
            </select>
          </label>
        </div>
        <div class="brief-actions">
          <span>Review before emailing Victor.</span>
          <button class="brief-primary" type="submit">Review brief <span aria-hidden="true">→</span></button>
        </div>
      </form>
      <div class="brief-review" hidden>
        <p>Open a draft addressed to <strong></strong> or copy your brief. You send it from your email app.</p>
        <label>Message<textarea readonly rows="9"></textarea></label>
        <p class="brief-note" role="status"></p>
        <div class="brief-actions">
          <button type="button" class="brief-edit">Edit brief</button>
          <button type="button" class="brief-copy">Copy brief</button>
          <a class="brief-primary">Open email <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </div>`;

  const find = selector => dialog.querySelector(selector);
  const form = find('form');
  const { service, question, resources, timeline } = form.elements;
  const title = find('#briefTitle');
  const review = find('.brief-review');
  const preview = find('.brief-review textarea');
  const status = find('.brief-note');
  const compose = find('a.brief-primary');
  find('.brief-review strong').textContent = address;

  function setStep(isReview) {
    form.hidden = isReview;
    review.hidden = !isReview;
    status.textContent = '';
    title.textContent = isReview ? 'Review your brief' : 'Start a project';
    find('.brief-step').textContent = isReview ? 'Step 2 of 2' : 'Step 1 of 2';
    dialog.scrollTop = 0;
    if (dialog.open) title.focus({ preventScroll: true });
  }

  function updateExample() {
    question.placeholder = examples.get(service.value) || 'What decision will this project help you make?';
  }

  function openBrief(preset) {
    if (dialog.open) return;
    // Read the current catalogue, including services rendered after this module loads.
    const names = new Set([general]);
    if (!document.querySelector(services)) examples.forEach((_, name) => names.add(name));
    document.querySelectorAll(services + ' summary').forEach(row => names.add(row.textContent.trim()));
    const selected = preset || service.value || general;
    names.add(selected);
    service.replaceChildren(...Array.from(names, name => new Option(name, name)));
    service.value = selected;
    updateExample();
    setStep(false);
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  service.addEventListener('change', updateExample);
  question.addEventListener('input', () => question.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!question.value.trim()) {
      question.setCustomValidity('Please describe the question or decision.');
      question.reportValidity();
      return;
    }
    const subject = 'Project enquiry — ' + service.value;
    const request = service.value === general
      ? 'I’d like to arrange a project consultation.'
      : `I’m interested in your ${service.value} service.`;
    preview.value = [
      'Hello Victor,', '', request, '',
      question.value.trim(), '', 'Data available — ' + resources.value,
      'Target timeline — ' + timeline.value, '',
      'Could you let me know your availability and suggest a next step?', '', 'Thank you.'
    ].join('\n');
    const body = encodeURIComponent(preview.value.replaceAll('\n', '\r\n'));
    compose.href = `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${body}`;
    setStep(true);
  });

  find('.brief-edit').addEventListener('click', () => setStep(false));
  find('.brief-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(preview.value);
      status.textContent = 'Brief copied. Paste it into your email app.';
    } catch {
      preview.focus();
      preview.select();
      status.textContent = 'Your brief is selected. Use Copy on your device.';
    }
  });
  find('.brief-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      event.stopPropagation();
    }
  });
  dialog.addEventListener('close', () => {
    if (location.hash === '#brief') history.replaceState(history.state, '', location.pathname + location.search);
  });
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const trigger = event.target.closest('[data-brief], a[href="#brief"], ' + services + ' a[href^="mailto:"]');
    if (!trigger) return;
    event.preventDefault();
    openBrief(trigger.dataset.brief?.trim() || trigger.closest('.service-row')?.querySelector('summary')?.textContent.trim());
  });
  function fromHash() {
    if (location.hash === '#brief') openBrief();
  }
  dialog.dataset.ready = 'true';
  window.addEventListener('hashchange', fromHash);
  fromHash();
}

initBrief(document.getElementById('briefDialog'));
