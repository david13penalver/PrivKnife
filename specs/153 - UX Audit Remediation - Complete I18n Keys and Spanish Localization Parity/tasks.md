# Spec 153 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

- [ ] AC1 · Add `common.interactiveViewport` to all locale files under `src/app/core/i18n/locales/` and verify `cappuccino-stencil-maker`, `hsw-insert-adapter`, `keycap-switch-tester-maker`, and `pet-id-tag-generator`.
- [ ] AC2 · Extract and translate all hardcoded English UI strings in `/tools/json-sql-formatter`.
- [ ] AC2 · Extract and translate all hardcoded English UI strings in `/tools/email-signature-generator`.
- [ ] AC2 · Extract and translate all hardcoded English UI strings in `/tools/pet-id-tag-generator` and fix its duplicate `"3."` section numbering.
- [ ] AC2 · Scan remaining tools across `src/app/tools/` for hardcoded English labels/placeholders/buttons in Spanish mode and localize them.
- [ ] AC3 · Verify `0px` horizontal overflow at `390×844` and `0` card clipping at `768×1024` in Spanish (`es`) after translation expansion.
- [ ] AC4 · Verify `node audit-locales.cjs` passes cleanly and add raw-i18n-key regression check.

## Close the spec

- [ ] Run `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke:es`, and `npm test -- --watch=false`.
- [ ] Mark Spec 153 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(i18n): ...`).
