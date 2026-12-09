# Spec 150 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

## AC1 · Mobile & tablet viewport-first canvas ordering
- [x] Reorder preview above controls (`order: -1` + compact mobile stage height) on `lithophane-maker`, `3d-qr-stand`, `cappuccino-stencil-maker`, `cookie-cutter`, `desk-wedge-nameplate`, `device-wall-cradle-maker`, and `cable-comb-clip-maker`.
- [x] Reorder preview above controls on `og-card-maker` and `background-remover`.
- [x] Audit all remaining 3D/canvas tools to ensure `<canvas>` starts above `844px` on `390×844` and above `1024px` on `768×1024`.

## AC2 · Remaining mobile below-fold workspaces
- [x] Compact header/intro/preset vertical footprint on `crypto-hash-uuid` and remaining mobile below-fold tools so primary interactive inputs/dropzones appear above or at the `844px` fold.

## AC3 · `audio-bpm-detector` across 3 viewports
- [x] Refactor `src/app/tools/audio-video/bpm-tap-detector/` so primary workspace sits above the fold on `390×844`, `1024×768`, and `1440×900`.

## AC4 · Mobile 3D touch-scroll ergonomics & close
- [x] Cap mobile 3D viewport heights (`260–320px`) and ensure consistent scroll gutters / optional orbit lock across all 27 3D tools.
- [x] Verify fold coordinates in live production preview across `390×844`, `768×1024`, `1024×768`, and `1440×900`, plus `npm run build` and `npm run qa:bundle-budget`.
- [x] Mark Spec 150 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(ux): ...`).
