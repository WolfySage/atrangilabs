import { processExamDocument } from '/assets/js/pdf-engine.js';

let mergeQueue = [];
const mergeInput = document.getElementById('merge-files');
const mergeListEl = document.getElementById('merge-file-list');

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderMergeList() {
  if (!mergeQueue.length) { mergeListEl.innerHTML = ''; return; }
  mergeListEl.innerHTML = mergeQueue.map((file, idx) => `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.35rem 0.6rem; background:var(--surface-alt); border:1px solid var(--border); border-radius:6px; font-size:0.82rem;">
      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
        <strong>${idx + 1}.</strong> ${file.name} <span style="color:var(--text-muted);">(${(file.size / 1024).toFixed(0)} KB)</span>
      </span>
      <button type="button" data-rm="${idx}" style="background:none; border:none; color:var(--danger); cursor:pointer; font-weight:700;">✕</button>
    </div>
  `).join('');

  mergeListEl.querySelectorAll('[data-rm]').forEach(btn => {
    btn.addEventListener('click', () => {
      mergeQueue.splice(Number(btn.dataset.rm), 1);
      renderMergeList();
    });
  });
}

mergeInput.addEventListener('change', () => {
  mergeQueue.push(...Array.from(mergeInput.files));
  mergeInput.value = '';
  renderMergeList();
});

document.getElementById('merge-btn').addEventListener('click', async () => {
  const maxKB = document.getElementById('merge-maxkb').value;
  const status = document.getElementById('merge-status');
  if (!mergeQueue.length) { status.textContent = 'Please select at least one PDF or image.'; return; }

  status.textContent = `Processing & compressing ${mergeQueue.length} file(s)...`;
  try {
    const res = await processExamDocument(mergeQueue, { maxKB });
    downloadBlob(res.blob, 'AtrangiLabs_Merged.pdf');
    status.textContent = `Done! Downloaded AtrangiLabs_Merged.pdf (${res.sizeKB} KB).`;
  } catch (err) {
    status.textContent = `Error: ${err.message}`;
  }
});

function parsePageRanges(rangeStr, totalPages) {
  const indices = new Set();
  rangeStr.split(',').map(s => s.trim()).filter(Boolean).forEach(part => {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(n => parseInt(n.trim(), 10));
      if (!isNaN(start) && !isNaN(end)) {
        for (let p = Math.max(1, start); p <= Math.min(totalPages, end); p++) indices.add(p - 1);
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) indices.add(p - 1);
    }
  });
  return Array.from(indices).sort((a, b) => a - b);
}

document.getElementById('split-btn').addEventListener('click', async () => {
  const file = document.getElementById('split-file').files[0];
  const rangeStr = document.getElementById('split-range').value.trim();
  const status = document.getElementById('split-status');
  if (!file || !rangeStr) { status.textContent = 'Please select a PDF and enter a page range (e.g. 1-2, 4).'; return; }

  status.textContent = 'Extracting pages...';
  try {
    const { PDFDocument } = window.PDFLib;
    const srcPdf = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
    const total = srcPdf.getPageCount();
    const indices = parsePageRanges(rangeStr, total);
    if (!indices.length) { status.textContent = `No valid pages found. This PDF has ${total} page(s).`; return; }

    const outPdf = await PDFDocument.create();
    const copied = await outPdf.copyPages(srcPdf, indices);
    copied.forEach(p => outPdf.addPage(p));
    const bytes = await outPdf.save({ useObjectStreams: true });
    const blob = new Blob([bytes], { type: 'application/pdf' });
    downloadBlob(blob, 'AtrangiLabs_Extracted.pdf');
    status.textContent = `Extracted ${indices.length} page(s) (${(blob.size / 1024).toFixed(1)} KB).`;
  } catch (err) {
    status.textContent = `Error: ${err.message}`;
  }
});