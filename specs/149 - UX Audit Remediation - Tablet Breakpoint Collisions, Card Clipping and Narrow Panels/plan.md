# Spec 149 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Repair `braille-ada-sign-generator.component.scss` (`.btn-grid-3` button wrapping/column rules + workspace split breakpoint above `768px`) and verify zero clipping or overlap at `768×1024`.
2. Audit the 6 confirmed narrow-panel tools (`email-signature-generator`, `csv-vector-chart-builder`, `emergency-recovery-kit`, `floor-plan-furniture-scaler`, `passport-biometric-photo`, `pdf-image-converter`), `gridfinity-bin-generator`, and `.l-columns--12` PDF split studios so vertical tablet (`768×1024`) stacks cleanly or allocates usable panel widths (`>= 260px`).
3. Update all 15 `@media (max-width: 1024px)` declarations in `PrivKnife/src/app/tools/` to `@media (max-width: 1023px)` (or `max-width: 900px` where appropriate) and verify side-by-side rendering with `0px` horizontal overflow at `1024×768`.
4. Fix contact link inline wrapping/overlap in `email-signature-generator/engine.ts` and update unit tests.
5. Verify all affected routes in the live browser at `768×1024`, `1024×768`, and `1440×900`.

## Verification

Run from `PrivKnife/`:
- `npm run build`
- `npm run qa:bundle-budget`
- `npm test -- --watch=false`
- Live browser checks at `768×1024` and `1024×768` confirming zero `.c-card` button clipping, zero interactive overlaps, zero narrow `<260px` primary panels, and side-by-side layout across all 15 updated routes.
