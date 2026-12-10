function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not decode image: ${file.name}`));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

/**
 * Pads a JPEG blob with harmless trailing null bytes if it falls below minKB.
 * Standard JPEG decoders ignore bytes after the EOI marker (0xFF 0xD9).
 */
async function padBlobToMinKB(blob, minKB) {
  const minBytes = Math.ceil(minKB * 1024);
  if (!minKB || blob.size >= minBytes) return blob;
  const padLength = minBytes - blob.size + 128; // +128B safety margin
  const padding = new Uint8Array(padLength);
  return new Blob([blob, padding], { type: blob.type });
}

/**
 * High-contrast paper whitener for phone-captured signatures.
 */
function applySignatureClean(ctx, width, height) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (lum > 165) {
      d[i] = d[i + 1] = d[i + 2] = 255; // Pure white paper
    } else {
      const dark = Math.max(0, lum * 0.55); // Crisp ink
      d[i] = d[i + 1] = d[i + 2] = dark;
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Main client-side exam image processor.
 */
export async function processExamImage(file, options = {}) {
  const {
    width = 350,
    height = 450,
    minKB = 10,
    maxKB = 50,
    cleanSignature = false,
    stampText = '',
    format = 'image/jpeg'
  } = options;

  const img = await loadImageFromFile(file);
  const canvas = document.createElement('canvas');
  canvas.width = Number(width) || img.naturalWidth;
  canvas.height = Number(height) || img.naturalHeight;
  const ctx = canvas.getContext('2d');

  // Fill white background (prevents black transparency on PNG -> JPEG)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Reserve bottom strip if Name + Date stamp is provided
  const stampHeight = stampText.trim() ? Math.max(28, Math.round(canvas.height * 0.12)) : 0;
  const drawHeight = canvas.height - stampHeight;

  // Aspect-preserving "cover" crop centered on the image
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = canvas.width / drawHeight;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;

  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, drawHeight);

  if (cleanSignature) {
    applySignatureClean(ctx, canvas.width, drawHeight);
  }

  if (stampHeight > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, drawHeight, canvas.width, stampHeight);
    ctx.fillStyle = '#000000';
    const fontSize = Math.max(11, Math.round(stampHeight * 0.48));
    ctx.font = `600 ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stampText.trim(), canvas.width / 2, drawHeight + stampHeight / 2, canvas.width - 12);
  }

  // Binary search JPEG quality to land cleanly under maxKB
  const maxBytes = (Number(maxKB) || 200) * 1024;
  let low = 0.08;
  let high = 0.96;
  let bestBlob = await canvasToBlob(canvas, format, high);

  if (bestBlob.size > maxBytes) {
    for (let i = 0; i < 8; i++) {
      const mid = (low + high) / 2;
      const candidate = await canvasToBlob(canvas, format, mid);
      if (candidate.size <= maxBytes) {
        bestBlob = candidate;
        low = mid;
      } else {
        high = mid;
      }
    }
    // Fallback if even mid stayed slightly above maxBytes
    if (bestBlob.size > maxBytes) {
      bestBlob = await canvasToBlob(canvas, format, low);
    }
  }

  // Ensure file meets minimum KB requirement
  bestBlob = await padBlobToMinKB(bestBlob, Number(minKB) || 0);

  return {
    blob: bestBlob,
    width: canvas.width,
    height: canvas.height,
    sizeKB: +(bestBlob.size / 1024).toFixed(1),
    meetsSpec: bestBlob.size <= maxBytes && bestBlob.size >= (Number(minKB) || 0) * 1024
  };
}