let allExams = [];
let activeCategory = 'All';

const els = {
  pills: document.getElementById('category-pills'),
  search: document.getElementById('vacancy-search'),
  list: document.getElementById('vacancy-list'),
  updated: document.getElementById('last-updated')
};

async function init() {
  try {
    const res = await fetch('/data/exams.json');
    if (!res.ok) throw new Error('no exams.json');
    const data = await res.json();
    allExams = data.exams || [];
    if (els.updated && data.generated_at) {
      els.updated.textContent = `Last synced: ${new Date(data.generated_at).toLocaleString('en-IN')} • ${allExams.length} notices`;
    }
  } catch {
    const res = await fetch('/data/vacancies.json');
    allExams = await res.json();
  }

  renderCategoryPills();
  renderList();
  els.search.addEventListener('input', renderList);
}

function renderCategoryPills() {
  const categories = ['All', ...new Set(allExams.map(v => v.category).filter(Boolean))];
  els.pills.innerHTML = categories.map(cat => `
    <button type="button" class="filter-pill ${cat === activeCategory ? 'active' : ''}" data-cat="${cat}">${cat}</button>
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
  if (!dateStr) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return isNaN(target) ? null : Math.ceil((target - today) / 86400000);
}

function renderList() {
  const query = els.search.value.trim().toLowerCase();
  const filtered = allExams.filter(v => {
    const matchCat = activeCategory === 'All' || v.category === activeCategory;
    const hay = `${v.title} ${v.org} ${v.category} ${v.advt_no || ''}`.toLowerCase();
    return matchCat && (!query || hay.includes(query));
  });

  if (!filtered.length) {
    els.list.innerHTML = `<p style="color:var(--text-muted);">No matching notifications found.</p>`;
    return;
  }

  els.list.innerHTML = filtered.map((v, idx) => {
    const days = daysRemaining(v.last_date);
    let badgeHtml = '';
    if (days !== null) {
      const cls = days <= 10 ? 'deadline-badge deadline-urgent' : 'deadline-badge';
      const txt = days < 0 ? 'Closed' : days === 0 ? 'Closes Today' : `${days}d left (${v.last_date})`;
      badgeHtml = `<span class="${cls}">${txt}</span>`;
    } else if (v.published_date) {
      badgeHtml = `<span class="deadline-badge">Posted ${v.published_date}</span>`;
    }

    const links = v.links || { official_site: v.official_url };
    const preset = v.form_kit_preset !== undefined ? v.form_kit_preset : v.preset_id;
    const kitHref = preset ? `/exam-kit/?preset=${encodeURIComponent(preset)}` : `/exam-kit/`;

    const actionChips = [];
    if (links.notification) actionChips.push(`<a class="btn" href="${links.notification}" target="_blank" rel="noopener">📄 Notice</a>`);
    if (links.apply) actionChips.push(`<a class="btn" href="${links.apply}" target="_blank" rel="noopener">Apply ↗</a>`);
    if (links.admit_card) actionChips.push(`<a class="btn" href="${links.admit_card}" target="_blank" rel="noopener">🎫 Admit Card</a>`);
    if (links.result) actionChips.push(`<a class="btn" href="${links.result}" target="_blank" rel="noopener">🏆 Result</a>`);
    if (links.corrigendums?.length) actionChips.push(`<a class="btn" href="${links.corrigendums[0].url}" target="_blank" rel="noopener">⚠ Corrigendum (${links.corrigendums.length})</a>`);
    if (!actionChips.length && links.official_site) actionChips.push(`<a class="btn" href="${links.official_site}" target="_blank" rel="noopener">Official Site ↗</a>`);

    return `
      <article class="vac-card" id="${v.id}">
        <div class="vac-main">
          <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
            <span class="card-tag">${v.category}</span>
            ${v.advt_no ? `<span style="font-size:0.76rem; color:var(--text-muted); font-family:var(--font-mono);">Advt: ${v.advt_no}</span>` : ''}
            ${badgeHtml}
          </div>
          <h2 class="vac-title">${v.title}</h2>
          <div class="vac-meta"><span>${v.org}</span></div>
          <div style="display:flex; flex-wrap:wrap; gap:0.45rem; margin-top:0.75rem;">
            ${actionChips.join('')}
          </div>
        </div>
        <div class="vac-actions">
          <div class="share-wrap">
            <button class="btn share-toggle-btn" type="button" data-idx="${idx}">↗ Share</button>
            <div class="share-menu" id="share-menu-${idx}">
              <button class="share-item" type="button" data-act="copy" data-idx="${idx}">🔗 Copy link</button>
              <a class="share-item" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${v.title} — https://atrangilabs.com/vacancies/#${v.id}`)}">💬 WhatsApp</a>
              <a class="share-item" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(v.title)}&url=${encodeURIComponent(`https://atrangilabs.com/vacancies/#${v.id}`)}">𝕏 Post on X</a>
              <a class="share-item" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(`https://atrangilabs.com/vacancies/#${v.id}`)}&text=${encodeURIComponent(v.title)}">✈️ Telegram</a>
              <a class="share-item" target="_blank" rel="noopener" href="https://www.reddit.com/submit?url=${encodeURIComponent(`https://atrangilabs.com/vacancies/#${v.id}`)}&title=${encodeURIComponent(v.title)}">🟠 Reddit</a>
              <a class="share-item" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://atrangilabs.com/vacancies/#${v.id}`)}">💼 LinkedIn</a>
              <hr style="border:none; border-top:1px solid var(--border); margin:0.25rem 0;" />
              <button class="share-item" type="button" data-act="png" data-idx="${idx}"><strong>🖼️ Download Card (4:5)</strong></button>
            </div>
          </div>
          <a class="btn btn-primary" href="${kitHref}">Prepare Form Kit →</a>
        </div>
      </article>
    `;
  }).join('');

  els.list.querySelectorAll('.share-toggle-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const menu = document.getElementById(`share-menu-${btn.dataset.idx}`);
      document.querySelectorAll('.share-menu.open').forEach(m => { if (m !== menu) m.classList.remove('open'); });
      menu.classList.toggle('open');
    });
  });

  els.list.querySelectorAll('[data-act="copy"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ex = filtered[Number(btn.dataset.idx)];
      await navigator.clipboard.writeText(`https://atrangilabs.com/vacancies/#${ex.id}`);
      btn.textContent = '✓ Link Copied';
      setTimeout(() => { btn.textContent = '🔗 Copy link'; }, 1500);
    });
  });

  els.list.querySelectorAll('[data-act="png"]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.share-menu.open').forEach(m => m.classList.remove('open'));
      generateShareCard(filtered[Number(btn.dataset.idx)]);
    });
  });

}

// 4:5 (1080x1350) Parchment Share Card Generator
async function generateShareCard(exam) {
  const W = 1080, H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Parchment background & dark frame
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1c2026';
  ctx.lineWidth = 14;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header Brand
  try {
    const logo = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej;
      i.src = '/assets/img/atrangilabs-logo.png';
    });
    ctx.drawImage(logo, 84, 84, 72, 72);
  } catch {}

  ctx.fillStyle = '#0f4c5c';
  ctx.font = '800 42px system-ui, sans-serif';
  ctx.fillText('ATRANGILABS • EXAM WATCH', 176, 122);
  ctx.fillStyle = '#555c68';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Official government exam alerts & free form tools', 176, 156);

  ctx.strokeStyle = '#d4cbb8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(84, 195); ctx.lineTo(W - 84, 195); ctx.stroke();

  // Category tag
  ctx.fillStyle = '#991b1b';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(`${(exam.category || 'EXAM').toUpperCase()}${exam.advt_no ? `  •  ADVT: ${exam.advt_no}` : ''}`, 84, 260);

  // Wrapped Title
  ctx.fillStyle = '#111827';
  ctx.font = '800 54px Georgia, serif';
  let y = wrapText(ctx, exam.title, 84, 340, W - 168, 68, 5);

  // Details Box
  y += 45;
  ctx.fillStyle = '#fbf8f2';
  ctx.strokeStyle = '#ddd5c5';
  ctx.lineWidth = 2;
  ctx.fillRect(84, y, W - 168, 280);
  ctx.strokeRect(84, y, W - 168, 280);

  ctx.fillStyle = '#555c68';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('ORGANIZATION', 120, y + 58);
  ctx.fillStyle = '#111827';
  ctx.font = '600 32px system-ui, sans-serif';
  wrapText(ctx, exam.org || 'Official Recruitment Board', 120, y + 102, W - 240, 40, 2);

  const dateLine = exam.last_date ? `Last Date: ${exam.last_date}` : (exam.published_date ? `Published: ${exam.published_date}` : 'Check official portal for dates');
  ctx.fillStyle = '#0f4c5c';
  ctx.font = '700 32px system-ui, sans-serif';
  ctx.fillText(dateLine, 120, y + 230);

  // Footer
  ctx.strokeStyle = '#d4cbb8';
  ctx.beginPath(); ctx.moveTo(84, H - 150); ctx.lineTo(W - 84, H - 150); ctx.stroke();
  ctx.fillStyle = '#0f4c5c';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('atrangilabs.com/vacancies', 84, H - 92);
  ctx.fillStyle = '#555c68';
  ctx.font = '500 26px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Resize Photo & PDFs Free →', W - 84, H - 92);

  canvas.toBlob(async blob => {
    const fname = `AtrangiLabs_${(exam.id || 'exam').slice(0, 30)}.png`;
    const file = new File([blob], fname, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch {}
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(/\s+/);
  let line = '', count = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = words[i]; y += lineH; count++;
      if (count >= maxLines - 1) {
        ctx.fillText(line + (i < words.length - 1 ? '...' : ''), x, y);
        return y;
      }
    } else { line = test; }
  }
  if (line) ctx.fillText(line, x, y);
  return y;
}

document.addEventListener('click', () => {
    document.querySelectorAll('.share-menu.open').forEach(m => m.classList.remove('open'));
  });
  
init();