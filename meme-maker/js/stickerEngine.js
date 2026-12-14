/**
 * Die-Cut WhatsApp / Telegram Sticker Renderer (512×512)
 * 100% Client-Side | Zero Watermarks | AtrangiLabs
 */

function clipShape(ctx, shape, pad, w, h) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(pad + w / 2, pad + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
  } else if (shape === 'squircle') {
    const r = Math.min(w, h) * 0.24;
    ctx.moveTo(pad + r, pad);
    ctx.arcTo(pad + w, pad, pad + w, pad + h, r);
    ctx.arcTo(pad + w, pad + h, pad, pad + h, r);
    ctx.arcTo(pad, pad + h, pad, pad, r);
    ctx.arcTo(pad, pad, pad + w, pad, r);
  } else {
    ctx.rect(pad, pad, w, h);
  }
  ctx.closePath();
}

export function renderSticker(canvas, img, opts) {
  const size = 512;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (!img) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.font = '600 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Upload a photo to create sticker', size / 2, size / 2);
    return;
  }

  const {
    shape = 'circle',
    borderWidth = 14,
    borderColor = '#ffffff',
    zoom = 1.05,
    offsetX = 0,
    offsetY = 0,
    caption = '',
    captionColor = '#ffffff',
    emojiStamp = ''
  } = opts;

  const pad = Math.max(16, borderWidth + 8);
  const inner = size - pad * 2;

  if (borderWidth > 0) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    clipShape(ctx, shape, pad, inner, inner);
    ctx.lineWidth = borderWidth * 2;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  clipShape(ctx, shape, pad, inner, inner);
  ctx.clip();
  const scale = Math.max(size / img.width, size / img.height) * zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (size - dw) / 2 + offsetX * size, (size - dh) / 2 + offsetY * size, dw, dh);
  ctx.restore();

  if (caption.trim()) {
    ctx.save();
    ctx.font = '900 54px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000000';
    ctx.strokeText(caption.trim().toUpperCase(), size / 2, size - 22, size - 40);
    ctx.fillStyle = captionColor;
    ctx.fillText(caption.trim().toUpperCase(), size / 2, size - 22, size - 40);
    ctx.restore();
  }

  if (emojiStamp) {
    ctx.save();
    ctx.font = '88px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(emojiStamp, size - 18, 18);
    ctx.restore();
  }
}