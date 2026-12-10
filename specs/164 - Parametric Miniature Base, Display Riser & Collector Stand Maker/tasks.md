# Tasks Checklist: Parametric Miniature Base, Display Riser & Collector Stand Maker (Spec 164)

> **Tool**: `164 - Parametric Miniature Base, Display Riser & Collector Stand Maker` (`display-stand-mini-base-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/display-stand-mini-base-maker/types.ts` with `DisplayStandMiniBaseOptions`, `DisplayStandMetrics`, and 4 quick presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/display-stand-mini-base-maker/test-fixtures.ts` covering `32mm` 10-pack bases, oval base, PSA/phone easel, 3-tier riser, controller cradle, and invalid magnet-depth options.

## Phase 2: Seam 1A — Bases, Easels, Vaulted Risers & Cradles (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` verifying magnet-roof validation, all 4 miniature base shapes + tiling, easel slot/stability math, 3-tier riser height, controller cradle, and zero-`NaN` watertight geometry.
- [x] **2.2 (Green)**: Implement `validateDisplayStandOptions()` and `generateDisplayStandParts()` in `engine.ts`.

## Phase 3: Seam 1B — Labels, Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` checking dual-color front labels, single-pass metrics, exact binary `.STL` length, multi-object `.3MF`, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement `calculateDisplayStandMetrics()`, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` testing progress events, preview buffer transfers, `.STL`/`.3MF` export, and error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` via shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop`) (Red → Green)
- [x] **5.1 (Red)**: Write `display-stand-mini-base-maker.component.spec.ts` verifying preset patching, mode switching, live metrics, and teardown.
- [x] **5.2 (Green)**: Implement `display-stand-mini-base-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `displayStandMiniBaseMaker` keys in `en-tools/displayStandMiniBaseMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 164 `[x]` in `specs/README.md`, and commit atomically.
