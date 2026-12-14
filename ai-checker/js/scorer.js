/**
 * 6-Tier Forensic Scorer (Top-Down Priority Waterfall)
 * Zero black-box percentages — every verdict maps to concrete signals.
 */

export function scoreForensics({ file, formatInfo, hashId, c2pa, imageRes, avRes }) {
  const isImage = formatInfo.category === 'image';
  const isAudio = formatInfo.category === 'audio';
  const isVideo = formatInfo.category === 'video';

  // Build the 5-Layer Signal Matrix
  const layers = [];

  // Layer 1: C2PA
  layers.push({
    name: 'Cryptographic Provenance (C2PA)',
    status: c2pa.found ? c2pa.status : (imageRes?.socialFlag || avRes?.socialFlag ? 'STRIPPED' : 'N/A'),
    detail: c2pa.found
      ? c2pa.detail
      : (imageRes?.socialFlag || avRes?.socialFlag
        ? `Removed during ${imageRes?.socialFlag || avRes?.socialFlag} upload`
        : 'No C2PA Content Credentials manifest found')
  });

  // Layer 2: Header & Chunk Signatures
  if (isImage) {
    layers.push({
      name: 'Header & Chunk Signatures',
      status: imageRes.generatorHit ? 'FLAG' : (imageRes.socialFlag ? 'STRIPPED' : 'PASS'),
      detail: imageRes.generatorHit
        ? `Generator tag found: ${imageRes.generatorHit}`
        : (imageRes.socialFlag ? 'EXIF/XMP/PNG chunks stripped' : 'No AI generator chunks detected')
    });
  } else {
    const isExplicitAI = avRes.syntheticHit && !/Lavf|HandBrake/i.test(avRes.syntheticHit);
    layers.push({
      name: 'Header & Chunk Signatures',
      status: isExplicitAI ? 'FLAG' : (avRes.syntheticHit ? 'WARN' : 'PASS'),
      detail: avRes.syntheticHit
        ? `Encoder signature: ${avRes.syntheticHit}`
        : 'No synthetic AI generator tags found'
    });
  }

  // Layer 3: Hardware / Sensor Physics
  if (isImage) {
    const camModel = imageRes.exif?.Model || imageRes.exif?.Make || '';
    layers.push({
      name: 'Hardware / Sensor Physics',
      status: imageRes.hasStrongCamera ? 'PASS' : (imageRes.socialFlag ? 'STRIPPED' : 'N/A'),
      detail: imageRes.hasStrongCamera
        ? `${camModel} · ${imageRes.presentSensorFields.length} correlated sensor tags`
        : (imageRes.socialFlag ? 'Unavailable after platform re-encoding' : 'No physical camera EXIF tags present')
    });
  } else {
    layers.push({
      name: 'Hardware / Sensor Physics',
      status: avRes.hardwareHit ? 'PASS' : (avRes.audioMetrics?.isSuspiciousAudio ? 'FLAG' : 'N/A'),
      detail: avRes.hardwareHit
        ? `Native hardware tag: ${avRes.hardwareHit}`
        : (avRes.audioMetrics
          ? `${(avRes.audioMetrics.sampleRate / 1000).toFixed(1)}kHz · ${avRes.audioMetrics.channels === 1 ? 'Mono' : 'Stereo'}`
          : 'No smartphone hardware container atoms')
    });
  }

  // Layer 4: Visual ELA / Spectral Forensics
  if (isImage) {
    const uniformNoise = imageRes.elaMeanDiff < 2.2 && imageRes.elaVariance < 12;
    layers.push({
      name: 'Visual / ELA Forensics',
      status: (imageRes.isAiDimension && uniformNoise) ? 'FLAG' : (imageRes.isAiDimension ? 'WARN' : 'PASS'),
      detail: `${imageRes.dimKey}px · ELA diff ${imageRes.elaMeanDiff.toFixed(1)}` +
        (imageRes.isAiDimension ? ' (Standard AI grid)' : '')
    });
  } else if (isAudio && avRes.audioMetrics) {
    layers.push({
      name: 'Spectral / FFT Forensics',
      status: avRes.audioMetrics.cutoffKhz <= 12.5 ? 'FLAG' : 'PASS',
      detail: `Effective frequency ceiling: ${avRes.audioMetrics.cutoffKhz} kHz`
    });
  } else {
    layers.push({
      name: 'Container & Frame Physics',
      status: 'N/A',
      detail: isVideo ? 'Byte-sliced MP4/MOV inspection complete' : 'Audio spectral decode unavailable'
    });
  }

  // Layer 5: Social Re-Compression
  const social = imageRes?.socialFlag || avRes?.socialFlag;
  layers.push({
    name: 'Platform Re-Compression',
    status: social ? 'WARN' : 'PASS',
    detail: social
      ? `${social} re-encoding signature detected`
      : 'No social CDN stripping signature detected'
  });

  // --- PRIORITY WATERFALL FOR VERDICT TIER ---
  const activeLayers = layers.filter(l => l.status !== 'N/A' && l.status !== 'STRIPPED').length;

  let tier;
  if (
    c2pa.sourceType === 'trainedAlgorithmicMedia' ||
    (isImage && imageRes.generatorHit && !/Firefly|Generative Fill/i.test(imageRes.generatorHit)) ||
    (!isImage && avRes.syntheticHit && !/Lavf|HandBrake/i.test(avRes.syntheticHit))
  ) {
    tier = {
      id: 'confirmed_ai',
      label: 'Confirmed AI Origin',
      accent: '#dc2626',
      accentDark: '#f87171',
      motif: 'ai_mesh',
      summary: c2pa.found
        ? `C2PA manifest confirms trained algorithmic media (${c2pa.generator}).`
        : `Explicit AI generator metadata detected (${imageRes?.generatorHit || avRes?.syntheticHit}).`,
      calloutTitle: imageRes?.extractedPrompt ? 'EXTRACTED GENERATOR METADATA' : 'DEFINITIVE AI SIGNATURE',
      calloutBody: imageRes?.extractedPrompt
        ? `Prompt/Workflow: ${imageRes.extractedPrompt.slice(0, 190)}...`
        : 'Cryptographic or binary generator markers embedded directly in the file structure confirm synthetic origin.'
    };
  } else if (
    c2pa.sourceType === 'compositeWithTrainedAlgorithmicMedia' ||
    (isImage && /Firefly|Generative Fill/i.test(imageRes.generatorHit || ''))
  ) {
    tier = {
      id: 'ai_assisted',
      label: 'AI-Assisted / Composite',
      accent: '#d97706',
      accentDark: '#fbbf24',
      motif: 'ai_mesh',
      summary: 'Hybrid media: contains generative AI edits or composite provenance tags.',
      calloutTitle: 'FORENSIC NOTE · HYBRID MEDIA',
      calloutBody: 'This file carries markers of AI-assisted editing (such as Generative Fill or composite C2PA provenance) rather than a pure camera capture.'
    };
  } else if (
    c2pa.sourceType === 'digitalCapture' ||
    (isImage && imageRes.hasStrongCamera) ||
    (!isImage && avRes.hardwareHit)
  ) {
    const ex = imageRes?.exif || {};
    const specs = [ex.Make, ex.Model, ex.FocalLength ? `${ex.FocalLength}mm` : null, ex.FNumber ? `f/${ex.FNumber}` : null, ex.ISO ? `ISO ${ex.ISO}` : null]
      .filter(Boolean)
      .join('  |  ');

    tier = {
      id: 'verified_camera',
      label: 'Verified Camera / Hardware',
      accent: '#0f766e',
      accentDark: '#34d399',
      motif: 'viewfinder',
      summary: c2pa.found
        ? `C2PA hardware capture verified (${c2pa.generator}).`
        : 'Correlated optical camera sensor physics or native smartphone hardware container verified.',
      calloutTitle: 'OPTICAL HARDWARE PROFILE',
      calloutBody: specs || `Native hardware container verified (${avRes?.hardwareHit || c2pa.generator}) with zero synthetic generator tags.`
    };
  } else if (
    (isImage && imageRes.isAiDimension && imageRes.elaMeanDiff < 2.2) ||
    (isAudio && avRes.audioMetrics?.isSuspiciousAudio && avRes.syntheticHit)
  ) {
    tier = {
      id: 'likely_synthetic',
      label: 'Likely Synthetic (Heuristic)',
      accent: '#c2410c',
      accentDark: '#fb923c',
      motif: 'ai_mesh',
      summary: 'No C2PA tags found, but multiple probabilistic signals align with AI generation.',
      calloutTitle: 'PROBABILISTIC HEURISTIC BREAKDOWN',
      calloutBody: isAudio
        ? `Audio shows ${avRes.audioMetrics.sampleRate}Hz mono encoding with a ${avRes.audioMetrics.cutoffKhz}kHz spectral shelf typical of neural voice models.`
        : `Exact diffusion canvas dimensions (${imageRes.dimKey}) paired with unusually uniform ELA compression residuals.`
    };
  } else if (social) {
    tier = {
      id: 'metadata_stripped',
      label: 'Re-Encoded / Metadata Stripped',
      accent: '#4f46e5',
      accentDark: '#818cf8',
      motif: 'guilloche',
      summary: `${social} re-encoding detected. Original EXIF & C2PA signatures were stripped on upload.`,
      calloutTitle: 'WHY PROVENANCE IS MISSING',
      calloutBody: `${social} automatically strips camera EXIF and C2PA certificates to save bandwidth. Ask the sender for the original file (e.g., as a Document) to verify.`
    };
  } else {
    tier = {
      id: 'inconclusive',
      label: 'Inconclusive / Unverified',
      accent: '#64748b',
      accentDark: '#94a3b8',
      motif: 'guilloche',
      summary: 'Clean file with stripped metadata and no definitive camera or AI signatures.',
      calloutTitle: 'VERIFICATION GUIDANCE',
      calloutBody: 'Absence of AI tags does not guarantee authenticity. This file was likely screenshot, re-exported, or stripped of metadata before reaching you.'
    };
  }

  const now = new Date();
  const timestamp = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() +
    ' · ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return {
    hashId,
    timestamp,
    mediaBadge: `${formatInfo.category.slice(0, 3).toUpperCase()} · ${formatInfo.format.toUpperCase()}`,
    fileSize: file.size,
    activeLayers,
    tier,
    layers,
    previewCanvas: imageRes?.previewCanvas || null,
    elaCanvas: imageRes?.elaCanvas || null,
    audioSpectrum: avRes?.audioMetrics?.spectrum || null,
    audioCutoffKhz: avRes?.audioMetrics?.cutoffKhz || null,
    extractedPrompt: imageRes?.extractedPrompt || null,
    rawMetadata: imageRes?.rawMetadata || avRes?.rawMetadata || {}
  };
}