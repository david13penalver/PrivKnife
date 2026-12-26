# Spec 156 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

## AC1 · Braille ADA Sign Generator 3D Viewport Lifecycle
- [ ] Implement `AfterViewInit` in `PrivKnife/src/app/tools/3d/braille-ada-sign-generator/braille-ada-sign-generator.component.ts` and move `initThree()` + initial `updatePreviewMesh()` from `ngOnInit()` to `ngAfterViewInit()`.
- [ ] Update `renderer.setSize(w, h, false)` in `initThree()` and `ResizeObserver` so responsive resizes (`1440px → 390px`) produce `0px` horizontal overflow.
- [ ] Verify the 3D sign plaque, raised tactile letters/pictogram, and Braille domes render visibly on initial load and after switching presets.

## AC2 · Pet ID Tag Preset Chip Localization
- [ ] Add `presets` translations (`classic_dog_bone`, `silent_collar_slide_20mm`, `cat_heart_charm`, `tactical_k9_shield`, `modern_geometric_hex`) to `src/app/core/i18n/locales/en-tools/petIdTagGenerator.ts` and `src/app/core/i18n/locales/{es,fr,de,it,ja,zh,ar}.ts`.
- [ ] Render localized preset labels in `src/app/tools/3d/pet-id-tag-generator/pet-id-tag-generator.component.ts` via `translate` pipe.
- [ ] Verify `node audit-locales.cjs` passes with `missing: []`.

## AC3 · Tests, Visual Verification & Close
- [ ] Update unit tests in `braille-ada-sign-generator.component.spec.ts` and `pet-id-tag-generator.component.spec.ts`.
- [ ] Run `npm run build`, `npm run qa:bundle-budget`, `npm run qa:test`, targeted Vitest specs, and live browser verification on `/tools/braille-ada-sign-generator` and `/tools/pet-id-tag-generator` (`en` & `es`).
- [ ] Mark Spec 156 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(3d): ...`).
