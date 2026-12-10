// docs/doc-tools.js
let extractedText = '';
let extractedHtml = '';
let showingHtml = false;

const docxOutput = document.getElementById('docx-output');
const toggleBtn = document.getElementById('toggle-html-btn');

document.getElementById('docx-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  docxOutput.value = 'Extracting...';
  try {
    const buffer = await file.arrayBuffer();
    const [textRes, htmlRes] = await Promise.all([
      window.mammoth.extractRawText({ arrayBuffer: buffer }),
      window.mammoth.convertToHtml({ arrayBuffer: buffer })
    ]);
    extractedText = textRes.value.trim();
    extractedHtml = htmlRes.value.trim();
    showingHtml = false;
    toggleBtn.textContent = 'Switch to HTML View';
    docxOutput.value = extractedText;
  } catch (err) {
    docxOutput.value = `Error reading DOCX: ${err.message}`;
  }
});

toggleBtn.addEventListener('click', () => {
  showingHtml = !showingHtml;
  docxOutput.value = showingHtml ? extractedHtml : extractedText;
  toggleBtn.textContent = showingHtml ? 'Switch to Plain Text' : 'Switch to HTML View';
});

document.getElementById('copy-docx-btn').addEventListener('click', () => {
  navigator.clipboard.writeText(docxOutput.value);
});

// Live Word Counter
const counterInput = document.getElementById('counter-input');
counterInput.addEventListener('input', () => {
  const text = counterInput.value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const noSpace = text.replace(/\s/g, '').length;
  const mins = Math.max(1, Math.ceil(words / 200));

  document.getElementById('stat-words').textContent = `${words} words`;
  document.getElementById('stat-chars').textContent = `${chars} characters`;
  document.getElementById('stat-nospace').textContent = `${noSpace} chars (no spaces)`;
  document.getElementById('stat-read').textContent = words ? `~${mins} min read` : '0 min read';
});