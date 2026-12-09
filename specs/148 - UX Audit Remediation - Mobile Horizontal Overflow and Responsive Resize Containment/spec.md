# Spec 148 · Mobile Horizontal Overflow and Responsive Resize Containment

**Prerequisites** · [147](../147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md)

## Scope

Eliminate **100% of document-level horizontal overflows** (`document.documentElement.scrollWidth > window.innerWidth`) across all **95 routes** on Mobile (`390×844` and `320×844` compatibility) in both English (`en`) and Spanish (`es`) — covering both fresh page loads (**7 confirmed EN routes + 1 ES route**) and dynamic viewport resizes from desktop down to mobile (**9 additional confirmed routes**).

## Acceptance criteria

### AC1. Fix all 8 fresh-load mobile (`390×844`) horizontal overflow routes (EN & ES)
Resolve document horizontal overflow using BEM layout rules (`min-width: 0` on grid/flex items, `flex-wrap: wrap` on action toolbars, `overflow-x: auto` inside labeled scroll regions for code/tables/previews) on every confirmed fresh-load route:

| Route | Category | Observed EN `390×844` Overflow | Observed ES `390×844` Overflow |
|---|---|---:|---:|
| `/tools/drawer-divider-grid-maker` | 3d | `+141px` | > 0 |
| `/tools/json-sql-formatter` | dev | `+118px` | > 0 |
| `/tools/pdf-repair-metadata` | documents | `+52px` | > 0 |
| `/tools/pdf-watermark-numbering` | documents | `+44px` | > 0 |
| `/tools/regex-tester-debugger` | dev | `+28px` | > 0 |
| `/tools/pdf-form-studio` | documents | `+25px` | > 0 |
| `/tools/pdf-cropper-booklet` | documents | `+20px` | > 0 |
| `/tools/pdf-compressor` | documents | `0px` (fresh) / `+69px` (resize) | `+53px` (fresh) |

### AC2. Fix all 9 desktop→mobile (`1440px → 390px`) dynamic resize overflow routes
Prevent Three.js WebGL `<canvas>` elements and grid/flex containers from locking at desktop pixel widths when the viewport shrinks or orientation changes without a page reload:
- Ensure grid/flex ancestors set `min-width: 0` and viewport wrappers enforce `width: 100%; max-width: 100%; overflow: hidden;`.
- Ensure Three.js `ResizeObserver` handlers call `renderer.setSize(width, height, true)` (or set CSS `width: 100% !important; max-width: 100%` on canvas while syncing pixel buffer) so shrinking the window immediately shrinks the rendered canvas.
- Verify `0px` overflow after resizing `1440×900 → 390×844` on all 9 confirmed routes:
  - `/tools/knob-dial-handwheel-maker` (`+219px`)
  - `/tools/cable-comb-clip-maker` (`+153px`)
  - `/tools/washer-spacer-shim-maker` (`+140px`)
  - `/tools/tool-bit-holder-maker` (`+135px`)
  - `/tools/device-wall-cradle-maker` (`+124px`)
  - `/tools/rugged-hinged-box-maker` (`+121px`)
  - `/tools/battery-sdcard-case-maker` (`+117px`)
  - `/tools/pdf-compressor` (`+69px`)
  - `/tools/pdf-to-word-markdown` (`+7px`)

### AC3. Verify zero overflow across all 95 routes in both fresh-load and resize passes
- Confirm `document.documentElement.scrollWidth <= window.innerWidth` across **all 95 / 95 routes** at `390×844`, `768×1024`, `1024×768`, `1440×900`, and `2560×1080` in English (`en`) and on all overflow-prone/core routes in Spanish (`es`).
- Recheck affected routes after loading sample/default data (e.g., `json-sql-formatter` Sample button, `regex-tester-debugger` Matches view, `drawer-divider-grid-maker` flat-plate preview).

### AC4. Coordinate with Spec 139 without regressing 320px compatibility
- Ensure fixes on shared Spec 139 routes (`json-sql-formatter`, `regex-tester-debugger`, `pdf-compressor`, `pdf-cropper-booklet`, `pdf-form-studio`, `pdf-repair-metadata`, `pdf-watermark-numbering`, `pdf-to-word-markdown`) also maintain zero document overflow down to `320px` width where feasible.

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§1, §2, §4.1, §5, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- Related Spec 115 mobile spec: [Spec 139](../139%20-%20Spec%20115%20Audit%20Remediation%20-%20Responsive%20and%20Accessible%20Tool%20Workflows/spec.md)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
