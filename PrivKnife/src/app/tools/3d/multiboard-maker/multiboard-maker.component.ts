import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_MULTIBOARD_OPTIONS } from './types';

const TILE = ['tile_grid'];
const SNAP = ['snap_insert'];
const HOOK = ['hook_peg'];
const BIN = ['hanging_bin'];

@Component({
  selector: 'app-multiboard-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './multiboard-maker.component.html',
  styleUrl: './multiboard-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MultiboardMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'multiboard-maker',
    i18n: 'multiboardMaker',
    initial: { ...DEFAULT_MULTIBOARD_OPTIONS },
    presets: [
      {
        label: 'tools.multiboardMaker.presetTile8x8',
        patch: { mode: 'tile_grid', tileCols: 8, tileRows: 8, borderStyle: 'core_open' },
      },
      {
        label: 'tools.multiboardMaker.presetSnapsM4',
        patch: { mode: 'snap_insert', snapCenter: 'hex_nut_m4', copyCount: 6 },
      },
      {
        label: 'tools.multiboardMaker.presetToolRing',
        patch: { mode: 'hook_peg', spanUnits: 2, hookStyle: 'tool_ring', ringDiameterMm: 45 },
      },
      {
        label: 'tools.multiboardMaker.presetBin4u',
        patch: { mode: 'hanging_bin', binWidthUnits: 4, binDividers: 2, binFrontScoop: true, binLabel: 'M3 BOLTS' },
      },
    ],
    colors: ['bodyColorHex', 'labelColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...TILE, ...SNAP, ...HOOK, ...BIN] },
      { key: 'clearanceMm', type: 'number', min: 0.1, max: 0.4, step: 0.02, unit: 'mm', slider: true, modes: [...SNAP, ...HOOK, ...BIN] },
      { key: 'tileCols', type: 'number', min: 2, max: 12, step: 1, slider: true, modes: TILE },
      { key: 'tileRows', type: 'number', min: 2, max: 12, step: 1, slider: true, modes: TILE },
      { key: 'borderStyle', type: 'select', choices: ['core_open', 'side_edge', 'corner_edge', 'full_frame'], modes: TILE },
      { key: 'includeCornerStandoffs', type: 'checkbox', modes: TILE },
      { key: 'snapCenter', type: 'select', choices: ['blank', 'hex_nut_m3', 'hex_nut_m4', 'hex_nut_m5', 'screw_countersink', 'magnet', 'tile_connector'], modes: SNAP },
      { key: 'magnetDiameterMm', type: 'number', min: 6, max: 15, step: 1, unit: 'mm', modes: SNAP },
      { key: 'magnetThicknessMm', type: 'number', min: 1.5, max: 4.0, step: 0.5, unit: 'mm', modes: SNAP },
      { key: 'copyCount', type: 'number', min: 1, max: 12, step: 1, slider: true, modes: SNAP },
      { key: 'spanUnits', type: 'number', min: 1, max: 4, step: 1, modes: HOOK },
      { key: 'hookStyle', type: 'select', choices: ['tool_ring', 'j_hook', 'angled_peg', 'dual_prong'], modes: HOOK },
      { key: 'hookReachMm', type: 'number', min: 15, max: 90, step: 1, unit: 'mm', modes: HOOK },
      { key: 'ringDiameterMm', type: 'number', min: 12, max: 85, step: 1, unit: 'mm', modes: HOOK },
      { key: 'binWidthUnits', type: 'number', min: 2, max: 8, step: 1, modes: BIN },
      { key: 'binDepthMm', type: 'number', min: 35, max: 120, step: 5, unit: 'mm', modes: BIN },
      { key: 'binHeightMm', type: 'number', min: 30, max: 120, step: 5, unit: 'mm', modes: BIN },
      { key: 'binDividers', type: 'number', min: 0, max: 3, step: 1, modes: BIN },
      { key: 'binFrontScoop', type: 'checkbox', modes: BIN },
      { key: 'binLabel', type: 'text', maxLength: 14, modes: BIN },
      { key: 'bodyColorHex', type: 'color' },
      { key: 'labelColorHex', type: 'color', modes: BIN },
    ],
    metrics: [
      { key: 'gridCellCount', digits: 0 },
      { key: 'partCount', digits: 0 },
      { key: 'estimatedPrintTimeHours', unit: 'h', digits: 2 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
