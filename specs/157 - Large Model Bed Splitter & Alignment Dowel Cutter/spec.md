# Large Model Bed Splitter & Alignment Dowel Cutter

# Technical Specification & Architecture Blueprint

> **Spec Number**: 157  
> **Slug**: `stl-bed-splitter`  
> **Category**: `3d`  
> **Inspired By**: PrusaSlicer / OrcaSlicer Planar Cut with Dowel Connectors & Oversized Model Tiling  
> **Target SEO Keyword**: `split large stl file for small 3d printer with alignment dowel pins online private`  
> **Route**: `/tools/stl-bed-splitter`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Computational Geometry Engineer and Angular Architect. Build a 100% client-side 3D file processing utility for PrivKnife called "Large Model Bed Splitter & Alignment Dowel Cutter".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. Users drop proprietary CAD exports, cosplay props, terrain tiles, or paid `.stl` / `.3mf` / `.obj` models directly into browser memory — meshes never leave the device.
2. Core Technologies: Already-installed `three` (`^0.186.1`, including `STLLoader`, `OBJLoader`), `three-bvh-csg` (`^0.0.18`), `jszip` (`^3.10.2`) for `.3mf` ingestion + multi-plate `.zip` packaging, and PrivKnife's shared pure-TS binary `.STL` / multi-object `.3MF` serializers (`src/app/tools/3d/shared/mesh-export.ts`).
3. Thread Safety & Memory Hygiene (Directives 3 & 4): Heavy mesh parsing, planar CSG boolean slicing, and connector socket subtraction MUST execute inside a dedicated Web Worker (`worker.ts`) with transferable typed arrays and deterministic progress updates. Dispose every imported and sliced `BufferGeometry`, `Material`, and `WebGLRenderer` in `ngOnDestroy()`, and revoke every download `ObjectURL`.
4. Safeguards for Large Meshes: Warn clearly above 50 MB or 500,000 triangles, offer an optional preview-decimation mode for smooth 60 FPS orbiting, and enforce strict triangle/memory limits so tabs never crash.
5. Export Deliverables: Export split parts individually as `.stl`, bundled as a plate-organized `.zip` (including separate `dowel_pins.stl` when external pins are selected), OR as a single multi-object `.3mf` with each cut piece clearly named (`part_1_x0_y0`, `part_2_x1_y0`, `alignment_dowels`) and color-coded.

KEY FEATURES & USER INTERACTION:
- Local 3D File Ingestion (`<app-dropzone>`):
  - Accepts `.stl` (ASCII & Binary), `.3mf` (multi-object unpacked via `JSZip`), and `.obj`.
  - Includes 3 built-in parametric sample meshes (Oversized Cosplay Sword Guard `360×120×35mm`, Large Storage Tray `310×240×55mm`, Tall Architectural Column `95×95×320mm`) so users can test immediately without uploading a file.
- Three Splitting Modes:
  1. **Single Planar Cut (`single_plane`)**: Interactive X, Y, or Z cut plane slider (in mm or % of bounding box) with live translucent cutting plane preview in WebGL2.
  2. **Auto-Fit Printer Bed Grid (`auto_bed_grid`)**: Select target build volume (`180×180×180` A1 Mini, `220×220×250` Ender 3, `256×256×256` Bambu P1S/X1C, `300×300×300` Voron, or Custom) and automatically compute minimum X/Y/Z tile splits so every resulting piece fits within the build plate margin.
  3. **Custom Multi-Slice Grid (`custom_grid`)**: Explicit `splitsX (1–4) × splitsY (1–4) × splitsZ (1–3)` uniform grid slicer.
- Three Alignment Connector Systems (with Printer Clearance Tolerance `0.10–0.50mm`):
  1. **None (Flat Glue Seam)**: Clean watertight planar cut faces.
  2. **External Cylindrical / Octagonal Alignment Dowels**: Automatically detects cross-section area on each cut face, places 2–4 balanced blind sockets (`depth = 6–15mm`, `diameter = 4–10mm`) avoiding thin walls, and generates a companion plate of chamfered printable dowel pins shrunk by `clearanceMm` (`octagonal` flat-print option avoids supports!).
  3. **Integrated Dovetail Key Joint**: Cuts a trapezoidal interlocking male/female dovetail key across planar seams with `clearanceMm` offset for glue-free mechanical registration.
- Interactive Exploded-View Preview: Slider (`0–40mm`) separates sliced pieces in the WebGL2 viewport so users can visually inspect internal dowel sockets, dovetail keys, and cut seams before exporting.
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Makers with compact printers (`180×180mm` Bambu A1 Mini, `220×220mm` Ender 3) constantly hit models that exceed their build volume—cosplay armor, organizers, enclosures, architectural prints, and paid commercial `.STL` files. Online STL splitters force users to upload private or licensed CAD meshes to remote servers, often lack alignment pins, and break manifoldness. **Large Model Bed Splitter & Alignment Dowel Cutter** cuts `.STL`, `.3MF`, and `.OBJ` meshes completely offline inside a Web Worker, places tolerance-calibrated alignment dowels or dovetail joints automatically, verifies every cut piece fits the chosen printer bed, and packages ready-to-slice `.STL`, `.3MF`, or plate `.ZIP` outputs.

### Elevator Pitch
> "Split oversized `.STL`, `.3MF`, and `.OBJ` models to fit any 3D printer bed with automatic alignment dowel sockets, printable pins, or dovetail joints — 100% privately in your browser."

### Core Value Drivers
1. **True Zero-Upload 3D File Processing**: Paid STLs, NDA prototypes, and personal scans stay strictly in browser RAM.
2. **Tolerance-Calibrated Registration**: Pairs directly with PrivKnife's Calibration Suite (`calibration-tolerance-suite`) via explicit `clearanceMm` (`0.10–0.50mm`) so dowels and dovetails assemble cleanly off the build plate.
3. **One-Click Auto-Bed Tiling**: Calculates the minimum X/Y/Z split grid for any target printer volume and displays an exploded-view preview with per-part dimensions.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 7.5 / 10 (High — Arbitrary mesh ingestion, manifold validation, CSG half-space clipping, cross-section centroid placement for dowels, and worker memory control)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| `.STL` / `.OBJ` Mesh Parsing | `three` (`STLLoader`, `OBJLoader`) | Yes (`^0.186.1`) | 100% In-Browser |
| `.3MF` Mesh Ingestion & Plate `.ZIP` Export | `jszip` + pure-TS 3MF XML parser | Yes (`^3.10.2`) | 100% In-Browser |
| Half-Space Slicing & Dowel/Dovetail Booleans | `three-bvh-csg` (`^0.0.18`) | Yes (`^0.0.18`) | 100% In-Browser |
| WebGL2 Exploded Preview & Cut Plane Gizmo | `three` (`OrbitControls`) | Yes (`^0.186.1`) | 100% In-Browser |
| Binary `.STL` & Multi-Object `.3MF` Export | Shared `src/app/tools/3d/shared/mesh-export.ts` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Non-Manifold or Open-Shell Input Meshes Failing CSG**: Some downloaded STLs have duplicate vertices or unindexed triangle soup that causes `three-bvh-csg` artifacts.
  - *Mitigation*: Run `weldPositions()` (shared `mesh.ts`) and verify finite bounds + closed triangle count before boolean evaluation; if an imported mesh has open boundary edges, display a clear non-manifold advisory badge and gracefully handle empty/degenerate boolean slices without crashing.
- **Dowel Sockets Punching Through Thin Walls**: Placing a `Ø6mm` pin blindly at the bounding-box center can pierce hollow shells or thin walls.
  - *Mitigation*: Compute the 2D cut-plane intersection footprint (sampled raycast / cut-plane polygon bounds), inset candidate pin centers by `pinDiameter * 0.75 + 1.2mm` from outer edges, clamp `pinDepthMm` to `<= 0.35 * localPartThickness`, and skip pins on faces whose valid cross-section is too small (reporting placed pin count in metrics).
- **Round Dowels Requiring Supports vs. Flat-Printed Pins**: Standing tall narrow cylinders upright risks bed detachment; lying round cylinders flat creates stair-stepping.
  - *Mitigation*: Offer `octagonal` (45° chamfered flat-print, zero-support!) alongside `cylindrical` dowels, always laid flat at `Z = 0` with `0.5mm` entry chamfers on both ends.
- **Worker Memory & Main-Thread Freeze on Dense Meshes**:
  - *Mitigation*: Enforce file-size warning (`> 25 MB`) and hard cap (`100 MB` / `750k` triangles), run all parsing & CSG inside `worker.ts`, transfer `Float32Array`/`Uint32Array` buffers without copying, and immediately `.dispose()` intermediate CSG brushes after each cut.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`stl-bed-splitter`) | Cloud STL Splitters (LuBan / Web Tools) | Desktop Slicers (PrusaSlicer / OrcaSlicer) |
|---|---|---|---|
| **Privacy / Local Execution** | **100% In-Browser, Zero Uploads** | Uploads private STLs to server | Local desktop install required |
| **Auto Printer-Bed Grid Tiling** | **Instant `X×Y×Z` Bed Fit Solver** | Paid / limited | Manual single-plane cuts only |
| **Dowels & Dovetails with Tolerance** | **Automatic Socket + Flat Pin Plate** | Paid tier | Manual per-cut placement |
| **Multi-Part `.3MF` + `.ZIP` Export** | **Free, Watermark-Free** | Paywalled / watermarked | Local desktop install |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. Mesh Ingestion & Normalization (`parseInputMesh`)
- Accept `.stl` (binary/ASCII), `.3mf` (decompress `3D/3dmodel.model` via `JSZip`, parse `<vertex>`/`<triangle>` and `<item transform="...">`), and `.obj` (strip non-position attributes, triangulate quads).
- Normalize imported mesh: center XY around `(0, 0)`, seat bottom strictly at `Z = 0`, apply optional uniform scale (`mm` or `inch × 25.4`), and compute original bounding box `(origW, origD, origH)` + triangle count.

### 5.2. Half-Space Planar Slicing (`splitMeshAlongPlanes`)
- Construct oversized axis-aligned half-space cutting boxes (`extent = maxDim * 2 + 20mm`) around each cut plane coordinate `p` along X, Y, or Z.
- For each cell `[x0, x1] × [y0, y1] × [z0, z1]`, intersect the source mesh with the cell's bounding box via `three-bvh-csg` (`INTERSECTION`), discarding empty cells (`triangleCount === 0`).
- Auto-bed mode calculates `splitsX = Math.max(1, Math.ceil(origW / usableBedX))`, `splitsY = Math.max(1, Math.ceil(origD / usableBedY))`, `splitsZ = Math.max(1, Math.ceil(origH / usableBedZ))` where `usableBed = bedDim - 2 * bedMarginMm`, capped at `4 × 4 × 3 = 48` parts (with advisory warning if exceeded).

### 5.3. Alignment Connector Synthesis (`applyConnectors`)
- **External Dowels (`dowels`)**: For every shared internal cut face between adjacent cells `A` and `B`, determine `1–4` valid anchor points on the seam plane (spaced cleanly within the cut cross-section). Subtract blind cylindrical/octagonal sockets (`radius = dowelDiameterMm / 2 + clearanceMm / 2`, `depth = dowelDepthMm + 0.6mm` glue relief) from both `A` and `B`. Generate `totalPinCount` matching chamfered pins (`length = dowelDepthMm * 2 - 0.8mm`, `radius = dowelDiameterMm / 2`) tiled neatly on a separate bed plate at `Z = 0`.
- **Integrated Dovetail Key (`dovetail`)**: On each shared planar seam, add a trapezoidal male dovetail tenon (`baseWidth = dovetailWidthMm`, `flareAngle = 15°`, `depth = dovetailDepthMm`) onto cell `A` (`ADDITION`) and subtract an expanded female mortise (`+clearanceMm` XY tolerance) from cell `B` (`SUBTRACTION`).

### 5.4. Auto-Reorientation & Export Packaging
- Optionally lay each sliced piece flat onto `Z = 0` (`autoGroundParts: true`) before export.
- Export formats:
  - **Multi-Object `.3MF`**: Each piece + dowel pin set as distinct named `<object>` entries with distinct pastel/high-contrast colors for instant visual identification in Bambu Studio / PrusaSlicer / OrcaSlicer.
  - **Plate `.ZIP` Archive**: Individual binary `.stl` per part (`part_01_x1_y1.stl`, …, `alignment_dowels.stl`) + `manifest.txt` listing part dimensions and assembly grid coordinates.
  - **Single Combined `.STL`**: Merged binary STL of exploded or laid-out parts for quick import.

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.stlBedSplitter.*` in `en-tools/stlBedSplitter.ts` (lazy-loaded) + `es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`.
- **Layout**: `.l-columns--2` desktop (`c-bed-splitter`), viewport-first on mobile (`<= 767px`) with `0px` horizontal overflow across all 5 viewports (`390`, `768`, `1024`, `1440`, `2560`).
- **Controls**:
  1. Local `<app-dropzone>` (`.stl`, `.3mf`, `.obj`) + 3 one-click Sample Model buttons.
  2. Split Mode selector (`Single Plane`, `Auto-Fit Printer Bed`, `Custom Grid`), bed size preset selector (`180`, `220`, `256`, `300`, `Custom`), and cut sliders.
  3. Connector selector (`None`, `Alignment Dowels`, `Dovetail Key`), dowel profile (`Octagonal Flat-Print` / `Round`), diameter/depth, and clearance tolerance (`0.10–0.50mm`).
  4. Interactive WebGL2 viewport with translucent cut-plane overlays, Exploded View slider (`0–40mm`), Wireframe toggle, Reset View, and per-part fit badges (`Fits Bed` vs `Exceeds Bed`).
  5. Export bar: Download Multi-Object `.3MF`, Download Parts `.ZIP`, Download Combined `.STL`.

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["Drop .STL / .3MF / .OBJ or Select Built-In Sample"] --> B["Web Worker (worker.ts): Parse + Weld + Ground Z=0"]
    B --> C["Split Plane Solver (Single / Auto-Bed / Custom Grid)"]
    C --> D["three-bvh-csg Cell Intersections"]
    D --> E["Cross-Section Anchor Solver + Dowel / Dovetail CSG"]
    E --> F["Transferable Preview Buffers + Per-Part Fit Metrics"]
    F --> G["WebGL2 Viewport (Exploded View + Cut-Plane Gizmos)"]
    E --> H["Multi-Object .3MF / Plate .ZIP / Binary .STL Export"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type SplitMode = 'single_plane' | 'auto_bed_grid' | 'custom_grid';
export type CutAxis = 'x' | 'y' | 'z';
export type ConnectorType = 'none' | 'dowels' | 'dovetail';
export type DowelProfile = 'octagonal' | 'cylindrical';
export type SampleMeshId = 'sword_guard' | 'large_tray' | 'tall_column';

export interface BedSplitterOptions {
  mode: SplitMode;
  inputUnits: 'mm' | 'in';
  // Single plane
  cutAxis: CutAxis;
  cutPositionRatio: number;        // 0.15..0.85
  // Auto-fit bed
  bedWidthMm: number;              // 120..400
  bedDepthMm: number;              // 120..400
  bedHeightMm: number;             // 120..450
  bedMarginMm: number;             // 5..25
  // Custom grid
  splitsX: number;                 // 1..4
  splitsY: number;                 // 1..4
  splitsZ: number;                 // 1..3
  // Connectors
  connectorType: ConnectorType;
  dowelProfile: DowelProfile;
  dowelDiameterMm: number;         // 3..12
  dowelDepthMm: number;            // 4..18
  dowelCountPerSeam: number;       // 1..4
  dovetailWidthMm: number;         // 8..24
  dovetailDepthMm: number;         // 4..14
  clearanceMm: number;             // 0.10..0.50
  // Preview & export
  explodedGapMm: number;           // 0..40
  autoGroundParts: boolean;
}

export interface SplitPartSummary {
  id: string;
  name: string;
  gridCoord: [number, number, number];
  widthMm: number;
  depthMm: number;
  heightMm: number;
  triangleCount: number;
  fitsTargetBed: boolean;
}

export interface BedSplitterMetrics {
  originalWidthMm: number;
  originalDepthMm: number;
  originalHeightMm: number;
  originalTriangles: number;
  partCount: number;
  dowelPinCount: number;
  allPartsFitBed: boolean;
  totalEstimatedWeightG: number;
  parts: SplitPartSummary[];
  hasNonManifoldWarning: boolean;
}
```

---

## 9. Security, Memory Hygiene & Functional Test Vectors

- **Directives 1–5**: Zero network calls (`fetch`/`XMLHttpRequest` forbidden); XML/3MF parsing uses safe non-evaluating parsing (no `innerHTML` / `eval`); Web Worker terminated on supersession and `ngOnDestroy()`; full Three.js `.dispose()` + paired `URL.revokeObjectURL()`.
- **Functional Test Vectors**:
  1. `auto_bed_grid` on `sword_guard` (`360×120×35mm`) with `180×180×180` bed (`10mm` margin → `160mm` usable) computes `splitsX === 3, splitsY === 1, splitsZ === 1`, produces `3` non-empty parts with `allPartsFitBed === true` and zero `NaN` vertices.
  2. `single_plane` (`cutAxis: 'x'`, `cutPositionRatio: 0.5`) with `connectorType: 'dowels'` (`dowelCountPerSeam: 2`, `clearanceMm: 0.25`) produces `2` socketed body parts plus `2` flat-grounded chamfered dowel pins (`dowelPinCount === 2`) whose radius is strictly smaller than the socket radius by `clearanceMm / 2`.
  3. `single_plane` with `connectorType: 'dovetail'` produces `2` interlocking parts with non-zero triangle increase at the seam and valid binary `.STL` + multi-object `.3MF` + `.ZIP` outputs.
  4. Round-trip ingestion parses a binary `.STL`, ASCII `.STL`, `.3MF`, and `.OBJ` buffer cleanly and rejects corrupt/empty files with a structured localized error code.
