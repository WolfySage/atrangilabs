/**
 * Layer 1: C2PA Content Credentials Scanner
 * Scans raw binary for JUMBF C2PA UUID and embedded CBOR/JSON assertions
 */

import { bytesToAscii } from '../utils/binaryReader.js';

// Official C2PA JUMBF UUID: d8fec3d6-1b0e-483c-9297-5828877ec481
const C2PA_UUID = new Uint8Array([
  0xd8, 0xfe, 0xc3, 0xd6, 0x1b, 0x0e, 0x48, 0x3c,
  0x92, 0x97, 0x58, 0x28, 0x87, 0x7e, 0xc4, 0x81
]);

function indexOfBytes(haystack, needle) {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

export function analyzeC2PA(head, tail) {
  const hasUuidHead = indexOfBytes(head, C2PA_UUID) !== -1;
  const hasUuidTail = indexOfBytes(tail, C2PA_UUID) !== -1;

  const combinedText = bytesToAscii(head) + '\n' + bytesToAscii(tail);
  const hasC2paString = /c2pa\.claim|jumb|c2pa\.actions/i.test(combinedText);

  if (!hasUuidHead && !hasUuidTail && !hasC2paString) {
    return {
      found: false,
      status: 'N/A',
      sourceType: null,
      generator: null,
      detail: 'No C2PA Content Credentials manifest found'
    };
  }

  // Detect Digital Source Type (IPTC standard URIs used by C2PA)
  let sourceType = 'unknown';
  if (/trainedAlgorithmicMedia/i.test(combinedText)) {
    sourceType = 'trainedAlgorithmicMedia';
  } else if (/compositeWithTrainedAlgorithmicMedia|compositeSynthetic/i.test(combinedText)) {
    sourceType = 'compositeWithTrainedAlgorithmicMedia';
  } else if (/digitalCapture|computationalCapture/i.test(combinedText)) {
    sourceType = 'digitalCapture';
  }

  // Detect known Claim Generators
  const generators = [
    ['OpenAI / ChatGPT', /OpenAI|ChatGPT|DALL-?E|GPT-?4o|Sora/i],
    ['Adobe Firefly / Photoshop', /Adobe|Firefly|Photoshop/i],
    ['Google Imagen / Gemini', /Google\s?(LLC|Imagen|Gemini|DeepMind)/i],
    ['Meta AI', /Meta\s?AI|Imagine with Meta/i],
    ['Leica Camera', /Leica/i],
    ['Sony Camera', /Sony/i],
    ['Nikon Camera', /Nikon/i],
    ['Canon Camera', /Canon/i],
    ['Truepic / Qualcomm', /Truepic|Qualcomm/i]
  ];

  let generator = 'Signed Manifest';
  for (const [label, regex] of generators) {
    if (regex.test(combinedText)) {
      generator = label;
      break;
    }
  }

  let status = 'PASS';
  let detail = `C2PA Manifest Present (${generator})`;

  if (sourceType === 'trainedAlgorithmicMedia') {
    status = 'FLAG';
    detail = `Signed · trainedAlgorithmicMedia (${generator})`;
  } else if (sourceType === 'compositeWithTrainedAlgorithmicMedia') {
    status = 'WARN';
    detail = `Signed · AI-Assisted Composite (${generator})`;
  } else if (sourceType === 'digitalCapture') {
    status = 'PASS';
    detail = `Signed · digitalCapture (${generator})`;
  }

  return {
    found: true,
    status,
    sourceType,
    generator,
    detail
  };
}