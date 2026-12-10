# Test-Driven Development (TDD) Implementation Plan: Parametric Miniature Base, Display Riser & Collector Stand Maker

> **Spec ID**: `164`  
> **Slug**: `display-stand-mini-base-maker`  
> **Route**: `/tools/display-stand-mini-base-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/display-stand-mini-base-maker/
├── index.ts                                        # Lazy ToolDefinition ONLY
├── types.ts                                        # DisplayStandMiniBaseOptions, DisplayStandMetrics, wargaming/easel presets
├── test-fixtures.ts                                # 32mm 10-pack bases, PSA easel, 3-tier riser, controller cradle & invalid fixtures
├── engine.ts                                       # Beveled base + magnet boss, easel, vaulted riser, cradle, STL/3MF exports
├── engine.spec.ts                                  # Seam 1A + 1B roof-guard, batch tiling, stability & export tests
├── worker.ts                                       # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                                  # Seam 2 worker & zero-network tests
├── display-stand-mini-base-maker.component.ts      # Thin MeshWorkshop host component
└── display-stand-mini-base-maker.component.spec.ts # Seam 3 component & preset tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: 4 Showcase & Tabletop Builders (`engine.ts`)
- **Public Functions**: `validateDisplayStandOptions(options)`, `generateDisplayStandParts(options)`
- **Assertions**:
  - `mini_base` enforces magnet roof guard (`baseHeightMm >= magnetThicknessMm + 0.8`), supports all 4 shapes (`round`, `oval`, `square`, `hex`), and tiles `1..20` copies cleanly at `Z = 0`.
  - `collector_easel` enforces anti-tip rear heel geometry and optional center USB cable relief.
  - `display_riser` produces exact `tierCount * tierStepHeightMm` height with vaulted rear cutouts; `controller_stand` grounds dual yoke + front label cleanly.

### Seam 1B: Labels, Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculateDisplayStandMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**: Multi-object `.3MF` preserves every tiled base or stand + dual-color label; binary `.STL` byte length is exact; zero `fetch`/`Storage` calls.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` + `MeshWorkshop` host component (`<= +2,500 B` startup delta).
- Lazy `en-tools/displayStandMiniBaseMaker.ts` + 7 non-English locales, `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX check, and atomic commit.
