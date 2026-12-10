# SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker

# Technical Specification & Architecture Blueprint

> **Spec Number**: 158  
> **Slug**: `svg-to-3d-extruder`  
> **Category**: `3d`  
> **Inspired By**: Bambu Lab MakerWorld Sign/Keychain Studio & Local Multi-Color SVG-to-3MF Extruders  
> **Target SEO Keyword**: `convert svg logo to 3d printable multicolor 3mf keychain badge stl private`  
> **Route**: `/tools/svg-to-3d-extruder`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Computational Geometry Engineer and Angular Architect. Build a 100% client-side 3D vector-to-mesh studio for PrivKnife called "SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. Company logos, club emblems, wedding monograms, and custom vector artwork stay strictly inside browser memory.
2. Core Technologies: Already-installed `three` (`^0.186.1`, including `SVGLoader`), `dompurify` (`3.4.16`) for strict SVG sanitization before parsing/previewing, `three-bvh-csg` (`^0.0.18`) for clean base cutouts & magnet/keyring bores, `jszip` (`^3.10.2`), and PrivKnife's shared pure-TS `.STL` / multi-material `.3MF` serializers (`src/app/tools/3d/shared/mesh-export.ts`).
3. Thread Safety & Memory Hygiene (Directives 3 & 4): Heavy SVG triangulation, multi-layer extrusion, and CSG backing unions/subtractions run in a dedicated Web Worker (`worker.ts`) with transferable buffers. Dispose all `BufferGeometry`, `Material`, and `WebGLRenderer` resources in `ngOnDestroy()`, and revoke every download `ObjectURL`.
4. Security Guardrails: Sanitize every uploaded `.svg` string with `DOMPurify` (stripping `<script>`, `foreignObject`, `on*` handlers, and external `<image href="http...">` references) before any DOM preview or geometry extraction.
5. Export Deliverables: Multi-material `.3MF` where each detected SVG color group + backing plate is exported as an independent named `<object>` assigned to its matching `<basematerials>` filament color (plug-and-play for Bambu AMS, Prusa MMU, and filament-swap pauses!), plus single-color `.STL`.

KEY FEATURES & USER INTERACTION:
- Vector Input & Built-In Presets:
  - Drag-and-drop `.svg` file upload (`<app-dropzone>`) OR paste raw SVG markup.
  - 4 built-in vector starter templates (Maker Shield Logo, Coffee Roaster Emblem, Minimal Mountain Badge, Geometric Paw Charm) for instant zero-friction preview.
- Per-Color Layer Stack Editor (Up to 8 Color Groups):
  - Automatically extracts distinct SVG fill/stroke colors from parsed paths (merging near-identical hex colors via configurable tolerance).
  - For each color layer, users can toggle visibility, pick a filament color hex, choose **Embossed (Raised)**, **Flush Inlay (Face-Down Multi-Color)**, or **Debossed (Recessed)**, and set independent extrusion height (`0.4–12mm`) or layer-swap Z offset.
- Four Fabrication Modes:
  1. **Multi-Color Keychain / Luggage Tag (`keychain`)**: Auto-generated offset silhouette or pill/circle/shield backing plate (`2.0–5.0mm`) with reinforced corner/top keyring eyelet (`holeDiameter 3.5–6.0mm`).
  2. **Wall / Desk Badge & Fridge Magnet (`magnet_badge`)**: Clean bevel-rimmed plaque with recessed rear neodymium magnet pockets (`6×2`, `8×2`, `10×2`, `10×3`, `12×3mm` + clearance) or keyhole wall hanger slot.
  3. **Face-Down Smooth Inlay Coaster / Medallion (`flush_inlay`)**: Places colored artwork flush (`0.6mm` deep, 3 layers at `0.2mm`) on the `Z = 0` build-plate face for glass-smooth textured PEI multi-color prints!
  4. **Free-Standing Extruded Logo / Wall Letters (`freestanding_logo`)**: Extrudes SVG shapes directly without a backing plate (`4–25mm` depth) with optional base bar connecting disconnected islands.
- Printability Intelligence: Automatically flags ultra-thin SVG strokes (`< nozzleDiameterMm * 1.1`), shows total filament swap count (or AMS slots needed), bounding dimensions (`mm`), weight (`g`), and estimated print time.
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Turning a 2D `.svg` logo into a clean, multi-color `.3mf` keychain, fridge magnet, coaster, or desk sign normally requires manually importing SVGs into Fusion 360/Blender, repairing overlapping contours, splitting bodies by color, creating an offset backing plate, and cutting magnet or keyring holes. Online converters upload proprietary brand logos to external servers and produce flat monochrome STLs. **SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker** parses sanitized SVGs locally, groups shapes by color, lets users configure embossed/flush-inlay/debossed Z-heights per color, adds precision keyring eyes or neodymium magnet pockets, and exports AMS/MMU-ready multi-material `.3MF` and `.STL` files in seconds.

### Elevator Pitch
> "Turn any `.SVG` logo or vector artwork into multi-color `.3MF` keychains, fridge magnets, flush-inlay coasters, and freestanding 3D signs — 100% in your browser."

### Core Value Drivers
1. **True Multi-Color `.3MF` Output**: Maps each SVG color group to a separate `.3MF` `<object>` and `<basematerials>` filament entry—ready for Bambu AMS, Prusa MMU, or manual Z-height color swaps.
2. **Face-Down Flush Inlay Mode**: Automatically mirrors and seats colored artwork flush at `Z = 0` (`0.6mm` deep) so textured PEI sheets produce professional, zero-seam badges and coasters.
3. **Zero Brand-Asset Exposure**: Unreleased logos, client artwork, and personal monograms never leave the local browser tab.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 6.5 / 10 (Moderate-High — Robust SVG path/hole winding parsing, color clustering, flush-inlay boolean subtraction, and thin-feature detection)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| SVG Sanitization | `dompurify` (`3.4.16`) | Yes | 100% In-Browser |
| SVG Path Extraction & Triangulation | `three` (`SVGLoader`, `ShapeUtils`, `ExtrudeGeometry`) | Yes (`^0.186.1`) | 100% In-Browser |
| Flush Inlay / Magnet Pocket / Eyelet CSG | `three-bvh-csg` (`^0.0.18`) | Yes (`^0.0.18`) | 100% In-Browser |
| Multi-Material `.3MF` & Binary `.STL` | Shared `src/app/tools/3d/shared/mesh-export.ts` + `jszip` | Yes (`^3.10.2`) | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **SVG Coordinate Systems (Y-Down vs. 3D Y-Up) & Missing `viewBox`**: SVGs use Y-down pixel coordinates and may omit `viewBox` or use `<transform>` matrices.
  - *Mitigation*: Parse `SVGLoader` shapes using normalized `ShapePath` transforms, flip Y (`scale(1, -1)`), scale uniformly so the longest XY dimension matches `targetWidthMm` (`20–240mm`), and center cleanly around `(0, 0)`.
- **Self-Intersecting / Overlapping Coplanar Color Paths Causing Slicer Z-Fighting**: When a red inner logo overlaps a white background shape at identical Z heights, multi-color slicers reject overlapping volumes.
  - *Mitigation*: In `flush_inlay` mode, perform CSG subtraction of the artwork inlay volume (`Z = 0..inlayDepthMm`) from the backing body so parts share clean non-overlapping boundaries; in `embossed` mode, stack artwork strictly above `Z = baseThicknessMm` (with `0.05mm` overlap only when single-color `.STL` welding, and flush contact `Z = baseThicknessMm` for `.3MF` multi-object slicing).
- **SVG `<text>` Elements & Unconverted Strokes**: `SVGLoader` ignores raw `<text>` elements unless converted to paths and treats `<path stroke="...">` differently from `fill`.
  - *Mitigation*: Support stroked paths via `SVGLoader.pointsToStroke()`, detect `<text>` nodes during parse, and surface a clear, actionable advisory notice ("Text elements detected — convert text to outlines/paths in your vector editor, or add an optional engraved label").
- **XSS / SSRF Vectors in Untrusted `.SVG` Files**:
  - *Mitigation*: Strip scripts, event handlers, `<foreignObject>`, and remote `href`/`xlink:href` URLs via `DOMPurify` (`USE_PROFILES: { svg: true, svgFilters: false }`) prior to parsing; enforce strict `connect-src 'self' blob: data:` CSP.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`svg-to-3d-extruder`) | Online SVG-to-STL Converters | Cloud Maker Platforms (MakerWorld Sign Studio) |
|---|---|---|---|
| **Privacy / Account Required** | **100% Local, Zero Account** | Server upload | Account + cloud processing |
| **Per-Color Multi-Material `.3MF`** | **Up to 8 Independent Color Layers** | Monochrome STL only | Platform-locked |
| **Face-Down Flush Inlay Coasters** | **1-Click Automatic Mirror + CSG Recess** | Manual CAD needed | Limited |
| **Built-In Magnet Pockets & Keyring Loops** | **Parametric Caliper Dimensions** | None | Basic presets |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. SVG Sanitization & Color-Layer Grouping (`parseSvgLayers`)
- Sanitize input SVG string via `DOMPurify` (reject files `> 5 MB` or empty shapes).
- Extract `SVGLoader` paths (both filled shapes and `pointsToStroke()` stroked paths), convert to normalized `THREE.Shape[]`, and group by canonical uppercase hex color (merging colors within configurable Euclidean RGB distance `colorMergeThreshold` `0–40`, capped at `8` filament layers).
- Measure minimum stroke/feature span against `nozzleDiameterMm` to compute `thinFeatureWarning`.

### 5.2. Backing Plate & Hardware Feature Builder (`buildBackingGeometry`)
- **Backing shapes**: `rounded_rect`, `circle`, `stadium_pill`, `hexagon`, `shield`, or `auto_contour` (convex/padded silhouette margin `paddingMm: 2–15mm`), with optional top chamfer (`bevelMm: 0–1.5mm`).
- **Keychain mode (`keychain`)**: Adds reinforced boss ear (`outerRadius = holeDiameterMm / 2 + 2.8mm`) at `top_center` or `top_left` and subtracts through-hole (`holeDiameterMm: 3.5–6.0mm`).
- **Magnet / Wall Badge mode (`magnet_badge`)**: Subtracts `1` or `2` rear blind cylindrical pockets (`diameter = magnetDiameterMm + clearanceMm`, `depth = magnetThicknessMm + 0.25mm`) at `Z = 0` (ensuring `baseThicknessMm >= magnetThicknessMm + 1.0mm`), OR a rear keyhole slot (`8mm` entry / `4.5mm` neck).
- **Flush Inlay mode (`flush_inlay`)**: Mirrors artwork across X (so the `Z = 0` bed face reads correctly when flipped right-side-up!), extrudes each color layer from `Z = 0..inlayDepthMm` (`0.4–1.2mm`), and CSG-subtracts the combined inlay union from the base plate (`Z = 0..baseThicknessMm`).
- **Freestanding mode (`freestanding_logo`)**: Extrudes visible layers directly from `Z = 0..layerHeightMm` with an optional thin connecting pedestal bar (`barHeightMm`, `barDepthMm`) along the bottom edge.

### 5.3. Export & Printability Metrics
- Compute `widthMm`, `depthMm`, `heightMm`, `colorCount`, `layerSwapCount`, `triangleCount`, `estimatedWeightG`, `estimatedPrintTimeHours`, and `thinFeatureWarning`.
- Export multi-object `.3MF` (`Backing Plate` + `Layer 1 (#HEX)`, `Layer 2 (#HEX)`, …) and combined binary `.STL`.

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.svgTo3dExtruder.*` in `en-tools/svgTo3dExtruder.ts` + all 7 non-English locales.
- **Layout**: `.l-columns--2` desktop (`c-svg-extruder`), viewport-first on mobile (`<= 767px`), full 5-viewport responsiveness (`390`–`2560px`).
- **Controls**:
  1. `<app-dropzone>` for `.svg` upload + paste SVG modal/drawer + 4 starter SVG presets.
  2. Mode selector (`Keychain`, `Magnet / Wall Badge`, `Flush Inlay Coaster`, `Freestanding Logo`), target width (`20–240mm`), base shape, padding, thickness, nozzle size (`0.2 / 0.4 / 0.6mm`), and hardware options (keyring hole / magnet pocket size + clearance).
  3. **Interactive Color Layer Table**: Shows detected color swatch, shape count, visibility toggle, filament color picker, relief style (`Raised` / `Debossed` / `Flush`), and layer height (`mm`).
  4. WebGL2 Orbit Viewport (`Wireframe`, `Flip Bottom View` for flush inlay inspection, `Reset View`) + Printability HUD + `.3MF` / `.STL` download buttons.

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["Upload / Paste .SVG or Starter Preset"] --> B["DOMPurify Sanitizer (Main Thread / Safe XML Check)"]
    B --> C["Web Worker (worker.ts): SVGLoader + Color Clustering"]
    C --> D["Layer Stack State (Heights, Relief Mode, Filament Hex)"]
    D --> E["Backing Plate + Keyring/Magnet/Inlay CSG Builder"]
    E --> F["Transferable Preview Buffers + Printability Telemetry"]
    F --> G["WebGL2 Preview (Top + Bottom Face Inspection)"]
    E --> H["Multi-Material .3MF / Binary .STL Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type SvgExtrudeMode = 'keychain' | 'magnet_badge' | 'flush_inlay' | 'freestanding_logo';
export type BackingShape = 'rounded_rect' | 'circle' | 'stadium_pill' | 'hexagon' | 'shield';
export type LayerReliefMode = 'embossed' | 'debossed' | 'flush';

export interface SvgColorLayerConfig {
  id: string;
  sourceHex: string;
  filamentHex: string;
  visible: boolean;
  relief: LayerReliefMode;
  heightMm: number;                // 0.4..15.0
  shapeCount: number;
}

export interface SvgTo3dOptions {
  mode: SvgExtrudeMode;
  targetWidthMm: number;           // 20..240
  backingShape: BackingShape;
  backingPaddingMm: number;        // 2..15
  baseThicknessMm: number;         // 1.6..10.0
  baseColorHex: string;
  inlayDepthMm: number;            // 0.4..1.2 (flush_inlay)
  // Keychain
  keyringPosition: 'top_center' | 'top_left';
  keyringHoleDiameterMm: number;   // 3.0..6.5
  // Magnet / Wall badge
  mountType: 'none' | 'magnet_single' | 'magnet_dual' | 'keyhole';
  magnetDiameterMm: number;        // 5..20
  magnetThicknessMm: number;       // 1..5
  clearanceMm: number;             // 0.10..0.40
  // Freestanding
  includeBaseBar: boolean;
  // Nozzle check
  nozzleDiameterMm: number;        // 0.2..0.8
  colorMergeThreshold: number;     // 0..40
  layers: SvgColorLayerConfig[];
}

export interface SvgTo3dMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  activeColorCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
  thinFeatureWarning: boolean;
  hasTextElementsWarning: boolean;
}
```

---

## 9. Security, Memory Hygiene & Functional Test Vectors

- **Directives 1–5**: Mandatory `DOMPurify` SVG sanitization (strips `<script>`, event handlers, external URLs); zero network calls; Web Worker lifecycle cleanup; full GPU `.dispose()` and paired `URL.revokeObjectURL()`.
- **Functional Test Vectors**:
  1. Sanitizing an adversarial SVG containing `<script>alert(1)</script>`, `<image href="https://evil.test/x.png"/>`, and `onload="alert(2)"` strips all active/external nodes while retaining valid `<path>` geometry.
  2. Multi-color 3-layer SVG in `keychain` mode (`targetWidthMm: 60`, `baseThicknessMm: 3.0`) emits `4` named `.3MF` objects (`Base Plate` + 3 color layers) with `heightMm === 3.0 + maxLayerHeight` and a subtracted keyring hole.
  3. `flush_inlay` mode (`baseThicknessMm: 4.0`, `inlayDepthMm: 0.6`) outputs non-overlapping mirrored artwork seated at `Z = 0..0.6mm` and total height `4.0mm` (`±0.01mm`).
  4. `magnet_badge` with `magnetThicknessMm: 3.0` rejects `baseThicknessMm: 2.5` (insufficient wall over magnet) with a clear validation error.
