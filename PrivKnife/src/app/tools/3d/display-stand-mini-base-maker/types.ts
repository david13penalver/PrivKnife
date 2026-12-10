export type DisplayStandMode =
  | 'mini_base'
  | 'collector_easel'
  | 'display_riser'
  | 'controller_stand';

export type MiniBaseShape = 'round' | 'oval' | 'square' | 'hex';

export interface DisplayStandMiniBaseOptions {
  [key: string]: string | number | boolean;
  mode: DisplayStandMode;
  clearanceMm: number;
  // Miniature base
  baseShape: MiniBaseShape;
  baseWidthMm: number;
  baseDepthMm: number;
  baseHeightMm: number;
  includeMagnetPocket: boolean;
  magnetDiameterMm: number;
  magnetThicknessMm: number;
  includeSlottaSlot: boolean;
  copyCount: number;
  // Collector easel
  standWidthMm: number;
  itemThicknessMm: number;
  backrestHeightMm: number;
  tiltAngleDeg: number;
  includeCableNotch: boolean;
  // Display riser
  tierCount: number;
  riserWidthMm: number;
  tierDepthMm: number;
  tierStepHeightMm: number;
  // Controller stand
  gripWidthMm: number;
  cradleDepthMm: number;
  standLabel: string;
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export const DEFAULT_DISPLAY_STAND_OPTIONS: DisplayStandMiniBaseOptions = {
  mode: 'mini_base',
  clearanceMm: 0.2,
  baseShape: 'round',
  baseWidthMm: 32,
  baseDepthMm: 32,
  baseHeightMm: 3.5,
  includeMagnetPocket: true,
  magnetDiameterMm: 6,
  magnetThicknessMm: 2.0,
  includeSlottaSlot: false,
  copyCount: 10,
  standWidthMm: 80,
  itemThicknessMm: 7.0,
  backrestHeightMm: 95,
  tiltAngleDeg: 18,
  includeCableNotch: true,
  tierCount: 3,
  riserWidthMm: 180,
  tierDepthMm: 45,
  tierStepHeightMm: 30,
  gripWidthMm: 68,
  cradleDepthMm: 34,
  standLabel: 'GAMING',
  bodyColorHex: '#334155',
  labelColorHex: '#38BDF8',
};

export interface DisplayStandMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
