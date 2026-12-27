import './navigation.js';
const config = window.ADEROVICK_CONFIG;
// scripts/prerender.py embeds local apps so search works before the catalogue loads.
const hubApps = JSON.parse(document.getElementById('hubApps')?.textContent || '[]');
const state = { projects: hubApps, services: [], posts: [], projectFilter: 'all', search: '' };

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Pages sit at the site root and in folders such as services/ and apps/, so catalogue
// links are relative to the site root, not to the current page.
const siteRoot = new URL('../../', import.meta.url);
function href(url = '') {
  if (/^(?:[a-z][a-z\d+.-]*:|#)/i.test(url)) return url;
  const target = new URL(url, siteRoot);
  return target.origin === location.origin ? target.pathname + target.search + target.hash : target.href;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[char]);
}

function formatDate(value) {
  if (!value) return 'Recently updated';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently updated';
  return new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

function currency(value, code = 'USD') {
  return new Intl.NumberFormat('en', { style: 'currency', currency: code, maximumFractionDigits: 0 }).format(value);
}

function toast(message, type = 'info') {
  const stack = $('#toastStack');
  if (!stack) return;
  const item = document.createElement('div');
  item.className = `toast ${type}`;
  item.textContent = message;
  stack.append(item);
  setTimeout(() => item.remove(), 4200);
}

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.json();
}

function projectButtons(project) {
  const buttons = [];
  if (project.websiteUrl) buttons.push(`<a class="btn btn-primary btn-sm" href="${escapeHtml(href(project.websiteUrl))}" target="_blank" rel="noopener">Open website ↗</a>`);
  if (project.appUrl) buttons.push(`<a class="btn btn-secondary btn-sm" href="${escapeHtml(href(project.appUrl))}" target="_blank" rel="noopener">Launch app ↗</a>`);
  if (project.paperUrl) buttons.push(`<a class="btn btn-primary btn-sm" href="${escapeHtml(href(project.paperUrl))}" target="_blank" rel="noopener">Read paper ↗</a>`);
  if (project.repoUrl) buttons.push(`<a class="btn btn-ghost btn-sm" href="${escapeHtml(href(project.repoUrl))}" target="_blank" rel="noopener">Source code</a>`);
  return buttons.join('');
}

function searchText(value) {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

function renderProjects() {
  const grid = $('#projectGrid');
  if (!grid) return;
  const term = searchText(state.search);
  const filtered = state.projects.filter((project) => {
    const text = searchText([project.title, project.summary, project.category, project.language, ...(project.topics || [])].join(' '));
    const matchesSearch = !term || text.includes(term);
    const filter = state.projectFilter;
    const matchesFilter = filter === 'all'
      || (filter === 'live' && project.appUrl)
      || (filter === 'research' && project.category === 'Research')
      || (filter === 'analytics' && /analytics|data|forecast|statistics/i.test(text));
    return matchesSearch && matchesFilter;
  });

  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state"><strong>No matching projects.</strong><br>Try another term or filter.</div>';
    return;
  }

  grid.innerHTML = filtered.map((project) => `
    <article class="project-card">
      <div class="project-top">
        <span class="project-icon">${escapeHtml(project.title.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase())}</span>
        <span class="status-pill ${project.appUrl || project.websiteUrl ? 'live' : ''}">${escapeHtml(project.status || 'Source available')}</span>
      </div>
      <h3>${escapeHtml(project.title)}</h3>
      <p>${escapeHtml(project.summary || 'Open-source project and technical documentation.')}</p>
      <div class="tag-row">
        ${(project.topics || [project.language, project.category]).filter(Boolean).slice(0, 5).map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
      </div>
      <div class="project-actions">${projectButtons(project)}</div>
      <div class="project-meta">${project.inHub ? 'Runs in your browser' : `Updated ${formatDate(project.updatedAt)}`}${Number.isFinite(project.stars) ? ` · ${project.stars} stars` : ''}</div>
    </article>
  `).join('');
}

// Matches service_card in scripts/prerender.py. The button opens the email brief with this
// package selected; without JavaScript it opens the contact page instead.
function renderServices() {
  const grid = $('#serviceGrid');
  if (!grid) return;
  grid.innerHTML = state.services.map((service) => {
    const days = Number(service.deliveryDays);
    const tryLink = service.tryUrl ? `<a class="text-link" href="${escapeHtml(href(service.tryUrl))}">${escapeHtml(service.tryLabel)}</a>` : '';
    const contact = href(`contact/?service=${encodeURIComponent(service.name)}`);
    return `
    <article class="package" id="${escapeHtml(service.id)}" data-service="${escapeHtml(service.name)}">
      <p class="package-stage">${escapeHtml(service.stage)}</p>
      <h3>${escapeHtml(service.name)}</h3>
      <p>${escapeHtml(service.summary)}</p>
      <ul class="package-list">${service.deliverables.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      <dl class="package-terms"><div><dt>Starting from</dt><dd>${currency(service.baseUsd)}</dd></div><div><dt>Delivery</dt><dd>From ${days} ${days === 1 ? 'day' : 'days'}</dd></div></dl>
      <div class="package-actions"><a class="btn solid" href="${escapeHtml(contact)}" data-brief="${escapeHtml(service.name)}">${escapeHtml(service.cta)}</a>${tryLink}</div>
    </article>`;
  }).join('');
}

function renderPosts() {
  const grid = $('#postGrid');
  if (!grid) return;
  grid.innerHTML = state.posts.map(post => `
    <article class="post-card">
      <div><span class="category">${escapeHtml(post.category)}</span> · <time datetime="${escapeHtml(post.date)}">${formatDate(post.date)}</time></div>
      <h3>${escapeHtml(post.title)}</h3>
      <p>${escapeHtml(post.excerpt)}</p>
      <a class="btn btn-ghost btn-sm" href="${escapeHtml(href(post.url))}">Read more →</a>${post.demoUrl ? `<a class="btn btn-ghost btn-sm post-demo" href="${escapeHtml(href(post.demoUrl))}">Try the demo →</a>` : ''}
    </article>
  `).join('');
}

function commandItems() {
  const staticItems = [
    { title: 'Start a project', subtitle: 'Send a short project brief by email', keywords: 'email brief contact quote consultation hire', url: 'contact/', icon: '↗' },
    { title: 'Survey Data Check', subtitle: 'Free data quality report that runs in your browser', keywords: 'survey data quality cleaning duplicates outliers free check', url: 'survey-data-check/', icon: 'DC' },
    { title: 'Services and prices', subtitle: 'Data quality audit, survey design review, analysis and report', keywords: 'consulting packages pricing cost', url: 'services/', icon: 'SV' },
    { title: 'Client workspace', subtitle: 'For existing clients: follow progress and share files', keywords: 'portal documents requests status updates login', url: config.clientWorkspace, icon: 'CW' },
    { title: 'Interactive experiments', subtitle: 'Research and interactive tools', url: 'apps/#experiments', icon: '01' },
    { title: 'All projects', subtitle: 'Browse the project directory', keywords: 'apps tools catalogue', url: 'apps/#directory', icon: '02' },
    { title: 'Research consulting', subtitle: 'Survey design, statistical analysis and dashboards', url: 'research-consulting/', icon: 'RC' },
    { title: 'Victor Odhiambo Adero', subtitle: 'Portfolio and CV', url: 'portfolio/', icon: 'VO' },
    { title: 'Research and publications', subtitle: 'Working papers, a journal article and guides', url: 'research/', icon: 'RP' },
    { title: 'Survey response rates', subtitle: 'Interactive guide to weighting', url: 'guides/survey-response-rates/', icon: '01' },
    { title: 'Statistical consulting for research teams', subtitle: 'Two teams, one headline number', url: 'statistical-consulting/', icon: '↗' },
    { title: 'Survey data quality audit', subtitle: 'A repeated ID is a question', url: 'survey-data-audit/', icon: '↗' },
    { title: 'Research data analysis', subtitle: 'When the tables disagree', url: 'research-data-analysis/', icon: '↗' },
    { title: 'Independent AI model evaluation', subtitle: 'A release review beyond accuracy', url: 'ai-evaluation/', icon: '↗' },
    { title: 'Monitoring and evaluation', subtitle: 'An improvement or a different group?', url: 'monitoring-evaluation/', icon: '↗' },
    { title: 'Survey design and sampling', subtitle: 'Planning for the smallest group', url: 'survey-sampling/', icon: '↗' },
    { title: 'Fraud detection analytics', subtitle: 'When the first review misses a loss', url: 'fraud-analytics/', icon: '↗' },
    { title: 'Survey data quality checklist', subtitle: 'Interactive guide with CSV', url: 'guides/survey-data-quality-checklist/', icon: '↗' },
    { title: 'How to plan an AI model evaluation', subtitle: 'Interactive guide with CSV', url: 'guides/ai-evaluation-plan/', icon: '↗' },
    ...hubApps.map(app => ({ title: app.title, subtitle: app.category, keywords: [app.summary, ...app.topics].join(' '), url: app.appUrl, icon: 'AP' })),
    { title: 'Contact Victor', subtitle: 'Write your own email', keywords: 'email contact', url: `mailto:${config.email}`, icon: '@' }
  ];
  const projectItems = state.projects.flatMap(project => {
    if (project.inHub) return [];
    const target = project.appUrl || project.websiteUrl || project.repoUrl;
    if (!target) return [];
    return [{ title: project.title, subtitle: project.category || 'Project', keywords: [project.summary, ...(project.topics || [])].join(' '), url: target, icon: 'AP', external: true }];
  });
  const serviceItems = state.services.map(service => ({ title: service.name, subtitle: service.summary, url: `services/#${service.id}`, icon: 'SV' }));
  return [...staticItems, ...projectItems, ...serviceItems];
}

function renderCommands(term = '') {
  const results = $('#commandResults');
  if (!results) return;
  const query = searchText(term);
  const items = commandItems().filter(item => !query || searchText(`${item.title} ${item.subtitle} ${item.keywords || ''}`).includes(query)).slice(0, 9);
  results.innerHTML = items.length ? items.map(item => `
    <a class="command-result" href="${escapeHtml(href(item.url))}" ${item.external ? 'target="_blank" rel="noopener"' : ''}>
      <span class="command-row-icon">${escapeHtml(item.icon)}</span>
      <span><strong>${escapeHtml(item.title)}</strong><small style="display:block;color:var(--muted)">${escapeHtml(item.subtitle)}</small></span>
      <span>→</span>
    </a>
  `).join('') : '<div class="empty-state">No matches found.</div>';
}

function initializeCommandPalette() {
  const modal = $('#commandModal');
  const input = $('#commandInput');
  function open() {
    if (document.querySelector('dialog[open]')) return;
    input.value = '';
    renderCommands($('#commandInput')?.value || '');
    modal.showModal();
    input.focus();
  }
  $('#commandButton').addEventListener('click', open);
  $('#closeSearch').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => {
    if (e.target.closest('a')) modal.close();
    if (e.target === modal) {
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
    }
  });
  input.addEventListener('input', () => renderCommands(input.value));
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); $('#commandResults a')?.focus(); }
    if (e.key === 'Enter' && input.value.trim()) $('#commandResults a')?.click();
  });
  modal.addEventListener('keydown', e => {
    if (!e.target.matches('.command-result')) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const sibling = e.key === 'ArrowDown' ? e.target.nextElementSibling : e.target.previousElementSibling;
      (sibling || input).focus();
    }
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
  });
}

function initializeFilters() {
  $('#projectSearch')?.addEventListener('input', event => { state.search = event.target.value; renderProjects(); });
  $$('[data-project-filter]').forEach(button => button.addEventListener('click', () => {
    $$('[data-project-filter]').forEach(item => { item.classList.remove('active'); item.setAttribute('aria-pressed', 'false'); });
    button.classList.add('active');
    button.setAttribute('aria-pressed', 'true');
    state.projectFilter = button.dataset.projectFilter;
    renderProjects();
  }));
}

async function initializeData() {
  try {
    [state.projects, state.services, state.posts] = await Promise.all(
      ['projects', 'services', 'posts'].map(name => getJson(new URL(`data/${name}.json`, siteRoot)))
    );
    state.projects.unshift(...hubApps);
    renderProjects();
    renderServices();
    renderPosts();
    renderCommands($('#commandInput')?.value || '');
    $$('[data-project-count]').forEach(count => { count.textContent = String(state.projects.length); });
    const sync = $('#syncStatus');
    if (sync) {
      const latest = state.projects.filter(p => p.updatedAt).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0];
      sync.textContent = latest ? `Catalogue refreshed · latest project update ${formatDate(latest.updatedAt)}` : 'Project catalogue ready.';
    }
  } catch (error) {
    console.error(error);
    toast('Showing the saved catalogue. Live search is unavailable.', 'error');
  }
}

function initializePwa() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register(new URL('service-worker.js', siteRoot)).catch(() => {});
  }
}

function initialize() {
  initializeCommandPalette();
  initializeFilters();
  initializeData();
  initializePwa();
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
}

initialize();
