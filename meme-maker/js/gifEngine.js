/**
 * Client-Side Video-to-GIF + 7 Live Reaction GIF Engine
 * Uses gifenc (~15KB pure JS) — zero COOP/COEP headers required
 */

import { GIFEncoder, quantize, applyPalette } from 'https://cdn.jsdelivr.net/npm/gifenc@1.0.3/dist/gifenc.esm.js';

export const LIVE_PRESETS = [
  { id: 'rage', name: 'Rage Shake', badge: '💢', frames: 12, delay: 65, desc: 'Rapid jitter + red heat pulse' },
  { id: 'party', name: 'Party Strobe', badge: '🥳', frames: 14, delay: 75, desc: 'Rhythmic bounce + rainbow strobe' },
  { id: 'vibe', name: 'Vibing / Nod', badge: '😎', frames: 16, delay: 65, desc: 'Smooth head-bob groove' },
  { id: 'triggered', name: 'Triggered Zoom', badge: '😡', frames: 12, delay: 65, desc: 'Dramatic zoom + shake + bar' },
  { id: 'heartbeat', name: 'Heartbeat', badge: '😍', frames: 14, delay: 75, desc: 'Pulsing scale zoom' },
  { id: 'glitch', name: 'Glitch / Bruh', badge: '💀', frames: 12, delay: 80, desc: 'High-contrast glitch flicker' },
  { id: 'spin', name: 'Spin / Dizzy', badge: '😵‍💫', frames: 16, delay: 65, desc: 'Smooth 360° spin' }
];

/**
 * TAB 2: Convert a trimmed video segment into an Animated GIF Blob
 */
export async function convertVideoToGIF(videoEl, opts, onProgress) {
  const { start = 0, end = 3, fps = 10, width = 360, caption = '' } = opts;
  const duration = Math.max(0.4, Math.min(10, end - start));
  const totalFrames = Math.max(4, Math.floor(duration * fps));
  const delay = Math.round(1000 / fps);

  const aspect = videoEl.videoHeight / videoEl.videoWidth || 1;
  const w = width;
  const h = Math.round(w * aspect);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    const t = start + (i / fps);
    await seekVideo(videoEl, t);

    ctx.drawImage(videoEl, 0, 0, w, h);

    if (caption.trim()) {
      ctx.save();
      const fs = Math.max(18, Math.round(w * 0.085));
      ctx.font = `900 ${fs}px Impact, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(3, fs * 0.14);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#000000';
      ctx.fillStyle = '#ffffff';
      ctx.strokeText(caption.trim().toUpperCase(), w / 2, h - 10, w - 20);
      ctx.fillText(caption.trim().toUpperCase(), w / 2, h - 10, w - 20);
      ctx.restore();
    }

    const { data } = ctx.getImageData(0, 0, w, h);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, w, h, { palette, delay });

    onProgress?.(Math.round(((i + 1) / totalFrames) * 100));
  }

  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

function seekVideo(videoEl, time) {
  return new Promise((resolve) => {
    const onSeeked = () => {
      videoEl.removeEventListener('seeked', onSeeked);
      resolve();
    };
    videoEl.addEventListener('seeked', onSeeked);
    videoEl.currentTime = Math.min(time, Math.max(0, videoEl.duration - 0.05));
  });
}

/**
 * TAB 4: Render a single frame of a Live Reaction GIF
 */
export function renderLiveFrame(canvas, img, preset, frameIdx, size = 256) {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  if (!img) return;

  const t = frameIdx / preset.frames;
  const wave = Math.sin(t * Math.PI * 2);
  const pad = size * 0.05;
  const inner = size - pad * 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, inner / 2, 0, Math.PI * 2);
  ctx.clip();

  let dx = 0, dy = 0, rot = 0, z = 1.05;

  if (preset.id === 'rage' || preset.id === 'triggered') {
    dx = ((frameIdx % 2 === 0 ? 1 : -1) * 0.045);
    dy = ((frameIdx % 3 === 0 ? 1 : -1) * 0.035);
    z = preset.id === 'triggered' ? (1.15 + t * 0.25) : 1.14;
  } else if (preset.id === 'party') {
    dy = Math.abs(wave) * -0.07;
    rot = wave * 0.12;
  } else if (preset.id === 'vibe') {
    dy = wave * 0.06;
    rot = wave * 0.08;
  } else if (preset.id === 'heartbeat') {
    z = 1.05 + Math.max(0, wave) * 0.18;
  } else if (preset.id === 'spin') {
    rot = t * Math.PI * 2;
  } else if (preset.id === 'glitch') {
    dx = (frameIdx % 4 === 0) ? 0.06 : 0;
    z = 1.1;
  }

  ctx.translate(size / 2, size / 2);
  ctx.rotate(rot);
  ctx.translate(-size / 2, -size / 2);

  if (preset.id === 'rage' || preset.id === 'triggered') ctx.filter = 'contrast(1.35) saturate(1.6)';
  else if (preset.id === 'party') ctx.filter = `hue-rotate(${Math.round(t * 360)}deg) saturate(1.5)`;
  else if (preset.id === 'glitch') ctx.filter = frameIdx % 3 === 0 ? 'invert(0.15) contrast(1.5)' : 'grayscale(0.8) contrast(1.3)';

  const scale = Math.max(size / img.width, size / img.height) * z;
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (size - dw) / 2 + dx * size, (size - dh) / 2 + dy * size, dw, dh);
  ctx.filter = 'none';

  if (preset.id === 'rage' || preset.id === 'triggered') {
    ctx.fillStyle = `rgba(220, 38, 38, ${0.22 + Math.abs(wave) * 0.22})`;
    ctx.fillRect(0, 0, size, size);
  }
  if (preset.id === 'triggered') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, size * 0.74, size, size * 0.18);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(size * 0.11)}px Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TRIGGERED', size / 2, size * 0.83);
  }
  ctx.restore();
}

export async function exportLiveGIF(img, preset, size = 256) {
  const gif = GIFEncoder();
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });

  for (let i = 0; i < preset.frames; i++) {
    renderLiveFrame(c, img, preset, i, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    const palette = quantize(data, 256, { format: 'rgba4444' });
    const index = applyPalette(data, palette, 'rgba4444');
    gif.writeFrame(index, size, size, { palette, delay: preset.delay, transparent: true, transparentIndex: 0 });
  }

  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}