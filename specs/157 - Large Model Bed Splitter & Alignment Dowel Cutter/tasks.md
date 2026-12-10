# Tasks Checklist: Large Model Bed Splitter & Alignment Dowel Cutter (Spec 157)

> **Tool**: `157 - Large Model Bed Splitter & Alignment Dowel Cutter` (`stl-bed-splitter`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/stl-bed-splitter/types.ts` with `BedSplitterOptions`, `SplitPartSummary`, `BedSplitterMetrics`, printer bed presets, and default configs.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/stl-bed-splitter/test-fixtures.ts` with built-in sample mesh presets (`sword_guard`, `large_tray`, `tall_column`), synthetic binary/ASCII STL, OBJ, and 3MF buffers, and invalid option fixtures.

## Phase 2: Seam 1A — Mesh Ingestion, Grounding & Split-Plane Solver (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A unit tests in `engine.spec.ts` covering `.STL` (binary & ASCII), `.OBJ`, `.3MF` parsing, `Z = 0` grounding, unit scaling (`mm`/`in`), invalid buffer errors, and `auto_bed_grid` plane calculation.
- [x] **2.2 (Green)**: Implement `parseUploadedMesh()`, `buildSampleMesh()`, `validateBedSplitterOptions()`, and `computeSplitPlanes()` in `engine.ts`.

## Phase 3: Seam 1B — CSG Slicing, Dowel/Dovetail Connectors & Multi-Format Export (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` testing half-space slicing, dowel socket + chamfered flat pin generation with exact `clearanceMm`, dovetail joints, per-part bed-fit summaries, and `.3MF` / `.ZIP` / `.STL` serialization.
- [x] **3.2 (Green)**: Implement `splitMeshWithConnectors()`, `exportSplit3mf()`, `exportSplitZip()`, and `exportCombinedStl()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` asserting progress telemetry, transferable preview buffers, `.3MF`/`.ZIP`/`.STL` downloads, error handling, and geometry disposal.
- [x] **4.2 (Green)**: Implement `worker.ts` wrapping `engine.ts` cleanly.

## Phase 5: Seam 3 — Angular Component, Exploded Viewport & BEM UI (Red → Green)
- [x] **5.1 (Red)**: Write `stl-bed-splitter.component.spec.ts` covering file drop ingestion, sample loading, mode switching, exploded-view slider, GPU `.dispose()`, `worker.terminate()`, paired `URL.revokeObjectURL()`, and zero network calls.
- [x] **5.2 (Green)**: Implement `stl-bed-splitter.component.ts`, `.html`, `.scss` (`< 6 KB`), and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `stlBedSplitter` keys in `en-tools/stlBedSplitter.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check (`0px` overflow), mark Spec 157 `[x]` in `specs/README.md`, and commit atomically.
