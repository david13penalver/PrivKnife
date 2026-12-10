import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_COMPLIANT_CLIP_OPTIONS } from './types';

const BAG = ['bag_clip'];
const CLAMP = ['pipe_snap_clamp'];
const ZIP = ['zip_tie_anchor'];

@Component({
  selector: 'app-compliant-clip-clamp-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './compliant-clip-clamp-maker.component.html',
  styleUrl: './compliant-clip-clamp-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompliantClipClampMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'compliant-clip-clamp-maker',
    i18n: 'compliantClipClampMaker',
    initial: { ...DEFAULT_COMPLIANT_CLIP_OPTIONS },
    presets: [
      {
        label: 'tools.compliantClipClampMaker.presetCoffeeClip',
        patch: { mode: 'bag_clip', material: 'petg', jawLengthMm: 110, bagSpineLabel: 'COFFEE', copyCount: 1 },
      },
      {
        label: 'tools.compliantClipClampMaker.presetBroomClamp',
        patch: { mode: 'pipe_snap_clamp', material: 'petg', pipeDiameterMm: 24, wrapAngleDeg: 235, mountStyle: 'screw_ears', copyCount: 2 },
      },
      {
        label: 'tools.compliantClipClampMaker.presetPvc4Pack',
        patch: { mode: 'pipe_snap_clamp', material: 'petg', pipeDiameterMm: 20, wrapAngleDeg: 230, mountStyle: 'screw_center', copyCount: 4 },
      },
      {
        label: 'tools.compliantClipClampMaker.presetZipTie9Pack',
        patch: { mode: 'zip_tie_anchor', tieWidthMm: 4.8, fourWayEntry: true, mountStyle: 'screw_center', copyCount: 9 },
      },
    ],
    colors: ['bodyColorHex', 'labelColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...BAG, ...CLAMP, ...ZIP] },
      { key: 'material', type: 'select', choices: ['petg', 'pla', 'asa'], modes: [...BAG, ...CLAMP] },
      { key: 'copyCount', type: 'number', min: 1, max: 12, step: 1, slider: true },
      { key: 'clearanceMm', type: 'number', min: 0.1, max: 0.4, step: 0.02, unit: 'mm', slider: true, modes: [...BAG, ...CLAMP] },
      { key: 'jawLengthMm', type: 'number', min: 50, max: 180, step: 5, unit: 'mm', slider: true, modes: BAG },
      { key: 'clipWidthMm', type: 'number', min: 12, max: 28, step: 1, unit: 'mm', modes: BAG },
      { key: 'bagSpineLabel', type: 'text', maxLength: 14, modes: BAG },
      { key: 'pipeDiameterMm', type: 'number', min: 10, max: 55, step: 0.5, unit: 'mm', slider: true, modes: CLAMP },
      { key: 'wrapAngleDeg', type: 'number', min: 210, max: 255, step: 5, unit: '°', slider: true, modes: CLAMP },
      { key: 'clampHeightMm', type: 'number', min: 12, max: 30, step: 1, unit: 'mm', modes: CLAMP },
      { key: 'armThicknessMm', type: 'number', min: 2.0, max: 5.5, step: 0.2, unit: 'mm', slider: true, modes: CLAMP },
      { key: 'mountStyle', type: 'select', choices: ['screw_center', 'screw_ears', 'adhesive'], modes: [...CLAMP, ...ZIP] },
      { key: 'screwDiameterMm', type: 'number', min: 3.2, max: 5.5, step: 0.2, unit: 'mm', modes: [...CLAMP, ...ZIP] },
      { key: 'tieWidthMm', type: 'number', min: 2.5, max: 8.0, step: 0.2, unit: 'mm', modes: ZIP },
      { key: 'tieThicknessMm', type: 'number', min: 1.0, max: 2.4, step: 0.1, unit: 'mm', modes: ZIP },
      { key: 'fourWayEntry', type: 'checkbox', modes: ZIP },
      { key: 'bodyColorHex', type: 'color' },
      { key: 'labelColorHex', type: 'color', modes: BAG },
    ],
    metrics: [
      { key: 'partCount', digits: 0 },
      { key: 'throatOpeningMm', unit: 'mm', digits: 1, modes: CLAMP },
      { key: 'estimatedStrainPercent', unit: '%', digits: 2, modes: CLAMP },
      { key: 'flexStrainWarning', warning: true, modes: CLAMP },
      { key: 'estimatedPrintTimeHours', unit: 'h', digits: 2 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
