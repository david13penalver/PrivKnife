# Spec 154 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Update `_l-page.scss`, `_c-header.scss`, `_c-footer.scss`, `_l-columns.scss`, `home.ts`, and restrictive tool `max-width` overrides to expand to `1600–1800px` and a 4-column Home grid at `@include mx.responsive("2xl")` (`1536px+`), while keeping `/privacy` and `/terms` prose constrained to `70ch–75ch`.
2. Allow multi-pane and 3D preview studios to scale wider above `1536px` without stretching single-column forms or breaking Three.js aspect ratios.
3. Implement and run the reusable 95-route × 5-viewport automated verification gate against `qa/secure-preview.mjs` covering EN/ES, Light/Dark, fresh load + resize, contrast, touch targets, headings, labels, raw keys, and zero external requests.
4. Run full repository quality gates (`npm run build`, `npm run qa:bundle-budget`, `npm run qa:security:browser`, `npm run qa:smoke`, `npm run qa:smoke:es`, `npm test -- --watch=false`) and append final post-remediation verification results to `UX_AUDIT_REPORT.md`.

## Verification

Run from `PrivKnife/`:
- `npm run build`
- `npm run qa:bundle-budget`
- `npm run qa:security:browser`
- `npm run qa:smoke` and `npm run qa:smoke:es`
- `npm test -- --watch=false`
- Full 95-route × 5-viewport verification script (`0` failures across all acceptance checks).
