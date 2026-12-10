# Parametric Vacuum Hose, Dust-Collector & Pipe Reducer / Adapter Maker

# Technical Specification & Architecture Blueprint

> **Spec Number**: 159  
> **Slug**: `hose-pipe-adapter-maker`  
> **Category**: `3d`  
> **Inspired By**: Caliper-Driven Workshop Dust Extraction, Shop-Vac & Ducting Adapters  
> **Target SEO Keyword**: `parametric vacuum hose adapter 3d print generator dust collector reducer stl 3mf`  
> **Route**: `/tools/hose-pipe-adapter-maker`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Additive Manufacturing & Mechanical Engineer and Angular Architect. Build a 100% client-side 3D parametric generator for PrivKnife called "Parametric Vacuum Hose, Dust-Collector & Pipe Reducer / Adapter Maker".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. All revolved manifold profiles, flange bolt patterns, hose barbs, and embossed size tags compile locally inside a Web Worker.
2. Core Technologies: PrivKnife's shared `MeshWorkshop` + `MeshViewport` + `makeWorkshopHandler` (`src/app/tools/3d/shared/`), `three` (`^0.186.1`), `three-bvh-csg` (`^0.0.18`), `revolve()` closed radial profile builder (`shared/mesh.ts`), `strokeLabel()` (`shared/stroke-label.ts`), and pure-TS `.STL` / dual-color `.3MF` serializers (`shared/mesh-export.ts`).
3. Thread Safety & Memory Hygiene (Directives 3 & 4): Geometry compilation runs inside `worker.ts` with transferable buffers; `MeshWorkshop` handles WebGL2 disposal, worker termination, and paired `URL.revokeObjectURL()`.
4. Printability Guarantee: Transition taper angles MUST stay `<= 45°` (or auto-lengthen the transition cone) so every hose adapter prints completely **support-free** standing upright on the build plate!
5. Export Deliverables: Watertight binary `.STL` and dual-color `.3MF` separating Adapter Body and Embossed End-Size Callouts (e.g. `35→27MM`) so workshop drawers stay organized!

KEY FEATURES & USER INTERACTION:
- Four Support-Free Workshop Adapter Modes:
  1. **Tapered Reducer / Coupler (`reducer_coupler`)**: Independent End A (bottom) and End B (top) caliper specs — choose whether each measured value is an **Inside Fit (insert into port, OD = measured - clearance)** or **Outside Fit (slip over port, ID = measured + clearance)**, friction press-fit taper angle (`0°–3°`), collar lengths (`15–60mm`), wall thickness (`2.0–5.0mm`), and optional internal stop shoulder!
  2. **Multi-Step Universal Tool Adapter (`stepped_cone`)**: 3 to 5 stepped cylindrical tiers (e.g. `25 → 32 → 38 → 45 → 58mm`) with smooth 45° internal/external transitions for connecting one shop vacuum to multiple sanders, saws, and routers.
  3. **Wall / Bench Flange Duct Port (`flange_port`)**: Flat circular or square mounting flange (`4` countersunk/clearance screw holes on configurable bolt circle) transitioning smoothly into a hose/duct collar (`25–150mm`) for enclosure exhausts, laser cutters, and dust boxes.
  4. **Barbed Tubing Coupler (`barbed_coupler`)**: Soft-hose / aquarium / silicone tubing straight or reducing coupler (`6–32mm` ID) with 2–4 sawtooth retention barbs per side and central hex grip flange.
- Built-In Real-World Presets: `Shop-Vac 2.5" (63.5mm) → Makita/Festool 27mm`, `EU 35mm Vac → DeWalt 32mm Sander`, `100mm (4") Exhaust Flange (Laser/Printer Enclosure)`, `12mm → 8mm Silicone Hose Barb`.
- Real-Time Engineering Telemetry: Displays computed transition angle (`°`), print-support warning if angle exceeds 45°, exact End A/B inner & outer diameters (`mm`), overall height (`mm`), weight (`g`), and estimated print time.
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Connecting a vacuum cleaner to a power tool, a 3D printer enclosure fan to an exhaust duct, or two mismatched silicone tubes is one of the single most common practical reasons people own a 3D printer—yet nearly every manufacturer uses slightly different diameters (`27mm`, `32mm`, `35mm`, `38mm`, `45mm`, `58mm`, `63.5mm`, `100mm`). Hunting for an exact pair on STL repositories rarely matches both ends' caliper measurements AND fit direction (inside vs. outside). **Parametric Vacuum Hose, Dust-Collector & Pipe Reducer / Adapter Maker** solves this in 10 seconds with exact ID/OD fit logic, gentle friction tapers, support-free `<= 45°` transition cones, and optional embossed size labels.

### Elevator Pitch
> "Generate caliper-exact, support-free vacuum hose reducers, stepped shop-vac adapters, enclosure exhaust flanges, and barbed tubing couplers as `.STL` and `.3MF`."

### Core Value Drivers
1. **Zero ID/OD Fit Confusion**: Users measure their physical tool port or hose with calipers, toggle *Fits Inside* vs. *Fits Over*, and the engine automatically applies wall thickness and printer clearance.
2. **Guaranteed Support-Free Geometry**: Auto-solves transition cone height from `|rA - rB| / tan(45°)` (with overrideable slope limit) so internal airflow stays smooth and zero supports are needed.
3. **Instant Reuse of `MeshWorkshop` + `revolve()`**: Lightweight, rock-solid watertight revolved meshes (`shared/mesh.ts`) keep bundle delta minimal.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 3.5 / 10 (Low — Closed radial `revolve()` profiles for couplers/cones/barbs + simple CSG bolt holes for flange mode)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| Concentric Reducer, Stepped & Barb Bodies | Shared `revolve()` (`src/app/tools/3d/shared/mesh.ts`) | Yes | 100% In-Browser |
| Flange Mounting Holes & Hex Collar | `three-bvh-csg` (`^0.0.18`) + `extrude()` | Yes | 100% In-Browser |
| Embossed Size Label & `.STL`/`.3MF` Export | Shared `strokeLabel()` + `mesh-export.ts` | Yes | 100% In-Browser |
| UI & Worker Harness | Shared `MeshWorkshop` + `makeWorkshopHandler` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Steep Transitions Collapsing Internally Without Supports**: Reducing from `63.5mm` to `27mm` over a short `10mm` transition creates a `~61°` overhang that sags inside the duct.
  - *Mitigation*: Enforce `minTransitionHeight = Math.abs(outerRadiusA - outerRadiusB) / Math.tan(maxOverhangDeg * Math.PI / 180)` when `autoSupportFreeTransition` is enabled (default `true`), and expose `transitionAngleDeg` as a live warning metric when manually overridden.
- **Press-Fit Friction Taper Direction**: A `1.5°` friction taper makes hose connections lock firmly without clamps, but the taper must narrow toward the tip for *Inside Fit* (male) and widen toward the tip for *Outside Fit* (female)!
  - *Mitigation*: Explicitly compute `tipRadius` vs `rootRadius` per end based on `fitMode ('inside' | 'outside')` and apply `0.8mm × 45°` lead-in chamfer on the mating rim.
- **Thin Wall Blowout Under Vacuum Suction**: Walls under `1.6mm` crack when twisting hoses off power tools.
  - *Mitigation*: Clamp `wallThicknessMm` to `1.6..6.0mm` (`default 2.8mm`) and add optional external longitudinal grip ribs (`6–12` ribs) on the larger collar.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`hose-pipe-adapter-maker`) | Static Thingiverse Adapters | OpenSCAD Local Scripts |
|---|---|---|---|
| **Exact Caliper ID/OD + Fit Direction** | **Interactive 1-Click Inside/Outside Solver** | Rarely matches both ends | Requires editing code & installing OpenSCAD |
| **Support-Free `<= 45°` Auto-Transition** | **Automatic Cone Height + Angle HUD** | Hit-or-miss overhangs | Manual math |
| **Multi-Mode (Reducer + Stepped + Flange + Barb)** | **4 Complete Workshop Modes + `.3MF` Labels** | Separate files | Separate scripts |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. End Fit Solver (`resolveEndRadii`)
- For each end (`A` bottom at `Z = 0`, `B` top):
  - If `fit === 'outside'` (adapter slips *over* measured object of diameter `D`): `innerRadius = (D + clearanceMm) / 2`, `outerRadius = innerRadius + wallThicknessMm`. Friction taper widens `innerRadius` by `+length * tan(taperDeg)` toward the open rim.
  - If `fit === 'inside'` (adapter inserts *into* measured port of diameter `D`): `outerRadius = (D - clearanceMm) / 2`, `innerRadius = outerRadius - wallThicknessMm` (validate `innerRadius >= 2.0mm`). Friction taper narrows `outerRadius` by `-length * tan(taperDeg)` toward the open rim.

### 5.2. Four Modes
- **`reducer_coupler`**: Closed counterclockwise `(r, z)` profile from End A bottom rim → outer wall → optional grip ribs → smooth transition cone → End B outer wall → chamfered top rim → End B inner bore → smooth inner cone → End A inner bore → closed back to start. Optional raised size label (`e.g. 58-32`) wrapped/placed on a flat label pad on the transition shoulder.
- **`stepped_cone`**: Generates `stepCount (3..5)` evenly interpolated diameters from `endADiameterMm` down to `endBDiameterMm`, each `stepLengthMm` tall separated by `45°` transition bevels.
- **`flange_port`**: Circular or square base plate (`flangeThicknessMm: 3–8mm`, `flangeMarginMm: 12–30mm`) with `4` bolt holes (`boltHoleDiameterMm: 3.4–6.5mm`, optional countersink) smoothly filleted into a cylindrical collar (`endBDiameterMm`, `endBLengthMm`).
- **`barbed_coupler`**: Symmetric or reducing small-bore coupler (`6–32mm` hose ID) with `barbCount (2..4)` sawtooth ridges (`+1.0mm` radial barb flare, `18°` entry ramp, `60°` retention shoulder) per side and a central `8mm` hex/knurled stop collar.

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Keys under `tools.hosePipeAdapterMaker.*` in `en-tools/hosePipeAdapterMaker.ts` + all 7 non-English locales.
- **Layout**: Powered directly by shared `<app-mesh-workshop>` (`src/app/tools/3d/shared/workshop.ts`), ensuring identical responsive 5-viewport layout, keyboard-accessible WebGL2 OrbitControls, wireframe toggle, dark-mode contrast, and `< 2 KB` component CSS footprint.

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["MeshWorkshop Signals (Mode, End A/B Caliper Dims, Fit, Wall, Taper)"] --> B["Web Worker (makeWorkshopHandler)"]
    B --> C["validateHoseAdapterOptions() + Fit Radius Solver"]
    C --> D["revolve() Closed Manifold Profile + Optional Flange/Label CSG"]
    D --> E["Metrics (Transition Angle, Computed IDs/ODs, Weight, Time)"]
    E --> F["Transferable Preview Buffers → MeshViewport"]
    E --> G["Binary .STL / Dual-Color .3MF Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type HoseAdapterMode =
  | 'reducer_coupler'
  | 'stepped_cone'
  | 'flange_port'
  | 'barbed_coupler';

export type HoseFitMode = 'outside' | 'inside';

export interface HosePipeAdapterOptions {
  mode: HoseAdapterMode;
  endADiameterMm: number;            // 6..160
  endAFit: HoseFitMode;
  endALengthMm: number;              // 12..65
  endBDiameterMm: number;            // 6..160
  endBFit: HoseFitMode;
  endBLengthMm: number;              // 12..65
  wallThicknessMm: number;           // 1.6..6.0
  clearanceMm: number;               // 0.0..0.60
  taperAngleDeg: number;             // 0..3.0
  transitionLengthMm: number;        // 10..80
  autoSupportFreeTransition: boolean;
  // Stepped cone
  stepCount: number;                 // 3..5
  // Flange port
  flangeShape: 'round' | 'square';
  flangeThicknessMm: number;         // 3..8
  flangeWidthExtraMm: number;        // 14..36
  boltHoleDiameterMm: number;        // 3.2..6.5
  // Barbed coupler
  barbCount: number;                 // 2..4
  // Labels & colors
  includeSizeLabel: boolean;
  bodyColorHex: string;
  labelColorHex: string;
}

export interface HoseAdapterMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  computedEndAIdMm: number;
  computedEndBIdMm: number;
  transitionAngleDeg: number;
  needsSupportWarning: number;       // 0 or 1 for WorkshopMetrics numeric contract
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
```

---

## 9. Security, Memory Hygiene & Functional Test Vectors

- **Directives 1–5**: Zero network/storage calls inside `engine.ts` and `worker.ts`; full `BufferGeometry` disposal inside `makeWorkshopHandler` `finally` block; `MeshWorkshop` handles WebGL2 & ObjectURL lifecycle.
- **Functional Test Vectors**:
  1. `reducer_coupler` (`63.5mm outside` → `27mm inside`, `wall 3.0mm`, `autoSupportFreeTransition: true`) guarantees `transitionAngleDeg <= 45.1°`, positive inner bore (`computedEndBIdMm > 18mm`), `Z_min === 0`, and zero `NaN` vertices.
  2. `stepped_cone` (`58mm → 25mm`, `stepCount: 4`) generates strictly monotonically decreasing tier radii from bottom to top with watertight volume (`computeSignedVolumeMm3 > 0`).
  3. `flange_port` (`100mm` duct, square flange, `4` × `4.5mm` bolt holes) cleanly cuts all 4 mounting holes through the flange without intersecting the duct bore.
  4. `barbed_coupler` (`12mm → 8mm`, `barbCount: 3`) rejects impossible wall thickness (`wallThicknessMm: 5.0` where bore collapses) with `{ valid: false }`.
