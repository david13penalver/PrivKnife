# Multiboard Tile, Snap & Custom Accessory Generator

# Technical Specification & Architecture Blueprint

> **Spec Number**: 161  
> **Slug**: `multiboard-maker`  
> **Category**: `3d`  
> **Inspired By**: Multiboard (`25mm` Grid) Modular Wall Organization Ecosystem  
> **Target SEO Keyword**: `parametric multiboard tile snap hook bin generator 3d print stl 3mf`  
> **Route**: `/tools/multiboard-maker`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Modular Fabrication Engineer and Angular Architect. Build a 100% client-side 3D parametric generator for PrivKnife called "Multiboard Tile, Snap & Custom Accessory Generator".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. All `25mm` pitch Multiboard-compatible wall tiles, snap inserts, hooks, and hanging bins compile strictly inside a local Web Worker.
2. Core Technologies: PrivKnife's shared `MeshWorkshop` + `MeshViewport` + `makeWorkshopHandler` (`src/app/tools/3d/shared/`), `three` (`^0.186.1`), `three-bvh-csg` (`^0.0.18`), `extrude()` (`shared/mesh.ts`), `strokeLabel()` (`shared/stroke-label.ts`), and pure-TS binary `.STL` / multi-object `.3MF` serializers.
3. Dimensional Compatibility (`25mm` Grid Standard):
   - Core grid pitch strictly locked to `25.0mm` center-to-center (octagonal/hex-grid hybrid tile `6.4mm` thick with alternating large octagonal sockets `22.5mm` across-flats for push-fit/threaded snaps and small `6.1mm` interstitial peg holes at half-pitch offsets `(12.5, 12.5mm)`).
   - Parametric printer clearance (`0.10–0.40mm`) tunes snap press-fit tightness without altering the `25.0mm` grid pitch!
4. Support-Free Fabrication: Tiles print flat on the bed; hooks and bins use `45°` gusseted backplates or print-sideways orientation so zero supports are needed.
5. Export Deliverables: Watertight binary `.STL` and multi-object `.3MF` (including batch snap plates and optional dual-color embossed bin labels).

KEY FEATURES & USER INTERACTION:
- Four Multiboard Fabrication Modes:
  1. **Custom Wall Tile (`tile_grid`)**: Configure exact `cols (2..12) × rows (2..12)` on the `25.0mm` grid (`50×50mm` up to `300×300mm`), edge border style (`core_all_open`, `side_edge`, `corner_edge`, `full_frame`), optional integrated corner standoff offset spacers (`6.25mm` rear clearance for screw mounting), and live bed-size warning!
  2. **Push-Fit & Weight-Bearing Snap Plate (`snap_insert`)**: Generate single or batch plates (`1–12`) of octagonal push-fit snaps (`22.5mm` nominal - clearance) with selectable centers: blank cap, M3/M4/M5 captive hex-nut socket, countersunk wood-screw mount, neodymium magnet pocket (`6–15mm`), or dual-side tile connector snap!
  3. **Custom Hook, Peg & Tool Loop (`hook_peg`)**: Multi-span (`1–4` grid units wide) Multiboard backplate with locking octagonal snap lugs, carrying configurable J-hooks, straight/angled utility pegs, circular tool rings (caliper, pliers, tape roll, aerosol can), or dual-prong hangers.
  4. **Hanging Parts Bin & Shelf Tray (`hanging_bin`)**: Exact internal `widthUnits (2..8) × depthMm (35..120) × heightMm (30..120)` wall-mounted bin or shallow shelf with `25mm`-pitched rear Multiboard mounting snaps, optional scooped front finger cutout, internal dividers (`1–4`), and front dual-color label ledge!
- Completes PrivKnife's "Big 4" Wall/Drawer Systems alongside Gridfinity (`gridfinity-bin-generator`), IKEA Skådis (`skadis-pegboard-maker`), and Honeycomb Storage Wall (`hsw-insert-adapter`).
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

**Multiboard** (`25mm` pitch grid combining large octagonal snap/thread sockets with small interstitial peg holes) has surged into the top open-source 3D-printed wall organization system alongside Gridfinity, IKEA Skådis, and Honeycomb Storage Wall (all three of which PrivKnife already supports). Makers constantly need custom-sized tiles to fill odd wall gaps (`7×5`, `9×6`), calibrated snap adapters for specific magnets or metric nuts, and exact-width hooks/bins—without paying for generator subscriptions or wrestling with raw CAD files. **Multiboard Tile, Snap & Custom Accessory Generator** puts the entire `25mm` Multiboard ecosystem directly in PrivKnife's zero-backend 3D workshop.

### Elevator Pitch
> "Generate `25mm`-pitch Multiboard wall tiles, calibrated snap inserts (captive nuts, magnets, connectors), custom tool hooks, and hanging bins as `.STL` and `.3MF`."

### Core Value Drivers
1. **Completes PrivKnife's Modular Storage Suite**: Users can mix and match Gridfinity, Skådis, HSW, and Multiboard from one unified offline app.
2. **Exact `25.0mm` Pitch + Tunable Snap Tolerance**: Separates rigid ecosystem pitch from printer-specific snap interference (`clearanceMm: 0.10–0.40mm`).
3. **Zero-Support Batch Printing**: Tiles, batch snap plates (`1–12`), and gusseted hooks/bins export cleanly ready for any FDM slicer.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 5.5 / 10 (Moderate — Precision `25mm` octagonal/interstitial hole lattice CSG, compliant snap retention ribs, and multi-span accessory backplates)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| `25mm` Octagonal Lattice Tile Builder | `THREE.Shape` with exact hole paths + `extrude()` | Yes (`^0.186.1`) | 100% In-Browser |
| Snap Captive-Nut / Magnet / Hook Backplates | `three-bvh-csg` (`^0.0.18`) | Yes | 100% In-Browser |
| Bin Labels & Multi-Object `.3MF` / `.STL` | Shared `strokeLabel()` + `mesh-export.ts` | Yes | 100% In-Browser |
| UI & Worker Harness | Shared `MeshWorkshop` + `makeWorkshopHandler` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Fast Tile Generation Without Slow Boolean Loops**: Subtracting `12 × 12 = 144` octagonal holes + `121` interstitial peg holes via repeated CSG `SUBTRACTION` would take several seconds per tweak.
  - *Mitigation*: Build the entire tile as a single 2D `THREE.Shape` with exact `Path` cutouts for every octagonal socket (`22.5mm` across-flats) and interstitial circle (`Ø6.1mm`), then extrude once (`depth = 6.4mm`)! That computes even a `12×12` (`300×300mm`) tile in `< 60ms` with guaranteed manifold walls!
- **Snap Retention Gripping Without Breaking Tabs**: Plain smooth octagons slip out of vertical wall tiles under load.
  - *Mitigation*: Add chamfered `0.35mm` retention detent ridges on 4 opposing faces of the `6.4mm`-deep snap body plus a `1.2mm` front stop flange and slight relief kerfs so snaps click firmly into place in both PLA and PETG.
- **Heavy Hanging Bins Pulling Out of Single Snaps**: Wide bins (`>= 4` grid units) torque downward.
  - *Mitigation*: Automatically place dual/triple `25mm`-pitched upper snap lugs plus lower anti-rotation standoff feet resting flush against the tile face.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`multiboard-maker`) | Paid / Subscription Tile Generators | Static STL Packs |
|---|---|---|---|
| **Custom `N×M` Tiles + Custom Bins/Hooks** | **100% Free, Offline, Instant Preview** | Paywalled or cloud-queued | Fixed presets only |
| **Clearance-Tuned Snaps (Nuts/Magnets)** | **Caliper Tolerance Slider (`0.10–0.40mm`)** | Fixed tolerance | Fixed tolerance |
| **Dual-Color `.3MF` Labels on Bins** | **Native 2-Object `.3MF`** | Monochrome STL | Monochrome STL |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. Constants & Grid Specification
- `GRID_PITCH_MM = 25.0`, `TILE_THICKNESS_MM = 6.4`, `OCTAGON_AF_MM = 22.5`, `SMALL_HOLE_DIAMETER_MM = 6.1`, `SNAP_DEPTH_MM = 6.4`.

### 5.2. Four Modes
- **`tile_grid`**: Outer frame polygon `(cols * 25) × (rows * 25)` mm (adding solid border rim on chosen edges), punching `cols × rows` centered octagons and `(cols - 1) × (rows - 1)` interstitial small peg holes, plus optional `6.25mm` rear corner mounting standoffs.
- **`snap_insert`**: Octagonal snap body (`af = OCTAGON_AF_MM - clearanceMm`) with front stop flange and detent ridges; center feature selects `blank`, `hex_nut` (`M3`/`M4`/`M5` DIN 934 pocket), `screw_countersink`, `magnet` (`diameter + clearance`), or `tile_connector` (dual-wide flush bridge snap). Supports `copyCount (1..12)` batch plate tiling.
- **`hook_peg`**: `spanUnits (1..4)` backplate with `25mm`-spaced snap lugs carrying selectable `j_hook`, `angled_peg`, `tool_ring` (caliper `ringDiameterMm: 12..85mm`), or `dual_prong` (`prongSpacingMm: 14..50mm`) with `45°` support-free reinforcing gusset.
- **`hanging_bin`**: Open-top container (`width = widthUnits * 25 - 1mm`, `depthMm`, `heightMm`, `wallThicknessMm: 2.0..3.6mm`) with optional front finger scoop (`45°` chamfer), `dividerCount (0..3)`, rear `25mm`-spaced upper snap lugs + lower stabilizing pads, and front embossed dual-color label strip (`binLabel`).

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.multiboardMaker.*` in `en-tools/multiboardMaker.ts` + all 7 non-English locales.
- **Layout**: Powered by shared `<app-mesh-workshop>` with 4 presets (`8×8 Core Wall Tile (200×200mm)`, `M4 Captive-Nut Snaps (6-Pack)`, `Pliers / Caliper Tool Ring`, `4U Scooped Parts Bin`).

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["MeshWorkshop Signals (Mode, Grid Units, Clearance, Feature Params)"] --> B["Web Worker (makeWorkshopHandler)"]
    B --> C["validateMultiboardOptions() + 25mm Grid Solver"]
    C --> D["Single-Pass 2D Shape+Holes Extrusion / Snap-Accessory CSG"]
    D --> E["Metrics (Grid Footprint, Hole/Snap Count, Weight, Time)"]
    E --> F["Transferable Preview Buffers → MeshViewport"]
    E --> G["Binary .STL / Multi-Object .3MF Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type MultiboardMode = 'tile_grid' | 'snap_insert' | 'hook_peg' | 'hanging_bin';
export type TileBorderStyle = 'core_open' | 'side_edge' | 'corner_edge' | 'full_frame';
export type SnapCenterType = 'blank' | 'hex_nut_m3' | 'hex_nut_m4' | 'hex_nut_m5' | 'screw_countersink' | 'magnet' | 'tile_connector';
export type HookAccessoryStyle = 'j_hook' | 'angled_peg' | 'tool_ring' | 'dual_prong';

export interface MultiboardOptions {
  mode: MultiboardMode;
  clearanceMm: number;               // 0.10..0.40
  // Tile grid
  tileCols: number;                  // 2..12
  tileRows: number;                  // 2..12
  borderStyle: TileBorderStyle;
  includeCornerStandoffs: boolean;
  // Snap insert
  snapCenter: SnapCenterType;
  magnetDiameterMm: number;          // 6..15
  magnetThicknessMm: number;         // 1.5..4.0
  copyCount: number;                 // 1..12
  // Hook / peg
  spanUnits: number;                 // 1..4
  hookStyle: HookAccessoryStyle;
  hookReachMm: number;               // 15..90
  ringDiameterMm: number;            // 12..85
  // Hanging bin
  binWidthUnits: number;             // 2..8
  binDepthMm: number;                // 35..120
  binHeightMm: number;               // 30..120
  binDividers: number;               // 0..3
  binFrontScoop: boolean;
  binLabel: string;                  // max 14 chars
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export interface MultiboardMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  gridCellCount: number;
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
  1. `tile_grid` (`8×8`, `core_open`) emits exact `200×200×6.4mm` (`±0.2mm`) watertight mesh with `gridCellCount === 64`, `Z_min === 0`, and zero `NaN` vertices in `< 150ms`.
  2. `snap_insert` (`hex_nut_m4`, `clearanceMm: 0.20`, `copyCount: 6`) emits 6 non-overlapping `.3MF` snap objects with across-flats `22.3mm` (`22.5 - 0.20`) and subtracted DIN 934 M4 hex pockets.
  3. `hook_peg` (`spanUnits: 2`, `tool_ring`, `ringDiameterMm: 45`) spaces snap lugs at exact `25.0mm` center-to-center pitch.
  4. `hanging_bin` (`binWidthUnits: 4`, `binDividers: 2`, `binLabel: 'M3 BOLTS'`) produces watertight bin + raised dual-color label as 2 `.3MF` objects.
