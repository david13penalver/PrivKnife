> **5-Viewport UX, accessibility & brand remediation** · [Specs 147–155 and execution order](UX_AUDIT_REMEDIATION_ROADMAP.md). Start with [Spec 147](147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md).
>
> **Spec 115 audit remediation** · [Specs 135–146 and execution order](SPEC_115_REMEDIATION_ROADMAP.md). Start with [Spec 135](135%20-%20Spec%20115%20Audit%20Remediation%20-%20Reproducible%20Audit%20Baseline%20and%20Browser%20Workflows/spec.md).
>
> **Earlier audit remediation** · [Specs 92–102 and execution order](AUDIT_REMEDIATION_ROADMAP.md).

# PrivKnife Specifications & Roadmap Index

> **Directory Purpose**: This directory contains the complete technical specifications and blueprints for all tools planned in **PrivKnife**, structured in their exact recommended implementation order.

Each subfolder contains:
- **`spec.md`**: Complete markdown technical specification (product strategy, MVP prompts, UI layout specifications, data pipelines, client-side libraries, and algorithms).
- **`*.docx`**: Original reference blueprint.

---

## 📅 The Implementation Calendar

```mermaid
gantt
    title PrivKnife Phased Implementation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Privacy Identity
    01 EXIF Metadata Stripper       :p1_1, 2026-10-11, 2d
    02 Cryptographic Hash & UUID     :p1_2, after p1_1, 2d
    03 CSV to JSON/SQL Converter     :p1_3, after p1_2, 2d
    section Phase 2: PDF & Documents
    04 PDF Merger & Splitter         :p2_1, after p1_3, 3d
    05 PDF Redaction & Anonymizer    :p2_2, after p2_1, 3d
    06 Client-Side Invoice Maker     :p2_3, after p2_2, 3d
    07 Graph & Dot Grid Paper        :p2_4, after p2_3, 2d
    08 Avery Barcode & Label Sheet   :p2_5, after p2_4, 2d
    09 Foldable Table Tent Maker     :p2_6, after p2_5, 2d
    section Phase 3: Canvas & Images
    10 Batch Image Compressor        :p3_1, after p2_6, 3d
    11 Favicon & App Icon Suite      :p3_2, after p3_1, 2d
    12 Open Graph Card Maker         :p3_3, after p3_2, 2d
    13 Palette & Contrast Checker    :p3_4, after p3_3, 2d
    14 CSS Mesh Gradient Maker       :p3_5, after p3_4, 2d
    section Phase 4: Developer Tools
    15 Subtitle Timestamp Shifter    :p4_1, after p3_5, 2d
    16 Universal Calendar Linker     :p4_2, after p4_1, 1d
    17 Email Signature Generator     :p4_3, after p4_2, 2d
    18 Robots.txt & Sitemap Builder  :p4_4, after p4_3, 2d
    19 Markdown Cheatsheet PDF       :p4_5, after p4_4, 2d
    section Phase 5: Audio & Video
    20 Audio BPM & Key Detector      :p5_1, after p4_5, 3d
    21 Soundwave Art Maker           :p5_2, after p5_1, 2d
    22 Video to GIF & Clip Trimmer   :p5_3, after p5_2, 3d
    section Phase 6: 3D Fabrication
    23 Screenshot Mockup Studio      :p6_1, after p5_3, 3d
    24 3D QR Stand & Keychain        :p6_2, after p6_1, 3d
    25 Custom Cookie Cutter 3D       :p6_3, after p6_2, 3d
    26 Desk Wedge & Nameplate        :p6_4, after p6_3, 3d
    section Phase 7: Advanced & AI
    27 Background Removal AI         :p7_1, after p6_4, 4d
    28 Global DNS Propagation DoH    :p7_2, after p7_1, 3d
    29 Core Web Vitals Checker       :p7_3, after p7_2, 2d
    section Phase 8: Batch 2 3D Parametric Fabrication
    31 Parametric Lamp Designer      :p8_1, after p7_3, 3d
    32 Curved 3D Lithophane Maker    :p8_2, after p8_1, 3d
    33 Gridfinity Drawer Bin         :p8_3, after p8_2, 3d
    34 Electronics Box Enclosure     :p8_4, after p8_3, 3d
    35 Under-Desk Clamp Generator    :p8_5, after p8_4, 2d
    36 IKEA Skadis Hook Maker        :p8_6, after p8_5, 2d
    37 Geometric Plant Pot           :p8_7, after p8_6, 2d
    38 Braille & ADA Tactile Sign    :p8_8, after p8_7, 3d
    39 Keycap & Switch Tester        :p8_9, after p8_8, 3d
    40 Cappuccino Stencil Maker      :p8_10, after p8_9, 2d
    41 Pet ID Tag Generator          :p8_11, after p8_10, 2d
    42 Honeycomb Storage Wall Insert :p8_12, after p8_11, 2d
    section Phase 9: Batch 2 Privacy, Media & Documents
    43 Passport Biometric Photo      :p9_1, after p8_12, 2d
    44 HEIC & AVIF Batch Converter   :p9_2, after p9_1, 2d
    45 Client-Side PDF Signer        :p9_3, after p9_2, 3d
    46 Face & Plate Privacy Blur     :p9_4, after p9_3, 2d
    47 Local OCR Text Extractor      :p9_5, after p9_4, 3d
    48 Zero-Knowledge File Vault     :p9_6, after p9_5, 3d
    49 PII Scrubber & Anonymizer     :p9_7, after p9_6, 3d
    50 Bank Statement CSV Converter  :p9_8, after p9_7, 2d
    51 Audio Trimmer & Booster       :p9_9, after p9_8, 2d
    52 Video Compressor & Resizer    :p9_10, after p9_9, 3d
    section Phase 10: Batch 2 Dev, Design & Blueprints
    53 Nutrition Label Maker         :p10_1, after p9_10, 2d
    54 SVG Optimizer & Code Exporter :p10_2, after p10_1, 2d
    55 Side-by-Side Diff Checker     :p10_3, after p10_2, 2d
    56 Web Font Subsetter WOFF2      :p10_4, after p10_3, 2d
    57 Seamless Texture Generator    :p10_5, after p10_4, 2d
    58 2D Floor Plan Scaler          :p10_6, after p10_5, 3d
    59 Emergency Recovery Kit Sheet  :p10_7, after p10_6, 2d
    60 CSV to Vector Chart Builder   :p10_8, after p10_7, 2d
```

---

## 🗂️ Master Specifications Catalog

| # | Spec Folder | Category | Deliverable | Client-Side Tech Stack | Status |
| **00** | [00 - Platform, SEO & Production Readiness](00%20-%20Platform,%20SEO%20&%20Production%20Readiness/spec.md) | Core / SEO | 404, Meta/OG, Sitemap, Legal | Angular Services, WCAG 2.1 AA | [x] |
| **01** | [01 - EXIF & Privacy Metadata Stripper](01%20-%20EXIF%20&%20Privacy%20Metadata%20Stripper/spec.md) | Privacy | Metadata-free `.jpg` / `.png` | `piexifjs`, Canvas API, File API | [x] |
| **02** | [02 - Cryptographic Hash & UUID Batch Generator](02%20-%20Cryptographic%20Hash%20&%20UUID%20Batch%20Generator/spec.md) | Privacy / Dev | Bulk SHA-256, MD5, UUIDv4 | Native `crypto.subtle` (Web Crypto) | [x] |
| **03** | [03 - CSV - Excel to JSON, SQL & Markdown Converter](03%20-%20CSV%20-%20Excel%20to%20JSON,%20SQL%20&%20Markdown%20Converter/spec.md) | Dev / Data | `.sql`, `.json`, `.md` exports | `PapaParse`, pure JavaScript | [x] |
| **04** | [04 - PDF Merger, Splitter & Page Organizer](04%20-%20PDF%20Merger,%20Splitter%20&%20Page%20Organizer/spec.md) | Documents | Reordered / merged `.pdf` | `pdf-lib`, `PDF.js` | [x] |
| **05** | [05 - PDF Redaction & Anonymizer](05%20-%20PDF%20Redaction%20&%20Anonymizer/spec.md) | Privacy | Flattened sanitized `.pdf` | `PDF.js`, Canvas 2D Redaction | [x] |
| **06** | [06 - Instant Client-Side Invoice & Receipt Maker](06%20-%20Instant%20Client-Side%20Invoice%20&%20Receipt%20Maker/spec.md) | Documents | Clean vector `.pdf` | `jspdf`, `localStorage` | [x] |
| **07** | [07 - Custom Printable Graph & Dot Grid Paper](07%20-%20Custom%20Printable%20Graph%20&%20Dot%20Grid%20Paper/spec.md) | Documents | Precision vector grid `.pdf` | `jspdf` vector lines | [x] |
| **08** | [08 - Avery Barcode & Label Sheet Generator](08%20-%20Avery%20Barcode%20&%20Label%20Sheet%20Generator/spec.md) | Documents | Grid sticker sheet `.pdf` | `JsBarcode`, `jspdf` | [x] |
| **09** | [09 - Foldable Table Tent & Counter Sign Maker](09%20-%20Foldable%20Table%20Tent%20&%20Counter%20Sign%20Maker/spec.md) | Documents | Foldable A4/Letter `.pdf` | `jspdf`, SVG DOM rendering | [x] |
| **10** | [10 - Batch Image Compressor & WebP Converter](10%20-%20Batch%20Image%20Compressor%20&%20WebP%20Converter/spec.md) | Media | Compressed `.webp` / `.zip` | Canvas API, WASM / Worker, `JSZip` | [x] |
| **11** | [11 - App Icon & Favicon Suite Generator](11%20-%20App%20Icon%20&%20Favicon%20Suite%20Generator/spec.md) | Media | Icon bundle `.zip` + manifest | Canvas API, `JSZip` | [x] |
| **12** | [12 - Social Share (Open Graph) Card Maker](12%20-%20Social%20Share%20(Open%20Graph)%20Card%20Maker/spec.md) | Media | 1200×630 `.png` / `.webp` | Canvas API, SVG rendering | [x] |
| **13** | [13 - Color Palette Extractor & Contrast Checker](13%20-%20Color%20Palette%20Extractor%20&%20Contrast%20Checker/spec.md) | Design | Palette `.json` + WCAG report | `ColorThief`, Canvas pixel sampling | [x] |
| **14** | [14 - CSS Mesh Gradient & Glassmorphism Code Maker](14%20-%20CSS%20Mesh%20Gradient%20&%20Glassmorphism%20Code%20Maker/spec.md) | Dev / Design | Copy-ready CSS / Tailwind | Canvas shader, CSS backdrop-filter | [x] |
| **15** | [15 - Subtitles Timestamp Shifter & SRT-VTT Converter](15%20-%20Subtitles%20Timestamp%20Shifter%20&%20SRT-VTT%20Converter/spec.md) | Media | Re-synced `.srt` / `.vtt` | Regex time parsing, File API | [x] |
| **16** | [16 - Universal Event & .ics Calendar Linker](16%20-%20Universal%20Event%20&%20.ics%20Calendar%20Linker/spec.md) | Dev | `.ics` file + calendar URLs | RFC 5545 format, Blob API | [x] |
| **17** | [17 - HTML Email Signature Generator](17%20-%20HTML%20Email%20Signature%20Generator/spec.md) | Dev | Raw HTML + Rich-text copy | DOM Table renderer, Clipboard API | [x] |
| **18** | [18 - Robots.txt & XML Sitemap Builder](18%20-%20Robots.txt%20&%20XML%20Sitemap%20Builder/spec.md) | Dev | `robots.txt` / `sitemap.xml` | `DOMParser`, `XMLSerializer` | [x] |
| **19** | [19 - Markdown to Academic - Tech PDF Cheatsheet](19%20-%20Markdown%20to%20Academic%20-%20Tech%20PDF%20Cheatsheet/spec.md) | Documents | Multi-column cheatsheet `.pdf` | `marked.js`, `highlight.js`, `jspdf` | [x] |
| **20** | [20 - Audio BPM, Pitch & Key Tap Detector](20%20-%20Audio%20BPM,%20Pitch%20&%20Key%20Tap%20Detector/spec.md) | Audio | Real-time BPM readout | Web Audio API (`AudioContext`) | [x] |
| **21** | [21 - Spotify Code & Soundwave Art Maker](21%20-%20Spotify%20Code%20&%20Soundwave%20Art%20Maker/spec.md) | Audio | Scalable `.svg` / `.pdf` | Web Audio API, SVG rendering | [x] |
| **22** | [22 - Video to GIF & Clip Trimmer](22%20-%20Video%20to%20GIF%20&%20Clip%20Trimmer/spec.md) | Video | Animated `.gif` / `.mp4` | GIF89a LZW, HTML5 Canvas, MediaRecorder | [x] |
| **23** | [23 - App Screenshot Mockup Studio](23%20-%20App%20Screenshot%20Mockup%20Studio/spec.md) | Media | 3D device frame `.png` | HTML5 2.5D Canvas, Perspective Affine Math | [x] |
| **24** | [24 - 3D QR Stand & Keychain Generator](24%20-%203D%20QR%20Stand%20&%20Keychain%20Generator/spec.md) | 3D | Dual-color `.3mf` / `.stl` | `Three.js`, `three-bvh-csg`, `qrcode` | [x] |
| **25** | [25 - Custom Cookie Cutter & Stamp 3D Maker](25%20-%20Custom%20Cookie%20Cutter%20&%20Stamp%203D%20Maker/spec.md) | 3D | Cutter / stamp `.stl` / `.3mf` | `ClipperLib` (2D offset), `Three.js` | [x] |
| **26** | [26 - Parametric Desk Wedge & Nameplate Maker](26%20-%20Parametric%20Desk%20Wedge%20&%20Nameplate%20Maker/spec.md) | 3D | Multi-color `.3mf` | `Three.js` CSG, `FontLoader` | [x] |
| **27** | [27 - Automated Background Removal (High Quality)](27%20-%20Automated%20Background%20Removal%20(High%20Quality)/spec.md) | Media | Transparent cutout `.png` | ONNX Runtime Web (`WebGPU` / WASM) | [x] |
| **28** | [28 - Global DNS Propagation & WHOIS Checker](28%20-%20Global%20DNS%20Propagation%20&%20WHOIS%20Checker/spec.md) | Dev | DNS records table | Browser DNS-over-HTTPS (DoH) | [x] |
| **29** | [29 - Website Performance - Core Web Vitals Checker](29%20-%20Website%20Performance%20-%20Core%20Web%20Vitals%20Checker/spec.md) | Dev | Audit score & diagnostic tips | Direct PageSpeed API / Navigation Timing | [x] |
| **30** | [30 - Multi-Language Internationalization (i18n)](30%20-%20Multi-Language%20Internationalization%20(i18n)/spec.md) | Platform / i18n | Client-side i18n engine & Spanish locale | Angular Signals, Dynamic ES Imports, LocalStorage | [ ] |
| **31** | [31 - QA Logic Audit & Defect Remediation](31%20-%20QA%20Logic%20Audit%20&%20Defect%20Remediation/spec.md) | Quality Assurance | Cross-Tool Logic Audit, Card Header Projection & Privacy Fixes | Chromium Headless, Angular Signals, CSP & Error Boundaries | [x] |
| **32** | [32 - Mobile First UX & Responsive Remediation](32%20-%20Mobile%20First%20UX%20&%20Responsive%20Remediation/spec.md) | UX / Responsive | Mobile Audit, Zero Horizontal Overflow, 3D Grid Breakpoint & Touch Targets | BEM SASS, Mobile Breakpoints, CSS Grid `min-width: 0`, Touch Targets | [x] |

---


### 🚀 Batch 2 Specifications Catalog (Tools 31–60)

| # | Spec Folder | Category | Deliverable | Client-Side Tech Stack | Status |
|---|---|---|---|---|:---:|
| **31** | [31 - 3D Parametric Lamp & Lampshade Designer](31%20-%203D%20Parametric%20Lamp%20%26%20Lampshade%20Designer/spec.md) | 3D Fabrication | Manifold .stl & multi-component .3mf (socket collar + shade body) + 3D rendering preview | Three.js, three-bvh-csg, STLExporter, 3MFExporter, JSZip, Web Workers | [x] |
| **32** | [32 - Curved & Flat 3D Lithophane Maker](32%20-%20Curved%20%26%20Flat%203D%20Lithophane%20Maker/spec.md) | 3D Fabrication | Precision .stl / .3mf lithophane mesh + real-time backlit preview simulation | HTML5 Canvas (luminance mapping 0.299R+0.587G+0.114B), Three.js (custom displacement heightmap), STLExporter, 3MFExporter | [x] |
| **33** | [33 - Gridfinity & Modular Drawer Bin Generator](33%20-%20Gridfinity%20%26%20Modular%20Drawer%20Bin%20Generator/spec.md) | 3D Fabrication | Gridfinity-compliant manifold .stl and multi-material .3mf bin meshes | Three.js, three-bvh-csg, STLExporter, 3MFExporter | [x] |
| **34** | [34 - Parametric Electronics Box & Snap-Fit Enclosure](34%20-%20Parametric%20Electronics%20Box%20%26%20Snap-Fit%20Enclosure/spec.md) | 3D Fabrication | 2-part .stl or multi-part .3mf (base enclosure + lid) with 0.2mm clearance tolerances | Three.js, three-bvh-csg, STLExporter, 3MFExporter | [x] |
| **35** | [35 - Under-Desk Clamp & Cable Management Generator](35%20-%20Under-Desk%20Clamp%20%26%20Cable%20Management%20Generator/spec.md) | 3D Fabrication | Clamp body .stl + threaded clamping bolt knob .stl / .3mf assembly | Three.js (parametric helix threads & extruded C-profile), three-bvh-csg, STLExporter, 3MFExporter | [x] |
| **36** | [36 - IKEA Skadis & Pegboard Hook_Holder Maker](36%20-%20IKEA%20Skadis%20%26%20Pegboard%20Hook_Holder%20Maker/spec.md) | 3D Fabrication | Manifold .stl / .3mf with built-in IKEA Skådis prongs or standard pegboard lugs | Three.js, three-bvh-csg, STLExporter, 3MFExporter | [x] |
| **37** | [37 - Geometric Plant Pot & Self-Watering Planter](37%20-%20Geometric%20Plant%20Pot%20%26%20Self-Watering%20Planter/spec.md) | 3D Fabrication | Outer decorative pot .stl, inner drainage reservoir liner .stl, and multi-part .3mf | Three.js (procedural polygon lathe & twist geometry, CSG), STLExporter, 3MFExporter | [x] |
| **38** | [38 - Braille & ADA Tactile Door Sign Generator](38%20-%20Braille%20%26%20ADA%20Tactile%20Door%20Sign%20Generator/spec.md) | 3D Fabrication | Multi-color .3mf (base plate + tactile raised text + Braille spheres) + standalone .stl | Three.js, FontLoader, Grade 2 Braille Unicode transliteration algorithm, three-bvh-csg, 3MFExporter | [x] |
| **39** | [39 - Custom Mechanical Keycap & Switch Tester Maker](39%20-%20Custom%20Mechanical%20Keycap%20%26%20Switch%20Tester%20Maker/spec.md) | 3D Fabrication | Multi-color .3mf keycap (shell + legend + MX cross stem) and switch tester tray .stl | Three.js, three-bvh-csg, FontLoader, STLExporter, 3MFExporter | [x] |
| **40** | [40 - Cappuccino Stencil & Airbrush Template Maker](40%20-%20Cappuccino%20Stencil%20%26%20Airbrush%20Template%20Maker/spec.md) | 3D Fabrication | Food-safe 3D printable .stl stencil + laser-ready vector .svg | HTML5 Canvas, Potrace/ClipperLib (island bridging algorithm), Three.js (2.5D extrusion), STLExporter, SVG DOM | [x] |
| **41** | [41 - Pet ID Tag & Collar Slide-On Generator](41%20-%20Pet%20ID%20Tag%20%26%20Collar%20Slide-On%20Generator/spec.md) | 3D Fabrication | Dual-color .3mf (base plate + embossed high-contrast typography) + standalone .stl | Three.js, three-bvh-csg, FontLoader, STLExporter, 3MFExporter | [x] |
| **42** | [42 - Honeycomb Storage Wall (HSW) Insert & Adapter](42%20-%20Honeycomb%20Storage%20Wall%20%28HSW%29%20Insert%20%26%20Adapter/spec.md) | 3D Fabrication | Dimensionally accurate HSW-compatible manifold .stl and .3mf insert files | Three.js (parametric HSW hexagonal prisms and retention click-tabs), three-bvh-csg, STLExporter, 3MFExporter | [x] |
| **43** | [43 - Passport, Visa & ID Biometric Photo Maker](43%20-%20Passport%2C%20Visa%20%26%20ID%20Biometric%20Photo%20Maker/spec.md) | Media / Images | 300 DPI 4x6" / A4 print sheet .jpg / .pdf with cut guidelines + single compliance .jpg | HTML5 Canvas API, jsPDF, Web Workers, File API | [x] |
| **44** | [44 - HEIC & AVIF to JPG_PNG Batch Converter](44%20-%20HEIC%20%26%20AVIF%20to%20JPG_PNG%20Batch%20Converter/spec.md) | Media / Images | Converted .jpg / .png image files or packaged .zip archive | heic2any / libheif WASM, HTML5 Canvas / ImageBitmap (native AVIF decoding), JSZip, Web Workers | [x] |
| **45** | [45 - Client-Side PDF Signer, Date Stamper & Initials](45%20-%20Client-Side%20PDF%20Signer%2C%20Date%20Stamper%20%26%20Initials/spec.md) | Documents / PDF | Flattened, digitally embedded .pdf document with vector signatures & stamps | pdf-lib, PDF.js, HTML5 Canvas (smooth signature drawing with quadratic Bezier curves), File API | [x] |
| **46** | [46 - Face & License Plate Privacy Blur Tool](46%20-%20Face%20%26%20License%20Plate%20Privacy%20Blur%20Tool/spec.md) | Privacy / Security | Privacy-sanitized .jpg / .png image with irreversible pixelation/blur and stripped EXIF | HTML5 Canvas API (mosaic pixelation, box blur, blackout censor blocks), FaceDetector API, File API | [x] |
| **47** | [47 - Local OCR Image & Scanned PDF to Text_Word](47%20-%20Local%20OCR%20Image%20%26%20Scanned%20PDF%20to%20Text_Word/spec.md) | Documents / PDF | Extracted Plain Text (.txt), formatted Markdown (.md), or Word document (.docx) | tesseract.js (client-side WebAssembly Web Worker), PDF.js (rendering scanned pages to canvas), Blob API | [x] |
| **48** | [48 - Zero-Knowledge File Encryptor & Vault](48%20-%20Zero-Knowledge%20File%20Encryptor%20%26%20Vault/spec.md) | Privacy / Security | Encrypted authenticated container (.priv / .enc) or decrypted original source file | Web Crypto API (window.crypto.subtle: AES-256-GCM, PBKDF2 with 600,000 iterations, SHA-256), Streams API | [x] |
| **49** | [49 - PII Log & CSV Scrubber _ Data Anonymizer](49%20-%20PII%20Log%20%26%20CSV%20Scrubber%20_%20Data%20Anonymizer/spec.md) | Privacy / Security | Sanitized server log text / masked CSV / JSON + redaction audit report | Pure TypeScript regex pattern matching engine, PapaParse (CSV streaming), Web Crypto (salted pseudonymization) | [x] |
| **50** | [50 - Bank Statement CSV _ OFX to Excel & QIF Converter](50%20-%20Bank%20Statement%20CSV%20_%20OFX%20to%20Excel%20%26%20QIF%20Converter/spec.md) | Dev / Data | Standardized .csv, Excel .xlsx, or Quicken .qif file | Pure TypeScript financial parser, PapaParse, XMLParser (OFX/QFX SGML & XML parsing), SheetJS / XLSX builder | [x] |
| **51** | [51 - Audio Trimmer, Volume Booster & Ringtone Maker](51%20-%20Audio%20Trimmer%2C%20Volume%20Booster%20%26%20Ringtone%20Maker/spec.md) | Audio / Video | Trimmed & volume-boosted .mp3, .wav, or .m4r (iPhone ringtone) audio file | Web Audio API (AudioContext, OfflineAudioContext, GainNode, DynamicsCompressorNode), pure JS WAV encoder, lamejs MP3 encoder | [x] |
| **52** | [52 - Client-Side Video Compressor & Social Resizer](52%20-%20Client-Side%20Video%20Compressor%20%26%20Social%20Resizer/spec.md) | Audio / Video | Compressed .mp4 / .webm video guaranteed to satisfy target byte constraints | WebCodecs API / MediaRecorder or ffmpeg.wasm in Web Worker, HTML5 Video & Canvas API | [x] |
| **53** | [53 - FDA _ EU Nutrition Facts & Supplement Label Maker](53%20-%20FDA%20_%20EU%20Nutrition%20Facts%20%26%20Supplement%20Label%20Maker/spec.md) | Documents / PDF | Pixel-perfect vector .svg, 300 DPI print-ready .png, and vector .pdf | SVG vector DOM generator, HTML5 Canvas API (rasterization at 300 DPI), jsPDF | [x] |
| **54** | [54 - SVG Optimizer, Path Cleaner & React_Vue Exporter](54%20-%20SVG%20Optimizer%2C%20Path%20Cleaner%20%26%20React_Vue%20Exporter/spec.md) | Dev / Data | Clean minified .svg, ready-to-paste React JSX/TSX or Vue 3 component code | SVGO-browser (client-side SVG optimization plugins), DOMParser, XMLSerializer, Canvas visual diff | [x] |
| **55** | [55 - Side-by-Side Code & Contract Diff Checker](55%20-%20Side-by-Side%20Code%20%26%20Contract%20Diff%20Checker/spec.md) | Dev / Data | Visual split/inline comparison, exportable HTML diff report, unified .diff / .patch file | jsdiff (Myers diff algorithm), highlight.js syntax highlighting, DOM virtualization | [x] |
| **56** | [56 - Web Font Subsetter & TTF_OTF to WOFF2 Converter](56%20-%20Web%20Font%20Subsetter%20%26%20TTF_OTF%20to%20WOFF2%20Converter/spec.md) | Dev / Data | Ultra-compact .woff2 font file + copy-ready @font-face CSS snippet | opentype.js / fontkit, Google Brotli / WOFF2 WASM encoder, Blob API | [x] |
| **57** | [57 - Seamless Tileable Texture & Pattern Generator](57%20-%20Seamless%20Tileable%20Texture%20%26%20Pattern%20Generator/spec.md) | Media / Images | Seamless diffuse .png, normal map .png, and CSS background-repeat snippet | HTML5 Canvas API (frequency domain / wrap-around synthesis / Sobel filters), Three.js (interactive 3D preview) | [x] |
| **58** | [58 - Interactive 2D Floor Plan & Room Furniture Scaler](58%20-%20Interactive%202D%20Floor%20Plan%20%26%20Room%20Furniture%20Scaler/spec.md) | Documents / PDF | Dimensioned architectural blueprint .pdf, scalable vector .svg, and .json project file | HTML5 Canvas 2D / SVG vector canvas, geometric snapping, jsPDF (blueprint vector layout with scale bar) | [x] |
| **59** | [59 - Printable Emergency Recovery & Password Kit Sheet](59%20-%20Printable%20Emergency%20Recovery%20%26%20Password%20Kit%20Sheet/spec.md) | Privacy / Security | Vector .pdf emergency kit sheet with tamper seals, fillable grids, and offline integrity QR | jsPDF, qrcode, Web Crypto (ephemeral checksum hashing), strictly 0 persistence | [x] |
| **60** | [60 - CSV_Paste to Vector Chart & Infographic Builder](60%20-%20CSV_Paste%20to%20Vector%20Chart%20%26%20Infographic%20Builder/spec.md) | Dev / Data | Resolution-independent vector .svg, 300 DPI .png, and presentation-ready .pdf | Pure SVG vector chart renderer, PapaParse, HTML5 Canvas API, jsPDF | [x] |

---

### 🛠️ Batch 2 QA & Mobile Remediation Specifications Catalog (Specs 61–90 for Tools 31–60)

> Based on [`tools_31_60_audit.md`](../tools_31_60_audit.md), each tool from Batch 2 (`31`–`60`) has a dedicated remediation specification (`spec.md`), TDD implementation plan (`plan.md`), and task breakdown (`tasks.md`).

| # | Spec Folder | Target Tool | Priority | Audit Verdict | Status |
|---|---|---|---|---|:---:|
| **61** | [61 - Remediation - 3D Parametric Lamp & Lampshade Designer](61%20-%20Remediation%20-%203D%20Parametric%20Lamp%20%26%20Lampshade%20Designer/spec.md) | #31 (`parametric-lamp-designer`) | High | ⚠️ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **62** | [62 - Remediation - Curved & Flat 3D Lithophane Maker](62%20-%20Remediation%20-%20Curved%20%26%20Flat%203D%20Lithophane%20Maker/spec.md) | #32 (`lithophane-maker`) | High | ⚠️ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **63** | [63 - Remediation - Gridfinity & Modular Drawer Bin Generator](63%20-%20Remediation%20-%20Gridfinity%20%26%20Modular%20Drawer%20Bin%20Generator/spec.md) | #33 (`gridfinity-bin-generator`) | High | ⚠️ (`⚠️ Partial` / `❌ Poor`) | [ ] |
| **64** | [64 - Remediation - Parametric Electronics Box & Snap-Fit Enclosure](64%20-%20Remediation%20-%20Parametric%20Electronics%20Box%20%26%20Snap-Fit%20Enclosure/spec.md) | #34 (`electronics-box-enclosure`) | High | ⚠️ (`⚠️ Partial` / `❌ Poor`) | [ ] |
| **65** | [65 - Remediation - Under-Desk Clamp & Cable Management Generator](65%20-%20Remediation%20-%20Under-Desk%20Clamp%20%26%20Cable%20Management%20Generator/spec.md) | #35 (`under-desk-clamp-generator`) | High | ⚠️ (`⚠️ Partial` / `❌ Poor`) | [ ] |
| **66** | [66 - Remediation - IKEA Skadis & Pegboard Hook_Holder Maker](66%20-%20Remediation%20-%20IKEA%20Skadis%20%26%20Pegboard%20Hook_Holder%20Maker/spec.md) | #36 (`skadis-pegboard-maker`) | High | ⚠️ (`⚠️ Partial` / `❌ Poor`) | [ ] |
| **67** | [67 - Remediation - Geometric Plant Pot & Self-Watering Planter](67%20-%20Remediation%20-%20Geometric%20Plant%20Pot%20%26%20Self-Watering%20Planter/spec.md) | #37 (`geometric-plant-pot`) | High | ⚠️ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **68** | [68 - Remediation - Braille & ADA Tactile Door Sign Generator](68%20-%20Remediation%20-%20Braille%20%26%20ADA%20Tactile%20Door%20Sign%20Generator/spec.md) | #38 (`braille-ada-sign-generator`) | Critical | ❌ (`❌ Broken` / `⚠️ Minor issues`) | [ ] |
| **69** | [69 - Remediation - Custom Mechanical Keycap & Switch Tester Maker](69%20-%20Remediation%20-%20Custom%20Mechanical%20Keycap%20%26%20Switch%20Tester%20Maker/spec.md) | #39 (`keycap-switch-tester-maker`) | High | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **70** | [70 - Remediation - Cappuccino Stencil & Airbrush Template Maker](70%20-%20Remediation%20-%20Cappuccino%20Stencil%20%26%20Airbrush%20Template%20Maker/spec.md) | #40 (`cappuccino-stencil-maker`) | High | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **71** | [71 - Remediation - Pet ID Tag & Collar Slide-On Generator](71%20-%20Remediation%20-%20Pet%20ID%20Tag%20%26%20Collar%20Slide-On%20Generator/spec.md) | #41 (`pet-id-tag-generator`) | High | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **72** | [72 - Remediation - Honeycomb Storage Wall (HSW) Insert & Adapter](72%20-%20Remediation%20-%20Honeycomb%20Storage%20Wall%20%28HSW%29%20Insert%20%26%20Adapter/spec.md) | #42 (`hsw-insert-adapter`) | High | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **73** | [73 - Remediation - Passport, Visa & ID Biometric Photo Maker](73%20-%20Remediation%20-%20Passport%2C%20Visa%20%26%20ID%20Biometric%20Photo%20Maker/spec.md) | #43 (`passport-biometric-photo`) | High | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **74** | [74 - Remediation - HEIC & AVIF to JPG_PNG Batch Converter](74%20-%20Remediation%20-%20HEIC%20%26%20AVIF%20to%20JPG_PNG%20Batch%20Converter/spec.md) | #44 (`heic-avif-converter`) | Critical | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **75** | [75 - Remediation - Client-Side PDF Signer, Date Stamper & Initials](75%20-%20Remediation%20-%20Client-Side%20PDF%20Signer%2C%20Date%20Stamper%20%26%20Initials/spec.md) | #45 (`pdf-signer-stamper`) | High | ⚠️ (`⚠️ Partial` / `❌ Poor`) | [ ] |
| **76** | [76 - Remediation - Face & License Plate Privacy Blur Tool](76%20-%20Remediation%20-%20Face%20%26%20License%20Plate%20Privacy%20Blur%20Tool/spec.md) | #46 (`face-plate-blur`) | High | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **77** | [77 - Remediation - Local OCR Image & Scanned PDF to Text_Word](77%20-%20Remediation%20-%20Local%20OCR%20Image%20%26%20Scanned%20PDF%20to%20Text_Word/spec.md) | #47 (`local-ocr-text-extractor`) | Critical | ❌ (`❌ Broken` / `⚠️ Minor issues`) | [ ] |
| **78** | [78 - Remediation - Zero-Knowledge File Encryptor & Vault](78%20-%20Remediation%20-%20Zero-Knowledge%20File%20Encryptor%20%26%20Vault/spec.md) | #48 (`file-encryptor-vault`) | Medium | ✅ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **79** | [79 - Remediation - PII Log & CSV Scrubber _ Data Anonymizer](79%20-%20Remediation%20-%20PII%20Log%20%26%20CSV%20Scrubber%20_%20Data%20Anonymizer/spec.md) | #49 (`pii-scrubber-anonymizer`) | High | ⚠️ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **80** | [80 - Remediation - Bank Statement CSV _ OFX to Excel & QIF Converter](80%20-%20Remediation%20-%20Bank%20Statement%20CSV%20_%20OFX%20to%20Excel%20%26%20QIF%20Converter/spec.md) | #50 (`bank-statement-converter`) | High | ⚠️ (`✅ Works` / `❌ Poor`) | [ ] |
| **81** | [81 - Remediation - Audio Trimmer, Volume Booster & Ringtone Maker](81%20-%20Remediation%20-%20Audio%20Trimmer%2C%20Volume%20Booster%20%26%20Ringtone%20Maker/spec.md) | #51 (`audio-trimmer-booster`) | Critical | ❌ (`❌ Broken` / `❌ Poor`) | [ ] |
| **82** | [82 - Remediation - Client-Side Video Compressor & Social Resizer](82%20-%20Remediation%20-%20Client-Side%20Video%20Compressor%20%26%20Social%20Resizer/spec.md) | #52 (`video-compressor-resizer`) | Critical | ❌ (`❌ Broken` / `❌ Poor`) | [ ] |
| **83** | [83 - Remediation - FDA _ EU Nutrition Facts & Supplement Label Maker](83%20-%20Remediation%20-%20FDA%20_%20EU%20Nutrition%20Facts%20%26%20Supplement%20Label%20Maker/spec.md) | #53 (`nutrition-label-maker`) | High | ⚠️ (`⚠️ Partial` / `❌ Poor`) | [ ] |
| **84** | [84 - Remediation - SVG Optimizer, Path Cleaner & React_Vue Exporter](84%20-%20Remediation%20-%20SVG%20Optimizer%2C%20Path%20Cleaner%20%26%20React_Vue%20Exporter/spec.md) | #54 (`svg-optimizer-cleaner`) | Critical | ⚠️ (`✅ Works` / `❌ Poor`) | [ ] |
| **85** | [85 - Remediation - Side-by-Side Code & Contract Diff Checker](85%20-%20Remediation%20-%20Side-by-Side%20Code%20%26%20Contract%20Diff%20Checker/spec.md) | #55 (`diff-checker`) | High | ⚠️ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **86** | [86 - Remediation - Web Font Subsetter & TTF_OTF to WOFF2 Converter](86%20-%20Remediation%20-%20Web%20Font%20Subsetter%20%26%20TTF_OTF%20to%20WOFF2%20Converter/spec.md) | #56 (`font-subsetter-converter`) | High | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **87** | [87 - Remediation - Seamless Tileable Texture & Pattern Generator](87%20-%20Remediation%20-%20Seamless%20Tileable%20Texture%20%26%20Pattern%20Generator/spec.md) | #57 (`seamless-texture-generator`) | High | ⚠️ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **88** | [88 - Remediation - Interactive 2D Floor Plan & Room Furniture Scaler](88%20-%20Remediation%20-%20Interactive%202D%20Floor%20Plan%20%26%20Room%20Furniture%20Scaler/spec.md) | #58 (`floor-plan-furniture-scaler`) | Critical | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **89** | [89 - Remediation - Printable Emergency Recovery & Password Kit Sheet](89%20-%20Remediation%20-%20Printable%20Emergency%20Recovery%20%26%20Password%20Kit%20Sheet/spec.md) | #59 (`emergency-recovery-kit`) | Critical | ⚠️ (`✅ Works` / `⚠️ Minor issues`) | [ ] |
| **90** | [90 - Remediation - CSV_Paste to Vector Chart & Infographic Builder](90%20-%20CSV_Paste%20to%20Vector%20Chart%20%26%20Infographic%20Builder/spec.md) | #60 (`csv-vector-chart-builder`) | Critical | ⚠️ (`⚠️ Partial` / `⚠️ Minor issues`) | [ ] |
| **91** | [91 - Multi-Language Internationalization (i18n) for Tools 31-60](91%20-%20Multi-Language%20Internationalization%20(i18n)%20for%20Tools%2031-60/spec.md) | Platform / i18n | Multi-language dictionaries for Tools 31–60 across 8 locales (`en`, `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`) + 59+ tools catalog sync | Angular Signals, Dynamic ES Imports, LocalStorage | [ ] |

---

### 🚀 Batch 3 Specifications Catalog — PDF & Developer Suites (Specs 103–122)

> Based on [`PROPOSED_NEW_TOOLS.md`](../PROPOSED_NEW_TOOLS.md), Specs **103–113** complete the client-side PDF suite (inspired by iLovePDF) and Specs **114–122** complete the zero-telemetry Developer utilities suite (inspired by Coddy.tech).

#### 📄 Batch 3A — Client-Side PDF Suite (Specs 103–113)

| # | Spec Folder | Category | Deliverable | Client-Side Tech Stack | Status |
|---|---|---|---|---|:---:|
| **103** | [103 - Client-Side PDF Compressor & Image Downsampler](103%20-%20Client-Side%20PDF%20Compressor%20%26%20Image%20Downsampler/spec.md) | Documents / PDF | Size-reduced `.pdf` (or batch `.zip`) with before/after visual split | `pdf-lib`, `pdfjs-dist`, `OffscreenCanvas`, `JSZip`, Web Workers | [x] |
| **104** | [104 - PDF Watermark, Page Numbers & Bates Stamper](104%20-%20PDF%20Watermark%2C%20Page%20Numbers%20%26%20Bates%20Stamper/spec.md) | Documents / PDF | Vector-stamped `.pdf` (watermarks, page numbers, legal Bates codes) | `pdf-lib`, `pdfjs-dist`, HTML5 Canvas, Web Workers | [x] |
| **105** | [105 - PDF to Images & Images to PDF Studio](105%20-%20PDF%20to%20Images%20%26%20Images%20to%20PDF%20Studio/spec.md) | Documents / PDF | 72–300 DPI `.png`/`.jpg`/`.webp` (or `.zip`) and multi-page `.pdf` | `pdfjs-dist`, `pdf-lib`, `JSZip`, `OffscreenCanvas` | [x] |
| **106** | [106 - PDF Password Protector & Unlocker](106%20-%20PDF%20Password%20Protector%20%26%20Unlocker/spec.md) | Documents / PDF | AES-256 encrypted `.pdf` or decrypted unrestricted `.pdf` | Self-hosted `qpdf-wasm` (`/assets/wasm/`), `pdfjs-dist`, Web Workers | [x] |
| **107** | [107 - PDF Margin Cropper, Resizer & N-Up Booklet Maker](107%20-%20PDF%20Margin%20Cropper%2C%20Resizer%20%26%20N-Up%20Booklet%20Maker/spec.md) | Documents / PDF | Auto-trimmed, resized, 2-up/4-up, or saddle-stitch booklet `.pdf` | `pdf-lib`, `pdfjs-dist`, HTML5 Canvas, Web Workers | [x] |
| **108** | [108 - Interactive PDF Form Filler, Creator & Flattener](108%20-%20Interactive%20PDF%20Form%20Filler%2C%20Creator%20%26%20Flattener/spec.md) | Documents / PDF | Editable or flattened AcroForm `.pdf` + reusable `.json` form snapshot | `pdf-lib` (`PDFForm`), `pdfjs-dist`, Angular Signals | [x] |
| **109** | [109 - Visual PDF Comparison & Overlay Diff Tool](109%20-%20Visual%20PDF%20Comparison%20%26%20Overlay%20Diff%20Tool/spec.md) | Documents / PDF | Visual overlay/curtain diff, semantic text diff, exportable `.pdf`/`.html` report | `pdfjs-dist`, YIQ pixel diff + Myers text diff in Web Worker, `jsPDF` | [x] |
| **110** | [110 - PDF to Excel, CSV & JSON Table Extractor](110%20-%20PDF%20to%20Excel%2C%20CSV%20%26%20JSON%20Table%20Extractor/spec.md) | Documents / PDF | Multi-sheet `.xlsx`, RFC-4180 `.csv`, `.json`, and clipboard TSV | `pdfjs-dist`, spatial X/Y clustering in Web Worker, `xlsx`, `PapaParse` | [x] |
| **111** | [111 - PDF to Word (DOCX) & Markdown Layout Converter](111%20-%20PDF%20to%20Word%20%28DOCX%29%20%26%20Markdown%20Layout%20Converter/spec.md) | Documents / PDF | Editable OOXML `.docx`, GFM `.md`, and `.txt` | `pdfjs-dist`, Pure-TS OOXML + `JSZip`, `DOMPurify`, Web Workers | [x] |
| **112** | [112 - Office & HTML to PDF Local Converter](112%20-%20Office%20%26%20HTML%20to%20PDF%20Local%20Converter/spec.md) | Documents / PDF | Searchable print-ready `.pdf` from `.docx`, `.xlsx`, `.csv`, `.html`, `.md` | `JSZip`, `xlsx`, `marked`, `DOMPurify` (zero-network sandbox), `jsPDF` | [x] |
| **113** | [113 - PDF Structural Repair, Metadata Editor & PDF-A Archiver](113%20-%20PDF%20Structural%20Repair%2C%20Metadata%20Editor%20%26%20PDF-A%20Archiver/spec.md) | Documents / PDF | Repaired/linearized `.pdf`, metadata-scrubbed `.pdf`, and PDF/A-2b archival `.pdf` | Self-hosted `qpdf-wasm`, `pdf-lib`, `pdfjs-dist`, bundled sRGB ICC | [x] |

#### 💻 Batch 3B — Client-Side Developer Suite (Specs 114–122)

| # | Spec Folder | Category | Deliverable | Client-Side Tech Stack | Status |
|---|---|---|---|---|:---:|
| **114** | [114 - JSON, SQL & YAML Formatter, Validator & Type Generator](114%20-%20JSON%2C%20SQL%20%26%20YAML%20Formatter%2C%20Validator%20%26%20Type%20Generator/spec.md) | Dev / Data | Formatted `.json`/`.sql`/`.yaml`, JSONPath results, TypeScript & Zod schemas | Pure TS / `sql-formatter` / `yaml`, JSONPath engine, Web Workers | [x] |
| **115** | [115 - Interactive Regex Tester, Debugger & Explainer](115%20-%20Interactive%20Regex%20Tester%2C%20Debugger%20%26%20Explainer/spec.md) | Dev / Data | Highlighted matches, AST explanation, `.json`/`.csv` extraction, multi-lang code | Watchdog-guarded `RegExp` Web Worker (ReDoS-safe), Pure TS AST Explainer | [x] |
| **116** | [116 - JWT Debugger, Signature Verifier & Token Minting Studio](116%20-%20JWT%20Debugger%2C%20Signature%20Verifier%20%26%20Token%20Minting%20Studio/spec.md) | Dev / Security | Decoded/verified JWT, claim audit, ephemeral keypair & minted dev JWT | Native Web Crypto API (`crypto.subtle`), Pure TS Base64Url & PEM/JWK | [x] |
| **117** | [117 - Universal Encoder - Decoder Workbench](117%20-%20Universal%20Encoder%20-%20Decoder%20Workbench/spec.md) | Dev / Data | Base64/File Data-URI, URL query table, HTML/Hex/Binary, Morse CW `.wav` | Native `TextEncoder`/`URL`, Magic-Byte Sniffer, Web Audio CW Synth, Workers | [x] |
| **118** | [118 - Cron Expression Builder, Human Explainer & Schedule Simulator](118%20-%20Cron%20Expression%20Builder%2C%20Human%20Explainer%20%26%20Schedule%20Simulator/spec.md) | Dev / DevOps | Verified 5/6-field cron, EN/ES summary, IANA TZ run timeline, K8s/GHA snippets | Pure TS POSIX Cron Parser & Explainer, Native `Intl.DateTimeFormat` | [x] |
| **119** | [119 - Unix Epoch, ISO-8601 & Multi-Timezone Timestamp Converter](119%20-%20Unix%20Epoch%2C%20ISO-8601%20%26%20Multi-Timezone%20Timestamp%20Converter/spec.md) | Dev / Data | Exact `BigInt` s/ms/μs/ns conversions, TZ matrix, deltas, Discord tags, batch `.csv` | Native `BigInt`, `Intl.DateTimeFormat`, `Intl.RelativeTimeFormat` | [x] |
| **120** | [120 - Cryptographic Password, Passphrase & API Key Generator](120%20-%20Cryptographic%20Password%2C%20Passphrase%20%26%20API%20Key%20Generator/spec.md) | Dev / Security | Unbiased passwords, EFF Diceware passphrases, `.env` API keys, entropy audit | Native `crypto.getRandomValues` (rejection sampling), local EFF wordlist | [x] |
| **121** | [121 - String Case, Text Transform & Unicode Typography Studio](121%20-%20String%20Case%2C%20Text%20Transform%20%26%20Unicode%20Typography%20Studio/spec.md) | Dev / Text | 13 identifier cases (batch), 14 hole-free Unicode styles, Zalgo, 150+ Kaomojis | Pure TS Acronym Tokenizer, Unicode Codepoint Tables, Diacritic Engine | [x] |
| **122** | [122 - ASCII Art Banner, Image-to-ASCII & 2D QR-Barcode Studio](122%20-%20ASCII%20Art%20Banner%2C%20Image-to-ASCII%20%26%202D%20QR-Barcode%20Studio/spec.md) | Dev / Media | CLI ASCII banners, Braille/ASCII image art, static SVG/PNG QR & 1D barcodes | `qrcode`, `jsbarcode`, bundled ASCII fonts, Canvas Luminance/Braille engine | [x] |

#### 🧊 Batch 3C — High-Utility Parametric 3D Printing Suite (Specs 123–134)

| # | Spec Folder | Category | Deliverable | Client-Side Tech Stack | Status |
|---|---|---|---|---|:---:|
| **123** | [spec.md](123%20-%20Parametric%20Battery%20Dispenser%20%26%20Memory%20Card%20Case%20Maker/spec.md) · [plan.md](123%20-%20Parametric%20Battery%20Dispenser%20%26%20Memory%20Card%20Case%20Maker/plan.md) · [tasks.md](123%20-%20Parametric%20Battery%20Dispenser%20%26%20Memory%20Card%20Case%20Maker/tasks.md) | 3D Fabrication | Gravity battery dispensers (`AA`–`21700`), custom `SD`/`µSD`/`CFx`/`USB` cases (`.stl`, dual-color `.3mf`) | `Three.js`, `three-bvh-csg`, procedural labels, `JSZip`, Web Workers | [x] |
| **124** | [spec.md](124%20-%20Parametric%20Rugged%20Hinged%20Storage%20Box%20%26%20Parts%20Organizer/spec.md) · [plan.md](124%20-%20Parametric%20Rugged%20Hinged%20Storage%20Box%20%26%20Parts%20Organizer/plan.md) · [tasks.md](124%20-%20Parametric%20Rugged%20Hinged%20Storage%20Box%20%26%20Parts%20Organizer/tasks.md) | 3D Fabrication | Custom `L×W×H` hinged carry box, snap latches, TPU gasket loop, divider tray (`.stl`/`.3mf`) | `Three.js`, `three-bvh-csg`, multi-material `.3mf` (`JSZip`), Web Workers | [x] |
| **125** | [spec.md](125%20-%20Parametric%20Custom%20Drawer%20Divider%20%26%20Interlocking%20Grid%20Maker/spec.md) · [plan.md](125%20-%20Parametric%20Custom%20Drawer%20Divider%20%26%20Interlocking%20Grid%20Maker/plan.md) · [tasks.md](125%20-%20Parametric%20Custom%20Drawer%20Divider%20%26%20Interlocking%20Grid%20Maker/tasks.md) | 3D Fabrication | Flat half-lap drawer divider slats with notch-safe dovetail bed splits (`.stl`/`.3mf`/`.zip`) | `Three.js`, `three-bvh-csg`, ratio solver & flat-plate packer, Web Workers | [x] |
| **126** | [spec.md](126%20-%20Parametric%20Tool%2C%20Drill%20Bit%2C%20Hex%20Key%20%26%20Nozzle%20Organizer%20Maker/spec.md) · [plan.md](126%20-%20Parametric%20Tool%2C%20Drill%20Bit%2C%20Hex%20Key%20%26%20Nozzle%20Organizer%20Maker/plan.md) · [tasks.md](126%20-%20Parametric%20Tool%2C%20Drill%20Bit%2C%20Hex%20Key%20%26%20Nozzle%20Organizer%20Maker/tasks.md) | 3D Fabrication | Stepped drill/hex/Allen/nozzle organizer racks with magnets & dual-color size labels (`.stl`/`.3mf`) | `Three.js`, `three-bvh-csg`, circumradius hex solver, `JSZip`, Web Workers | [x] |
| **127** | [spec.md](127%20-%20Parametric%20Washer%2C%20Spacer%2C%20Standoff%2C%20Shim%20%26%20Bushing%20Maker/spec.md) · [plan.md](127%20-%20Parametric%20Washer%2C%20Spacer%2C%20Standoff%2C%20Shim%20%26%20Bushing%20Maker/plan.md) · [tasks.md](127%20-%20Parametric%20Washer%2C%20Spacer%2C%20Standoff%2C%20Shim%20%26%20Bushing%20Maker/tasks.md) | 3D Fabrication | Precision OD/ID/H washers, flanged bushings, hex standoffs, wedges & U-shims (`1–24` plate `.stl`/`.3mf`) | `Three.js` closed `LatheGeometry` + `ExtrudeGeometry`, `JSZip`, Web Workers | [x] |
| **128** | [spec.md](128%20-%20Parametric%20Replacement%20Knob%2C%20Dial%20%26%20Captive-Nut%20Thumbscrew%20Maker/spec.md) · [plan.md](128%20-%20Parametric%20Replacement%20Knob%2C%20Dial%20%26%20Captive-Nut%20Thumbscrew%20Maker/plan.md) · [tasks.md](128%20-%20Parametric%20Replacement%20Knob%2C%20Dial%20%26%20Captive-Nut%20Thumbscrew%20Maker/tasks.md) | 3D Fabrication | Knurled/fluted/star knobs & thumbscrews for D-shafts, splines & DIN 934 hex nuts (`.stl`/dual-color `.3mf`) | `Three.js`, `three-bvh-csg`, radial grip curves, `JSZip`, Web Workers | [x] |
| **129** | [spec.md](129%20-%20Parametric%20Device%20Wall%20Mount%20%26%20Power-Brick%20Cradle%20Maker/spec.md) · [plan.md](129%20-%20Parametric%20Device%20Wall%20Mount%20%26%20Power-Brick%20Cradle%20Maker/plan.md) · [tasks.md](129%20-%20Parametric%20Device%20Wall%20Mount%20%26%20Power-Brick%20Cradle%20Maker/tasks.md) | 3D Fabrication | Ventilated under-desk slide rails, U-wrap brick cradles & remote pockets with countersinks (`.stl`/`.3mf`) | `Three.js`, `three-bvh-csg`, countersink + vent arrays, `JSZip`, Web Workers | [x] |
| **130** | [spec.md](130%20-%20Parametric%20Cable%20Comb%2C%20Travel%20Cord%20Winder%20%26%20Wall%20Clip%20Maker/spec.md) · [plan.md](130%20-%20Parametric%20Cable%20Comb%2C%20Travel%20Cord%20Winder%20%26%20Wall%20Clip%20Maker/plan.md) · [tasks.md](130%20-%20Parametric%20Cable%20Comb%2C%20Travel%20Cord%20Winder%20%26%20Wall%20Clip%20Maker/tasks.md) | 3D Fabrication | Wire-gauge desk cable combs, bend-safe travel cord winders & batch P-clips (`.stl`/`.3mf`) | `Three.js`, teardrop slot spline & spool capacity math, `JSZip`, Web Workers | [x] |
| **131** | [spec.md](131%20-%20Parametric%20Air-Vented%20Funnel%20%26%20Exact-Volume%20Measuring%20Scoop%20Maker/spec.md) · [plan.md](131%20-%20Parametric%20Air-Vented%20Funnel%20%26%20Exact-Volume%20Measuring%20Scoop%20Maker/plan.md) · [tasks.md](131%20-%20Parametric%20Air-Vented%20Funnel%20%26%20Exact-Volume%20Measuring%20Scoop%20Maker/tasks.md) | 3D Fabrication | Bottle-matched vented funnels & exact `5–250 mL` measuring scoops with `.3mf` embossed markings | `Three.js` `LatheGeometry`, closed-form frustum volume solver, `JSZip`, Web Workers | [x] |
| **132** | [spec.md](132%20-%20Parametric%20Threaded%20Storage%20Tube%2C%20Pill%20Organizer%20%26%20Desiccant%20Pod%20Maker/spec.md) · [plan.md](132%20-%20Parametric%20Threaded%20Storage%20Tube%2C%20Pill%20Organizer%20%26%20Desiccant%20Pod%20Maker/plan.md) · [tasks.md](132%20-%20Parametric%20Threaded%20Storage%20Tube%2C%20Pill%20Organizer%20%26%20Desiccant%20Pod%20Maker/tasks.md) | 3D Fabrication | Knurled 45° screw-top tubes, spool-hub silica gel pods (`<= 1.8mm` slits) & curved 7-day pill organizers (`.stl`/`.3mf`) | Pure-TS tapered helix sweep, `Three.js`, `three-bvh-csg`, `JSZip`, Web Workers | [x] |
| **133** | [spec.md](133%20-%20Parametric%20Spice%20Jar%2C%20Paint%20Bottle%20%26%20Coffee%20Pod%20Rack%20Maker/spec.md) · [plan.md](133%20-%20Parametric%20Spice%20Jar%2C%20Paint%20Bottle%20%26%20Coffee%20Pod%20Rack%20Maker/plan.md) · [tasks.md](133%20-%20Parametric%20Spice%20Jar%2C%20Paint%20Bottle%20%26%20Coffee%20Pod%20Rack%20Maker/tasks.md) | 3D Fabrication | Vaulted stepped stands, hex paint trays & capsule tracks with modular side dovetails (`.stl`/`.3mf`) | `Three.js`, `three-bvh-csg`, hex packing solver, `JSZip`, Web Workers | [x] |
| **134** | [spec.md](134%20-%20Parametric%203D%20Printer%20Calibration%2C%20Clearance%20%26%20Fastener%20Fit%20Suite/spec.md) · [plan.md](134%20-%20Parametric%203D%20Printer%20Calibration%2C%20Clearance%20%26%20Fastener%20Fit%20Suite/plan.md) · [tasks.md](134%20-%20Parametric%203D%20Printer%20Calibration%2C%20Clearance%20%26%20Fastener%20Fit%20Suite/tasks.md) | 3D Fabrication | Spinning pin clearance gauges, M2–M8 bolt/nut fit blocks, bridge/overhang bars & Z-locked first-layer sheets | `Three.js`, `three-bvh-csg`, nozzle-safe vector gauge labels, `JSZip`, Web Workers | [x] |

---

## Spec 115 audit remediation (Specs 135–146)

| Spec | Work | Files | Status |
|---|---|---|:---:|
| 135 | Reproducible Audit Baseline and Browser Workflows | [spec.md](135%20-%20Spec%20115%20Audit%20Remediation%20-%20Reproducible%20Audit%20Baseline%20and%20Browser%20Workflows/spec.md) · [plan.md](135%20-%20Spec%20115%20Audit%20Remediation%20-%20Reproducible%20Audit%20Baseline%20and%20Browser%20Workflows/plan.md) · [tasks.md](135%20-%20Spec%20115%20Audit%20Remediation%20-%20Reproducible%20Audit%20Baseline%20and%20Browser%20Workflows/tasks.md) | [x] |
| 136 | Priority Export Regressions and Startup Budget | [spec.md](136%20-%20Spec%20115%20Audit%20Remediation%20-%20Priority%20Export%20Regressions%20and%20Startup%20Budget/spec.md) · [plan.md](136%20-%20Spec%20115%20Audit%20Remediation%20-%20Priority%20Export%20Regressions%20and%20Startup%20Budget/plan.md) · [tasks.md](136%20-%20Spec%20115%20Audit%20Remediation%20-%20Priority%20Export%20Regressions%20and%20Startup%20Budget/tasks.md) | [x] |
| 137 | PDF Cropper and Watermark Worker Lifecycle | [spec.md](137%20-%20Spec%20115%20Audit%20Remediation%20-%20PDF%20Cropper%20and%20Watermark%20Worker%20Lifecycle/spec.md) · [plan.md](137%20-%20Spec%20115%20Audit%20Remediation%20-%20PDF%20Cropper%20and%20Watermark%20Worker%20Lifecycle/plan.md) · [tasks.md](137%20-%20Spec%20115%20Audit%20Remediation%20-%20PDF%20Cropper%20and%20Watermark%20Worker%20Lifecycle/tasks.md) | [x] |
| 138 | Regex Runner Supersession and Touch Export | [spec.md](138%20-%20Spec%20115%20Audit%20Remediation%20-%20Regex%20Runner%20Supersession%20and%20Touch%20Export/spec.md) · [plan.md](138%20-%20Spec%20115%20Audit%20Remediation%20-%20Regex%20Runner%20Supersession%20and%20Touch%20Export/plan.md) · [tasks.md](138%20-%20Spec%20115%20Audit%20Remediation%20-%20Regex%20Runner%20Supersession%20and%20Touch%20Export/tasks.md) | [ ] |
| 139 | Responsive and Accessible Tool Workflows | [spec.md](139%20-%20Spec%20115%20Audit%20Remediation%20-%20Responsive%20and%20Accessible%20Tool%20Workflows/spec.md) · [plan.md](139%20-%20Spec%20115%20Audit%20Remediation%20-%20Responsive%20and%20Accessible%20Tool%20Workflows/plan.md) · [tasks.md](139%20-%20Spec%20115%20Audit%20Remediation%20-%20Responsive%20and%20Accessible%20Tool%20Workflows/tasks.md) | [ ] |
| 140 | Angular View Models and Canonical Tool Metadata | [spec.md](140%20-%20Spec%20115%20Audit%20Remediation%20-%20Angular%20View%20Models%20and%20Canonical%20Tool%20Metadata/spec.md) · [plan.md](140%20-%20Spec%20115%20Audit%20Remediation%20-%20Angular%20View%20Models%20and%20Canonical%20Tool%20Metadata/plan.md) · [tasks.md](140%20-%20Spec%20115%20Audit%20Remediation%20-%20Angular%20View%20Models%20and%20Canonical%20Tool%20Metadata/tasks.md) | [ ] |
| 141 | Documents and Privacy Output Verification | [spec.md](141%20-%20Spec%20115%20Audit%20Remediation%20-%20Documents%20and%20Privacy%20Output%20Verification/spec.md) · [plan.md](141%20-%20Spec%20115%20Audit%20Remediation%20-%20Documents%20and%20Privacy%20Output%20Verification/plan.md) · [tasks.md](141%20-%20Spec%20115%20Audit%20Remediation%20-%20Documents%20and%20Privacy%20Output%20Verification/tasks.md) | [ ] |
| 142 | Media and Audio Video Output Verification | [spec.md](142%20-%20Spec%20115%20Audit%20Remediation%20-%20Media%20and%20Audio%20Video%20Output%20Verification/spec.md) · [plan.md](142%20-%20Spec%20115%20Audit%20Remediation%20-%20Media%20and%20Audio%20Video%20Output%20Verification/plan.md) · [tasks.md](142%20-%20Spec%20115%20Audit%20Remediation%20-%20Media%20and%20Audio%20Video%20Output%20Verification/tasks.md) | [ ] |
| 143 | Developer Outputs and Retired Route Verification | [spec.md](143%20-%20Spec%20115%20Audit%20Remediation%20-%20Developer%20Outputs%20and%20Retired%20Route%20Verification/spec.md) · [plan.md](143%20-%20Spec%20115%20Audit%20Remediation%20-%20Developer%20Outputs%20and%20Retired%20Route%20Verification/plan.md) · [tasks.md](143%20-%20Spec%20115%20Audit%20Remediation%20-%20Developer%20Outputs%20and%20Retired%20Route%20Verification/tasks.md) | [ ] |
| 144 | 3D Geometry and Fabrication Verification | [spec.md](144%20-%20Spec%20115%20Audit%20Remediation%20-%203D%20Geometry%20and%20Fabrication%20Verification/spec.md) · [plan.md](144%20-%20Spec%20115%20Audit%20Remediation%20-%203D%20Geometry%20and%20Fabrication%20Verification/plan.md) · [tasks.md](144%20-%20Spec%20115%20Audit%20Remediation%20-%203D%20Geometry%20and%20Fabrication%20Verification/tasks.md) | [ ] |
| 145 | Production Coverage and Per-File Regression Gates | [spec.md](145%20-%20Spec%20115%20Audit%20Remediation%20-%20Production%20Coverage%20and%20Per-File%20Regression%20Gates/spec.md) · [plan.md](145%20-%20Spec%20115%20Audit%20Remediation%20-%20Production%20Coverage%20and%20Per-File%20Regression%20Gates/plan.md) · [tasks.md](145%20-%20Spec%20115%20Audit%20Remediation%20-%20Production%20Coverage%20and%20Per-File%20Regression%20Gates/tasks.md) | [ ] |
| 146 | Final Verification and Release Evidence | [spec.md](146%20-%20Spec%20115%20Audit%20Remediation%20-%20Final%20Verification%20and%20Release%20Evidence/spec.md) · [plan.md](146%20-%20Spec%20115%20Audit%20Remediation%20-%20Final%20Verification%20and%20Release%20Evidence/plan.md) · [tasks.md](146%20-%20Spec%20115%20Audit%20Remediation%20-%20Final%20Verification%20and%20Release%20Evidence/tasks.md) | [ ] |

---

## 5-Viewport UX, Accessibility & Brand Remediation (Specs 147–155)

| Spec | Work | Files | Status |
|---|---|---|:---:|
| 147 | Design Tokens, Dark Mode Contrast and Theme Persistence | [spec.md](147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md) · [plan.md](147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/plan.md) · [tasks.md](147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/tasks.md) | [x] |
| 148 | Mobile Horizontal Overflow and Responsive Resize Containment | [spec.md](148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/spec.md) · [plan.md](148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/plan.md) · [tasks.md](148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/tasks.md) | [x] |
| 149 | Tablet Breakpoint Collisions, Card Clipping and Narrow Panels | [spec.md](149%20-%20UX%20Audit%20Remediation%20-%20Tablet%20Breakpoint%20Collisions,%20Card%20Clipping%20and%20Narrow%20Panels/spec.md) · [plan.md](149%20-%20UX%20Audit%20Remediation%20-%20Tablet%20Breakpoint%20Collisions,%20Card%20Clipping%20and%20Narrow%20Panels/plan.md) · [tasks.md](149%20-%20UX%20Audit%20Remediation%20-%20Tablet%20Breakpoint%20Collisions,%20Card%20Clipping%20and%20Narrow%20Panels/tasks.md) | [x] |
| 150 | Mobile Fold Ergonomics and Viewport-First Layouts | [spec.md](150%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Fold%20Ergonomics%20and%20Viewport-First%20Layouts/spec.md) · [plan.md](150%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Fold%20Ergonomics%20and%20Viewport-First%20Layouts/plan.md) · [tasks.md](150%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Fold%20Ergonomics%20and%20Viewport-First%20Layouts/tasks.md) | [x] |
| 151 | Touch Target Sizing and Readable Typography Floor | [spec.md](151%20-%20UX%20Audit%20Remediation%20-%20Touch%20Target%20Sizing%20and%20Readable%20Typography%20Floor/spec.md) · [plan.md](151%20-%20UX%20Audit%20Remediation%20-%20Touch%20Target%20Sizing%20and%20Readable%20Typography%20Floor/plan.md) · [tasks.md](151%20-%20UX%20Audit%20Remediation%20-%20Touch%20Target%20Sizing%20and%20Readable%20Typography%20Floor/tasks.md) | [x] |
| 152 | Semantic Headings, Form Accessibility and Home Catalog UX | [spec.md](152%20-%20UX%20Audit%20Remediation%20-%20Semantic%20Headings,%20Form%20Accessibility%20and%20Home%20Catalog%20UX/spec.md) · [plan.md](152%20-%20UX%20Audit%20Remediation%20-%20Semantic%20Headings,%20Form%20Accessibility%20and%20Home%20Catalog%20UX/plan.md) · [tasks.md](152%20-%20UX%20Audit%20Remediation%20-%20Semantic%20Headings,%20Form%20Accessibility%20and%20Home%20Catalog%20UX/tasks.md) | [x] |
| 153 | Complete I18n Keys and Spanish Localization Parity | [spec.md](153%20-%20UX%20Audit%20Remediation%20-%20Complete%20I18n%20Keys%20and%20Spanish%20Localization%20Parity/spec.md) · [plan.md](153%20-%20UX%20Audit%20Remediation%20-%20Complete%20I18n%20Keys%20and%20Spanish%20Localization%20Parity/plan.md) · [tasks.md](153%20-%20UX%20Audit%20Remediation%20-%20Complete%20I18n%20Keys%20and%20Spanish%20Localization%20Parity/tasks.md) | [x] |
| 154 | Ultrawide Responsive Scaling and 5-Viewport Verification Gate | [spec.md](154%20-%20UX%20Audit%20Remediation%20-%20Ultrawide%20Responsive%20Scaling%20and%205-Viewport%20Verification%20Gate/spec.md) · [plan.md](154%20-%20UX%20Audit%20Remediation%20-%20Ultrawide%20Responsive%20Scaling%20and%205-Viewport%20Verification%20Gate/plan.md) · [tasks.md](154%20-%20UX%20Audit%20Remediation%20-%20Ultrawide%20Responsive%20Scaling%20and%205-Viewport%20Verification%20Gate/tasks.md) | [x] |
| 155 | Brand Identity — Red Square White Tick Logo and Favicon Suite | [spec.md](155%20-%20Brand%20Identity%20-%20Red%20Square%20White%20Tick%20Logo%20and%20Favicon%20Suite/spec.md) · [plan.md](155%20-%20Brand%20Identity%20-%20Red%20Square%20White%20Tick%20Logo%20and%20Favicon%20Suite/plan.md) · [tasks.md](155%20-%20Brand%20Identity%20-%20Red%20Square%20White%20Tick%20Logo%20and%20Favicon%20Suite/tasks.md) | [x] |
| 156 | Post-Audit Polish — Braille 3D Viewport Lifecycle and Pet ID Tag Preset Localization | [spec.md](156%20-%20Post-Audit%20Polish%20-%20Braille%203D%20Viewport%20Lifecycle%20and%20Pet%20ID%20Tag%20Preset%20Localization/spec.md) · [plan.md](156%20-%20Post-Audit%20Polish%20-%20Braille%203D%20Viewport%20Lifecycle%20and%20Pet%20ID%20Tag%20Preset%20Localization/plan.md) · [tasks.md](156%20-%20Post-Audit%20Polish%20-%20Braille%203D%20Viewport%20Lifecycle%20and%20Pet%20ID%20Tag%20Preset%20Localization/tasks.md) | [ ] |

---

### 🧊 Batch 4 — 3D Printing Expansion & Shared Build-Plate Overlay (Specs 157–167)

| # | Spec Folder | Track / Category | Deliverable | Client-Side Tech Stack | Status |
|---|---|---|---|---|:---:|
| **157** | [157 - Large Model Bed Splitter & Alignment Dowel Cutter](157%20-%20Large%20Model%20Bed%20Splitter%20%26%20Alignment%20Dowel%20Cutter/spec.md) · [plan.md](157%20-%20Large%20Model%20Bed%20Splitter%20%26%20Alignment%20Dowel%20Cutter/plan.md) · [tasks.md](157%20-%20Large%20Model%20Bed%20Splitter%20%26%20Alignment%20Dowel%20Cutter/tasks.md) | Track A · 3D File Utilities | Planar/auto-bed split `.STL`/`.3MF`/`.OBJ` parts with tolerance-calibrated dowel sockets, flat pins & dovetails (`.3mf`/`.zip`/`.stl`) | `Three.js` (`STLLoader`/`OBJLoader`), `three-bvh-csg`, `JSZip`, Web Workers | [x] |
| **158** | [158 - SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker](158%20-%20SVG%20%26%20Logo%20to%203D%20Embossed%20Sign%2C%20Keychain%20%26%20Multi-Color%20Badge%20Maker/spec.md) · [plan.md](158%20-%20SVG%20%26%20Logo%20to%203D%20Embossed%20Sign%2C%20Keychain%20%26%20Multi-Color%20Badge%20Maker/plan.md) · [tasks.md](158%20-%20SVG%20%26%20Logo%20to%203D%20Embossed%20Sign%2C%20Keychain%20%26%20Multi-Color%20Badge%20Maker/tasks.md) | Track A · 3D File Utilities | Per-color multi-material `.3mf`/`.stl` keychains, magnet badges, flush-inlay coasters & freestanding signs from sanitized `.svg` | `DOMPurify`, `Three.js` (`SVGLoader`), `three-bvh-csg`, `JSZip`, Web Workers | [x] |
| **159** | [159 - Parametric Vacuum Hose, Dust-Collector & Pipe Reducer Adapter Maker](159%20-%20Parametric%20Vacuum%20Hose%2C%20Dust-Collector%20%26%20Pipe%20Reducer%20Adapter%20Maker/spec.md) · [plan.md](159%20-%20Parametric%20Vacuum%20Hose%2C%20Dust-Collector%20%26%20Pipe%20Reducer%20Adapter%20Maker/plan.md) · [tasks.md](159%20-%20Parametric%20Vacuum%20Hose%2C%20Dust-Collector%20%26%20Pipe%20Reducer%20Adapter%20Maker/tasks.md) | Track B · 3D Hardware | Support-free (`<= 45°`) tapered hose reducers, stepped adapters, duct flanges & barbed couplers (`.stl`/`.3mf`) | Shared `MeshWorkshop`, `revolve()`, `three-bvh-csg`, `strokeLabel`, Web Workers | [x] |
| **160** | [160 - Parametric Compliant Bag Clip, Broom-Pipe Snap Clamp & Cable-Tie Anchor Maker](160%20-%20Parametric%20Compliant%20Bag%20Clip%2C%20Broom-Pipe%20Snap%20Clamp%20%26%20Cable-Tie%20Anchor%20Maker/spec.md) · [plan.md](160%20-%20Parametric%20Compliant%20Bag%20Clip%2C%20Broom-Pipe%20Snap%20Clamp%20%26%20Cable-Tie%20Anchor%20Maker/plan.md) · [tasks.md](160%20-%20Parametric%20Compliant%20Bag%20Clip%2C%20Broom-Pipe%20Snap%20Clamp%20%26%20Cable-Tie%20Anchor%20Maker/tasks.md) | Track B · 3D Hardware | Filament-tuned living-hinge bag clips, pipe/broom snap clamps & batch zip-tie anchor plates (`.stl`/`.3mf`) | Shared `MeshWorkshop`, `THREE.Shape`, `three-bvh-csg`, `strokeLabel`, Web Workers | [x] |
| **161** | [161 - Multiboard Tile, Snap & Custom Accessory Generator](161%20-%20Multiboard%20Tile%2C%20Snap%20%26%20Custom%20Accessory%20Generator/spec.md) · [plan.md](161%20-%20Multiboard%20Tile%2C%20Snap%20%26%20Custom%20Accessory%20Generator/plan.md) · [tasks.md](161%20-%20Multiboard%20Tile%2C%20Snap%20%26%20Custom%20Accessory%20Generator/tasks.md) | Track C · 3D Maker Ecosystem | `25mm`-pitch Multiboard wall tiles, batch nut/magnet snaps, tool hooks & labeled hanging bins (`.stl`/`.3mf`) | Shared `MeshWorkshop`, 2D hole-lattice extrusion, `three-bvh-csg`, Web Workers | [x] |
| **162** | [162 - Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker](162%20-%20Parametric%20Filament%20Swatch%20Card%2C%20Transparency%20Wedge%20%26%20Spool%20Clip%20Maker/spec.md) · [plan.md](162%20-%20Parametric%20Filament%20Swatch%20Card%2C%20Transparency%20Wedge%20%26%20Spool%20Clip%20Maker/plan.md) · [tasks.md](162%20-%20Parametric%20Filament%20Swatch%20Card%2C%20Transparency%20Wedge%20%26%20Spool%20Clip%20Maker/tasks.md) | Track C · 3D Maker Ecosystem | Custom-labeled swatch cards, layer-exact TD transparency wedges, storage racks & batch spool clips (`.stl`/`.3mf`) | Shared `MeshWorkshop`, `three-bvh-csg`, `strokeLabel`, `JSZip`, Web Workers | [x] |
| **163** | [163 - Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker](163%20-%20Parametric%20Tabletop%20Card%20Deck%20Box%2C%20Sleeved%20Card%20Tray%20%26%20Dice%20Tower%20Maker/spec.md) · [plan.md](163%20-%20Parametric%20Tabletop%20Card%20Deck%20Box%2C%20Sleeved%20Card%20Tray%20%26%20Dice%20Tower%20Maker/plan.md) · [tasks.md](163%20-%20Parametric%20Tabletop%20Card%20Deck%20Box%2C%20Sleeved%20Card%20Tray%20%26%20Dice%20Tower%20Maker/tasks.md) | Track C · 3D Tabletop | Sleeve-calibrated card deck boxes, slanted draw/discard shoes, scooped token trays & `45°` dice towers (`.stl`/`.3mf`) | Shared `MeshWorkshop`, `THREE.Shape`, `three-bvh-csg`, `strokeLabel`, Web Workers | [x] |
| **164** | [164 - Parametric Miniature Base, Display Riser & Collector Stand Maker](164%20-%20Parametric%20Miniature%20Base%2C%20Display%20Riser%20%26%20Collector%20Stand%20Maker/spec.md) · [plan.md](164%20-%20Parametric%20Miniature%20Base%2C%20Display%20Riser%20%26%20Collector%20Stand%20Maker/plan.md) · [tasks.md](164%20-%20Parametric%20Miniature%20Base%2C%20Display%20Riser%20%26%20Collector%20Stand%20Maker/tasks.md) | Track C · 3D Hobby & Showcase | Batch magnetized wargaming bases (`1–20`), collector slab/phone easels, vaulted risers & controller stands (`.stl`/`.3mf`) | Shared `MeshWorkshop`, `revolve()`/`extrude()`, `three-bvh-csg`, Web Workers | [x] |
| **165** | [165 - Parametric Garden Plant Stake, Herb Label & Cable Tag Maker](165%20-%20Parametric%20Garden%20Plant%20Stake%2C%20Herb%20Label%20%26%20Cable%20Tag%20Maker/spec.md) · [plan.md](165%20-%20Parametric%20Garden%20Plant%20Stake%2C%20Herb%20Label%20%26%20Cable%20Tag%20Maker/plan.md) · [tasks.md](165%20-%20Parametric%20Garden%20Plant%20Stake%2C%20Herb%20Label%20%26%20Cable%20Tag%20Maker/tasks.md) | Track C · 3D Home & Labeling | Batch (`1–12`) dual-color garden T-stakes, seedling spikes, pot-rim clips & zip-tie cable ID tags (`.stl`/`.3mf`) | Shared `MeshWorkshop`, batch CSV parser, nested packer, `strokeLabel`, Web Workers | [x] |
| **166** | [166 - Shared 3D Viewport Build-Plate Fit Overlay](166%20-%20Shared%203D%20Viewport%20Build-Plate%20Fit%20Overlay/spec.md) · [plan.md](166%20-%20Shared%203D%20Viewport%20Build-Plate%20Fit%20Overlay/plan.md) · [tasks.md](166%20-%20Shared%203D%20Viewport%20Build-Plate%20Fit%20Overlay/tasks.md) | Track D · Shared 3D Platform | Printer bed boundary overlay (`180`–`350mm` + custom), 90°-aware fit pill & local profile across all 36 3D tools | Lazy `BuildPlateOverlay` (`Three.js` Z-up/Y-up), Signal profile service, BEM toolbar | [x] |
| **167** | [167 - Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker](167%20-%20Parametric%20Over-the-Door%20Towel%2C%20Coat%20%26%20Cabinet%20Hook%20Hanger%20Maker/spec.md) · [plan.md](167%20-%20Parametric%20Over-the-Door%20Towel%2C%20Coat%20%26%20Cabinet%20Hook%20Hanger%20Maker/plan.md) · [tasks.md](167%20-%20Parametric%20Over-the-Door%20Towel%2C%20Coat%20%26%20Cabinet%20Hook%20Hanger%20Maker/tasks.md) | Track B · 3D Home Hardware | Side-printed support-free over-door towel/coat hooks, double shower glass hangers, flat-pack multi-hook dovetail racks & cabinet towel bars (`.stl`/`.3mf`) | Shared `MeshWorkshop` + `BuildPlateOverlay`, `THREE.Shape`, `three-bvh-csg`, `strokeLabel`, Web Workers | [x] |

---

## 📖 How to Use These Specs

When implementing any tool:
1. Navigate to its numbered directory: `specs/<number> - <Tool Name>/`.
2. Review **`spec.md`** for:
   - The **MVP Generation Prompt**
   - Target client-side libraries and APIs
   - Input configuration controls & state parameters
   - Processing pipeline algorithms
   - Deliverable export formats
3. Follow the implementation checklist in [`AGENTS.md`](file:///home/deivision/Projects/Programming/PrivKnife/AGENTS.md).
