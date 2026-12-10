import {
  BUILD_PLATE_PRESETS,
  BuildPlateFitResult,
  BuildPlatePresetId,
  BuildPlateProfile,
  DEFAULT_BUILD_PLATE_PROFILE,
  ModelDimensionsMm,
} from './build-plate-types';

function clampAxis(value: number): number {
  return Number.isFinite(value) ? Math.min(500, Math.max(100, Math.round(value))) : 256;
}

export function profileForPreset(
  presetId: BuildPlatePresetId,
  showVolumeCage = false
): BuildPlateProfile {
  if (presetId === 'none') {
    return { ...DEFAULT_BUILD_PLATE_PROFILE, presetId: 'none', showVolumeCage };
  }
  const found = BUILD_PLATE_PRESETS.find((p) => p.id === presetId);
  if (!found) {
    return { ...DEFAULT_BUILD_PLATE_PROFILE, presetId, showVolumeCage };
  }
  return {
    presetId: found.id,
    widthMm: found.widthMm,
    depthMm: found.depthMm,
    heightMm: found.heightMm,
    showVolumeCage,
  };
}

export function clampCustomProfile(profile: BuildPlateProfile): BuildPlateProfile {
  return {
    ...profile,
    widthMm: clampAxis(profile.widthMm),
    depthMm: clampAxis(profile.depthMm),
    heightMm: clampAxis(profile.heightMm),
  };
}

export function evaluateBuildPlateFit(
  dimensions: ModelDimensionsMm,
  rawProfile: BuildPlateProfile
): BuildPlateFitResult {
  const w = Math.max(0, Number.isFinite(dimensions.widthMm) ? dimensions.widthMm : 0);
  const d = Math.max(0, Number.isFinite(dimensions.depthMm) ? dimensions.depthMm : 0);
  const h = Math.max(0, Number.isFinite(dimensions.heightMm) ? dimensions.heightMm : 0);

  if (rawProfile.presetId === 'none') {
    return {
      active: false,
      fits: true,
      fitsRotated90: false,
      modelWidthMm: Math.round(w * 10) / 10,
      modelDepthMm: Math.round(d * 10) / 10,
      modelHeightMm: Math.round(h * 10) / 10,
      overflowXMm: 0,
      overflowYMm: 0,
      overflowZMm: 0,
      bedCoveragePercent: 0,
    };
  }

  const profile =
    rawProfile.presetId === 'custom'
      ? clampCustomProfile(rawProfile)
      : profileForPreset(rawProfile.presetId, rawProfile.showVolumeCage);

  const bedW = profile.widthMm;
  const bedD = profile.depthMm;
  const bedH = profile.heightMm;
  const eps = 0.05;

  const fitsZ = h <= bedH + eps;
  const fitsNativeXY = w <= bedW + eps && d <= bedD + eps;
  const fitsRotatedXY = d <= bedW + eps && w <= bedD + eps;

  const fits = fitsZ && (fitsNativeXY || fitsRotatedXY);
  const fitsRotated90 = fits && !fitsNativeXY && fitsRotatedXY;

  let overflowXMm = 0;
  let overflowYMm = 0;
  if (!fitsNativeXY && !fitsRotatedXY) {
    const overNativeX = Math.max(0, w - bedW);
    const overNativeY = Math.max(0, d - bedD);
    const overRotX = Math.max(0, d - bedW);
    const overRotY = Math.max(0, w - bedD);
    if (overRotX + overRotY < overNativeX + overNativeY) {
      overflowXMm = overRotX;
      overflowYMm = overRotY;
    } else {
      overflowXMm = overNativeX;
      overflowYMm = overNativeY;
    }
  }
  const overflowZMm = Math.max(0, h - bedH);

  const bedArea = bedW * bedD;
  const bedCoveragePercent = bedArea > 0 ? Math.min(999, Math.round(((w * d) / bedArea) * 1000) / 10) : 0;

  return {
    active: true,
    fits,
    fitsRotated90,
    modelWidthMm: Math.round(w * 10) / 10,
    modelDepthMm: Math.round(d * 10) / 10,
    modelHeightMm: Math.round(h * 10) / 10,
    overflowXMm: overflowXMm > eps ? Math.round(overflowXMm * 10) / 10 : 0,
    overflowYMm: overflowYMm > eps ? Math.round(overflowYMm * 10) / 10 : 0,
    overflowZMm: overflowZMm > eps ? Math.round(overflowZMm * 10) / 10 : 0,
    bedCoveragePercent,
  };
}
