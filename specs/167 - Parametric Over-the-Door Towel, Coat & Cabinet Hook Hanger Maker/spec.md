# Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker

# Technical Specification & Architecture Blueprint

> **Spec Number**: 167  
> **Slug**: `over-door-hook-maker`  
> **Category**: `3d`  
> **Inspired By**: Custom-Fit Over-the-Door Towel Hooks, Shower Glass Double Hangers, Modular Multi-Hook Door Racks & Kitchen Cabinet Towel Loops  
> **Target SEO Keyword**: `3d printed over the door towel hook generator custom door thickness hanger stl 3mf`  
> **Route**: `/tools/over-door-hook-maker`  
> **Architecture**: 100% Client-Side Single Page Application (Zero Server Ingestion, Zero Telemetry)

---

## 1. MVP Generation Prompt (`/create-web-micro-saas`)

```text
/create-web-micro-saas

Act as a Principal Industrial Mechanical Designer and Angular Architect. Build a 100% client-side 3D parametric generator for PrivKnife called "Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker".

TECHNICAL CONSTRAINTS & STACK:
1. Pure Client-Side Architecture: Zero backend endpoints, zero telemetry. All door-saddle profiles, reinforced towel hooks, multi-hook dovetail rack kits, cabinet towel loops, and dual-color labels compile strictly inside a local Web Worker.
2. Core Technologies: PrivKnife's shared `MeshWorkshop` + `MeshViewport` (with built-in Spec 166 Build-Plate Fit Overlay) + `makeWorkshopHandler` (`src/app/tools/3d/shared/`), `three` (`^0.186.1`), `three-bvh-csg` (`^0.0.18`), `extrude()` (`shared/mesh.ts`), `strokeLabel()` (`shared/stroke-label.ts`), and pure-TS binary `.STL` / multi-object `.3MF` serializers.
3. Side-Printed Maximum Strength Guarantee: Single hooks, double-sided hooks, and flat-pack rack components print FLAT ON THEIR SIDE on the XY bed (`Z = hookWidthMm`) so continuous perimeter filament lines wrap uninterrupted around the top door saddle, vertical drop strap, and curved hook bend — eliminating Z-layer shear fractures and requiring ZERO supports!
4. Door-Frame Clearance & Scratch Protection Engineering: Independently controls `doorThicknessMm` (`4–120mm`, from frameless glass shower panels and `18mm` kitchen cabinets to `45mm` interior doors, `66mm+` security/patio doors, and `120mm` balcony rails) AND `topStrapThicknessMm` (`1.2–6.0mm`) so tight-clearance doors still latch cleanly, plus optional recessed felt/EVA pad pockets (`padRecessDepthMm`) and subtle inward spring grip to prevent rattling or paint scuffing.
5. Export Deliverables: Single part, multi-copy batch plate (`1–6` hooks), or flat-pack multi-hook door rack kit exported as watertight binary `.STL` and multi-object `.3MF` (with optional dual-color embossed towel/name labels).

KEY FEATURES & USER INTERACTION:
- Four Everyday Door & Cabinet Hanger Modes:
  1. **Single Over-the-Door Towel / Coat Hook (`single_hook`)**: Caliper-exact `doorThicknessMm` (`4–120mm`) + `doorClearanceMm`, independent `topStrapThicknessMm` (`1.2–6.0mm`), configurable front drop (`30–180mm`), rear anchor drop (`20–100mm`), hook reach (`20–65mm`), upward tip rise (`10–42mm`), optional secondary upper tier hook (washcloth/hand towel above bath towel), towel-friendly tip style (`rounded`, `bulb_knob`, `angled_lip`), reinforced inner gusset fillets, optional adhesive felt-pad recess, and batch tiling (`1–6` copies).
  2. **Double-Sided Shower Glass & Door Hanger (`double_sided_hook`)**: Symmetrical or asymmetric hooks on BOTH sides of the door or frameless glass enclosure (`6–12mm` glass presets or `35–50mm` bathroom doors) — e.g. bath towel outside + squeegee/washcloth inside — printed flat in one uninterrupted piece with zero supports.
  3. **Modular Multi-Hook Towel & Coat Door Rack (`multi_hook_rack`)**: Flat-pack print-in-parts kit (`2` side-printed over-the-door saddle brackets + `1` rigid horizontal rail + `2–6` slide-on hooks with tolerance-calibrated dovetail sockets) laid out flat on the XY bed so every load-bearing curve has continuous perimeter strength, zero supports, and automatic build-plate fit check via Spec 166's Build-Plate Overlay!
  4. **Over-the-Cabinet Dish-Towel Loop / Bar (`cabinet_towel_bar`)**: Low-clearance (`1.5–2.2mm` top strap) hanger for `16–22mm` kitchen and vanity cabinet doors, transitioning into a rigid cantilevered horizontal towel bar (`70–180mm` wide, `22–48mm` standoff) with end retention lips so dish towels hang open to dry quickly.
- Material & Load Advisory Telemetry: Real-time estimated safe working load (`kg`, tuned by `PLA` / `PETG` / `ASA` and hook section thickness), door-frame top-gap advisory, total dimensions (`W × D × H mm`), part count, triangle count, filament weight (`g`), and print time (`hrs`).
- Optional Dual-Color Spine Label: Embossed label on the front drop strap (e.g. `BATH`, `GUEST`, `KIDS`, `ROBE`) exported as a separate `.3MF` color body.
- Privacy & Local Execution Assurance: Prominent trust badge reading "🛡️ 100% In-Browser • Never Leaves Your Device".
```

---

## 2. Concept Overview & Value Proposition

Over-the-door towel and coat hangers are one of the highest-impact practical 3D prints in any home—bathrooms, bedrooms, dorms, RVs, frameless glass showers, and kitchen cabinets—yet store-bought metal hooks rarely match actual door thicknesses (causing rattling, paint chipping, or jammed frames), and downloaded STLs constantly snap at the hook root or fail to close in tight door frames. **Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker** lets anyone measure their exact door thickness and top gap, choose towel-safe rounded/bulbous hook tips, tune filament strength (`PLA`/`PETG`/`ASA`), and print single hooks, double-sided shower hooks, cabinet towel bars, or modular multi-hook racks flat on the bed with zero supports.

### Elevator Pitch
> "Print exact-fit over-the-door towel hooks, frameless shower glass hangers, kitchen cabinet towel bars, and modular multi-hook door racks flat on the bed with zero supports and continuous-perimeter strength."

### Core Value Drivers
1. **Exact Door & Frame Gap Fit**: Decouples `doorThicknessMm` (`4–120mm`) from `topStrapThicknessMm` (`1.2–6.0mm`) so doors close cleanly without binding on the upper jamb.
2. **Side-Printed Unbreakable Geometry**: Every curved hook and top saddle prints flat in the XY plane (`Z = hookWidthMm`), aligning perimeter walls directly along bending stress paths instead of fragile Z-layers.
3. **Towel-Safe Ergonomics & Door Protection**: Wide rounded/bulb-knob tips prevent snagging woven terry-cloth loops or leaving sharp creases in coats, while optional felt/EVA pad recesses cushion painted wood or tempered glass.

---

## 3. Technical Feasibility, Dependencies & Nuances

### Difficulty Score: 4 / 10 (Low-Moderate — Continuous 2D `THREE.Shape` side-profile extrusion, dovetail rack joinery, cantilevered towel bar, and plate tiler)

| Architectural Component | Implementation Technology | Installed in Repo? | Client-Side Feasibility |
|---|---|---|---|
| Side-Profile Door Saddle & Curved Towel Hooks | `THREE.Shape` + `extrude()` (`shared/mesh.ts`) | Yes (`^0.186.1`) | 100% In-Browser |
| Dovetail Slide-On Rack Rail & Felt-Pad Recesses | `THREE.Shape` + `three-bvh-csg` (`^0.0.18`) | Yes | 100% In-Browser |
| Dual-Color Embossed Strap Labels | Shared `strokeLabel()` (`shared/stroke-label.ts`) | Yes | 100% In-Browser |
| Viewport, Build-Plate Fit Overlay & Worker Harness | Shared `MeshWorkshop` + `MeshViewport` + `BuildPlateOverlay` + `makeWorkshopHandler` | Yes | 100% In-Browser |

### Known Engineering Nuances & Mitigations
- **Door Failing to Close Due to Thick Top Bridge**: Interior doors typically only have `2.0–3.0mm` of clearance between the top of the slab and the door header stop.
  - *Mitigation*: Keep `topStrapThicknessMm` independently configurable down to `1.2mm` (default `2.0mm` for standard doors, `1.6mm` for soft-close cabinets), while thickening the vertical front drop and hook curve (`bodyThicknessMm: 4.5–8.0mm`) with generous internal corner fillets (`R >= 2.5mm`) so stiffness stays high where it doesn't collide with the frame.
- **Sharp Hook Tips Tearing Wet Towels or Slipping**: Thin flat hooks dig into knit fabrics or let heavy wet bath towels slide off.
  - *Mitigation*: Support `tipStyle: 'rounded' | 'bulb_knob' | 'angled_lip'` with smooth semicircular/bulbous end caps (`tipRadius >= bodyThicknessMm * 0.75`) and a configurable upward tip rise (`hookTipRiseMm: 10–42mm`) plus chamfered side edges (`bevelEnabled` / subtle edge relief).
- **Hook Snapping Under Wet Bath Towel / Heavy Coat Load**: Sharp 90° inner bends concentrate bending stress at the hook throat.
  - *Mitigation*: Construct the front-strap-to-hook transition with a true smooth circular/bezier inner radius (`innerHookRadiusMm >= 8mm`) and an optional external reinforcing rib/gusset; compute an analytical cantilever safe working load (`estimatedMaxLoadKg`) from section modulus $S = \frac{w t^2}{6}$ and filament working stress (`PLA: 18 MPa`, `PETG: 15 MPa`, `ASA: 16 MPa`, safety factor `3.5`) and warn if `topStrapThicknessMm < 1.6mm` for heavy coat loads.
- **Multi-Hook Rack Printability Without Supports**: Printing a 240mm multi-hook bar monolithically upright requires massive supports under every hook and creates weak Z-layer hooks.
  - *Mitigation*: Generate `multi_hook_rack` as a **flat-pack dovetail assembly kit** on the XY bed: `2` side-printed over-the-door saddle brackets (with tapered dovetail notches), `1` flat-printed horizontal rail bar (`rackLengthMm`), and `2–6` side-printed slide-on towel hooks with tolerance-calibrated mating dovetail tails (`dovetailClearanceMm: 0.15–0.40mm`), all packed cleanly onto one bed at `Z = 0`!
- **Cabinet Towel Bar Orientation & Printability**: A cantilevered U-shaped towel bar extending sideways can also print flat on the bed with zero supports by placing the twin side-printed cabinet clips and the snap-in or monolithic curved horizontal bar cleanly grounded at `Z = 0`.
  - *Mitigation*: For `cabinet_towel_bar`, offer a clean **flat-back monolithic U-loop** (when `barStandOff` prints upright on its flat rear spine with `<= 45°` bridged arms) OR a **2-part snap-fit flat-pack kit** (twin side-printed cabinet brackets + rigid cylindrical/rounded-rect horizontal bar that snaps into side-printed end sockets with zero supports!). Defaulting to the **zero-support snap-fit flat-pack kit** ensures every component prints flat at `Z = 0` with maximum strength and zero overhangs.

---

## 4. Competitive Landscape & Market Positioning

| Feature / Metric | PrivKnife (`over-door-hook-maker`) | Static Printables/Thingiverse Door Hooks | Retail Metal Over-Door Hooks |
|---|---|---|---|
| **Door Thickness Range (`4–120mm`)** | **Caliper-Exact (Glass Shower → Security Door / Rail)** | Hardcoded 35mm or 45mm | Fixed 45mm (rattles on thinner doors) |
| **Top Door-Frame Clearance Control** | **Independent `1.2–6.0mm` Top Bridge + Advisory** | Often 5mm+ (prevents door from latching) | Thin stamped steel only |
| **Multi-Hook Rack & Cabinet Towel Bar** | **4 Modes + Support-Free Flat-Pack Dovetail Kit** | Single hook only | Fixed length & hook count |
| **Scratch Protection & Dual-Color Labels** | **Built-In Felt-Pad Pocket + Embossed `.3MF` Label** | Manual CAD edit required | Foam stickers fall off |

---

## 5. Functional Requirements & Parametric Algorithms

### 5.1. Shared Over-the-Door Saddle Geometry
- Door slot inner width: `slotWidth = doorThicknessMm + doorClearanceMm + (padRecessDepthMm > 0 ? padRecessDepthMm * 2 : 0)`.
- Top horizontal bridge: thickness `topStrapThicknessMm` (`1.2–6.0mm`), spanning across `slotWidth` with rounded outer top corners (`r = min(topStrapThicknessMm * 0.45, 2.5mm)`) and inner relief chamfers (`0.6mm`) so sharp door edges seat cleanly.
- Rear retention drop: descends `backDropMm` (`20–100mm`) with optional subtle `1.5°` inward spring taper (`antiRattleTaper: boolean`) so the hanger hugs the door snugly without wobbling when the door swings.
- Optional felt/EVA protective pad pocket (`padRecessDepthMm: 0..2.0mm`): inset rectangular step along the inner front & rear door-contact faces so `1mm` adhesive felt pads sit flush.

### 5.2. Mode 1: Single Over-the-Door Towel / Coat Hook (`single_hook`)
- Extends a smooth 2D side-profile in the XY plane: rear drop → top bridge → front drop (`frontDropMm: 30–180mm`) → curved lower J-hook (`hookReachMm: 20–65mm`, `hookTipRiseMm: 10–42mm`, inner bend radius `>= 8mm`) terminating in `tipStyle` (`rounded`, `bulb_knob`, or `angled_lip`).
- Optional **secondary upper tier hook** (`secondaryUpperHook: boolean`): adds a smaller upper towel/washcloth hook at `50%` of `frontDropMm` (reach `0.72 * hookReachMm`) on the same continuous XY extrusion!
- Extruded along `Z` by `hookWidthMm` (`14–45mm`), optionally tiled for `copyCount (1–6)` copies spaced by `8mm` in XY at `Z = 0`.
- Optional dual-color embossed `strapLabel` (max `14` chars, e.g., `BATH`, `GUEST`, `ROBE`) placed along the outer front drop face as a separate `.3MF` object.

### 5.3. Mode 2: Double-Sided Shower Glass & Door Hanger (`double_sided_hook`)
- Extends hooks on **both** the front and back drops of the saddle in one continuous XY side-profile: front drop + hook (`frontDropMm`, `hookReachMm`) and rear drop + hook (`backDropMm`, `backHookReachMm: 16–55mm`).
- Ideal for `8mm`/`10mm` frameless glass shower doors (bath towel outside + loofah/squeegee inside) or bedroom/bathroom doors.
- Supports `copyCount (1–6)`, `tipStyle`, felt/EVA pad pockets, and optional dual-color front label.

### 5.4. Mode 3: Modular Multi-Hook Door Rack (`multi_hook_rack`)
- Generates a **100% support-free flat-pack dovetail assembly** grounded at `Z = 0` with all parts cleanly laid out on the build plate:
  1. **`2` Over-the-Door Saddle Brackets** (side-printed in XY, thickness `hookWidthMm`), each featuring a vertical front drop with a precision female dovetail slot (`15°` taper, `dovetailClearanceMm`) to lock onto the horizontal rail.
  2. **`1` Horizontal Cross-Rail Bar** (`rackLengthMm: 140–320mm`, height `24–38mm`, thickness `8–12mm`) with `2` rear male dovetail end-tabs (mating into the door brackets) and `hookCount (2–6)` evenly spaced front female dovetail pockets for the slide-on hooks — plus optional centered dual-color embossed `strapLabel` (e.g., `TOWELS`, `FAMILY`, `BATHROOM`) on the rail face!
  3. **`hookCount (2–6)` Slide-On Towel Hooks** (side-printed in XY with matching male dovetail backs and curved towel-safe hooks) packed neatly below the rail.
- Every piece is exported as an individually named object in `.3MF` (`DoorBracket_1`, `DoorBracket_2`, `CrossRail`, `Hook_1..N`, optional `RailLabel`) and combined in binary `.STL`.

### 5.5. Mode 4: Over-the-Cabinet Dish-Towel Bar (`cabinet_towel_bar`)
- Generates a **support-free 3-piece snap-fit assembly** grounded at `Z = 0`:
  1. **`2` Low-Clearance Cabinet Saddle Brackets** (`doorThicknessMm` default `19mm`, `topStrapThicknessMm` default `1.8mm`) extending outward by `towelBarStandOffMm` (`24–55mm`) into rounded bar-retention C-sockets with end-stop flanges.
  2. **`1` Rigid Horizontal Towel Bar** (`towelBarLengthMm: 80–220mm`, rounded-stadium / hexagonal-flat-bottom cross section `12–18mm` so it prints completely flat on the bed with zero overhang rolling and snaps firmly into both bracket sockets with `dovetailClearanceMm` fit!).
- Includes optional dual-color embossed label on the flat front face of the towel bar.

---

## 6. UI/UX Layout Specification (BEM Architecture)

- **Localization (`i18n`)**: Lazy English dictionary at `en-tools/overDoorHookMaker.ts` + full translations across all 7 non-English locales (`es`, `fr`, `it`, `de`, `zh`, `ja`, `ar`).
- **Layout**: Powered directly by shared `<app-mesh-workshop>` (which automatically includes Spec 166's `<app-build-plate-toolbar>` and live 3D `BuildPlateOverlay`!), with **5 one-click quick presets**:
  1. **Standard Bath Towel Hook (40mm Door)** (`single_hook`, `doorThicknessMm: 40`, `topStrapThicknessMm: 2.0`, `frontDropMm: 95`, `hookReachMm: 38`, `tipStyle: 'bulb_knob'`, `secondaryUpperHook: true`)
  2. **US Interior Door Double Hook (45mm)** (`double_sided_hook`, `doorThicknessMm: 45`, `topStrapThicknessMm: 2.0`, `frontDropMm: 100`, `backDropMm: 75`, `hookReachMm: 36`)
  3. **Frameless Shower Glass Hook (10mm)** (`double_sided_hook`, `doorThicknessMm: 10`, `topStrapThicknessMm: 3.5`, `padRecessDepthMm: 1.0`, `frontDropMm: 115`, `backDropMm: 90`, `material: 'petg'`)
  4. **4-Hook Towel & Robe Rack Kit (40mm)** (`multi_hook_rack`, `doorThicknessMm: 40`, `hookCount: 4`, `rackLengthMm: 220`, `strapLabel: 'TOWELS'`)
  5. **Kitchen Cabinet Dish-Towel Bar (19mm)** (`cabinet_towel_bar`, `doorThicknessMm: 19`, `topStrapThicknessMm: 1.8`, `towelBarLengthMm: 150`, `towelBarStandOffMm: 34`)

---

## 7. Technical Architecture & Client-Side Pipeline

```mermaid
flowchart TD
    A["MeshWorkshop Signals (Mode, Door Thickness, Top Gap, Hook Geometry, Material)"] --> B["Web Worker (makeWorkshopHandler)"]
    B --> C["validateOverDoorOptions() + Cantilever Load & Frame-Gap Solver"]
    C --> D["XY Side-Profile Extrusion (Single / Double / Dovetail Rack Kit / Cabinet Bar)"]
    D --> E["Plate Grid Packer (Z_min === 0) + Optional Dual-Color strokeLabel"]
    E --> F["Transferable Preview Buffers → MeshViewport + BuildPlateOverlay"]
    E --> G["Binary .STL / Multi-Object .3MF Download"]
```

---

## 8. Input/Output Data Contracts (TypeScript Interfaces)

```typescript
export type OverDoorHookMode =
  | 'single_hook'
  | 'double_sided_hook'
  | 'multi_hook_rack'
  | 'cabinet_towel_bar';

export type HookTipStyle = 'rounded' | 'bulb_knob' | 'angled_lip';
export type HangerMaterial = 'pla' | 'petg' | 'asa';

export interface OverDoorHookOptions {
  mode: OverDoorHookMode;
  material: HangerMaterial;
  // Door & clearance geometry
  doorThicknessMm: number;           // 4..120 (glass shower, cabinet, interior, thick/security door)
  doorClearanceMm: number;           // 0.2..1.5
  topStrapThicknessMm: number;       // 1.2..6.0 (critical for door frame closing!)
  padRecessDepthMm: number;          // 0..2.0 (recess for adhesive felt/EVA pad)
  antiRattleTaper: boolean;          // subtle 1.5° inward grip on rear drop
  // Main hanger & hook dimensions
  hookWidthMm: number;               // 14..45 (Z extrusion depth for side-printed hooks)
  bodyThicknessMm: number;           // 3.5..9.0 (front strap & hook arm thickness)
  frontDropMm: number;               // 30..180
  backDropMm: number;                // 20..100
  hookReachMm: number;               // 20..65
  hookTipRiseMm: number;             // 10..42
  backHookReachMm: number;           // 16..55 (double_sided_hook)
  tipStyle: HookTipStyle;
  secondaryUpperHook: boolean;       // single_hook: extra upper washcloth/hand-towel hook
  copyCount: number;                 // 1..6 (single_hook & double_sided_hook batching)
  // Multi-hook modular rack (flat-pack dovetail kit)
  hookCount: number;                 // 2..6
  rackLengthMm: number;              // 140..320
  dovetailClearanceMm: number;       // 0.15..0.40
  // Cabinet dish-towel bar
  towelBarLengthMm: number;          // 80..220
  towelBarStandOffMm: number;        // 24..55
  // Dual-color label & colors
  strapLabel: string;                // max 14 chars
  bodyColorHex: string;
  labelColorHex: string;
}

export interface OverDoorHookMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  effectiveDoorSlotMm: number;
  estimatedMaxLoadKg: number;
  frameGapWarning: number;           // 1 if topStrapThicknessMm > 2.5 on standard door (>22mm)
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
```

---

## 9. Security, Memory Hygiene & Functional Test Vectors

- **Directives 1–5**: 100% client-side execution; zero network or storage calls in `engine.ts` / `worker.ts`; full geometry & GPU disposal via shared `MeshWorkshop` + `makeWorkshopHandler` + `BuildPlateOverlay`.
- **Functional Test Vectors**:
  1. `single_hook` (`doorThicknessMm: 40`, `doorClearanceMm: 0.6`, `topStrapThicknessMm: 2.0`, `hookWidthMm: 22`, `secondaryUpperHook: true`, `strapLabel: 'BATH'`) produces a grounded (`Z_min === 0`) side-printed hanger with `heightMm === 22`, `effectiveDoorSlotMm === 40.6`, `frameGapWarning === 0`, and 2 distinct `.3MF` objects (`Hook_1`, `Label_1`) with zero `NaN` vertices.
  2. `double_sided_hook` (`doorThicknessMm: 10`, `padRecessDepthMm: 1.0`, `copyCount: 2`) produces `effectiveDoorSlotMm === 10 + doorClearanceMm + 2.0`, lays out 2 non-overlapping double hooks on the XY bed (`partCount === 2`), and exports valid binary `.STL` matching `84 + triangleCount * 50` bytes.
  3. `multi_hook_rack` (`doorThicknessMm: 40`, `hookCount: 4`, `rackLengthMm: 220`, `strapLabel: 'TOWELS'`) emits `2` door saddle brackets + `1` cross-rail + `4` dovetail hooks + `1` label (`8` named `.3MF` objects), all grounded at `Z_min === 0` with non-overlapping XY bounding boxes.
  4. `cabinet_towel_bar` (`doorThicknessMm: 19`, `topStrapThicknessMm: 1.8`, `towelBarLengthMm: 150`) emits `2` cabinet saddle brackets + `1` flat-printable towel bar (`partCount === 3`), all grounded at `Z_min === 0`.
  5. Frame-gap & invalid guards: `doorThicknessMm: 44, topStrapThicknessMm: 4.0` flags `frameGapWarning === 1`; invalid options (`doorThicknessMm: 2` or `topStrapThicknessMm: 0.3` or `hookCount: 12`) return `{ valid: false }` without throwing.
