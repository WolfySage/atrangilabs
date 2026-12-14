import { readHeadAndTail, computeShortHash, detectMagicFormat, formatBytes } from './utils/binaryReader.js';
import { analyzeC2PA } from './analyzers/c2paAnalyzer.js';
import { analyzeImage, stripImageMetadata } from './analyzers/imageAnalyzer.js';
import { analyzeAV } from './analyzers/avAnalyzer.js';
import { scoreForensics } from './scorer.js';
import { renderForensicCard, shareCardImage } from './cardRenderer.js';

// Optional: set your Cloudflare Worker pass-through URL later to bypass Reddit/IG CORS
const PROXY_ENDPOINT = ''; // e.g., 'https://media-proxy.atrangilabs.workers.dev/?url='

// Auto-sync theme with main site localStorage or OS dark mode preference
function detectInitialTheme() {
  const saved = localStorage.getItem('atrangi_theme');
  if (saved === 'light' || saved === 'parchment') return 'parchment';
  return 'dark';
}

let currentTheme = detectInitialTheme();
let currentReport = null;
let currentFile = null;
let cleanedBlob = null;
let cleanedFilename = 'clean-image.jpg';

// Elements
const themeToggle = document.getElementById('themeToggle');
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const browseBtn = document.getElementById('browseBtn');
const mediaUrlInput = document.getElementById('mediaUrlInput');
const inspectUrlBtn = document.getElementById('inspectUrlBtn');
const urlStatus = document.getElementById('urlStatus');

const resultsArea = document.getElementById('resultsArea');
const scorecardCanvas = document.getElementById('scorecardCanvas');
const scanTimeBadge = document.getElementById('scanTimeBadge');
const shareCardBtn = document.getElementById('shareCardBtn');
const downloadCardBtn = document.getElementById('downloadCardBtn');
const shareToast = document.getElementById('shareToast');

const promptBox = document.getElementById('promptBox');
const promptText = document.getElementById('promptText');
const copyPromptBtn = document.getElementById('copyPromptBtn');
const quickCleanBox = document.getElementById('quickCleanBox');
const quickCleanBtn = document.getElementById('quickCleanBtn');
const elaBox = document.getElementById('elaBox');
const elaOrigCanvas = document.getElementById('elaOrigCanvas');
const elaDiffCanvas = document.getElementById('elaDiffCanvas');
const elaOverlayWrap = document.getElementById('elaOverlayWrap');
const elaSlider = document.getElementById('elaSlider');
const rawJsonOut = document.getElementById('rawJsonOut');

// Clean tab elements
const cleanDropZone = document.getElementById('cleanDropZone');
const cleanFileInput = document.getElementById('cleanFileInput');
const cleanBrowseBtn = document.getElementById('cleanBrowseBtn');
const cleanResultBox = document.getElementById('cleanResultBox');
const cleanPreviewImg = document.getElementById('cleanPreviewImg');
const cleanFileName = document.getElementById('cleanFileName');
const cleanSummary = document.getElementById('cleanSummary');
const shareCleanBtn = document.getElementById('shareCleanBtn');
const downloadCleanBtn = document.getElementById('downloadCleanBtn');
const cleanToast = document.getElementById('cleanToast');

function applyTheme(theme) {
  currentTheme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('atrangi_theme', theme === 'dark' ? 'dark' : 'light');
  themeToggle.textContent = theme === 'parchment' ? '🌙 Dark' : '☀️ Parchment';
  if (currentReport) renderForensicCard(scorecardCanvas, currentReport, currentTheme);
}

applyTheme(currentTheme);

themeToggle.addEventListener('click', () => {
  applyTheme(currentTheme === 'parchment' ? 'dark' : 'parchment');
});

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`).classList.remove('hidden');
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Drop zone wiring
browseBtn.addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files[0]) handleInspectFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', (e) => {
  if (e.target.files[0]) handleInspectFile(e.target.files[0]);
});

// --- PASTE LINK RESOLVER (Reddit, Direct URLs, Instagram Graceful Fallback) ---
inspectUrlBtn.addEventListener('click', async () => {
  const rawUrl = mediaUrlInput.value.trim();
  if (!rawUrl) return;

  urlStatus.classList.remove('hidden');
  urlStatus.textContent = '⏳ Resolving media link...';

  try {
    const parsed = new URL(rawUrl);
    let targetMediaUrl = rawUrl;

    // 1. Instagram graceful fallback check
    if (/instagram\.com/i.test(parsed.hostname)) {
      if (!PROXY_ENDPOINT) {
        urlStatus.textContent = '⚠️ Instagram blocks direct browser fetches (CORS/API limits). Save the post or use the AtrangiLabs Quick-Drop extension, then drop the file above.';
        return;
      }
      targetMediaUrl = `${PROXY_ENDPOINT}${encodeURIComponent(rawUrl)}`;
    }

    // 2. Reddit post URL -> append .json to resolve i.redd.it / v.redd.it
    if (/reddit\.com/i.test(parsed.hostname) && /\/comments\//.test(parsed.pathname)) {
      const jsonUrl = `${parsed.origin}${parsed.pathname.replace(/\/$/, '')}.json`;
      const fetchTarget = PROXY_ENDPOINT ? `${PROXY_ENDPOINT}${encodeURIComponent(jsonUrl)}` : jsonUrl;
      const res = await fetch(fetchTarget);
      if (!res.ok) throw new Error('Reddit blocked the request.');
      const data = await res.json();
      const post = data?.[0]?.data?.children?.[0]?.data;
      targetMediaUrl =
        post?.secure_media?.reddit_video?.fallback_url ||
        post?.url_overridden_by_dest ||
        post?.url;
      if (!targetMediaUrl) throw new Error('No direct media found in this Reddit post.');
    }

    // 3. Fetch the media bytes
    const mediaFetchUrl = PROXY_ENDPOINT && !targetMediaUrl.startsWith(PROXY_ENDPOINT)
      ? `${PROXY_ENDPOINT}${encodeURIComponent(targetMediaUrl)}`
      : targetMediaUrl;

    const mediaRes = await fetch(mediaFetchUrl);
    if (!mediaRes.ok) throw new Error(`HTTP ${mediaRes.status}`);
    const blob = await mediaRes.blob();
    const filename = targetMediaUrl.split('/').pop()?.split('?')[0] || 'linked-media';
    const file = new File([blob], filename, { type: blob.type });

    urlStatus.textContent = `✅ Loaded media from link (${formatBytes(file.size)})`;
    await handleInspectFile(file);
  } catch (err) {
    urlStatus.textContent = '⚠️ This site blocked direct browser access (CORS / anti-scraping). Right-click → "Save Image/Video" and drop it above for instant on-device inspection.';
  }
});

async function handleInspectFile(file) {
  const t0 = performance.now();
  currentFile = file;
  shareToast.classList.add('hidden');

  const [{ head, tail }, hashId] = await Promise.all([
    readHeadAndTail(file),
    computeShortHash(file)
  ]);

  const formatInfo = detectMagicFormat(head);
  if (formatInfo.category === 'unknown') {
    alert('Unsupported file format. Please drop a JPG, PNG, WebP, MP4, MOV, MP3, or WAV file.');
    return;
  }

  const c2pa = analyzeC2PA(head, tail);
  let imageRes = null;
  let avRes = null;

  if (formatInfo.category === 'image') {
    imageRes = await analyzeImage(file, head, tail);
  } else {
    avRes = await analyzeAV(file, head, tail, formatInfo.category);
  }

  currentReport = scoreForensics({ file, formatInfo, hashId, c2pa, imageRes, avRes });
  renderForensicCard(scorecardCanvas, currentReport, currentTheme);

  const elapsed = Math.round(performance.now() - t0);
  scanTimeBadge.textContent = `Scanned in ${elapsed}ms · #AL-${hashId}`;
  resultsArea.classList.remove('hidden');

  if (currentReport.extractedPrompt) {
    promptText.textContent = currentReport.extractedPrompt;
    promptBox.classList.remove('hidden');
  } else {
    promptBox.classList.add('hidden');
  }

  if (formatInfo.category === 'image' && currentReport.previewCanvas && currentReport.elaCanvas) {
    quickCleanBox.classList.remove('hidden');
    elaBox.classList.remove('hidden');

    elaOrigCanvas.width = currentReport.previewCanvas.width;
    elaOrigCanvas.height = currentReport.previewCanvas.height;
    elaOrigCanvas.getContext('2d').drawImage(currentReport.previewCanvas, 0, 0);

    elaDiffCanvas.width = currentReport.elaCanvas.width;
    elaDiffCanvas.height = currentReport.elaCanvas.height;
    elaDiffCanvas.getContext('2d').drawImage(currentReport.elaCanvas, 0, 0);

    elaSlider.value = 50;
    elaOverlayWrap.style.width = '50%';
  } else {
    quickCleanBox.classList.add('hidden');
    elaBox.classList.add('hidden');
  }

  rawJsonOut.textContent = JSON.stringify(currentReport.rawMetadata, null, 2);
}

elaSlider.addEventListener('input', (e) => {
  elaOverlayWrap.style.width = `${e.target.value}%`;
});

copyPromptBtn.addEventListener('click', async () => {
  if (!currentReport?.extractedPrompt) return;
  await navigator.clipboard.writeText(currentReport.extractedPrompt);
  copyPromptBtn.textContent = 'Copied!';
  setTimeout(() => (copyPromptBtn.textContent = 'Copy Prompt'), 1500);
});

// --- SHARE & SOCIAL ICON HANDLERS ---
async function copyBlobToClipboard(blob) {
  if (navigator.clipboard && window.ClipboardItem) {
    // ClipboardItem requires image/png for universal browser support
    const pngBlob = blob.type === 'image/png' ? blob : await convertBlobToPng(blob);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    return true;
  }
  return false;
}

async function convertBlobToPng(blob) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  return new Promise(res => c.toBlob(res, 'image/png'));
}

function openSocialComposer(platform, caption) {
  const text = encodeURIComponent(caption);
  const urls = {
    x: `https://x.com/intent/tweet?text=${text}`,
    whatsapp: `https://wa.me/?text=${text}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent('https://atrangilabs.com/ai-checker/')}&text=${text}`,
    reddit: `https://www.reddit.com/submit?title=${text}`
  };
  if (urls[platform]) window.open(urls[platform], '_blank', 'noopener,noreferrer');
}

document.querySelectorAll('.social-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const platform = btn.dataset.platform;
    const target = btn.dataset.target;

    if (target === 'card' && currentReport) {
      const blob = await new Promise(res => scorecardCanvas.toBlob(res, 'image/png'));
      const copied = await copyBlobToClipboard(blob).catch(() => false);
      shareToast.classList.remove('hidden');
      shareToast.textContent = copied
        ? `📋 Card PNG copied! Paste (Ctrl+V) into ${platform.toUpperCase()} to attach.`
        : `Opening ${platform.toUpperCase()} — download PNG to attach.`;
      openSocialComposer(
        platform,
        `Forensic Verdict: ${currentReport.tier.label} (#AL-${currentReport.hashId}) — Checked 100% on-device at atrangilabs.com/ai-checker`
      );
    } else if (target === 'clean' && cleanedBlob) {
      const copied = await copyBlobToClipboard(cleanedBlob).catch(() => false);
      cleanToast.classList.remove('hidden');
      cleanToast.textContent = copied
        ? `📋 Clean image copied! Paste (Ctrl+V) into ${platform.toUpperCase()} to attach.`
        : `Opening ${platform.toUpperCase()} — download clean copy to attach.`;
      openSocialComposer(platform, 'Metadata stripped 100% on-device via atrangilabs.com/ai-checker');
    }
  });
});

shareCardBtn.addEventListener('click', async () => {
  if (!currentReport) return;
  try {
    const result = await shareCardImage(scorecardCanvas, currentReport);
    shareToast.classList.remove('hidden');
    if (result === 'shared') shareToast.textContent = '✅ Forensic scorecard shared!';
    else if (result === 'copied') shareToast.textContent = '📋 Card PNG copied to clipboard — press Ctrl+V to paste.';
    else shareToast.textContent = 'Direct share unavailable on this browser — use Download PNG.';
  } catch (_) {}
});

downloadCardBtn.addEventListener('click', () => {
  if (!currentReport) return;
  const link = document.createElement('a');
  link.download = `atrangilabs-forensic-${currentReport.hashId}.png`;
  link.href = scorecardCanvas.toDataURL('image/png');
  link.click();
});

// --- INTERACTIVE CLEAN METADATA WORKFLOW ---
async function prepareCleanImage(file) {
  cleanedBlob = await stripImageMetadata(file);
  const ext = file.type === 'image/png' ? 'png' : 'jpg';
  cleanedFilename = `clean-${file.name.replace(/\.[^.]+$/, '')}.${ext}`;

  const previewUrl = URL.createObjectURL(cleanedBlob);
  cleanPreviewImg.src = previewUrl;
  cleanFileName.textContent = cleanedFilename;
  cleanSummary.textContent = `Original: ${formatBytes(file.size)} → Cleaned: ${formatBytes(cleanedBlob.size)} · All EXIF, GPS, C2PA, and prompt chunks removed locally.`;

  cleanResultBox.classList.remove('hidden');
  cleanToast.classList.add('hidden');
}

quickCleanBtn.addEventListener('click', async () => {
  if (!currentFile) return;
  switchTab('clean');
  await prepareCleanImage(currentFile);
});

cleanBrowseBtn.addEventListener('click', (e) => { e.stopPropagation(); cleanFileInput.click(); });
cleanDropZone.addEventListener('click', () => cleanFileInput.click());
cleanDropZone.addEventListener('dragover', (e) => { e.preventDefault(); cleanDropZone.classList.add('dragover'); });
cleanDropZone.addEventListener('dragleave', () => cleanDropZone.classList.remove('dragover'));
cleanDropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  cleanDropZone.classList.remove('dragover');
  if (e.dataTransfer.files[0]) prepareCleanImage(e.dataTransfer.files[0]);
});
cleanFileInput.addEventListener('change', (e) => {
  if (e.target.files[0]) prepareCleanImage(e.target.files[0]);
});

shareCleanBtn.addEventListener('click', async () => {
  if (!cleanedBlob) return;
  const file = new File([cleanedBlob], cleanedFilename, { type: cleanedBlob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: cleanedFilename });
      cleanToast.classList.remove('hidden');
      cleanToast.textContent = '✅ Clean image shared!';
      return;
    }
    const copied = await copyBlobToClipboard(cleanedBlob);
    cleanToast.classList.remove('hidden');
    cleanToast.textContent = copied
      ? '📋 Clean image copied to clipboard — press Ctrl+V to paste.'
      : 'Use Download Clean Copy to save.';
  } catch (_) {}
});

downloadCleanBtn.addEventListener('click', () => {
  if (!cleanedBlob) return;
  const url = URL.createObjectURL(cleanedBlob);
  const link = document.createElement('a');
  link.download = cleanedFilename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
});