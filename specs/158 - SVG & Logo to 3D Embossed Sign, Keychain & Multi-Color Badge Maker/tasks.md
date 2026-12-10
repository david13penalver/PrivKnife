# Tasks Checklist: SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker (Spec 158)

> **Tool**: `158 - SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker` (`svg-to-3d-extruder`)  
> **Rule**: Strict Red → Green → Refactor per slice. Commit atomically when complete.

---

## Phase 1: Contracts & Test Fixtures
- [x] **1.1**: Create `PrivKnife/src/app/tools/3d/svg-to-3d-extruder/types.ts` with `SvgTo3dOptions`, `SvgColorLayerConfig`, `SvgTo3dMetrics`, backing shapes, and neodymium magnet presets.
- [x] **1.2**: Create `PrivKnife/src/app/tools/3d/svg-to-3d-extruder/test-fixtures.ts` with 4 multi-color starter SVGs, an adversarial XSS/SSRF SVG fixture, `<text>`-warning SVG, and valid/invalid options.

## Phase 2: Seam 1A — Sanitization, Path Parsing & Color Clustering (Red → Green)
- [x] **2.1 (Red)**: Write Seam 1A tests in `engine.spec.ts` verifying `DOMPurify` stripping, color clustering, `<text>` detection, coordinate normalization, and magnet-depth validation.
- [x] **2.2 (Green)**: Implement `sanitizeSvgInput()`, `extractSvgColorLayers()`, and `validateSvgTo3dOptions()` in `engine.ts`.

## Phase 3: Seam 1B — 4-Mode Extrusion, Flush-Inlay CSG & Multi-Color Exports (Red → Green)
- [x] **3.1 (Red)**: Extend `engine.spec.ts` testing `keychain`, `magnet_badge`, `flush_inlay` (mirrored Z=0 inlay), `freestanding_logo`, thin-feature warnings, metrics, binary `.STL`, and multi-material `.3MF`.
- [x] **3.2 (Green)**: Implement `generateSvg3dParts()`, `calculateSvg3dMetrics()`, `exportSvgToBinaryStl()`, and `exportSvgTo3mf()` in `engine.ts`.

## Phase 4: Seam 2 — Dedicated Web Worker (Red → Green)
- [x] **4.1 (Red)**: Write `worker.spec.ts` verifying progress events, transferable preview buffers, `.3MF`/`.STL` export, and error propagation.
- [x] **4.2 (Green)**: Implement `worker.ts` wrapping `engine.ts`.

## Phase 5: Seam 3 — Angular Component, Color Layer Editor & BEM UI (Red → Green)
- [x] **5.1 (Red)**: Write `svg-to-3d-extruder.component.spec.ts` checking `.svg` upload, starter preset loading, per-layer visibility/color/height updates, bottom-face flip view, GPU `.dispose()`, `worker.terminate()`, paired `URL.revokeObjectURL()`, and zero network calls.
- [x] **5.2 (Green)**: Implement `svg-to-3d-extruder.component.ts`, `.html`, `.scss` (`< 6 KB`), and lazy `index.ts`.

## Phase 6: Seam 4 — Localization, Registration & Quality Gates
- [x] **6.1**: Add `svgTo3dExtruder` keys in `en-tools/svgTo3dExtruder.ts`, wire `en-tool-loaders.ts` and `en-tool-catalog.ts`, and localize across `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`. Run `node PrivKnife/audit-locales.cjs`.
- [x] **6.2**: Register in `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, and `qa/tool-manifest.json`.
- [x] **6.3**: Run `ng test`, `npm run qa:test`, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, `npm run qa:smoke:es`, and 5-viewport UX check, mark Spec 158 `[x]` in `specs/README.md`, and commit atomically.
