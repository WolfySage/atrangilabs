/**
 * Layers 2–5 for Images: Chunk/Prompt Parser, EXIF Sensor Physics,
 * Canvas ELA Heatmap, Social Re-Compression Detector, and Metadata Stripper
 */

import { bytesToAscii } from '../utils/binaryReader.js';

const AI_DIMENSIONS = new Set([
  '1024x1024', '1024x1792', '1792x1024', '1344x768', '768x1344',
  '1152x896', '896x1152', '1216x832', '832x1216', '1536x1024', '1024x1536',
  '512x512', '768x768', '1408x768', '768x1408'
]);

function extractPngTextChunks(bytes) {
  const chunks = {};
  if (bytes[0] !== 0x89 || bytes[1] !== 0x50) return chunks;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8; // skip PNG signature

  while (offset + 8 < bytes.length) {
    const length = view.getUint32(offset, false);
    const type = String.fromCharCode(
      bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]
    );
    const dataStart = offset + 8;
    const dataEnd = Math.min(dataStart + length, bytes.length);

    if (type === 'tEXt' || type === 'iTXt') {
      const text = bytesToAscii(bytes.subarray(dataStart, dataEnd));
      const nullIdx = text.indexOf('\0');
      if (nullIdx > 0) {
        const key = text.slice(0, nullIdx).trim();
        const val = text.slice(nullIdx + 1).replace(/\0/g, '').trim();
        if (key && val) chunks[key] = val.slice(0, 1200);
      }
    }
    if (type === 'IEND') break;
    offset = dataEnd + 4; // skip CRC
  }
  return chunks;
}

export async function analyzeImage(file, head, tail) {
  const ascii = bytesToAscii(head) + '\n' + bytesToAscii(tail);
  const pngChunks = extractPngTextChunks(head);

  // 1. Layer 2: Generator & Prompt Signatures
  let generatorHit = null;
  let extractedPrompt = null;

  if (pngChunks.parameters) {
    generatorHit = 'Stable Diffusion (Automatic1111 / Forge)';
    extractedPrompt = pngChunks.parameters;
  } else if (pngChunks.prompt || pngChunks.workflow) {
    generatorHit = 'ComfyUI Workflow';
    extractedPrompt = (pngChunks.prompt || pngChunks.workflow).slice(0, 400);
  } else if (/Midjourney/i.test(ascii)) {
    generatorHit = 'Midjourney';
    extractedPrompt = pngChunks.Description || null;
  } else if (/NovelAI/i.test(ascii)) {
    generatorHit = 'NovelAI';
  } else if (/Adobe Firefly|Generative Fill/i.test(ascii)) {
    generatorHit = 'Adobe Generative Fill / Firefly';
  }

  // 2. Layer 3: EXIF & Camera Sensor Physics (uses window.exifr from CDN)
  let exif = null;
  try {
    if (window.exifr) {
      exif = await window.exifr.parse(file, { tiff: true, xmp: true, iptc: true, exif: true });
    }
  } catch (_) {
    exif = null;
  }

  const sensorFields = ['Make', 'Model', 'FocalLength', 'ISO', 'ExposureTime', 'FNumber', 'LensModel'];
  const presentSensorFields = exif ? sensorFields.filter(k => exif[k] !== undefined && exif[k] !== null) : [];
  const hasStrongCamera = presentSensorFields.length >= 4 && exif?.Make && exif?.Model;

  // 3. Layer 4: Dimensions + HTML5 Canvas ELA
  const imgBitmap = await createImageBitmap(file);
  const width = imgBitmap.width;
  const height = imgBitmap.height;
  const dimKey = `${width}x${height}`;
  const isAiDimension = AI_DIMENSIONS.has(dimKey);

  const elaResult = await computeELA(imgBitmap);

  // 4. Layer 5: Social Re-Compression Heuristics
  const maxEdge = Math.max(width, height);
  const isWhatsAppLike = !exif && file.type === 'image/jpeg' && (maxEdge === 1600 || maxEdge === 1280) && /WhatsApp/i.test(file.name);
  const isSocialStripped = !exif && file.type === 'image/jpeg' && (maxEdge === 1600 || maxEdge === 1080 || maxEdge === 2048);

  return {
    width,
    height,
    dimKey,
    isAiDimension,
    generatorHit,
    extractedPrompt,
    exif,
    presentSensorFields,
    hasStrongCamera,
    elaCanvas: elaResult.elaCanvas,
    previewCanvas: elaResult.previewCanvas,
    elaMeanDiff: elaResult.meanDiff,
    elaVariance: elaResult.variance,
    socialFlag: isWhatsAppLike ? 'WhatsApp' : (isSocialStripped ? 'Social CDN' : null),
    rawMetadata: { pngChunks, exif: exif || {} }
  };
}

async function computeELA(imgBitmap) {
  // Cap ELA working size to 600px max edge for instant <40ms browser performance
  const scale = Math.min(1, 600 / Math.max(imgBitmap.width, imgBitmap.height));
  const w = Math.max(1, Math.round(imgBitmap.width * scale));
  const h = Math.max(1, Math.round(imgBitmap.height * scale));

  const origCanvas = document.createElement('canvas');
  origCanvas.width = w;
  origCanvas.height = h;
  const oCtx = origCanvas.getContext('2d', { willReadFrequently: true });
  oCtx.drawImage(imgBitmap, 0, 0, w, h);

  // Re-compress at 0.90 JPEG quality
  const jpegUrl = origCanvas.toDataURL('image/jpeg', 0.90);
  const reImg = await new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = jpegUrl;
  });

  const reCanvas = document.createElement('canvas');
  reCanvas.width = w;
  reCanvas.height = h;
  const rCtx = reCanvas.getContext('2d', { willReadFrequently: true });
  rCtx.drawImage(reImg, 0, 0, w, h);

  const origData = oCtx.getImageData(0, 0, w, h).data;
  const reData = rCtx.getImageData(0, 0, w, h).data;

  const elaCanvas = document.createElement('canvas');
  elaCanvas.width = w;
  elaCanvas.height = h;
  const eCtx = elaCanvas.getContext('2d');
  const outImg = eCtx.createImageData(w, h);
  const out = outImg.data;

  let sum = 0;
  let sumSq = 0;
  const totalPixels = w * h;

  for (let i = 0; i < origData.length; i += 4) {
    const dr = Math.abs(origData[i] - reData[i]);
    const dg = Math.abs(origData[i + 1] - reData[i + 1]);
    const db = Math.abs(origData[i + 2] - reData[i + 2]);
    const avg = (dr + dg + db) / 3;

    sum += avg;
    sumSq += avg * avg;

    // Amplify difference by 14x for visible forensic heatmap
    out[i] = Math.min(255, dr * 14);
    out[i + 1] = Math.min(255, dg * 14);
    out[i + 2] = Math.min(255, db * 14);
    out[i + 3] = 255;
  }

  eCtx.putImageData(outImg, 0, 0);
  const meanDiff = sum / totalPixels;
  const variance = (sumSq / totalPixels) - (meanDiff * meanDiff);

  return { previewCanvas: origCanvas, elaCanvas, meanDiff, variance };
}

/**
 * 1-Click Privacy Utility: Strips 100% of EXIF, GPS, C2PA & PNG prompt chunks locally
 */
export async function stripImageMetadata(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0);

  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), mime, 0.95);
  });
}