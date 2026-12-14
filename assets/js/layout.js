const NAV_TABS = [
  { label: 'Exam Kit', href: '/exam-kit/' },
  { label: 'Exam Watch', href: '/vacancies/' },
  { label: 'PDF Tools', href: '/pdf/' },
  { label: 'Image Tools', href: '/image/' },
  { label: 'Doc Tools', href: '/docs/' },
  { label: 'Calculators', href: '/calculators/' },
  { label: 'AI Forensics', href: '/ai-checker/' },
  { label: 'Meme & GIF', href: '/meme-maker/' },
  { label: 'Extensions', href: '/extensions/' }
];

const DODO_TIP_URL = 'https://checkout.dodopayments.com/buy/pdt_0NtsHkhIBMRLQ9HPdmUgu?quantity=1';

const SOCIAL_LINKS = {
  telegram: 'https://t.me/AtrangiLabs',
  instagram: 'https://instagram.com/atrangilabs/',
  x: 'https://x.com/AtrangiLabs',
  youtube: 'https://youtube.com/@AtrangiSanima',
  rss: '/rss.xml'
};

function injectFavicon() {
  if (document.querySelector('link[rel="icon"]')) return;
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  link.href = '/assets/img/atrangilabs-logo.png';
  document.head.appendChild(link);
}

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

  injectFavicon();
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
            <img src="/assets/img/atrangilabs-logo.png" alt="AtrangiLabs" style="width:32px; height:32px; border-radius:7px; object-fit:cover;" />
            <span>AtrangiLabs</span>
            <span class="brand-badge">100% Private</span>
          </a>
          <div class="header-actions">
            <button id="header-tip-btn" class="btn-icon" type="button">☕ Support</button>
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

  document.getElementById('header-tip-btn')?.addEventListener('click', () => window.openTipModal());
}

function renderFooter() {
  const mount = document.getElementById('app-footer');
  if (!mount) return;

  mount.innerHTML = `
    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-brand">
          <img src="/assets/img/atrangilabs-logo.png" alt="" style="width:22px; height:22px; border-radius:5px; object-fit:cover;" />
          <span><strong>AtrangiLabs</strong> — Free, unlimited utilities. Your files never leave your device.</span>
        </div>
        <div class="social-links" aria-label="Follow AtrangiLabs">
          <a class="social-icon" href="${SOCIAL_LINKS.telegram}" target="_blank" rel="noopener" title="Telegram">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>
          </a>
          <a class="social-icon" href="${SOCIAL_LINKS.instagram}" target="_blank" rel="noopener" title="Instagram">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>
          </a>
          <a class="social-icon" href="${SOCIAL_LINKS.x}" target="_blank" rel="noopener" title="X (Twitter)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
          </a>
          <a class="social-icon" href="${SOCIAL_LINKS.youtube}" target="_blank" rel="noopener" title="YouTube">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>
          </a>
          <a class="social-icon" href="${SOCIAL_LINKS.rss}" target="_blank" rel="noopener" title="Exam Watch RSS Feed">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.5" fill="currentColor"/></svg>
          </a>
        </div>
        <div class="footer-links">
          <a class="footer-ext-link" href="https://broadsheetbrief.in/" target="_blank" rel="noopener">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>
            Broadsheet Brief
          </a>
          <a href="/legal/privacy.html">Privacy</a>
          <a href="/legal/terms.html">Terms</a>
          <a href="/legal/about.html">About</a>
          <a href="/legal/contact.html">Contact</a>
        </div>
      </div>
    </footer>
  `;
}

function injectTipModal() {
  if (document.getElementById('tip-modal-backdrop')) return;
  const wrap = document.createElement('div');
  wrap.id = 'tip-modal-backdrop';
  wrap.className = 'tip-modal-backdrop';
  wrap.innerHTML = `
    <div class="tip-modal" role="dialog" aria-modal="true" aria-labelledby="tip-modal-title">
      <div class="tip-modal-head">
        <h2 id="tip-modal-title" style="margin:0; font-size:1.2rem;">Support AtrangiLabs (Tip Jar)</h2>
        <button id="tip-modal-close" class="btn-icon" type="button" aria-label="Close">✕</button>
      </div>
      <p style="margin:0; font-size:0.88rem; color:var(--text-muted);">
        Every tool here is 100% free and unlimited with zero paywalls. If it saved you time, a voluntary chai helps keep things running.
      </p>
      <div class="tip-modal-grid">
        <div class="tip-col">
          <strong>Cards / Apple Pay / Global</strong>
          <p style="margin:0; font-size:0.82rem; color:var(--text-muted);">Secure checkout via Dodo Payments.</p>
          <a class="btn-primary" href="${DODO_TIP_URL}" target="_blank" rel="noopener" style="padding:0.55rem 1rem; border-radius:6px; font-weight:600; text-decoration:none; display:inline-block;">
            ☕ Buy Me a Chai →
          </a>
        </div>
        <div class="tip-col">
          <strong>UPI Support (India)</strong>
          <p style="margin:0; font-size:0.82rem; color:var(--text-muted);">Scan with GPay, PhonePe, or Paytm.</p>
          <div class="upi-qr-frame">
            <img src="/assets/img/upi-qr.jpg" alt="AtrangiLabs UPI QR Code" />
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);

  wrap.addEventListener('click', e => {
    if (e.target === wrap) wrap.classList.remove('open');
  });
  document.getElementById('tip-modal-close')?.addEventListener('click', () => {
    wrap.classList.remove('open');
  });
}

window.openTipModal = () => {
  document.getElementById('tip-modal-backdrop')?.classList.add('open');
};

window.shareCurrentTool = async (btnEl) => {
  const shareData = { title: document.title, url: window.location.href };
  if (navigator.share) {
    try { await navigator.share(shareData); return; } catch {}
  }
  await navigator.clipboard.writeText(window.location.href);
  if (btnEl) {
    const orig = btnEl.textContent;
    btnEl.textContent = '✓ Link Copied';
    setTimeout(() => { btnEl.textContent = orig; }, 1800);
  }
};

renderHeader();
renderFooter();
injectTipModal();