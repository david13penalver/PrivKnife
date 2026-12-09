# Spec 147 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

- [x] AC1 · Update `_c-input.scss` to style `input.c-input`, `textarea.c-input`, and `select.c-input` cleanly in both Light and Dark modes without breaking `.c-input` container wrappers.
- [x] AC1 · Fix `email-signature-generator` Dark Mode studio chrome while preserving a legible email preview canvas.
- [x] AC2 · Replace all undefined CSS custom properties (`--color-border`, `--color-text`, `--color-surface`, `--border-subtle`, `--text-secondary`, `--color-surface-alt`, `--color-bg`, `--bg-subtle`, `--color-card-bg-subtle`) across `PrivKnife/src/app/`.
- [x] AC2 · Verify `.braille-callout` on `/tools/braille-ada-sign-generator` passes WCAG AA (`>= 4.5:1`) in both Light and Dark modes.
- [x] AC2 · Add an automated test/check failing on undefined CSS variable references in `src/app/`.
- [x] AC3 · Update Light and Dark `--color-text-muted` and `.c-badge--privacy` tokens in `_css-variables.scss` / `_c-badge.scss` to meet WCAG 2.1 AA (`>= 4.5:1`).
- [x] AC4 · Persist theme state via `localStorage` (`privknife_theme`) with `prefers-color-scheme` fallback and CSP-safe initialization; add unit tests.
- [x] AC5 · Fix `.c-input__slider` visual track height (`6px`) across `_c-input.scss` and tool stylesheets (`braille-ada-sign-generator`, `cappuccino-stencil-maker`, `keycap-switch-tester-maker`, `pet-id-tag-generator`) while retaining touch hit area.

## Close the spec

- [ ] Verify Light/Dark contrast ratios and Dark Mode reload persistence in live production preview (`npm run build && node qa/secure-preview.mjs`).
- [x] Run `npm run qa:bundle-budget` and unit tests (`npm test -- --watch=false`).
- [x] Mark Spec 147 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(theme): ...`).
