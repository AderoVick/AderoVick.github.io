const $ = selector => document.querySelector(selector);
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
  const theme = $('#themeButton');
  function applyTheme(name) {
    document.documentElement.dataset.theme = name;
    document.querySelector('meta[name="theme-color"]').content = name === 'dark' ? '#17191b' : '#fbfaf7';
    theme.textContent = name === 'dark' ? 'Light mode' : 'Dark mode';
  }
  applyTheme(document.documentElement.dataset.theme);
  theme.addEventListener('click', () => {
    const name = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(name);
    try { localStorage.setItem('aderovick-theme',name); } catch {}
  });
}

// Give the header a soft edge once the page scrolls underneath it.
function initializeHeader() {
  const mast = $('.mast');
  if (!mast) return;
  let queued = false;
  const update = () => { mast.classList.toggle('is-scrolled', scrollY > 6); queued = false; };
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

// Fade marked sections in as they reach the viewport. Without JavaScript, or when the
// visitor prefers reduced motion, nothing is hidden. [data-reveal="stagger"] reveals children in turn.
function initializeReveal() {
  const items = [...document.querySelectorAll('[data-reveal]')];
  if (!items.length || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('reveal-ready');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target;
      observer.unobserve(item);
      item.classList.add('is-in');
      // Drop the reveal transition afterwards so hover effects respond immediately.
      const steps = item.dataset.reveal === 'stagger' ? Math.min(item.children.length, 8) : 1;
      setTimeout(() => item.classList.add('reveal-done'), 800 + steps * 85);
    }
  }, { rootMargin: '0px 0px 8% 0px', threshold: 0 }); // start just below the fold, so fast scrolling shows no blank sections
  for (const item of items) {
    if (item.dataset.reveal === 'stagger') [...item.children].forEach((child, i) => child.style.setProperty('--i', Math.min(i, 7)));
    observer.observe(item);
  }
}

initializeNavigation();
initializeHeader();
initializeReveal();
