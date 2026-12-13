# Test-Driven Development (TDD) Implementation Plan: Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker

> **Spec ID**: `167`  
> **Slug**: `over-door-hook-maker`  
> **Route**: `/tools/over-door-hook-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/over-door-hook-maker/
├── index.ts                                  # Lazy ToolDefinition ONLY
├── types.ts                                  # OverDoorHookOptions, OverDoorHookMetrics, presets
├── test-fixtures.ts                          # Bath towel hook, shower glass double hook, 4-hook rack kit, cabinet towel bar & invalid fixtures
├── engine.ts                                 # Side-printed door saddle & hook contours, dovetail rack kit, cabinet bar, load/gap solver, STL/3MF exports
├── engine.spec.ts                            # Seam 1A + 1B geometry, clearance/load math & export tests
├── worker.ts                                 # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                            # Seam 2 worker & zero-network tests
├── over-door-hook-maker.component.ts         # Thin MeshWorkshop host component (inherits Spec 166 BuildPlateOverlay)
└── over-door-hook-maker.component.spec.ts    # Seam 3 component, preset & BuildPlateOverlay integration tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Door Saddle, Hook Profiles, Flat-Pack Kits & Load Solver (`engine.ts`)
- **Public Functions**: `computeDoorHangerEngineering(options)`, `validateOverDoorOptions(options)`, `generateOverDoorHookParts(options)`
- **Assertions**:
  - `single_hook` extrudes side-printed profile grounded at `Z_min === 0` (`heightMm === hookWidthMm`), honors `doorThicknessMm + doorClearanceMm + 2 * padRecessDepthMm`, adds upper tier hook when `secondaryUpperHook` is enabled, and tiles `1..6` copies without overlap.
  - `double_sided_hook` builds uninterrupted front + back hooks across frameless glass (`6–12mm`) and standard doors (`35–55mm`).
  - `multi_hook_rack` packs `2` door saddle brackets + `1` dovetail cross-rail + `2..6` dovetail slide-on hooks at `Z_min === 0` with zero bounding-box collisions.
  - `cabinet_towel_bar` emits `2` low-clearance cabinet saddle brackets + `1` flat-bottomed snap-in towel bar at `Z_min === 0`.
  - `computeDoorHangerEngineering()` accurately reports `effectiveDoorSlotMm`, positive `estimatedMaxLoadKg` scaling with `bodyThicknessMm` & `hookWidthMm`, and `frameGapWarning === 1` when `topStrapThicknessMm > 2.5` on full-size doors (`doorThicknessMm > 22`).

### Seam 1B: Dual-Color Labels, Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculateOverDoorHookMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**:
  - Embossed `strapLabel` exports as separate `.3MF` color object(s) alongside named bracket/rail/hook parts.
  - Binary `.STL` byte length equals `84 + triangleCount * 50` with zero `NaN` normals/vertices.
  - Strict zero `fetch` / `XMLHttpRequest` / `Storage` invocations.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` + `MeshWorkshop` host component (automatically exposes Spec 166's `<app-build-plate-toolbar>` and live 3D `BuildPlateOverlay`; `<= +2,500 B` startup delta).
- Lazy `en-tools/overDoorHookMaker.ts` + 7 non-English locales (`es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`), `tool-registry.ts`, `tool-registry.spec.ts`, `tool.routes.ts`, `home.ts`, `qa/tool-manifest.json`, QA verification gates, and atomic commit.
