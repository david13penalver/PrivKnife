import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_DISPLAY_STAND_OPTIONS } from './types';

const MINI = ['mini_base'];
const EASEL = ['collector_easel'];
const RISER = ['display_riser'];
const CTRL = ['controller_stand'];

@Component({
  selector: 'app-display-stand-mini-base-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './display-stand-mini-base-maker.component.html',
  styleUrl: './display-stand-mini-base-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DisplayStandMiniBaseMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'display-stand-mini-base-maker',
    i18n: 'displayStandMiniBaseMaker',
    initial: { ...DEFAULT_DISPLAY_STAND_OPTIONS },
    presets: [
      {
        label: 'tools.displayStandMiniBaseMaker.presetMini32x10',
        patch: {
          mode: 'mini_base',
          baseShape: 'round',
          baseWidthMm: 32,
          baseDepthMm: 32,
          baseHeightMm: 3.5,
          includeMagnetPocket: true,
          magnetDiameterMm: 6,
          magnetThicknessMm: 2.0,
          copyCount: 10,
        },
      },
      {
        label: 'tools.displayStandMiniBaseMaker.presetPsaEasel',
        patch: {
          mode: 'collector_easel',
          standWidthMm: 75,
          itemThicknessMm: 7.0,
          backrestHeightMm: 100,
          tiltAngleDeg: 18,
          includeCableNotch: true,
        },
      },
      {
        label: 'tools.displayStandMiniBaseMaker.presetRiser3Tier',
        patch: {
          mode: 'display_riser',
          tierCount: 3,
          riserWidthMm: 180,
          tierDepthMm: 45,
          tierStepHeightMm: 30,
        },
      },
      {
        label: 'tools.displayStandMiniBaseMaker.presetControllerCradle',
        patch: {
          mode: 'controller_stand',
          gripWidthMm: 68,
          cradleDepthMm: 34,
          standLabel: 'PS5 PRO',
        },
      },
    ],
    colors: ['bodyColorHex', 'labelColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...MINI, ...EASEL, ...RISER, ...CTRL] },
      { key: 'clearanceMm', type: 'number', min: 0.1, max: 0.4, step: 0.02, unit: 'mm', slider: true, modes: MINI },
      { key: 'baseShape', type: 'select', choices: ['round', 'oval', 'square', 'hex'], modes: MINI },
      { key: 'baseWidthMm', type: 'number', min: 20, max: 120, step: 0.5, unit: 'mm', slider: true, modes: MINI },
      { key: 'baseDepthMm', type: 'number', min: 20, max: 120, step: 0.5, unit: 'mm', modes: MINI },
      { key: 'baseHeightMm', type: 'number', min: 3.0, max: 6.0, step: 0.1, unit: 'mm', modes: MINI },
      { key: 'includeMagnetPocket', type: 'checkbox', modes: MINI },
      { key: 'magnetDiameterMm', type: 'number', min: 4, max: 12, step: 0.5, unit: 'mm', modes: MINI },
      { key: 'magnetThicknessMm', type: 'number', min: 1.0, max: 3.5, step: 0.5, unit: 'mm', modes: MINI },
      { key: 'includeSlottaSlot', type: 'checkbox', modes: MINI },
      { key: 'copyCount', type: 'number', min: 1, max: 20, step: 1, slider: true, modes: MINI },
      { key: 'standWidthMm', type: 'number', min: 40, max: 140, step: 5, unit: 'mm', slider: true, modes: EASEL },
      { key: 'itemThicknessMm', type: 'number', min: 3, max: 35, step: 0.5, unit: 'mm', slider: true, modes: EASEL },
      { key: 'backrestHeightMm', type: 'number', min: 50, max: 150, step: 5, unit: 'mm', modes: EASEL },
      { key: 'tiltAngleDeg', type: 'number', min: 10, max: 35, step: 1, unit: 'deg', slider: true, modes: EASEL },
      { key: 'includeCableNotch', type: 'checkbox', modes: EASEL },
      { key: 'tierCount', type: 'number', min: 1, max: 4, step: 1, slider: true, modes: RISER },
      { key: 'riserWidthMm', type: 'number', min: 70, max: 240, step: 5, unit: 'mm', slider: true, modes: RISER },
      { key: 'tierDepthMm', type: 'number', min: 30, max: 75, step: 1, unit: 'mm', modes: RISER },
      { key: 'tierStepHeightMm', type: 'number', min: 18, max: 55, step: 1, unit: 'mm', modes: RISER },
      { key: 'gripWidthMm', type: 'number', min: 40, max: 110, step: 2, unit: 'mm', slider: true, modes: CTRL },
      { key: 'cradleDepthMm', type: 'number', min: 20, max: 55, step: 1, unit: 'mm', modes: CTRL },
      { key: 'standLabel', type: 'text', maxLength: 14, modes: CTRL },
      { key: 'bodyColorHex', type: 'color' },
      { key: 'labelColorHex', type: 'color', modes: CTRL },
    ],
    metrics: [
      { key: 'partCount', digits: 0 },
      { key: 'estimatedWeightG', unit: 'g', digits: 1 },
      { key: 'estimatedPrintTimeHours', unit: 'h', digits: 2 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
