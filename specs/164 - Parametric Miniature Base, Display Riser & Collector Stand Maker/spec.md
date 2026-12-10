# Parametric Miniature Base, Display Riser & Collector Stand Maker

# Technical Specification & Architecture Blueprint

> **Spec Number**: 164  
> **Slug**: `display-stand-mini-base-maker`  
> **Category**: `3d`  
> **Inspired By**: Wargaming Beveled Bases with Magnet Sockets, Tiered Display Risers & Angled Collector Easels  
> **Target SEO Keyword**: `parametric miniature base generator magnet pocket display riser phone tablet easel stl 3mf`  
> **Route**: `/tools/display-stand-mini-base-maker`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Industrial & Tabletop Fabrication Engineer and Angular Architect. Build a 100% client-side 3D parametric generator for PrivKnife called "Parametric Miniature Base, Display Riser & Collector Stand Maker".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. Every beveled wargaming base, stepped display riser, and collector easel compiles strictly inside a local Web Worker.
2. Core Technologies: PrivKnife's shared `MeshWorkshop` + `MeshViewport` + `makeWorkshopHandler` (`src/app/tools/3d/shared/`), `three` (`^0.186.1`), `three-bvh-csg` (`^0.0.18`), `revolve()` + `extrude()` (`shared/mesh.ts`), `strokeLabel()` (`shared/stroke-label.ts`), and pure-TS binary `.STL` / dual-color `.3MF` serializers.
3. Precision Magnet & Display Geometry:
   - Wargaming bases include exact hollow underside domes/cavities plus centered neodymium magnet boss sockets (`5×2`, `6×2`, `8×2`, `10×2mm` + `clearanceMm`) seated flush at `Z = 0` for magnetic carrying cases!
   - Collector easels and device stands calculate center-of-gravity backstop footprint from `tiltAngleDeg` (`10°–35°`) so tablets, graded PSA/BGS slabs, coins, plates, and controllers stay rock-stable without tipping!
4. Export Deliverables: Single part or multi-copy plate (`1–20` miniature bases) exported as watertight `.STL` and multi-object `.3MF` (with optional dual-color front nameplate rim or display plaque text).

KEY FEATURES & USER INTERACTION:
- Four Hobby, Gaming & Showcase Modes:
  1. **Beveled Wargaming & RPG Miniature Base (`mini_base`)**: Exact standard shapes (`round`, `oval`, `square`, `hex`) and diameters (`25`, `28.5`, `32`, `40`, `50`, `60`, `80`, `100mm`, or custom `W×D`), classic `12°` tabletop rim bevel (`baseHeightMm: 3.0–5.0mm`), optional slotted tab cutout, hollow underside with centered magnet pocket (`1` or `2` magnets for large bases), optional raised front-arc nameplate label, and `1–20` batch build-plate tiling!
  2. **Angled Collector & Graded Slab / Plate Easel (`collector_easel`)**: Support-free sideways-printed or flat-interlocking two-piece easel sized to exact `itemThicknessMm` (`3–35mm` for PSA/CGC card slabs, challenge coins, decorative plates, smartphones, e-readers, or tablets) with `tiltAngleDeg (10°–35°)`, protective front retention lip, optional center charging-cable pass-through notch, and anti-tip rear heel!
  3. **Tiered Shelf Display Riser (`display_riser`)**: `1` to `4` stepped showcase terraces (`riserWidthMm: 80–240mm`, `tierDepthMm: 35–75mm`, `tierStepHeightMm: 20–55mm`) with hollowed rear bridge arches (saving ~45% filament while staying 100% support-free!) for figurines, perfume bottles, Amiibos, LEGO minifigs, or watches!
  4. **Game Controller & Handheld Cradle (`controller_stand`)**: Ergonomic dual-yoke upright cradle calibrated to grip width (`40–110mm`), cradle thickness (`18–55mm`), and lean-back angle (`10°–25°`) with weighted wide footprint and optional front dual-color gamer/console nameplate (`SWITCH`, `PS5`, `XBOX`, `STEAM`)!
- Real-Time Telemetry: Displays base/stand footprint, magnet pocket fit clearance, total parts on plate, weight (`g`), and print time.
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Tabletop gamers need dozens of consistent `25mm`/`32mm`/`40mm`/`60×35mm` oval bases with exact underside magnet bosses for magnetic transport trays; collectors need exact-thickness easels for graded trading-card slabs, coins, phones, tablets, and figurines; and shelf organizers need exact-width stepped risers that fit IKEA Detolf/Billy cabinets without wasting half a spool of plastic. **Parametric Miniature Base, Display Riser & Collector Stand Maker** unifies all four showcase & tabletop stand archetypes into one zero-support parametric generator.

### Elevator Pitch
> "Generate magnetized tabletop miniature bases (batch plates up to 20), collector slab/phone easels, filament-saving tiered display risers, and handheld/controller stands as `.STL` and `.3MF`."

### Core Value Drivers
1. **Batch Magnetized Miniature Bases**: Generates `1–20` exact-diameter beveled bases (`round`, `oval`, `square`, `hex`) with flush underside magnet bosses in a single click.
2. **Exact-Slot Collector Easels**: Tunes lip depth directly to PSA slabs (`6.5mm`), coins (`4mm`), thick phone cases (`13mm`), or tablets (`10mm`) with optional USB charging cable relief.
3. **Filament-Saving Arched Display Risers**: Cuts vaulted support-free rear arches under stepped shelf tiers to keep print times and plastic weight low.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 4.5 / 10 (Low-Moderate — Beveled base extrusion/lathe with recessed magnet boss, sideways-extruded easel & controller profiles, and vaulted stepped risers)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| Round/Oval/Hex/Square Beveled Bases | `revolve()` / `THREE.Shape` loft + `three-bvh-csg` | Yes (`^0.186.1`, `^0.0.18`) | 100% In-Browser |
| Collector Easel, Riser & Controller Yoke | `THREE.Shape` + `extrude()` (`shared/mesh.ts`) | Yes | 100% In-Browser |
| Nameplate Rim & Multi-Object `.3MF` / `.STL` | Shared `strokeLabel()` + `mesh-export.ts` | Yes | 100% In-Browser |
| UI & Worker Harness | Shared `MeshWorkshop` + `makeWorkshopHandler` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Magnet Pocket Depth Exceeding Base Height**: Standard `3.2mm`-tall wargaming bases cannot house a `3mm`-thick magnet without punching through the top surface.
  - *Mitigation*: Validate `baseHeightMm >= magnetThicknessMm + 0.8mm` (leaving at least `0.8mm` = 4 top layers above the magnet) and center the magnet boss flush at `Z = 0` surrounded by a `1.4mm` retaining wall inside the hollow underside.
- **Easel Tipping Backward Under Heavy Tablets or Slabs**: Shallow rear feet tip over when tilted past `20°`.
  - *Mitigation*: Compute minimum rear foot extension `rearDepth >= Math.max(40, backrestHeight * Math.sin(tiltRad) + 28)` automatically so every generated easel passes static tipping stability.
- **Display Riser Overhang Bridging Across Wide Tiers**:
  - *Mitigation*: Build rear weight-reduction cutouts as `45°` pointed gothic/trapezoid vaults (identical to PrivKnife's jar rack vault strategy) so every riser prints flat with zero supports.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`display-stand-mini-base-maker`) | Static Base & Stand Packs | Commercial Acrylic Risers |
|---|---|---|---|
| **Exact Magnet Socket + Batch Tiling (`1–20`)** | **Caliper Magnet Size + Clearance + 1–20 Plate** | Fixed magnet hole (or solid) | N/A |
| **Exact Cabinet Width Tiered Risers** | **Millimeter-Exact Width + Filament-Saving Arch** | Fixed widths | Expensive, fixed sizes |
| **Multi-Object `.3MF` with Front Label** | **Dual-Color Nameplate Support** | Monochrome STL | Plain |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. Four Modes
- **`mini_base`**: Frustum-beveled (`12°` outer slope) `round`, `oval`, `square`, or `hex` base (`baseWidthMm: 20..120mm`, `baseDepthMm: 20..120mm`, `baseHeightMm: 3.0..6.0mm`). Hollow underside (`wall = 2.0mm`, `topRoof = max(1.0, baseHeightMm - magnetThicknessMm)`) with centered cylindrical magnet boss (`ID = magnetDiameterMm + clearanceMm`, `OD = ID + 2.8mm`, `depth = magnetThicknessMm + 0.15mm`) plus optional `2.2mm` slotta slot. Tiles `copyCount (1..20)` in an XY grid (`gap = 4mm`).
- **`collector_easel`**: Side-profile 2D `THREE.Shape` extruded cleanly across `standWidthMm (40..140mm)` (or twin side legs connected by a crossbeam with a center USB charging cutout when `includeCableNotch` is true), featuring exact `slotDepthMm (itemThicknessMm + 1.2mm)`, `lipHeightMm (8..20mm)`, `backrestHeightMm (50..150mm)`, and `tiltAngleDeg (10°..35°)`.
- **`display_riser`**: `tierCount (1..4)` ascending flat shelves (`riserWidthMm: 70..240mm`, `tierDepthMm: 30..75mm`, `tierStepHeightMm: 18..55mm`) with `45°` vaulted hollow underside passages and subtle `1.2mm` perimeter containment rails if enabled.
- **`controller_stand`**: Wide beveled base (`width = gripWidthMm + 24mm`, `depth = 85..120mm`), dual contoured angled support arms (`tiltAngleDeg`, `cradleDepthMm`), rear upper rest lip, and front sloped nameplate face carrying optional dual-color `standLabel`.

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.displayStandMiniBaseMaker.*` in `en-tools/displayStandMiniBaseMaker.ts` + all 7 non-English locales.
- **Layout**: Powered directly by shared `<app-mesh-workshop>` with 4 presets (`32mm Wargaming Bases w/ 6×2mm Magnet (10-Pack)`, `PSA Graded Card / Phone Easel (15°)`, `3-Tier Figurine Showcase Riser (180mm)`, `Desk Game Controller Cradle`).

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["MeshWorkshop Signals (Mode, Shape/Tiers, Magnet/Tilt, Copies)"] --> B["Web Worker (makeWorkshopHandler)"]
    B --> C["validateDisplayStandOptions() + Stability / Roof Guard"]
    C --> D["Beveled Base / Side-Profile Easel / Vaulted Riser / Cradle Builder"]
    D --> E["Plate Tiler + Optional Dual-Color Label + Metrics"]
    E --> F["Transferable Preview Buffers → MeshViewport"]
    E --> G["Binary .STL / Multi-Object .3MF Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type DisplayStandMode =
  | 'mini_base'
  | 'collector_easel'
  | 'display_riser'
  | 'controller_stand';

export type MiniBaseShape = 'round' | 'oval' | 'square' | 'hex';

export interface DisplayStandMiniBaseOptions {
  mode: DisplayStandMode;
  clearanceMm: number;               // 0.10..0.40
  // Miniature base
  baseShape: MiniBaseShape;
  baseWidthMm: number;               // 20..120
  baseDepthMm: number;               // 20..120 (used for oval/rect)
  baseHeightMm: number;              // 3.0..6.0
  includeMagnetPocket: boolean;
  magnetDiameterMm: number;          // 4..12
  magnetThicknessMm: number;         // 1.0..3.5
  includeSlottaSlot: boolean;
  copyCount: number;                 // 1..20
  // Collector easel
  standWidthMm: number;              // 40..140
  itemThicknessMm: number;           // 3..35
  backrestHeightMm: number;          // 50..150
  tiltAngleDeg: number;              // 10..35
  includeCableNotch: boolean;
  // Display riser
  tierCount: number;                 // 1..4
  riserWidthMm: number;              // 70..240
  tierDepthMm: number;               // 30..75
  tierStepHeightMm: number;          // 18..55
  // Controller stand
  gripWidthMm: number;               // 40..110
  cradleDepthMm: number;             // 20..55
  standLabel: string;                // max 14 chars
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export interface DisplayStandMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
```

---

## 9. Security, Memory Hygiene & Functional Test Vectors

- **Directives 1–5**: Pure client-side execution; zero network/storage calls; strict geometry & GPU cleanup via shared `MeshWorkshop` + `makeWorkshopHandler`.
- **Functional Test Vectors**:
  1. `mini_base` (`round`, `32mm`, `baseHeightMm: 3.5`, `magnetDiameterMm: 6`, `magnetThicknessMm: 2`, `copyCount: 10`) emits 10 non-overlapping grounded `.3MF` base objects with centered `6 + clearanceMm` underside magnet bosses and zero `NaN` vertices.
  2. `mini_base` rejects `magnetThicknessMm: 3.2` inside `baseHeightMm: 3.4` (`roof < 0.8mm`) with `{ valid: false }`.
  3. `collector_easel` (`itemThicknessMm: 7`, `tiltAngleDeg: 18`, `includeCableNotch: true`) produces a stable grounded easel (`Z_min === 0`) with exact slot depth `>= 8.2mm`.
  4. `display_riser` (`tierCount: 3`, `riserWidthMm: 180`, `tierStepHeightMm: 30`) produces exact total height `90mm` (`±0.2mm`) with vaulted rear material reduction.
