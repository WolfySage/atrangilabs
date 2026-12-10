import { runSequentialQueue } from '/assets/js/queue-engine.js';
import { processExamImage } from '/assets/js/image-engine.js';
import { processExamDocument } from '/assets/js/pdf-engine.js';

let SPECS = null;
let processedResults = [];
let rowCounter = 0;

const els = {
  globalPreset: document.getElementById('global-preset'),
  imageRows: document.getElementById('image-rows'),
  docRows: document.getElementById('doc-rows'),
  progressBox: document.getElementById('progress-box'),
  resultsContainer: document.getElementById('results-container'),
  downloadZipBtn: document.getElementById('download-zip-btn'),
  downloadIndivBtn: document.getElementById('download-all-indiv-btn'),
};

async function init() {
  const res = await fetch('/data/exam-specs.json');
  SPECS = await res.json();

  // Populate global exam preset selector
  Object.entries(SPECS.presets).forEach(([id, preset]) => {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = preset.label;
    els.globalPreset.appendChild(opt);
  });

  // Check URL for ?preset=ssc_cgl (VacancyBrief bridge)
  const urlPreset = new URLSearchParams(window.location.search).get('preset');
  if (urlPreset && SPECS.presets[urlPreset]) {
    els.globalPreset.value = urlPreset;
    applyGlobalPreset(urlPreset);
  } else {
    addImageRow({ role: 'photo', width: 350, height: 450, minKB: 20, maxKB: 50 });
    addDocRow({ role: '10th_marksheet', maxKB: 200 });
  }

  bindEvents();
}

function bindEvents() {
  els.globalPreset.addEventListener('change', e => {
    if (e.target.value) applyGlobalPreset(e.target.value);
  });

  document.getElementById('add-image-row').addEventListener('click', () => addImageRow());
  document.getElementById('add-doc-row').addEventListener('click', () => addDocRow());

  document.querySelectorAll('[data-step], [data-goto]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.step || btn.dataset.goto;
      switchStep(Number(target));
    });
  });

  document.getElementById('process-all-btn').addEventListener('click', handleProcessAll);
  els.downloadZipBtn.addEventListener('click', handleDownloadZip);
  els.downloadIndivBtn.addEventListener('click', handleDownloadIndividually);
}

function switchStep(stepNum) {
  document.querySelectorAll('.step-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.step-pill').forEach(p => p.classList.remove('active'));
  document.getElementById(`step-${stepNum}`)?.classList.add('active');
  document.querySelector(`.step-pill[data-step="${stepNum}"]`)?.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function applyGlobalPreset(presetId) {
  const preset = SPECS.presets[presetId];
  if (!preset) return;

  els.imageRows.innerHTML = '';
  els.docRows.innerHTML = '';

  const imgRoles = preset.default_rows?.images || ['photo', 'signature_en'];
  imgRoles.forEach(role => {
    const spec = preset.images[role] || preset.images.photo || {};
    addImageRow({
      role,
      presetId,
      width: spec.width || 350,
      height: spec.height || 450,
      minKB: spec.minKB || 10,
      maxKB: spec.maxKB || 50
    });
  });

  const docRoles = preset.default_rows?.docs || ['10th_marksheet'];
  const docSpec = preset.docs?.default || { maxKB: 250 };
  docRoles.forEach(role => {
    addDocRow({ role, maxKB: docSpec.maxKB || 250 });
  });
}

function addImageRow(defaults = {}) {
  const id = ++rowCounter;
  const filenameOpts = SPECS.filename_options.images
    .map(o => `<option value="${o.value}" ${o.value === defaults.role ? 'selected' : ''}>${o.label}</option>`)
    .join('');

  const card = document.createElement('div');
  card.className = 'row-card image-row';
  card.dataset.rowId = id;
  card.innerHTML = `
    <div class="row-grid">
      <div class="field">
        <label>1. Upload Image</label>
        <input type="file" class="row-file" accept="image/*" />
      </div>
      <div class="field">
        <label>2. Dimensions (px) & Size (KB)</label>
        <div class="mini-grid">
          <input type="number" class="row-w" placeholder="W px" value="${defaults.width || 350}" title="Width (px)" />
          <input type="number" class="row-h" placeholder="H px" value="${defaults.height || 450}" title="Height (px)" />
          <input type="number" class="row-minkb" placeholder="Min KB" value="${defaults.minKB || 10}" title="Min KB" />
          <input type="number" class="row-maxkb" placeholder="Max KB" value="${defaults.maxKB || 50}" title="Max KB" />
        </div>
      </div>
      <div class="field">
        <label>3. Output Filename</label>
        <select class="row-name-select">${filenameOpts}</select>
        <input type="text" class="row-custom-name" placeholder="custom_name" style="display:none; margin-top:0.35rem;" />
      </div>
      <button type="button" class="btn btn-danger remove-row" title="Remove row">✕</button>
    </div>
    <div class="row-extras">
      <label style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
        <input type="checkbox" class="row-clean-sig" ${String(defaults.role).includes('signature') ? 'checked' : ''} />
        Clean Signature (Whiten Paper)
      </label>
      <div style="display:flex; align-items:center; gap:0.4rem; flex:1; min-width:220px;">
        <span style="color:var(--text-muted);">Name/Date Stamp (optional):</span>
        <input type="text" class="row-stamp" placeholder="e.g. R. SHARMA | 10-12-2026" style="flex:1; padding:0.3rem 0.5rem; border:1px solid var(--border); border-radius:4px; background:var(--bg); color:var(--text);" />
      </div>
    </div>
  `;

  const nameSelect = card.querySelector('.row-name-select');
  const customInput = card.querySelector('.row-custom-name');
  nameSelect.addEventListener('change', () => {
    customInput.style.display = nameSelect.value === 'custom' ? 'block' : 'none';
  });
  card.querySelector('.remove-row').addEventListener('click', () => card.remove());

  els.imageRows.appendChild(card);
}

function addDocRow(defaults = {}) {
  const id = ++rowCounter;
  const filenameOpts = SPECS.filename_options.docs
    .map(o => `<option value="${o.value}" ${o.value === defaults.role ? 'selected' : ''}>${o.label}</option>`)
    .join('');

  const card = document.createElement('div');
  card.className = 'row-card doc-row';
  card.dataset.rowId = id;
  card.innerHTML = `
    <div class="row-grid">
      <div class="field">
        <label>1. Upload PDF or Multiple Images</label>
        <input type="file" class="row-file" accept=".pdf,image/*" multiple />
      </div>
      <div class="field">
        <label>2. Target Max Size (KB)</label>
        <input type="number" class="row-maxkb" value="${defaults.maxKB || 250}" />
      </div>
      <div class="field">
        <label>3. Output Filename (.pdf)</label>
        <select class="row-name-select">${filenameOpts}</select>
        <input type="text" class="row-custom-name" placeholder="custom_doc_name" style="display:none; margin-top:0.35rem;" />
      </div>
      <button type="button" class="btn btn-danger remove-row" title="Remove row">✕</button>
    </div>
  `;

  const nameSelect = card.querySelector('.row-name-select');
  const customInput = card.querySelector('.row-custom-name');
  nameSelect.addEventListener('change', () => {
    customInput.style.display = nameSelect.value === 'custom' ? 'block' : 'none';
  });
  card.querySelector('.remove-row').addEventListener('click', () => card.remove());

  els.docRows.appendChild(card);
}

function getCleanName(row, ext) {
  const sel = row.querySelector('.row-name-select').value;
  const raw = sel === 'custom' ? (row.querySelector('.row-custom-name').value.trim() || 'file') : sel;
  const safe = raw.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${safe}.${ext}`;
}

async function handleProcessAll() {
  const tasks = [];

  document.querySelectorAll('.image-row').forEach(row => {
    const file = row.querySelector('.row-file').files[0];
    if (!file) return;
    tasks.push({
      kind: 'image',
      file,
      outputName: getCleanName(row, 'jpg'),
      options: {
        width: row.querySelector('.row-w').value,
        height: row.querySelector('.row-h').value,
        minKB: row.querySelector('.row-minkb').value,
        maxKB: row.querySelector('.row-maxkb').value,
        cleanSignature: row.querySelector('.row-clean-sig').checked,
        stampText: row.querySelector('.row-stamp').value
      }
    });
  });

  document.querySelectorAll('.doc-row').forEach(row => {
    const files = row.querySelector('.row-file').files;
    if (!files || !files.length) return;
    tasks.push({
      kind: 'doc',
      files,
      outputName: getCleanName(row, 'pdf'),
      options: {
        maxKB: row.querySelector('.row-maxkb').value
      }
    });
  });

  switchStep(3);

  if (!tasks.length) {
    els.resultsContainer.innerHTML = `<p style="color:var(--text-muted);">No files uploaded yet. Go back to Step 1 or Step 2 and attach at least one file.</p>`;
    els.downloadZipBtn.disabled = true;
    els.downloadIndivBtn.disabled = true;
    return;
  }

  els.progressBox.style.display = 'block';
  els.resultsContainer.innerHTML = '';
  els.downloadZipBtn.disabled = true;
  els.downloadIndivBtn.disabled = true;

  processedResults = await runSequentialQueue(
    tasks,
    async task => {
      if (task.kind === 'image') {
        const res = await processExamImage(task.file, task.options);
        return { outputName: task.outputName, ...res };
      } else {
        const res = await processExamDocument(task.files, task.options);
        return { outputName: task.outputName, ...res };
      }
    },
    ({ completed, total, currentLabel }) => {
      els.progressBox.textContent = `Processing ${Math.min(completed + 1, total)} of ${total}: ${currentLabel}...`;
    }
  );

  els.progressBox.style.display = 'none';
  renderResults();
}

function renderResults() {
  const validCount = processedResults.filter(r => r.ok).length;
  els.downloadZipBtn.disabled = validCount === 0;
  els.downloadIndivBtn.disabled = validCount === 0;

  const rowsHtml = processedResults.map((r, idx) => {
    if (!r.ok) {
      return `<tr><td>${r.outputName}</td><td colspan="3" style="color:var(--danger);">Error: ${r.error}</td></tr>`;
    }
    const dims = r.width ? `${r.width} × ${r.height} px` : 'PDF Document';
    const status = r.meetsSpec
      ? `<span class="badge-ok">✓ Ready</span>`
      : `<span class="badge-warn">⚠ Slightly over limit</span>`;

    return `
      <tr>
        <td><strong>${r.outputName}</strong></td>
        <td>${r.sizeKB} KB</td>
        <td>${dims}</td>
        <td>${status}</td>
        <td><button class="btn" data-dl="${idx}" type="button">Download</button></td>
      </tr>
    `;
  }).join('');

  els.resultsContainer.innerHTML = `
    <table class="results-table">
      <thead>
        <tr><th>Filename</th><th>Final Size</th><th>Format</th><th>Status</th><th>Action</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;

  els.resultsContainer.querySelectorAll('[data-dl]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = processedResults[Number(btn.dataset.dl)];
      triggerDownload(item.blob, item.outputName);
    });
  });
}

async function handleDownloadZip() {
  const zip = new window.JSZip();
  processedResults.filter(r => r.ok).forEach(r => {
    zip.file(r.outputName, r.blob);
  });

  const presetName = els.globalPreset.value || 'Exam';
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `AtrangiLabs_${presetName}_Kit.zip`);
}

async function handleDownloadIndividually() {
  const valid = processedResults.filter(r => r.ok);
  for (const item of valid) {
    triggerDownload(item.blob, item.outputName);
    await new Promise(r => setTimeout(r, 250)); // Prevents browser popup/download throttling
  }
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

init();