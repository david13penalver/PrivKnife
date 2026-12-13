import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_OVER_DOOR_HOOK_OPTIONS } from './types';

const SINGLE = ['single_hook'];
const DOUBLE = ['double_sided_hook'];
const HOOKS = ['single_hook', 'double_sided_hook'];
const RACK = ['multi_hook_rack'];
const CABINET = ['cabinet_towel_bar'];

@Component({
  selector: 'app-over-door-hook-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './over-door-hook-maker.component.html',
  styleUrl: './over-door-hook-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverDoorHookMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'over-door-hook-maker',
    i18n: 'overDoorHookMaker',
    initial: { ...DEFAULT_OVER_DOOR_HOOK_OPTIONS },
    presets: [
      {
        label: 'tools.overDoorHookMaker.presetBathTowelHook',
        patch: {
          mode: 'single_hook',
          material: 'petg',
          doorThicknessMm: 40,
          topStrapThicknessMm: 2.0,
          padRecessDepthMm: 0,
          frontDropMm: 95,
          hookReachMm: 38,
          tipStyle: 'bulb_knob',
          secondaryUpperHook: true,
          copyCount: 1,
          strapLabel: 'BATH',
        },
      },
      {
        label: 'tools.overDoorHookMaker.presetUsDoubleHook',
        patch: {
          mode: 'double_sided_hook',
          material: 'petg',
          doorThicknessMm: 45,
          topStrapThicknessMm: 2.0,
          padRecessDepthMm: 0,
          frontDropMm: 100,
          backDropMm: 75,
          hookReachMm: 36,
          backHookReachMm: 30,
          tipStyle: 'rounded',
          copyCount: 1,
          strapLabel: '',
        },
      },
      {
        label: 'tools.overDoorHookMaker.presetShowerGlassHook',
        patch: {
          mode: 'double_sided_hook',
          material: 'petg',
          doorThicknessMm: 10,
          topStrapThicknessMm: 3.5,
          padRecessDepthMm: 1.0,
          frontDropMm: 115,
          backDropMm: 90,
          hookReachMm: 36,
          backHookReachMm: 28,
          tipStyle: 'rounded',
          copyCount: 2,
          strapLabel: '',
        },
      },
      {
        label: 'tools.overDoorHookMaker.presetMultiHookRack',
        patch: {
          mode: 'multi_hook_rack',
          material: 'petg',
          doorThicknessMm: 40,
          topStrapThicknessMm: 2.0,
          hookCount: 4,
          rackLengthMm: 220,
          strapLabel: 'TOWELS',
        },
      },
      {
        label: 'tools.overDoorHookMaker.presetCabinetTowelBar',
        patch: {
          mode: 'cabinet_towel_bar',
          material: 'petg',
          doorThicknessMm: 19,
          topStrapThicknessMm: 1.8,
          towelBarLengthMm: 150,
          towelBarStandOffMm: 34,
          strapLabel: '',
        },
      },
    ],
    colors: ['bodyColorHex', 'labelColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...SINGLE, ...DOUBLE, ...RACK, ...CABINET], tooltip: true },
      { key: 'material', type: 'select', choices: ['petg', 'pla', 'asa'], tooltip: true },
      { key: 'doorThicknessMm', type: 'number', min: 4, max: 120, step: 0.5, unit: 'mm', tooltip: true },
      { key: 'doorClearanceMm', type: 'number', min: 0.2, max: 1.5, step: 0.1, unit: 'mm', tooltip: true },
      { key: 'topStrapThicknessMm', type: 'number', min: 1.2, max: 6.0, step: 0.1, unit: 'mm', tooltip: true },
      { key: 'padRecessDepthMm', type: 'number', min: 0, max: 2.0, step: 0.2, unit: 'mm', modes: HOOKS, tooltip: true },
      { key: 'antiRattleTaper', type: 'checkbox', modes: HOOKS, tooltip: true },
      { key: 'hookWidthMm', type: 'number', min: 14, max: 45, step: 1, unit: 'mm', tooltip: true },
      { key: 'bodyThicknessMm', type: 'number', min: 3.5, max: 9.0, step: 0.2, unit: 'mm', tooltip: true },
      { key: 'frontDropMm', type: 'number', min: 30, max: 180, step: 5, unit: 'mm', modes: [...HOOKS, ...RACK], tooltip: true },
      { key: 'backDropMm', type: 'number', min: 20, max: 100, step: 5, unit: 'mm', tooltip: true },
      { key: 'hookReachMm', type: 'number', min: 20, max: 65, step: 1, unit: 'mm', modes: [...HOOKS, ...RACK], tooltip: true },
      { key: 'hookTipRiseMm', type: 'number', min: 10, max: 42, step: 1, unit: 'mm', modes: [...HOOKS, ...RACK], tooltip: true },
      { key: 'backHookReachMm', type: 'number', min: 16, max: 55, step: 1, unit: 'mm', modes: DOUBLE, tooltip: true },
      { key: 'tipStyle', type: 'select', choices: ['bulb_knob', 'rounded', 'angled_lip'], modes: [...HOOKS, ...RACK], tooltip: true },
      { key: 'secondaryUpperHook', type: 'checkbox', modes: SINGLE, tooltip: true },
      { key: 'copyCount', type: 'number', min: 1, max: 6, step: 1, modes: HOOKS, tooltip: true },
      { key: 'hookCount', type: 'number', min: 2, max: 6, step: 1, modes: RACK, tooltip: true },
      { key: 'rackLengthMm', type: 'number', min: 140, max: 320, step: 10, unit: 'mm', modes: RACK, tooltip: true },
      { key: 'dovetailClearanceMm', type: 'number', min: 0.15, max: 0.4, step: 0.05, unit: 'mm', modes: [...RACK, ...CABINET], tooltip: true },
      { key: 'towelBarLengthMm', type: 'number', min: 80, max: 220, step: 5, unit: 'mm', modes: CABINET, tooltip: true },
      { key: 'towelBarStandOffMm', type: 'number', min: 24, max: 55, step: 1, unit: 'mm', modes: CABINET, tooltip: true },
      { key: 'strapLabel', type: 'text', maxLength: 14, tooltip: true },
      { key: 'labelOffsetMm', type: 'number', min: -60, max: 60, step: 2, unit: 'mm', tooltip: true },
      { key: 'bodyColorHex', type: 'color', tooltip: true },
      { key: 'labelColorHex', type: 'color', tooltip: true },
    ],
    metrics: [
      { key: 'partCount', digits: 0 },
      { key: 'effectiveDoorSlotMm', unit: 'mm', digits: 1 },
      { key: 'estimatedMaxLoadKg', unit: 'kg', digits: 1 },
      { key: 'frameGapWarning', warning: true },
      { key: 'estimatedPrintTimeHours', unit: 'h', digits: 2 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
