# Spec 156 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. **Fix `BrailleAdaSignGeneratorComponent` Three.js lifecycle (`AC1`)**:
   - Import `AfterViewInit` from `@angular/core` in `PrivKnife/src/app/tools/3d/braille-ada-sign-generator/braille-ada-sign-generator.component.ts` and implement `OnInit, AfterViewInit, OnDestroy`.
   - Keep Web Worker creation in `ngOnInit()`, and move `this.initThree()` and `this.updatePreviewMesh()` into `ngAfterViewInit()`.
   - Update `this.renderer.setSize(width, height, false)` in both `initThree()` and the `ResizeObserver` callback so canvas resizing never locks inline widths.
   - Verify camera framing (`fitCameraToSign()`) centers the rendered sign cleanly at initial load and across preset switches.

2. **Localize `PET_TAG_PRESETS` labels across all 8 locales (`AC2`)**:
   - Add `presets: { classic_dog_bone, silent_collar_slide_20mm, cat_heart_charm, tactical_k9_shield, modern_geometric_hex }` to `PrivKnife/src/app/core/i18n/locales/en-tools/petIdTagGenerator.ts` (lazy-loaded English detail chunk — `0` extra initial JS bytes) and matching localized entries to `es.ts`, `fr.ts`, `de.ts`, `it.ts`, `ja.ts`, `zh.ts`, and `ar.ts`.
   - Update the preset button template in `PrivKnife/src/app/tools/3d/pet-id-tag-generator/pet-id-tag-generator.component.ts` to bind `{{ ('tools.petIdTagGenerator.presets.' + preset.id) | translate }}`.

3. **Add unit tests and verify live rendering (`AC3`)**:
   - Update `braille-ada-sign-generator.component.spec.ts` and `pet-id-tag-generator.component.spec.ts`.
   - Run `node audit-locales.cjs`, targeted Vitest specs, `npm run build`, `npm run qa:bundle-budget`, `npm run qa:test`, and `qa/smoke.mjs` (`en` & `es`).
   - Visually inspect `/tools/braille-ada-sign-generator` (confirming visible 3D sign mesh on load and after resize) and `/tools/pet-id-tag-generator` in Spanish (`es`) confirming localized preset chips and `0px` overflow.

## Verification

Run from `PrivKnife/`:
- `node audit-locales.cjs`
- `npx ng test --watch=false --include=src/app/tools/3d/braille-ada-sign-generator/*.spec.ts --include=src/app/tools/3d/pet-id-tag-generator/*.spec.ts`
- `npm run build`
- `npm run qa:bundle-budget`
- `npm run qa:test`
- Live browser visual verification on `/tools/braille-ada-sign-generator` (3D mesh visible) and `/tools/pet-id-tag-generator` (`es` localized preset chips, `0` raw keys, `0px` overflow).
