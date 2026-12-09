# Spec 147 · Design Tokens, Dark Mode Contrast and Theme Persistence

**Prerequisites** · None (foundational visual/theming spec for the 5-viewport UX remediation wave)

## Scope

Repair the shared design-token layer (`PrivKnife/src/styles/01_utilities/_css-variables.scss`, `_c-input.scss`, `_c-badge.scss`), theme state persistence (`PrivKnife/src/app/components/header/header.ts`), undefined CSS custom properties referenced across 38+ tool stylesheets, hardcoded light surfaces in Dark Mode, and oversized range-slider track overrides so both Light and Dark themes satisfy WCAG 2.1 Level AA contrast (`>= 4.5:1` normal text, `>= 3:1` UI components) across all 95 routes.

## Acceptance criteria

### AC1. Style direct `input.c-input`, `textarea.c-input`, and `select.c-input` elements for Light & Dark themes
- Update `PrivKnife/src/styles/04_components/_c-input.scss` so native form controls carrying `class="c-input"` directly (278 template occurrences across `home.ts`, `email-signature-generator`, `json-sql-formatter`, `color-palette-extractor`, `dns-checker`, and other tools) inherit the exact same surface, text, placeholder, border, and focus-ring styling as `.c-input__control` — without breaking container `<div class="c-input">` wrapper semantics.
- Verify in Dark Mode (`[data-theme="dark"]`) that text contrast inside `<input class="c-input">`, `<textarea class="c-input">`, and `<select class="c-input">` is **`>= 7:1`** (eliminating the `~1.05:1` white-on-white defect).
- Update `email-signature-generator` `.preview-stage` / `.email-mockup-header` so the outer studio chrome adapts cleanly to Dark Mode while preserving an intentionally white email-client paper canvas with readable header text.

### AC2. Eliminate undefined CSS custom properties across all tool stylesheets
- Audit and replace every undefined CSS custom property in `PrivKnife/src/app/` against canonical tokens in `PrivKnife/src/styles/01_utilities/_css-variables.scss`:
  - `--color-border` (38 files) → `--color-border-default`
  - `--color-text` (25 files) → `--color-text-primary`
  - `--color-surface` (18 files) → `--color-bg-surface`
  - `--border-subtle` (14 files) → `--color-border-subtle`
  - `--text-secondary` (10 files) → `--color-text-secondary`
  - `--color-surface-alt` / `--color-bg` / `--bg-subtle` (8 files each) → `--color-bg-subtle` / `--color-bg-base`
  - `--color-card-bg-subtle` (5 files) → `--color-bg-subtle`
- Verify `.braille-callout` on `/tools/braille-ada-sign-generator` renders with light subtle surface + high-contrast text (`>= 4.5:1`) in Light Mode and dark subtle surface + light text (`>= 4.5:1`) in Dark Mode.
- Add a static check (unit test or QA script) confirming zero references to undefined `--color-*` / `--border-*` / `--text-*` / `--bg-*` tokens in `src/app/`.

### AC3. Meet WCAG 2.1 AA contrast on global muted text and privacy badges in both themes
- In `PrivKnife/src/styles/01_utilities/_css-variables.scss` and `_c-badge.scss`:
  - Light `--color-text-muted`: darken from `#94a3b8` (`2.56:1` on `#ffffff`) to `#64748b` or darker (`>= 4.5:1` on `#ffffff` and `#f8fafc`).
  - Dark `--color-text-muted`: lighten from `#64748b` (`3.44:1` on `#131b28`) to `#94a3b8` or lighter (`>= 6.5:1` on `#131b28` and `#0b0f17`).
  - `.c-badge--privacy`: achieve `>= 4.5:1` in Light Mode (e.g., `#047857` on `#d1fae5` = `5.14:1`) and `>= 4.5:1` in Dark Mode (e.g., `#6ee7b7` / `#34d399` text on dark emerald-tinted surface).
- Verify computed contrast ratios in both Light and Dark modes on `/`, `/tools/email-signature-generator`, `/tools/braille-ada-sign-generator`, `/tools/json-sql-formatter`, and `/tools/css-mesh-gradient-maker`.

### AC4. Persist theme selection across reloads with OS preference fallback
- Update `PrivKnife/src/app/components/header/header.ts` (or extract a small `ThemeService` under `src/app/core/storage/`) to persist theme choice in `localStorage` under `privknife_theme` (`'light' | 'dark'`).
- On initial load with no stored key, initialize from `window.matchMedia('(prefers-color-scheme: dark)')`.
- Prevent flash of wrong theme on reload while maintaining strict CSP (`script-src 'self' 'wasm-unsafe-eval'`, no unsafe inline scripts).
- Verify toggling Dark Mode on `/` and executing `location.reload()` preserves `html[data-theme="dark"]` and keeps the header toggle state synchronized.

### AC5. Repair `.c-input__slider` visual track height without sacrificing touch area
- Remove raw `min-height: 38px` track-inflating overrides on `.c-input__slider` in `braille-ada-sign-generator`, `cappuccino-stencil-maker`, `keycap-switch-tester-maker`, `pet-id-tag-generator`, and any other tool stylesheets.
- Style `.c-input__slider` in `_c-input.scss` so the visible track stays `6px` high (using transparent vertical padding with `background-clip: content-box` or styled `::-webkit-slider-runnable-track` / `::-moz-range-track`) while preserving an accessible `>= 38–44px` interactive hit area.

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§3.1, §4.2, §4.4, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
