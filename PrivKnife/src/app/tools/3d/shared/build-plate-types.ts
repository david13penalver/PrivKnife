export type BuildPlatePresetId =
  | 'none'
  | 'a1_mini'
  | 'ender3'
  | 'prusa_mk4'
  | 'bambu_256'
  | 'voron_300'
  | 'voron_350'
  | 'custom';

export interface BuildPlatePreset {
  id: Exclude<BuildPlatePresetId, 'none' | 'custom'>;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export const BUILD_PLATE_PRESETS: readonly BuildPlatePreset[] = [
  { id: 'a1_mini', widthMm: 180, depthMm: 180, heightMm: 180 },
  { id: 'ender3', widthMm: 220, depthMm: 220, heightMm: 250 },
  { id: 'prusa_mk4', widthMm: 250, depthMm: 210, heightMm: 220 },
  { id: 'bambu_256', widthMm: 256, depthMm: 256, heightMm: 256 },
  { id: 'voron_300', widthMm: 300, depthMm: 300, heightMm: 300 },
  { id: 'voron_350', widthMm: 350, depthMm: 350, heightMm: 350 },
];

export interface BuildPlateProfile {
  presetId: BuildPlatePresetId;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  showVolumeCage: boolean;
}

export const DEFAULT_BUILD_PLATE_PROFILE: BuildPlateProfile = {
  presetId: 'bambu_256',
  widthMm: 256,
  depthMm: 256,
  heightMm: 256,
  showVolumeCage: false,
};

export interface ModelDimensionsMm {
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export interface BuildPlateFitResult {
  active: boolean;
  fits: boolean;
  fitsRotated90: boolean;
  modelWidthMm: number;
  modelDepthMm: number;
  modelHeightMm: number;
  overflowXMm: number;
  overflowYMm: number;
  overflowZMm: number;
  bedCoveragePercent: number;
}
