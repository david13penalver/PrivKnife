# Spec 151 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Update shared global styles first (`_c-header.scss`, `_c-footer.scss`, `_c-button.scss`, `_c-badge.scss`, `_c-input.scss`) to meet `>= 44×44px` touch target sizing on touch/coarse viewports and eliminate the global `10px` font-size floor.
2. Run an automated browser scan across all 95 routes at `390×844` and `768×1024` to list all remaining `< 24×24px` controls, `< 44×44px` touch targets, and `< 12px` readable text nodes after the global stylesheet fixes.
3. Patch tool-specific small controls (`css-mesh-gradient-maker`, `jar-bottle-rack-maker`, `invoice-maker`, `case-unicode-text-studio`, `cron-expression-studio`, `passport-biometric-photo`, `/ui-kit`, and remaining flagged tools) and raise sub-12px component font declarations to `>= 0.75rem`.
4. Re-run the 95-route browser scan at `390×844` and `768×1024` to verify `0 / 95` routes have `< 24×24px` targets, primary controls meet `>= 44×44px`, `0 / 95` routes have `< 12px` readable text, and `0 / 95` routes regress into horizontal overflow.

## Verification

Run from `PrivKnife/`:
- `npm run build`
- `npm run qa:bundle-budget`
- `npm test -- --watch=false`
- Live browser 95-route sweep at `390×844` and `768×1024` verifying touch target dimensions, readable font sizes, and zero horizontal overflow regression.
