# Tasks Checklist: Parametric Vacuum Hose, Dust-Collector & Pipe Reducer / Adapter Maker (Spec 159)

> **Tool**: `159 - Parametric Vacuum Hose, Dust-Collector & Pipe Reducer Adapter Maker` (`hose-pipe-adapter-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/hose-pipe-adapter-maker/types.ts` with `HosePipeAdapterOptions`, `HoseAdapterMetrics`, and 4 real-world workshop presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/hose-pipe-adapter-maker/test-fixtures.ts` covering Shop-Vac reducer, stepped cone, 100mm exhaust flange, silicone barb coupler, and invalid bore/wall cases.

## Phase 2: Seam 1A — Fit Solver & 4 Mode Geometry Builders (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` verifying inside/outside taper directions, `<= 45°` support-free auto-transition height, flange bolt cutouts, barbed profiles, and zero-`NaN` watertight volumes.
- [x] **2.2 (Green)**: Implement `resolveEndRadii()`, `validateHoseAdapterOptions()`, and `generateHoseAdapterParts()` in `engine.ts`.

## Phase 3: Seam 1B — Embossed Labels, Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` checking embossed size callouts, single-pass metrics (`transitionAngleDeg`, computed IDs), binary `.STL` byte size, dual-object `.3MF`, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement metrics, label pad geometry, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` testing progress events, preview buffer transfers, `.STL`/`.3MF` export, and error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` via shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop`) (Red → Green)
- [x] **5.1 (Red)**: Write `hose-pipe-adapter-maker.component.spec.ts` verifying preset patching, mode-conditional fields, metrics HUD, and lifecycle cleanup.
- [x] **5.2 (Green)**: Implement `hose-pipe-adapter-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `hosePipeAdapterMaker` keys in `en-tools/hosePipeAdapterMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 159 `[x]` in `specs/README.md`, and commit atomically.
