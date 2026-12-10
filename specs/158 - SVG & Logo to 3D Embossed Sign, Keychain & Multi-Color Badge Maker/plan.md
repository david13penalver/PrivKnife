# Test-Driven Development (TDD) Implementation Plan: SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker

> **Spec ID**: `158`  
> **Slug**: `svg-to-3d-extruder`  
> **Route**: `/tools/svg-to-3d-extruder`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/svg-to-3d-extruder/
├── index.ts                              # Lazy ToolDefinition ONLY
├── types.ts                              # SvgTo3dOptions, SvgColorLayerConfig, SvgTo3dMetrics, magnet presets
├── test-fixtures.ts                      # 4 starter SVG templates, adversarial XSS SVG, valid/invalid options
├── engine.ts                             # SVG sanitizer, SVGLoader color clustering, backing/CSG builders, STL/3MF exports
├── engine.spec.ts                        # Seam 1A + 1B sanitization, extrusion, flush-inlay CSG & export tests
├── worker.ts                             # Dedicated Web Worker for SVG triangulation, CSG & export
├── worker.spec.ts                        # Seam 2 worker progress, transferables & error handling tests
├── svg-to-3d-extruder.component.ts       # Angular Standalone UI + per-layer controls + WebGL2 viewport
├── svg-to-3d-extruder.component.html     # BEM template (.c-svg-extruder)
├── svg-to-3d-extruder.component.scss     # Scoped BEM styles (< 6 KB)
└── svg-to-3d-extruder.component.spec.ts  # Seam 3 component, layer toggles, GPU disposal & teardown tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: SVG Sanitization, Path Parsing & Color Clustering (`engine.ts`)
- **Public Functions**: `sanitizeSvgInput(rawSvg)`, `extractSvgColorLayers(sanitizedSvg, mergeThreshold)`, `validateSvgTo3dOptions(options)`
- **Assertions**:
  - Strips `<script>`, `<foreignObject>`, `on*` handlers, and external `href` references cleanly.
  - Detects raw `<text>` elements and sets `hasTextElementsWarning: true` without throwing.
  - Clusters paths by hex color accurately, flips SVG Y-down to 3D Y-up, and validates backing thickness vs. magnet depth (`baseThicknessMm >= magnetThicknessMm + 1.0`).

### Seam 1B: Multi-Mode Geometry Generation & Multi-Material Export (`engine.ts`)
- **Public Functions**: `generateSvg3dParts(sanitizedSvg, options)`, `calculateSvg3dMetrics(options, parts)`, `exportSvgToBinaryStl(parts)`, `exportSvgTo3mf(options, parts)`
- **Assertions**:
  - Generates watertight, zero-`NaN` meshes for `keychain`, `magnet_badge`, `flush_inlay`, and `freestanding_logo`.
  - `flush_inlay` mirrors artwork and subtracts inlay volume from base so total `heightMm === baseThicknessMm`.
  - `.3MF` preserves separate `<object>` and `<basematerials>` entries per visible color layer + base plate; binary `.STL` byte length is exact.

### Seam 2, Seam 3 & Seam 4
- Dedicated `worker.ts` with progress events, transferable buffers, geometry disposal, and graceful malformed-SVG errors.
- Standalone OnPush component with `<app-dropzone>`, starter template selector, per-layer editor, top/bottom camera flip, GPU `.dispose()`, `worker.terminate()`, and paired `URL.revokeObjectURL()`.
- Lazy `en-tools/svgTo3dExtruder.ts` + 7 locales, registration in `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX check, and bundle budget verification (`< 300,000` B).
