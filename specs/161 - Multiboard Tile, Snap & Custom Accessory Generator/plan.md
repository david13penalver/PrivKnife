# Test-Driven Development (TDD) Implementation Plan: Multiboard Tile, Snap & Custom Accessory Generator

> **Spec ID**: `161`  
> **Slug**: `multiboard-maker`  
> **Route**: `/tools/multiboard-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/multiboard-maker/
├── index.ts                             # Lazy ToolDefinition ONLY
├── types.ts                             # MultiboardOptions, MultiboardMetrics, 25mm constants & presets
├── test-fixtures.ts                     # 8x8 tile, 6-pack M4 snaps, tool ring, 4U bin & invalid fixtures
├── engine.ts                            # Single-pass 2D lattice tile, snap/hook/bin builders, STL/3MF exports
├── engine.spec.ts                       # Seam 1A + 1B pitch accuracy, clearance & export tests
├── worker.ts                            # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                       # Seam 2 worker & zero-network tests
├── multiboard-maker.component.ts        # Thin MeshWorkshop host component
└── multiboard-maker.component.spec.ts   # Seam 3 component & preset tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: `25mm` Lattice Tile & Modular Accessory Builders (`engine.ts`)
- **Public Functions**: `validateMultiboardOptions(options)`, `generateMultiboardParts(options)`
- **Assertions**:
  - `tile_grid` preserves exact `25.0mm` pitch and `6.4mm` thickness via single-pass 2D hole extrusion (fast and watertight).
  - `snap_insert` applies `clearanceMm` to octagonal across-flats (`22.5 - clearanceMm`) and cuts nut/magnet/screw features cleanly.
  - `hook_peg` and `hanging_bin` align rear mounting lugs strictly on `25.0mm` multiples and ground cleanly at `Z = 0`.

### Seam 1B: Bin Labels, Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculateMultiboardMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**: Multi-object `.3MF` preserves batch snaps and dual-color bin labels; binary `.STL` byte length is exact; zero `fetch`/`Storage` calls.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` + `MeshWorkshop` host component (`<= +2,500 B` startup delta).
- Lazy `en-tools/multiboardMaker.ts` + 7 non-English locales, `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX check, and atomic commit.
