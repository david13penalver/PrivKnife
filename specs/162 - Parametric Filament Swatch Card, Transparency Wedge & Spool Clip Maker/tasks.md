# Tasks Checklist: Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker (Spec 162)

> **Tool**: `162 - Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker` (`filament-swatch-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/filament-swatch-maker/types.ts` with `FilamentSwatchOptions`, `FilamentSwatchMetrics`, and Bambu/Prusa/TD/clip presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/filament-swatch-maker/test-fixtures.ts` covering Prusa swatch, Bambu swatch, 10-step TD wedge, 20-card organizer, 8-pack cardboard spool clip, and invalid options.

## Phase 2: Seam 1A — Swatch, TD Step Wedge, Rack & Spool Clip Geometry (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` verifying exact layer-multiple step heights, raised vs. debossed labels, organizer slot sizing, batch clip tiling, and zero-`NaN` geometry.
- [x] **2.2 (Green)**: Implement `validateFilamentSwatchOptions()` and `generateFilamentSwatchParts()` in `engine.ts`.

## Phase 3: Seam 1B — Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` checking `minStepThicknessMm`/`maxStepThicknessMm`, `estimatedPrintTimeMinutes`, exact binary `.STL` length, multi-object `.3MF`, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement `calculateFilamentSwatchMetrics()`, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` testing progress events, preview buffer transfers, `.STL`/`.3MF` export, and error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` via shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop`) (Red → Green)
- [x] **5.1 (Red)**: Write `filament-swatch-maker.component.spec.ts` verifying preset patching, mode switching, live label updates, and teardown.
- [x] **5.2 (Green)**: Implement `filament-swatch-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `filamentSwatchMaker` keys in `en-tools/filamentSwatchMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 162 `[x]` in `specs/README.md`, and commit atomically.
