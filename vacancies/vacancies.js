let allVacancies = [];
let activeCategory = 'All';

const els = {
  pills: document.getElementById('category-pills'),
  search: document.getElementById('vacancy-search'),
  list: document.getElementById('vacancy-list')
};

async function init() {
  const res = await fetch('/data/vacancies.json');
  allVacancies = await res.json();

  // Sort by soonest deadline first
  allVacancies.sort((a, b) => new Date(a.last_date) - new Date(b.last_date));

  renderCategoryPills();
  renderList();

  els.search.addEventListener('input', renderList);
}

function renderCategoryPills() {
  const categories = ['All', ...new Set(allVacancies.map(v => v.category))];
  els.pills.innerHTML = categories.map(cat => `
    <button type="button" class="filter-pill ${cat === activeCategory ? 'active' : ''}" data-cat="${cat}">
      ${cat}
    </button>
  `).join('');

  els.pills.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      els.pills.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderList();
    });
  });
}

function daysRemaining(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

function renderList() {
  const query = els.search.value.trim().toLowerCase();

  const filtered = allVacancies.filter(v => {
    const matchCat = activeCategory === 'All' || v.category === activeCategory;
    const hay = `${v.title} ${v.org} ${v.category} ${v.qualification}`.toLowerCase();
    return matchCat && (!query || hay.includes(query));
  });

  if (!filtered.length) {
    els.list.innerHTML = `<p style="color:var(--text-muted);">No matching notifications found.</p>`;
    return;
  }

  els.list.innerHTML = filtered.map(v => {
    const days = daysRemaining(v.last_date);
    const badgeClass = days <= 10 ? 'deadline-badge deadline-urgent' : 'deadline-badge';
    const badgeText = days < 0 ? 'Closed' : days === 0 ? 'Closes Today' : `${days} days left (${v.last_date})`;

    const ageHref = `/calculators/?cutoff=${encodeURIComponent(v.age_cutoff)}&min=${v.min_age}&max=${v.max_age}&exam=${encodeURIComponent(v.title)}`;
    const kitHref = `/exam-kit/?preset=${encodeURIComponent(v.preset_id)}`;

    return `
      <article class="vac-card">
        <div class="vac-main">
          <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
            <span class="card-tag">${v.category}</span>
            <span class="${badgeClass}">${badgeText}</span>
          </div>
          <h2 class="vac-title">${v.title}</h2>
          <div class="vac-meta">
            <span><strong>Org:</strong> ${v.org}</span>
            <span><strong>Posts:</strong> ${v.vacancies}</span>
            <span><strong>Eligibility:</strong> ${v.qualification}</span>
            <span><strong>Age:</strong> ${v.min_age}–${v.max_age} yrs (UR)</span>
          </div>
        </div>
        <div class="vac-actions">
          <a class="btn" href="${v.official_url}" target="_blank" rel="noopener">Official Site ↗</a>
          <a class="btn" href="${ageHref}">Check Age</a>
          <a class="btn btn-primary" href="${kitHref}">Prepare Form Kit →</a>
        </div>
      </article>
    `;
  }).join('');
}

init();