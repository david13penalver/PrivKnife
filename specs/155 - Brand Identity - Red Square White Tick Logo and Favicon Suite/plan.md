# Spec 155 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Design and verify the canonical `64×64` SVG logo (rounded red square `#f43f5e → #be123c` / `#e11d48` with a bold, optically centered white tick `✓`) at `16px`, `32px`, `36px`, `120px`, and `512px` in both Light and Dark contexts.
2. Author the new `PrivKnife/public/favicon.svg` and generate all raster derivatives (`favicon.ico` multi-size, `apple-touch-icon.png` `180×180`, `icon-192.png`, `icon-512.png`, and `og-image.png` `1200×630`) deterministically; update `PrivKnife/public/site.webmanifest` and check `PrivKnife/src/index.html`.
3. Create the standalone `<app-brand-logo>` component (`src/app/components/brand-logo/brand-logo.ts` + `.spec.ts`) and BEM styles (`src/styles/04_components/_c-brand-logo.scss` or `_c-header.scss`).
4. Replace all in-app brand references: `header.ts` (remove `🇨🇭`), `not-found.ts` (replace Swiss cross illustration), `showcase.ts` (`/ui-kit` brand showcase), all 8 locale files in `src/app/core/i18n/locales/` (`home.ribbonTools`), and root `README.md`.
5. Run unit tests, locale parity checks, production build, bundle-budget/security checks, and live browser visual verification across Light/Dark themes and Mobile/Tablet/Desktop viewports.

## Verification

Run from `PrivKnife/`:
- `node audit-locales.cjs`
- `npm run build`
- `npm run qa:bundle-budget`
- `npm run qa:security:browser`
- `npm test -- --watch=false`
- Live browser visual verification via `node qa/secure-preview.mjs` on `/`, `/non-existent-route-404`, `/ui-kit`, `/favicon.svg`, `/apple-touch-icon.png`, `/og-image.png`, and `/site.webmanifest` in Light and Dark modes.
