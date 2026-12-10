# Test-Driven Development (TDD) Implementation Plan: Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker

> **Spec ID**: `163`  
> **Slug**: `tabletop-card-dice-maker`  
> **Route**: `/tools/tabletop-card-dice-maker`  
> **Category**: `3d`  
> **Methodology**: Strict Test-Driven Development (TDD) via Vertical Slices (`Red → Green → Refactor`)

---

## 1. Architecture & Directory Layout

```text
PrivKnife/src/app/tools/3d/tabletop-card-dice-maker/
├── index.ts                                   # Lazy ToolDefinition ONLY
├── types.ts                                   # TabletopCardDiceOptions, TabletopMetrics, card/sleeve tables & presets
├── test-fixtures.ts                           # Commander box, draw/discard shoe, token tray, dice tower & invalid fixtures
├── engine.ts                                  # Sleeve cavity solver, deck box/lid, card shoe, scooped tray, dice tower, STL/3MF exports
├── engine.spec.ts                             # Seam 1A + 1B cavity math, clearance, baffle & export tests
├── worker.ts                                  # Shared makeWorkshopHandler worker wrapper
├── worker.spec.ts                             # Seam 2 worker & zero-network tests
├── tabletop-card-dice-maker.component.ts      # Thin MeshWorkshop host component
└── tabletop-card-dice-maker.component.spec.ts # Seam 3 component & preset tests
```

---

## 2. Pre-Agreed Testing Seams

### Seam 1A: Sleeved Cavity Solver & 4 Tabletop Builders (`engine.ts`)
- **Public Functions**: `solveCardCavity(options)`, `validateTabletopOptions(options)`, `generateTabletopParts(options)`
- **Assertions**:
  - `solveCardCavity` scales strictly with card format, sleeve profile (`unsleeved < single < double`), and `cardCount`.
  - `deck_box` emits grounded box + flat sliding lid with dovetail `clearanceMm` separation.
  - `draw_discard_tray`, `token_tray` (curved scoops), and `dice_tower` (`45°` baffles with `>= 1.55×` dice clearance) produce watertight, zero-`NaN` meshes at `Z = 0`.

### Seam 1B: Lid Labels, Metrics & `.STL`/`.3MF` Export (`engine.ts`)
- **Public Functions**: `calculateTabletopMetrics(options, parts)`, `exportToBinaryStl(parts)`, `exportTo3mf(options, parts)`
- **Assertions**: Multi-object `.3MF` separates Box, Lid, and Label; binary `.STL` byte size matches triangle count; zero `fetch`/`Storage` calls.

### Seam 2, Seam 3 & Seam 4
- Shared `makeWorkshopHandler` + `MeshWorkshop` host component (`<= +2,500 B` startup delta).
- Lazy `en-tools/tabletopCardDiceMaker.ts` + 7 non-English locales, `tool-registry.ts`, `tool.routes.ts`, `home.ts`, QA manifests, 5-viewport UX check, and atomic commit.
