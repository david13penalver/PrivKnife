# Spec 152 · Semantic Headings, Form Accessibility and Home Catalog UX

**Prerequisites** · [147](../147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md), [151](../151%20-%20UX%20Audit%20Remediation%20-%20Touch%20Target%20Sizing%20and%20Readable%20Typography%20Floor/spec.md)

## Scope

Repair semantic HTML structure and form accessibility across all **95 routes** (single `<h1>` per route, sequential heading hierarchy, visual `<h1>` > `<h2>` hierarchy, and programmatic accessible names on all 156 unlabeled form controls), and resolve all verified UX/catalog defects on Home (`/`), `index.html`, and `/non-existent-route-404`.

## Acceptance criteria

### AC1. Guarantee exactly one properly-sized `<h1>` on all 95 routes
- `/ui-kit` (`PrivKnife/src/app/pages/showcase/showcase.ts`): add a proper top-level `<h1>` page title (was `0` `<h1>`).
- `/tools/markdown-cheatsheet` (`PrivKnife/src/app/tools/documents/markdown-cheatsheet/engine.ts` / preview): demote rendered live-preview heading levels or scope preview headings so the page has exactly **`1` `<h1>`** (was `2` `<h1>`).
- Fix visual heading inversion on tools where page `<h1>` using `.c-header__title` renders smaller than card/section `<h2>` (verified on `cappuccino-stencil-maker`, `keycap-switch-tester-maker`, `json-sql-formatter`, and any other tools using `.c-header__title` inside tool headers).

### AC2. Eliminate skipped heading levels across all 63 affected routes
- Audit and repair heading hierarchy across the **63 / 95 affected routes** (`60` tools + `/`, `/privacy`, `/terms`, plus `/ui-kit`) so headings never jump directly from `<h1>` to `<h3>` (e.g., use `<h2>` for shared `<app-card>` titles or section headers where appropriate, preserving visual typography via BEM classes rather than heading tags).
- Verify **`0 / 95` routes** exhibit skipped heading levels (`h(n) → h(n+2)`).

### AC3. Programmatically label all 156 unlabeled form controls across all 31 affected routes
- Add `<label for="...">`, wrapping `<label>`, `aria-label`, or `aria-labelledby` to every visible form control (`input:not([type="hidden"])`, `select`, `textarea`) lacking an accessible name across all **31 / 95 affected routes** (`156` controls total):
  - Home (`/`) search input (`1`)
  - `/tools/css-mesh-gradient-maker` (`18`)
  - `/tools/parametric-lamp-designer` (`18`)
  - `/tools/invoice-maker` (`13`)
  - `/tools/desk-wedge-nameplate` (`9`)
  - All remaining 26 tools flagged in the full-catalog scan.
- Verify **`0 / 95` routes** have unlabeled form controls.

### AC4. Fix Home (`/`), `index.html`, and 404 Catalog & Responsive UX Defects
- **Add missing `Audio & Video` category filter pill** in `PrivKnife/src/app/pages/home/home.ts` so all 6 categories (`All`, `Privacy`, `Documents`, `Media`, `Audio & Video`, `Dev`, `3D`) are filterable and the 5 `audio-video` tools are directly discoverable.
- **Replace stale tool-count copy**:
  - Update `home.ribbonTools` and search placeholder (currently hardcoded `"59+"`) and `/non-existent-route-404` / `index.html` meta descriptions (currently `"29+"`) to use dynamic `TOOL_REGISTRY.length` (e.g., `90+`) or synced `90+` copy across all locales.
- **Fix card footer `.l-extremo` collision**: add `gap: 12px` and `justify-content: space-between; align-items: center;` to tool card footers in `home.ts` so category text never touches `"Open Tool →"` (`0px` gap observed on tablet and desktop).
- **Tighten Home mobile (`390×844`), vertical tablet (`768×1024`), and horizontal tablet (`1024×768`) layout**:
  - Keep the hero privacy badge cleanly formatted without orphaning `"Telemetry"` on mobile `390px`.
  - Shorten or adapt the search input placeholder on narrow screens so it never clips mid-character at `390px`.
  - Improve category pill wrapping/spacing so `768×1024` does not strand a single orphaned pill alone on row 2, and tighten hero vertical rhythm so row-1 tool cards & `"Open Tool →"` CTAs become visible higher above the fold on `390×844` and `1024×768`.

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§3.4, §4.1, §4.2, §4.3, §4.4, §5, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
