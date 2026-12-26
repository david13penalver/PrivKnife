# Test-Driven Development (TDD) Implementation Plan: Shared 3D Viewport Build-Plate Fit Overlay

> **Spec ID**: `166`  
> **Scope**: `PrivKnife/src/app/tools/3d/shared/` + All 27 Existing 3D Tools + Specs 157–165  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & File Layout

```text
PrivKnife/src/app/tools/3d/shared/
├── build-plate-types.ts                 # BuildPlatePresetId, BuildPlateProfile, BuildPlateFitResult, BUILD_PLATE_PRESETS
├── build-plate-fit.ts                   # Pure-TS evaluateBuildPlateFit() (native + 90° rotation + coverage math)
├── build-plate-fit.spec.ts              # Seam 1A unit tests for fit, 90° rotation, overflow & custom bounds
├── build-plate-overlay.ts               # Pure Three.js BuildPlateOverlay (Z-up & Y-up rectangular grid, border, Z-cage, dispose)
├── build-plate-overlay.spec.ts          # Seam 1B unit tests for Z-up/Y-up transforms, color state & GPU disposal
├── build-plate-profile.service.ts       # Signal-based shared printer bed profile + safe localStorage persistence
├── build-plate-toolbar.component.ts     # Standalone OnPush BEM toolbar (.c-build-plate-bar)
├── build-plate-toolbar.component.html   # Responsive preset selector, custom inputs, Z-cage toggle & fit badge
├── build-plate-toolbar.component.scss   # Scoped BEM styles (< 3 KB, WCAG AA light/dark tokens)
├── build-plate-toolbar.component.spec.ts# Seam 2 component, persistence & accessibility tests
├── mesh-viewport.ts                     # Updated: integrates BuildPlateOverlay directly (auto-upgrades all MeshWorkshop tools)
├── workshop.ts                          # Updated: wires BuildPlateProfileService & exposes fit signal
└── workshop.html                        # Updated: renders <app-build-plate-toolbar> in viewport HUD
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Fit Evaluation Engine (`build-plate-fit.ts`)
- **Public Functions**: `evaluateBuildPlateFit(dimensions, profile)`, `clampCustomProfile(profile)`
- **Assertions**:
  - Evaluates native fit, 90° rotated fit (`200×240` on `250×210` Prusa MK4), X/Y/Z overflow deltas, and bed coverage percentage cleanly.
  - Handles `presetId: 'none'` (`active: false`) and clamps custom dimensions to `[100, 500] mm`.

### Seam 1B: Three.js Overlay Controller (`build-plate-overlay.ts`)
- **Public Class**: `BuildPlateOverlay` (`update(profile, boundsOrDims)`, `setVisible(bool)`, `dispose()`)
- **Assertions**:
  - Builds exact non-square rectangular grids (`250×210mm` renders distinct X vs Y spans).
  - Supports both `upAxis: 'z'` and `upAxis: 'y'` seamlessly.
  - Switches border material color between emerald (`fits`) and crimson (`overflow`) and cleanly disposes every `BufferGeometry` and `Material` on update and `.dispose()`.

### Seam 2: Profile Service & Toolbar Component (`build-plate-profile.service.ts`, `build-plate-toolbar.component.ts`)
- **Assertions**:
  - Signal reactivity across multiple consumers, safe `localStorage` persistence with graceful fallback on `SecurityError`, custom W×D×H validation, accessible `aria-live="polite"` fit status pill, and localized labels.

### Seam 3: Rollout Across All 3D Tools
- **Wave 1 (Automatic — 11 tools)**: Wire `BuildPlateOverlay` + `<app-build-plate-toolbar>` into `MeshViewport` and `MeshWorkshop` (instantly covers `calibration-tolerance-suite`, `funnel-scoop-maker`, `jar-bottle-rack-maker`, `threaded-tube-pill-organizer`, and Specs `159–165`).
- **Wave 2 (Batch 3C Custom Scenes — 8 tools)**: Integrate into `battery-sdcard-case-maker`, `rugged-hinged-box-maker`, `drawer-divider-grid-maker`, `tool-bit-holder-maker`, `washer-spacer-shim-maker`, `knob-dial-handwheel-maker`, `device-wall-cradle-maker`, `cable-comb-clip-maker`.
- **Wave 3 (Batch 1 & 2 Custom Scenes — 15 tools + Track A 2 tools)**: Integrate into `qr-stand-keychain`, `cookie-cutter`, `desk-wedge-nameplate`, `parametric-lamp-designer`, `lithophane-maker`, `gridfinity-bin-generator`, `electronics-box-enclosure`, `under-desk-clamp-generator`, `skadis-pegboard-maker`, `geometric-plant-pot`, `braille-ada-sign-generator`, `keycap-switch-tester-maker`, `cappuccino-stencil-maker`, `pet-id-tag-generator`, `hsw-insert-adapter`, plus `stl-bed-splitter` and `svg-to-3d-extruder` (verifying `upAxis: 'y'` vs `'z'` for each tool!).

### Seam 4: Localization, Bundle Budget & 5-Viewport Verification
- Add `common.buildPlate.*` keys across all 8 locales (`en`, `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`).
- Verify `0` bytes added to initial JS bundle (`npm run qa:bundle-budget`), `node PrivKnife/audit-locales.cjs` clean, `npm run qa:resource-lifecycle`, and 5-viewport UX gate (`0px` horizontal overflow in Light & Dark modes).
