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
  const library = $('#apps');
  const reveal = () => {
    library.open = true;
    library.scrollIntoView({block:'start'});
  };
  document.querySelectorAll('a[href="#apps"]').forEach(link => link.addEventListener('click', () => {
    reveal();
    library.querySelector('summary').focus({ preventScroll: true });
  }));
  if (library && location.hash === '#apps') reveal();
  window.addEventListener('hashchange', () => { if (library && location.hash === '#apps') reveal(); });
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

initializeNavigation();
