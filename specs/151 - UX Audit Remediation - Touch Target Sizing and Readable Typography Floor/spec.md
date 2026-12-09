# Spec 151 · Touch Target Sizing and Readable Typography Floor

**Prerequisites** · [147](../147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md), [148](../148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/spec.md), [149](../149%20-%20UX%20Audit%20Remediation%20-%20Tablet%20Breakpoint%20Collisions,%20Card%20Clipping%20and%20Narrow%20Panels/spec.md)

## Scope

Remediate interactive touch target sizing across the global shell (`<app-header>`, `<app-footer>`), shared BEM button/input primitives (`_c-button.scss`, `_c-input.scss`), and tool-specific compact controls so all **95 routes** satisfy WCAG 2.5.8 Level AA (`>= 24×24px` minimum target size everywhere) and WCAG 2.5.5 (`>= 44×44px` on touch/coarse-pointer viewports), and raise the global minimum visible font size floor from `< 12px` (`9.92–10px`) to **`>= 12px`** (`0.75rem`).

## Acceptance criteria

### AC1. Upgrade global shell (`<app-header>`, `<app-footer>`) controls to `>= 44×44px` on touch viewports
- Update `PrivKnife/src/styles/04_components/_c-header.scss` (and header component styles) so on mobile (`390×844`) and tablet (`768×1024`, `1024×768`) / `@media (pointer: coarse)`:
  - `.c-header__brand` hit target is `>= 44px` tall (was `120×36px`).
  - `.c-lang-selector__button` hit target is `>= 44px` tall (was `80×36px`).
  - Theme toggle button hit target is `>= 44×44px` (was `73×36px`).
- Ensure `<app-footer>` links also provide `>= 44px` vertical hit height on touch viewports without inflating header height unnecessarily (`<= 64–72px`).

### AC2. Upgrade shared BEM `.c-button` variants for touch viewports
- In `PrivKnife/src/styles/04_components/_c-button.scss`:
  - Raise `.c-button`, `.c-button--small`, `.c-button--chip`, and `.c-button--icon-only` to `min-height: 44px` (and `min-width: 44px` for icon-only buttons) under `@media (pointer: coarse)` and narrow touch viewports (`max-width: 1023px`), without breaking desktop density or reintroducing mobile horizontal overflow (Spec 148) or tablet card clipping (Spec 149).

### AC3. Eliminate all `< 24×24px` interactive targets across all 76 affected routes (WCAG 2.5.8 AA)
- Audit and enlarge every visible interactive control (`a`, `button`, `input`, `select`, `textarea`, `[role="button"]`, custom swatch/chip/delete buttons) currently measuring `< 24×24px` across the **76 / 95 affected routes** (`75` tools + `/ui-kit`) to at least `32×32px` on desktop and `44×44px` on touch viewports (or `>= 24×24px` with `>= 24px` spacing where inline checkbox/radio wrappers apply):
  - High-count offenders: `/tools/css-mesh-gradient-maker` (color stop swatches/controls), `/tools/jar-bottle-rack-maker`, `/tools/invoice-maker`, `/tools/case-unicode-text-studio`, `/tools/cron-expression-studio`, `/tools/passport-biometric-photo`, and `/ui-kit`.
- Verify **`0 / 95` routes** contain visible interactive elements `< 24×24px`.

### AC4. Enforce a `>= 12px` (`0.75rem`) minimum readable font size floor across all 95 routes
- Fix global `.c-lang-selector__chevron` (`0.625rem` / `10px`) and any shared badge/footer/caption styles under `src/styles/` so no readable text renders below `12px` (`0.75rem`).
- Audit component SCSS/TS stylesheets across `src/app/` for `font-size` rules below `0.75rem` / `12px` (including `0.62rem` / `9.92px` sub-labels) and raise them to `>= 0.75rem` (`12px`), keeping decorative icons (`aria-hidden="true"`) distinct from readable copy.
- Verify **`0 / 95` routes** render readable text elements smaller than `12px`.

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§3.3, §4.1, §5, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- Related Spec 115 mobile spec: [Spec 139](../139%20-%20Spec%20115%20Audit%20Remediation%20-%20Responsive%20and%20Accessible%20Tool%20Workflows/spec.md) (AC2)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
