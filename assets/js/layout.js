const NAV_TABS = [
  { label: 'VacancyBrief', href: '/vacancies/' },
  { label: 'Exam Kit', href: '/exam-kit/' },
  { label: 'PDF Tools', href: '/pdf/' },
  { label: 'Image Tools', href: '/image/' },
  { label: 'Doc Tools', href: '/docs/' },
  { label: 'Calculators', href: '/calculators/' },
  { label: 'Extensions', href: '/extensions/' }
];

function applySavedTheme() {
  const saved = localStorage.getItem('atrangi_theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
  return theme;
}

function renderHeader() {
  const mount = document.getElementById('app-header');
  if (!mount) return;

  const currentPath = window.location.pathname;
  const currentTheme = applySavedTheme();

  const tabsHtml = NAV_TABS.map(tab => {
    const isActive = currentPath.startsWith(tab.href);
    return `<a class="nav-tab ${isActive ? 'active' : ''}" href="${tab.href}">${tab.label}</a>`;
  }).join('');

  mount.innerHTML = `
    <header class="site-header">
      <div class="container">
        <div class="header-top">
          <a class="brand" href="/">
            <span>AtrangiLabs</span>
            <span class="brand-badge">100% Client-Side</span>
          </a>
          <div class="header-actions">
            <button id="theme-toggle" class="btn-icon" type="button" aria-label="Toggle theme">
              ${currentTheme === 'dark' ? '☀️ Light' : '🌙 Dark'}
            </button>
          </div>
        </div>
        <nav class="nav-tabs" aria-label="Primary navigation">
          ${tabsHtml}
        </nav>
      </div>
    </header>
  `;

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('atrangi_theme', next);
    document.getElementById('theme-toggle').textContent = next === 'dark' ? '☀️ Light' : '🌙 Dark';
  });
}

function renderFooter() {
  const mount = document.getElementById('app-footer');
  if (!mount) return;

  mount.innerHTML = `
    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <strong>AtrangiLabs</strong> — Free, unlimited browser utilities. Your files never leave your device.
        </div>
        <div class="footer-links">
          <a href="https://broadsheet-brief.pages.dev/" target="_blank" rel="noopener">Broadsheet Brief</a>
          <a href="/legal/privacy.html">Privacy</a>
          <a href="/legal/terms.html">Terms</a>
          <a href="/legal/about.html">About</a>
        </div>
      </div>
    </footer>
  `;
}

renderHeader();
renderFooter();