# Tasks Checklist: Shared 3D Viewport Build-Plate Fit Overlay (Spec 166)

> **Scope**: `166 - Shared 3D Viewport Build-Plate Fit Overlay` (All 27 Existing 3D Tools + Specs 157–165)  
> **Rule**: Strict Red → Green → Refactor per slice. Keep all shared 3D modules strictly lazy-loaded (`0` initial JS bundle growth).

---

## Phase 1: Contracts & Fit Evaluation Engine (Seam 1A — Red → Green)
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/shared/build-plate-types.ts` with `BuildPlatePresetId`, `BuildPlateProfile`, `BuildPlateFitResult`, and `BUILD_PLATE_PRESETS`.
- [x] **1.2 (Red)**: Create `PrivKnife/src/app/tools/3d/shared/build-plate-fit.spec.ts` covering native fit, 90° rotated fit (`250×210`), X/Y/Z overflow deltas, custom bed clamping, and `presetId: 'none'`.
- [x] **1.3 (Green)**: Implement `evaluateBuildPlateFit()` and `clampCustomProfile()` in `PrivKnife/src/app/tools/3d/shared/build-plate-fit.ts`.

## Phase 2: Three.js Overlay Controller (Seam 1B — Red → Green)
- [x] **2.1 (Red)**: Create `PrivKnife/src/app/tools/3d/shared/build-plate-overlay.spec.ts` testing non-square grid dimensions, `upAxis: 'z'` vs `'y'`, emerald/crimson overflow border transitions, optional Z-cage visibility, and complete `.dispose()` cleanup.
- [x] **2.2 (Green)**: Implement `BuildPlateOverlay` in `PrivKnife/src/app/tools/3d/shared/build-plate-overlay.ts`.

## Phase 3: Shared Profile Service & BEM Toolbar Component (Seam 2 — Red → Green)
- [x] **3.1 (Red)**: Create `PrivKnife/src/app/tools/3d/shared/build-plate-toolbar.component.spec.ts` testing preset switching, `localStorage` persistence & error resilience, custom W×D×H inputs, Z-cage toggle, localized fit status pill, and overflow link to `/tools/stl-bed-splitter`.
- [x] **3.2 (Green)**: Implement `build-plate-profile.service.ts` and `build-plate-toolbar.component.{ts,html,scss}` (`< 3 KB`, responsive `390px`–`2560px`, WCAG AA light/dark tokens).

## Phase 4: Wave 1 — Shared `MeshViewport` & `MeshWorkshop` Rollout (11 Tools Automatically)
- [x] **4.1**: Integrate `BuildPlateOverlay` into `PrivKnife/src/app/tools/3d/shared/mesh-viewport.ts` (replacing/complementing the dynamic grid cleanly and disposing in `dispose()`).
- [x] **4.2**: Wire `BuildPlateProfileService` and `<app-build-plate-toolbar>` into `PrivKnife/src/app/tools/3d/shared/workshop.ts` and `workshop.html`.
- [x] **4.3**: Verify all 4 existing `MeshWorkshop` tools (`calibration-tolerance-suite`, `funnel-scoop-maker`, `jar-bottle-rack-maker`, `threaded-tube-pill-organizer`) + any implemented Specs `159–165` render the overlay and fit pill cleanly.

## Phase 5: Wave 2 — Rollout to Batch 3C Custom-Scene 3D Tools (8 Tools)
- [x] **5.1**: Integrate `BuildPlateOverlay` (`upAxis: 'z'`) + `<app-build-plate-toolbar>` and `.dispose()` cleanup into: `battery-sdcard-case-maker`, `rugged-hinged-box-maker`, `drawer-divider-grid-maker`, `tool-bit-holder-maker`.
- [x] **5.2**: Integrate `BuildPlateOverlay` (`upAxis: 'z'`) + `<app-build-plate-toolbar>` and `.dispose()` cleanup into: `washer-spacer-shim-maker`, `knob-dial-handwheel-maker`, `device-wall-cradle-maker`, `cable-comb-clip-maker`.

## Phase 6: Wave 3 — Rollout to Batch 1, Batch 2 & Track A Custom-Scene 3D Tools (17 Tools)
- [x] **6.1**: Audit `upAxis` (`'y'` vs `'z'`) and integrate `BuildPlateOverlay` + `<app-build-plate-toolbar>` + `.dispose()` into Batch 1 & 2 group A: `qr-stand-keychain`, `cookie-cutter`, `desk-wedge-nameplate`, `parametric-lamp-designer`, `lithophane-maker`, `gridfinity-bin-generator`, `electronics-box-enclosure`, `under-desk-clamp-generator`.
- [x] **6.2**: Audit `upAxis` and integrate `BuildPlateOverlay` + `<app-build-plate-toolbar>` + `.dispose()` into Batch 2 group B: `skadis-pegboard-maker`, `geometric-plant-pot`, `braille-ada-sign-generator`, `keycap-switch-tester-maker`, `cappuccino-stencil-maker`, `pet-id-tag-generator`, `hsw-insert-adapter`.
- [x] **6.3**: Integrate `BuildPlateOverlay` + `<app-build-plate-toolbar>` into Track A tools (`stl-bed-splitter`, `svg-to-3d-extruder`) when present.

## Phase 7: Localization, Verification & Atomic Commit (Seam 4)
- [x] **7.1**: Add `common.buildPlate.*` keys across all 8 locales (`en.ts`, `es.ts`, `fr.ts`, `it.ts`, `de.ts`, `zh.ts`, `ja.ts`, `ar.ts`) and verify `node PrivKnife/audit-locales.cjs` reports `missing: []`.
- [x] **7.2**: Run full unit test suite (`ng test`), `npm run qa:test`, `npm run qa:resource-lifecycle`, `npm run build`, and confirm `npm run qa:bundle-budget` reports `0` initial JS bundle regression (`< 300,000` bytes).
- [x] **7.3**: Run `npm run qa:smoke`, `npm run qa:smoke:es`, and `npm run qa:ux:5viewport` across Light & Dark themes (spot-checking both `MeshWorkshop` and custom-scene `Z-up`/`Y-up` tools), mark Spec 166 `[x]` in `specs/README.md`, and commit atomically.
