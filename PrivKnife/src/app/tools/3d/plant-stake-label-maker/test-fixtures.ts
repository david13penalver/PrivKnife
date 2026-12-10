import { DEFAULT_PLANT_STAKE_OPTIONS, PlantStakeLabelOptions } from './types';

export const HERB_TSTAKES_6PACK_FIXTURE: PlantStakeLabelOptions = {
  ...DEFAULT_PLANT_STAKE_OPTIONS,
  mode: 't_stake',
  labelsCsv: 'BASIL, THYME, ROSEMARY, MINT, PARSLEY, CHIVES',
  baseThicknessMm: 2.4,
  textReliefMm: 0.8,
};

export const SEEDLING_SPIKES_FIXTURE: PlantStakeLabelOptions = {
  ...DEFAULT_PLANT_STAKE_OPTIONS,
  mode: 'spike_marker',
  labelsCsv: 'TOMATO, PEPPER, KALE, DILL, CILANTRO, SAGE',
  spikeLengthMm: 115,
  spikeWidthMm: 20,
};

export const POT_RIM_CLIPS_FIXTURE: PlantStakeLabelOptions = {
  ...DEFAULT_PLANT_STAKE_OPTIONS,
  mode: 'pot_rim_clip',
  labelsCsv: 'MONSTERA, FICUS, FERN, POTHOS',
  potRimThicknessMm: 8,
};

export const CABLE_ID_TAGS_8PACK_FIXTURE: PlantStakeLabelOptions = {
  ...DEFAULT_PLANT_STAKE_OPTIONS,
  mode: 'cable_id_tag',
  labelsCsv: 'ROUTER, NAS, MONITOR, UPS, SWITCH, PRINTER, MODEM, DOCK',
  tagWidthMm: 48,
  tagHeightMm: 16,
  tieSlotWidthMm: 4.2,
  singleEyeletMode: false,
};

export const EMPTY_LABEL_BATCH_FIXTURE: PlantStakeLabelOptions = {
  ...DEFAULT_PLANT_STAKE_OPTIONS,
  labelsCsv: ' ,  , \n ',
};
