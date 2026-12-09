# PrivKnife — 5-Viewport UX & Accessibility Audit Report

**Initial Audit Date:** 2026-12-02  
**Live Browser Verification Date:** 2026-12-09  
**Build Audited:** `PrivKnife/dist/PrivKnife/browser` (Angular 22 standalone production build, verified live at `http://127.0.0.1:4201` via `PrivKnife/qa/secure-preview.mjs` with production CSP/security headers)  
**Catalog Scope:** **95 / 95 routes** — 5 core routes (`/`, `/ui-kit`, `/privacy`, `/terms`, `/non-existent-route-404`) + all 90 tools registered in `PrivKnife/qa/tool-manifest.json` across 6 categories (`3d`: 27, `dev`: 21, `documents`: 21, `media`: 9, `privacy`: 7, `audio-video`: 5).  
**Remediation Roadmap:** [`specs/UX_AUDIT_REMEDIATION_ROADMAP.md`](specs/UX_AUDIT_REMEDIATION_ROADMAP.md) (**Specs 147–154**)

---

## 1. Executive Summary & 5-Viewport Scorecard

All **95 / 95 routes** load cleanly with HTTP `200`, `0` timeouts, `0` uncaught console errors, and `0` external network requests (confirming strict client-side containment). Across tablet, desktop, and ultrawide viewports (`768px`, `1024px`, `1440px`, `2560px`), document-level horizontal overflow is `0 / 95`.

However, live browser verification uncovered **mobile horizontal overflows missed by the initial pass** (`7` tools on fresh `390×844` load + `9` additional tools when resizing desktop → mobile without reload) alongside confirmed systemic defects: Dark Mode white-on-white `<input class="c-input">` controls, undefined CSS custom properties, WCAG AA contrast failures, non-persistent theme state, exact `768px` and `1024px` breakpoint collisions, sub-44px / sub-24px touch targets, raw/untranslated i18n strings in EN and ES, and a rigid `1280px` container cap on ultrawide displays.

| Form Factor | Viewport Tested | Overall UX Grade | Document Overflow | Key Strengths | Primary UX Gaps |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **Vertical Mobile Phone** | `390 × 844` (DPR 2, Touch) | **C** | **7 / 95** fresh load (`+9` on resize; `pdf-compressor` also overflows in ES) | Clean 1-col card stacking on most tools; `invoice-maker` mobile Edit/Preview tabs; `battery-sdcard-case-maker` puts 3D canvas above controls (`order: -1`) | **7 tools overflow horizontally on fresh load** (`+20px` to `+141px`) and **9 more on resize** (`+7px` to `+219px`); **32 / 90** tools push workspace (`24`) or `<canvas>` (`8`) below `844px` fold (up to `2683px`); `95 / 95` routes have `<44px` targets (`76 / 95` have `<24px`); hero badge wraps & search placeholder clips |
| **Vertical Tablet** | `768 × 1024` (DPR 2, Touch) | **C** | `0 / 95` routes | 2-column Home tool grid (`md: 768px`); `header` `70px` (`6.8%` of height); `0 / 90` workspaces below `1024px` | **Exact `768px` breakpoint collision**: `braille-ada-sign-generator` clips buttons inside `.c-card { overflow: hidden }` & overlaps `.btn-grid-3` (`124×36px`); **6 tools** squeeze tall sub-panels to `123–149px` (`gridfinity` canvas `269×378px`); **5 collapsing tools** bury `<canvas>` below `1024px` (`1560–2051px`); Home card footers have `0px` gap & orphaned category pill |
| **Horizontal Tablet** | `1024 × 768` (DPR 1, Touch) | **C+** | `0 / 95` routes | 3-column Home tool grid (`lg: 1024px`); `100%` horizontal viewport utilization | **Exact `15` tools use `@media (max-width: 1024px)`** (inclusive), collapsing `1024px` landscape into 1 column; sticky `70px` header consumes `9.1%` of `768px` height; **6 tools** push workspace (`audio-bpm-detector` `907px`) or `<canvas>` (`5` collapsing tools `1528–2051px`) below `768px` fold |
| **Desktop** | `1440 × 900` (DPR 1, Pointer) | **B** | `0 / 95` routes | Crisp 3-col grid (`1280px` container = `88.9%` utilization); `89 / 90` tools keep workspace above fold; side-by-side split studios work well | Dark Mode `<input class="c-input">` renders **white text (`#f8fafc`) on white background (`#ffffff`)**; Light/Dark muted text & privacy badge fail WCAG AA; Dark Mode resets on reload; only **1 tool** (`audio-bpm-detector`, `911px`) sits below fold |
| **Ultrawide Desktop** | `2560 × 1080` (& `3440 × 1440` spot-check) | **C+** | `0 / 95` routes | `0 / 90` tools below fold; comfortable line lengths on text pages | `.l-page__body`, `.c-header__inner`, `.c-footer__inner` hard-cap at `1280px` (`50.0%` utilization at `2560px`, `37.2%` at `3440px`); Home stays 3 columns; 3D/split studio viewports remain frozen at desktop dimensions |

---

## 2. Methodology, Coverage & Live Verification Corrections

1. **Full-Catalog Live Built-In Browser Verification (2026-12-09)**:
   - Served `PrivKnife/dist/PrivKnife/browser` via `PrivKnife/qa/secure-preview.mjs --port 4201` with production security headers.
   - Exercised **all 95 routes × 5 viewports** (`390×844`, `768×1024`, `1024×768`, `1440×900`, `2560×1080`, plus `3440×1440` on `/`) in the live built-in browser, testing both fresh loads and dynamic viewport resizes, Light & Dark modes, reload persistence, and Spanish (`es`) localization.
   - Result: **95 / 95 routes loaded cleanly** (`0` timeouts, `0` console errors, `0` failed/external network requests).
2. **Corrections to the 2026-12-02 Initial Audit Pass**:
   - **Mobile horizontal overflow (previously reported as `0 / 94`):** Live testing caught **7 tools overflowing on fresh `390×844` load** (`drawer-divider-grid-maker`, `json-sql-formatter`, `pdf-repair-metadata`, `pdf-watermark-numbering`, `regex-tester-debugger`, `pdf-form-studio`, `pdf-cropper-booklet`; plus `pdf-compressor` in Spanish) and **9 more overflowing on desktop→mobile resize** without reload.
   - **`/ui-kit` timeout (previously reported as timed out on all 5 viewports):** `/ui-kit` loads cleanly with HTTP `200`; the initial script only timed out because it waited for an `<h1>`, which `showcase.ts` omits (`0` `<h1>`, `1` `<h2>`, `10` `<h3>`).
   - **ES `/tools/local-ocr-text-extractor` timeout (previously reported as 25s timeout):** Loaded cleanly in `171ms` in Spanish with `0` raw keys.
   - **3D `touch-action` (previously reported as 8 tools lacking `touch-action`):** While 8 tools omit `touch-action: none` in their SCSS, Three.js `OrbitControls` sets inline `touch-action: none` on `<canvas>` post-mount (`node_modules/three/examples/jsm/controls/OrbitControls.js`), so **all 27 / 27 3D tools** have `touch-action: none` at runtime. The remaining UX issue is scroll-trap ergonomics on full-width mobile viewports, not missing `touch-action`.
   - **Below-the-fold counts & `battery-sdcard-case-maker`:** `battery-sdcard-case-maker` already applies `order: -1` to its viewport column at `max-width: 899px`, placing its canvas at **`467px`** on mobile (not `2389px`), `429px` on vertical tablet, and `330px` on desktop. `rugged-hinged-box-maker` and `pet-id-tag-generator` also sit above the fold on tablet and desktop. Corrected below-fold counts: **32** (mobile `844px`), **5** canvases (vertical tablet `1024px`), **6** (horizontal tablet `768px`), **1** (desktop `900px`), **0** (ultrawide `1080px`).
   - **`@media (max-width: 1024px)` count:** Confirmed **exact 15 tools** (not 16) in both live browser and source grep.
   - **Refined A11y counts:** Skipped heading levels occur on **63 / 95** routes (not 67/94); unlabeled form controls occur on **31 / 95** routes totaling **156** controls (not 41/94 / 235); `<24×24px` touch targets occur on **76 / 95** routes (not 71/94); strict `height > 80px` narrow sub-panels `<260px` at `768px` occur on **6** tools (not 23).
   - **New ES localization defect found:** `json-sql-formatter`, `email-signature-generator`, and `pet-id-tag-generator` leak substantial untranslated English copy when switched to Spanish (`es`), and `pet-id-tag-generator` displays duplicate `"3."` section numbering.

---

## 3. Cross-Viewport Global Architecture Findings

### 3.1 Undefined CSS Custom Properties & Light/Dark Theme Contrast Failures
A static scan of `PrivKnife/src/app/` against `PrivKnife/src/styles/01_utilities/_css-variables.scss` (confirmed visually in live Light & Dark modes) shows **dozens of tool stylesheets referencing non-existent CSS custom properties**:

| Undefined Variable Referenced | Occurrence Count | Valid Token in `_css-variables.scss` | Visible UX Impact |
| :--- | :---: | :--- | :--- |
| `--color-border` | **38 files** | `--color-border-default` | Tool cards, swatches, and preview frames lose theme-aware borders |
| `--color-text` | **25 files** | `--color-text-primary` | Text fails to invert reliably across theme toggles |
| `--color-surface` | **18 files** | `--color-bg-surface` | Workshop viewports/panels lose surface background in Dark Mode |
| `--border-subtle` | **14 files** | `--color-border-subtle` | Divider borders disappear in Dev tools (`cron`, `encoder-decoder`, `json-sql-formatter`, etc.) |
| `--text-secondary` | **10 files** | `--color-text-secondary` | Secondary labels fall back to inherited color (`json-sql`, `regex-tester`, etc.) |
| `--color-surface-alt` / `--color-bg` / `--bg-subtle` | **8 files each** | `--color-bg-subtle` / `--color-bg-base` | Panel surfaces break theme consistency |
| `--color-card-bg-subtle` | **5 files** | `--color-bg-subtle` | **Severe Light-Mode readability bug**: `.braille-callout` in `braille-ada-sign-generator` falls back to dark `rgba(30, 41, 59, 0.7)` behind dark `#475569` text |

**Verified WCAG 2.1 Contrast & Theme Defects (Observed Live):**
* **CRITICAL — Invisible White-on-White Inputs in Dark Mode (`~1.05:1`)**: `_c-input.scss` styles `.c-input__control`, **not** `.c-input`. However, **278 template occurrences** across `home.ts`, `email-signature-generator.component.ts`, `color-palette-extractor.component.ts`, `dns-checker.component.ts`, `json-sql-formatter.component.html`, and many other tools apply `class="c-input"` directly on `<input>`/`<textarea>`/`<select>` elements. In Dark Mode (`[data-theme="dark"]`), `<input class="c-input">` renders `#f8fafc` text on a stark `#ffffff` browser-default background (completely unreadable on `email-signature-generator`, and stark white unstyled boxes on Home search and `json-sql-formatter`). Additionally, `email-signature-generator` hardcodes `#fff` / `#f1f5f9` on `.preview-stage` and `.email-mockup-header`.
* **Light Mode `--color-text-muted` (`#94a3b8` on `#ffffff`)**: **`~2.56:1`** (fails WCAG AA `4.5:1`).
* **Dark Mode `--color-text-muted` (`#64748b` on `#131b28` card / `#0b0f17` page)**: **`~3.44:1`** on cards and **`~4.03:1`** on page canvas (both fail WCAG AA `4.5:1`).
* **`.c-badge--privacy`**: **`~3.53:1`** in Light Mode (`#059669` on `#d1fae5`) and **`~4.08:1`** in Dark Mode (`#059669` on `rgba(5, 150, 105, 0.15)` over `#131b28`) — both fail WCAG AA `4.5:1`.
* **Dark Mode Not Persisted**: `PrivKnife/src/app/components/header/header.ts` holds `isDarkMode` only in an in-memory `signal(false)` without `localStorage` or `prefers-color-scheme`; reloading resets `html[data-theme]` from `'dark'` back to `null`.

### 3.2 Systematic Breakpoint Boundary Collisions (`768px` & `1024px`)
`PrivKnife/src/styles/01_utilities/_sass-variables.scss` defines `"md": 768px` and `"lg": 1024px` using mobile-first `min-width` queries in `_l-columns.scss`. However, individual tools override grids with **inclusive desktop-first `max-width` media queries**:
1. **Exact `15` tools use `@media (max-width: 1024px)`**: `3d-qr-stand`, `background-remover`, `calendar-linker`, `color-palette-extractor`, `cookie-cutter`, `crypto-hash-uuid`, `css-mesh-gradient-maker`, `csv-to-sql-json`, `desk-wedge-nameplate`, `favicon-app-icon-suite`, `og-card-maker`, `screenshot-mockup`, `soundwave-art-maker`, `subtitles-shifter`, and `video-to-gif`. Because `1024px` matches `max-width: 1024px`, **Horizontal Tablet (`1024×768`)** collapses into a single stacked column. (The 3 tools using `min-width: 1024px` — `email-signature-generator`, `markdown-cheatsheet`, `robots-sitemap-builder` — correctly remain 2-column.)
2. **14+ tools combine `@media (max-width: 768px)` with `.l-columns--12`** (which activates 12 columns at `min-width: 768px`). At exact `768px` (**Vertical Tablet**), sub-panels crush down to `123–149px` and buttons inside `.c-card { overflow: hidden }` clip or overlap (`braille-ada-sign-generator`).

### 3.3 Touch Target Sizing (WCAG 2.5.5 & 2.5.8) & Minimum Font Floor
Across all 95 verified routes:
* **95 / 95 routes** contain interactive controls smaller than **`44×44px`** on Mobile (`390×844`) and Vertical Tablet (`768×1024`).
* Even the global `<app-header>` fails 44px touch targets: `.c-header__brand` (`120×36px`), `.c-lang-selector__button` (`80×36px`), and theme toggle `.c-button--small` (`73×36px`). `.c-button` defaults to `min-height: 40px`, `.c-button--small` / `--chip` to `36px`, and `.c-button--icon-only` to `38×38px`.
* **76 / 95 routes** (`75 / 90` tools + `/ui-kit`) contain clickable controls smaller than **`24×24px`** (failing WCAG 2.5.8 Level AA), led by `css-mesh-gradient-maker`, `jar-bottle-rack-maker`, `invoice-maker`, and `case-unicode-text-studio`.
* **95 / 95 routes** render at least one visible text element under `12px`, driven globally by `.c-lang-selector__chevron { font-size: 0.625rem }` (`10px`) in the shared header plus tool badges/sub-labels down to `0.62rem` (`9.92px`).

### 3.4 Semantic Accessibility, I18n & Catalog Gaps
* **Missing `Audio & Video` Category Filter on Home**: `PrivKnife/src/app/pages/home/home.ts` hosts **5** `audio-video` tools out of 90 and resolves `home.categories.audioVideo` on card footers, yet the filter bar only renders 6 pills (`All Tools (90)`, `Privacy & Security`, `Documents & PDF`, `Media & Graphics`, `Developer Utilities`, `3D Printing & CAD`).
* **Stale Tool Count Copy**: `index.html` and `/non-existent-route-404` advertise `"29+"` tools, and `home.ribbonTools` / search placeholder advertise `"59+"`, contradicting the `"All Tools (90)"` pill right below.
* **Raw i18n Key Rendered (`common.interactiveViewport`)**: Exact **4** live 3D tools (`cappuccino-stencil-maker`, `hsw-insert-adapter`, `keycap-switch-tester-maker`, `pet-id-tag-generator`) render literal `common.interactiveViewport` in an `<h2>` because that key is missing from `src/app/core/i18n/locales/`. No other routes render raw i18n keys.
* **Untranslated English Leaking into Spanish (`es`) Mode**: Live ES inspection revealed extensive hardcoded English UI controls, labels, placeholders, and presets on `json-sql-formatter` (`Open File`, `Indentation`, `2 Spaces`, `Sort Keys A → Z`, `Root Type / Schema`, `Formatted`, `Minify`, `Tree`, `JSONPath Filter`, placeholder/empty-state text), `email-signature-generator`, and `pet-id-tag-generator` (which also displays duplicate `"3."` section numbering: `"3. Estilo de Montaje..."` followed by `"3. Medical Alert..."`).
* **Missing/Duplicate `<h1>`, Visual Heading Inversion & Skipped Levels**:
  * `/ui-kit` (`showcase.ts`) has **0 `<h1>`** elements (starts at `<h2>`).
  * `/tools/markdown-cheatsheet` renders **2 `<h1>`** elements (page title + live preview `<h1>` inside `engine.ts`).
  * `cappuccino-stencil-maker`, `keycap-switch-tester-maker`, and `json-sql-formatter` render page `<h1>` visually smaller (`23px` / `.c-header__title`) than section `<h2>` (`35px` / card headers).
  * **63 / 95 routes** (`60 / 90` tools + `/`, `/privacy`, `/terms`) skip heading levels (`<h1>` directly to `<h3>`).
* **Unlabeled Form Controls**: **31 / 95 routes** (`30` tools + `/` search input) contain **156 unlabeled form controls** lacking `<label for>`, wrapping `<label>`, `aria-label`, `aria-labelledby`, or `title` (e.g., Home `1`, `invoice-maker` `13/26`, `css-mesh-gradient-maker` `18/20`, `parametric-lamp-designer` `18/18`, `desk-wedge-nameplate` `9/12`).

---

## 4. Detailed Per-Viewport Breakdown

### 4.1 Vertical Mobile Phone (`390 × 844`, Touch, DPR 2)

**What Works Well**
* **Compact Header (`57px`, `6.6%` of `844px`)**: Hides `.c-header__tagline` and `.c-header__actions app-badge` on narrow viewports so brand + language selector + theme toggle fit cleanly on one row.
* **Mobile-First Patterns Where Adopted**: `invoice-maker` provides a dedicated `Edit Document` / `Live PDF Preview` tab bar (`<=900px`), and `battery-sdcard-case-maker` uses `order: -1` (`<=899px`) to bring its 3D viewport above controls (`canvas top: 467px`).

**Confirmed Issues & Live Observations**
1. **Horizontal Document Overflow on Mobile (7 Fresh-Load + 9 Resize Routes)**:
   * **7 tools overflow even on a fresh `390×844` load**: `drawer-divider-grid-maker` (`+141px`), `json-sql-formatter` (`+118px`), `pdf-repair-metadata` (`+52px`), `pdf-watermark-numbering` (`+44px`), `regex-tester-debugger` (`+28px`), `pdf-form-studio` (`+25px`), and `pdf-cropper-booklet` (`+20px`). In Spanish (`es`), `pdf-compressor` also overflows `+53px` on fresh load.
   * **9 additional tools overflow when dynamically resizing desktop → `390×844` without reload** (Three.js canvases / grid columns retain desktop width): `knob-dial-handwheel-maker` (`+219px`), `cable-comb-clip-maker` (`+153px`), `washer-spacer-shim-maker` (`+140px`), `tool-bit-holder-maker` (`+135px`), `device-wall-cradle-maker` (`+124px`), `rugged-hinged-box-maker` (`+121px`), `battery-sdcard-case-maker` (`+117px`), `pdf-compressor` (`+69px`), and `pdf-to-word-markdown` (`+7px`).
2. **Primary Workspace / Canvas Pushed Far Below the Fold (`32 / 90` tools)**:
   * `24` tools place their primary workspace container below `844px`, and `8` more place their `<canvas>` below `844px` (`32` total).
   * Worst offenders: `lithophane-maker` (`canvas: 2683px`), `3d-qr-stand` (`2557px`), `cappuccino-stencil-maker` (`2479px`), `cookie-cutter` (`2219px`), `device-wall-cradle-maker` (`1486px`), `cable-comb-clip-maker` (`1479px`), and `audio-bpm-detector` (`workspace: 1218px`).
3. **Hero & Search Efficiency on Home (`/`)**:
   * Top privacy badge wraps onto 2 lines (`37px`); search placeholder `"Search 59+ private tools..."` clips mid-character; category pills wrap to 3–4 rows; **0 full tool cards** fit above `844px`.
4. **3D Viewport Touch-Scroll Trap Ergonomics**:
   * All 27 3D tools apply `touch-action: none` on `<canvas>` (19 via SCSS + 8 inline via Three.js `OrbitControls`). Because mobile canvases span nearly the full viewport width, dragging across the canvas rotates the model instead of scrolling the page unless clear scroll gutters or an explicit interaction toggle are provided.

---

### 4.2 Vertical Tablet (`768 × 1024`, Touch, DPR 2)

**What Works Well**
* **Zero horizontal overflow (`0 / 95` routes)**, balanced 2-column Home grid, `70px` header (`6.8%` of height), and **`0 / 90`** primary workspace containers below `1024px`.

**Confirmed Issues & Live Observations**
1. **Card Clipping, Button Overlap & Thick Slider Track (`braille-ada-sign-generator`)**:
   * `.l-columns--12` splits into narrow columns at `min-width: 768px`, while `.btn-grid-3` collapses to 2 columns and `.c-button` enforces `white-space: nowrap`.
   * Result: `.c-button--small` controls overlap (`124×36px`), the right side of the `"🌴 CA..."` Braille Standard button is **sliced off inside `.c-card { overflow: hidden }`**, and `.c-input__slider` (`min-height: 38px`) renders as a thick gray capsule instead of a 6px track.
2. **Cramped Narrow Sub-Panels (`6` tools `< 260px` tall panels + cramped 3D viewports)**:
   * `email-signature-generator` (`123px`), `csv-vector-chart-builder` (`149px`), `emergency-recovery-kit` (`149px`), `floor-plan-furniture-scaler` (`149px`), `passport-biometric-photo` (`149px`), and `pdf-image-converter` (`149px`). `gridfinity-bin-generator`'s 3D canvas shrinks to `269×378px`.
3. **5 Collapsing Tools Bury `<canvas>` Below `1024px`**:
   * Because they collapse to 1 column at `<=1024px`, `og-card-maker` (`2051px`), `3d-qr-stand` (`1923px`), `desk-wedge-nameplate` (`1719px`), `cookie-cutter` (`1680px`), and `background-remover` (`1560px`) push their preview canvas far below the fold.
4. **Home Card Footer Collision & Orphaned Pill**:
   * `.l-extremo` in `home.ts` card footers lacks `gap` / `justify-content: space-between`, causing the category label to press directly against `"Open Tool →"` (`0px` gap). Category filter pills wrap onto 2 rows leaving `"3D Printing & CAD"` orphaned on row 2.

---

### 4.3 Horizontal Tablet (`1024 × 768`, Touch, DPR 1)

**What Works Well**
* **Zero horizontal overflow (`0 / 95` routes)**; Home transitions cleanly to a 3-column grid (`lg: 1024px`) with `100%` width utilization and all category pills on 1 row.

**Confirmed Issues & Live Observations**
1. **Exact `15` Tools Collapse to 1 Column at `1024px` (`max-width: 1024px` Bug)**:
   * `3d-qr-stand`, `background-remover`, `calendar-linker`, `color-palette-extractor`, `cookie-cutter`, `crypto-hash-uuid`, `css-mesh-gradient-maker`, `csv-to-sql-json`, `desk-wedge-nameplate`, `favicon-app-icon-suite`, `og-card-maker`, `screenshot-mockup`, `soundwave-art-maker`, `subtitles-shifter`, and `video-to-gif` stack full-width instead of side-by-side.
2. **Vertical Space Squeeze (`768px` height)**:
   * Sticky `.c-header` (`70px`) consumes **`9.1%`** of viewport height; on Home (`/`), row-1 `"Open Tool →"` CTAs sit below the fold (`y = 898px`).
   * **6 tools** sit below `768px`: `audio-bpm-detector` (`workspace: 907px`), plus the 5 collapsing canvas tools (`og-card-maker` `2051px`, `3d-qr-stand` `1849px`, `desk-wedge-nameplate` `1643px`, `cookie-cutter` `1574px`, `background-remover` `1528px`).

---

### 4.4 Desktop (`1440 × 900`, Pointer, DPR 1)

**What Works Well**
* **Zero horizontal overflow (`0 / 95`)**, `1280px` `.l-page__body` utilizes `88.9%` of width, and **`89 / 90`** tools display their primary workspace above `900px`.

**Confirmed Issues & Live Observations**
1. **Dark Mode Input Failure & Non-Persistence**: White-on-white `<input class="c-input">` (`email-signature-generator`, Home search, `json-sql-formatter`), hardcoded light preview container in `email-signature-generator`, and theme reset on reload.
2. **Inline Link Overlaps in `email-signature-generator`**: Contact links in `engine.ts` preview wrap across lines (`450×32px` sharing `y = 641` with adjacent links) without `display: inline-block` / adequate line-height.
3. **1 Tool Pushes Workspace Below `900px` Fold**: `audio-bpm-detector` (`workspace: 911px`).
4. **Raw i18n Key & Heading Sizing**: 4 3D tools show `common.interactiveViewport`; `cappuccino-stencil-maker`, `keycap-switch-tester-maker`, and `json-sql-formatter` render page `<h1>` visually smaller than card/section `<h2>`.
5. **Home Card Footer `0px` Gap**: `.l-extremo` presses category text right against `"Open Tool →"` even on desktop.

---

### 4.5 Ultrawide Desktop (`2560 × 1080` & `3440 × 1440` Spot-Check)

**What Works Well**
* **Zero horizontal overflow (`0 / 95`)**, **0 / 90** below-fold tools, and readable line lengths on legal/text pages.

**Confirmed Issues & Live Observations**
1. **50%–63% Unused Horizontal Real Estate**:
   * `.l-page__body`, `.c-header__inner`, and `.c-footer__inner` hard-cap at `max-width: 1280px` (`50.0%` utilization at `2560×1080`; `37.2%` at `3440×1440`).
   * `_l-columns.scss` stops scaling Home cards at `lg: 1024px` (`3` columns), leaving defined `"xl": 1280px` and `"2xl": 1536px` breakpoints unused for 4-column grids and wider multi-pane / 3D studio viewports.

---

## 5. Category & Tool-Specific UX Findings

| Category | Count | Key Verified UX Findings |
| :--- | :---: | :--- |
| **3D Printing & CAD (`3d`)** | 27 | • **Mobile overflow**: `drawer-divider-grid-maker` (`+141px` fresh load); 7 parametric tools (`knob-dial`, `cable-comb`, `washer-spacer`, `tool-bit`, `device-wall`, `rugged-hinged-box`, `battery-sdcard`) overflow on desktop→mobile resize.<br>• **4 tools render raw `common.interactiveViewport`** (`cappuccino-stencil-maker`, `hsw-insert-adapter`, `keycap-switch-tester-maker`, `pet-id-tag-generator`), and `pet-id-tag-generator` leaks English + duplicate `"3."` heading in ES.<br>• **`braille-ada-sign-generator`** clips buttons & overlaps `.btn-grid-3` at `768×1024`; Light-mode `.braille-callout` fails contrast (`--color-card-bg-subtle`).<br>• **3 legacy tools (`3d-qr-stand`, `cookie-cutter`, `desk-wedge-nameplate`)** collapse at `max-width: 1024px` and bury canvas on mobile/tablets (`1574–2557px`).<br>• All 27 tools have `touch-action: none` live (19 SCSS + 8 `OrbitControls`), needing mobile scroll-escape ergonomics. |
| **Documents & PDF (`documents`)** | 21 | • **Mobile overflow**: `pdf-repair-metadata` (`+52px`), `pdf-watermark-numbering` (`+44px`), `pdf-form-studio` (`+25px`), `pdf-cropper-booklet` (`+20px`), plus `pdf-compressor` (`+53px` ES fresh / `+69px` resize) and `pdf-to-word-markdown` (`+7px` resize).<br>• **`invoice-maker`** has strong mobile Edit/Preview tabs, but **13 unlabeled inputs**.<br>• **`markdown-cheatsheet`** outputs a duplicate `<h1>` in live preview.<br>• Narrow `149px` panels at `768px` on `floor-plan-furniture-scaler` and `pdf-image-converter`. |
| **Developer Utilities (`dev`)** | 21 | • **Mobile overflow**: `json-sql-formatter` (`+118px`) and `regex-tester-debugger` (`+28px`) on fresh `390×844` load.<br>• **ES English leakage**: `json-sql-formatter` and `email-signature-generator` show extensive untranslated English in Spanish mode.<br>• **`email-signature-generator`**: white-on-white Dark Mode inputs, hardcoded light preview chrome, overlapping preview `<a>` links, and `123px` panel at `768px`.<br>• **`css-mesh-gradient-maker`**: `<24px` touch targets, `18` unlabeled inputs, collapses at `max-width: 1024px`.<br>• **5 Dev tools** collapse at `max-width: 1024px` (`calendar-linker`, `color-palette-extractor`, `css-mesh-gradient-maker`, `csv-to-sql-json`) plus narrow `149px` panel on `csv-vector-chart-builder`. |
| **Media & Graphics (`media`)** | 9 | • **5 tools** (`background-remover`, `favicon-app-icon-suite`, `og-card-maker`, `screenshot-mockup`, `subtitles-shifter`) use `@media (max-width: 1024px)`, losing side-by-side layout on `1024×768` and burying canvas on `og-card-maker` (`2051px`) / `background-remover` (`1528–1560px`).<br>• `passport-biometric-photo`: `149px` narrow panel at `768px` and numerous `<44px` controls. |
| **Privacy & Security (`privacy`)** | 7 | • `crypto-hash-uuid` collapses at `max-width: 1024px` and pushes output below the `844px` mobile fold.<br>• `emergency-recovery-kit` squeezes a sub-panel to `149px` at `768px`. |
| **Audio & Video (`audio-video`)** | 5 | • **Unreachable via Home category filter pills** (missing `Audio & Video` button in `home.ts`).<br>• `soundwave-art-maker` and `video-to-gif` collapse at `max-width: 1024px`; `audio-bpm-detector` pushes workspace below fold on mobile (`1218px`), horizontal tablet (`907px`), and desktop (`911px`). |
| **Core Pages** | 5 | • **`/ui-kit`** (`showcase.ts`) loads HTTP `200` cleanly but lacks an `<h1>` (uses `<h2>`).<br>• **Home (`/`)**: Dark Mode white search input, `0px` card footer gap, clipped mobile search placeholder, wrapped hero badge, stale `59+` copy vs `All Tools (90)`, missing `Audio & Video` filter pill, orphaned `768px` pill.<br>• **`/non-existent-route-404`**: stale `"29+ client-side tools"` copy. |

---

## 6. Prioritized UX Remediation Roadmap (Specs 147–154)

See [`specs/UX_AUDIT_REMEDIATION_ROADMAP.md`](specs/UX_AUDIT_REMEDIATION_ROADMAP.md) for full sequencing, dependencies, and verification gates.

| Priority | Spec | Issue Scope | Concrete Fix |
| :---: | :---: | :--- | :--- |
| **P0** | **[Spec 147](specs/147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md)** | Dark Mode white-on-white `<input class="c-input">`, 38+ undefined CSS tokens (`.braille-callout`), WCAG AA contrast (`--color-text-muted`, `.c-badge--privacy`), theme persistence, `.c-input__slider` height override | Style `input/textarea/select.c-input` in `_c-input.scss`; replace/alias undefined CSS variables; fix Light/Dark AA contrast tokens in `_css-variables.scss`; persist theme in `localStorage` (`privknife_theme`) with `prefers-color-scheme`; restore 6px slider track with accessible touch padding. |
| **P0** | **[Spec 148](specs/148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/spec.md)** | **7 fresh-load** mobile (`390×844`) horizontal overflows (`+1` ES `pdf-compressor`) & **9 desktop→mobile resize** overflows | Fix grid/flex `min-width: 0`, toolbar wrapping, and `ResizeObserver` WebGL canvas shrinkage so all **95 / 95 routes** achieve `0px` horizontal overflow on both fresh load and dynamic resize in EN and ES. |
| **P0 / P1** | **[Spec 149](specs/149%20-%20UX%20Audit%20Remediation%20-%20Tablet%20Breakpoint%20Collisions,%20Card%20Clipping%20and%20Narrow%20Panels/spec.md)** | `768px` clipping/overlap (`braille-ada-sign-generator`), `6` narrow `123–149px` tablet panels, **exact `15` tools** with `@media (max-width: 1024px)`, `email-signature-generator` overlapping preview links | Raise heavy split-studio breakpoint above `768px`; allow `.c-button` wrapping in `.btn-grid-2`/`.btn-grid-3`; change `max-width: 1024px` → `max-width: 1023px` (or `900px`) across all 15 tools; fix inline-block/line-height on signature preview contact links. |
| **P1** | **[Spec 150](specs/150%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Fold%20Ergonomics%20and%20Viewport-First%20Layouts/spec.md)** | **32** mobile below-fold tools (`lithophane`, `3d-qr-stand`, `cappuccino`, `cookie-cutter`, etc.), `audio-bpm-detector` below fold across 3 viewports, mobile 3D canvas scroll-trap ergonomics | Adopt viewport-first ordering (`order: -1`) or mobile Edit/Preview tabs on buried 3D/canvas tools; compact `audio-bpm-detector` header/banner above workspace; add mobile scroll gutters or explicit pan/orbit toggle around 3D viewports. |
| **P1** | **[Spec 153](specs/153%20-%20UX%20Audit%20Remediation%20-%20Complete%20I18n%20Keys%20and%20Spanish%20Localization%20Parity/spec.md)** | Raw `common.interactiveViewport` on 4 3D tools, mixed English copy leaking into Spanish (`es`) mode (`json-sql-formatter`, `email-signature-generator`, `pet-id-tag-generator`, etc.), duplicate `"3."` heading | Add `common.interactiveViewport` to all locale files; translate all hardcoded English strings across tool templates/components into `en.ts`/`es.ts`; fix duplicate `"3."` section number in `pet-id-tag-generator`. |
| **P1 / P2** | **[Spec 152](specs/152%20-%20UX%20Audit%20Remediation%20-%20Semantic%20Headings,%20Form%20Accessibility%20and%20Home%20Catalog%20UX/spec.md)** | `/ui-kit` missing `<h1>`, `markdown-cheatsheet` 2 `<h1>`s, `h1 < h2` inversion, **63** skipped-heading routes, **156** unlabeled inputs across **31** routes, Home missing `Audio & Video` pill, stale `59+`/`29+` copy, `0px` footer gap | Add `<h1>` to `/ui-kit`, demote preview `<h1>` in `markdown-cheatsheet`, normalize `h1 → h2 → h3` hierarchy, label all 156 inputs, add `Audio & Video` pill + dynamic tool count + footer `gap` + compact mobile hero/search on Home. |
| **P2** | **[Spec 151](specs/151%20-%20UX%20Audit%20Remediation%20-%20Touch%20Target%20Sizing%20and%20Readable%20Typography%20Floor/spec.md)** | `95 / 95` routes with `<44×44px` touch targets (including `<app-header>`), `76 / 95` routes with `<24×24px` controls, `95 / 95` routes with `<12px` text | Raise header controls and coarse-pointer `.c-button--small`/`--chip`/`--icon-only` to `>= 44×44px`; enlarge `<24px` swatches/icon buttons to `>= 32–44px`; raise readable typography floor to `>= 12px` (`0.75rem`). |
| **P3** | **[Spec 154](specs/154%20-%20UX%20Audit%20Remediation%20-%20Ultrawide%20Responsive%20Scaling%20and%205-Viewport%20Verification%20Gate/spec.md)** | Rigid `1280px` cap (`50%` / `37.2%` utilization on `2560px` / `3440px`), Home stuck at 3 columns, final 95-route × 5-viewport release gate | Expand page/header/footer containers to `1600–1800px` at `2xl` (`1536px+`), add 4-column Home grid & wider studio viewports, and run the complete 95-route × 5-viewport EN/ES Light/Dark release gate. |

---

## 7. Post-Remediation Verification Summary (Specs 147–154)

Verified on production build (`qa/secure-preview.mjs --port 4201`) after completing Specs 147–154:

- **5-Viewport × 95-Route Gate (`npm run qa:ux:5viewport`)**: `failureCount: 0` across all **95 routes** at `390×844`, `768×1024`, `1024×768`, `1440×900`, and `2560×1080` (`en`), plus `390×844` and `768×1024` (`es`):
  - `0 / 95` HTTP errors, uncaught page errors, external network requests, horizontal overflow (fresh load or `1440→390` resize), raw i18n keys, skipped headings, or unlabeled form controls; `95 / 95` single `<h1>`.
  - Ultrawide (`2560×1080` and `3440×1440`): `.l-page__body` expands to `1680px` (`>= 1600px`), Home renders a 4-column tool card grid, 3D studios expand proportionally (`>= 700px` canvas width), and `/privacy` & `/terms` prose remains capped at `74ch`.
  - Dark Mode persists across reload (`privknife_theme=dark`, `data-theme="dark"`) with WCAG AA (`>= 4.5:1`) input contrast.
- **Mobile Smoke (`qa:smoke` & `qa:smoke:es`)**: `90 / 90` tool routes pass in both English and Spanish at `390px` with zero translation-key waivers.
- **Security, QA & Bundle Budget**: `npm run qa:security:browser` (`en` & `es` pass), `npm run qa:test` (`17 / 17` pass), and `npm run qa:bundle-budget` (`286,471` bytes `< 300,000`, `pass: true`).
