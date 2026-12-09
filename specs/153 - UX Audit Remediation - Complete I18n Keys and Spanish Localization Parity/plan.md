# Spec 153 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Add `common.interactiveViewport` to all locale files under `PrivKnife/src/app/core/i18n/locales/` and run `node PrivKnife/audit-locales.cjs`.
2. Audit `json-sql-formatter`, `email-signature-generator`, `pet-id-tag-generator` (including duplicate `"3."` section numbering), and scan all remaining tools in `PrivKnife/src/app/tools/` for hardcoded English UI copy not routed through `translate` / `i18n`.
3. Extract all discovered hardcoded strings into `en.ts`, `es.ts`, and any other locale files, keeping key parity intact (`audit-locales.cjs`).
4. Run a full Spanish (`es`) live browser sweep across all 95 routes at `390×844` and `768×1024` verifying `0` raw i18n keys, clean Spanish UI parity, and `0px` horizontal overflow.

## Verification

Run from `PrivKnife/`:
- `node audit-locales.cjs`
- `npm run build`
- `npm run qa:bundle-budget`
- `npm run qa:smoke:es`
- `npm test -- --watch=false`
- Live browser ES sweep verifying `0` raw keys, zero English leakage on verified tools, and `0px` overflow at `390×844` and `768×1024`.
