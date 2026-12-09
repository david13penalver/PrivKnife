# Spec 151 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

- [ ] AC1 · Raise `<app-header>` controls (`.c-header__brand`, `.c-lang-selector__button`, theme toggle) and `<app-footer>` links to `>= 44px` hit height on touch viewports.
- [ ] AC2 · Update `_c-button.scss` (`.c-button`, `--small`, `--chip`, `--icon-only`) to `>= 44×44px` under `@media (pointer: coarse)` / touch viewports without introducing overflow or clipping.
- [ ] AC3 · Enlarge `< 24×24px` interactive controls across all 76 affected routes (`css-mesh-gradient-maker`, `jar-bottle-rack-maker`, `invoice-maker`, `case-unicode-text-studio`, `cron-expression-studio`, `passport-biometric-photo`, `/ui-kit`, and all remaining tools) so `0 / 95` routes fail WCAG 2.5.8 AA.
- [ ] AC4 · Raise `.c-lang-selector__chevron` (`10px`) and all component readable text declarations below `0.75rem` / `12px` across `src/styles/` and `src/app/` to `>= 12px`.

## Close the spec

- [ ] Run a 95-route live browser check at `390×844` and `768×1024` confirming `0` `<24px` targets, `>= 44px` touch controls, `>= 12px` readable text, and `0px` horizontal overflow.
- [ ] Run `npm run build`, `npm run qa:bundle-budget`, and `npm test -- --watch=false`.
- [ ] Mark Spec 151 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(a11y): ...`).
