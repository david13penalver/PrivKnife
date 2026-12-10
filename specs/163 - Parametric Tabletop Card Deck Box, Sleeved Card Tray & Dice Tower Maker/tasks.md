# Tasks Checklist: Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker (Spec 163)

> **Tool**: `163 - Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker` (`tabletop-card-dice-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/tabletop-card-dice-maker/types.ts` with `TabletopCardDiceOptions`, `TabletopMetrics`, card/sleeve dimension tables, and 4 quick presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/tabletop-card-dice-maker/test-fixtures.ts` covering Commander box, draw/discard shoe, 4-cell scooped token tray, D20 dice tower, and invalid options.

## Phase 2: Seam 1A — Sleeve Solver & 4 Mode Geometry Builders (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` verifying sleeved cavity sizing, dovetail sliding lid clearance, slanted shoe geometry, curved token scoops, `45°` dice tower baffles, and zero-`NaN` watertight meshes.
- [x] **2.2 (Green)**: Implement `solveCardCavity()`, `validateTabletopOptions()`, and `generateTabletopParts()` in `engine.ts`.

## Phase 3: Seam 1B — Labels, Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` checking embossed lid labels, single-pass metrics (`cavityWidthMm`, `cavityStackMm`), exact binary `.STL` size, multi-object `.3MF`, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement `calculateTabletopMetrics()`, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` verifying progress events, transferable preview buffers, `.STL`/`.3MF` export, and error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` via shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop`) (Red → Green)
- [x] **5.1 (Red)**: Write `tabletop-card-dice-maker.component.spec.ts` checking preset patching, mode-conditional inputs, metrics HUD, and teardown.
- [x] **5.2 (Green)**: Implement `tabletop-card-dice-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `tabletopCardDiceMaker` keys in `en-tools/tabletopCardDiceMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 163 `[x]` in `specs/README.md`, and commit atomically.
