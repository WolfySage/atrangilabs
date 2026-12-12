async function processImageFile(file, { mime, ext, width, height, minKB, maxKB }) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url;
  });
  URL.revokeObjectURL(url);

  let w = width || img.naturalWidth;
  let h = height || img.naturalHeight;
  if (width && !height) h = Math.round((img.naturalHeight / img.naturalWidth) * width);
  if (height && !width) w = Math.round((img.naturalWidth / img.naturalHeight) * height);

  const maxBytes = maxKB ? maxKB * 1024 : Infinity;
  let blob;

  for (let pass = 0; pass < 4; pass++) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h);

    if (mime === 'image/png') {
      blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      // PNG is lossless; if user left dimensions Auto and it exceeds maxKB, downscale dimensions
      if (blob.size <= maxBytes || width || height || Math.max(w, h) <= 160) break;
      w = Math.round(w * 0.72); h = Math.round(h * 0.72);
    } else {
      let low = 0.1, high = 0.95;
      blob = await new Promise(r => canvas.toBlob(r, mime, 0.85));
      if (blob.size > maxBytes) {
        for (let i = 0; i < 7; i++) {
          const mid = (low + high) / 2;
          const b = await new Promise(r => canvas.toBlob(r, mime, mid));
          if (b.size <= maxBytes) { blob = b; low = mid; } else { high = mid; }
        }
        if (blob.size > maxBytes) blob = await new Promise(r => canvas.toBlob(r, mime, low));
      }
      break;
    }
  }

  // Min-KB padding (for JPG/JPEG/WebP)
  const minBytes = minKB ? Math.ceil(minKB * 1024) : 0;
  if (minBytes > 0 && blob.size < minBytes) {
    const pad = new Uint8Array(minBytes - blob.size + 64);
    blob = new Blob([blob, pad], { type: mime });
  }

  const outName = file.name.replace(/\.[^.]+$/, '') + ext;
  return { blob, outName, w, h, sizeKB: (blob.size / 1024).toFixed(1) };
}

document.getElementById('img-convert-btn').addEventListener('click', async () => {
  const files = Array.from(document.getElementById('img-files').files);
  const status = document.getElementById('img-status');
  const results = document.getElementById('img-results');
  if (!files.length) { status.textContent = 'Please select at least one image.'; return; }

  const [mime, ext] = document.getElementById('img-format').value.split('|');
  const opts = {
    mime, ext,
    width: Number(document.getElementById('img-width').value) || 0,
    height: Number(document.getElementById('img-height').value) || 0,
    minKB: Number(document.getElementById('img-minkb')?.value) || 0,
    maxKB: Number(document.getElementById('img-maxkb').value) || 0
  };

  results.innerHTML = '';
  status.textContent = `Processing ${files.length} image(s)...`;

  for (const f of files) {
    const r = await processImageFile(f, opts);
    const url = URL.createObjectURL(r.blob);
    const fileObj = new File([r.blob], r.outName, { type: mime });
    const canShare = navigator.canShare && navigator.canShare({ files: [fileObj] });

    const row = document.createElement('div');
    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; padding:0.75rem; background:var(--surface-alt); border:1px solid var(--border); border-radius:6px; margin-top:0.6rem;';
    row.innerHTML = `
      <div><strong>${r.outName}</strong> — ${r.w}×${r.h} px • ${r.sizeKB} KB</div>
      <div style="display:flex; gap:0.4rem;">
        ${canShare ? `<button type="button" class="btn-icon send-btn">📤 Send</button>` : ''}
        <a class="btn-icon" href="${url}" download="${r.outName}" style="text-decoration:none;">⬇ Download</a>
      </div>
    `;
    row.querySelector('.send-btn')?.addEventListener('click', async () => { try { await navigator.share({ files: [fileObj] }); } catch {} });
    results.appendChild(row);
  }

  status.textContent = `Completed ${files.length} of ${files.length} image(s).`;
  const tip = document.createElement('div');
  tip.className = 'tip-jar';
  tip.innerHTML = `
    <span><strong>Saved you time?</strong> 100% free & unlimited.</span>
    <div style="display:flex; gap:0.5rem;">
      <button type="button" class="btn-icon" onclick="window.openTipModal()">☕ Buy a chai</button>
      <button type="button" class="btn-icon" onclick="window.shareCurrentTool(this)">🔗 Share Tool</button>
    </div>
  `;
  results.appendChild(tip);
});

// Lazy-loaded On-Device AI Background Remover
document.getElementById('bg-btn')?.addEventListener('click', async () => {
  const file = document.getElementById('bg-file').files[0];
  const out = document.getElementById('bg-result');
  if (!file) { out.textContent = 'Please select an image first.'; return; }

  out.textContent = 'Loading on-device AI model & removing background (first run takes ~15–25s)...';
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.4.5/+esm');
    const blob = await mod.removeBackground(file);
    const url = URL.createObjectURL(blob);
    const name = file.name.replace(/\.[^.]+$/, '_nobg.png');
    out.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; padding:0.75rem; background:var(--surface-alt); border:1px solid var(--border); border-radius:6px;">
        <span><strong>${name}</strong> (${(blob.size / 1024).toFixed(1)} KB)</span>
        <a class="btn-primary" href="${url}" download="${name}" style="width:auto; padding:0.4rem 0.85rem; text-decoration:none;">⬇ Download Transparent PNG</a>
      </div>
    `;
  } catch (e) {
    out.textContent = `Background removal failed: ${e.message}`;
  }
});