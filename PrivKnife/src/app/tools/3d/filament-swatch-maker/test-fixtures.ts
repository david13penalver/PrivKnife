import { DEFAULT_FILAMENT_SWATCH_OPTIONS, FilamentSwatchOptions } from './types';

export const PRUSA_SWATCH_FIXTURE: FilamentSwatchOptions = {
  ...DEFAULT_FILAMENT_SWATCH_OPTIONS,
  mode: 'swatch_card',
  cardWidthMm: 50,
  cardHeightMm: 30,
  cardThicknessMm: 2.4,
  textStyle: 'raised',
  includeKeyringHole: true,
  includeTranslucencySteps: true,
  labelLine1: 'PLA MATTE',
  labelLine2: 'SAGE GREEN',
  labelLine3: '210C / 60C',
};

export const BAMBU_SWATCH_FIXTURE: FilamentSwatchOptions = {
  ...DEFAULT_FILAMENT_SWATCH_OPTIONS,
  mode: 'swatch_card',
  cardWidthMm: 24,
  cardHeightMm: 24,
  cardThicknessMm: 2.0,
  textStyle: 'debossed',
  includeKeyringHole: false,
  includeTranslucencySteps: true,
  labelLine1: 'PETG',
  labelLine2: 'CYAN',
  labelLine3: '240C',
};

export const TD_WEDGE_10_FIXTURE: FilamentSwatchOptions = {
  ...DEFAULT_FILAMENT_SWATCH_OPTIONS,
  mode: 'td_step_wedge',
  layerHeightMm: 0.2,
  stepCount: 10,
};

export const SWATCH_ORGANIZER_20_FIXTURE: FilamentSwatchOptions = {
  ...DEFAULT_FILAMENT_SWATCH_OPTIONS,
  mode: 'swatch_organizer',
  slotCount: 20,
  cardWidthMm: 50,
  cardHeightMm: 30,
  cardThicknessMm: 2.4,
  clearanceMm: 0.25,
};

export const CARDBOARD_SPOOL_CLIPS_8_FIXTURE: FilamentSwatchOptions = {
  ...DEFAULT_FILAMENT_SWATCH_OPTIONS,
  mode: 'spool_clip',
  spoolRimThicknessMm: 4.2,
  filamentDiameterMm: 1.75,
  copyCount: 8,
};

export const INVALID_FILAMENT_SWATCH_OPTIONS: FilamentSwatchOptions = {
  ...DEFAULT_FILAMENT_SWATCH_OPTIONS,
  layerHeightMm: 0.01,
  cardWidthMm: 8,
  stepCount: 25,
  slotCount: 2,
  spoolRimThicknessMm: 12,
  copyCount: 0,
};
