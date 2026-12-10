export type CompliantClipMode = 'bag_clip' | 'pipe_snap_clamp' | 'zip_tie_anchor';
export type FilamentFlexProfile = 'pla' | 'petg' | 'asa';
export type ClampMountStyle = 'screw_center' | 'screw_ears' | 'adhesive';

export interface CompliantClipClampOptions {
  [key: string]: string | number | boolean;
  mode: CompliantClipMode;
  material: FilamentFlexProfile;
  copyCount: number;
  clearanceMm: number;
  // Bag clip
  jawLengthMm: number;
  clipWidthMm: number;
  bagSpineLabel: string;
  // Pipe snap clamp
  pipeDiameterMm: number;
  wrapAngleDeg: number;
  clampHeightMm: number;
  armThicknessMm: number;
  mountStyle: ClampMountStyle;
  screwDiameterMm: number;
  // Zip-tie anchor
  tieWidthMm: number;
  tieThicknessMm: number;
  fourWayEntry: boolean;
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export const DEFAULT_COMPLIANT_CLIP_OPTIONS: CompliantClipClampOptions = {
  mode: 'bag_clip',
  material: 'petg',
  copyCount: 1,
  clearanceMm: 0.22,
  jawLengthMm: 110,
  clipWidthMm: 16,
  bagSpineLabel: 'COFFEE',
  pipeDiameterMm: 24,
  wrapAngleDeg: 235,
  clampHeightMm: 18,
  armThicknessMm: 3.2,
  mountStyle: 'screw_center',
  screwDiameterMm: 4.2,
  tieWidthMm: 4.8,
  tieThicknessMm: 1.5,
  fourWayEntry: true,
  bodyColorHex: '#0D9488',
  labelColorHex: '#F8FAFC',
};

export interface CompliantClipMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  throatOpeningMm: number;
  estimatedStrainPercent: number;
  flexStrainWarning: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
