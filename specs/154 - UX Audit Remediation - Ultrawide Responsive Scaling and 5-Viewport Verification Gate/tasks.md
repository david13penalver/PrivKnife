# Spec 154 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

- [x] AC1 · Expand `.l-page__body`, `.c-header__inner`, `.c-footer__inner`, and restrictive tool caps (`home.ts`, `pdf-merger`, `csv-converter`) to `1600–1800px` at `2xl` (`1536px+`) while keeping `/privacy` and `/terms` prose at `70ch–75ch`.
- [x] AC2 · Add 4-column Home grid (`repeat(4, 1fr)`) at `2xl` in `_l-columns.scss` / `home.ts`, and allow multi-pane / 3D preview viewports (`pdf-visual-compare`, `diff-checker`, `video-to-gif`, `gridfinity-bin-generator`, `3d-qr-stand`, `email-signature-generator`, `invoice-maker`) to scale wider above `1536px`.
- [x] AC3 · Add and execute the automated 95-route × 5-viewport (EN/ES, Light/Dark, fresh-load + resize) verification script against `qa/secure-preview.mjs` and confirm all assertions pass.
- [x] AC4 · Record post-remediation scores and evidence in `UX_AUDIT_REPORT.md`.

## Close the spec

- [x] Run `npm run build`, `npm run qa:bundle-budget`, `npm run qa:security:browser`, `npm run qa:smoke`, `npm run qa:smoke:es`, and `npm test -- --watch=false`.
- [x] Mark Spec 154 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`feat(responsive): ...`).
