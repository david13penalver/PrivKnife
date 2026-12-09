# Spec 148 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Inspect DOM/CSS overflow culprits on the 8 fresh-load overflow routes at `390×844` (EN & ES) to identify exact widest child elements (typically `white-space: nowrap` toolbars, fixed-width grids, `min-width` controls, or uncontained `<canvas>`/`<pre>` blocks).
2. Repair shared layout helpers (`_l-columns.scss`, `_c-card.scss`, `workshop.scss` if applicable) with `min-width: 0` on grid/flex children, then fix component-specific styles on the 8 fresh-load routes.
3. Inspect the 9 desktop→mobile resize overflow routes (7 parametric 3D tools + 2 PDF tools) and ensure their Three.js `ResizeObserver` / `<canvas>` sizing and parent containers shrink cleanly when transitioning from `1440px` to `390px`.
4. Run a full 95-route browser sweep testing both fresh `390×844` loads and `1440×900 → 390×844` resizes in EN and ES (including loaded sample states) to verify `0 / 95` overflows.

## Verification

Run from `PrivKnife/`:
- `npm run build`
- `npm run qa:bundle-budget`
- `npm run qa:smoke` and `npm run qa:smoke:es`
- Live browser 95-route sweep confirming `scrollWidth <= innerWidth` on fresh load and resize across all 5 viewports.
