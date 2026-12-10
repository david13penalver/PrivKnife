# Parametric Garden Plant Stake, Herb Label & Cable Tag Maker

# Technical Specification & Architecture Blueprint

> **Spec Number**: 165  
> **Slug**: `plant-stake-label-maker`  
> **Category**: `3d`  
> **Inspired By**: Weatherproof Dual-Color Garden Herb Stakes, Pot-Rim Clips & Zip-Tie Wire/Breaker Tags  
> **Target SEO Keyword**: `3d printed garden plant label stake herb marker zip tie cable tag generator stl 3mf`  
> **Route**: `/tools/plant-stake-label-maker`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Industrial & Outdoor Fabrication Engineer and Angular Architect. Build a 100% client-side 3D parametric generator for PrivKnife called "Parametric Garden Plant Stake, Herb Label & Cable Tag Maker".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. All batch garden stakes, herb pot-rim clips, and wire/panel ID tags compile strictly inside a local Web Worker.
2. Core Technologies: PrivKnife's shared `MeshWorkshop` + `MeshViewport` + `makeWorkshopHandler` (`src/app/tools/3d/shared/`), `three` (`^0.186.1`), `three-bvh-csg` (`^0.0.18`), `extrude()` (`shared/mesh.ts`), `strokeLabel()` (`shared/stroke-label.ts`), and pure-TS binary `.STL` / dual-color `.3MF` serializers.
3. Multi-Tag Batch Text Input (Zero Tedious One-by-One Exports!):
   - Accepts a comma- or newline-separated list of up to `12` custom labels (e.g. `BASIL, THYME, ROSEMARY, MINT, PARSLEY, CHIVES` or `ROUTER, NAS, MONITOR, UPS, SWITCH, PRINTER`) and lays out an entire matching build plate in a single generation pass!
4. Weatherproof & Outdoor-Ready Print Design:
   - Prints 100% flat on the XY bed (`Z = 0`, zero supports) so dual-color layer swaps (`Z = plateThicknessMm`) work effortlessly even on single-extruder printers (`M600` filament pause) as well as Bambu AMS / Prusa MMU `.3MF`!
   - Tapered soil stakes include a reinforced triangular central stiffening rib (or T-cross-section) so markers push cleanly into packed garden soil without snapping!
5. Export Deliverables: Full batch build plate as single `.STL` or multi-object dual-color `.3MF` (each tag body + crisp raised text object separated cleanly by material!).

KEY FEATURES & USER INTERACTION:
- Four Batch Labeling & Marking Modes:
  1. **T-Head Soil Plant Stake (`t_stake`)**: Wide horizontal signboard (`headWidthMm: 45..110mm`, `headHeightMm: 18..38mm`) atop a tapered pointed soil spike (`stakeLengthMm: 60..145mm`) with subtle soil-anchor barbs, rounded corners, and crisp dual-color raised herb/vegetable names!
  2. **Angled / Slanted Classic Spike Marker (`spike_marker`)**: Sleek elongated vertical/diagonal pointed spear stake (`lengthMm: 90..170mm`, `widthMm: 16..28mm`) with text oriented along the shaft, ideal for seed trays, seedling cells, and narrow pots!
  3. **Planter Pot-Rim Clip Label (`pot_rim_clip`)**: U-shaped saddle clip calibrated to terracotta or plastic pot lip thickness (`potRimThicknessMm: 3..14mm`) holding an outward-facing dual-color label flag without disturbing shallow roots!
  4. **Zip-Tie Wire, Hose & Breaker-Panel ID Tag (`cable_id_tag`)**: Compact rugged rectangular/pill tag (`tagWidthMm: 28..70mm`, `tagHeightMm: 12..24mm`, `thicknessMm: 2.0..3.6mm`) with dual longitudinal zip-tie pass-through slots (`tieSlotWidthMm: 3.0..6.0mm`) OR single lanyard eyelet hole—perfect for labeling server racks, under-desk power bricks, garden hoses, and luggage!
- Batch Plate Telemetry: Displays parsed tag count (`1–12`), total build-plate footprint (`mm`), single-extruder swap Z-height (`mm`), estimated weight (`g`), and quick print time!
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Hand-written Sharpie garden markers bleach away in two weeks of sun and rain, and masking-tape cable tags peel off behind desks and network racks. With 3D printing, makers can print permanent UV-resistant PETG/ASA dual-color tags—but editing 8 separate herb names (`BASIL`, `MINT`, `SAGE`, `THYME`, …) or 10 server cables one-by-one in CAD or a slicer takes forever. **Parametric Garden Plant Stake, Herb Label & Cable Tag Maker** turns a single comma-separated list into a ready-to-slice, flat-grounded dual-color `.3MF` batch plate in one click.

### Elevator Pitch
> "Turn a comma-separated list of herbs, plants, or cables into a flat, dual-color `.3MF` / `.STL` batch plate of soil stakes, pot-rim clips, or zip-tie wire ID tags."

### Core Value Drivers
1. **Batch Multi-Label Generation (`1–12` Unique Tags Per Plate)**: Type `BASIL, MINT, ROSEMARY, THYME` once and export all four custom-labeled stakes tiled neatly on one plate.
2. **Works on Both AMS/MMU and Single-Extruder Printers**: All raised text begins at the exact same `Z = baseThicknessMm` plane, so a single filament change (`M600` pause) produces crisp two-tone outdoor labels on any printer.
3. **Soil-Ready & Rack-Ready Engineering**: Pointed reinforced stakes resist bending in compacted soil; dual-slot cable tags lock flush onto `2.5–4.8mm` zip ties without dangling.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 3.5 / 10 (Low — 2D XY marker profiles + batch list parser + grid layout packer + shared `strokeLabel()`)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| Stake, Spike, Pot-Clip & Cable-Tag Profiles | `THREE.Shape` + `extrude()` (`shared/mesh.ts`) | Yes (`^0.186.1`) | 100% In-Browser |
| Zip-Tie Slots & Raised Dual-Color Batch Text | `three-bvh-csg` + `strokeLabel()` (`shared/stroke-label.ts`) | Yes | 100% In-Browser |
| Batch `.3MF` / `.STL` Export | Shared `mesh-export.ts` + `jszip` | Yes (`^3.10.2`) | 100% In-Browser |
| UI & Worker Harness | Shared `MeshWorkshop` + `makeWorkshopHandler` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Thin Flat Soil Stakes Snapping at the Neck**: A `2mm`-thick flat neck between the wide T-head and pointed shaft breaks easily when pressed into dry clay soil.
  - *Mitigation*: Fillet the neck transition (`neckRadius >= 4mm`) and add an integral `1.6mm` stepped spine rib along the shaft center (still flat on the `Z = 0` bed with zero overhangs!) when `thicknessMm < 3.2mm`.
- **Long Herb or Cable Names Overflowing the Tag Frame**: `"CHERRY TOMATO"` or `"LIVING ROOM TV"` can clip into zip-tie slots or tag borders.
  - *Mitigation*: Compute the exact safe printable text bounding box (`safeTextWidth = headWidthMm - 2 * margin`, minus zip-tie slot clearance in `cable_id_tag`) and pass `safeTextWidth` directly into `strokeLabel()`, which automatically scales glyph width while preserving nozzle-safe `>= 0.55mm` stroke thickness.
- **T-Stakes Wasting Bed Area When Tiled Naively**:
  - *Mitigation*: Alternate row orientation (`180°` interlocking nesting for T-stakes and spikes!) when packing >2 stakes so twice as many markers fit on a `180×180mm` or `220×220mm` build plate!

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`plant-stake-label-maker`) | Static Herb Marker Sets | Slicer Manual Text Placement |
|---|---|---|---|
| **Batch `1–12` Unique Labels in One Export** | **Single Comma-Separated List → Full Plate** | Missing custom varieties | Slow manual positioning per part |
| **Dual-Color `.3MF` + Exact `M600` Swap Z** | **Native 2-Material `.3MF` + Swap Z HUD** | Monochrome | Tedious per-tag paint |
| **4 Modes (T-Stake, Spike, Pot Clip, Cable Tag)** | **Unified Garden + Tech Labeling Suite** | Separate files | Separate base STLs |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. Batch Label List Parser (`parseLabelBatch`)
- Split `labelsCsv` on `,` or `\n`, trim whitespace, uppercase, filter empty entries, cap at `12` items (minimum `1`), and truncate individual labels to `18` characters cleanly.

### 5.2. Four Modes
- **`t_stake`**: Rounded T-head (`headWidthMm × headHeightMm × baseThicknessMm`) smoothly filleted into a tapered pointed stake (`stakeLengthMm`, `shaftWidthMm: 10..18mm`) with optional central strengthening rib; raised `strokeLabel` (`textHeightMm: 0.6..1.2mm`) centered on head face.
- **`spike_marker`**: Elongated chamfered spear (`markerLengthMm: 85..170mm`, `markerWidthMm: 16..28mm`, `baseThicknessMm: 2.0..4.0mm`) with `35°` pointed tip and raised text rotated along the long axis.
- **`pot_rim_clip`**: Printed on its side (`Z = 0` flat edge) or flat with a compliant U-channel (`slotGap = potRimThicknessMm - 0.2mm`, `slotDepth = 18..28mm`) joined to an outward label plaque carrying raised `strokeLabel` text.
- **`cable_id_tag`**: Rounded rectangle (`tagWidthMm: 30..75mm`, `tagHeightMm: 12..26mm`, `baseThicknessMm: 2.0..3.6mm`) with dual end slots (`slotWidth = tieSlotWidthMm`, `slotLength = 2.6mm`) OR single `Ø4.5mm` eyelet, plus raised dual-color `strokeLabel` centered between the slots.

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.plantStakeLabelMaker.*` in `en-tools/plantStakeLabelMaker.ts` + all 7 non-English locales.
- **Layout**: Powered directly by shared `<app-mesh-workshop>` with 4 quick presets (`Kitchen Herb T-Stakes (6-Pack)`, `Seedling Tray Spikes (6-Pack)`, `Terracotta Pot-Rim Clips (4-Pack)`, `Desk & Router Zip-Tie Cable Tags (8-Pack)`).

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["MeshWorkshop Signals (Mode, Comma-Separated Labels, Dimensions)"] --> B["Web Worker (makeWorkshopHandler)"]
    B --> C["parseLabelBatch() + validatePlantStakeOptions()"]
    C --> D["Per-Tag Base Geometry + Safe-Width strokeLabel()"]
    D --> E["Nested Interlocking Build-Plate Packer (1..12 Tags)"]
    E --> F["Transferable Preview Buffers → MeshViewport"]
    E --> G["Binary .STL / Dual-Color Multi-Object .3MF Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type PlantStakeMode = 't_stake' | 'spike_marker' | 'pot_rim_clip' | 'cable_id_tag';

export interface PlantStakeLabelOptions {
  mode: PlantStakeMode;
  labelsCsv: string;                 // Comma-separated list, 1..12 labels
  baseThicknessMm: number;           // 1.8..4.5
  textReliefMm: number;              // 0.4..1.4
  // T-Stake
  headWidthMm: number;               // 45..110
  headHeightMm: number;              // 18..38
  stakeLengthMm: number;             // 60..145
  // Spike marker
  spikeLengthMm: number;             // 85..170
  spikeWidthMm: number;              // 16..28
  // Pot-rim clip
  potRimThicknessMm: number;         // 3..14
  // Cable ID tag
  tagWidthMm: number;                // 30..75
  tagHeightMm: number;               // 12..26
  tieSlotWidthMm: number;            // 3.0..6.5
  singleEyeletMode: boolean;
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export interface PlantStakeMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  tagCount: number;
  colorSwapHeightMm: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeMinutes: number;
}
```

---

## 9. Security, Memory Hygiene & Functional Test Vectors

- **Directives 1–5**: Pure client-side execution; zero network/storage calls; strict geometry & GPU cleanup via shared `MeshWorkshop` + `makeWorkshopHandler`.
- **Functional Test Vectors**:
  1. `parseLabelBatch("basil, , mint, rosemary\nthyme")` returns `["BASIL", "MINT", "ROSEMARY", "THYME"]`; empty/whitespace input returns `{ valid: false }` cleanly.
  2. `t_stake` with 6 herb names generates 6 non-overlapping nested stake bodies + 6 raised label meshes grounded at `Z = 0`, with `colorSwapHeightMm === baseThicknessMm` and zero `NaN` vertices.
  3. `cable_id_tag` with 8 cable names (`ROUTER, NAS, UPS, ...`) cuts clean dual zip-tie slots on every tag and separates bodies (`material: 0`) from text (`material: 1`) in `.3MF`.
  4. `pot_rim_clip` (`potRimThicknessMm: 8`) generates a clean U-clip saddle + outward flag with valid signed volume (`computeSignedVolumeMm3 > 0`).
