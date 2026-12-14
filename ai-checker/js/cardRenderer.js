/**
 * 1080×1350 (4:5) Forensic Scorecard Renderer + Direct Image Share
 */

import { formatBytes } from './utils/binaryReader.js';

const THEMES = {
  parchment: {
    bg: '#f7f3eb',
    surface: '#ffffff',
    surfaceAlt: '#efe9dc',
    border: '#dcd3c2',
    text: '#1c1917',
    muted: '#57534e',
    grid: 'rgba(28, 25, 23, 0.05)',
    pills: {
      PASS: { bg: 'rgba(15,118,110,0.14)', fg: '#0f766e' },
      FLAG: { bg: 'rgba(220,38,38,0.14)', fg: '#dc2626' },
      WARN: { bg: 'rgba(217,119,6,0.15)', fg: '#b45309' },
      STRIPPED: { bg: 'rgba(79,70,229,0.14)', fg: '#4f46e5' },
      'N/A': { bg: 'rgba(100,116,139,0.16)', fg: '#475569' }
    }
  },
  dark: {
    bg: '#0b0e14',
    surface: '#151b26',
    surfaceAlt: '#1c2433',
    border: '#2d3748',
    text: '#f8fafc',
    muted: '#cbd5e1',
    grid: 'rgba(248, 250, 252, 0.05)',
    pills: {
      PASS: { bg: 'rgba(52,211,153,0.18)', fg: '#34d399' },
      FLAG: { bg: 'rgba(248,113,113,0.20)', fg: '#f87171' },
      WARN: { bg: 'rgba(251,191,36,0.20)', fg: '#fbbf24' },
      STRIPPED: { bg: 'rgba(129,140,248,0.22)', fg: '#818cf8' },
      'N/A': { bg: 'rgba(148,163,184,0.18)', fg: '#cbd5e1' }
    }
  }
};

let brandLogoImg = null;
const _logoLoader = new Image();
_logoLoader.crossOrigin = 'anonymous';
_logoLoader.onload = () => { brandLogoImg = _logoLoader; };
_logoLoader.src = '/assets/img/atrangilabs-logo.png';

function hashToSeed(hex) {
  return parseInt(hex || '4271', 16) || 4271;
}

function seededRandom(s) {
  const x = Math.sin(s) * 10000;
  return x - Math.floor(x);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = (text || '').split(' ');
  let line = '';
  const lines = [];
  for (let i = 0; i < words.length; i++) {
    const test = line + words[i] + ' ';
    if (ctx.measureText(test).width > maxWidth && i > 0) {
      lines.push(line.trim());
      line = words[i] + ' ';
    } else {
      line = test;
    }
  }
  lines.push(line.trim());
  lines.slice(0, maxLines).forEach((l, idx) => {
    ctx.fillText(l, x, y + idx * lineHeight);
  });
}

function drawAtrangiLogoMark(ctx, x, y, size, accent) {
  ctx.save();
  roundRect(ctx, x, y, size, size, 8);
  ctx.clip();

  if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
    ctx.drawImage(brandLogoImg, x, y, size, size);
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + size * 0.25, y + size * 0.76);
    ctx.lineTo(x + size * 0.50, y + size * 0.22);
    ctx.lineTo(x + size * 0.75, y + size * 0.76);
    ctx.moveTo(x + size * 0.34, y + size * 0.58);
    ctx.lineTo(x + size * 0.66, y + size * 0.58);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProceduralMotif(ctx, W, H, motif, accent, theme, seed) {
  ctx.save();
  if (motif === 'viewfinder') {
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    for (let x = 60; x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 60; y < H; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 4;
    const m = 26, len = 36;
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * len);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * len, cy);
      ctx.stroke();
    });
  } else if (motif === 'ai_mesh') {
    ctx.fillStyle = accent;
    for (let y = 18; y < 140; y += 18) {
      for (let x = 20; x < W - 20; x += 24) {
        ctx.globalAlpha = (1 - y / 150) * 0.16;
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, 0, W, 12);
  } else {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.1;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) {
        const y = 90 + k * 14 + Math.sin(x * 0.012 + k * 0.7 + seed) * 18;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPreviewBox(ctx, x, y, w, h, report, accent, theme) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.clip();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x, y, w, h);

  if (report.previewCanvas && report.elaCanvas) {
    // Draw cover-fitted original image
    const src = report.previewCanvas;
    const scale = Math.max(w / src.width, h / src.height);
    const dw = src.width * scale;
    const dh = src.height * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(src, dx, dy, dw, dh);

    // Diagonal ELA overlay on right half
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.56, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w * 0.38, y + h);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(report.elaCanvas, dx, dy, dw, dh);
    ctx.restore();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.56, y);
    ctx.lineTo(x + w * 0.38, y + h);
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    roundRect(ctx, x + 10, y + h - 34, 114, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('ORIG / ELA', x + 20, y + h - 17);
  } else if (report.audioSpectrum) {
    const bars = report.audioSpectrum.length;
    const bw = (w - 28) / bars;
    report.audioSpectrum.forEach((val, i) => {
      const bh = Math.max(4, val * (h - 70));
      ctx.fillStyle = val < 0.02 ? '#475569' : accent;
      ctx.fillRect(x + 14 + i * bw, y + h - 24 - bh, bw - 2, bh);
    });
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`FFT CEILING: ${report.audioCutoffKhz} kHz`, x + 16, y + 32);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(report.mediaBadge, x + w / 2, y + h / 2);
    ctx.textAlign = 'left';
  }

  ctx.restore();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawHashBarcode(ctx, x, y, w, h, color, seed) {
  ctx.save();
  ctx.fillStyle = color;
  let cx = x;
  let i = 0;
  while (cx < x + w) {
    const bw = seededRandom(seed + i * 13) > 0.5 ? 4 : 2;
    const gap = seededRandom(seed + i * 17) > 0.5 ? 4 : 2;
    if (cx + bw <= x + w) ctx.fillRect(cx, y, bw, h);
    cx += bw + gap;
    i++;
  }
  ctx.restore();
}

function drawLabStamp(ctx, cx, cy, accent, seed) {
  ctx.save();
  const angle = (seededRandom(seed + 99) - 0.5) * 0.14;
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.88;

  // Larger 62px radius rubber seal
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, 53, 0, Math.PI * 2); ctx.stroke();

  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ATRANGILABS', 0, -18);
  ctx.font = '800 16px sans-serif';
  ctx.fillText('ON-DEVICE', 0, 5);
  ctx.font = 'bold 12px monospace';
  ctx.fillText('CERTIFIED', 0, 26);
  ctx.restore();
}

export function renderForensicCard(canvas, report, themeName = 'parchment') {
  const ctx = canvas.getContext('2d');
  const W = 1080, H = 1350;
  canvas.width = W;
  canvas.height = H;

  const theme = THEMES[themeName] || THEMES.parchment;
  const accent = themeName === 'dark' ? report.tier.accentDark : report.tier.accent;
  const seed = hashToSeed(report.hashId);

  // Background + Procedural Motif
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);
  drawProceduralMotif(ctx, W, H, report.tier.motif, accent, theme, seed);

  const pad = 54;
  const contentW = W - pad * 2;

  // 1. TOP HEADER STRIP (Logo Mark + Brand Name)
  drawAtrangiLogoMark(ctx, pad, 46, 38, accent);

  ctx.fillStyle = theme.text;
  ctx.font = '800 26px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('ATRANGILABS', pad + 50, 74);

  ctx.fillStyle = theme.muted;
  ctx.font = '600 18px monospace';
  ctx.fillText('// FORENSIC REPORT', pad + 242, 74);

  ctx.textAlign = 'right';
  ctx.font = '600 16px monospace';
  ctx.fillStyle = theme.muted;
  ctx.fillText(`${report.mediaBadge} · ${formatBytes(report.fileSize)}`, W - pad, 58);
  ctx.fillText(`#AL-${report.hashId} · ${report.timestamp}`, W - pad, 82);
  ctx.textAlign = 'left';

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(pad, 104); ctx.lineTo(W - pad, 104); ctx.stroke();

  // 2. HERO VERDICT BANNER
  const heroY = 128, heroH = 290;
  ctx.fillStyle = theme.surface;
  roundRect(ctx, pad, heroY, contentW, heroH, 20);
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawPreviewBox(ctx, pad + 22, heroY + 22, 246, 246, report, accent, theme);

  const rx = pad + 294;
  const rw = contentW - 318;

  ctx.fillStyle = themeName === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
  roundRect(ctx, rx, heroY + 26, rw, 54, 12);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(rx, heroY + 26, 8, 54);
  ctx.font = '800 24px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(report.tier.label.toUpperCase(), rx + 22, heroY + 62);

  ctx.fillStyle = theme.text;
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, sans-serif';
  wrapText(ctx, report.tier.summary, rx, heroY + 118, rw, 32, 3);

  const meterY = heroY + 228;
  ctx.fillStyle = theme.muted;
  ctx.font = '700 16px monospace';
  ctx.fillText(`SIGNAL COVERAGE: ${report.activeLayers} / 5 LAYERS ACTIVE`, rx, meterY - 10);
  const segW = (rw - 24) / 5;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < report.activeLayers ? accent : theme.border;
    roundRect(ctx, rx + i * (segW + 6), meterY + 4, segW, 14, 5);
    ctx.fill();
  }

  // 3. 5-LAYER SIGNAL MATRIX
  const matY = 446;
  ctx.fillStyle = theme.muted;
  ctx.font = '700 17px monospace';
  ctx.fillText('MULTI-LAYER FORENSIC BREAKDOWN', pad, matY);

  const rowH = 90;
  const rowGap = 12;

  report.layers.forEach((layer, idx) => {
    const ry = matY + 20 + idx * (rowH + rowGap);
    ctx.fillStyle = theme.surface;
    roundRect(ctx, pad, ry, contentW, rowH, 14);
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = theme.surfaceAlt;
    roundRect(ctx, pad + 16, ry + 21, 46, 46, 10);
    ctx.fill();
    ctx.fillStyle = theme.muted;
    ctx.font = '700 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`0${idx + 1}`, pad + 39, ry + 51);
    ctx.textAlign = 'left';

    ctx.fillStyle = theme.text;
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(layer.name, pad + 80, ry + 38);

    ctx.fillStyle = theme.muted;
    ctx.font = '500 18px monospace';
    const detailText = layer.detail.length > 56 ? layer.detail.slice(0, 55) + '…' : layer.detail;
    ctx.fillText(detailText, pad + 80, ry + 68);

    const pc = theme.pills[layer.status] || theme.pills['N/A'];
    const pw = 126, ph = 38;
    const px = W - pad - pw - 18;
    const py = ry + (rowH - ph) / 2;
    ctx.fillStyle = pc.bg;
    roundRect(ctx, px, py, pw, ph, 19);
    ctx.fill();
    ctx.fillStyle = pc.fg;
    ctx.font = '800 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(layer.status, px + pw / 2, py + 24);
    ctx.textAlign = 'left';
  });

  // 4. KEY FINDING / METADATA CALLOUT BOX
  const callY = 994, callH = 152;
  ctx.fillStyle = theme.surfaceAlt;
  roundRect(ctx, pad, callY, contentW, callH, 16);
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '800 16px monospace';
  ctx.fillText(report.tier.calloutTitle, pad + 24, callY + 36);

  ctx.fillStyle = theme.text;
  ctx.font = '500 20px -apple-system, BlinkMacSystemFont, sans-serif';
  wrapText(ctx, report.tier.calloutBody, pad + 24, callY + 72, contentW - 48, 30, 3);

  // 5. CERTIFICATION FOOTER
  const footY = 1178;
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(pad, footY); ctx.lineTo(W - pad, footY); ctx.stroke();

  drawAtrangiLogoMark(ctx, pad, footY + 22, 30, accent);
  ctx.fillStyle = theme.text;
  ctx.font = '800 24px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('atrangilabs.com/ai-checker', pad + 40, footY + 46);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 17px monospace';
  ctx.fillText('100% On-Device Analysis · Zero Uploads · SHA-256 Verified', pad, footY + 78);

  drawHashBarcode(ctx, pad, footY + 96, 260, 22, theme.muted, seed);
  drawLabStamp(ctx, W - pad - 68, footY + 78, accent, seed);
}

/**
 * Direct Image Share: Native OS Share Sheet on mobile, Clipboard PNG copy on desktop
 */
export async function shareCardImage(canvas, report) {
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  const file = new File([blob], `atrangilabs-forensic-${report.hashId}.png`, { type: 'image/png' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      files: [file],
      title: `AtrangiLabs Forensic Report: ${report.tier.label}`,
      text: `Checked on-device at atrangilabs.com/ai-checker (#AL-${report.hashId})`
    });
    return 'shared';
  }

  if (navigator.clipboard && window.ClipboardItem) {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return 'copied';
  }

  return 'fallback';
}