# Test-Driven Development (TDD) Implementation Plan: Parametric Compliant Bag Clip, Broom-Pipe Snap Clamp & Cable-Tie Anchor Maker

> **Spec ID**: `160`  
> **Slug**: `compliant-clip-clamp-maker`  
> **Route**: `/tools/compliant-clip-clamp-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/compliant-clip-clamp-maker/
├── index.ts                                    # Lazy ToolDefinition ONLY
├── types.ts                                    # CompliantClipClampOptions, CompliantClipMetrics, presets
├── test-fixtures.ts                            # Bag clip, broom clamp, zip-tie 9-pack, high-strain PLA & invalid fixtures
├── engine.ts                                   # Compliant 2D shapes, flex strain solver, CSG holes, plate tiler, STL/3MF exports
├── engine.spec.ts                              # Seam 1A + 1B geometry, strain math & export tests
├── worker.ts                                   # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                              # Seam 2 worker & zero-network tests
├── compliant-clip-clamp-maker.component.ts     # Thin MeshWorkshop host component
└── compliant-clip-clamp-maker.component.spec.ts # Seam 3 component & preset tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Compliant Profile & Flex-Strain Geometry Builders (`engine.ts`)
- **Public Functions**: `computeClampFlexMetrics(options)`, `validateCompliantOptions(options)`, `generateCompliantClipParts(options)`
- **Assertions**:
  - `bag_clip` prints in open rest posture (`Z_min === 0`) with interlocking teeth and compliant U-loop scaled by filament profile.
  - `pipe_snap_clamp` produces accurate inner diameter (`pipeDiameterMm + clearanceMm`), flared lead-in lips, and accurate `flexStrainWarning` for high-strain PLA configs.
  - `zip_tie_anchor` cleanly cuts 2-way or 4-way strap tunnels + screw countersink and tiles `1..12` copies without overlap.

### Seam 1B: Spine Labels, Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculateCompliantClipMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**: Multi-object `.3MF` preserves each copy + optional dual-color label; binary `.STL` byte length matches triangle count; zero `fetch`/`Storage` calls.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` + `MeshWorkshop` host component (`<= +2,500 B` startup delta).
- Lazy `en-tools/compliantClipClampMaker.ts` + 7 non-English locales, `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX verification, and atomic commit.
