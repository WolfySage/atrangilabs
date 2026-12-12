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

function applyGrayscale(canvas) {
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(img, 0, 0);
}

async function compressCanvasToJpegBytes(canvas, targetKB, grayscale = false) {
  const maxBytes = targetKB * 1024;
  let workCanvas = canvas;
  if (grayscale) applyGrayscale(workCanvas);

  // Up to 4 progressive downscale attempts so even heavy multi-page scans hit targetKB
  for (let attempt = 0; attempt < 4; attempt++) {
    let low = 0.12;
    let high = 0.85;
    let bestBlob = await new Promise(r => workCanvas.toBlob(r, 'image/jpeg', 0.7));

    if (bestBlob.size > maxBytes) {
      for (let i = 0; i < 6; i++) {
        const mid = (low + high) / 2;
        const b = await new Promise(r => workCanvas.toBlob(r, 'image/jpeg', mid));
        if (b.size <= maxBytes) { bestBlob = b; low = mid; }
        else { high = mid; }
      }
      if (bestBlob.size > maxBytes) {
        bestBlob = await new Promise(r => workCanvas.toBlob(r, 'image/jpeg', low));
      }
    }

    if (bestBlob.size <= maxBytes || attempt === 3 || Math.max(workCanvas.width, workCanvas.height) <= 360) {
      return await bestBlob.arrayBuffer();
    }

    const smaller = document.createElement('canvas');
    smaller.width = Math.max(320, Math.round(workCanvas.width * 0.72));
    smaller.height = Math.max(320, Math.round(workCanvas.height * 0.72));
    const sctx = smaller.getContext('2d');
    sctx.fillStyle = '#ffffff';
    sctx.fillRect(0, 0, smaller.width, smaller.height);
    sctx.drawImage(workCanvas, 0, 0, smaller.width, smaller.height);
    workCanvas = smaller;
  }
}

async function compressPdfFileIntoDoc(file, outPdf, targetKB, grayscale = false) {
  const pdfjsLib = await ensurePdfJs();
  const data = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const numPages = pdf.numPages;

  const perPageKB = Math.max(6, Math.floor((targetKB * 0.88) / Math.max(1, numPages)));
  const renderScale = numPages > 8 ? 0.9 : numPages > 4 ? 1.15 : 1.4;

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
    const jpegBytes = await compressCanvasToJpegBytes(canvas, perPageKB, grayscale);
    const embedded = await outPdf.embedJpg(jpegBytes);

    const outPage = outPdf.addPage([origViewport.width, origViewport.height]);
    outPage.drawImage(embedded, { x: 0, y: 0, width: origViewport.width, height: origViewport.height });
  }
}

function compressImageForPdf(file, targetKB, grayscale = false) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      URL.revokeObjectURL(url);
      const maxDim = 1240;
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        w = Math.round(w * scale); h = Math.round(h * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(await compressCanvasToJpegBytes(canvas, targetKB, grayscale));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`Failed to read image: ${file.name}`)); };
    img.src = url;
  });
}

export async function processExamDocument(files, options = {}) {
  const maxKB = Number(options.maxKB) || 250;
  const minKB = Number(options.minKB) || 0;
  const grayscale = Boolean(options.grayscale);
  const skipCompress = Boolean(options.losslessMerge);

  const { PDFDocument } = window.PDFLib;
  const outPdf = await PDFDocument.create();
  const fileList = Array.from(files);
  const perFileKB = Math.max(15, Math.floor((maxKB * 0.92) / Math.max(1, fileList.length)));

  for (const file of fileList) {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      if (skipCompress || (file.size <= perFileKB * 1024 && !grayscale)) {
        const bytes = await file.arrayBuffer();
        const srcPdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copied = await outPdf.copyPages(srcPdf, srcPdf.getPageIndices());
        copied.forEach(p => outPdf.addPage(p));
      } else {
        await compressPdfFileIntoDoc(file, outPdf, perFileKB, grayscale);
      }
    } else if (file.type.startsWith('image/')) {
      const jpegBytes = await compressImageForPdf(file, perFileKB, grayscale);
      const embeddedImg = await outPdf.embedJpg(jpegBytes);
      const { width, height } = embeddedImg.scale(1);
      const page = outPdf.addPage([width, height]);
      page.drawImage(embeddedImg, { x: 0, y: 0, width, height });
    }
  }

  const pdfBytes = await outPdf.save({ useObjectStreams: true });
  let blob = new Blob([pdfBytes], { type: 'application/pdf' });

  const minBytes = Math.ceil(minKB * 1024);
  if (minKB > 0 && blob.size < minBytes) {
    const padLen = minBytes - blob.size + 128;
    const commentPad = new TextEncoder().encode('\n%' + '0'.repeat(padLen));
    blob = new Blob([blob, commentPad], { type: 'application/pdf' });
  }

  const sizeKB = +(blob.size / 1024).toFixed(1);
  return { blob, sizeKB, meetsSpec: skipCompress ? true : (sizeKB <= maxKB && sizeKB >= minKB) };
}