# PrivKnife — 5-Viewport Performance & Tool Benchmark Audit Report

**Audit Date:** 2026-12-02  
**Build Audited:** `PrivKnife/dist/PrivKnife/browser` (Production Angular 22 build served at `http://127.0.0.1:4173`)  
**Scope:** Initial bundle budget (`qa:bundle-budget`), cold transfer weight across all 91 routes (`/` + 90 tools), Core Web Vitals (FCP, LCP, CLS, TBT, Long Tasks) across 5 viewports including **4× CPU throttling on Mobile**, 3D WebGL canvas scaling across 5 viewports, 17+ active tool execution benchmarks, Web Worker compliance (AGENTS.md Directive 3), and SPA memory / DOM / WebGL lifecycle hygiene (AGENTS.md Directive 4).

---

## 1. Executive Summary & 5-Viewport Performance Scorecard

PrivKnife excels at **initial shell lightness** (`285,831` bytes raw initial JS, passing its `300,000` byte budget) and **zero external network exfiltration** (`0` external requests across 513 automated route checks). However, runtime benchmarks uncover **four high-impact performance gaps** across viewports and tool families:
1. **Main-Thread Heavy Workloads (39 / 90 tools lack Web Workers)**: Tools such as `csv-to-sql-json` (`1,196ms` main-thread freeze on 5,000 rows under 4× mobile CPU throttle), `parametric-lamp-designer` (`1,706ms` init TBT on mobile 4×), `video-to-gif` (synchronous JS LZW encoder), `batch-image-compressor`, `background-remover`, and `pdf-merger-splitter` run heavy loops/parsing on the UI thread.
2. **Continuous 60 FPS Idle WebGL Loops (23 / 27 3D tools)** combined with `devicePixelRatio` up to `2`: On `768×1024` DPR=2 Vertical Tablet, `3d-qr-stand` renders `1.23 MP` (`34.2 FPS`, `23/52` dropped frames) and `parametric-lamp-designer` renders `1.46 MP` (`8.3 FPS`, `166.7ms` p95 frame time, `2,009ms` init TBT).
3. **Layout Shift (`CLS = 0.1771`) on `1024×768` Horizontal Tablet & `0.1067` on `1440×900` Desktop**: Triggered by `FOOTER.c-footer` painting near the top before lazy-loaded route chunks mount into `main.l-page__body`.
4. **SPA Detached DOM Node Retention**: Returning to `/` from tools retains **~3,000 DOM nodes per roundtrip** even after triple forced GC (`3,221` baseline → `6,605` → `9,973` → `14,020` → `17,111` CDP `Nodes`; JS heap `3.83 MB` → `11.22 MB`).

| Form Factor | Viewport Tested | Perf Grade | Cold FCP / LCP (`home`) | Cold TBT (`home` / Heavy 3D) | Key Viewport Performance Profile |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Vertical Mobile Phone** | `390 × 844` (DPR 2, **4× CPU**) | **C+** | `276ms` / `696ms` | `276ms` / `1,706ms` (`lamp`) | 4× CPU throttling exposes synchronous main-thread work: `parametric-lamp-designer` `1,706ms` TBT, `qr-stand` `608ms` TBT, `csv-5000` `1,196ms` freeze |
| **Vertical Tablet** | `768 × 1024` (DPR 2, 1× CPU) | **C** | `84ms` / `192ms` | `0ms` / `2,009ms` (`lamp` WebGL) | **Worst 3D GPU pixel fill-rate**: full-width DPR=2 canvases reach `1.23–1.46 MP` (`qr-stand` drops to `34.2 FPS`; `parametric-lamp` `8.3 FPS`) |
| **Horizontal Tablet** | `1024 × 768` (DPR 1, 1× CPU) | **B-** | `88ms` / `200ms` | `1ms` / `674ms` (`lamp`) | **Worst CLS (`0.1771`)** across `home`, `qr-stand`, `gridfinity`, `csv-converter` (exceeds Google `0.10` Good threshold) |
| **Desktop** | `1440 × 900` (DPR 1, 1× CPU) | **B+** | `88ms` / `200ms` | `0ms` / `771ms` (`lamp`) | Snappy loads (`104–272ms` LCP except `parametric-lamp` `472ms`), `60.4–60.6 FPS` on standard 3D tools; Home `CLS = 0.1067`; detached DOM accumulation on long sessions |
| **Ultrawide Desktop** | `2560 × 1080` (DPR 1, 1× CPU) | **A-** | `108ms` / `212ms` | `8ms` / `654ms` (`lamp`) | Because `.l-page__body` caps at `1280px`, 3D canvas backing stores stay identical to `1440×900` (`0.20–0.36 MP`, `60.4–60.6 FPS`) — zero ultrawide GPU fill-rate penalty |

---

## 2. Initial Bundle Budget & Lazy-Loading Architecture

### 2.1 Initial Startup Budget (`npm run qa:bundle-budget`)
Executed on `PrivKnife/dist/PrivKnife/browser/index.html` (`2.6 KB`):
* **Total Initial Uncompressed JS:** **`285,831` bytes** (Budget limit: `300,000` bytes — **PASS**, `14,169` bytes headroom)
  * `chunk-By6BQD1B.js`: `160,746 B`
  * `main-RVKMDDP2.js`: `89,176 B`
  * `chunk-CsjKV660.js`: `15,127 B`
  * `chunk-xtdvGTPV.js`: `10,404 B`
  * `chunk-DCQNGkpv.js`: `8,536 B`
  * `chunk-K_VmmcvY.js`: `1,842 B`
* **Initial Stylesheet (`styles-VGLKJY2R.css`):** `35 KB` (~35,800 B), total cold initial Home transfer: **`448.3 KB`** across JS/CSS/icons.
* **Risk:** At `285.8 KB` (`95.3%` of the `300 KB` JS budget), any small shared dependency added to `app.config.ts`, `Home`, or `Header` risks breaching the `300 KB` budget.

### 2.2 Cold Transfer Weight Across All 90 Tools (Raw Bytes on Cold Route Visit)

| Category | Tools (`n`) | Avg Cold Transfer | Max Cold Transfer | Primary Heavy Dependencies |
| :--- | :---: | :---: | :---: | :--- |
| **3D Printing & CAD (`3d`)** | 27 | **`1,343.7 KB`** | **`1,616.3 KB`** (`calibration-tolerance-suite`) | `three`, `OrbitControls`, `three-bvh-csg`, `jszip`, dedicated module workers (`411–552 KB`) |
| **Documents & PDF (`documents`)** | 21 | **`990.0 KB`** | **`1,532.3 KB`** (`office-html-to-pdf`) | `pdfjs-dist`, `pdf-lib`, `jspdf`, `jszip`, `qpdf.wasm` (`1.3 MB` lazy on action), `tesseract` (`3.8 MB` + lang packs `0.7–2.9 MB`) |
| **Privacy & Security (`privacy`)** | 7 | **`650.4 KB`** | **`1,270.5 KB`** | `pdfjs-dist` / `pdf-lib` (in `pdf-redaction`), Web Crypto / worker scripts |
| **Audio & Video (`audio-video`)** | 5 | **`598.9 KB`** | **`913.2 KB`** (`soundwave-art-maker`) | `@breezystack/lamejs`, Web Audio / Canvas encoders |
| **Developer Utilities (`dev`)** | 21 | **`581.0 KB`** | **`932.9 KB`** | `xlsx` (`SheetJS`), `papaparse`, `qrcode`, `jsbarcode`, `woff2/encoder.wasm` (`734 KB` on run) |
| **Media & Graphics (`media`)** | 9 | **`578.2 KB`** | **`903.9 KB`** | `jszip`, image codec/canvas helpers |
| **Core (`home`)** | 1 | `448.3 KB` | `448.3 KB` | Angular runtime, i18n EN core, 90-tool catalog metadata |

**Top 10 Heaviest Cold Tool Loads (Initial Route Entry):**
1. `calibration-tolerance-suite` (`3d`): `1,616.3 KB` (`1,564.9 KB` JS, `23` requests)
2. `threaded-tube-pill-organizer` (`3d`): `1,615.7 KB` (`1,564.2 KB` JS, `23` requests)
3. `funnel-scoop-maker` (`3d`): `1,614.0 KB` (`1,562.6 KB` JS, `23` requests)
4. `jar-bottle-rack-maker` (`3d`): `1,609.4 KB` (`1,558.0 KB` JS, `23` requests)
5. `braille-ada-sign-generator` (`3d`): `1,581.2 KB` (`1,529.7 KB` JS, `23` requests)
6. `keycap-switch-tester-maker` (`3d`): `1,576.6 KB` (`1,525.2 KB` JS, `23` requests)
7. `under-desk-clamp-generator` (`3d`): `1,566.4 KB` (`1,514.9 KB` JS, `22` requests)
8. `geometric-plant-pot` (`3d`): `1,564.1 KB` (`1,512.6 KB` JS, `22` requests)
9. `skadis-pegboard-maker` (`3d`): `1,560.7 KB` (`1,509.2 KB` JS, `22` requests)
10. `office-html-to-pdf` (`documents`): `1,532.3 KB` (`1,480.9 KB` JS, `25` requests)

**Lightest Cold Tool Loads:** `exif-stripper` (`428.8 KB`), `dns-checker` (`470.7 KB`), `crypto-hash-uuid` (`474.8 KB`), `calendar-linker` (`474.8 KB`).

**Largest On-Demand WASM / Worker / ML Assets in `dist/PrivKnife/browser/`:**
* `assets/ocr/tesseract-core-lstm.wasm.js`: **`3.8 MB`** (+ language models `eng.traineddata.gz` **`2.9 MB`**, `spa` **`2.1 MB`**, `ita` **`1.6 MB`**, `por` **`1.4 MB`**, `deu` **`1.3 MB`**, `fra` **`691 KB`**)
* `assets/wasm/qpdf.wasm`: **`1.3 MB`**
* `worker-FZYX2RAD.js` (`927 KB`), `worker-OPC4NDD6.js` (`846 KB`), plus ~25 tool-specific `worker-*.js` chunks (`411–552 KB` each, largely duplicating shared Three.js/CSG/PDF logic across per-tool workers)
* `assets/woff2/encoder.wasm`: **`734 KB`**
* `assets/pdf/wasm/`: `quickjs-eval.wasm` (`459 KB`), `openjpeg_nowasm_fallback.js` (`436 KB`), `openjpeg.wasm` (`246 KB`), `jbig2.wasm` (`102 KB`), `qcms_bg.wasm` (`95 KB`)

---

## 3. Core Web Vitals & Navigation Speed Across All 5 Viewports

### 3.1 Selected CWV Matrix (Unthrottled 1× vs Mobile 4× CPU Throttle)

| Route | Viewport (CPU) | FCP | LCP | CLS | TBT | Max Long Task | H1 Visible |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`/` (Home)** | `390×844` (**4×**) | `276ms` | `696ms` | `0` | **`276ms`** | `201ms` | `707ms` |
| `/` (Home) | `390×844` (1×) | `80ms` | `180ms` | `0` | `0ms` | `0ms` | `173ms` |
| `/` (Home) | `768×1024` (1×) | `84ms` | `192ms` | `0` | `0ms` | `0ms` | `188ms` |
| `/` (Home) | `1024×768` (1×) | `88ms` | `200ms` | **`0.1771`** | `1ms` | `51ms` | `192ms` |
| `/` (Home) | `1440×900` (1×) | `88ms` | `200ms` | **`0.1067`** | `0ms` | `0ms` | `192ms` |
| `/` (Home) | `2560×1080` (1×) | `108ms` | `212ms` | `0.0889` | `8ms` | `58ms` | `200ms` |
| **`/tools/3d-qr-stand`** | `390×844` (**4×**) | `256ms` | `860ms` | `0` | **`608ms`** | `342ms` | `1003ms` |
| `/tools/3d-qr-stand` | `1024×768` (1×) | `120ms` | `288ms` | **`0.1771`** | `68ms` | `112ms` | `352ms` |
| `/tools/3d-qr-stand` | `1440×900` (1×) | `88ms` | `272ms` | `0.0721` | `67ms` | `110ms` | `334ms` |
| **`/tools/gridfinity-bin-generator`** | `390×844` (**4×**) | `276ms` | `608ms` | `0` | **`312ms`** | `196ms` | `741ms` |
| `/tools/gridfinity-bin-generator` | `1024×768` (1×) | `92ms` | `216ms` | **`0.1771`** | `24ms` | `67ms` | `281ms` |
| `/tools/gridfinity-bin-generator` | `1440×900` (1×) | `84ms` | `188ms` | `0.0775` | `4ms` | `54ms` | `239ms` |
| **`/tools/parametric-lamp-designer`** | `390×844` (**4×**) | `240ms` | **`1140ms`** | `0` | **`1,706ms`** | **`542ms`** | **`1534ms`** |
| `/tools/parametric-lamp-designer` | `1440×900` (1×) | `84ms` | `472ms` | `0.0822` | **`771ms`** | **`276ms`** | `641ms` |
| **`/tools/pdf-compressor`** | `390×844` (**4×**) | `316ms` | `628ms` | `0` | `252ms` | `221ms` | `630ms` |
| `/tools/pdf-compressor` | `1024×768` (1×) | `84ms` | `164ms` | **`0.1007`** | `0ms` | `0ms` | `155ms` |
| `/tools/pdf-compressor` | `1440×900` (1×) | `72ms` | `144ms` | `0.0304` | `0ms` | `0ms` | `137ms` |
| **`/tools/csv-to-sql-json`** | `390×844` (**4×**) | `216ms` | `400ms` | `0` | `125ms` | `149ms` | `398ms` |
| `/tools/csv-to-sql-json` | `1024×768` (1×) | `76ms` | `140ms` | **`0.1771`** | `0ms` | `0ms` | `133ms` |
| `/tools/local-ocr-text-extractor` | `390×844` (**4×**) | `236ms` | `460ms` | `0` | `144ms` | `175ms` | `461ms` |
| `/tools/font-subsetter-converter` | `390×844` (**4×**) | `264ms` | `452ms` | `0` | `145ms` | `187ms` | `451ms` |
| `/tools/batch-image-compressor` | `390×844` (**4×**) | `220ms` | `384ms` | `0` | `132ms` | `154ms` | `385ms` |
| `/tools/audio-trimmer-booster` | `390×844` (**4×**) | `232ms` | `416ms` | `0` | `126ms` | `165ms` | `413ms` |
| `/tools/exif-stripper` | `390×844` (**4×**) | `216ms` | `320ms` | `0` | `100ms` | `150ms` | `319ms` |

### 3.2 Diagnosed Root Causes for CWV Regressions
1. **CLS = `0.1771` on `1024×768` (`0.1067` on `1440×900`)**: A `PerformanceObserver` `layout-shift` trace confirmed the shifting node is **`FOOTER.c-footer`**. On initial boot before the lazy `loadComponent` chunk (`Home` or tool component) resolves, `main.l-page__body` has `0px` content height, so `c-footer` renders inside the `768px`–`900px` viewport and then shifts downward once the lazy route mounts.
2. **`parametric-lamp-designer` Cold Boot TBT (`1,706ms` mobile 4× / `771ms` desktop)**: `ngAfterViewInit()` invokes `rebuildShadeMesh()` → `generateLampShadeGeometry(this.config())` **synchronously on the main thread** alongside `shadowMap.enabled = true` initialization before yielding to the UI.
3. **Home 90-Card Filter Latency & `TranslatePipe`**: Typing `'pdf'` into Home's search filter completed in `302ms` (mobile 4×) and `274–275ms` (desktop/ultrawide) with `0ms` TBT (`25` matching cards), aided by Angular `OnPush` + `@for (...; track tool.id)`. However, `PrivKnife/src/app/core/i18n/translate.pipe.ts` is marked **`pure: false`**, triggering hundreds of redundant `i18n.t()` lookups across all 90 cards on every change-detection pass.

---

## 4. Active Tool Execution Benchmarks (All 6 Categories)

Benchmarked with real synthetic fixtures (`sample-12p.pdf`, `sample-5000.csv`, `sample-3s.wav`, `sample-1200x800.png`) and action triggers:

| Tool & Scenario | Category | Viewport (CPU) | Wall Time | Main-Thread TBT | Max Long Task | Workers Spawned | Notes |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| Home search (`'pdf'` across 90 cards) | Core | `390×844` (**4×**) | `302ms` | `0ms` | `0ms` | `0` | Smooth keystroke filtering |
| Home search (`'pdf'` across 90 cards) | Core | `1440×900` (1×) | `274ms` | `0ms` | `0ms` | `0` | Identical on `2560×1080` (`275ms`) |
| **`csv-to-sql-json` (5,000-row CSV)** | Dev | `1440×900` (1×) | `739ms` | **`224ms`** | **`274ms`** | **`0`** | Blocks UI thread (PapaParse on main thread) |
| **`csv-to-sql-json` (5,000-row CSV)** | Dev | `390×844` (**4×**) | **`1,828ms`** | **`1,146ms`** | **`1,196ms`** | **`0`** | **1.2s total UI freeze on mobile** |
| `diff-checker` (1,500-line diff) | Dev | `1440×900` (1×) | `1,037ms` | `30ms` | `80ms` | **`1`** | Offloaded via dedicated worker |
| `pdf-compressor` (12-page PDF) | Documents | `1440×900` (1×) | `2,823ms` | **`0ms`** | `0ms` | **`1`** | Worker keeps UI 100% responsive |
| `pdf-password-security` (QPDF WASM, 12p) | Documents | `1440×900` (1×) | `3,048ms` | **`0ms`** | `0ms` | **`1`** | WASM + Worker = zero main-thread jank |
| `pdf-merger-splitter` (12p parse+thumbs) | Documents | `1440×900` (1×) | `1,507ms` | `0ms` | `0ms` | `1` (PDF.js) | PDF.js uses worker; `pdf-lib` assembly runs on main thread |
| `pdf-merger-splitter` (12p parse+thumbs) | Documents | `390×844` (**4×**) | `2,012ms` | `0ms` | `0ms` | `1` (PDF.js) | Thumbnail rendering smooth on 12p |
| `batch-image-compressor` (1200×800 PNG) | Media | `1440×900` (1×) | `1,205ms` | `0ms` | `0ms` | **`0`** | Canvas `toBlob` async, though large batches lack worker |
| `batch-image-compressor` (1200×800 PNG) | Media | `390×844` (**4×**) | `1,512ms` | `0ms` | `0ms` | **`0`** | Single PNG ok; multi-image 4K batches risk jank |
| `background-remover` (1200×800 PNG) | Media | `1440×900` (1×) | `1,005ms` | `0ms` | `0ms` | **`0`** | JS pixel flood/mask loops (`blurAlphaMask`) run on main thread |
| `audio-trimmer-booster` (3s WAV) | Audio-Video | `1440×900` (1×) | `1,205ms` | `0ms` | `0ms` | `0` (init) | DecodeAudioData native; MP3 encode worker spawns on export |
| `audio-bpm-detector` (3s WAV) | Audio-Video | `1440×900` (1×) | `1,206ms` | `40ms` | `90ms` | **`0`** | Minor main-thread onset-detection spike |
| `video-to-gif` (sample clip GIF encode) | Audio-Video | `1440×900` (1×) | `2,519ms` | `0ms` | `0ms` | **`0`** | Sample clip tiny; large videos run pure-JS LZW on main thread (`gif-encoder.ts`) |
| `3d-qr-stand` (QR payload rebuild) | 3D | `1440×900` (1×) | `2,908ms` | `29ms` | `69ms` | **`0`** | Main-thread Three.js `ExtrudeGeometry` rebuilds |
| `gridfinity-bin-generator` (param edit) | 3D | `1440×900` (1×) | `1,005ms` | **`0ms`** | `0ms` | `0`* | Worker-backed mesh pipeline (*initial mesh already built on load) |
| `crypto-hash-uuid` (200 KB input) | Privacy | `1440×900` (1×) | `414ms` | `0ms` | `0ms` | `0` | Web Crypto `subtle.digest` async |
| `exif-stripper` (1200×800 PNG) | Privacy | `1440×900` (1×) | `805ms` | `0ms` | `0ms` | `0` | Binary header slice fast |

---

## 5. Main-Thread Protection & Web Worker Compliance Audit (Directive 3)

Static analysis of all **90 tools** shows **51 tools** instantiate dedicated Web Workers (`new Worker(...)`), while **39 tools** execute solely on the main thread (plus PDF.js internal workers where applicable).

**Directive 3 Compliance Gaps (High-CPU Tools Running Without Web Workers):**
1. **`video-gif-trimmer` (`/tools/video-to-gif`)** — `gif-encoder.ts` runs `quantizePalette()` and `encodeGifFrames()` (pixel-by-pixel Euclidean distance matching + LZW bitpacking via `number[]`) synchronously on the main thread. On real 720p/1080p video clips on mobile, this will block the UI thread for seconds.
2. **`background-remover` (`/tools/background-remover`)** — `engine.ts` executes `blurAlphaMask()` and per-pixel Euclidean color-distance segmentation on the main thread.
3. **`batch-compressor` (`/tools/batch-image-compressor`)** — Decodes and compresses multi-file queues on the main thread without `OffscreenCanvas` in a Web Worker.
4. **`qr-stand-keychain`, `cookie-cutter`, `desk-wedge-nameplate`** — Three legacy 3D tools construct `THREE.ExtrudeGeometry` / CSG meshes synchronously on the main thread (`qr-stand` rebuilds trigger `69ms` main-thread long tasks even on Desktop).
5. **`csv-converter` (`/tools/csv-to-sql-json`)** — Parses CSV/XLSX (`PapaParse` / `SheetJS`) and builds SQL/JSON strings synchronously on the main thread (`1,196ms` max long task on 5,000 rows under 4× mobile CPU).
6. **`pdf-merger` (`/tools/pdf-merger-splitter`)** — Uses PDF.js worker for thumbnail decoding, but runs `pdf-lib` `assemblePdf()` / `splitPdfIntoSinglePages()` / `JSZip` packaging on the main thread.
7. **`audio-bpm-detector` (`/tools/audio-bpm-detector`)** & **`soundwave-art-maker`** — Run DSP energy/onset loops on the main thread (`90ms` long task even on a 3s WAV).

**Unconditional 60 FPS `requestAnimationFrame` Loops in 3D Tools:**
* **23 out of 27 3D tools** run an infinite `requestAnimationFrame(animate)` loop continuously even when idle (`autoRotate === false`, no OrbitControls interaction), with `qr-stand-keychain`, `cookie-cutter`, and `parametric-lamp-designer` also setting `preserveDrawingBuffer: true`.
* Only the **4 newest `MeshViewport` tools** (`calibration-tolerance-suite`, `funnel-scoop-maker`, `jar-bottle-rack-maker`, `threaded-tube-pill-organizer`) implement **on-demand rendering** (`controls.addEventListener('change', this.render)`), achieving near-zero idle GPU/battery draw.

---

## 6. Viewport-Specific Performance & 3D WebGL Scaling Analysis

### 3D Canvas Backing-Store & Frame Rate Across All 5 Viewports

| 3D Tool | Viewport | DPR | CSS Size | Backing Buffer | Megapixels | FPS | p95 Frame | Dropped (>33ms) | Init TBT |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`/tools/3d-qr-stand`** | Mobile (`390×844`) | `2` | `292×460` | `584×920` | `0.54 MP` | `47.8` | `33.4ms` | `12 / 73` | `64ms` |
| `/tools/3d-qr-stand` | **Vert. Tablet (`768×1024`)** | `2` | `670×460` | **`1340×920`** | **`1.23 MP`** | **`34.2`** | `33.4ms` | **`23 / 52`** | `77ms` |
| `/tools/3d-qr-stand` | Horiz. Tablet (`1024×768`) | `1` | `926×460` | `926×460` | `0.43 MP` | `60.6` | `16.7ms` | `0 / 91` | `52ms` |
| `/tools/3d-qr-stand` | Desktop (`1440×900`) | `1` | `665×460` | `665×460` | `0.31 MP` | `60.6` | `16.8ms` | `0 / 91` | `46ms` |
| `/tools/3d-qr-stand` | Ultrawide (`2560×1080`) | `1` | `665×460` | `665×460` | `0.31 MP` | `60.4` | `16.8ms` | `0 / 91` | `47ms` |
| **`/tools/gridfinity-bin-generator`** | Mobile (`390×844`) | `2` | `274×378` | `548×756` | `0.41 MP` | `54.1` | `33.3ms` | `4 / 82` | `15ms` |
| `/tools/gridfinity-bin-generator` | Vert. Tablet (`768×1024`) | `2` | `276×378` | `552×756` | `0.42 MP` | `57.0` | `33.3ms` | `4 / 86` | `15ms` |
| `/tools/gridfinity-bin-generator` | Horiz. Tablet (`1024×768`) | `1` | `404×378` | `404×378` | `0.15 MP` | `60.4` | `16.7ms` | `0 / 91` | `0ms` |
| `/tools/gridfinity-bin-generator` | Desktop (`1440×900`) | `1` | `532×378` | `532×378` | `0.20 MP` | `60.4` | `16.8ms` | `0 / 91` | `1ms` |
| `/tools/gridfinity-bin-generator` | Ultrawide (`2560×1080`) | `1` | `532×378` | `532×378` | `0.20 MP` | `60.6` | `16.8ms` | `0 / 91` | `1ms` |
| **`/tools/parametric-lamp-designer`** | Mobile (`390×844`) | `2` | `324×380` | `648×760` | `0.49 MP` | **`12.8`** | `100.0ms` | **`19 / 20`** | **`1,332ms`** |
| `/tools/parametric-lamp-designer` | **Vert. Tablet (`768×1024`)** | `2` | `702×520` | **`1404×1040`** | **`1.46 MP`** | **`8.3`** | **`166.7ms`** | **`12 / 13`** | **`2,009ms`** |
| `/tools/parametric-lamp-designer` | Horiz. Tablet (`1024×768`) | `1` | `544×520` | `544×520` | `0.28 MP` | **`17.9`** | `66.7ms` | `26 / 27` | `674ms` |
| `/tools/parametric-lamp-designer` | Desktop (`1440×900`) | `1` | `693×520` | `693×520` | `0.36 MP` | **`15.7`** | `83.4ms` | `23 / 24` | `801ms` |
| `/tools/parametric-lamp-designer` | Ultrawide (`2560×1080`) | `1` | `693×520` | `693×520` | `0.36 MP` | **`17.4`** | `66.7ms` | `26 / 27` | `654ms` |

**Key Viewport Takeaways:**
* **Vertical Mobile (`390×844`)**: 4× CPU throttling is the dominant bottleneck — JS bundle parsing on `3d` routes (`1.3–1.6 MB`) pushes cold TBT to `312–1,706ms`, and non-worker tools (`csv-5000`: `1,196ms` max long task) freeze scrolling/taps.
* **Vertical Tablet (`768×1024`)**: **Unexpectedly the worst GPU fill-rate stress case** for 1-column 3D tools (`qr-stand`, `parametric-lamp`) because full width (`670–702px`) × `DPR 2` (`setPixelRatio(Math.min(dpr, 2))`) produces **`1.23–1.46 MP`** backing canvases (4× the pixel count of Desktop `1440×900` DPR 1), dropping `qr-stand` to `34.2 FPS` and `parametric-lamp` to `8.3 FPS` (with shadow maps enabled).
* **Horizontal Tablet (`1024×768`)**: Hits peak **`CLS = 0.1771`** on initial load due to footer layout shift before lazy route mount; DPR 1 keeps WebGL fill-rate fast (`60.4–60.6 FPS` on `qr-stand`/`gridfinity`).
* **Desktop (`1440×900`)**: Strong baseline (`72–104ms` FCP, `104–272ms` LCP on standard tools, `0ms` TBT on most non-3D tools), only hampered by `parametric-lamp-designer` shadow-mapped 60 FPS loop (`15.7 FPS`, `801ms` init TBT) and `CLS = 0.1067` on Home.
* **Ultrawide (`2560×1080`)**: Because `.l-page__body` locks at `1280px`, WebGL canvases never scale past Desktop pixel dimensions (`0.20–0.36 MP`), avoiding 4K/ultrawide GPU bottlenecks — though expanding ultrawide layouts in the future should pair with `setPixelRatio(Math.min(dpr, 1.5))` and on-demand rendering.

---

## 7. Memory Hygiene, DOM & WebGL Lifecycle Audit (Directive 4)

Sequential SPA navigation across 15 heavy routes returning to `/` every 3 tools (with forced CDP `HeapProfiler.collectGarbage`) revealed:

| Navigation Checkpoint | JS Heap Used / Total | CDP DOM `Nodes` | Event Listeners | Documents |
| :--- | :---: | :---: | :---: | :---: |
| `baseline-home` (`/`) | `3.83 / 4.50 MB` | `3,221` | `115` | `1` |
| `/tools/3d-qr-stand` | `7.07 / 8.19 MB` | `3,516` | `91` | `1` |
| `/tools/gridfinity-bin-generator` | `7.08 / 8.19 MB` | `3,793` | `59` | `1` |
| `/tools/parametric-lamp-designer` | `7.68 / 8.69 MB` | `4,261` | `138` | `1` |
| `return-home-4` (`/`) | `8.21 / 8.94 MB` | **`7,350`** | `118` | `1` |
| `/tools/cookie-cutter` | `8.32 / 9.19 MB` | `7,578` | `90` | `1` |
| `/tools/lithophane-maker` | `8.51 / 9.44 MB` | `7,840` | `62` | `1` |
| `/tools/pdf-compressor` | `9.25 / 9.94 MB` | `7,981` | `55` | `1` |
| `return-home-8` (`/`) | `10.24 / 10.94 MB` | **`10,929`** | `119` | `1` |
| `/tools/pdf-password-security` | `9.72 / 10.44 MB` | `11,138` | `63` | `1` |
| `/tools/batch-image-compressor` | `9.76 / 10.44 MB` | `11,059` | `34` | `1` |
| `/tools/audio-trimmer-booster` | `10.01 / 10.69 MB` | `11,180` | `67` | `1` |
| `return-home-12` (`/`) | `10.75 / 11.44 MB` | **`14,020`** | `119` | `1` |
| `/tools/font-subsetter-converter` | `10.15 / 10.94 MB` | `14,127` | `40` | `1` |
| `/tools/local-ocr-text-extractor` | `10.30 / 10.94 MB` | `14,205` | `59` | `1` |
| `/tools/diff-checker` | `10.40 / 10.94 MB` | `14,227` | `50` | `1` |
| `return-home-16` (`/`) | **`11.22 / 12.19 MB`** | **`17,111`** | `119` | `1` |

**Confirmed Findings:**
1. **Verified Detached DOM Node Retention Across Route Switches**: Even under an isolated **triple forced GC pass** (`liveEls = 1,951` on `/` vs `154–239` on tool routes), CDP `Nodes` stepped monotonically upward by **~3,000 retained nodes per visit to `/`**: `3,516` → `6,605` → `6,748` → `9,696` (and `3,221` → `17,111` over 4 roundtrips). Over long user sessions browsing back and forth across multiple tools, retained detached Home trees accumulate memory.
2. **WebGL Context Disposal**:
   * `MeshViewport` (`src/app/tools/3d/shared/mesh-viewport.ts`) cleanly disconnects `ResizeObserver`, disposes controls/geometries/materials, calls `renderer.dispose()` + `renderer.forceContextLoss()`, and removes the canvas.
   * No `Too many active WebGL contexts` errors occurred across 6 consecutive 3D tool visits, though `qr-stand-keychain`, `cookie-cutter`, `parametric-lamp-designer`, `calibration-tolerance-suite`, `jar-bottle-rack-maker`, and `threaded-tube-pill-organizer` omit `forceContextLoss()`, relying on GC for context release.
3. **Zero External Network Activity**: `0` external HTTP requests observed across all 513 UX sweep checks and all performance benchmark runs.

---

## 8. Prioritized Performance Optimization Roadmap

| Priority | Bottleneck | Impact | Concrete Fix |
| :---: | :--- | :--- | :--- |
| **P0** | **Convert 23 continuous-rAF 3D viewers to on-demand rendering** | Eliminates idle 60 FPS GPU/battery drain; fixes `8.3 FPS` (`parametric-lamp`) & `34.2 FPS` (`qr-stand`) tablet slowdowns | Migrate legacy 3D tools to `MeshViewport`'s event-driven render pattern (`controls.addEventListener('change', render)` + render on parameter change, running rAF only when `autoRotate()` or damping is active). Disable `preserveDrawingBuffer: true` except on-demand during PNG snapshot capture. |
| **P0** | **Offload `parametric-lamp-designer` initial geometry & disable continuous shadow-map updates** | Cuts cold mobile 4× TBT from `1,706ms` → `<200ms` and boosts FPS from `8–17 FPS` → `60 FPS` | Move `generateLampShadeGeometry` to a Web Worker (or async deferred chunk after first paint) and render `shadowMap.autoUpdate = false` (updating only on mesh/light changes) or disable real-time shadows on mobile/DPR>1. |
| **P0** | **Move `csv-converter`, `video-gif-trimmer`, `background-remover`, `batch-compressor`, `qr-stand` rebuilds to Web Workers** | Eliminates `1,196ms` mobile CSV freeze and multi-second GIF/image UI blocking (Directive 3 compliance) | Wrap `PapaParse`/`SheetJS` (`csv-converter`), `encodeGifFrames`/`quantizePalette` (`video-gif-trimmer`), `blurAlphaMask` (`background-remover`), `OffscreenCanvas` compression (`batch-compressor`), and `ExtrudeGeometry` (`qr-stand`/`cookie-cutter`) in module Web Workers. |
| **P1** | **Eliminate `CLS = 0.1771` footer jump on initial load** | Brings Horizontal Tablet (`1024×768`) and Desktop (`1440×900`) CLS to `0.00` | Add `min-height: calc(100vh - 160px);` (or skeleton placeholder) to `main.l-page__body` in `_l-page.scss` so `.c-footer` starts below the fold before lazy route chunks finish importing. |
| **P1** | **Investigate & fix detached DOM node retention (`+3,000` nodes per `/` visit)** | Prevents linear memory growth during multi-tool sessions (Directive 4) | Profile retained `Home` component / `I18nService` / `TranslatePipe` references in Chrome DevTools Heap Snapshot (`Detached HTMLDivElement`); convert `TranslatePipe` (`pure: false` → pure signal-backed lookup or component signal) so pipe instances do not hold closures or re-evaluate 400+ times per CD tick. |
| **P2** | **Clamp 3D WebGL `devicePixelRatio` smartly on high-res tablets/mobile** | Cuts tablet WebGL fragment workload by `44%–60%` | Use `Math.min(window.devicePixelRatio || 1, 1.5)` (or `1.25` when canvas > `500px` wide) instead of `2`, preventing `1.23–1.46 MP` overdraw on `768×1024` DPR=2 tablets. |
| **P2** | **Deduplicate per-tool worker bundles & guard `285.8 KB` initial JS budget** | Cuts `411–552 KB` × 25 duplicated `worker-*.js` Three.js/CSG chunks and preserves `<300 KB` budget headroom | Consolidate shared 3D/PDF worker kernels where feasible and add an automated CI check keeping `qa:bundle-budget` under `290 KB`. |
| **P3** | **Add `forceContextLoss()` on all 3D `ngOnDestroy()` hooks** | Guarantees immediate WebGL context reclamation on mobile browsers | Mirror `MeshViewport.dispose()` (`renderer.dispose(); renderer.forceContextLoss();`) in `qr-stand-keychain`, `cookie-cutter`, `parametric-lamp-designer`, and remaining 3D components. |
