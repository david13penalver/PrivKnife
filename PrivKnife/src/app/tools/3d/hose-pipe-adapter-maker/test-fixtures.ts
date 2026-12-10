import { DEFAULT_HOSE_ADAPTER_OPTIONS, HosePipeAdapterOptions } from './types';

export const SHOPVAC_REDUCER_FIXTURE: HosePipeAdapterOptions = {
  ...DEFAULT_HOSE_ADAPTER_OPTIONS,
  mode: 'reducer_coupler',
  endADiameterMm: 63.5,
  endAFit: 'outside',
  endBDiameterMm: 27,
  endBFit: 'inside',
  wallThicknessMm: 3.0,
  autoSupportFreeTransition: true,
};

export const STEPPED_CONE_FIXTURE: HosePipeAdapterOptions = {
  ...DEFAULT_HOSE_ADAPTER_OPTIONS,
  mode: 'stepped_cone',
  endADiameterMm: 58,
  endBDiameterMm: 25,
  stepCount: 4,
  endALengthMm: 18,
  wallThicknessMm: 2.4,
};

export const EXHAUST_FLANGE_FIXTURE: HosePipeAdapterOptions = {
  ...DEFAULT_HOSE_ADAPTER_OPTIONS,
  mode: 'flange_port',
  endBDiameterMm: 100,
  endBFit: 'outside',
  endBLengthMm: 35,
  flangeShape: 'square',
  flangeThicknessMm: 5.0,
  flangeWidthExtraMm: 24,
  boltHoleDiameterMm: 4.5,
};

export const SILICONE_BARB_FIXTURE: HosePipeAdapterOptions = {
  ...DEFAULT_HOSE_ADAPTER_OPTIONS,
  mode: 'barbed_coupler',
  endADiameterMm: 12,
  endBDiameterMm: 8,
  endALengthMm: 18,
  endBLengthMm: 16,
  wallThicknessMm: 1.8,
  barbCount: 3,
};

export const INVALID_BORE_COLLAPSE_FIXTURE: HosePipeAdapterOptions = {
  ...DEFAULT_HOSE_ADAPTER_OPTIONS,
  mode: 'reducer_coupler',
  endBDiameterMm: 6,
  endBFit: 'inside',
  wallThicknessMm: 5.0,
};
