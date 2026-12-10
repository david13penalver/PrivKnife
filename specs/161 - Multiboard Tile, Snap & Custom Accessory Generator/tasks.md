# Tasks Checklist: Multiboard Tile, Snap & Custom Accessory Generator (Spec 161)

> **Tool**: `161 - Multiboard Tile, Snap & Custom Accessory Generator` (`multiboard-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/multiboard-maker/types.ts` with `MultiboardOptions`, `MultiboardMetrics`, `25.0mm` grid constants, and 4 quick presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/multiboard-maker/test-fixtures.ts` covering `8×8` tile, M4 snap 6-pack, tool ring, 4U hanging bin with label, and invalid options.

## Phase 2: Seam 1A — 25mm Lattice Tile, Snaps, Hooks & Bins (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` verifying `25.0mm` grid dimensions, `6.4mm` tile height, snap clearance math, multi-lug spacing, bin dividers/scoop, and zero-`NaN` meshes.
- [x] **2.2 (Green)**: Implement `validateMultiboardOptions()` and `generateMultiboardParts()` in `engine.ts`.

## Phase 3: Seam 1B — Labels, Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` checking dual-color bin labels, metrics, exact binary `.STL` length, multi-object `.3MF`, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement `calculateMultiboardMetrics()`, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` testing progress events, preview buffer transfers, `.STL`/`.3MF` export, and error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` via shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop`) (Red → Green)
- [x] **5.1 (Red)**: Write `multiboard-maker.component.spec.ts` verifying preset patching, mode-conditional controls, metrics display, and teardown.
- [x] **5.2 (Green)**: Implement `multiboard-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `multiboardMaker` keys in `en-tools/multiboardMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 161 `[x]` in `specs/README.md`, and commit atomically.
