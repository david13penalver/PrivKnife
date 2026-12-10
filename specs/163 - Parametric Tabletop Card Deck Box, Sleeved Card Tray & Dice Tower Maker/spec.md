# Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker

# Technical Specification & Architecture Blueprint

> **Spec Number**: 163  
> **Slug**: `tabletop-card-dice-maker`  
> **Category**: `3d`  
> **Inspired By**: MTG / Pokémon / Board Game Sleeved Deck Boxes, Draw/Discard Trays & Support-Free Dice Towers  
> **Target SEO Keyword**: `parametric sleeved card deck box board game tray dice tower 3d print stl 3mf`  
> **Route**: `/tools/tabletop-card-dice-maker`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Tabletop Industrial Designer and Angular Architect. Build a 100% client-side 3D parametric generator for PrivKnife called "Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. Every deck box, sleeved card shoe, token tray, and baffled dice tower compiles locally inside a Web Worker.
2. Core Technologies: PrivKnife's shared `MeshWorkshop` + `MeshViewport` + `makeWorkshopHandler` (`src/app/tools/3d/shared/`), `three` (`^0.186.1`), `three-bvh-csg` (`^0.0.18`), `extrude()` (`shared/mesh.ts`), `strokeLabel()` (`shared/stroke-label.ts`), and pure-TS binary `.STL` / multi-object `.3MF` serializers.
3. Exact Card & Sleeve Ergonomics:
   - Built-in real-world card presets (`Standard TCG / MTG / Pokémon 63.5×88.9mm`, `Mini Euro 45×68mm`, `Standard Euro 59×92mm`, `Tarot 70×120mm`, `Bridge / Uno 57×89mm`, `Custom`).
   - Automatic **Sleeve Compensation**: Select `Unsleeved (0.30mm/card)`, `Penny / Standard Sleeved (+3.5mm W/H, 0.50mm/card)`, or `Double-Sleeved Commander (+4.5mm W/H, 0.68mm/card)` — internal cavity dimensions auto-compute from `cardCount` so decks never jam or bend sleeved corners!
4. Support-Free Fabrication: Sliding dovetail lids, curved finger cutouts, and `45°` internal dice-tower baffles print cleanly with zero supports!
5. Export Deliverables: Grounded multi-part `.STL` and multi-object `.3MF` separating Box Body, Sliding/Friction Lid, and optional Dual-Color Deck Title Label.

KEY FEATURES & USER INTERACTION:
- Four Tabletop Fabrication Modes:
  1. **Sleeved Card Deck Box with Sliding or Snap Lid (`deck_box`)**: Vertical or horizontal orientation, `cardCount (20..120)`, sleeve preset, thumb U-notch on front/back walls for effortless deck extraction, dovetail sliding lid (or telescoping friction cap) tuned by `clearanceMm`, optional side dice/counter compartment, and embossed dual-color deck name on the lid (`e.g. COMMANDER`, `CATAN`)!
  2. **Slanted Draw & Discard Card Shoe (`draw_discard_tray`)**: Side-by-side `1` or `2` card wells tilted at `8°–15°` so tall sleeved stacks stay neat on the table without toppling, with generous bottom finger-scoop slots to draw cleanly down to the last card!
  3. **Board Game Scooped Token & Resource Tray (`token_tray`)**: Multi-compartment (`1–6` cells) low-profile tabletop organizer with **internal curved scoop ramps** along the front wall so players slide coins, wooden cubes, and hex chits out effortlessly without fingernails, plus stackable bottom nesting lip!
  4. **Support-Free Baffled Dice Tower & Catch Tray (`dice_tower`)**: Compact tabletop dice tower sized to `maxDiceSizeMm` (`16mm` standard D6 up to `25mm` oversized D20) featuring `2` or `3` alternating `45°` internal tumble baffles, wide exit chute, and attached or detachable catch tray with optional raised wall embossing!
- Real-Time Capacity Telemetry: Displays exact computed internal cavity (`mm`), sleeve-adjusted stack thickness (`mm`), overall footprint, part count, weight (`g`), and print time.
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Board gamers and TCG players constantly struggle with card sleeves—once you sleeve a 100-card Commander deck or a 70-card Euro board game, the factory cardboard insert no longer fits. Existing STL deck boxes are hardcoded to one sleeve brand, one card count (`60` vs `100` vs `42`), or one board-game box height. **Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker** computes exact sleeved cavity dimensions from card format + sleeve thickness + card count, adds ergonomic finger notches and curved token scoops, and exports zero-support `.STL` and dual-color `.3MF` organizers ready to hit the printer.

### Elevator Pitch
> "Design exact-fit sleeved card deck boxes (MTG, Euro, Tarot, custom), slanted draw/discard shoes, curved-scoop token trays, and support-free dice towers as `.STL` and `.3MF`."

### Core Value Drivers
1. **Zero Sleeve-Fit Guesswork**: Automatic thickness and margin math for Unsleeved, Single-Sleeved, and Double-Sleeved decks (`20–120` cards).
2. **Tabletop Ergonomics Built In**: U-shaped thumb cutouts on deck boxes, curved ramp bottoms on token trays, and `45°` internal tumble baffles on dice towers.
3. **Dual-Color Lid & Tray Labeling**: Separates embossed game/deck titles into a second `.3MF` object for instant shelf identification.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 5.0 / 10 (Moderate — Sleeved cavity math, dovetail slide-lid clearances, internal curved scoop fillets, and 45° baffled dice tower geometry)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| Deck Box, Sliding Lid & Slanted Shoe | `THREE.Shape` + `extrude()` + `three-bvh-csg` | Yes (`^0.186.1`, `^0.0.18`) | 100% In-Browser |
| Curved Token Scoop & 45° Baffle Tower | `THREE.Shape` arc profiles + `box()` CSG | Yes | 100% In-Browser |
| Embossed Game Labels & `.STL`/`.3MF` | Shared `strokeLabel()` + `mesh-export.ts` | Yes | 100% In-Browser |
| UI & Worker Harness | Shared `MeshWorkshop` + `makeWorkshopHandler` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Sliding Dovetail Lids Binding or Falling Loose**: Zero-clearance dovetails seize permanently in PLA; oversized clearance rattles open in a backpack.
  - *Mitigation*: Offset female groove tracks outward by `clearanceMm` (`0.15–0.40mm`, default `0.22mm`), lay the sliding lid flat next to the box at `Z = 0` on the build plate, and add a small `0.35mm` friction snap detent nub at the closed stop position.
- **Dice Getting Wedged Inside Narrow Towers**: Standard D20s (`~22mm` vertex-to-vertex) jam if baffle clearance is under `1.45 × maxDiceSizeMm`.
  - *Mitigation*: Enforce internal tower shaft width `>= maxDiceSizeMm * 2.4`, baffle vertical passage gap `>= maxDiceSizeMm * 1.55`, and baffle slope strictly `45°` (zero supports + guaranteed smooth tumble!).
- **Sharp Inner Corners Damaging Card Sleeve Corners**:
  - *Mitigation*: Add `1.5mm` internal corner clearance fillets/chamfers or `+2.0mm` extra lateral sleeve margin so sleeved cards drop in smoothly without dog-earing.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`tabletop-card-dice-maker`) | Static Printables Deck Boxes | OpenSCAD Board Game Insert Scripts |
|---|---|---|---|
| **Auto Sleeved / Double-Sleeved Cavity Math** | **Instant Card Preset × Sleeve × Count Solver** | Hardcoded to 100-card MTG | Manual script parameters |
| **4 Complete Tabletop Modes in One Tool** | **Deck Box + Card Shoe + Scooped Token Tray + Dice Tower** | Scattered across dozens of files | Separate scripts |
| **Dual-Color `.3MF` Game/Deck Labels** | **Built-In Multi-Object `.3MF`** | Monochrome STL | Complex font setup |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. Sleeved Cavity Solver (`solveCardCavity`)
- Card presets: `standard_tcg (63.5×88.9)`, `mini_euro (45×68)`, `standard_euro (59×92)`, `tarot (70×120)`, `bridge_uno (57×89)`, `custom`.
- Sleeve profile offsets:
  - `unsleeved`: `+1.6mm` W/H margin, `0.32mm` per card.
  - `single_sleeved`: `+4.0mm` W/H margin, `0.54mm` per card.
  - `double_sleeved`: `+5.2mm` W/H margin, `0.72mm` per card.
- `stackDepthMm = Math.ceil(cardCount * thicknessPerCard + 2.5)`.

### 5.2. Four Modes
- **`deck_box`**: Outer shell (`wallThicknessMm: 2.0..3.6mm`) around solved card cavity (+ optional `22mm` side dice vault), semicircular thumb cutout on front face, `45°` dovetail rail grooves on top rim, separate sliding lid grounded beside the box at `Z = 0` (`gap = 8mm`) with recessed thumb grip and optional dual-color `deckLabel`.
- **`draw_discard_tray`**: `1` or `2` adjacent card wells tilted backward by `tiltAngleDeg (6°..15°)` with open front-center finger draw slots (`slotWidth = 0.42 * cavityWidth`) extending down to the floor.
- **`token_tray`**: Grid of `trayCols (1..3) × trayRows (1..2)` compartments (`cellWidthMm`, `cellDepthMm`, `trayHeightMm: 18..45mm`), where every compartment features a smooth quarter-circle curved ramp (`radius = min(14, trayHeightMm * 0.6)`) along the front wall and an optional bottom stacking step rim.
- **`dice_tower`**: Rectangular vertical chute (`innerWidth = maxDiceSizeMm * 2.5`, `innerDepth = maxDiceSizeMm * 2.2`, `towerHeightMm: 110..210mm`) housing `2` or `3` alternating `45°` solid ramp baffles with `>= 1.55 * maxDiceSizeMm` clearance throat, exiting cleanly into a walled front catch tray (`trayLengthMm: 65..120mm`).

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.tabletopCardDiceMaker.*` in `en-tools/tabletopCardDiceMaker.ts` + all 7 non-English locales.
- **Layout**: Powered directly by shared `<app-mesh-workshop>` with 4 quick presets (`100-Card Double-Sleeved Commander Box`, `Dual Sleeved Draw/Discard Shoe`, `4-Cell Scooped Resource Token Tray`, `Compact D20 Travel Dice Tower`).

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["MeshWorkshop Signals (Mode, Card Preset, Sleeves, Count, Clearance)"] --> B["Web Worker (makeWorkshopHandler)"]
    B --> C["solveCardCavity() + validateTabletopOptions()"]
    C --> D["Deck Box + Sliding Lid / Card Shoe / Scooped Tray / Dice Tower CSG"]
    D --> E["Optional Dual-Color Lid Label + Single-Pass Metrics"]
    E --> F["Transferable Preview Buffers → MeshViewport"]
    E --> G["Binary .STL / Multi-Object .3MF Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type TabletopMode = 'deck_box' | 'draw_discard_tray' | 'token_tray' | 'dice_tower';
export type CardPresetId = 'standard_tcg' | 'mini_euro' | 'standard_euro' | 'tarot' | 'bridge_uno' | 'custom';
export type SleeveType = 'unsleeved' | 'single_sleeved' | 'double_sleeved';

export interface TabletopCardDiceOptions {
  mode: TabletopMode;
  cardPreset: CardPresetId;
  customCardWidthMm: number;         // 35..100
  customCardHeightMm: number;        // 50..145
  sleeveType: SleeveType;
  cardCount: number;                 // 20..120
  wallThicknessMm: number;           // 1.8..4.0
  clearanceMm: number;               // 0.12..0.40
  // Deck box
  includeSlidingLid: boolean;
  includeDiceCompartment: boolean;
  deckLabel: string;                 // max 14 chars
  // Draw / discard tray
  wellCount: 1 | 2;
  tiltAngleDeg: number;              // 6..15
  // Token tray
  trayCols: number;                  // 1..3
  trayRows: number;                  // 1..2
  cellWidthMm: number;               // 35..85
  cellDepthMm: number;               // 35..85
  trayHeightMm: number;              // 18..45
  stackableRim: boolean;
  // Dice tower
  maxDiceSizeMm: number;             // 14..26
  baffleCount: 2 | 3;
  towerHeightMm: number;             // 110..210
  catchTrayLengthMm: number;         // 65..120
  // Colors
  bodyColorHex: string;
  accentColorHex: string;
}

export interface TabletopMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  cavityWidthMm: number;
  cavityStackMm: number;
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
  1. `deck_box` (`standard_tcg`, `double_sleeved`, `cardCount: 100`, `includeSlidingLid: true`, `deckLabel: 'COMMANDER'`) computes `cavityWidthMm >= 68.5`, `cavityStackMm >= 74`, exports Box + Sliding Lid + Label as separate grounded `.3MF` objects with zero `NaN` vertices.
  2. `draw_discard_tray` (`wellCount: 2`, `standard_euro`, `single_sleeved`, `tiltAngleDeg: 10`) produces dual tilted pockets with front draw notches and valid signed volume.
  3. `token_tray` (`trayCols: 2`, `trayRows: 2`, `stackableRim: true`) generates 4 scooped compartments grounded cleanly at `Z = 0`.
  4. `dice_tower` (`maxDiceSizeMm: 22`, `baffleCount: 3`) enforces internal passage width `>= 52mm` and `45°` baffle angles without overhang violations.
