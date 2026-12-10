export type HoseAdapterMode =
  | 'reducer_coupler'
  | 'stepped_cone'
  | 'flange_port'
  | 'barbed_coupler';

export type HoseFitMode = 'outside' | 'inside';
export type FlangeShape = 'round' | 'square';

export interface HosePipeAdapterOptions {
  [key: string]: string | number | boolean;
  mode: HoseAdapterMode;
  endADiameterMm: number;
  endAFit: HoseFitMode;
  endALengthMm: number;
  endBDiameterMm: number;
  endBFit: HoseFitMode;
  endBLengthMm: number;
  wallThicknessMm: number;
  clearanceMm: number;
  taperAngleDeg: number;
  transitionLengthMm: number;
  autoSupportFreeTransition: boolean;
  stepCount: number;
  flangeShape: FlangeShape;
  flangeThicknessMm: number;
  flangeWidthExtraMm: number;
  boltHoleDiameterMm: number;
  barbCount: number;
  includeSizeLabel: boolean;
  bodyColorHex: string;
  labelColorHex: string;
}

export const DEFAULT_HOSE_ADAPTER_OPTIONS: HosePipeAdapterOptions = {
  mode: 'reducer_coupler',
  endADiameterMm: 63.5,
  endAFit: 'outside',
  endALengthMm: 30,
  endBDiameterMm: 27,
  endBFit: 'inside',
  endBLengthMm: 28,
  wallThicknessMm: 2.8,
  clearanceMm: 0.25,
  taperAngleDeg: 1.0,
  transitionLengthMm: 22,
  autoSupportFreeTransition: true,
  stepCount: 4,
  flangeShape: 'square',
  flangeThicknessMm: 4.5,
  flangeWidthExtraMm: 22,
  boltHoleDiameterMm: 4.5,
  barbCount: 3,
  includeSizeLabel: true,
  bodyColorHex: '#2563EB',
  labelColorHex: '#F8FAFC',
};

export interface HoseAdapterMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  computedEndAIdMm: number;
  computedEndBIdMm: number;
  transitionAngleDeg: number;
  needsSupportWarning: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
