# Spec 153 · Complete I18n Keys and Spanish Localization Parity

**Prerequisites** · [148](../148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/spec.md), [152](../152%20-%20UX%20Audit%20Remediation%20-%20Semantic%20Headings,%20Form%20Accessibility%20and%20Home%20Catalog%20UX/spec.md)

## Scope

Eliminate all missing/raw i18n keys across all **95 routes** (specifically `common.interactiveViewport` rendered literally on 4 3D tools) and fix untranslated hardcoded English UI strings leaking into Spanish (`es`) mode discovered during live browser verification (`json-sql-formatter`, `email-signature-generator`, `pet-id-tag-generator`, and any other tool templates/components across all 90 tools), plus fix duplicate section numbering in `pet-id-tag-generator`.

## Acceptance criteria

### AC1. Add missing `common.interactiveViewport` across all locale files
- Add `interactiveViewport` under `common` in every locale file under `PrivKnife/src/app/core/i18n/locales/` (e.g., EN: `"Interactive 3D Viewport"`, ES: `"Visor 3D Interactivo"`, plus all other supported locales).
- Verify `/tools/cappuccino-stencil-maker`, `/tools/hsw-insert-adapter`, `/tools/keycap-switch-tester-maker`, and `/tools/pet-id-tag-generator` render localized headings with **`0` raw i18n keys** across all 95 routes in both EN and ES.

### AC2. Eliminate hardcoded English leakage in Spanish (`es`) mode
- Audit all 90 tool templates and TypeScript view models for hardcoded English labels, buttons, placeholders, tab labels, preset titles, empty states, and section headings, and move them into `PrivKnife/src/app/core/i18n/locales/en.ts` and `es.ts` (keeping all locale files structurally in sync via `audit-locales.cjs`).
- Prioritize all routes confirmed with English leakage during live ES verification:
  - `/tools/json-sql-formatter`: `Open File`, `Indentation`, `2 Spaces`, `Sort Keys A → Z`, `Root Type / Schema`, `Formatted`, `Minify`, `Tree`, `JSONPath Filter`, textarea placeholder, and empty-state instructions.
  - `/tools/email-signature-generator`: form field labels, section headings, action buttons, and mockup chrome labels.
  - `/tools/pet-id-tag-generator`: `"3. Medical Alert..."` and remaining English parameter/preset copy.
- Fix the duplicate section numbering in `/tools/pet-id-tag-generator` (`"3. Estilo de Montaje..."` followed by `"3. Medical Alert..."` → sequential numbering `1, 2, 3, 4...`).

### AC3. Enforce zero mobile overflow regression in Spanish (`es`)
- Because Spanish labels are typically 15–30% longer than English, verify that newly translated Spanish strings do not reintroduce horizontal document overflow (`scrollWidth > innerWidth`) at `390×844` or button clipping at `768×1024`.

### AC4. Add automated locale parity and raw-key regression checks
- Ensure `node PrivKnife/audit-locales.cjs` passes with zero missing keys across all locales.
- Add or extend a browser/unit test check verifying zero visible raw i18n keys (`/\b(common|tools|home|header|footer)\.[a-zA-Z0-9_.]+\b/`) across all 95 routes in both EN and ES.

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§2, §3.4, §5, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- Earlier localization spec: [Spec 95](../95%20-%20Audit%20Remediation%20-%20Complete%20English%20and%20Spanish%20Localization/spec.md)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
