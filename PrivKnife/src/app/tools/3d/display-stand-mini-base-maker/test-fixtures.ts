import { DEFAULT_DISPLAY_STAND_OPTIONS, DisplayStandMiniBaseOptions } from './types';

export const MINI_BASE_32MM_10PACK_FIXTURE: DisplayStandMiniBaseOptions = {
  ...DEFAULT_DISPLAY_STAND_OPTIONS,
  mode: 'mini_base',
  baseShape: 'round',
  baseWidthMm: 32,
  baseDepthMm: 32,
  baseHeightMm: 3.5,
  includeMagnetPocket: true,
  magnetDiameterMm: 6,
  magnetThicknessMm: 2.0,
  copyCount: 10,
};

export const OVAL_BASE_SINGLE_FIXTURE: DisplayStandMiniBaseOptions = {
  ...DEFAULT_DISPLAY_STAND_OPTIONS,
  mode: 'mini_base',
  baseShape: 'oval',
  baseWidthMm: 60,
  baseDepthMm: 35,
  baseHeightMm: 4.0,
  includeMagnetPocket: true,
  magnetDiameterMm: 8,
  magnetThicknessMm: 2.0,
  includeSlottaSlot: true,
  copyCount: 1,
};

export const PSA_SLAB_EASEL_FIXTURE: DisplayStandMiniBaseOptions = {
  ...DEFAULT_DISPLAY_STAND_OPTIONS,
  mode: 'collector_easel',
  standWidthMm: 75,
  itemThicknessMm: 7.0,
  backrestHeightMm: 100,
  tiltAngleDeg: 18,
  includeCableNotch: true,
};

export const DISPLAY_RISER_3TIER_FIXTURE: DisplayStandMiniBaseOptions = {
  ...DEFAULT_DISPLAY_STAND_OPTIONS,
  mode: 'display_riser',
  tierCount: 3,
  riserWidthMm: 180,
  tierDepthMm: 45,
  tierStepHeightMm: 30,
};

export const CONTROLLER_CRADLE_FIXTURE: DisplayStandMiniBaseOptions = {
  ...DEFAULT_DISPLAY_STAND_OPTIONS,
  mode: 'controller_stand',
  gripWidthMm: 68,
  cradleDepthMm: 34,
  standLabel: 'PS5 PRO',
};

export const INVALID_MAGNET_ROOF_FIXTURE: DisplayStandMiniBaseOptions = {
  ...DEFAULT_DISPLAY_STAND_OPTIONS,
  mode: 'mini_base',
  baseHeightMm: 3.4,
  includeMagnetPocket: true,
  magnetThicknessMm: 3.2,
};
