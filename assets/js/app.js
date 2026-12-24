const config = window.ADEROVICK_CONFIG;
const state = { projects: [], services: [], posts: [], projectFilter: 'all', search: '' };
// This app lives in the hub itself, outside the generated repository catalogue.
const liftScope = {
  title: 'LiftScope',
  category: 'Marketing analytics',
  summary: 'Estimate incremental orders with a synthetic control. Try simulated data or import a CSV, compare placebo results and download a report.',
  topics: ['Marketing analytics', 'Synthetic control', 'JavaScript'],
  status: 'Live',
  appUrl: 'liftscope/',
  repoUrl: 'https://github.com/AderoVick/AderoVick.github.io/tree/main/liftscope'
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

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
  if (project.websiteUrl) buttons.push(`<a class="btn btn-primary btn-sm" href="${escapeHtml(project.websiteUrl)}" target="_blank" rel="noopener">Open website ↗</a>`);
  if (project.appUrl) buttons.push(`<a class="btn btn-secondary btn-sm" href="${escapeHtml(project.appUrl)}" target="_blank" rel="noopener">Launch app ↗</a>`);
  if (project.repoUrl) buttons.push(`<a class="btn btn-ghost btn-sm" href="${escapeHtml(project.repoUrl)}" target="_blank" rel="noopener">Source code</a>`);
  return buttons.join('');
}

function renderProjects() {
  const grid = $('#projectGrid');
  if (!grid) return;
  const term = state.search.toLowerCase().trim();
  const filtered = state.projects.filter((project) => {
    const text = [project.title, project.summary, project.category, project.language, ...(project.topics || [])].join(' ').toLowerCase();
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
      <div class="project-meta">${project === liftScope ? 'Runs in your browser' : `Updated ${formatDate(project.updatedAt)}`}${Number.isFinite(project.stars) ? ` · ${project.stars} stars` : ''}</div>
    </article>
  `).join('');
}

function renderServices() {
  const grid = $('#serviceGrid');
  if (!grid) return;
  grid.innerHTML = state.services.map((service) => `
    <details class="service-row">
      <summary>${escapeHtml(service.name)}<span class="plus"></span></summary>
      <div class="service-card">
      <p>${escapeHtml(service.summary)}</p>
      <ul class="service-list">${service.deliverables.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      <div class="service-price">
        <span><small>Starting from</small><strong>${currency(service.baseUsd)}</strong></span>
        <a class="btn btn-primary btn-sm" href="${config.demoMode ? 'mailto:' + config.email + '?subject=' + encodeURIComponent(service.name + ' inquiry') : 'order.html?service=' + encodeURIComponent(service.id)}">${config.demoMode ? 'Email Victor' : 'Order service'}</a>
      </div>
      </div>
    </details>
  `).join('');
}

function renderPosts() {
  const grid = $('#postGrid');
  if (!grid) return;
  grid.innerHTML = state.posts.map(post => `
    <article class="post-card">
      <div><span class="category">${escapeHtml(post.category)}</span> · <time datetime="${escapeHtml(post.date)}">${formatDate(post.date)}</time></div>
      <h3>${escapeHtml(post.title)}</h3>
      <p>${escapeHtml(post.excerpt)}</p>
      <a class="btn btn-ghost btn-sm" href="${escapeHtml(post.url)}">Read more →</a>
    </article>
  `).join('');
}

function commandItems() {
  const staticItems = [
    { title: 'Selected work', subtitle: 'Research and interactive tools', url: '#work', icon: '01' },
    { title: 'All projects', subtitle: 'Browse the project directory', url: '#apps', icon: '02' },
    { title: 'Research consulting', subtitle: 'Survey design, statistical analysis and dashboards', url: 'research-consulting/', icon: 'RC' },
    { title: 'Victor Odhiambo Adero', subtitle: 'Portfolio and CV', url: 'portfolio/', icon: 'VO' },
    { title: 'Research and publications', subtitle: 'Working papers, a journal article and guides', url: 'research/', icon: 'RP' },
    { title: 'Survey response rates', subtitle: 'Interactive guide to weighting', url: 'guides/survey-response-rates/', icon: '01' },
    { title: config.demoMode ? 'Preview an order' : 'Place a new order', subtitle: config.demoMode ? 'Demo requests stay in this browser' : 'Submit a project request and receive a tracking code', url: 'order.html', icon: '02' },
    { title: 'Track an order', subtitle: 'Open the client portal', url: 'portal.html', icon: 'CP' },
    { title: 'Open checkout', subtitle: 'M-Pesa, PayPal, Stripe or crypto invoice', url: 'checkout.html', icon: '$' },
    { title: 'Contact Victor', subtitle: config.email, url: `mailto:${config.email}`, icon: '@' }
  ];
  const projectItems = state.projects.flatMap(project => {
    const target = project.appUrl || project.websiteUrl || project.repoUrl;
    if (!target) return [];
    return [{ title: project.title, subtitle: project.category || 'Project', keywords: [project.summary, ...(project.topics || [])].join(' '), url: target, icon: 'AP', external: true }];
  });
  const serviceItems = state.services.map(service => ({ title: service.name, subtitle: service.summary, url: config.demoMode ? 'research-consulting/#brief' : `order.html?service=${encodeURIComponent(service.id)}`, icon: 'SV' }));
  return [...staticItems, ...projectItems, ...serviceItems];
}

function renderCommands(term = '') {
  const results = $('#commandResults');
  if (!results) return;
  const query = term.toLowerCase().trim();
  const items = commandItems().filter(item => !query || `${item.title} ${item.subtitle} ${item.keywords || ''}`.toLowerCase().includes(query)).slice(0, 9);
  results.innerHTML = items.length ? items.map(item => `
    <a class="command-result" href="${escapeHtml(item.url)}" ${item.external ? 'target="_blank" rel="noopener"' : ''}>
      <span class="command-row-icon">${escapeHtml(item.icon)}</span>
      <span><strong>${escapeHtml(item.title)}</strong><small style="display:block;color:var(--muted)">${escapeHtml(item.subtitle)}</small></span>
      <span>→</span>
    </a>
  `).join('') : '<div class="empty-state">No matches found.</div>';
}

function initializeNavigation() {
  const menu = $('#menuButton');
  const nav = $('#mainNav');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
  });
  $('.mast').addEventListener('focusout', e => {
    if (e.relatedTarget && !$('.mast').contains(e.relatedTarget)) setMenu(false);
  });
  matchMedia('(max-width: 940px)').addEventListener('change', () => setMenu(false));
  const library = $('#apps');
  const reveal = () => {
    library.open = true;
    library.scrollIntoView({block:'start'});
  };
  document.querySelectorAll('a[href="#apps"]').forEach(link => link.addEventListener('click', () => {
    reveal();
    library.querySelector('summary').focus({ preventScroll: true });
  }));
  if (location.hash === '#apps') reveal();
  window.addEventListener('hashchange', () => { if (location.hash === '#apps') reveal(); });
  const theme = $('#themeButton');
  function applyTheme(name) {
    document.documentElement.dataset.theme = name;
    document.querySelector('meta[name="theme-color"]').content = name === 'dark' ? '#102c2a' : '#faf8f1';
    theme.textContent = name === 'dark' ? 'Light mode' : 'Dark mode';
  }
  applyTheme(document.documentElement.dataset.theme);
  theme.addEventListener('click', () => {
    const name = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(name);
    try { localStorage.setItem('aderovick-theme',name); } catch {}
  });
}

function initializeCommandPalette() {
  const modal = $('#commandModal');
  const input = $('#commandInput');
  function open() {
    if (modal.open) return;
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
    [state.projects, state.services, state.posts] = await Promise.all([
      getJson('data/projects.json'), getJson('data/services.json'), getJson('data/posts.json')
    ]);
    state.projects.unshift(liftScope);
    renderProjects();
    renderServices();
    renderPosts();
    renderCommands($('#commandInput')?.value || '');
    const count = $('#projectCount');
    if (count) count.textContent = String(state.projects.length);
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
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  }
}

function initialize() {
  initializeNavigation();
  initializeCommandPalette();
  initializeFilters();
  initializeData();
  initializePwa();
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
}

initialize();
