/**
 * Client-Side Meme Canvas Engine (8 Copyright-Safe Layouts)
 * 100% On-Device | Zero Watermarks | AtrangiLabs
 */

export const MEME_LAYOUTS = [
  { id: 'classic', name: 'Classic Impact', desc: 'Top & bottom outlined text' },
  { id: 'modern', name: 'Social Caption', desc: 'Clean header bar above photo' },
  { id: 'twopanel', name: '2-Panel Split', desc: 'Side-by-side comparison' },
  { id: 'news', name: 'Breaking News', desc: 'Red live TV chyron ticker' },
  { id: 'quote', name: 'Quote / Hot Take', desc: 'Minimalist social card' },
  { id: 'demotivational', name: 'Demotivational', desc: 'Black frame + serif title' },
  { id: 'fourpanel', name: '4-Panel Grid', desc: '2×2 reaction quadrant' },
  { id: 'blank', name: 'Text Reaction', desc: 'Gradient card + bold text' }
];

function wrapLines(ctx, text, maxWidth) {
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCover(ctx, img, x, y, w, h) {
  if (!img) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Upload an image to fill', x + w / 2, y + h / 2);
    return;
  }
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function drawImpactText(ctx, text, x, y, maxWidth, fontSize, alignBaseline = 'top', color = '#ffffff') {
  if (!text.trim()) return;
  ctx.save();
  ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = alignBaseline;
  ctx.lineWidth = Math.max(4, fontSize * 0.14);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = color;

  const lines = wrapLines(ctx, text.trim().toUpperCase(), maxWidth);
  const lh = fontSize * 1.15;
  lines.forEach((l, i) => {
    const ly = alignBaseline === 'bottom'
      ? y - (lines.length - 1 - i) * lh
      : y + i * lh;
    ctx.strokeText(l, x, ly, maxWidth);
    ctx.fillText(l, x, ly, maxWidth);
  });
  ctx.restore();
}

export function renderMeme(canvas, img, img2, opts) {
  const {
    layout = 'classic',
    topText = '',
    bottomText = '',
    fontSize = 54,
    textColor = '#ffffff',
    barTheme = 'light'
  } = opts;

  const ctx = canvas.getContext('2d');
  const W = 900;
  let H = 900;

  if (layout === 'classic') {
    if (img) {
      const ratio = img.height / img.width;
      H = Math.max(500, Math.min(1125, Math.round(W * ratio)));
    }
    canvas.width = W;
    canvas.height = H;
    drawCover(ctx, img, 0, 0, W, H);
    drawImpactText(ctx, topText, W / 2, 28, W - 64, fontSize, 'top', textColor);
    drawImpactText(ctx, bottomText, W / 2, H - 28, W - 64, fontSize, 'bottom', textColor);
  } else if (layout === 'modern') {
    const imgH = img ? Math.max(460, Math.min(900, Math.round(W * (img.height / img.width)))) : 680;
    const headerH = 190;
    H = imgH + headerH;
    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = barTheme === 'dark' ? '#0f172a' : '#ffffff';
    ctx.fillRect(0, 0, W, headerH);
    ctx.fillStyle = barTheme === 'dark' ? '#f8fafc' : '#0f172a';
    ctx.font = `700 ${Math.round(fontSize * 0.72)}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = wrapLines(ctx, topText || 'When the code works on the first try...', W - 72);
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 36, 32 + i * (fontSize * 0.9)));

    drawCover(ctx, img, 0, headerH, W, imgH);
    if (bottomText.trim()) {
      drawImpactText(ctx, bottomText, W / 2, H - 24, W - 64, Math.round(fontSize * 0.85), 'bottom', textColor);
    }
  } else if (layout === 'twopanel') {
    H = 620;
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    drawCover(ctx, img, 0, 0, W / 2 - 4, H);
    drawCover(ctx, img2 || img, W / 2 + 4, 0, W / 2 - 4, H);
    drawImpactText(ctx, topText || 'EXPECTATION', W * 0.25, H - 24, W * 0.44, Math.round(fontSize * 0.78), 'bottom', textColor);
    drawImpactText(ctx, bottomText || 'REALITY', W * 0.75, H - 24, W * 0.44, Math.round(fontSize * 0.78), 'bottom', textColor);
  } else if (layout === 'news') {
    H = 640;
    canvas.width = W;
    canvas.height = H;
    drawCover(ctx, img, 0, 0, W, H);

    // LIVE badge
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(28, 28, 120, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('● LIVE', 88, 49);

    // Chyron bar
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, H - 150, W, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BREAKING NEWS', 28, H - 128);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, H - 106, W, 106);
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.round(fontSize * 0.76)}px -apple-system, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText((topText || 'LOCAL DEVELOPER SHIPS ZERO-WATERMARK MEME MAKER').toUpperCase(), 28, H - 64, W - 56);

    ctx.fillStyle = '#475569';
    ctx.font = '600 20px monospace';
    ctx.fillText(bottomText || '100% ON-DEVICE · NO SIGNUP REQUIRED · SOURCES CONFIRM', 28, H - 24, W - 56);
  } else if (layout === 'quote') {
    H = 720;
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = barTheme === 'dark' ? '#0b0e14' : '#f7f3eb';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(72, 160); ctx.lineTo(72, H - 160); ctx.stroke();

    ctx.fillStyle = barTheme === 'dark' ? '#f8fafc' : '#1c1917';
    ctx.font = `700 ${Math.round(fontSize * 0.85)}px Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = wrapLines(ctx, `"${topText || 'Drop your hottest take right here.'}"`, W - 160);
    lines.slice(0, 5).forEach((l, i) => ctx.fillText(l, 108, 175 + i * (fontSize * 1.15)));

    ctx.fillStyle = '#14b8a6';
    ctx.font = '700 28px monospace';
    ctx.fillText(`— ${bottomText || 'Anonymous'}`, 108, H - 185);
  } else if (layout === 'demotivational') {
    H = 820;
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(70, 56, W - 140, 510);
    drawCover(ctx, img, 78, 64, W - 156, 494);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(fontSize * 0.95)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText((topText || 'PERSEVERANCE').toUpperCase(), W / 2, 600, W - 100);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 28px Georgia, serif';
    ctx.fillText(bottomText || 'Sometimes the best debugging tool is a good night of sleep.', W / 2, 676, W - 120);
  } else if (layout === 'fourpanel') {
    H = 900;
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    const hw = W / 2 - 4, hh = H / 2 - 4;
    drawCover(ctx, img, 0, 0, hw, hh);
    drawCover(ctx, img2 || img, W / 2 + 4, 0, hw, hh);
    drawCover(ctx, img, 0, H / 2 + 4, hw, hh);
    drawCover(ctx, img2 || img, W / 2 + 4, H / 2 + 4, hw, hh);
    drawImpactText(ctx, topText, W / 2, 24, W - 64, Math.round(fontSize * 0.85), 'top', textColor);
    drawImpactText(ctx, bottomText, W / 2, H - 24, W - 64, Math.round(fontSize * 0.85), 'bottom', textColor);
  } else {
    // Blank gradient reaction
    H = 720;
    canvas.width = W;
    canvas.height = H;
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0f766e');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    drawImpactText(ctx, topText || 'POV: ZERO WATERMARKS', W / 2, H * 0.42, W - 100, fontSize, 'middle', textColor);
    if (bottomText.trim()) {
      drawImpactText(ctx, bottomText, W / 2, H * 0.62, W - 100, Math.round(fontSize * 0.78), 'middle', '#fde047');
    }
  }
}