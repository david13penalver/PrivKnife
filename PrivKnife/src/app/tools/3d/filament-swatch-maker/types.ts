export const SWATCH_KEYRING_HOLE_DIAMETER_MM = 4.5;
export const SWATCH_CORNER_RADIUS_MM = 3.0;
export const SWATCH_TRANSPARENCY_STEPS = 4;

export type FilamentSwatchMode =
  | 'swatch_card'
  | 'td_step_wedge'
  | 'swatch_organizer'
  | 'spool_clip';

export type SwatchTextStyle = 'raised' | 'debossed';

export interface FilamentSwatchOptions {
  [key: string]: string | number | boolean;
  mode: FilamentSwatchMode;
  layerHeightMm: number;
  clearanceMm: number;
  cardWidthMm: number;
  cardHeightMm: number;
  cardThicknessMm: number;
  includeKeyringHole: boolean;
  includeTranslucencySteps: boolean;
  textStyle: SwatchTextStyle;
  labelLine1: string;
  labelLine2: string;
  labelLine3: string;
  stepCount: number;
  slotCount: number;
  spoolRimThicknessMm: number;
  filamentDiameterMm: 1.75 | 2.85;
  copyCount: number;
  bodyColorHex: string;
  labelColorHex: string;
}

export const DEFAULT_FILAMENT_SWATCH_OPTIONS: FilamentSwatchOptions = {
  mode: 'swatch_card',
  layerHeightMm: 0.2,
  clearanceMm: 0.25,
  cardWidthMm: 50,
  cardHeightMm: 30,
  cardThicknessMm: 2.4,
  includeKeyringHole: true,
  includeTranslucencySteps: true,
  textStyle: 'raised',
  labelLine1: 'PLA MATTE',
  labelLine2: 'SAGE GREEN',
  labelLine3: '210C / 60C',
  stepCount: 10,
  slotCount: 20,
  spoolRimThicknessMm: 4.2,
  filamentDiameterMm: 1.75,
  copyCount: 8,
  bodyColorHex: '#3B7A57',
  labelColorHex: '#F8FAFC',
};

export interface FilamentSwatchMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  minStepThicknessMm: number;
  maxStepThicknessMm: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeMinutes: number;
}
