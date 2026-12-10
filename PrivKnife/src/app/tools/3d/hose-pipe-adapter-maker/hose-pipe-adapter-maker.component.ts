import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_HOSE_ADAPTER_OPTIONS } from './types';

const REDUCER = ['reducer_coupler'];
const STEPPED = ['stepped_cone'];
const FLANGE = ['flange_port'];
const BARB = ['barbed_coupler'];

@Component({
  selector: 'app-hose-pipe-adapter-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './hose-pipe-adapter-maker.component.html',
  styleUrl: './hose-pipe-adapter-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HosePipeAdapterMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'hose-pipe-adapter-maker',
    i18n: 'hosePipeAdapterMaker',
    initial: { ...DEFAULT_HOSE_ADAPTER_OPTIONS },
    presets: [
      {
        label: 'tools.hosePipeAdapterMaker.presetShopVac',
        patch: {
          mode: 'reducer_coupler',
          endADiameterMm: 63.5,
          endAFit: 'outside',
          endBDiameterMm: 27,
          endBFit: 'inside',
          wallThicknessMm: 3.0,
        },
      },
      {
        label: 'tools.hosePipeAdapterMaker.presetEuSander',
        patch: {
          mode: 'reducer_coupler',
          endADiameterMm: 35,
          endAFit: 'outside',
          endBDiameterMm: 32,
          endBFit: 'inside',
          wallThicknessMm: 2.6,
        },
      },
      {
        label: 'tools.hosePipeAdapterMaker.presetExhaust100',
        patch: {
          mode: 'flange_port',
          endBDiameterMm: 100,
          endBFit: 'outside',
          endBLengthMm: 35,
          flangeShape: 'square',
        },
      },
      {
        label: 'tools.hosePipeAdapterMaker.presetSiliconeBarb',
        patch: {
          mode: 'barbed_coupler',
          endADiameterMm: 12,
          endBDiameterMm: 8,
          wallThicknessMm: 1.8,
          barbCount: 3,
        },
      },
    ],
    colors: ['bodyColorHex', 'labelColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...REDUCER, ...STEPPED, ...FLANGE, ...BARB] },
      { key: 'endADiameterMm', type: 'number', min: 6, max: 160, step: 0.5, unit: 'mm', modes: [...REDUCER, ...STEPPED, ...BARB] },
      { key: 'endAFit', type: 'select', choices: ['outside', 'inside'], modes: REDUCER },
      { key: 'endALengthMm', type: 'number', min: 12, max: 65, step: 1, unit: 'mm', modes: [...REDUCER, ...STEPPED, ...BARB] },
      { key: 'endBDiameterMm', type: 'number', min: 6, max: 160, step: 0.5, unit: 'mm' },
      { key: 'endBFit', type: 'select', choices: ['outside', 'inside'], modes: [...REDUCER, ...FLANGE] },
      { key: 'endBLengthMm', type: 'number', min: 12, max: 65, step: 1, unit: 'mm', modes: [...REDUCER, ...FLANGE, ...BARB] },
      { key: 'wallThicknessMm', type: 'number', min: 1.6, max: 6.0, step: 0.2, unit: 'mm', slider: true },
      { key: 'clearanceMm', type: 'number', min: 0, max: 0.6, step: 0.05, unit: 'mm', slider: true, modes: [...REDUCER, ...FLANGE] },
      { key: 'taperAngleDeg', type: 'number', min: 0, max: 3.0, step: 0.25, unit: '°', modes: [...REDUCER, ...FLANGE] },
      { key: 'transitionLengthMm', type: 'number', min: 10, max: 80, step: 1, unit: 'mm', modes: REDUCER },
      { key: 'autoSupportFreeTransition', type: 'checkbox', modes: REDUCER },
      { key: 'stepCount', type: 'number', min: 3, max: 5, step: 1, modes: STEPPED },
      { key: 'flangeShape', type: 'select', choices: ['square', 'round'], modes: FLANGE },
      { key: 'flangeThicknessMm', type: 'number', min: 3, max: 8, step: 0.5, unit: 'mm', modes: FLANGE },
      { key: 'flangeWidthExtraMm', type: 'number', min: 14, max: 36, step: 1, unit: 'mm', modes: FLANGE },
      { key: 'boltHoleDiameterMm', type: 'number', min: 3.2, max: 6.5, step: 0.1, unit: 'mm', modes: FLANGE },
      { key: 'barbCount', type: 'number', min: 2, max: 4, step: 1, modes: BARB },
      { key: 'includeSizeLabel', type: 'checkbox' },
      { key: 'bodyColorHex', type: 'color' },
      { key: 'labelColorHex', type: 'color' },
    ],
    metrics: [
      { key: 'computedEndAIdMm', unit: 'mm', digits: 1, modes: [...REDUCER, ...STEPPED, ...BARB] },
      { key: 'computedEndBIdMm', unit: 'mm', digits: 1 },
      { key: 'transitionAngleDeg', unit: '°', digits: 1, modes: REDUCER },
      { key: 'needsSupportWarning', warning: true, modes: REDUCER },
      { key: 'estimatedPrintTimeHours', unit: 'h', digits: 2 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
