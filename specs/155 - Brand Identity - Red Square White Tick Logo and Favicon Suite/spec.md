# Spec 155 · Brand Identity — Red Square White Tick Logo and Favicon Suite

**Prerequisites** · None (independent branding spec; coordinates cleanly with [147](../147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md), [151](../151%20-%20UX%20Audit%20Remediation%20-%20Touch%20Target%20Sizing%20and%20Readable%20Typography%20Floor/spec.md), and [152](../152%20-%20UX%20Audit%20Remediation%20-%20Semantic%20Headings,%20Form%20Accessibility%20and%20Home%20Catalog%20UX/spec.md))

## Scope

Replace all Swiss flag (`🇨🇭`) and Swiss cross (`+`) brand marks across the PrivKnife application, static favicon/PWA/Open Graph assets, localized Home ribbons, and repository branding with an original, legally distinct **PrivKnife Brand Mark**: a **rounded brand-red square containing a bold white checkmark/tick (`✓`)** that evokes both PrivKnife's utility heritage and its "verified private, client-side" promise without reproducing the Swiss national flag or protected Red Cross emblem.

## Complete Inventory of Current Logo & Flag Locations

| Location | Current Asset / Markup | Required Change |
|---|---|---|
| `PrivKnife/public/favicon.svg` | Red rounded square (`id="swissRed"`) + white cross (`+`) + center keyhole | Replace with canonical `64×64` red rounded square + bold white tick (`✓`) SVG |
| `PrivKnife/public/favicon.ico` | Multi-size ICO of the Swiss cross | Regenerate `16×16`, `32×32`, `48×48` ICO from the new tick SVG |
| `PrivKnife/public/apple-touch-icon.png` | `180×180` PNG of the white cross on red square | Regenerate `180×180` PNG with the new red square + white tick |
| `PrivKnife/public/og-image.png` | `1200×630` dark banner featuring the white cross emblem | Regenerate `1200×630` social card featuring the new red square + white tick logo and crisp PrivKnife wordmark/tagline |
| `PrivKnife/public/site.webmanifest` | References `/favicon.svg` and `/apple-touch-icon.png` | Update icon manifest entries (adding `icon-192.png` and `icon-512.png` with safe maskable padding) |
| `PrivKnife/src/app/components/header/header.ts` & `_c-header.scss` | `<div class="c-header__logo" aria-hidden="true">🇨🇭</div>` | Replace `🇨🇭` emoji with reusable standalone `<app-brand-logo>` component rendering the red square + white tick |
| `PrivKnife/src/app/pages/not-found/not-found.ts` | Inline `120×120` SVG with `<!-- Broken/Missing cross illustration -->` | Replace Swiss cross illustration with the new red square + white tick mark paired with the 404 badge overlay |
| `PrivKnife/src/app/core/i18n/locales/{en,es,fr,it,de,zh,ja,ar}.ts` | `home.ribbonTools` starts with `🇨🇭` flag emoji | Replace `🇨🇭` emoji across all 8 locale files with a non-flag emblem/checkmark (`✓`) or brand icon |
| `PrivKnife/src/index.html` | `<link rel="icon">`, `<link rel="apple-touch-icon">`, `og:image`, `twitter:image` | Verify all icon and social preview links point cleanly to the regenerated assets |
| `README.md` | `# PrivKnife 🇨🇭 🛡️` | Remove the `🇨🇭` Swiss flag emoji from the top-level heading |

## Acceptance criteria

### AC1. Design the canonical Red Square + White Tick brand mark
- Design a clean, scalable master vector mark on a `64×64` viewBox (`viewBox="0 0 64 64"`):
  - **Container**: Rounded square using PrivKnife's primary crimson palette (`#e11d48` / subtle `#f43f5e → #be123c` gradient, matching `--color-primary` and `theme_color: "#e11d48"`), with balanced corner radius (`rx="14"` on `52×52` or `rx="16"` full-bleed for maskable icons).
  - **Emblem**: A bold, crisp, optically centered **white checkmark / tick (`✓`)** with sturdy geometric proportions (inspired by Swiss modernist typography and tool precision) — unmistakably a tick/checkmark, never a symmetrical cross (`+`).
  - **Optical legibility**: Remains sharp and recognizable from **`16×16px`** (browser tab favicon) up to `512×512px` (PWA splash) and `1200×630px` (Open Graph banner), with crisp contrast against both Light (`#ffffff`) and Dark (`#0b0f17` / `#131b28`) backgrounds.
  - **Clean SVG hygiene**: Semantic IDs (no `swissRed` or `cross` references), minimal path geometry, zero external fonts or raster embeds, and CSP-safe rendering.

### AC2. Implement `<app-brand-logo>` and replace all in-app logo occurrences
- Create a standalone Angular component `PrivKnife/src/app/components/brand-logo/brand-logo.ts` (`selector: 'app-brand-logo'`, `standalone: true`, `ChangeDetectionStrategy.OnPush`, BEM `.c-brand-logo`) with signal inputs for `size` (e.g., `'sm' | 'md' | 'lg'` or pixel size) and `decorative` (`aria-hidden` vs `role="img"` + `aria-label`).
- Update `PrivKnife/src/app/components/header/header.ts` and `PrivKnife/src/styles/04_components/_c-header.scss` to render `<app-brand-logo>` inside `.c-header__brand` instead of `🇨🇭` (preserving accessible touch height from Spec 151 and clean alignment across all 5 viewports).
- Update `PrivKnife/src/app/pages/not-found/not-found.ts` to replace the inline Swiss cross SVG with the new red-square white-tick emblem (retaining the 404 error badge accent).
- Add a Brand Mark preview entry to `PrivKnife/src/app/pages/showcase/showcase.ts` (`/ui-kit`) documenting the reusable `<app-brand-logo>` component.

### AC3. Regenerate the complete favicon, PWA icon, and Open Graph asset suite
- Update/generate all files under `PrivKnife/public/` from the single canonical SVG master (via a reproducible Node/Canvas or sharp/SVG script so future updates stay deterministic):
  - `PrivKnife/public/favicon.svg`
  - `PrivKnife/public/favicon.ico` (multi-resolution `16×16`, `32×32`, `48×48`)
  - `PrivKnife/public/apple-touch-icon.png` (`180×180`, iOS-safe opaque background)
  - `PrivKnife/public/icon-192.png` (`192×192`, PWA icon)
  - `PrivKnife/public/icon-512.png` (`512×512`, PWA + maskable safe-zone icon)
  - `PrivKnife/public/og-image.png` (`1200×630`, clean social preview card using the new red-square white-tick mark, PrivKnife title, and privacy tagline)
- Update `PrivKnife/public/site.webmanifest` to declare `/favicon.svg`, `/icon-192.png`, `/icon-512.png`, and `/apple-touch-icon.png`, and confirm `PrivKnife/src/index.html` links resolve with HTTP `200` in the production build.

### AC4. Remove Swiss flag emoji from all locale strings and top-level branding
- Replace `🇨🇭` in `home.ribbonTools` across all 8 locale files under `PrivKnife/src/app/core/i18n/locales/` (`en.ts`, `es.ts`, `fr.ts`, `it.ts`, `de.ts`, `zh.ts`, `ja.ts`, `ar.ts`), keeping `node PrivKnife/audit-locales.cjs` passing with full key parity.
- Update `README.md` line 1 (`# PrivKnife 🇨🇭 🛡️`) to remove the Swiss flag emoji.

### AC5. Verify zero legacy Swiss flag/cross assets remain and preserve budgets/security
- Confirm static grep across `PrivKnife/src/`, `PrivKnife/public/`, and `README.md` finds `0` occurrences of `🇨🇭` and `0` Swiss-cross brand assets (`swissRed`, `Broken/Missing cross`).
- Add unit tests for `<app-brand-logo>`, `Header`, and `NotFound` verifying the new SVG mark renders cleanly without `🇨🇭` or cross paths.
- Visually inspect the production build in the live browser across Light & Dark modes at `390×844`, `768×1024`, and `1440×900` on `/`, `/non-existent-route-404`, `/ui-kit`, and direct asset URLs (`/favicon.svg`, `/apple-touch-icon.png`, `/og-image.png`, `/site.webmanifest`).
- Confirm `npm run build`, `npm run qa:bundle-budget` (`< 300,000` raw initial JS bytes), `npm run qa:security:browser`, and `npm test -- --watch=false` all pass.

## References

- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- [AGENTS.md](../../AGENTS.md) (BEM SASS styling, Angular standalone components, bundle budget, CSP)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
