# Spec 155 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

## AC1 · Master Red Square + White Tick design
- [ ] Design canonical `64×64` SVG mark (rounded crimson square + bold geometric white tick `✓`) and verify optical legibility down to `16×16px` in Light and Dark modes.

## AC2 · Reusable `<app-brand-logo>` & in-app replacements
- [ ] Create standalone `<app-brand-logo>` component (`src/app/components/brand-logo/brand-logo.ts`) with BEM styling and unit tests.
- [ ] Replace `<div class="c-header__logo">🇨🇭</div>` in `src/app/components/header/header.ts` and update `src/styles/04_components/_c-header.scss`.
- [ ] Replace the Swiss cross SVG in `src/app/pages/not-found/not-found.ts` with the new red-square white-tick illustration + 404 badge.
- [ ] Document `<app-brand-logo>` in `src/app/pages/showcase/showcase.ts` (`/ui-kit`).

## AC3 · Favicon, PWA & Open Graph asset suite (`PrivKnife/public/`)
- [ ] Replace `PrivKnife/public/favicon.svg` with the canonical red-square white-tick SVG.
- [ ] Regenerate `PrivKnife/public/favicon.ico` (`16×16`, `32×32`, `48×48`).
- [ ] Regenerate `PrivKnife/public/apple-touch-icon.png` (`180×180`).
- [ ] Generate `PrivKnife/public/icon-192.png` (`192×192`) and `PrivKnife/public/icon-512.png` (`512×512`) and update `PrivKnife/public/site.webmanifest`.
- [ ] Regenerate `PrivKnife/public/og-image.png` (`1200×630`) with the new red-square white-tick brand mark.
- [ ] Verify `PrivKnife/src/index.html` favicon, manifest, and OG/Twitter image links all resolve with HTTP `200`.

## AC4 · Locale ribbons & README cleanup
- [ ] Replace `🇨🇭` in `home.ribbonTools` across all 8 locale files (`en.ts`, `es.ts`, `fr.ts`, `it.ts`, `de.ts`, `zh.ts`, `ja.ts`, `ar.ts`) and run `node audit-locales.cjs`.
- [ ] Remove `🇨🇭` from `README.md` top heading.

## AC5 · Verification & close
- [ ] Verify static search finds `0` remaining `🇨🇭` / Swiss-cross brand references in `PrivKnife/src/`, `PrivKnife/public/`, and `README.md`.
- [ ] Visually verify `/`, `/non-existent-route-404`, `/ui-kit`, `/favicon.svg`, `/apple-touch-icon.png`, `/og-image.png`, and `/site.webmanifest` in the live browser (Light & Dark, Mobile/Tablet/Desktop).
- [ ] Run `npm run build`, `npm run qa:bundle-budget`, `npm run qa:security:browser`, and `npm test -- --watch=false`.
- [ ] Mark Spec 155 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`feat(brand): ...`).
