import { DEFAULT_OVER_DOOR_HOOK_OPTIONS, OverDoorHookOptions } from './types';

export const BATH_TOWEL_HOOK_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  mode: 'single_hook',
  material: 'petg',
  doorThicknessMm: 40,
  doorClearanceMm: 0.6,
  topStrapThicknessMm: 2.0,
  padRecessDepthMm: 0,
  hookWidthMm: 22,
  bodyThicknessMm: 5.5,
  frontDropMm: 95,
  backDropMm: 45,
  hookReachMm: 38,
  hookTipRiseMm: 22,
  tipStyle: 'bulb_knob',
  secondaryUpperHook: true,
  copyCount: 1,
  strapLabel: 'BATH',
};

export const SHOWER_GLASS_DOUBLE_HOOK_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  mode: 'double_sided_hook',
  material: 'petg',
  doorThicknessMm: 10,
  doorClearanceMm: 0.5,
  topStrapThicknessMm: 3.5,
  padRecessDepthMm: 1.0,
  hookWidthMm: 20,
  frontDropMm: 115,
  backDropMm: 90,
  hookReachMm: 36,
  backHookReachMm: 28,
  tipStyle: 'rounded',
  copyCount: 2,
  strapLabel: '',
};

export const MULTI_HOOK_RACK_4_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  mode: 'multi_hook_rack',
  material: 'petg',
  doorThicknessMm: 40,
  topStrapThicknessMm: 2.0,
  hookWidthMm: 20,
  hookCount: 4,
  rackLengthMm: 220,
  dovetailClearanceMm: 0.25,
  strapLabel: 'TOWELS',
};

export const CABINET_TOWEL_BAR_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  mode: 'cabinet_towel_bar',
  material: 'petg',
  doorThicknessMm: 19,
  topStrapThicknessMm: 1.8,
  hookWidthMm: 18,
  towelBarLengthMm: 150,
  towelBarStandOffMm: 34,
  strapLabel: '',
};

export const THICK_BRIDGE_WARNING_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  mode: 'single_hook',
  doorThicknessMm: 44,
  topStrapThicknessMm: 4.0,
};

export const INVALID_DOOR_THICKNESS_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  doorThicknessMm: 2,
};

export const INVALID_TOP_STRAP_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  topStrapThicknessMm: 0.3,
};

export const INVALID_HOOK_COUNT_FIXTURE: OverDoorHookOptions = {
  ...DEFAULT_OVER_DOOR_HOOK_OPTIONS,
  mode: 'multi_hook_rack',
  hookCount: 12,
};
