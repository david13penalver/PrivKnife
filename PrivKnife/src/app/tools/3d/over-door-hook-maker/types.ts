export type OverDoorHookMode =
  | 'single_hook'
  | 'double_sided_hook'
  | 'multi_hook_rack'
  | 'cabinet_towel_bar';

export type HookTipStyle = 'rounded' | 'bulb_knob' | 'angled_lip';
export type HangerMaterial = 'pla' | 'petg' | 'asa';

export interface OverDoorHookOptions {
  [key: string]: string | number | boolean;
  mode: OverDoorHookMode;
  material: HangerMaterial;
  // Door & clearance geometry
  doorThicknessMm: number;
  doorClearanceMm: number;
  topStrapThicknessMm: number;
  padRecessDepthMm: number;
  antiRattleTaper: boolean;
  // Main hanger & hook dimensions
  hookWidthMm: number;
  bodyThicknessMm: number;
  frontDropMm: number;
  backDropMm: number;
  hookReachMm: number;
  hookTipRiseMm: number;
  backHookReachMm: number;
  tipStyle: HookTipStyle;
  secondaryUpperHook: boolean;
  copyCount: number;
  // Multi-hook modular rack (flat-pack dovetail kit)
  hookCount: number;
  rackLengthMm: number;
  dovetailClearanceMm: number;
  // Cabinet dish-towel bar
  towelBarLengthMm: number;
  towelBarStandOffMm: number;
  // Dual-color label & colors
  strapLabel: string;
  labelOffsetMm: number;
  bodyColorHex: string;
  labelColorHex: string;
}

export const DEFAULT_OVER_DOOR_HOOK_OPTIONS: OverDoorHookOptions = {
  mode: 'single_hook',
  material: 'petg',
  doorThicknessMm: 40,
  doorClearanceMm: 0.6,
  topStrapThicknessMm: 2.0,
  padRecessDepthMm: 0,
  antiRattleTaper: true,
  hookWidthMm: 22,
  bodyThicknessMm: 5.5,
  frontDropMm: 95,
  backDropMm: 45,
  hookReachMm: 38,
  hookTipRiseMm: 22,
  backHookReachMm: 30,
  tipStyle: 'bulb_knob',
  secondaryUpperHook: true,
  copyCount: 1,
  hookCount: 4,
  rackLengthMm: 220,
  dovetailClearanceMm: 0.25,
  towelBarLengthMm: 150,
  towelBarStandOffMm: 34,
  strapLabel: 'BATH',
  labelOffsetMm: 0,
  bodyColorHex: '#2563EB',
  labelColorHex: '#F8FAFC',
};

export interface OverDoorHookMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  effectiveDoorSlotMm: number;
  estimatedMaxLoadKg: number;
  frameGapWarning: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
