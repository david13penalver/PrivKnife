# Spec 148 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

## AC1 · Fresh-load `390×844` overflow routes (EN & ES)
- [x] Fix `/tools/drawer-divider-grid-maker` (`+141px`).
- [x] Fix `/tools/json-sql-formatter` (`+118px`, including Sample loaded state).
- [x] Fix `/tools/pdf-repair-metadata` (`+52px`).
- [x] Fix `/tools/pdf-watermark-numbering` (`+44px`).
- [x] Fix `/tools/regex-tester-debugger` (`+28px`).
- [x] Fix `/tools/pdf-form-studio` (`+25px`).
- [x] Fix `/tools/pdf-cropper-booklet` (`+20px`).
- [x] Fix `/tools/pdf-compressor` (`+53px` ES fresh load & `+69px` resize).

## AC2 · Dynamic desktop→mobile (`1440px → 390px`) resize overflow routes
- [x] Fix `/tools/knob-dial-handwheel-maker` (`+219px`).
- [x] Fix `/tools/cable-comb-clip-maker` (`+153px`).
- [x] Fix `/tools/washer-spacer-shim-maker` (`+140px`).
- [x] Fix `/tools/tool-bit-holder-maker` (`+135px`).
- [x] Fix `/tools/device-wall-cradle-maker` (`+124px`).
- [x] Fix `/tools/rugged-hinged-box-maker` (`+121px`).
- [x] Fix `/tools/battery-sdcard-case-maker` (`+117px`).
- [x] Fix `/tools/pdf-to-word-markdown` (`+7px`).

## AC3 & AC4 · Full sweep & close
- [x] Verify `0 / 95` horizontal overflows across all 5 viewports on fresh load and resize in EN & ES (including `320px` check on shared Spec 139 routes).
- [x] Run `npm run build`, `npm run qa:bundle-budget`, `npm run qa:smoke`, and `npm run qa:smoke:es`.
- [x] Mark Spec 148 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(responsive): ...`).
