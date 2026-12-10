# Tasks Checklist: Parametric Garden Plant Stake, Herb Label & Cable Tag Maker (Spec 165)

> **Tool**: `165 - Parametric Garden Plant Stake, Herb Label & Cable Tag Maker` (`plant-stake-label-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/plant-stake-label-maker/types.ts` with `PlantStakeLabelOptions`, `PlantStakeMetrics`, and 4 herb/cable quick presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/plant-stake-label-maker/test-fixtures.ts` covering 6-herb T-stakes, seedling spikes, pot-rim clips, 8-cable zip-tie tags, and empty/invalid label batches.

## Phase 2: Seam 1A — Batch Parser, 4 Modes & Interlocking Plate Packing (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` verifying `parseLabelBatch()`, T-stake nesting, spike orientation, pot-rim U-slot gap, cable zip-tie slots, `Z = baseThicknessMm` text seating, and zero-`NaN` watertight geometry.
- [x] **2.2 (Green)**: Implement `parseLabelBatch()`, `validatePlantStakeOptions()`, and `generatePlantStakeParts()` in `engine.ts`.

## Phase 3: Seam 1B — Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` verifying `tagCount`, `colorSwapHeightMm`, exact binary `.STL` byte size, dual-material `.3MF`, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement `calculatePlantStakeMetrics()`, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` testing progress events, preview buffer transfers, `.STL`/`.3MF` export, and error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` via shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop`) (Red → Green)
- [x] **5.1 (Red)**: Write `plant-stake-label-maker.component.spec.ts` checking preset patching, comma-list input reactivity, metrics HUD, and teardown.
- [x] **5.2 (Green)**: Implement `plant-stake-label-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `plantStakeLabelMaker` keys in `en-tools/plantStakeLabelMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 165 `[x]` in `specs/README.md`, and commit atomically.
