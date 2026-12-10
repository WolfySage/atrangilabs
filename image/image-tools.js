import { runSequentialQueue } from '/assets/js/queue-engine.js';
import { processExamImage } from '/assets/js/image-engine.js';

let outputs = [];
const extMap = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };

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

document.getElementById('img-run-btn').addEventListener('click', async () => {
  const files = Array.from(document.getElementById('img-files').files);
  const format = document.getElementById('img-format').value;
  const width = document.getElementById('img-w').value;
  const height = document.getElementById('img-h').value;
  const maxKB = document.getElementById('img-maxkb').value || 200;
  const status = document.getElementById('img-status');
  const resultsEl = document.getElementById('img-results');
  const zipBtn = document.getElementById('img-zip-btn');

  if (!files.length) {
    status.textContent = 'Select at least one image first.';
    return;
  }

  resultsEl.innerHTML = '';
  zipBtn.style.display = 'none';

  const tasks = files.map(file => {
    const base = file.name.replace(/\.[^.]+$/, '');
    return { file, outputName: `${base}.${extMap[format]}` };
  });

  outputs = await runSequentialQueue(
    tasks,
    async task => {
      const res = await processExamImage(task.file, { width, height, minKB: 0, maxKB, format });
      return { outputName: task.outputName, ...res };
    },
    ({ completed, total, currentLabel }) => {
      status.textContent = `Processing ${Math.min(completed + 1, total)} of ${total}: ${currentLabel}`;
    }
  );

  status.textContent = `Completed ${outputs.filter(o => o.ok).length} of ${outputs.length} image(s).`;
  if (outputs.filter(o => o.ok).length > 1) zipBtn.style.display = 'inline-block';

  resultsEl.innerHTML = outputs.map((o, i) => o.ok ? `
    <div class="res-item">
      <span><strong>${o.outputName}</strong> — ${o.width}×${o.height} px • ${o.sizeKB} KB</span>
      <button class="btn" data-idx="${i}" type="button">Download</button>
    </div>
  ` : `<div class="res-item" style="color:var(--danger);">${o.outputName}: ${o.error}</div>`).join('');

  resultsEl.querySelectorAll('[data-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = outputs[Number(btn.dataset.idx)];
      downloadBlob(item.blob, item.outputName);
    });
  });
});

document.getElementById('img-zip-btn').addEventListener('click', async () => {
  const zip = new window.JSZip();
  outputs.filter(o => o.ok).forEach(o => zip.file(o.outputName, o.blob));
  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, 'AtrangiLabs_Images.zip');
});