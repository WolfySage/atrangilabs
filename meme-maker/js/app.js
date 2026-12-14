import { MEME_LAYOUTS, renderMeme } from './memeEngine.js';
import { LIVE_PRESETS, convertVideoToGIF, renderLiveFrame, exportLiveGIF } from './gifEngine.js';
import { renderSticker } from './stickerEngine.js';

function detectInitialTheme() {
  const saved = localStorage.getItem('atrangi_theme');
  if (saved === 'light' || saved === 'parchment') return 'parchment';
  return 'dark';
}

// Shared State
let currentTheme = detectInitialTheme();
let activeTab = 'meme';
let sharedPhoto = null;
let memeImg2 = null;
let generatedVideoGifBlob = null;
let activeLivePreset = LIVE_PRESETS[0];
let liveTimer = null;
let liveFrameIdx = 0;

const memeOpts = {
  layout: 'classic',
  topText: '',
  bottomText: '',
  fontSize: 54,
  textColor: '#ffffff',
  barTheme: 'light'
};

const stickerOpts = {
  shape: 'circle',
  borderWidth: 14,
  borderColor: '#ffffff',
  zoom: 1.05,
  offsetX: 0,
  offsetY: 0,
  caption: '',
  captionColor: '#ffffff',
  emojiStamp: ''
};

// DOM Elements
const themeToggle = document.getElementById('themeToggle');
const memeCanvas = document.getElementById('memeCanvas');
const memeFile1 = document.getElementById('memeFile1');
const memeFile2 = document.getElementById('memeFile2');
const memeUpload1Btn = document.getElementById('memeUpload1Btn');
const memeUpload2Btn = document.getElementById('memeUpload2Btn');
const memeLayoutPills = document.getElementById('memeLayoutPills');
const memeTopText = document.getElementById('memeTopText');
const memeBottomText = document.getElementById('memeBottomText');
const memeFontSize = document.getElementById('memeFontSize');
const memeFontVal = document.getElementById('memeFontVal');
const memeTextColor = document.getElementById('memeTextColor');
const memeBarTheme = document.getElementById('memeBarTheme');
const memeToast = document.getElementById('memeToast');

const gifVideo = document.getElementById('gifVideo');
const gifResultImg = document.getElementById('gifResultImg');
const gifPlaceholder = document.getElementById('gifPlaceholder');
const gifFileInput = document.getElementById('gifFileInput');
const gifUploadBtn = document.getElementById('gifUploadBtn');
const gifStart = document.getElementById('gifStart');
const gifEnd = document.getElementById('gifEnd');
const gifStartVal = document.getElementById('gifStartVal');
const gifEndVal = document.getElementById('gifEndVal');
const gifFps = document.getElementById('gifFps');
const gifWidth = document.getElementById('gifWidth');
const gifCaption = document.getElementById('gifCaption');
const convertGifBtn = document.getElementById('convertGifBtn');
const dlVideoGifBtn = document.getElementById('dlVideoGifBtn');
const gifToast = document.getElementById('gifToast');

const stickerCanvas = document.getElementById('stickerCanvas');
const stickerFileInput = document.getElementById('stickerFileInput');
const stickerUploadBtn = document.getElementById('stickerUploadBtn');
const borderWidth = document.getElementById('borderWidth');
const borderVal = document.getElementById('borderVal');
const borderColor = document.getElementById('borderColor');
const zoomRange = document.getElementById('zoomRange');
const panX = document.getElementById('panX');
const panY = document.getElementById('panY');
const stickerCaption = document.getElementById('stickerCaption');
const captionColor = document.getElementById('captionColor');
const stickerToast = document.getElementById('stickerToast');

const liveCanvas = document.getElementById('liveCanvas');
const liveFileInput = document.getElementById('liveFileInput');
const liveUploadBtn = document.getElementById('liveUploadBtn');
const livePresetList = document.getElementById('livePresetList');
const exportLiveGifBtn = document.getElementById('exportLiveGifBtn');
const liveGifSize = document.getElementById('liveGifSize');
const liveToast = document.getElementById('liveToast');

// Theme Sync
function applyTheme(theme) {
  currentTheme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('atrangi_theme', theme === 'dark' ? 'dark' : 'light');
  themeToggle.textContent = theme === 'parchment' ? '🌙 Dark' : '☀️ Parchment';
}
applyTheme(currentTheme);
themeToggle.addEventListener('click', () => applyTheme(currentTheme === 'parchment' ? 'dark' : 'parchment'));

// Tabs + #hash Deep-Linking (#meme, #gif, #sticker, #live)
function switchTab(tab) {
  if (!['meme', 'gif', 'sticker', 'live'].includes(tab)) tab = 'meme';
  activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById(`tab-${tab}`).classList.remove('hidden');
  history.replaceState(null, '', `#${tab}`);

  if (tab === 'live') startLiveLoop();
  else stopLiveLoop();
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Shared Helpers
function loadImageFile(file, onLoad) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => onLoad(img);
  img.src = url;
}

function setSharedPhoto(img) {
  sharedPhoto = img;
  renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts);
  renderSticker(stickerCanvas, sharedPhoto, stickerOpts);
  if (activeTab === 'live') startLiveLoop();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

async function copyCanvasPng(canvas) {
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  if (navigator.clipboard && window.ClipboardItem) {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  }
  return false;
}

// --- TAB 1: MEME MAKER ---
MEME_LAYOUTS.forEach(l => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pill-btn' + (l.id === memeOpts.layout ? ' active' : '');
  btn.textContent = l.name;
  btn.title = l.desc;
  btn.onclick = () => {
    document.querySelectorAll('#memeLayoutPills .pill-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    memeOpts.layout = l.id;
    memeUpload2Btn.classList.toggle('hidden', l.id !== 'twopanel' && l.id !== 'fourpanel');
    renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts);
  };
  memeLayoutPills.appendChild(btn);
});

memeUpload1Btn.addEventListener('click', () => memeFile1.click());
memeFile1.addEventListener('change', (e) => {
  if (e.target.files[0]) loadImageFile(e.target.files[0], setSharedPhoto);
});
memeUpload2Btn.addEventListener('click', () => memeFile2.click());
memeFile2.addEventListener('change', (e) => {
  if (e.target.files[0]) {
    loadImageFile(e.target.files[0], (img) => {
      memeImg2 = img;
      renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts);
    });
  }
});

memeTopText.addEventListener('input', (e) => { memeOpts.topText = e.target.value; renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts); });
memeBottomText.addEventListener('input', (e) => { memeOpts.bottomText = e.target.value; renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts); });
memeFontSize.addEventListener('input', (e) => {
  memeOpts.fontSize = Number(e.target.value);
  memeFontVal.textContent = `${memeOpts.fontSize}px`;
  renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts);
});
memeTextColor.addEventListener('input', (e) => { memeOpts.textColor = e.target.value; renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts); });
memeBarTheme.addEventListener('change', (e) => { memeOpts.barTheme = e.target.value; renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts); });

document.getElementById('dlMemeBtn').addEventListener('click', () => {
  memeCanvas.toBlob(b => downloadBlob(b, `atrangilabs-meme-${memeOpts.layout}.png`), 'image/png');
});

document.getElementById('shareMemeBtn').addEventListener('click', async () => {
  const blob = await new Promise(res => memeCanvas.toBlob(res, 'image/png'));
  const file = new File([blob], 'meme.png', { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Custom Meme' });
      return;
    }
    const copied = await copyCanvasPng(memeCanvas);
    memeToast.classList.remove('hidden');
    memeToast.textContent = copied ? '📋 Meme PNG copied! Press Ctrl+V to paste.' : 'Use Download PNG to save.';
  } catch (_) {}
});

// --- TAB 2: VIDEO TO GIF ---
gifUploadBtn.addEventListener('click', () => gifFileInput.click());
gifFileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  gifVideo.src = url;
  gifVideo.onloadedmetadata = () => {
    const dur = Math.min(60, gifVideo.duration || 5);
    gifStart.max = Math.max(0, dur - 0.5).toFixed(1);
    gifEnd.max = dur.toFixed(1);
    gifStart.value = 0;
    gifEnd.value = Math.min(3, dur).toFixed(1);
    gifStartVal.textContent = '0.0s';
    gifEndVal.textContent = `${gifEnd.value}s`;

    gifPlaceholder.classList.add('hidden');
    gifResultImg.classList.add('hidden');
    gifVideo.classList.remove('hidden');
    dlVideoGifBtn.disabled = true;
    generatedVideoGifBlob = null;
  };
});

gifStart.addEventListener('input', () => {
  if (Number(gifStart.value) >= Number(gifEnd.value)) {
    gifEnd.value = Math.min(Number(gifEnd.max), Number(gifStart.value) + 0.5).toFixed(1);
    gifEndVal.textContent = `${gifEnd.value}s`;
  }
  gifStartVal.textContent = `${Number(gifStart.value).toFixed(1)}s`;
  gifVideo.currentTime = Number(gifStart.value);
});

gifEnd.addEventListener('input', () => {
  if (Number(gifEnd.value) <= Number(gifStart.value)) {
    gifStart.value = Math.max(0, Number(gifEnd.value) - 0.5).toFixed(1);
    gifStartVal.textContent = `${gifStart.value}s`;
  }
  gifEndVal.textContent = `${Number(gifEnd.value).toFixed(1)}s`;
});

convertGifBtn.addEventListener('click', async () => {
  if (!gifVideo.src) return alert('Please select a video file first.');
  convertGifBtn.disabled = true;
  gifToast.classList.remove('hidden');
  gifToast.textContent = '⏳ Encoding GIF locally: 0%';

  try {
    generatedVideoGifBlob = await convertVideoToGIF(
      gifVideo,
      {
        start: Number(gifStart.value),
        end: Number(gifEnd.value),
        fps: Number(gifFps.value),
        width: Number(gifWidth.value),
        caption: gifCaption.value
      },
      (pct) => { gifToast.textContent = `⏳ Encoding GIF locally: ${pct}%`; }
    );
    gifResultImg.src = URL.createObjectURL(generatedVideoGifBlob);
    gifVideo.classList.add('hidden');
    gifResultImg.classList.remove('hidden');
    dlVideoGifBtn.disabled = false;
    gifToast.textContent = `✅ GIF ready (${Math.round(generatedVideoGifBlob.size / 1024)} KB) — zero watermarks!`;
  } catch (err) {
    gifToast.textContent = '⚠️ Could not encode this video format in browser.';
  } finally {
    convertGifBtn.disabled = false;
  }
});

dlVideoGifBtn.addEventListener('click', () => {
  if (generatedVideoGifBlob) downloadBlob(generatedVideoGifBlob, 'atrangilabs-clip.gif');
});

// --- TAB 3: WHATSAPP STICKER ---
stickerUploadBtn.addEventListener('click', () => stickerFileInput.click());
stickerFileInput.addEventListener('change', (e) => {
  if (e.target.files[0]) loadImageFile(e.target.files[0], setSharedPhoto);
});

document.querySelectorAll('#shapePills .pill-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#shapePills .pill-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    stickerOpts.shape = btn.dataset.shape;
    renderSticker(stickerCanvas, sharedPhoto, stickerOpts);
  });
});

borderWidth.addEventListener('input', (e) => {
  stickerOpts.borderWidth = Number(e.target.value);
  borderVal.textContent = `${stickerOpts.borderWidth}px`;
  renderSticker(stickerCanvas, sharedPhoto, stickerOpts);
});
borderColor.addEventListener('input', (e) => { stickerOpts.borderColor = e.target.value; renderSticker(stickerCanvas, sharedPhoto, stickerOpts); });
zoomRange.addEventListener('input', (e) => { stickerOpts.zoom = Number(e.target.value); renderSticker(stickerCanvas, sharedPhoto, stickerOpts); });
panX.addEventListener('input', (e) => { stickerOpts.offsetX = Number(e.target.value); renderSticker(stickerCanvas, sharedPhoto, stickerOpts); });
panY.addEventListener('input', (e) => { stickerOpts.offsetY = Number(e.target.value); renderSticker(stickerCanvas, sharedPhoto, stickerOpts); });
stickerCaption.addEventListener('input', (e) => { stickerOpts.caption = e.target.value; renderSticker(stickerCanvas, sharedPhoto, stickerOpts); });
captionColor.addEventListener('input', (e) => { stickerOpts.captionColor = e.target.value; renderSticker(stickerCanvas, sharedPhoto, stickerOpts); });

document.querySelectorAll('#stampRow .stamp-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#stampRow .stamp-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    stickerOpts.emojiStamp = btn.dataset.stamp;
    renderSticker(stickerCanvas, sharedPhoto, stickerOpts);
  });
});

document.getElementById('dlStickerWebpBtn').addEventListener('click', () => {
  if (!sharedPhoto) return alert('Please upload a photo first.');
  stickerCanvas.toBlob(b => downloadBlob(b, 'atrangilabs-sticker.webp'), 'image/webp', 0.88);
});
document.getElementById('dlStickerPngBtn').addEventListener('click', () => {
  if (!sharedPhoto) return alert('Please upload a photo first.');
  stickerCanvas.toBlob(b => downloadBlob(b, 'atrangilabs-sticker.png'), 'image/png');
});
document.getElementById('shareStickerBtn').addEventListener('click', async () => {
  if (!sharedPhoto) return alert('Please upload a photo first.');
  const blob = await new Promise(res => stickerCanvas.toBlob(res, 'image/png'));
  const file = new File([blob], 'sticker.png', { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'WhatsApp Sticker' });
      return;
    }
    const copied = await copyCanvasPng(stickerCanvas);
    stickerToast.classList.remove('hidden');
    stickerToast.textContent = copied ? '📋 Sticker PNG copied! Press Ctrl+V to paste.' : 'Use Download WebP/PNG to save.';
  } catch (_) {}
});

// Shared Social Share Bar Handler (Meme + Sticker)
document.querySelectorAll('.social-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const target = btn.dataset.target;
    const platform = btn.dataset.platform;
    const canvas = target === 'meme' ? memeCanvas : stickerCanvas;
    const toast = target === 'meme' ? memeToast : stickerToast;

    await copyCanvasPng(canvas).catch(() => {});
    toast.classList.remove('hidden');
    toast.textContent = `📋 Image copied! Paste (Ctrl+V) into ${platform.toUpperCase()}.`;

    const text = encodeURIComponent('Made 100% on-device with zero watermarks at atrangilabs.com/meme-maker');
    const urls = {
      x: `https://x.com/intent/tweet?text=${text}`,
      whatsapp: `https://wa.me/?text=${text}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent('https://atrangilabs.com/meme-maker/')}&text=${text}`,
      reddit: `https://www.reddit.com/submit?title=${text}`
    };
    window.open(urls[platform], '_blank', 'noopener,noreferrer');
  });
});

// --- TAB 4: LIVE REACTION GIF ---
liveUploadBtn.addEventListener('click', () => liveFileInput.click());
liveFileInput.addEventListener('change', (e) => {
  if (e.target.files[0]) loadImageFile(e.target.files[0], setSharedPhoto);
});

LIVE_PRESETS.forEach(p => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'preset-card' + (p.id === activeLivePreset.id ? ' active' : '');
  card.innerHTML = `<span class="preset-emoji">${p.badge}</span><span><span class="preset-name">${p.name}</span><span class="preset-desc">${p.desc}</span></span>`;
  card.onclick = () => {
    document.querySelectorAll('.preset-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    activeLivePreset = p;
    liveFrameIdx = 0;
    startLiveLoop();
  };
  livePresetList.appendChild(card);
});

function stopLiveLoop() {
  if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
}

function startLiveLoop() {
  stopLiveLoop();
  if (!sharedPhoto) return;
  liveTimer = setInterval(() => {
    renderLiveFrame(liveCanvas, sharedPhoto, activeLivePreset, liveFrameIdx, 256);
    liveFrameIdx = (liveFrameIdx + 1) % activeLivePreset.frames;
  }, activeLivePreset.delay);
}

exportLiveGifBtn.addEventListener('click', async () => {
  if (!sharedPhoto) return alert('Please upload a photo first.');
  liveToast.classList.remove('hidden');
  liveToast.textContent = '⏳ Encoding looping GIF locally...';
  const gifBlob = await exportLiveGIF(sharedPhoto, activeLivePreset, Number(liveGifSize.value));
  downloadBlob(gifBlob, `atrangilabs-live-${activeLivePreset.id}.gif`);
  liveToast.textContent = `✅ Exported ${activeLivePreset.name} GIF (${Math.round(gifBlob.size / 1024)} KB)!`;
});

// Boot
renderMeme(memeCanvas, sharedPhoto, memeImg2, memeOpts);
renderSticker(stickerCanvas, sharedPhoto, stickerOpts);
const initialHash = location.hash.replace('#', '');
if (initialHash) switchTab(initialHash);