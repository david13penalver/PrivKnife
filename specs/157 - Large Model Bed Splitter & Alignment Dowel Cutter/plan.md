# Test-Driven Development (TDD) Implementation Plan: Large Model Bed Splitter & Alignment Dowel Cutter

> **Spec ID**: `157`  
> **Slug**: `stl-bed-splitter`  
> **Route**: `/tools/stl-bed-splitter`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/stl-bed-splitter/
├── index.ts                             # Lazy ToolDefinition ONLY
├── types.ts                             # BedSplitterOptions, SplitPartSummary, BedSplitterMetrics, bed presets
├── test-fixtures.ts                     # Sample procedural meshes, valid/invalid options & synthetic STL/OBJ/3MF buffers
├── engine.ts                            # STL/OBJ/3MF parser, split-plane solver, CSG cutter, dowel/dovetail builder, exporters
├── engine.spec.ts                       # Seam 1A + 1B parsing, CSG slicing, connector tolerance & export tests
├── worker.ts                            # Dedicated Web Worker with progress & transferable ArrayBuffers
├── worker.spec.ts                       # Seam 2 worker supersession, error handling & zero-network tests
├── stl-bed-splitter.component.ts        # Angular Standalone UI + Signals + WebGL2 viewport & teardown
├── stl-bed-splitter.component.html      # BEM template (.c-bed-splitter)
├── stl-bed-splitter.component.scss      # Scoped BEM styles (< 6 KB, dark-mode tokens)
└── stl-bed-splitter.component.spec.ts   # Seam 3 component interaction, GPU disposal & teardown tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Mesh Parsing, Grounding & Split-Plane Solver (`engine.ts`)
- **Public Functions**: `parseUploadedMesh(buffer, filename, units)`, `buildSampleMesh(sampleId)`, `validateBedSplitterOptions(options)`, `computeSplitPlanes(bounds, options)`
- **Assertions**:
  - Parses Binary STL, ASCII STL, `.OBJ`, and `.3MF` (`JSZip`) into grounded (`Z_min === 0`), XY-centered `BufferGeometry` with finite coordinates.
  - Rejects empty/corrupt/oversized inputs cleanly with typed error keys.
  - `computeSplitPlanes` for `auto_bed_grid` guarantees every cell dimension fits `bedDim - 2 * bedMarginMm`.

### Seam 1B: CSG Slicing, Dowel/Dovetail Connectors & Exporters (`engine.ts`)
- **Public Functions**: `splitMeshWithConnectors(sourceGeometry, options)`, `exportSplit3mf(result, options)`, `exportSplitZip(result, options)`, `exportCombinedStl(result)`
- **Assertions**:
  - `single_plane`, `auto_bed_grid`, and `custom_grid` produce expected part counts with `allPartsFitBed` accuracy and zero `NaN` vertices.
  - `dowels` mode subtracts sockets on both seam faces and generates flat-grounded chamfered pins with `socketRadius - pinRadius === clearanceMm / 2`.
  - `dovetail` mode adds male tenon / subtracts female mortise cleanly.
  - `.3MF` contains distinct `<object>` entries per piece + dowels; `.ZIP` contains per-part `.stl` files + `manifest.txt`; binary `.STL` matches `84 + 50 * triangles` bytes.
  - Zero network calls (`fetch`), zero `localStorage` side effects inside `engine.ts`.

### Seam 2: Dedicated Web Worker (`worker.ts`)
- **Assertions**: Emits monotonic progress (`10 -> 45 -> 80 -> 100`), transfers `Float32Array`/`Uint32Array` preview buffers, handles export requests (`3mf`, `zip`, `stl`), disposes all `BufferGeometry` instances in `finally`, and maps corrupt files to typed error messages.

### Seam 3 & Seam 4: Angular Component, i18n & Integration
- Standalone OnPush component with `<app-dropzone>`, built-in sample loader, exploded-view slider, translucent cut-plane gizmos, full GPU `.dispose()`, `worker.terminate()`, and paired `createdObjectUrls` cleanup.
- Lazy English locale in `en-tools/stlBedSplitter.ts` + `en-tool-loaders.ts` + `en-tool-catalog.ts` + all 7 non-English locales (`es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`).
- Register in `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, and verify 5-viewport UX + bundle budget (`< 300,000` bytes).
