import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_FILAMENT_SWATCH_OPTIONS } from './types';

const SWATCH = ['swatch_card'];
const TD = ['td_step_wedge'];
const ORG = ['swatch_organizer'];
const CLIP = ['spool_clip'];

@Component({
  selector: 'app-filament-swatch-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './filament-swatch-maker.component.html',
  styleUrl: './filament-swatch-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilamentSwatchMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'filament-swatch-maker',
    i18n: 'filamentSwatchMaker',
    initial: { ...DEFAULT_FILAMENT_SWATCH_OPTIONS },
    presets: [
      {
        label: 'tools.filamentSwatchMaker.presetPrusaSwatch',
        patch: {
          mode: 'swatch_card',
          cardWidthMm: 50,
          cardHeightMm: 30,
          cardThicknessMm: 2.4,
          textStyle: 'raised',
          includeKeyringHole: true,
          includeTranslucencySteps: true,
        },
      },
      {
        label: 'tools.filamentSwatchMaker.presetBambuTile',
        patch: {
          mode: 'swatch_card',
          cardWidthMm: 24,
          cardHeightMm: 24,
          cardThicknessMm: 2.0,
          textStyle: 'debossed',
          includeKeyringHole: false,
          includeTranslucencySteps: true,
        },
      },
      {
        label: 'tools.filamentSwatchMaker.presetTdWedge10',
        patch: {
          mode: 'td_step_wedge',
          layerHeightMm: 0.2,
          stepCount: 10,
        },
      },
      {
        label: 'tools.filamentSwatchMaker.presetSpoolClips8',
        patch: {
          mode: 'spool_clip',
          spoolRimThicknessMm: 4.2,
          filamentDiameterMm: 1.75,
          copyCount: 8,
        },
      },
    ],
    colors: ['bodyColorHex', 'labelColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...SWATCH, ...TD, ...ORG, ...CLIP] },
      { key: 'layerHeightMm', type: 'number', min: 0.08, max: 0.32, step: 0.04, unit: 'mm', slider: true, modes: [...SWATCH, ...TD] },
      { key: 'clearanceMm', type: 'number', min: 0.1, max: 0.4, step: 0.02, unit: 'mm', slider: true, modes: ORG },
      { key: 'cardWidthMm', type: 'number', min: 24, max: 75, step: 1, unit: 'mm', slider: true, modes: [...SWATCH, ...ORG] },
      { key: 'cardHeightMm', type: 'number', min: 24, max: 50, step: 1, unit: 'mm', modes: [...SWATCH, ...ORG] },
      { key: 'cardThicknessMm', type: 'number', min: 1.8, max: 3.6, step: 0.1, unit: 'mm', modes: [...SWATCH, ...ORG] },
      { key: 'includeKeyringHole', type: 'checkbox', modes: SWATCH },
      { key: 'includeTranslucencySteps', type: 'checkbox', modes: SWATCH },
      { key: 'textStyle', type: 'select', choices: ['raised', 'debossed'], modes: SWATCH },
      { key: 'labelLine1', type: 'text', maxLength: 14, modes: SWATCH },
      { key: 'labelLine2', type: 'text', maxLength: 14, modes: SWATCH },
      { key: 'labelLine3', type: 'text', maxLength: 14, modes: SWATCH },
      { key: 'stepCount', type: 'number', min: 5, max: 10, step: 1, slider: true, modes: TD },
      { key: 'slotCount', type: 'number', min: 8, max: 36, step: 1, slider: true, modes: ORG },
      { key: 'spoolRimThicknessMm', type: 'number', min: 2.0, max: 6.0, step: 0.1, unit: 'mm', slider: true, modes: CLIP },
      {
        key: 'filamentDiameterMm',
        type: 'select',
        choices: [
          { value: 1.75, label: 'tools.filamentSwatchMaker.filament175' },
          { value: 2.85, label: 'tools.filamentSwatchMaker.filament285' },
        ],
        modes: CLIP,
      },
      { key: 'copyCount', type: 'number', min: 1, max: 12, step: 1, slider: true, modes: CLIP },
      { key: 'bodyColorHex', type: 'color' },
      { key: 'labelColorHex', type: 'color', modes: [...SWATCH, ...TD] },
    ],
    metrics: [
      { key: 'minStepThicknessMm', unit: 'mm', digits: 2, modes: [...SWATCH, ...TD] },
      { key: 'maxStepThicknessMm', unit: 'mm', digits: 2, modes: [...SWATCH, ...TD] },
      { key: 'estimatedPrintTimeMinutes', unit: 'min', digits: 1 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
