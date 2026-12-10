import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MeshWorkshop } from '../shared/workshop';
import type { WorkshopDefinition } from '../shared/workshop-config';
import { DEFAULT_TABLETOP_OPTIONS } from './types';

const DECK = ['deck_box'];
const SHOE = ['draw_discard_tray'];
const TOKEN = ['token_tray'];
const TOWER = ['dice_tower'];
const CARD_MODES = [...DECK, ...SHOE];

@Component({
  selector: 'app-tabletop-card-dice-maker',
  standalone: true,
  imports: [MeshWorkshop],
  templateUrl: './tabletop-card-dice-maker.component.html',
  styleUrl: './tabletop-card-dice-maker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabletopCardDiceMakerComponent {
  readonly definition: WorkshopDefinition = {
    id: 'tabletop-card-dice-maker',
    i18n: 'tabletopCardDiceMaker',
    initial: { ...DEFAULT_TABLETOP_OPTIONS },
    presets: [
      {
        label: 'tools.tabletopCardDiceMaker.presetCommanderBox',
        patch: {
          mode: 'deck_box',
          cardPreset: 'standard_tcg',
          sleeveType: 'double_sleeved',
          cardCount: 100,
          includeSlidingLid: true,
          deckLabel: 'COMMANDER',
        },
      },
      {
        label: 'tools.tabletopCardDiceMaker.presetDrawShoe',
        patch: {
          mode: 'draw_discard_tray',
          cardPreset: 'standard_euro',
          sleeveType: 'single_sleeved',
          wellCount: 2,
          tiltAngleDeg: 10,
        },
      },
      {
        label: 'tools.tabletopCardDiceMaker.presetTokenTray',
        patch: {
          mode: 'token_tray',
          trayCols: 2,
          trayRows: 2,
          cellWidthMm: 48,
          cellDepthMm: 48,
          trayHeightMm: 26,
          stackableRim: true,
        },
      },
      {
        label: 'tools.tabletopCardDiceMaker.presetDiceTower',
        patch: {
          mode: 'dice_tower',
          maxDiceSizeMm: 22,
          baffleCount: 3,
          towerHeightMm: 150,
          catchTrayLengthMm: 85,
        },
      },
    ],
    colors: ['bodyColorHex', 'accentColorHex'],
    fields: [
      { key: 'mode', type: 'select', choices: [...DECK, ...SHOE, ...TOKEN, ...TOWER] },
      {
        key: 'cardPreset',
        type: 'select',
        choices: ['standard_tcg', 'mini_euro', 'standard_euro', 'tarot', 'bridge_uno', 'custom'],
        modes: CARD_MODES,
      },
      { key: 'customCardWidthMm', type: 'number', min: 35, max: 100, step: 0.5, unit: 'mm', modes: CARD_MODES },
      { key: 'customCardHeightMm', type: 'number', min: 50, max: 145, step: 0.5, unit: 'mm', modes: CARD_MODES },
      { key: 'sleeveType', type: 'select', choices: ['unsleeved', 'single_sleeved', 'double_sleeved'], modes: CARD_MODES },
      { key: 'cardCount', type: 'number', min: 20, max: 120, step: 5, slider: true, modes: CARD_MODES },
      { key: 'wallThicknessMm', type: 'number', min: 1.8, max: 4.0, step: 0.2, unit: 'mm', slider: true },
      { key: 'clearanceMm', type: 'number', min: 0.12, max: 0.4, step: 0.02, unit: 'mm', modes: DECK },
      { key: 'includeSlidingLid', type: 'checkbox', modes: DECK },
      { key: 'includeDiceCompartment', type: 'checkbox', modes: DECK },
      { key: 'deckLabel', type: 'text', maxLength: 14, modes: DECK },
      {
        key: 'wellCount',
        type: 'select',
        choices: [
          { value: 1, label: 'tools.tabletopCardDiceMaker.wells1' },
          { value: 2, label: 'tools.tabletopCardDiceMaker.wells2' },
        ],
        modes: SHOE,
      },
      { key: 'tiltAngleDeg', type: 'number', min: 6, max: 15, step: 1, unit: 'deg', slider: true, modes: SHOE },
      { key: 'trayCols', type: 'number', min: 1, max: 3, step: 1, modes: TOKEN },
      { key: 'trayRows', type: 'number', min: 1, max: 2, step: 1, modes: TOKEN },
      { key: 'cellWidthMm', type: 'number', min: 35, max: 85, step: 1, unit: 'mm', modes: TOKEN },
      { key: 'cellDepthMm', type: 'number', min: 35, max: 85, step: 1, unit: 'mm', modes: TOKEN },
      { key: 'trayHeightMm', type: 'number', min: 18, max: 45, step: 1, unit: 'mm', modes: TOKEN },
      { key: 'stackableRim', type: 'checkbox', modes: TOKEN },
      { key: 'maxDiceSizeMm', type: 'number', min: 14, max: 26, step: 1, unit: 'mm', slider: true, modes: TOWER },
      {
        key: 'baffleCount',
        type: 'select',
        choices: [
          { value: 2, label: 'tools.tabletopCardDiceMaker.baffles2' },
          { value: 3, label: 'tools.tabletopCardDiceMaker.baffles3' },
        ],
        modes: TOWER,
      },
      { key: 'towerHeightMm', type: 'number', min: 110, max: 210, step: 5, unit: 'mm', slider: true, modes: TOWER },
      { key: 'catchTrayLengthMm', type: 'number', min: 65, max: 120, step: 5, unit: 'mm', modes: TOWER },
      { key: 'bodyColorHex', type: 'color' },
      { key: 'accentColorHex', type: 'color', modes: DECK },
    ],
    metrics: [
      { key: 'cavityWidthMm', unit: 'mm', digits: 1, modes: CARD_MODES },
      { key: 'cavityStackMm', unit: 'mm', digits: 0, modes: CARD_MODES },
      { key: 'partCount', digits: 0 },
      { key: 'estimatedPrintTimeHours', unit: 'h', digits: 2 },
    ],
    advisory: true,
    worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  };
}
