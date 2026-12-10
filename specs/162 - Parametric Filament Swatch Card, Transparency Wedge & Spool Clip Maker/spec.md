# Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker

# Technical Specification & Architecture Blueprint

> **Spec Number**: 162  
> **Slug**: `filament-swatch-maker`  
> **Category**: `3d`  
> **Inspired By**: Bambu Lab / Prusa Swatch Libraries, HueForge Transmission-Distance Wedges & Filament Spool Clips  
> **Target SEO Keyword**: `parametric 3d filament swatch card generator transparency wedge spool clip stl 3mf`  
> **Route**: `/tools/filament-swatch-maker`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal 3D Printing Materials Engineer and Angular Architect. Build a 100% client-side 3D parametric generator for PrivKnife called "Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. All filament swatch cards, transmission-distance step wedges, desktop swatch storage boxes, and spool-rim filament clips compile locally inside a Web Worker.
2. Core Technologies: PrivKnife's shared `MeshWorkshop` + `MeshViewport` + `makeWorkshopHandler` (`src/app/tools/3d/shared/`), `three` (`^0.186.1`), `three-bvh-csg` (`^0.0.18`), `strokeLabel()` (`shared/stroke-label.ts`), and pure-TS binary `.STL` / dual-color `.3MF` serializers (`shared/mesh-export.ts`).
3. Layer-Exact Step Precision: Transparency / HueForge Transmission Distance (TD) step windows MUST hit exact multiples of `layerHeightMm` (`0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.6, 2.0mm`) with `±0.001mm` Z precision so backlit light transmission tests are repeatable across filaments!
4. Export Deliverables: Ultra-fast print-ready `.STL` (~12 min per card) and dual-color `.3MF` separating Swatch Card Body and High-Contrast Embossed/Recessed Typography (`Brand`, `Material`, `Color Name`, `Nozzle/Bed Temp`).

KEY FEATURES & USER INTERACTION:
- Four Essential Filament Library Modes:
  1. **Standard Filament Swatch Card (`swatch_card`)**: Choose standard ecosystems (`Bambu 24×24mm`, `Prusa 50×30mm`, `Mini Keyring 45×25mm`, or `Custom W×H`), configurable thickness (`2.0–3.2mm`), keyring hole (`Ø4.5mm`), stepped translucency/TD test windows (`4–6` steps from `0.2mm` to `1.2mm`), finish test zones (top smooth / chamfered overhang), and 3-line embossed or recessed labels (`Line 1: PLA MATTE`, `Line 2: TERRACOTTA`, `Line 3: 210C / 60C`)!
  2. **HueForge / Lithophane Transmission-Distance Step Wedge (`td_step_wedge`)**: 10-step precision backlit calibration bar (`layerHeightMm × 1..10`, e.g. `0.2mm` → `2.0mm`) with raised step millimeter callouts and an opaque perimeter light-blocking frame so users can measure exact filament Transmission Distance (TD) for PrivKnife's `lithophane-maker` and multi-layer color blending!
  3. **Slotted Swatch Storage Box & Display Rail (`swatch_organizer`)**: Exact-fit desktop tray or lidless rack sized automatically to the chosen swatch card dimensions (`cardWidthMm`, `cardThicknessMm + clearanceMm`) holding `10–40` swatch cards at a `15°` angled flip-through presentation tilt with thumb finger-slots!
  4. **Universal Spool-Rim & 1.75mm Filament Clip (`spool_clip`)**: Print-in-place snap clips calibrated to spool flange thickness (`2.0–5.5mm`, e.g., Bambu reusable, cardboard, Prusament, Sunlu) with a compliant 1.75mm (or 2.85mm) filament S-channel lock that holds the filament tail securely without kinking—exportable in `1–12` copy batch plates!
- Real-Time Filament Telemetry: Shows exact step thicknesses (`mm`), estimated filament usage (`~3–6g` per swatch!), print time (`~10–18 min`), and card capacity.
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Every 3D printer owner accumulates dozens of spools across PLA, PETG, TPU, Matte, Silk, and ASA—and quickly forgets how a filament actually looks printed, what temperature it preferred, or how translucent it is for lithophanes and HueForge prints. Pre-made STL swatch libraries never contain the exact brand, color name, or temperature printed on the user's spool, forcing makers to edit CAD files for every new roll. **Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker** lets makers generate custom-labeled swatches, precision backlit TD wedges, matching display racks, and spool clips in seconds.

### Elevator Pitch
> "Generate custom-labeled filament swatch cards (Bambu/Prusa/custom sizes), exact-layer translucency step wedges, swatch display racks, and batch spool clips as `.STL` and `.3MF`."

### Core Value Drivers
1. **Zero-Friction Custom Text Per Spool**: Type material, brand/color, and nozzle/bed temp once—instant crisp raised/recessed labels sized for `0.4mm` nozzles.
2. **Synergy with PrivKnife's Lithophane & Calibration Tools**: The `td_step_wedge` mode measures real backlit light transmission across exact `0.2mm` steps.
3. **Complete Spool-to-Shelf Ecosystem**: Combines the swatch card, its matching slotted desktop storage rail, and `1–12` spool-rim filament clips in one cohesive tool.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 4.0 / 10 (Low — Rounded card extrusion, exact stepped pocket recesses, slotted organizer tray, and compliant S-clip)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| Swatch Cards & Stepped TD Wedges | `THREE.Shape` + `extrude()` + `three-bvh-csg` | Yes (`^0.186.1`, `^0.0.18`) | 100% In-Browser |
| Embossed/Recessed Spool Labels | Shared `strokeLabel()` (`shared/stroke-label.ts`) | Yes | 100% In-Browser |
| Multi-Color `.3MF` & Binary `.STL` | Shared `mesh-export.ts` + `jszip` | Yes (`^3.10.2`) | 100% In-Browser |
| UI & Worker Harness | Shared `MeshWorkshop` + `makeWorkshopHandler` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Translucency Step Windows Losing Z Accuracy**: If a `2.4mm` card subtracts a pocket of arbitrary depth, floating-point drift can cause slicers to round a `0.4mm` window down to 1 layer (`0.2mm`).
  - *Mitigation*: Construct stepped translucency windows directly from exact bottom-up layer multiples (`zTop = stepIndex * layerHeightMm`) so every window floor sits strictly at `Z = 0` and top sits at `k * layerHeightMm` (`±0.001mm`).
- **Tiny Card Text Becoming Unreadable on Compact `24×24mm` Swatches**:
  - *Mitigation*: Enforce nozzle-safe minimum stroke width (`>= 0.55mm`) via `strokeLabel()`, auto-scale character width to fit the card's clear text zone, and expose an optional recessed vs. raised dual-color toggle.
- **Spool Clips Snapping or Sliding Off Cardboard vs. Plastic Spools**: Cardboard spool rims (`3.8–4.5mm`) are much thicker than thin injection-molded rims (`2.2mm`).
  - *Mitigation*: Expose exact `spoolRimThicknessMm` (`2.0..6.0mm`) with presets (`Bambu Reusable 3.2mm`, `Cardboard Spool 4.2mm`, `Prusament 2.8mm`) and model a gently curved 1.75mm/2.85mm S-grip clip slot (`slotWidth = filamentDia - 0.05mm` with entry chamfer) that grips without creasing brittle PLA.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`filament-swatch-maker`) | Static Swatch STLs | Cloud Customizers |
|---|---|---|---|
| **Custom Brand/Temp Embossing (No CAD)** | **Instant 3-Line Raised/Recessed `.3MF`** | Requires manual slicer text editing | Slow server queue |
| **Exact-Layer TD Step Wedge (`0.2..2.0mm`)** | **Built-In Layer-Locked Calibration Bar** | Separate downloads | Rarely combined |
| **Matching Auto-Sized Storage Rack + Spool Clips** | **All 4 Parts Parametric Together** | Mismatched card tolerances | Separate tools |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. Four Modes
- **`swatch_card`**: Rounded rectangle (`cardWidthMm × cardHeightMm × cardThicknessMm`, corner radius `3mm`) with optional corner keyring hole (`Ø4.5mm`), `4` bottom-grounded stepped translucency windows (`1×, 2×, 3×, 4× layerHeightMm`), and up to 3 lines of `strokeLabel` text (`raised` on separate `.3MF` material OR `debossed` `0.6mm` deep).
- **`td_step_wedge`**: Rectangular light-blocking frame (`115×32×3.2mm` nominal) containing `stepCount (5..10)` sequential rectangular translucent panes stepping cleanly from `1 × layerHeightMm` to `stepCount × layerHeightMm` with numeric thickness labels (`0.2`, `0.4`, …, `2.0`).
- **`swatch_organizer`**: Desk tray sized to `(cardWidthMm + 2 * clearanceMm)` wide, holding `slotCount (8..36)` individual dividers (`dividerThickness = 1.4mm`, `slotPitch = cardThicknessMm + clearanceMm + 1.4mm`) with open side finger cutouts for effortless card flipping.
- **`spool_clip`**: XY-extruded U-shaped rim clamp (`jawGap = spoolRimThicknessMm - 0.15mm` with flared lip) fused to a double-retainer filament guide channel (`filamentDiameterMm: 1.75 | 2.85`), tiled `1..12` copies on the bed.

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.filamentSwatchMaker.*` in `en-tools/filamentSwatchMaker.ts` + all 7 non-English locales.
- **Layout**: Powered directly by shared `<app-mesh-workshop>` with 4 presets (`Prusa/Universal Swatch (50×30mm)`, `Bambu Swatch Tile (24×24mm)`, `10-Step TD Lithophane Wedge (0.2mm)`, `Cardboard Spool 1.75mm Clips (8-Pack)`).

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["MeshWorkshop Signals (Mode, Card Size, Labels, Layer Height, Spool Rim)"] --> B["Web Worker (makeWorkshopHandler)"]
    B --> C["validateFilamentSwatchOptions()"]
    C --> D["Card / TD Wedge / Slotted Rack / Batch Spool Clip Builder"]
    D --> E["Nozzle-Safe strokeLabel() + Single-Pass Metrics"]
    E --> F["Transferable Preview Buffers → MeshViewport"]
    E --> G["Binary .STL / Dual-Color .3MF Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type FilamentSwatchMode =
  | 'swatch_card'
  | 'td_step_wedge'
  | 'swatch_organizer'
  | 'spool_clip';

export type SwatchTextStyle = 'raised' | 'debossed';

export interface FilamentSwatchOptions {
  mode: FilamentSwatchMode;
  layerHeightMm: number;             // 0.08..0.32
  clearanceMm: number;               // 0.10..0.40
  // Swatch card & organizer shared dims
  cardWidthMm: number;               // 24..75
  cardHeightMm: number;              // 24..50
  cardThicknessMm: number;           // 1.8..3.6
  includeKeyringHole: boolean;
  includeTranslucencySteps: boolean;
  textStyle: SwatchTextStyle;
  labelLine1: string;                // e.g. 'PLA MATTE'
  labelLine2: string;                // e.g. 'SAGE GREEN'
  labelLine3: string;                // e.g. '210C / 60C'
  // TD step wedge
  stepCount: number;                 // 5..10
  // Swatch organizer
  slotCount: number;                 // 8..36
  // Spool clip
  spoolRimThicknessMm: number;       // 2.0..6.0
  filamentDiameterMm: 1.75 | 2.85;
  copyCount: number;                 // 1..12
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export interface FilamentSwatchMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  minStepThicknessMm: number;
  maxStepThicknessMm: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeMinutes: number;
}
```

---

## 9. Security, Memory Hygiene & Functional Test Vectors

- **Directives 1–5**: Pure client-side execution; zero network/storage calls; strict geometry & GPU cleanup via shared `MeshWorkshop` + `makeWorkshopHandler`.
- **Functional Test Vectors**:
  1. `swatch_card` (`50×30×2.4mm`, `textStyle: 'raised'`, 3 label lines) produces `2` `.3MF` objects (`Swatch Body` + `Embossed Labels`), grounded at `Z = 0`, zero `NaN` vertices.
  2. `td_step_wedge` (`stepCount: 10`, `layerHeightMm: 0.20`) verifies `minStepThicknessMm === 0.20` and `maxStepThicknessMm === 2.00` (`±0.001mm`).
  3. `swatch_organizer` (`slotCount: 20`, `cardWidthMm: 50`, `cardThicknessMm: 2.4`, `clearanceMm: 0.25`) produces exact internal slot width `>= 50.5mm` and valid watertight volume.
  4. `spool_clip` (`spoolRimThicknessMm: 4.2`, `filamentDiameterMm: 1.75`, `copyCount: 8`) emits 8 distinct non-overlapping `.3MF` clip objects.
