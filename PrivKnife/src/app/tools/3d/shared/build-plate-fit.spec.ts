import { describe, expect, it } from 'vitest';
import { clampCustomProfile, evaluateBuildPlateFit, profileForPreset } from './build-plate-fit';

describe('build-plate-fit (Spec 166 — Seam 1A)', () => {
  it('fits cleanly in native orientation on Bambu 256x256x256', () => {
    const bambu = profileForPreset('bambu_256');
    const res = evaluateBuildPlateFit({ widthMm: 200, depthMm: 200, heightMm: 45 }, bambu);
    expect(res).toMatchObject({
      active: true,
      fits: true,
      fitsRotated90: false,
      overflowXMm: 0,
      overflowYMm: 0,
      overflowZMm: 0,
    });
    expect(res.bedCoveragePercent).toBeGreaterThan(55);
  });

  it('detects 90-degree rotatable fit on asymmetric Prusa MK4 (250x210x220)', () => {
    const prusa = profileForPreset('prusa_mk4');
    const res = evaluateBuildPlateFit({ widthMm: 200, depthMm: 240, heightMm: 30 }, prusa);
    expect(res).toMatchObject({
      active: true,
      fits: true,
      fitsRotated90: true,
      overflowXMm: 0,
      overflowYMm: 0,
      overflowZMm: 0,
    });
  });

  it('reports exact axis overflow when model exceeds both XY orientations or Z height', () => {
    const bambu = profileForPreset('bambu_256');
    const resXY = evaluateBuildPlateFit({ widthMm: 280, depthMm: 190, heightMm: 30 }, bambu);
    expect(resXY.fits).toBe(false);
    expect(resXY.fitsRotated90).toBe(false);
    expect(resXY.overflowXMm).toBeCloseTo(24, 1);
    expect(resXY.overflowYMm).toBe(0);
    expect(resXY.overflowZMm).toBe(0);

    const resZ = evaluateBuildPlateFit({ widthMm: 100, depthMm: 100, heightMm: 290 }, bambu);
    expect(resZ.fits).toBe(false);
    expect(resZ.overflowZMm).toBeCloseTo(34, 1);
  });

  it('returns inactive result for preset none and clamps custom dimensions to [100, 500]', () => {
    const off = evaluateBuildPlateFit(
      { widthMm: 400, depthMm: 400, heightMm: 400 },
      profileForPreset('none')
    );
    expect(off.active).toBe(false);
    expect(off.fits).toBe(true);

    const clamped = clampCustomProfile({
      presetId: 'custom',
      widthMm: 40,
      depthMm: 900,
      heightMm: 250,
      showVolumeCage: true,
    });
    expect(clamped.widthMm).toBe(100);
    expect(clamped.depthMm).toBe(500);
    expect(clamped.heightMm).toBe(250);
  });
});
