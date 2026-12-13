# Tasks Checklist: Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker (Spec 167)

> **Tool**: `167 - Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker` (`over-door-hook-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/over-door-hook-maker/types.ts` with `OverDoorHookOptions`, `OverDoorHookMetrics`, material working-stress table, and 5 quick presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/over-door-hook-maker/test-fixtures.ts` covering standard 40mm bath towel hook, 10mm shower glass double hook, 4-hook dovetail door rack kit, 19mm kitchen cabinet dish-towel bar, thick-bridge frame-gap warning, and invalid options.

## Phase 2: Seam 1A — Door Saddle, Hook Profiles, Dovetail Kit & Load Solver (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` asserting exact door slot clearance (including felt-pad recesses), side-printed `Z_min === 0` grounding, secondary upper hook, double-sided hooks, non-overlapping flat-pack dovetail rack kit (`2` brackets + rail + `N` hooks), cabinet towel bar kit, load/frame-gap telemetry, and zero-`NaN` meshes.
- [x] **2.2 (Green)**: Implement `computeDoorHangerEngineering()`, `validateOverDoorOptions()`, and `generateOverDoorHookParts()` in `engine.ts`.

## Phase 3: Seam 1B — Dual-Color Labels, Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` verifying dual-color embossed strap/rail labels, single-pass metrics, exact binary `.STL` byte length, multi-object `.3MF` part naming, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement `calculateOverDoorHookMetrics()`, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` verifying progress events, transferable preview buffers, `.STL`/`.3MF` export, and invalid-input error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` using shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop` + `BuildPlateOverlay`) (Red → Green)
- [x] **5.1 (Red)**: Write `over-door-hook-maker.component.spec.ts` verifying preset patching, mode switching across all 4 hanger modes, frame-gap/load telemetry display, Build-Plate Overlay toolbar presence, and clean teardown.
- [x] **5.2 (Green)**: Implement `over-door-hook-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `overDoorHookMaker` keys in `en-tools/overDoorHookMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs` (`missing: []`).
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, and `npm run qa:bundle-budget` (`< 300,000` bytes), mark Spec 167 `[x]` in `specs/README.md`, and commit atomically.
