from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent

SEO_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title}</title>
  <meta name="description" content="{desc}" />
  <link rel="stylesheet" href="/assets/css/tokens.css" />
  <link rel="stylesheet" href="/assets/css/main.css" />
</head>
<body>
  <div id="app-header"></div>
  <main class="container" style="max-width:860px;">
    <section class="hero">
      <h1>{h1}</h1>
      <p>{subtitle}</p>
      <div style="margin-top:1.25rem;">
        <a class="btn-primary" href="{cta_href}" style="padding:0.75rem 1.35rem; border-radius:8px; font-weight:700; text-decoration:none; display:inline-block;">
          {cta_text}
        </a>
      </div>
    </section>
    {body_html}
  </main>
  <div id="app-footer"></div>
  <script type="module" src="/assets/js/layout.js"></script>
</body>
</html>
"""

SEO_PAGES = {
    "upsc-photo-signature-resizer": {
        "title": "UPSC Photo & Signature Resizer (2026–27 Specs) — Free & On-Device | AtrangiLabs",
        "desc": "Resize UPSC CSE, CDS & NDA passport photo (350–500px, 20–200 KB), triple signature (20–100 KB), and PDFs under 300 KB—100% locally in your browser.",
        "h1": "UPSC Photo, Signature & PDF Resizer (2026–27)",
        "subtitle": "Prepare your exact UPSC CSE, CDS, NDA, and CAPF uploads in seconds—processed locally in your browser with zero file uploads.",
        "cta_href": "/exam-kit/?preset=upsc_cse",
        "cta_text": "Open UPSC Exam Form Kit →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>Official UPSC OTR &amp; Application Upload Specifications</h2>
      <p>The Union Public Service Commission (UPSC) enforces strict pixel and file-size checks during One-Time Registration (OTR) and exam form submission. Files outside the allowed KB range or aspect ratio are rejected immediately by the portal.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Passport Photograph:</strong> 350×350 px to 500×500 px (auto-sized to 400×400 px), <strong>20 KB – 200 KB</strong>, JPG/JPEG format.</li>
        <li><strong>Triple Signature:</strong> 350×350 px to 500×500 px, <strong>20 KB – 100 KB</strong>, JPG/JPEG format on plain white paper.</li>
        <li><strong>Photo ID &amp; Supporting Certificates:</strong> PDF format between <strong>20 KB and 300 KB</strong>.</li>
      </ul>
    </section>
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>Step-by-Step: How to Prepare Your UPSC Application Bundle</h2>
      <ol style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li>Click <strong>Open UPSC Exam Form Kit</strong> above to load the pre-configured UPSC CSE/NDA/CDS dimensions and KB targets.</li>
        <li>Select your passport photo, scanned signature, and Aadhaar/ID PDF from your phone or computer.</li>
        <li>Our client-side engine automatically scales dimensions, applies minimum-KB padding if a scan is too light, and compresses heavy PDFs without blurring text.</li>
        <li>Download all ready-to-upload files together in one organized ZIP archive.</li>
      </ol>
    </section>
    <section class="card">
      <h2>Frequently Asked Questions</h2>
      <p><strong>Are my Aadhaar card and photos uploaded to a server?</strong><br/>No. Every resize, compression, and ZIP creation happens inside your browser using JavaScript and HTML5 Canvas. Your personal documents never leave your device.</p>
      <p style="margin-top:0.75rem;"><strong>What if my scanned signature is under 20 KB?</strong><br/>UPSC rejects files smaller than 20 KB. AtrangiLabs automatically pads compliant JPEG metadata so your file sits safely inside the 20 KB–100 KB window without distorting the image.</p>
    </section>"""
    },
    "ssc-photo-signature-resizer": {
        "title": "SSC CGL / CHSL / MTS Photo & Signature Resizer (10–20 KB) | AtrangiLabs",
        "desc": "Resize SSC CGL, CHSL, MTS & GD signature (240×80 px, 10–20 KB), photo (20–50 KB), and marksheet PDFs locally in your browser.",
        "h1": "SSC CGL, CHSL & MTS Photo & Signature Resizer",
        "subtitle": "Hit SSC's strict 10–20 KB signature and 20–50 KB photo limits cleanly—processed directly on your device.",
        "cta_href": "/exam-kit/?preset=ssc_cgl",
        "cta_text": "Open SSC Exam Form Kit →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>Official SSC Portal Upload Requirements</h2>
      <p>Staff Selection Commission (SSC) portals for CGL, CHSL, MTS, GD Constable, and Junior Engineer require exact physical aspect ratios and tight KB limits. Blurry signatures or oversized JPEGs are one of the leading causes of application rejection.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Signature:</strong> 4.0 cm × 2.0 cm (<strong>240×80 px</strong>), strictly between <strong>10 KB and 20 KB</strong> in JPG/JPEG format.</li>
        <li><strong>Photograph (when file upload is enabled):</strong> 3.5 cm × 4.5 cm (<strong>275×354 px</strong>), between <strong>20 KB and 50 KB</strong> in JPG/JPEG format.</li>
        <li><strong>Certificates &amp; Marksheets:</strong> PDF format under <strong>200 KB</strong>.</li>
      </ul>
    </section>
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>How to Hit 10–20 KB Without Pixelation</h2>
      <ol style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li>Open the <strong>SSC Exam Form Kit</strong> preset above.</li>
        <li>Upload a well-lit photo of your signature signed in black or blue ink on unruled white paper.</li>
        <li>The tool crops and scales it to 240×80 px and runs binary-search JPEG quality tuning so it lands squarely between 12 KB and 19 KB.</li>
      </ol>
    </section>
    <section class="card">
      <h2>Frequently Asked Questions</h2>
      <p><strong>Does this work on Android and iPhone browsers?</strong><br/>Yes. You can snap a photo on your phone, open AtrangiLabs in Chrome or Safari, resize to exact SSC dimensions, and upload straight to ssc.gov.in.</p>
      <p style="margin-top:0.75rem;"><strong>Is there any daily limit or watermark?</strong><br/>None. All tools are unlimited, watermark-free, and process files locally on your device.</p>
    </section>"""
    },
    "exam-age-eligibility-calculator": {
        "title": "Government Exam Age & Eligibility Calculator (UPSC, SSC, RRB, IBPS) | AtrangiLabs",
        "desc": "Calculate your exact age in Years, Months & Days as of any official exam cutoff date with OBC, SC/ST, PwBD, and Ex-Servicemen category relaxations.",
        "h1": "Government Exam Age & Eligibility Calculator",
        "subtitle": "Check calendar-exact age in Years, Months, and Days against any UPSC, SSC, Banking, or State PSC cutoff date—with category relaxations built in.",
        "cta_href": "/calculators/",
        "cta_text": "Open Aspirant Calculators →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>Why Calendar-Exact Age Calculation Matters</h2>
      <p>Indian recruitment boards determine age eligibility using exact calendar intervals between your Date of Birth and a fixed cutoff date (such as <strong>1st January</strong> or <strong>1st August</strong> of the exam year). Missing the cutoff by a single day can disqualify an application after prelims or document verification.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Exact Breakdown:</strong> Displays your precise age in <strong>Years, Months, and Days</strong> on the official reckoning date.</li>
        <li><strong>Quick Cutoff Presets:</strong> One-tap buttons for Today, 1 Jan, and 1 Aug cutoff dates alongside any custom notification date.</li>
        <li><strong>Category Age Relaxations:</strong> Automatically adds standard upper-age relaxations for OBC (+3 yrs), SC/ST (+5 yrs), PwBD (+10 to +15 yrs), and Ex-Servicemen.</li>
      </ul>
    </section>
    <section class="card">
      <h2>Frequently Asked Questions</h2>
      <p><strong>How does UPSC calculate the age limit?</strong><br/>For UPSC Civil Services (CSE), age is typically reckoned as of <strong>1st August</strong> of the examination year. For example, a candidate must have attained 21 years and must not have attained 32 years (for General/EWS) on that date.</p>
      <p style="margin-top:0.75rem;"><strong>Can I also convert my university CGPA to percentage?</strong><br/>Yes—the Aspirant Calculators page includes an official CGPA-to-Percentage converter supporting CBSE/DU (×9.5), VTU, Mumbai University, Anna University, and custom multipliers.</p>
    </section>"""
    },
    "government-exam-form-kit-builder": {
        "title": "Government Exam Form Kit Builder (UPSC, SSC, NTA, RRB, IBPS) | AtrangiLabs",
        "desc": "Batch-prepare passport photos, signatures, thumb impressions, and PDF documents for UPSC, SSC, NTA JEE/NEET/CUET, RRB & IBPS in one private ZIP.",
        "h1": "Government Exam Form Kit Builder",
        "subtitle": "Stop resizing one file at a time across five sketchy websites. Batch-prep every photo, signature, and PDF for your exam in one local ZIP.",
        "cta_href": "/exam-kit/",
        "cta_text": "Launch Exam Form Kit →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>One Workspace for Every Major Indian Exam Board</h2>
      <p>Filling out Indian competitive exam forms usually means juggling four different file rules at once—specific pixel dimensions for your photo, a smaller KB window for your signature, a left-thumb impression for banking forms, and compressed PDFs for certificates.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Built-In Presets:</strong> Pre-loaded specs for <strong>UPSC CSE/NDA/CDS</strong>, <strong>SSC CGL/CHSL/MTS</strong>, <strong>NTA (JEE, NEET, CUET, UGC NET)</strong>, <strong>RRB NTPC/Group D</strong>, <strong>IBPS/SBI PO &amp; Clerk</strong>, and State PSCs.</li>
        <li><strong>Automatic Min-KB &amp; Max-KB Targeting:</strong> Guarantees your file isn't rejected for being too small or too large.</li>
        <li><strong>1-Click Exam Watch Integration:</strong> Clicking <em>Prepare Form Kit</em> on any live notice in <a href="/vacancies/">Exam Watch</a> automatically loads that notification's document rules.</li>
      </ul>
    </section>
    <section class="card">
      <h2>100% On-Device Document Privacy</h2>
      <p>Your caste certificates, marksheets, Aadhaar copies, and photographs contain sensitive personal data. AtrangiLabs processes everything locally inside your browser—nothing is ever transmitted to or stored on an external server.</p>
    </section>"""
    },
    "compress-pdf-under-200kb-online": {
        "title": "Compress PDF Under 200 KB / 300 KB Online — Free & Local | AtrangiLabs",
        "desc": "Shrink multi-page scanned PDFs under 100 KB, 200 KB, or 300 KB—or pad PDFs to a minimum KB—directly in your browser with optional B&W grayscale mode.",
        "h1": "Compress PDF to Exact KB Limits (Under 100 KB / 200 KB / 300 KB)",
        "subtitle": "Shrink heavy multi-page marksheet and certificate PDFs to exact upload limits—or pad tiny PDFs to a minimum KB—100% locally in your browser.",
        "cta_href": "/pdf/",
        "cta_text": "Open PDF Tools →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>Built for Strict Portal &amp; Email PDF Limits</h2>
      <p>Most online PDF compressors apply a blind "low/medium/high" setting that still leaves your 5-page marksheet PDF at 450 KB when a portal demands <strong>under 200 KB</strong> or <strong>300 KB</strong>. AtrangiLabs uses adaptive multi-page DPI and quality targeting to hit your exact KB ceiling.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Exact Max-KB &amp; Min-KB Control:</strong> Set both a ceiling (e.g., 200 KB) and an optional floor (e.g., 50 KB) so portals never reject a file as too small.</li>
        <li><strong>Grayscale (B&amp;W) Toggle:</strong> Cuts scanned text document size by up to 50% while keeping text sharp and readable.</li>
        <li><strong>All-in-One PDF Suite:</strong> Also convert phone photos to PDF, merge multiple PDFs losslessly, or split specific page ranges.</li>
      </ul>
    </section>
    <section class="card">
      <h2>Frequently Asked Questions</h2>
      <p><strong>Are my confidential PDFs uploaded to the cloud?</strong><br/>No. Rendering and compression happen locally in your browser using Mozilla <code>pdf.js</code> and <code>pdf-lib</code>. Your files stay strictly on your device.</p>
    </section>"""
    },
    "resize-image-exact-kb-online": {
        "title": "Resize Image to Exact KB & Pixels Online (JPG, PNG, WebP) | AtrangiLabs",
        "desc": "Resize photos to exact pixel dimensions and target KB limits (20 KB, 50 KB, 100 KB) with minimum-KB padding and AI background removal—100% locally.",
        "h1": "Resize & Compress Images to Exact KB Limits",
        "subtitle": "Hit exact pixel dimensions and strict Min/Max KB limits in JPG, JPEG, PNG, or WebP—plus 1-click AI background removal on your device.",
        "cta_href": "/image/",
        "cta_text": "Open Image Tools →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>Precision Pixel &amp; File-Size Control</h2>
      <p>Whether you are preparing an online application photo, optimizing product images, or converting WebP screenshots into standard JPEGs, AtrangiLabs gives you deterministic control over output dimensions and byte size.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Exact KB Targeting + Min-KB Padding:</strong> Automatically tunes compression to stay under your Max KB while padding safely above your Min KB.</li>
        <li><strong>`.jpg` and `.jpeg` Extension Toggle:</strong> Pick the exact file extension required by legacy upload forms.</li>
        <li><strong>Local AI Background Remover:</strong> Remove busy photo backgrounds directly in your browser without uploading portraits to third-party servers.</li>
      </ul>
    </section>
    <section class="card">
      <h2>Frequently Asked Questions</h2>
      <p><strong>Does resizing reduce image sharpness?</strong><br/>AtrangiLabs uses multi-step canvas downsampling and binary-search quality optimization so your photo uses the highest possible visual quality that still fits inside your target KB limit.</p>
    </section>"""
    },
    "ai-image-detector-free": {
        "title": "Free AI Image, Audio & Video Detector (C2PA Provenance) | AtrangiLabs",
        "desc": "Check if an image, audio clip, or video is AI-generated using a transparent 5-layer C2PA & forensics pipeline—100% locally in your browser.",
        "h1": "Free AI Image, Audio & Video Forensics Checker",
        "subtitle": "Skip black-box AI percentages. Inspect C2PA content credentials, camera hardware EXIF consistency, header chunks, and Error Level Analysis (ELA) on your device.",
        "cta_href": "/ai-checker/",
        "cta_text": "Open AI Forensics Checker →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>What Our 5-Layer Forensics Pipeline Inspects</h2>
      <p>Single-number "98% AI" detectors often fail on compressed social media photos or real camera shots. Instead of guessing, AtrangiLabs inspects five verifiable technical layers inside the file structure:</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>C2PA &amp; Content Credentials:</strong> Reads cryptographic provenance manifests embedded by OpenAI, Adobe Firefly, Google, and modern cameras.</li>
        <li><strong>Deep Header &amp; Chunk Parsing:</strong> Scans PNG tEXt/iTXt chunks, XMP blocks, and MP4/MP3 atoms for generator tags and ComfyUI/Stable Diffusion prompts.</li>
        <li><strong>Camera Hardware Consistency:</strong> Checks aperture, ISO, focal length, and sensor tags against real camera profiles.</li>
        <li><strong>Interactive ELA Heatmap:</strong> Visualizes Error Level Analysis differences to spot localized edits or compositing.</li>
        <li><strong>4:5 Forensic Scorecard:</strong> Exports a clean, shareable PNG summary card in one click.</li>
      </ul>
    </section>
    <section class="card">
      <h2>Scans 500 MB+ Videos in Milliseconds Locally</h2>
      <p>Because our binary reader slices file headers and provenance boxes directly in browser memory, even large MP4 and MOV videos are analyzed in under 20 ms without uploading a single byte.</p>
    </section>"""
    },
    "remove-exif-metadata-online": {
        "title": "Remove EXIF Metadata Online Free (Strip GPS & Camera Data) | AtrangiLabs",
        "desc": "Strip hidden GPS location, camera model, timestamps, and EXIF/XMP metadata from photos locally in your browser before sharing online.",
        "h1": "Remove EXIF & Photo Metadata Online",
        "subtitle": "Wipe hidden GPS coordinates, phone model, software tags, and timestamps from your images in one click—without uploading them to any server.",
        "cta_href": "/ai-checker/",
        "cta_text": "Open Metadata Stripper →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>What Hidden Data Lives Inside Your Photos?</h2>
      <p>Modern smartphones embed rich metadata inside every JPEG, PNG, and WebP file—including exact latitude/longitude GPS coordinates, device serial/model strings, lens settings, timestamps, and editing software history.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Complete Tag Removal:</strong> Strips EXIF, GPS, XMP, IPTC, C2PA, and embedded AI workflow chunks.</li>
        <li><strong>Clean Pixel Re-Encoding:</strong> Rebuilds a fresh image buffer directly inside your browser so zero hidden binary trailers survive.</li>
        <li><strong>Instant Copy &amp; Share:</strong> Copy the cleaned image straight to your clipboard for WhatsApp, X, Telegram, or Reddit.</li>
      </ul>
    </section>
    <section class="card">
      <h2>Why Strip Metadata Locally?</h2>
      <p>Uploading a private photo to an external server just to delete its GPS coordinates exposes the original file in transit. AtrangiLabs performs the entire cleanup locally inside your browser tab.</p>
    </section>"""
    },
    "video-to-gif-no-watermark": {
        "title": "Video to GIF Converter — Free, No Watermark, Local | AtrangiLabs",
        "desc": "Convert MP4, MOV, and WebM videos into crisp, looping GIFs with zero watermarks and no sign-up—100% locally in your browser.",
        "h1": "Free Video to GIF Converter (No Watermark)",
        "subtitle": "Turn MP4, MOV, or WebM clips into shareable reaction GIFs right in your browser—no watermarks, no accounts, and no upload queues.",
        "cta_href": "/meme-maker/",
        "cta_text": "Open Video to GIF Studio →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>Fast Clip-to-GIF Conversion in Your Browser</h2>
      <p>Most free GIF converters either stamp an ugly corner logo onto your clip or make you wait in a server encoding queue. AtrangiLabs renders frames directly from HTML5 Video onto a local canvas and encodes a clean, looping GIF on your device.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Precision Start &amp; End Sliders:</strong> Trim up to 10 seconds down to the exact reaction moment.</li>
        <li><strong>FPS &amp; Width Controls:</strong> Choose 10 or 15 FPS and 320px or 480px width to balance smoothness and file size.</li>
        <li><strong>Optional Burned-In Captions:</strong> Add crisp top/bottom meme text directly onto your looping GIF.</li>
      </ul>
    </section>
    <section class="card">
      <h2>Zero Watermarks, Always Free</h2>
      <p>Your exported GIFs belong to you—no branding bars, no sign-up walls, and no files uploaded to external servers.</p>
    </section>"""
    },
    "whatsapp-sticker-maker-online": {
        "title": "Free WhatsApp Sticker Maker Online (512×512 WebP, No Watermark) | AtrangiLabs",
        "desc": "Create custom 512×512 transparent WebP WhatsApp stickers and memes from any photo—100% locally in your browser with zero watermarks.",
        "h1": "Free WhatsApp Sticker & Meme Maker",
        "subtitle": "Turn any photo into a crisp, 512×512 WhatsApp-ready WebP sticker or multi-panel meme—100% client-side with zero watermarks.",
        "cta_href": "/meme-maker/",
        "cta_text": "Open Sticker & Meme Studio →",
        "body_html": """
    <section class="card" style="margin-bottom:1.25rem;">
      <h2>WhatsApp-Ready 512×512 WebP Stickers in Seconds</h2>
      <p>WhatsApp stickers require an exact <strong>512×512 pixel</strong> canvas with a transparent background and clean die-cut edges. AtrangiLabs gives you a live checkerboard preview so you can frame your sticker before exporting.</p>
      <ul style="margin:0.65rem 0 0; padding-left:1.25rem; display:grid; gap:0.45rem;">
        <li><strong>Die-Cut Shapes &amp; Borders:</strong> Choose Circle, Squircle, or Square cutouts with customizable border thickness and color.</li>
        <li><strong>Zoom, Pan &amp; Reaction Stamps:</strong> Fine-tune framing and add bold reaction text or emoji stamps.</li>
        <li><strong>4 Creative Modes in One Studio:</strong> Switch between 8-layout Meme Maker, Video to GIF, WhatsApp Sticker, and Live Reaction GIFs.</li>
      </ul>
    </section>
    <section class="card">
      <h2>Private &amp; Watermark-Free</h2>
      <p>All image editing happens locally in your browser—personal photos of friends and family stay on your device, and every export is completely free of watermarks.</p>
    </section>"""
    }
}

TOOL_GUIDES = {
    "pdf/index.html": """
    <section class="card" style="margin-top:2rem;">
      <h2>How AtrangiLabs PDF Tools Work</h2>
      <p>Every PDF operation on this page runs locally inside your browser using Mozilla <code>pdf.js</code> and <code>pdf-lib</code>. Your scanned marksheets, identity proofs, and certificates are never transmitted to any server.</p>
      <ul style="margin:0.6rem 0 0; padding-left:1.25rem; display:grid; gap:0.4rem;">
        <li><strong>Compress / Resize PDF:</strong> Iteratively tunes page render scale and JPEG quality to fit strict Max-KB limits (such as 100 KB, 200 KB, or 300 KB) or pads tiny PDFs above a Min-KB floor. Enable <strong>Grayscale (B&amp;W)</strong> to shrink text-heavy scans by up to 50%.</li>
        <li><strong>Images to PDF:</strong> Combines multiple JPG or PNG phone photos into a single ordered PDF sized to your target KB range.</li>
        <li><strong>Merge &amp; Split PDFs:</strong> Losslessly joins multiple PDFs or extracts specific page ranges (e.g., <code>1-3, 5</code>) instantaneously.</li>
      </ul>
    </section>""",
    "image/index.html": """
    <section class="card" style="margin-top:2rem;">
      <h2>How Exact-KB Image Resizing &amp; Local Background Removal Work</h2>
      <p>Government exam portals, job boards, and e-commerce forms routinely reject images that exceed a strict KB ceiling or fall below a minimum KB threshold. AtrangiLabs solves both locally in your browser.</p>
      <ul style="margin:0.6rem 0 0; padding-left:1.25rem; display:grid; gap:0.4rem;">
        <li><strong>Exact Dimensions &amp; KB Targeting:</strong> Resizes to your exact pixel width/height and runs binary-search compression to hit your Max KB—plus safe metadata padding if a Min KB is specified.</li>
        <li><strong>Format &amp; Extension Control:</strong> Export clean <code>.jpg</code>, <code>.jpeg</code>, <code>.png</code>, or <code>.webp</code> files in one click.</li>
        <li><strong>On-Device AI Background Remover:</strong> Runs an in-browser segmentation model to isolate subjects cleanly without uploading photos to external cloud APIs.</li>
      </ul>
    </section>""",
    "docs/index.html": """
    <section class="card" style="margin-top:2rem;">
      <h2>About AtrangiLabs Document &amp; Text Utilities</h2>
      <p>Convert drafts, notes, and Word files into clean, print-ready PDFs or analyze text statistics directly inside your browser—with zero account logins or cloud storage.</p>
      <ul style="margin:0.6rem 0 0; padding-left:1.25rem; display:grid; gap:0.4rem;">
        <li><strong>DOCX / Markdown / TXT to PDF:</strong> Renders clean typography into downloadable PDFs locally on your device.</li>
        <li><strong>Instant Word, Character &amp; Reading-Time Counter:</strong> Useful for essay practice, UPSC/SSC descriptive paper word-limit checks, and editorial drafting.</li>
      </ul>
    </section>""",
    "calculators/index.html": """
    <section class="card" style="margin-top:2rem;">
      <h2>How Exam Age Eligibility &amp; CGPA Conversions Are Calculated</h2>
      <p>Recruitment notifications specify an exact reckoning date (commonly <strong>1st January</strong> or <strong>1st August</strong>) on which minimum and maximum age limits are evaluated.</p>
      <ul style="margin:0.6rem 0 0; padding-left:1.25rem; display:grid; gap:0.4rem;">
        <li><strong>Calendar-Exact Interval:</strong> Computes exact Years, Months, and Days between your Date of Birth and the exam cutoff date, accounting for leap years and varying month lengths.</li>
        <li><strong>Category Relaxations:</strong> Automatically adjusts the upper age limit for OBC (+3 years), SC/ST (+5 years), PwBD, and Ex-Servicemen categories.</li>
        <li><strong>Official CGPA Formulas:</strong> Converts 10-point CGPA scores into percentage using university-specific formulas (including CBSE/DU ×9.5, VTU, Mumbai University, and Anna University).</li>
      </ul>
    </section>""",
    "exam-kit/index.html": """
    <section class="card" style="margin-top:2rem;">
      <h2>How the Exam Form Kit Builder Works</h2>
      <p>Instead of resizing your photo, signature, thumb impression, and PDFs separately across multiple tools, the Exam Form Kit Builder applies your exam board's exact rules in one batch and packages everything into a ready-to-upload ZIP file.</p>
      <ul style="margin:0.6rem 0 0; padding-left:1.25rem; display:grid; gap:0.4rem;">
        <li><strong>Board-Accurate Presets:</strong> Supports UPSC CSE/NDA/CDS, SSC CGL/CHSL/MTS, NTA (JEE, NEET, CUET, UGC NET), RRB, IBPS/SBI, and State PSC specifications.</li>
        <li><strong>100% Client-Side Processing:</strong> Your personal photographs, signatures, and identity PDFs are processed strictly inside browser memory and never touch a server.</li>
      </ul>
    </section>""",
    "ai-checker/index.html": """
    <section class="card" style="margin-top:2rem;">
      <h2>How Our 5-Layer Media Forensics Pipeline Works</h2>
      <p>Rather than relying on opaque black-box guesses, AtrangiLabs inspects verifiable structural, cryptographic, and visual evidence embedded inside image, audio, and video files directly on your device.</p>
      <ul style="margin:0.6rem 0 0; padding-left:1.25rem; display:grid; gap:0.4rem;">
        <li><strong>Layer 1 — C2PA Provenance:</strong> Checks for cryptographic Content Credentials signed by AI generators or camera manufacturers.</li>
        <li><strong>Layer 2 — Header &amp; Chunk Inspection:</strong> Parses EXIF, XMP, PNG text chunks, and MP4/MP3 atoms for generator metadata and embedded prompts.</li>
        <li><strong>Layer 3 — Camera Sensor Physics:</strong> Evaluates focal length, aperture, ISO, and device consistency.</li>
        <li><strong>Layer 4 &amp; 5 — Error Level Analysis &amp; Re-Compression:</strong> Highlights compression anomalies and social-platform re-encoding signatures, plus a 1-click Metadata Stripper to wipe GPS and EXIF tags locally.</li>
      </ul>
    </section>""",
    "meme-maker/index.html": """
    <section class="card" style="margin-top:2rem;">
      <h2>About the Meme, Video-to-GIF &amp; Sticker Studio</h2>
      <p>Create high-resolution memes, looping reaction GIFs, and 512×512 WhatsApp stickers directly inside your browser—with zero watermarks and zero server uploads.</p>
      <ul style="margin:0.6rem 0 0; padding-left:1.25rem; display:grid; gap:0.4rem;">
        <li><strong>8 Meme Layouts:</strong> Classic Impact, Social Caption, 2-Panel Split, Breaking News, Quote/Hot Take, Demotivational, 4-Panel Grid, and Text Reaction.</li>
        <li><strong>Local Video-to-GIF:</strong> Trim MP4, WebM, or MOV clips up to 10 seconds and export crisp GIFs at 10 or 15 FPS.</li>
        <li><strong>WhatsApp WebP &amp; Live Reaction GIFs:</strong> Build die-cut 512×512 transparent WebP stickers or animated reaction GIFs ready for WhatsApp, Telegram, X, and Reddit.</li>
      </ul>
    </section>"""
}

# 1. Write all 10 SEO landing pages (6 upgraded + 4 new)
for slug, data in SEO_PAGES.items():
    out_dir = ROOT / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "index.html").write_text(SEO_TEMPLATE.format(**data).strip() + "\n", encoding="utf-8")
    print(f"Updated SEO page: /{slug}/")

# 2. Inject 'How It Works' section into the 7 main tool pages (idempotent)
MARKER = "<!-- SEO_HOW_IT_WORKS -->"
for rel_path, section_html in TOOL_GUIDES.items():
    fpath = ROOT / rel_path
    if not fpath.exists():
        continue
    html = fpath.read_text(encoding="utf-8")
    if MARKER in html:
        print(f"Already updated tool page: {rel_path}")
        continue
    block = f"\n  {MARKER}\n{section_html}\n  </main>"
    if "</main>" in html:
        html = html.replace("</main>", block, 1)
        fpath.write_text(html, encoding="utf-8")
        print(f"Added guide section to: {rel_path}")

# 3. Update sitemap.xml with any missing URLs
sitemap_path = ROOT / "sitemap.xml"
if sitemap_path.exists():
    sm = sitemap_path.read_text(encoding="utf-8")
    added = 0
    for slug in SEO_PAGES:
        loc = f"https://atrangilabs.com/{slug}/"
        if loc not in sm:
            sm = sm.replace("</urlset>", f"  <url><loc>{loc}</loc></url>\n</urlset>")
            added += 1
    if added:
        sitemap_path.write_text(sm, encoding="utf-8")
        print(f"Added {added} new URLs to sitemap.xml")