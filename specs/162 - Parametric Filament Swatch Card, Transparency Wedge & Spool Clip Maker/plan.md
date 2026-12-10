# Test-Driven Development (TDD) Implementation Plan: Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker

> **Spec ID**: `162`  
> **Slug**: `filament-swatch-maker`  
> **Route**: `/tools/filament-swatch-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/filament-swatch-maker/
├── index.ts                                # Lazy ToolDefinition ONLY
├── types.ts                                # FilamentSwatchOptions, FilamentSwatchMetrics, ecosystem presets
├── test-fixtures.ts                        # Prusa/Bambu swatches, 10-step TD wedge, 20-slot rack, 8-pack clip & invalid fixtures
├── engine.ts                               # Swatch, layer-exact TD wedge, rack & spool clip builders, STL/3MF exports
├── engine.spec.ts                          # Seam 1A + 1B layer-lock precision, label & export tests
├── worker.ts                               # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                          # Seam 2 worker & zero-network tests
├── filament-swatch-maker.component.ts      # Thin MeshWorkshop host component
└── filament-swatch-maker.component.spec.ts # Seam 3 component & preset tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Layer-Exact Swatch, TD Wedge, Rack & Spool Clip Builders (`engine.ts`)
- **Public Functions**: `validateFilamentSwatchOptions(options)`, `generateFilamentSwatchParts(options)`
- **Assertions**:
  - `swatch_card` supports both raised dual-color and debossed single-color text with optional keyring hole and 4 stepped translucency windows.
  - `td_step_wedge` steps strictly match `1..stepCount * layerHeightMm` (`±0.001mm`).
  - `swatch_organizer` slots accommodate `cardThicknessMm + clearanceMm` cleanly; `spool_clip` tiles `1..12` non-overlapping copies.

### Seam 1B: Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculateFilamentSwatchMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**: Dual-object `.3MF` for raised text, multi-object `.3MF` for batch spool clips, exact binary `.STL` size, zero `fetch`/`Storage` calls.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` + `MeshWorkshop` host component (`<= +2,500 B` startup delta).
- Lazy `en-tools/filamentSwatchMaker.ts` + 7 non-English locales, `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX check, and atomic commit.
