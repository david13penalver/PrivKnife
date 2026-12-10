import { DEFAULT_TABLETOP_OPTIONS, TabletopCardDiceOptions } from './types';

export const COMMANDER_DECK_BOX_FIXTURE: TabletopCardDiceOptions = {
  ...DEFAULT_TABLETOP_OPTIONS,
  mode: 'deck_box',
  cardPreset: 'standard_tcg',
  sleeveType: 'double_sleeved',
  cardCount: 100,
  includeSlidingLid: true,
  includeDiceCompartment: false,
  deckLabel: 'COMMANDER',
};

export const DRAW_DISCARD_SHOE_FIXTURE: TabletopCardDiceOptions = {
  ...DEFAULT_TABLETOP_OPTIONS,
  mode: 'draw_discard_tray',
  cardPreset: 'standard_euro',
  sleeveType: 'single_sleeved',
  cardCount: 75,
  wellCount: 2,
  tiltAngleDeg: 10,
};

export const TOKEN_TRAY_4CELL_FIXTURE: TabletopCardDiceOptions = {
  ...DEFAULT_TABLETOP_OPTIONS,
  mode: 'token_tray',
  trayCols: 2,
  trayRows: 2,
  cellWidthMm: 48,
  cellDepthMm: 48,
  trayHeightMm: 26,
  stackableRim: true,
};

export const D20_DICE_TOWER_FIXTURE: TabletopCardDiceOptions = {
  ...DEFAULT_TABLETOP_OPTIONS,
  mode: 'dice_tower',
  maxDiceSizeMm: 22,
  baffleCount: 3,
  towerHeightMm: 150,
  catchTrayLengthMm: 85,
};

export const INVALID_TABLETOP_OPTIONS: TabletopCardDiceOptions = {
  ...DEFAULT_TABLETOP_OPTIONS,
  cardCount: 5,
  wallThicknessMm: 0.4,
  towerHeightMm: 40,
  maxDiceSizeMm: 50,
};
