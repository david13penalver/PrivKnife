# Test-Driven Development (TDD) Implementation Plan: Parametric Vacuum Hose, Dust-Collector & Pipe Reducer / Adapter Maker

> **Spec ID**: `159`  
> **Slug**: `hose-pipe-adapter-maker`  
> **Route**: `/tools/hose-pipe-adapter-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/hose-pipe-adapter-maker/
├── index.ts                                  # Lazy ToolDefinition ONLY
├── types.ts                                  # HosePipeAdapterOptions, HoseAdapterMetrics, workshop presets
├── test-fixtures.ts                          # Shop-Vac reducer, stepped cone, 100mm flange, barb & invalid fixtures
├── engine.ts                                 # Fit radius solver, revolve() profiles, flange CSG, labels, STL/3MF exports
├── engine.spec.ts                            # Seam 1A + 1B geometry, support-angle math & export tests
├── worker.ts                                 # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                            # Seam 2 worker & zero-network tests
├── hose-pipe-adapter-maker.component.ts      # Thin MeshWorkshop host component
└── hose-pipe-adapter-maker.component.spec.ts # Seam 3 component & preset tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Fit Radius Solver, Support-Free Angle Guard & 4 Mode Builders (`engine.ts`)
- **Public Functions**: `resolveEndRadii(diameter, fit, wall, clearance, taperDeg, length)`, `validateHoseAdapterOptions(options)`, `generateHoseAdapterParts(options)`
- **Assertions**:
  - Correctly distinguishes `outside` (slip-over) vs `inside` (insert-into) radii and opposite taper slopes.
  - Enforces `transitionAngleDeg <= 45°` when `autoSupportFreeTransition` is active.
  - Generates watertight, grounded (`Z_min === 0`), zero-`NaN` meshes for all 4 modes and rejects collapsing inner bores (`innerRadius < 1.8mm`).

### Seam 1B: Size Labels, Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculateHoseAdapterMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**: Exact binary `.STL` byte length, 2-object `.3MF` (`Adapter Body` + `Size Label`) when labels enabled, accurate `computedEndAIdMm`/`computedEndBIdMm`, zero `fetch`/`Storage` calls.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` in `worker.ts` + `MeshWorkshop` host component (`<= +2,500 B` initial bundle impact).
- Lazy English locale in `en-tools/hosePipeAdapterMaker.ts` + 7 non-English locales, `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX check, and atomic commit.
