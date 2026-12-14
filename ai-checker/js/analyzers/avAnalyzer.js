/**
 * Layers 2–5 for Audio & Video:
 * Container/Atom Tag Scanner + Web Audio API Spectral Cutoff Forensics
 */

import { bytesToAscii } from '../utils/binaryReader.js';

const SYNTHETIC_AV_SIGNATURES = [
  ['OpenAI Sora', /Sora|OpenAI/i],
  ['Runway Gen', /Runway/i],
  ['Kling AI', /Kling/i],
  ['ElevenLabs', /ElevenLabs/i],
  ['Suno AI', /Suno/i],
  ['Udio AI', /Udio/i],
  ['FFmpeg / Lavf Pipe', /Lavf\d+|Lavc\d+/i],
  ['HandBrake Re-Encode', /HandBrake/i]
];

const HARDWARE_AV_SIGNATURES = [
  ['Apple iPhone / QuickTime', /com\.apple\.quicktime\.make|Apple\s?iPhone/i],
  ['Android Hardware Camera', /com\.android\.version|com\.android\.capture\.fps/i],
  ['Samsung Camera', /Samsung|SM-[A-Z]\d+/i],
  ['Google Pixel', /Google\s?Pixel/i]
];

export async function analyzeAV(file, head, tail, category) {
  const ascii = bytesToAscii(head) + '\n' + bytesToAscii(tail);

  // 1. Synthetic vs. Hardware Container Signatures
  let syntheticHit = null;
  for (const [label, regex] of SYNTHETIC_AV_SIGNATURES) {
    if (regex.test(ascii)) {
      syntheticHit = label;
      break;
    }
  }

  let hardwareHit = null;
  for (const [label, regex] of HARDWARE_AV_SIGNATURES) {
    if (regex.test(ascii)) {
      hardwareHit = label;
      break;
    }
  }

  // 2. Social / Platform Re-Encode Signatures
  let socialFlag = null;
  if (/WhatsApp|WA\d{4}/i.test(file.name)) {
    socialFlag = 'WhatsApp';
  } else if (/v\.redd\.it|reddit/i.test(file.name) || /DASH_\d+/i.test(file.name)) {
    socialFlag = 'Reddit CDN';
  } else if (/fbcdn|instagram|meta/i.test(ascii)) {
    socialFlag = 'Meta / Instagram CDN';
  }

  // 3. Audio Spectral Forensics (Web Audio API FFT)
  let audioMetrics = null;
  if (category === 'audio' && file.size <= 25 * 1024 * 1024) {
    audioMetrics = await analyzeAudioSpectrum(file);
  }

  return {
    category,
    syntheticHit,
    hardwareHit,
    socialFlag,
    audioMetrics,
    rawMetadata: {
      containerMatch: syntheticHit || hardwareHit || 'Generic ISO/Audio Container',
      sampleRate: audioMetrics?.sampleRate || null,
      channels: audioMetrics?.channels || null,
      spectralCutoffKhz: audioMetrics?.cutoffKhz || null
    }
  };
}

async function analyzeAudioSpectrum(file) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const buf = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(buf.slice(0));
    const sampleRate = audioBuffer.sampleRate;
    const channels = audioBuffer.numberOfChannels;
    const data = audioBuffer.getChannelData(0);

    // Sample a 2048-point window near the middle of the clip
    const fftSize = 2048;
    const start = Math.max(0, Math.floor(data.length / 2) - fftSize / 2);
    const slice = data.subarray(start, start + fftSize);

    // Lightweight DFT magnitude check across 32 frequency bins (up to Nyquist)
    const bins = 32;
    const spectrum = new Array(bins).fill(0);
    const nyquist = sampleRate / 2;

    for (let b = 0; b < bins; b++) {
      const freq = ((b + 0.5) / bins) * nyquist;
      const omega = (2 * Math.PI * freq) / sampleRate;
      let re = 0, im = 0;
      for (let n = 0; n < slice.length; n += 2) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / slice.length); // Hann window
        const v = slice[n] * w;
        re += v * Math.cos(omega * n);
        im -= v * Math.sin(omega * n);
      }
      spectrum[b] = Math.sqrt(re * re + im * im) / (slice.length / 2);
    }

    const peak = Math.max(...spectrum, 1e-6);
    const norm = spectrum.map(v => v / peak);

    // Find highest bin with >2% of peak energy
    let lastActiveBin = bins - 1;
    for (let b = bins - 1; b >= 0; b--) {
      if (norm[b] > 0.02) {
        lastActiveBin = b;
        break;
      }
    }
    const cutoffKhz = Number((((lastActiveBin + 1) / bins) * (nyquist / 1000)).toFixed(1));
    await ctx.close();

    return {
      sampleRate,
      channels,
      cutoffKhz,
      spectrum: norm,
      isSuspiciousAudio: (sampleRate <= 24000 && channels === 1) || cutoffKhz <= 12.5
    };
  } catch (_) {
    return null;
  }
}