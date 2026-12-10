const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let pdfjsPromise = null;

function ensurePdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfjsPromise) {
    pdfjsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PDFJS_CDN;
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        resolve(window.pdfjsLib);
      };
      s.onerror = () => reject(new Error('Failed to load PDF compression engine.'));
      document.head.appendChild(s);
    });
  }
  return pdfjsPromise;
}

async function compressCanvasToJpegBytes(canvas, targetKB) {
  const maxBytes = targetKB * 1024;
  let workCanvas = canvas;

  for (let attempt = 0; attempt < 2; attempt++) {
    let low = 0.14;
    let high = 0.86;
    let bestBlob = await new Promise(r => workCanvas.toBlob(r, 'image/jpeg', 0.72));

    if (bestBlob.size > maxBytes) {
      for (let i = 0; i < 6; i++) {
        const mid = (low + high) / 2;
        const b = await new Promise(r => workCanvas.toBlob(r, 'image/jpeg', mid));
        if (b.size <= maxBytes) {
          bestBlob = b;
          low = mid;
        } else {
          high = mid;
        }
      }
      if (bestBlob.size > maxBytes) {
        bestBlob = await new Promise(r => workCanvas.toBlob(r, 'image/jpeg', low));
      }
    }

    if (bestBlob.size > maxBytes && attempt === 0) {
      const smaller = document.createElement('canvas');
      smaller.width = Math.max(400, Math.round(workCanvas.width * 0.75));
      smaller.height = Math.max(400, Math.round(workCanvas.height * 0.75));
      const sctx = smaller.getContext('2d');
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, smaller.width, smaller.height);
      sctx.drawImage(workCanvas, 0, 0, smaller.width, smaller.height);
      workCanvas = smaller;
      continue;
    }

    return await bestBlob.arrayBuffer();
  }
}

async function compressPdfFileIntoDoc(file, outPdf, targetKB) {
  const pdfjsLib = await ensurePdfJs();
  const data = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const numPages = pdf.numPages;

  const perPageKB = Math.max(18, Math.floor((targetKB * 0.92) / Math.max(1, numPages)));
  const renderScale = numPages > 4 ? 1.15 : 1.45;

  for (let p = 1; p <= numPages; p++) {
    const page = await pdf.getPage(p);
    const origViewport = page.getViewport({ scale: 1.0 });
    const renderViewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(renderViewport.width);
    canvas.height = Math.round(renderViewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
    const jpegBytes = await compressCanvasToJpegBytes(canvas, perPageKB);
    const embedded = await outPdf.embedJpg(jpegBytes);

    const outPage = outPdf.addPage([origViewport.width, origViewport.height]);
    outPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height
    });
  }
}

function compressImageForPdf(file, targetKB) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      URL.revokeObjectURL(url);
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

      resolve(await compressCanvasToJpegBytes(canvas, targetKB));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to read image: ${file.name}`));
    };
    img.src = url;
  });
}

export async function processExamDocument(files, options = {}) {
  const maxKB = Number(options.maxKB) || 250;
  const { PDFDocument } = window.PDFLib;
  const outPdf = await PDFDocument.create();

  const fileList = Array.from(files);
  const perFileKB = Math.max(25, Math.floor((maxKB * 0.94) / Math.max(1, fileList.length)));

  for (const file of fileList) {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      if (file.size <= perFileKB * 1024) {
        const bytes = await file.arrayBuffer();
        const srcPdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copiedPages = await outPdf.copyPages(srcPdf, srcPdf.getPageIndices());
        copiedPages.forEach(p => outPdf.addPage(p));
      } else {
        await compressPdfFileIntoDoc(file, outPdf, perFileKB);
      }
    } else if (file.type.startsWith('image/')) {
      const jpegBytes = await compressImageForPdf(file, perFileKB);
      const embeddedImg = await outPdf.embedJpg(jpegBytes);
      const { width, height } = embeddedImg.scale(1);
      const page = outPdf.addPage([width, height]);
      page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
    }
  }

  const minKB = Number(options.minKB) || 0;
  const pdfBytes = await outPdf.save({ useObjectStreams: true });
  let blob = new Blob([pdfBytes], { type: 'application/pdf' });

  // Pad with harmless PDF comment bytes if below minKB
  const minBytes = Math.ceil(minKB * 1024);
  if (minKB > 0 && blob.size < minBytes) {
    const padLen = minBytes - blob.size + 128;
    const commentPad = new TextEncoder().encode('\n%' + '0'.repeat(padLen));
    blob = new Blob([blob, commentPad], { type: 'application/pdf' });
  }

  const sizeKB = +(blob.size / 1024).toFixed(1);
  return { blob, sizeKB, meetsSpec: sizeKB <= maxKB && sizeKB >= minKB };
}