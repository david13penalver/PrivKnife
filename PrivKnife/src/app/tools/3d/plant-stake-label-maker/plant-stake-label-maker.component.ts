import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_PLANT_STAKE_OPTIONS } from './types';

const T_STAKE = ['t_stake'];
const SPIKE = ['spike_marker'];
const POT = ['pot_rim_clip'];
const CABLE = ['cable_id_tag'];

@Component({
  selector: 'app-plant-stake-label-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './plant-stake-label-maker.component.html',
  styleUrl: './plant-stake-label-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlantStakeLabelMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'plant-stake-label-maker',
    i18n: 'plantStakeLabelMaker',
    initial: { ...DEFAULT_PLANT_STAKE_OPTIONS },
    presets: [
      {
        label: 'tools.plantStakeLabelMaker.presetHerbTStakes',
        patch: {
          mode: 't_stake',
          labelsCsv: 'BASIL, THYME, ROSEMARY, MINT, PARSLEY, CHIVES',
        },
      },
      {
        label: 'tools.plantStakeLabelMaker.presetSeedlingSpikes',
        patch: {
          mode: 'spike_marker',
          labelsCsv: 'TOMATO, PEPPER, KALE, DILL, CILANTRO, SAGE',
          spikeLengthMm: 115,
          spikeWidthMm: 20,
        },
      },
      {
        label: 'tools.plantStakeLabelMaker.presetPotRimClips',
        patch: {
          mode: 'pot_rim_clip',
          labelsCsv: 'MONSTERA, FICUS, FERN, POTHOS',
          potRimThicknessMm: 8,
        },
      },
      {
        label: 'tools.plantStakeLabelMaker.presetCableTags',
        patch: {
          mode: 'cable_id_tag',
          labelsCsv: 'ROUTER, NAS, MONITOR, UPS, SWITCH, PRINTER, MODEM, DOCK',
          tagWidthMm: 48,
          tagHeightMm: 16,
          tieSlotWidthMm: 4.2,
          singleEyeletMode: false,
        },
      },
    ],
    colors: ['bodyColorHex', 'labelColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...T_STAKE, ...SPIKE, ...POT, ...CABLE] },
      { key: 'labelsCsv', type: 'text', maxLength: 180 },
      { key: 'baseThicknessMm', type: 'number', min: 1.8, max: 4.5, step: 0.2, unit: 'mm', slider: true },
      { key: 'textReliefMm', type: 'number', min: 0.4, max: 1.4, step: 0.1, unit: 'mm', slider: true },
      { key: 'headWidthMm', type: 'number', min: 45, max: 110, step: 1, unit: 'mm', slider: true, modes: T_STAKE },
      { key: 'headHeightMm', type: 'number', min: 18, max: 38, step: 1, unit: 'mm', modes: T_STAKE },
      { key: 'stakeLengthMm', type: 'number', min: 60, max: 145, step: 5, unit: 'mm', modes: T_STAKE },
      { key: 'spikeLengthMm', type: 'number', min: 85, max: 170, step: 5, unit: 'mm', slider: true, modes: SPIKE },
      { key: 'spikeWidthMm', type: 'number', min: 16, max: 28, step: 1, unit: 'mm', modes: SPIKE },
      { key: 'potRimThicknessMm', type: 'number', min: 3, max: 14, step: 0.5, unit: 'mm', slider: true, modes: POT },
      { key: 'tagWidthMm', type: 'number', min: 30, max: 75, step: 1, unit: 'mm', slider: true, modes: CABLE },
      { key: 'tagHeightMm', type: 'number', min: 12, max: 26, step: 1, unit: 'mm', modes: CABLE },
      { key: 'tieSlotWidthMm', type: 'number', min: 3.0, max: 6.5, step: 0.2, unit: 'mm', modes: CABLE },
      { key: 'singleEyeletMode', type: 'checkbox', modes: CABLE },
      { key: 'bodyColorHex', type: 'color' },
      { key: 'labelColorHex', type: 'color' },
    ],
    metrics: [
      { key: 'tagCount', digits: 0 },
      { key: 'colorSwapHeightMm', unit: 'mm', digits: 2 },
      { key: 'estimatedPrintTimeMinutes', unit: 'min', digits: 1 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
