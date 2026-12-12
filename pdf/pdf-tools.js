import { processExamDocument } from '/assets/js/pdf-engine.js';

function renderResult(panelEl, blob, filename, note = '') {
  const sizeKB = (blob.size / 1024).toFixed(1);
  const url = URL.createObjectURL(blob);
  const file = new File([blob], filename, { type: 'application/pdf' });
  const canShare = navigator.canShare && navigator.canShare({ files: [file] });

  panelEl.classList.add('show');
  panelEl.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
      <div><strong>${filename}</strong> <span style="color:var(--text-muted);">(${sizeKB} KB)</span>${note ? `<div style="font-size:0.8rem; color:var(--warning);">${note}</div>` : ''}</div>
      <div style="display:flex; gap:0.4rem;">
        ${canShare ? `<button type="button" class="btn-icon send-file-btn">📤 Send</button>` : ''}
        <a class="btn-primary" href="${url}" download="${filename}" style="width:auto; padding:0.4rem 0.8rem; text-decoration:none; font-size:0.84rem;">⬇ Download</a>
      </div>
    </div>
    <div style="margin-top:0.65rem; padding-top:0.55rem; border-top:1px dashed var(--border); display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.5rem; font-size:0.8rem;">
      <button type="button" class="btn-icon" onclick="window.openTipModal()" style="font-size:0.78rem; padding:0.25rem 0.55rem;">☕ Saved you time? Buy a chai</button>
      <button type="button" class="btn-icon" onclick="window.shareCurrentTool(this)" style="font-size:0.78rem; padding:0.25rem 0.55rem;">🔗 Share Tool</button>
    </div>
  `;

  panelEl.querySelector('.send-file-btn')?.addEventListener('click', async () => {
    try { await navigator.share({ files: [file] }); } catch {}
  });
}

function wireQueue(inputId, listId) {
  const queue = [];
  const input = document.getElementById(inputId);
  const listEl = document.getElementById(listId);

  function draw() {
    listEl.innerHTML = queue.map((f, i) => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.35rem 0.6rem; background:var(--surface-alt); border:1px solid var(--border); border-radius:6px; font-size:0.82rem;">
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>${i + 1}.</strong> ${f.name} (${(f.size / 1024).toFixed(0)} KB)</span>
        <button type="button" data-rm="${i}" style="background:none; border:none; color:var(--danger); cursor:pointer; font-weight:700;">✕</button>
      </div>
    `).join('');
    listEl.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { queue.splice(Number(b.dataset.rm), 1); draw(); }));
  }

  input.addEventListener('change', () => { queue.push(...Array.from(input.files)); input.value = ''; draw(); });
  return queue;
}

const imgQueue = wireQueue('img2pdf-files', 'img2pdf-list');
const mergeQueue = wireQueue('merge-files', 'merge-list');

// 1. Compress PDF
document.getElementById('comp-btn').addEventListener('click', async () => {
  const file = document.getElementById('comp-file').files[0];
  const resEl = document.getElementById('comp-result');
  if (!file) { resEl.classList.add('show'); resEl.textContent = 'Please select a PDF first.'; return; }

  resEl.classList.add('show'); resEl.textContent = 'Compressing pages...';
  try {
    const res = await processExamDocument([file], {
      minKB: document.getElementById('comp-minkb').value,
      maxKB: document.getElementById('comp-maxkb').value,
      grayscale: document.getElementById('comp-gray').checked
    });
    const warn = res.meetsSpec ? '' : 'Reached minimum readable compression floor for this page count. Try enabling Grayscale.';
    renderResult(resEl, res.blob, file.name.replace(/\.pdf$/i, '_compressed.pdf'), warn);
  } catch (e) { resEl.textContent = `Error: ${e.message}`; }
});

// 2. Images to PDF
document.getElementById('img2pdf-btn').addEventListener('click', async () => {
  const resEl = document.getElementById('img2pdf-result');
  if (!imgQueue.length) { resEl.classList.add('show'); resEl.textContent = 'Please select at least one image.'; return; }

  resEl.classList.add('show'); resEl.textContent = `Converting ${imgQueue.length} image(s)...`;
  try {
    const res = await processExamDocument(imgQueue, {
      minKB: document.getElementById('img2pdf-minkb').value,
      maxKB: document.getElementById('img2pdf-maxkb').value
    });
    renderResult(resEl, res.blob, 'AtrangiLabs_Images.pdf');
  } catch (e) { resEl.textContent = `Error: ${e.message}`; }
});

// 3. Merge PDFs (Lossless)
document.getElementById('merge-btn').addEventListener('click', async () => {
  const resEl = document.getElementById('merge-result');
  if (mergeQueue.length < 2) { resEl.classList.add('show'); resEl.textContent = 'Please select at least 2 PDFs to merge.'; return; }

  resEl.classList.add('show'); resEl.textContent = `Merging ${mergeQueue.length} PDFs...`;
  try {
    const res = await processExamDocument(mergeQueue, { losslessMerge: true });
    renderResult(resEl, res.blob, 'AtrangiLabs_Merged.pdf');
  } catch (e) { resEl.textContent = `Error: ${e.message}`; }
});

// 4. Split / Extract Pages
document.getElementById('split-btn').addEventListener('click', async () => {
  const file = document.getElementById('split-file').files[0];
  const rangeStr = document.getElementById('split-range').value.trim();
  const resEl = document.getElementById('split-result');
  if (!file || !rangeStr) { resEl.classList.add('show'); resEl.textContent = 'Select a PDF and enter pages (e.g. 1-2, 4).'; return; }

  resEl.classList.add('show'); resEl.textContent = 'Extracting pages...';
  try {
    const { PDFDocument } = window.PDFLib;
    const srcPdf = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
    const total = srcPdf.getPageCount();
    const indices = new Set();
    rangeStr.split(',').map(s => s.trim()).filter(Boolean).forEach(part => {
      if (part.includes('-')) {
        const [a, b] = part.split('-').map(n => parseInt(n.trim(), 10));
        if (!isNaN(a) && !isNaN(b)) for (let p = Math.max(1, a); p <= Math.min(total, b); p++) indices.add(p - 1);
      } else {
        const p = parseInt(part, 10);
        if (!isNaN(p) && p >= 1 && p <= total) indices.add(p - 1);
      }
    });
    const sorted = Array.from(indices).sort((a, b) => a - b);
    if (!sorted.length) { resEl.textContent = `No valid pages. This PDF has ${total} page(s).`; return; }

    const outPdf = await PDFDocument.create();
    (await outPdf.copyPages(srcPdf, sorted)).forEach(p => outPdf.addPage(p));
    const blob = new Blob([await outPdf.save({ useObjectStreams: true })], { type: 'application/pdf' });
    renderResult(resEl, blob, 'AtrangiLabs_Extracted.pdf');
  } catch (e) { resEl.textContent = `Error: ${e.message}`; }
});