# Spec 149 · Tablet Breakpoint Collisions, Card Clipping and Narrow Panels

**Prerequisites** · [147](../147%20-%20UX%20Audit%20Remediation%20-%20Design%20Tokens,%20Dark%20Mode%20Contrast%20and%20Theme%20Persistence/spec.md), [148](../148%20-%20UX%20Audit%20Remediation%20-%20Mobile%20Horizontal%20Overflow%20and%20Responsive%20Resize%20Containment/spec.md)

## Scope

Eliminate exact-boundary media-query collisions on **Vertical Tablet (`768×1024`)** and **Horizontal Tablet (`1024×768`)**, fix clipped/overlapping buttons inside `.c-card { overflow: hidden }` on `braille-ada-sign-generator`, eliminate narrow `123–149px` split sub-panels and cramped `269×378px` 3D canvases at `768px`, fix all **15 tools** that erroneously collapse to 1 column at `1024px` (`@media (max-width: 1024px)`), and fix overlapping inline `<a>` links in `email-signature-generator`'s preview across all viewports.

## Acceptance criteria

### AC1. Fix `768×1024` card clipping and button overlaps on `braille-ada-sign-generator`
- Allow `.c-button` elements inside `.btn-grid-2` / `.btn-grid-3` (and generally within constrained grid tracks) to wrap (`white-space: normal; min-width: 0; max-width: 100%;`) instead of overflowing or colliding with sibling buttons.
- Adjust the `braille-ada-sign-generator` workspace split breakpoint so `768×1024` does not collide with `.l-columns--12` (`min-width: 768px`), ensuring zero interactive button overlaps (resolving the `124×36px` `.btn-grid-3` overlap) and zero visual clipping inside `.c-card` (Braille Standard `"🌴 CA..."` button and export buttons fully visible).

### AC2. Eliminate narrow sub-panels (`< 260px`) & cramped canvases at `768×1024`
- Audit and adjust multi-column split breakpoints on tools that split too early at `min-width: 768px`, stacking cleanly into 1 column (or balanced proportions) below `900px`/`1024px`:
  - `/tools/email-signature-generator` (was `123px` panel)
  - `/tools/csv-vector-chart-builder` (was `149px` panel)
  - `/tools/emergency-recovery-kit` (was `149px` panel)
  - `/tools/floor-plan-furniture-scaler` (was `149px` panel)
  - `/tools/passport-biometric-photo` (was `149px` panel)
  - `/tools/pdf-image-converter` (was `149px` panel)
  - `/tools/gridfinity-bin-generator` (was `269×378px` tall narrow 3D canvas + wrapped HUD label)
  - Heavy `.l-columns--12` PDF split studios (`pdf-password-security`, `pdf-cropper-booklet`, `pdf-table-extractor`).
- Verify at `768×1024` that no primary sidebar or preview sub-panel (`height > 80px`) is squeezed below `260px` wide and no `.c-card` clips interactive controls.

### AC3. Fix all 15 inclusive `@media (max-width: 1024px)` horizontal-tablet collapses
Change `@media (max-width: 1024px)` to `@media (max-width: 1023px)` (or `max-width: 900px` where side-by-side works cleanly down to `900px+`) across all **exact 15 affected tools** so Horizontal Tablet (`1024×768`) renders side-by-side workspaces instead of collapsing into 1 long column:

1. `src/app/tools/3d/qr-stand-keychain/qr-stand-keychain.component.ts` (`/tools/3d-qr-stand`)
2. `src/app/tools/3d/cookie-cutter/cookie-cutter.component.ts` (`/tools/cookie-cutter`)
3. `src/app/tools/3d/desk-wedge-nameplate/desk-wedge-nameplate.component.ts` (`/tools/desk-wedge-nameplate`)
4. `src/app/tools/privacy/crypto-hash-uuid/crypto-hash-uuid.component.ts` (`/tools/crypto-hash-uuid`)
5. `src/app/tools/dev/csv-converter/csv-converter.component.ts` (`/tools/csv-to-sql-json`)
6. `src/app/tools/dev/color-palette-extractor/color-palette-extractor.component.ts` (`/tools/color-palette-extractor`)
7. `src/app/tools/dev/mesh-gradient-maker/mesh-gradient-maker.component.ts` (`/tools/css-mesh-gradient-maker`)
8. `src/app/tools/dev/calendar-linker/calendar-linker.component.ts` (`/tools/calendar-linker`)
9. `src/app/tools/media/favicon-generator/favicon-generator.component.ts` (`/tools/favicon-app-icon-suite`)
10. `src/app/tools/media/og-card-maker/og-card-maker.component.ts` (`/tools/og-card-maker`)
11. `src/app/tools/media/subtitles-shifter/subtitles-shifter.component.ts` (`/tools/subtitles-shifter`)
12. `src/app/tools/media/screenshot-mockup/screenshot-mockup.component.ts` (`/tools/screenshot-mockup`)
13. `src/app/tools/media/background-remover/background-remover.component.ts` (`/tools/background-remover`)
14. `src/app/tools/audio-video/soundwave-art-maker/soundwave-art-maker.component.ts` (`/tools/soundwave-art-maker`)
15. `src/app/tools/audio-video/video-gif-trimmer/video-gif-trimmer.component.ts` (`/tools/video-to-gif`)

- Verify at `1024×768` that all 15 tools render side-by-side with `0px` horizontal overflow and their preview/canvas columns sit above the `768px` fold (`3d-qr-stand`, `cookie-cutter`, `desk-wedge-nameplate`, `og-card-maker`, `background-remover` no longer buried at `1528–2051px`).

### AC4. Fix overlapping inline `<a>` links in `email-signature-generator` preview
- Update `PrivKnife/src/app/tools/dev/email-signature-generator/engine.ts` so generated contact links (`mailto:`, `tel:`, `https://`) use email-client-safe `display: inline-block` (or table-cell spacing + adequate `line-height`) so wrapped links never overlap bounding boxes across any of the 5 viewports.
- Keep existing unit tests passing and add a test covering wrapped contact link markup.

## References

- [5-Viewport UX & Accessibility Audit Report](../../UX_AUDIT_REPORT.md) (§3.2, §4.2, §4.3, §4.4, §5, §6)
- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
