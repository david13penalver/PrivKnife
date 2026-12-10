export type PlantStakeMode = 't_stake' | 'spike_marker' | 'pot_rim_clip' | 'cable_id_tag';

export interface PlantStakeLabelOptions {
  [key: string]: string | number | boolean;
  mode: PlantStakeMode;
  labelsCsv: string;
  baseThicknessMm: number;
  textReliefMm: number;
  // T-Stake
  headWidthMm: number;
  headHeightMm: number;
  stakeLengthMm: number;
  // Spike marker
  spikeLengthMm: number;
  spikeWidthMm: number;
  // Pot-rim clip
  potRimThicknessMm: number;
  // Cable ID tag
  tagWidthMm: number;
  tagHeightMm: number;
  tieSlotWidthMm: number;
  singleEyeletMode: boolean;
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export const DEFAULT_PLANT_STAKE_OPTIONS: PlantStakeLabelOptions = {
  mode: 't_stake',
  labelsCsv: 'BASIL, THYME, ROSEMARY, MINT, PARSLEY, CHIVES',
  baseThicknessMm: 2.4,
  textReliefMm: 0.8,
  headWidthMm: 62,
  headHeightMm: 22,
  stakeLengthMm: 78,
  spikeLengthMm: 115,
  spikeWidthMm: 20,
  potRimThicknessMm: 8,
  tagWidthMm: 46,
  tagHeightMm: 16,
  tieSlotWidthMm: 4.2,
  singleEyeletMode: false,
  bodyColorHex: '#15803D',
  labelColorHex: '#F8FAFC',
};

export interface PlantStakeMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  tagCount: number;
  colorSwapHeightMm: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeMinutes: number;
}
