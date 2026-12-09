# Spec 152 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Fix `<h1>` count and visual hierarchy: add `<h1>` to `showcase.ts` (`/ui-kit`), fix duplicate `<h1>` in `markdown-cheatsheet`, and fix `.c-header__title` font scale on tool page headers (`cappuccino-stencil-maker`, `keycap-switch-tester-maker`, `json-sql-formatter`, etc.).
2. Update shared `<app-card>` heading tag / styling (and `/`, `/privacy`, `/terms`, plus affected tool templates) to eliminate `<h1> → <h3>` heading skips across all 63 routes without changing unintended visual hierarchy.
3. Run a 95-route DOM scan to enumerate all 156 unlabeled inputs across the 31 routes, then bind explicit `<label for>` or localized `aria-label` attributes in every affected template (prioritizing `/`, `css-mesh-gradient-maker`, `parametric-lamp-designer`, `invoice-maker`, `desk-wedge-nameplate`, and the remaining 26 tools).
4. Update `home.ts`, `index.html`, 404 page, and locale strings to add the `Audio & Video` filter pill, replace stale `29+`/`59+` counts with dynamic/synced counts, add `.l-extremo` card footer `gap`, and tighten hero/search/pill responsiveness at `390px`, `768px`, and `1024px`.
5. Verify all 95 routes in the live browser for `h1Count === 1`, `0` skipped heading levels, `0` unlabeled controls, and Home catalog UX across all 5 viewports.

## Verification

Run from `PrivKnife/`:
- `npm run build`
- `npm run qa:bundle-budget`
- `npm test -- --watch=false`
- Live browser 95-route accessibility & Home check across `390×844`, `768×1024`, `1024×768`, and `1440×900`.
