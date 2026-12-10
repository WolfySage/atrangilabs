/**
 * Builds or re-saves a PDF from one or more uploaded files (PDFs or Images).
 * Requires window.PDFLib (loaded via CDN in HTML).
 */
export async function processExamDocument(files, options = {}) {
  const { maxKB = 250 } = options;
  const { PDFDocument } = window.PDFLib;
  const outPdf = await PDFDocument.create();

  const fileList = Array.from(files);
  const perImageMaxKB = Math.max(35, Math.floor((Number(maxKB) || 250) / Math.max(1, fileList.length)));

  for (const file of fileList) {
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const bytes = await file.arrayBuffer();
      const srcPdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const copiedPages = await outPdf.copyPages(srcPdf, srcPdf.getPageIndices());
      copiedPages.forEach(p => outPdf.addPage(p));
    } else if (file.type.startsWith('image/')) {
      // Compress image onto canvas before embedding so final PDF stays under maxKB
      const jpegBytes = await compressImageForPdf(file, perImageMaxKB);
      const embeddedImg = await outPdf.embedJpg(jpegBytes);
      const { width, height } = embeddedImg.scale(1);
      const page = outPdf.addPage([width, height]);
      page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
    }
  }

  const pdfBytes = await outPdf.save({ useObjectStreams: true });
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const sizeKB = +(blob.size / 1024).toFixed(1);

  return {
    blob,
    sizeKB,
    meetsSpec: sizeKB <= (Number(maxKB) || 300)
  };
}

function compressImageForPdf(file, targetKB) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      URL.revokeObjectURL(url);
      // Cap long edge at 1240px (readable A4 @ ~150 DPI, small file size)
      const maxDim = 1240;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let low = 0.2, high = 0.88;
      let bestBlob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.75));
      const maxBytes = targetKB * 1024;

      if (bestBlob.size > maxBytes) {
        for (let i = 0; i < 6; i++) {
          const mid = (low + high) / 2;
          const b = await new Promise(r => canvas.toBlob(r, 'image/jpeg', mid));
          if (b.size <= maxBytes) {
            bestBlob = b;
            low = mid;
          } else {
            high = mid;
          }
        }
      }
      resolve(await bestBlob.arrayBuffer());
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to read image: ${file.name}`));
    };
    img.src = url;
  });
}