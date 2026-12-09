# Spec 147 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Scan `PrivKnife/src/app/` against `PrivKnife/src/styles/01_utilities/_css-variables.scss` to produce the complete list of undefined CSS custom properties and direct `class="c-input"` form elements.
2. Update `_css-variables.scss`, `_c-input.scss`, and `_c-badge.scss` to fix WCAG AA contrast tokens (Light & Dark), style `input.c-input` / `textarea.c-input` / `select.c-input`, and normalize `.c-input__slider` track rendering.
3. Replace undefined CSS variables across all affected tool SCSS/TS files (including `.braille-callout` in `braille-ada-sign-generator` and dark-mode studio chrome in `email-signature-generator`) and remove per-tool `.c-input__slider { min-height: 38px }` overrides.
4. Implement `localStorage` (`privknife_theme`) + `prefers-color-scheme` persistence in `header.ts` / core theme service with unit tests covering reload restoration and fallback behavior.
5. Build production output, serve via `qa/secure-preview.mjs`, and verify Light/Dark computed contrast, reload persistence, and slider rendering in the live browser.

## Verification

Run from `PrivKnife/`:
- `npm run build`
- `npm run qa:bundle-budget`
- `npm test -- --watch=false` (including new theme persistence & CSS token unit tests)
- Live browser check of Light & Dark contrast + reload persistence on `/`, `/tools/email-signature-generator`, `/tools/json-sql-formatter`, `/tools/braille-ada-sign-generator`, and `/tools/css-mesh-gradient-maker`.
