# Tasks Checklist: Parametric Compliant Bag Clip, Broom-Pipe Snap Clamp & Cable-Tie Anchor Maker (Spec 160)

> **Tool**: `160 - Parametric Compliant Bag Clip, Broom-Pipe Snap Clamp & Cable-Tie Anchor Maker` (`compliant-clip-clamp-maker`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/compliant-clip-clamp-maker/types.ts` with `CompliantClipClampOptions`, `CompliantClipMetrics`, material elasticity parameters, and 4 quick presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/compliant-clip-clamp-maker/test-fixtures.ts` covering bag clip, broom clamp, PVC clamp batch, zip-tie 9-pack, high-strain PLA warning, and invalid options.

## Phase 2: Seam 1A — Compliant Mechanisms, Strain Math & Tiling (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` asserting bag clip open-jaw clearance, C-clamp throat/strain calculations, zip-tie tunnel subtractions, non-overlapping plate tiling, and zero-`NaN` meshes.
- [x] **2.2 (Green)**: Implement `computeClampFlexMetrics()`, `validateCompliantOptions()`, and `generateCompliantClipParts()` in `engine.ts`.

## Phase 3: Seam 1B — Labels, Metrics & STL/3MF Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` verifying dual-color spine labels, single-pass metrics, exact binary `.STL` size, multi-object `.3MF`, and zero network/storage calls.
- [x] **3.2 (Green)**: Implement `calculateCompliantClipMetrics()`, `exportToBinaryStl()`, and `exportTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` verifying progress events, transferable preview buffers, `.STL`/`.3MF` export, and error handling.
- [x] **4.2 (Green)**: Implement `worker.ts` using shared `makeWorkshopHandler`.

## Phase 5: Seam 3 — Angular Component (`MeshWorkshop`) (Red → Green)
- [x] **5.1 (Red)**: Write `compliant-clip-clamp-maker.component.spec.ts` verifying preset patching, mode switching, strain advisory display, and teardown.
- [x] **5.2 (Green)**: Implement `compliant-clip-clamp-maker.component.ts` and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `compliantClipClampMaker` keys in `en-tools/compliantClipClampMaker.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 160 `[x]` in `specs/README.md`, and commit atomically.
