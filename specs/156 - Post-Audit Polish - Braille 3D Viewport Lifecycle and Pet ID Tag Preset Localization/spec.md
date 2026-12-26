# Spec 156 · Post-Audit Polish — Braille 3D Viewport Lifecycle and Pet ID Tag Preset Localization

**Prerequisites** · [153](../153%20-%20UX%20Audit%20Remediation%20-%20Complete%20I18n%20Keys%20and%20Spanish%20Localization%20Parity/spec.md), [154](../154%20-%20UX%20Audit%20Remediation%20-%20Ultrawide%20Responsive%20Scaling%20and%205-Viewport%20Verification%20Gate/spec.md)

## Scope

Resolve the two remaining defects observed during the live post-remediation browser audit of `http://localhost:4200/`:

1. **Blank 3D WebGL viewport on `/tools/braille-ada-sign-generator` (root cause verified in source)**:
   - `PrivKnife/src/app/tools/3d/braille-ada-sign-generator/braille-ada-sign-generator.component.ts` declares `@ViewChild('previewCanvas', { static: false })` and `@ViewChild('canvasWrapper', { static: false })` (lines 434–438), yet calls `this.initThree()` and `this.updatePreviewMesh()` inside `ngOnInit()` (lines 501–502) instead of `ngAfterViewInit()`.
   - Because `{ static: false }` queries are `undefined` during `ngOnInit()`, `initThree()` exits immediately on `if (!this.previewCanvas || !this.canvasWrapper) return;`, `signGroup` is never created, and the `<canvas>` remains permanently blank dark-navy (`#0f172a`) across every browser and viewport.
   - In addition, `this.renderer.setSize(width, height)` (lines 745 and 774) omits the third argument `false` (`updateStyle = false`), risking inline pixel-width locking on dynamic resize.

2. **English fixture preset chip labels leaking into non-English locales on `/tools/pet-id-tag-generator`**:
   - While all headings (`1.`, `2.`, `3.`), labels, buttons, and `common.interactiveViewport` on `/tools/pet-id-tag-generator` were localized in Spec 153, the 5 preset chips rendered from `PET_TAG_PRESETS` (`PrivKnife/src/app/tools/3d/pet-id-tag-generator/test-fixtures.ts`) still display hardcoded English `preset.name` strings (`Classic Dog Bone Charm`, `Silent Collar Slide-On (20mm / 3/4")`, `Sweet Kitten Heart Charm`, `Tactical K9 Shield Tag`, `Modern Hexagon Tag`) in Spanish and all other non-English locales.

## Acceptance criteria

### AC1. Initialize and render the 3D ADA Braille sign mesh in `ngAfterViewInit()`
- Update `PrivKnife/src/app/tools/3d/braille-ada-sign-generator/braille-ada-sign-generator.component.ts` to implement `AfterViewInit` (`ngAfterViewInit()`), moving `this.initThree()` and the initial `this.updatePreviewMesh()` call out of `ngOnInit()` into `ngAfterViewInit()` (matching `under-desk-clamp-generator`, `skadis-pegboard-maker`, and `geometric-plant-pot`).
- Use `this.renderer.setSize(width, height, false)` during initialization and inside `ResizeObserver` so responsive container shrinkage (including `1440px → 390px`) stays fluid with `0px` horizontal overflow.
- Verify the Three.js scene renders visible base plaque, raised tactile typography/pictogram, and Braille dome meshes on initial page load (non-uniform rendered canvas pixels, not a solid `#0f172a` rectangle), and interactively updates when toggling presets or changing title text.
- Preserve strict Three.js memory hygiene (`disposeThreeObjects()`, `renderer.dispose()`, `cancelAnimationFrame`, `resizeObserver.disconnect()`, and `URL.revokeObjectURL`) in `ngOnDestroy()`.

### AC2. Localize all 5 Pet ID Tag preset chips across all 8 supported locales
- Add preset translation keys under `tools.petIdTagGenerator.presets.*` (`classic_dog_bone`, `silent_collar_slide_20mm`, `cat_heart_charm`, `tactical_k9_shield`, `modern_geometric_hex`) in:
  - `PrivKnife/src/app/core/i18n/locales/en-tools/petIdTagGenerator.ts`
  - `PrivKnife/src/app/core/i18n/locales/{es,fr,de,it,ja,zh,ar}.ts`
- Update `PrivKnife/src/app/tools/3d/pet-id-tag-generator/pet-id-tag-generator.component.ts` so preset chip buttons render `{{ ('tools.petIdTagGenerator.presets.' + preset.id) | translate }}` (with graceful fallback if needed) instead of raw `preset.name`.
- Confirm `node PrivKnife/audit-locales.cjs` passes with `missing: []`, `0` raw i18n keys appear in `en` and `es`, and `0px` horizontal overflow holds on `/tools/pet-id-tag-generator` at `390×844` and `768×1024` in Spanish (`es`).

### AC3. Regression tests and verification gates
- Update/add unit tests in:
  - `PrivKnife/src/app/tools/3d/braille-ada-sign-generator/braille-ada-sign-generator.component.spec.ts` verifying `ngAfterViewInit` triggers preview mesh initialization and `currentMetrics()` updates without network calls.
  - `PrivKnife/src/app/tools/3d/pet-id-tag-generator/pet-id-tag-generator.component.spec.ts` verifying preset chips localize reactively when switching between `en` and `es`.
- Verify live in Chromium / built-in browser:
  - `/tools/braille-ada-sign-generator` displays the rendered 3D Braille plaque mesh in Light and Dark modes across `390×844`, `768×1024`, and `1440×900` with `0px` horizontal overflow and `0` console errors.
  - `/tools/pet-id-tag-generator` in Spanish (`es`) renders localized Spanish preset labels with `0` English leakage, `0` raw keys, and `0px` overflow.
- Confirm `npm run build`, `npm run qa:bundle-budget` (`< 300,000` raw initial JS bytes), `npm run qa:test`, and `npm run qa:smoke:es` all pass.

## References

- [UX Audit Remediation Roadmap](../UX_AUDIT_REMEDIATION_ROADMAP.md)
- [AGENTS.md](../../AGENTS.md) (Three.js resource disposal, lazy-loaded tool locales, bundle budget)
- [Implementation plan](plan.md) and [task checklist](tasks.md)
