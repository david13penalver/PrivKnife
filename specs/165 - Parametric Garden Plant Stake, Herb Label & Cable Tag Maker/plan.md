# Test-Driven Development (TDD) Implementation Plan: Parametric Garden Plant Stake, Herb Label & Cable Tag Maker

> **Spec ID**: `165`  
> **Slug**: `plant-stake-label-maker`  
> **Route**: `/tools/plant-stake-label-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/plant-stake-label-maker/
├── index.ts                                 # Lazy ToolDefinition ONLY
├── types.ts                                 # PlantStakeLabelOptions, PlantStakeMetrics, herb & cable presets
├── test-fixtures.ts                         # 6-herb T-stakes, seedling spikes, pot-rim clips, 8-cable tags & invalid fixtures
├── engine.ts                                # Batch label parser, 4 tag builders, nested plate packer, STL/3MF exports
├── engine.spec.ts                           # Seam 1A + 1B CSV parsing, safe text fitting, nesting & export tests
├── worker.ts                                # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                           # Seam 2 worker & zero-network tests
├── plant-stake-label-maker.component.ts     # Thin MeshWorkshop host component
└── plant-stake-label-maker.component.spec.ts # Seam 3 component & preset tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Batch Label Parser & 4 Mode Geometry Builders (`engine.ts`)
- **Public Functions**: `parseLabelBatch(csv)`, `validatePlantStakeOptions(options)`, `generatePlantStakeParts(options)`
- **Assertions**:
  - Parses comma/newline label batches (`1..12` unique strings), uppercases cleanly, and rejects empty strings.
  - Builds grounded (`Z_min === 0`), zero-`NaN` meshes for `t_stake`, `spike_marker`, `pot_rim_clip`, and `cable_id_tag`.
  - Alternates T-stake orientation for compact non-overlapping bed nesting and keeps raised text strictly on `Z = baseThicknessMm`.

### Seam 1B: Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculatePlantStakeMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**: Reports exact `tagCount` and `colorSwapHeightMm === baseThicknessMm`; separates tag bodies and raised text in `.3MF`; exact binary `.STL` length; zero `fetch`/`Storage` calls.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` + `MeshWorkshop` host component (`<= +2,500 B` startup delta).
- Lazy `en-tools/plantStakeLabelMaker.ts` + 7 non-English locales, `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX check, and atomic commit.
