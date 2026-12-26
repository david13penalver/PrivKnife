# Shared 3D Viewport Build-Plate Fit Overlay (All Existing & New 3D Tools)

# Technical Specification & Architecture Blueprint

> **Spec Number**: 166  
> **Scope**: Shared 3D Fabrication Platform (`PrivKnife/src/app/tools/3d/shared/` + All 27 Existing 3D Tools + Specs 157–165)  
> **Category**: `3d` / Platform Enhancement  
> **Prerequisites**: None for existing 27 tools; integrates seamlessly with Specs 157–165 as they are implemented  
> **Architecture**: 100% Client-Side, Lazy-Loaded Shared 3D Module (Zero Initial Bundle Impact, Zero Telemetry)

---

## 1. Concept Overview & Value Proposition

Across PrivKnife's **27 existing 3D printing tools** (and **9 new tools** in Specs `157–165`), users currently see an auto-sized decorative grid under their 3D model without knowing at a glance whether the generated mesh actually fits inside their specific 3D printer's build volume (`180×180×180mm` Bambu A1 Mini vs `220×220×250mm` Ender 3 vs `256×256×256mm` Bambu P1S/X1C vs `300×300×300mm` Voron). Makers only discover an oversized tray, drawer divider, lamp, or multi-copy plate *after* exporting and importing into their slicer.

**Shared 3D Viewport Build-Plate Fit Overlay** introduces a single, lightweight, lazy-loaded Three.js build-plate controller + BEM toolbar widget inside `src/app/tools/3d/shared/` that:
1. Renders a crisp, millimeter-exact **printer build plate boundary** (plus optional Z-height ceiling wireframe) directly inside every 3D tool's WebGL viewport.
2. Evaluates real-time **3-axis fit telemetry** (`widthMm`, `depthMm`, `heightMm` vs. selected printer bed) and switches the plate outline + accessible status pill between **Fits Bed** (green) and **Exceeds Bed** (red, naming the overflowing axes and millimeter overrun!).
3. Remembers the user's preferred printer bed locally in `localStorage` (`privknife:printer-bed-profile`) so choosing *Bambu A1 Mini (180×180)* once applies automatically across every 3D tool they visit!
4. Automatically upgrades all `MeshWorkshop`-based tools at once AND provides a drop-in adapter for all 23 custom-`THREE.Scene` existing tools (supporting both `Z-up` and `Y-up` coordinate conventions!).

---

## 2. Inventory of Target 3D Tools (36 Total)

### 2.1. Shared `MeshWorkshop` / `MeshViewport` Tools (11 Tools — Automatic Integration)
Upgrading `shared/mesh-viewport.ts`, `shared/workshop.ts`, and `shared/workshop.html` automatically enables the Build-Plate Fit Overlay on:
- **Existing (4)**: `calibration-tolerance-suite`, `funnel-scoop-maker`, `jar-bottle-rack-maker`, `threaded-tube-pill-organizer`.
- **New (7, Specs 159–165)**: `hose-pipe-adapter-maker`, `compliant-clip-clamp-maker`, `multiboard-maker`, `filament-swatch-maker`, `tabletop-card-dice-maker`, `display-stand-mini-base-maker`, `plant-stake-label-maker`.

### 2.2. Custom `THREE.Scene` Tools (25 Tools — Drop-In Adapter Integration)
Each custom-scene 3D tool adopts `BuildPlateOverlay` + `<app-build-plate-toolbar>` in its viewport header and scene update loop:
- **Existing Batch 1 & 2 (15)**: `qr-stand-keychain`, `cookie-cutter`, `desk-wedge-nameplate`, `parametric-lamp-designer`, `lithophane-maker`, `gridfinity-bin-generator`, `electronics-box-enclosure`, `under-desk-clamp-generator`, `skadis-pegboard-maker`, `geometric-plant-pot`, `braille-ada-sign-generator`, `keycap-switch-tester-maker`, `cappuccino-stencil-maker`, `pet-id-tag-generator`, `hsw-insert-adapter`.
- **Existing Batch 3C (8)**: `battery-sdcard-case-maker`, `rugged-hinged-box-maker`, `drawer-divider-grid-maker`, `tool-bit-holder-maker`, `washer-spacer-shim-maker`, `knob-dial-handwheel-maker`, `device-wall-cradle-maker`, `cable-comb-clip-maker`.
- **New Track A (2, Specs 157–158)**: `stl-bed-splitter`, `svg-to-3d-extruder`.

---

## 3. Functional Requirements & Engineering Design

### 3.1. Printer Build-Plate Presets (`BUILD_PLATE_PRESETS`)
| Preset ID | Label | Bed Size (`W × D × H mm`) |
|---|---|---|
| `none` | Overlay Off | — |
| `a1_mini` | Bambu A1 Mini (`180×180×180`) | `180 × 180 × 180` |
| `ender3` | Ender 3 / Standard (`220×220×250`) | `220 × 220 × 250` |
| `prusa_mk4` | Prusa MK4 / Core One (`250×210×220`) | `250 × 210 × 220` |
| `bambu_256` | Bambu P1S / X1C / A1 (`256×256×256`) | `256 × 256 × 256` |
| `voron_300` | Voron / K1 Max (`300×300×300`) | `300 × 300 × 300` |
| `voron_350` | Large Format (`350×350×350`) | `350 × 350 × 350` |
| `custom` | Custom Bed Size | User-defined `100..500` mm per axis |

### 3.2. Pure Three.js Overlay Controller (`shared/build-plate-overlay.ts`)
- Accepts `scene: THREE.Scene` and config `{ upAxis: 'z' | 'y', zOffset?: number }` so both **Z-up** (Batch 3C / `MeshViewport`) and **Y-up** (legacy Batch 1/2 scenes) render the plate flat beneath the model without any geometry rewriting in existing tools!
- Builds a clean, disposable `THREE.Group`:
  1. **Translucent Bed Surface Plane** (`opacity: 0.08`, subtle slate/emerald tint when fitting, subtle crimson tint when overflowing).
  2. **10mm Minor / 50mm Major Bed Grid Lines** (`THREE.LineSegments`, clipped strictly to exact `bedWidthMm × bedDepthMm` rather than a square `GridHelper` so rectangular beds like Prusa `250×210mm` render accurately!).
  3. **High-Contrast Perimeter Border Frame** (`#16a34a` emerald when `fits === true`; `#dc2626` crimson when `fits === false`) plus front-edge orientation notch/indicator (`FRONT`).
  4. **Optional Z-Height Ceiling Wireframe** (toggled automatically when a model approaches `> 75%` of `bedHeightMm` or overflows Z, or toggled manually via checkbox).
- **Fit Evaluation (`evaluateBuildPlateFit`)**:
  - Measures the model group's `THREE.Box3` (or explicit `{ widthMm, depthMm, heightMm }` tuple) in world millimeters.
  - Checks both native orientation (`W <= bedW && D <= bedD`) and 90° Z-rotated orientation (`D <= bedW && W <= bedD`)!
  - Returns `{ fits, fitsRotated90, overflowXMm, overflowYMm, overflowZMm, utilizationPercent }` so if a `230×140mm` part fits a `250×210mm` bed when rotated `90°`, the HUD displays a helpful **"Fits (rotate 90° in slicer)"** status instead of a false alarm!
- **Strict Memory Hygiene (Directive 4)**: Every `.update()` disposes previous `BufferGeometry` and `Material` instances before rebuilding; `.dispose()` removes the group from the scene and frees all GPU buffers cleanly during `ngOnDestroy()`.

### 3.3. Reusable UI Control & Local Preference Store (`shared/build-plate-toolbar.component.ts` + `shared/build-plate-profile.service.ts`)
- **Service (`BuildPlateProfileService`)**: Angular `Signal`-backed preference holder persisted cleanly to `localStorage` under `privknife:printer-bed-profile` (gracefully catching private-browsing/SSR `SecurityError`, zero network calls). Changing your printer bed on Gridfinity immediately updates your default bed overlay when navigating to Multiboard, Lamp Designer, or Rugged Box!
- **Compact Toolbar Component (`<app-build-plate-toolbar>`)**:
  - BEM class `.c-build-plate-bar` designed to sit unobtrusively inside the 3D viewport header bar (alongside Wireframe / Reset View) with `>= 44px` touch targets, `0px` horizontal overflow at `390px`, and WCAG AA contrast in both Light and Dark themes.
  - Shows:
    1. Compact printer preset `<select>` (with inline W×D×H inputs revealed only when `custom` is chosen).
    2. Optional Z-volume wireframe toggle.
    3. Live status pill (`Fits 256×256×256 mm` / `Fits (rotate 90°)` / `Exceeds Bed (+24mm X)`).
    4. When `fits === false` and current route is not `/tools/stl-bed-splitter`, surfaces a subtle non-intrusive action link to open **Bed Splitter** (`/tools/stl-bed-splitter`).

---

## 4. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type BuildPlatePresetId =
  | 'none'
  | 'a1_mini'
  | 'ender3'
  | 'prusa_mk4'
  | 'bambu_256'
  | 'voron_300'
  | 'voron_350'
  | 'custom';

export interface BuildPlateProfile {
  presetId: BuildPlatePresetId;
  widthMm: number;                 // 100..500
  depthMm: number;                 // 100..500
  heightMm: number;                // 100..500
  showVolumeCage: boolean;
}

export interface BuildPlateFitResult {
  active: boolean;
  fits: boolean;
  fitsRotated90: boolean;
  modelWidthMm: number;
  modelDepthMm: number;
  modelHeightMm: number;
  overflowXMm: number;
  overflowYMm: number;
  overflowZMm: number;
  bedCoveragePercent: number;
}
```

---

## 5. Technical Architecture & Integration Flow

```mermaid
flowchart TD
    A["BuildPlateProfileService (Angular Signal + localStorage)"] --> B["<app-build-plate-toolbar> (Preset Select + Fit Pill)"]
    A --> C["MeshViewport (Automatic for 11 MeshWorkshop Tools)"]
    A --> D["BuildPlateOverlay Adapter (25 Custom Three.js Tools)"]
    C --> E["evaluateBuildPlateFit(Box3, Profile, upAxis)"]
    D --> E
    E --> F["Three.js Rectangular Grid + Emerald/Crimson Border + Optional Z-Cage"]
    E --> B
```

---

## 6. Bundle Budget, Security & Accessibility Guardrails

- **Directive 5 (Bundle Budget)**: `BuildPlateProfileService`, `BuildPlateOverlay`, and `<app-build-plate-toolbar>` MUST reside strictly inside `PrivKnife/src/app/tools/3d/shared/` and MUST ONLY be imported by lazy-loaded 3D tool chunks—ensuring **0 bytes** added to the initial startup JS bundle (`npm run qa:bundle-budget` stays strictly `< 300,000` bytes!).
- **Directives 1–4**: Zero network requests; pure Three.js procedural geometry; explicit `.dispose()` wired into every tool's `ngOnDestroy()`.
- **Localization (`i18n`)**: Shared keys under `common.buildPlate.*` across all 8 locales (`en`, `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`), verified by `node PrivKnife/audit-locales.cjs`.
- **5-Viewport UX Compliance**: Toolbar wraps cleanly without pushing the 3D canvas off-screen or causing horizontal overflow at `390×844`, `768×1024`, `1024×768`, `1440×900`, and `2560×1440` in both Light and Dark themes.

---

## 7. Functional Test Vectors

1. `evaluateBuildPlateFit({ w: 200, d: 200, h: 45 }, bambu_256)` returns `{ fits: true, fitsRotated90: false, overflowXMm: 0, overflowYMm: 0, overflowZMm: 0 }`.
2. `evaluateBuildPlateFit({ w: 200, d: 240, h: 30 }, prusa_mk4 /* 250x210x220 */)` returns `{ fits: true, fitsRotated90: true, overflowXMm: 0, overflowYMm: 0, overflowZMm: 0 }`.
3. `evaluateBuildPlateFit({ w: 280, d: 190, h: 30 }, bambu_256)` returns `{ fits: false, fitsRotated90: false, overflowXMm: 24, overflowYMm: 0, overflowZMm: 0 }`.
4. `BuildPlateOverlay` works identically with `upAxis: 'z'` (plate in XY plane at `Z = 0`) and `upAxis: 'y'` (plate in XZ plane at `Y = 0`), updates border color on overflow, and disposes 100% of geometries/materials on `.dispose()`.
5. Selecting a preset in `BuildPlateProfileService` persists to `localStorage` and survives across route transitions between any two 3D tools (e.g., `/tools/gridfinity-bin-generator` → `/tools/parametric-lamp-designer`), while gracefully falling back to in-memory state if `localStorage` throws.
