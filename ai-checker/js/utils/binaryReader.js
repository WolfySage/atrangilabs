/**
 * Zero-lag binary header/footer reader + SHA-256 fingerprinting
 * 100% Client-Side | AtrangiLabs
 */

const SLICE_SIZE = 524288; // 512 KB

export async function readHeadAndTail(file) {
  const headBlob = file.slice(0, Math.min(file.size, SLICE_SIZE));
  const headBuf = await headBlob.arrayBuffer();

  let tailBuf = new ArrayBuffer(0);
  if (file.size > SLICE_SIZE) {
    const tailStart = Math.max(SLICE_SIZE, file.size - SLICE_SIZE);
    tailBuf = await file.slice(tailStart, file.size).arrayBuffer();
  }

  return {
    head: new Uint8Array(headBuf),
    tail: new Uint8Array(tailBuf),
    headView: new DataView(headBuf),
    tailView: new DataView(tailBuf)
  };
}

export async function computeShortHash(file) {
  const sample = await file.slice(0, Math.min(file.size, 2 * 1024 * 1024)).arrayBuffer();

  if (window.crypto && window.crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', sample);
    return Array.from(new Uint8Array(digest))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
      .slice(0, 6);
  }

  // Fallback FNV-1a hash for non-HTTPS local IPs (e.g., 0.0.0.0)
  const bytes = new Uint8Array(sample);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 16) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(6, '0').slice(0, 6);
}

export function bytesToAscii(bytes) {
  // Fast Latin1 decode for scanning ASCII/UTF-8 metadata tags
  const decoder = new TextDecoder('latin1');
  return decoder.decode(bytes);
}

export function detectMagicFormat(head) {
  if (head.length < 12) return { format: 'unknown', category: 'unknown' };

  // JPEG: FF D8 FF
  if (head[0] === 0xFF && head[1] === 0xD8 && head[2] === 0xFF) {
    return { format: 'jpg', category: 'image' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47) {
    return { format: 'png', category: 'image' };
  }
  // WEBP: RIFF....WEBP
  if (
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50
  ) {
    return { format: 'webp', category: 'image' };
  }
  // WAV: RIFF....WAVE
  if (
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x41 && head[10] === 0x56 && head[11] === 0x45
  ) {
    return { format: 'wav', category: 'audio' };
  }
  // MP4 / MOV / M4A: ....ftyp
  if (head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    const brand = String.fromCharCode(head[8], head[9], head[10], head[11]);
    if (brand === 'M4A ' || brand === 'M4B ') {
      return { format: 'm4a', category: 'audio' };
    }
    return { format: 'mp4', category: 'video' };
  }
  // MP3: ID3 or MPEG frame sync
  if (
    (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) ||
    (head[0] === 0xFF && (head[1] & 0xE0) === 0xE0)
  ) {
    return { format: 'mp3', category: 'audio' };
  }

  return { format: 'unknown', category: 'unknown' };
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}