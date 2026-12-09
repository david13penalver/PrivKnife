# Spec 149 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

## AC1 · `768×1024` clipping & overlap (`braille-ada-sign-generator`)
- [ ] Fix button wrapping (`white-space: normal; min-width: 0`) and grid columns in `braille-ada-sign-generator.component.scss`.
- [ ] Verify zero `.c-card` button clipping and zero `.btn-grid-3` overlap at `768×1024`.

## AC2 · Narrow tablet sub-panels (`768×1024`)
- [ ] Fix narrow `123–149px` sub-panels on `email-signature-generator`, `csv-vector-chart-builder`, `emergency-recovery-kit`, `floor-plan-furniture-scaler`, `passport-biometric-photo`, and `pdf-image-converter`.
- [ ] Fix cramped `269×378px` 3D canvas / HUD wrapping on `gridfinity-bin-generator` and check `.l-columns--12` PDF split studios (`pdf-password-security`, `pdf-cropper-booklet`, `pdf-table-extractor`) at `768×1024`.

## AC3 · Exact 15 `@media (max-width: 1024px)` horizontal-tablet collapses
- [ ] Fix 3D tools (`3d-qr-stand`, `cookie-cutter`, `desk-wedge-nameplate`).
- [ ] Fix Dev & Privacy tools (`crypto-hash-uuid`, `csv-to-sql-json`, `color-palette-extractor`, `css-mesh-gradient-maker`, `calendar-linker`).
- [ ] Fix Media & Audio-Video tools (`favicon-app-icon-suite`, `og-card-maker`, `subtitles-shifter`, `screenshot-mockup`, `background-remover`, `soundwave-art-maker`, `video-to-gif`).
- [ ] Confirm `grep -rn "max-width:\s*1024px" src/app/tools/` returns `0` matches and all 15 tools render side-by-side at `1024×768` with `0px` overflow.

## AC4 · `email-signature-generator` preview links & close
- [ ] Fix overlapping wrapped inline `<a>` links in `src/app/tools/dev/email-signature-generator/engine.ts` and add a unit test.
- [ ] Run `npm run build`, `npm run qa:bundle-budget`, `npm test -- --watch=false`, and live browser verification at `768×1024` and `1024×768`.
- [ ] Mark Spec 149 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(responsive): ...`).
