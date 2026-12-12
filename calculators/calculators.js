// --- 1. Hydrate Age Calculator from VacancyBrief URL params ---
const cutoffInput = document.getElementById('cutoff-input');
const todayISO = new Date().toISOString().split('T')[0];

const params = new URLSearchParams(window.location.search);
cutoffInput.value = params.get('cutoff') || todayISO;
if (params.get('min')) document.getElementById('min-age').value = params.get('min');
if (params.get('max')) document.getElementById('max-age').value = params.get('max');
if (params.get('exam')) {
  document.getElementById('age-context-note').textContent = `Pre-loaded rules for: ${params.get('exam')}`;
}

document.querySelectorAll('.cutoff-quick').forEach(btn => {
  btn.addEventListener('click', () => {
    cutoffInput.value = btn.dataset.date === 'today' ? todayISO : btn.dataset.date;
  });
});

// --- 2. Calendar-Exact Age Calculation ---
function calculateExactAge(dobStr, cutoffStr) {
  const dob = new Date(dobStr + 'T00:00:00');
  const cutoff = new Date(cutoffStr + 'T00:00:00');
  if (isNaN(dob) || isNaN(cutoff) || dob > cutoff) return null;

  let years = cutoff.getFullYear() - dob.getFullYear();
  let months = cutoff.getMonth() - dob.getMonth();
  let days = cutoff.getDate() - dob.getDate();

  if (days < 0) {
    months -= 1;
    // Days in the previous month relative to cutoff
    const prevMonthDays = new Date(cutoff.getFullYear(), cutoff.getMonth(), 0).getDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, days };
}

document.getElementById('calc-age-btn').addEventListener('click', () => {
  const dob = document.getElementById('dob-input').value;
  const cutoff = document.getElementById('cutoff-input').value;
  const minAge = Number(document.getElementById('min-age').value) || 0;
  const maxAgeBase = Number(document.getElementById('max-age').value) || 100;
  const relax = Number(document.getElementById('category-select').value) || 0;
  const effectiveMax = maxAgeBase + relax;

  const box = document.getElementById('age-result');
  const age = calculateExactAge(dob, cutoff);

  if (!age) {
    box.innerHTML = `<span style="color:var(--danger);">Please enter a valid Date of Birth earlier than the cutoff date.</span>`;
    box.classList.add('show');
    return;
  }

  // Strictly eligible if age >= minAge and strictly under effectiveMax (or exact max with 0m 0d)
  const meetsMin = age.years >= minAge;
  const withinMax = age.years < effectiveMax || (age.years === effectiveMax && age.months === 0 && age.days === 0);
  const eligible = meetsMin && withinMax;

  const badge = eligible
    ? `<span class="status-pill status-ok">✓ Eligible (Limit: ${minAge}–${effectiveMax} yrs)</span>`
    : `<span class="status-pill status-no">✕ Not Eligible (Limit: ${minAge}–${effectiveMax} yrs)</span>`;

  box.innerHTML = `
    <div class="result-big">${age.years} Years, ${age.months} Months, ${age.days} Days</div>
    <div style="font-size:0.86rem; color:var(--text-muted);">Calculated as of <strong>${cutoff}</strong> (includes +${relax} yrs relaxation).</div>
    ${badge}
  `;
  box.classList.add('show');
});

// --- 3. CGPA to Percentage Converter ---
const boardSelect = document.getElementById('board-select');
const customWrap = document.getElementById('custom-mult-wrap');

boardSelect.addEventListener('change', () => {
  customWrap.style.display = boardSelect.value === 'custom' ? 'flex' : 'none';
});

document.getElementById('calc-cgpa-btn').addEventListener('click', () => {
  const cgpa = parseFloat(document.getElementById('cgpa-input').value);
  const board = boardSelect.value;
  const box = document.getElementById('cgpa-result');

  if (isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
    box.innerHTML = `<span style="color:var(--danger);">Enter a valid CGPA between 0 and 10.</span>`;
    box.classList.add('show');
    return;
  }

  let pct = 0;
  let formulaLabel = '';

  switch (board) {
    case 'cbse':
      pct = cgpa * 9.5;
      formulaLabel = `${cgpa} × 9.5`;
      break;
    case 'du_nep':
      pct = cgpa * 10;
      formulaLabel = `${cgpa} × 10`;
      break;
    case 'aicte':
      pct = (cgpa - 0.75) * 10;
      formulaLabel = `(${cgpa} − 0.75) × 10`;
      break;
    case 'mumbai':
      pct = 7.1 * cgpa + 11;
      formulaLabel = `(7.1 × ${cgpa}) + 11`;
      break;
    case 'gtu':
      pct = (cgpa - 0.5) * 10;
      formulaLabel = `(${cgpa} − 0.5) × 10`;
      break;
    case 'custom': {
      const m = parseFloat(document.getElementById('custom-mult').value) || 9.5;
      pct = cgpa * m;
      formulaLabel = `${cgpa} × ${m}`;
      break;
    }
  }

  pct = Math.max(0, Math.min(100, pct));

  box.innerHTML = `
    <div class="result-big">${pct.toFixed(2)}%</div>
    <div style="font-size:0.86rem; color:var(--text-muted);">Formula applied: <code>${formulaLabel}</code></div>
  `;
  box.classList.add('show');
});