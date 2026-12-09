# Spec 150 · Mobile Fold Ergonomics and Viewport-First Layouts

**Prerequisites** · [148](../148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/spec.md), [149](../149%20-%20UX%20Audit%20Remediation%20-%20Tablet%20Breakpoint%20Collisions,%20Card%20Clipping%20and%20Narrow%20Panels/spec.md)

## Scope

Improve above-the-fold ergonomics on **Vertical Mobile (`390×844`)**, **Vertical Tablet (`768×1024`)**, **Horizontal Tablet (`1024×768`)**, and **Desktop (`1440×900`)** so users see and interact with primary previews/workspaces without scrolling 1,500–2,700px past tall parameter stacks — and ensure full-width mobile 3D canvases never trap vertical page scrolling.

## Acceptance criteria

### AC1. Reorder buried 3D and canvas previews to viewport-first on Mobile (`390×844`) and Vertical Tablet (`768×1024`)
- Adopt the proven mobile-first patterns already working in PrivKnife — either `order: -1` on the preview column with a compact mobile stage height (`280–320px`, as in `battery-sdcard-case-maker`) or a sticky/tabbed Edit vs. Preview switcher (as in `invoice-maker`) — across all tools whose `<canvas>` currently sits far below the `844px` mobile fold (or `1024px` vertical tablet fold):
  - **Priority 3D tools**: `lithophane-maker` (was `2683px`), `3d-qr-stand` (was `2557px` mobile / `1923px` tablet), `cappuccino-stencil-maker` (was `2479px`), `cookie-cutter` (was `2219px` mobile / `1680px` tablet), `desk-wedge-nameplate` (was `1719px` tablet), `device-wall-cradle-maker` (was `1486px`), `cable-comb-clip-maker` (was `1479px`), and any remaining 3D tool with `canvas.top > 844px` on `390×844`.
  - **Priority Media/Canvas tools**: `og-card-maker` (was `2051px` tablet), `background-remover` (was `1560px` tablet).
- Verify the live preview/canvas starts above `y = 844px` on Mobile (`390×844`) and above `y = 1024px` on Vertical Tablet (`768×1024`).

### AC2. Reduce remaining mobile below-the-fold primary workspaces (`390×844`)
- Audit all remaining routes among the **32 / 90 tools** whose primary dropzone, editor, or workspace currently begins below `844px` on Mobile (including `crypto-hash-uuid` at `898px`, `audio-bpm-detector` at `1218px`, and tools with oversized intro banners or tall preset cards above the input).
- Compact tool page headers/intro banners on `< 640px` (e.g., tighter vertical padding/margins, collapsible preset drawers or compact 2-row preset strips) so primary interactive inputs/dropzones start above or within immediate reach of the `844px` fold.

### AC3. Fix `audio-bpm-detector` above-the-fold placement across Mobile, Horizontal Tablet, and Desktop
- Restructure `PrivKnife/src/app/tools/audio-video/bpm-tap-detector/` so the primary Tap / Audio Dropzone workspace starts above the fold on:
  - Mobile `390×844` (was `1218px`)
  - Horizontal Tablet `1024×768` (was `907px`)
  - Desktop `1440×900` (was `911px`)
- Result: **90 / 90 tools** keep their primary workspace above the fold on Desktop (`1440×900`), Horizontal Tablet (`1024×768`), and Ultrawide (`2560×1080`).

### AC4. Prevent mobile touch-scroll traps on 3D viewports
- Because all 27 3D tools have `touch-action: none` on `<canvas>` (19 in SCSS + 8 inline via Three.js `OrbitControls`), ensure touch users on `390×844` can reliably scroll past every 3D viewport:
  - Cap mobile 3D viewport height (`260–320px`) so controls and surrounding page chrome remain visible on screen for vertical scrolling, AND/OR
  - Provide consistent horizontal card padding/gutters plus an optional "Lock / Unlock 3D Orbit" touch toggle or gesture hint on shared 3D viewport containers (`MeshViewport` / `workshop.scss` and legacy 3D templates).

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§1, §4.1, §4.2, §4.3, §4.4, §5, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- Reference implementations already in repo: `src/app/tools/3d/battery-sdcard-case-maker/battery-sdcard-case-maker.component.scss` (`order: -1`) and `src/app/tools/documents/invoice-maker/` (mobile Edit/Preview tabs)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
