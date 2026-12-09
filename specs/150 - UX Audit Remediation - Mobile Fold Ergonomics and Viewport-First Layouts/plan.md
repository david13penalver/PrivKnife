# Spec 150 · Implementation plan

[Acceptance criteria and prerequisites](spec.md) · [Task checklist](tasks.md)

## Work sequence

1. Generate the exact list of all 32 tools whose primary workspace or `<canvas>` currently sits below `y = 844px` on `390×844` (after Spec 148 & 149 fixes).
2. Apply mobile viewport-first ordering (`order: -1` + `260–320px` stage height) or mobile Edit/Preview tabs to the buried 3D and media canvas tools (`lithophane-maker`, `3d-qr-stand`, `cappuccino-stencil-maker`, `cookie-cutter`, `desk-wedge-nameplate`, `device-wall-cradle-maker`, `cable-comb-clip-maker`, `og-card-maker`, `background-remover`, etc.).
3. Refactor `audio-bpm-detector` layout spacing/order so its primary workspace appears above the fold at `390×844`, `1024×768`, and `1440×900`.
4. Compact verbose header/preset blocks on remaining mobile below-fold tools (`crypto-hash-uuid`, etc.) and standardize safe scroll-escape ergonomics around mobile 3D canvases.
5. Verify fold positions and touch-scroll behavior across all 90 tools in the live browser at `390×844`, `768×1024`, `1024×768`, and `1440×900`.

## Verification

Run from `PrivKnife/`:
- `npm run build`
- `npm run qa:bundle-budget`
- `npm test -- --watch=false`
- Live browser fold-position sweep across all 90 tools at `390×844`, `768×1024`, `1024×768`, and `1440×900`, verifying `0` desktop/tablet below-fold workspaces and zero buried 3D canvases on mobile.
