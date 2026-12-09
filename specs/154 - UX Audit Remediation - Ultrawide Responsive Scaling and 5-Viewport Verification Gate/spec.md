# Spec 154 · Ultrawide Responsive Scaling and 5-Viewport Verification Gate

**Prerequisites** · [147](../147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md)–[153](../153%20-%20UX%20Audit%20Remediation%20-%20Complete%20I18n%20Keys%20and%20Spanish%20Localization%20Parity/spec.md)

## Scope

Unlock fluid **Ultrawide Desktop (`2560×1080` and `3440×1440`)** utilization using PrivKnife's existing `"xl": 1280px` and `"2xl": 1536px` SASS breakpoints without sacrificing prose readability, and execute the final **95-route × 5-viewport release verification gate** closing the entire [`UX_AUDIT_REPORT.md`](../../UX_AUDIT_REPORT.md) remediation wave.

## Acceptance criteria

### AC1. Expand page, header, and footer containers at `2xl` (`1536px+`)
- Update `_l-page.scss`, `_c-header.scss`, `_c-footer.scss`, and hardcoded tool container caps (`home.ts` `1200px`, `pdf-merger` / `csv-converter` `1100px`) to scale cleanly up to `max-width: 1600px–1800px` at `@include mx.responsive("2xl")` (`>= 1536px`).
- Preserve comfortable reading measure (`max-width: 70ch–75ch`) on long-form text pages (`/privacy`, `/terms`) so prose never stretches unreadably across ultrawide monitors.
- Lift horizontal viewport utilization from `50.0%` → `>= 62%` at `2560×1080` and from `37.2%` → `>= 46%` at `3440×1440`.

### AC2. Add 4-column Home catalog grid and wider multi-pane/3D viewports at `2xl` (`1536px+`)
- Extend `_l-columns.scss` and `home.ts` to render a **4-column tool card grid** (`repeat(4, 1fr)`) at `@include mx.responsive("2xl")` (`>= 1536px`) while keeping `1` col on mobile, `2` cols at `md` (`768px`), and `3` cols at `lg` (`1024px`).
- Allow split-pane comparison, media, and 3D studios (`pdf-visual-compare`, `diff-checker`, `video-to-gif`, `gridfinity-bin-generator`, `3d-qr-stand`, `email-signature-generator`, `invoice-maker`) to expand their preview/canvas panes proportionally above `1536px` (exceeding the previous `532–693px` desktop ceiling).

### AC3. Add reusable 5-viewport × 95-route QA verification script
- Add an automated QA verification script (or extend `PrivKnife/qa/`) that serves the production build via `qa/secure-preview.mjs` and checks all **95 routes** across all **5 viewports** (`390×844`, `768×1024`, `1024×768`, `1440×900`, `2560×1080`, plus `3440×1440` on `/`) in both EN and ES and Light and Dark modes, asserting:
  1. `95 / 95` HTTP `200`, `0` uncaught console errors, `0` external network requests.
  2. `0 / 95` horizontal document overflows on fresh load AND desktop→mobile dynamic resize.
  3. `0` `.c-card` clipped buttons or interactive element overlaps.
  4. `0 / 95` routes with `< 24×24px` interactive targets; header & touch controls `>= 44×44px`; `0 / 95` routes with readable font sizes `< 12px`.
  5. `95 / 95` routes with exactly `1` `<h1>`, `0` skipped heading levels, `0` unlabeled form controls, `0` raw i18n keys.
  6. WCAG 2.1 AA contrast (`>= 4.5:1`) on Light/Dark inputs, muted text, `.c-badge--privacy`, and `.braille-callout`, plus Dark Mode reload persistence.
  7. `npm run qa:bundle-budget` (`< 300,000` raw initial JS bytes) and `npm run qa:security:browser` passing.

### AC4. Update [`UX_AUDIT_REPORT.md`](../../UX_AUDIT_REPORT.md) with post-remediation verification evidence
- Record final post-remediation pass results and updated grades across all 5 form factors so the audit report reflects the verified release baseline.

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§1, §4.5, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
