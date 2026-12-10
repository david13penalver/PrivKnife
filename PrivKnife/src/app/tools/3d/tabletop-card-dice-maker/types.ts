export type TabletopMode = 'deck_box' | 'draw_discard_tray' | 'token_tray' | 'dice_tower';
export type CardPresetId =
  | 'standard_tcg'
  | 'mini_euro'
  | 'standard_euro'
  | 'tarot'
  | 'bridge_uno'
  | 'custom';
export type SleeveType = 'unsleeved' | 'single_sleeved' | 'double_sleeved';

export const CARD_FORMAT_DIMENSIONS: Record<
  Exclude<CardPresetId, 'custom'>,
  { w: number; h: number }
> = {
  standard_tcg: { w: 63.5, h: 88.9 },
  mini_euro: { w: 45, h: 68 },
  standard_euro: { w: 59, h: 92 },
  tarot: { w: 70, h: 120 },
  bridge_uno: { w: 57, h: 89 },
};

export const SLEEVE_PROFILES: Record<SleeveType, { marginMm: number; perCardMm: number }> = {
  unsleeved: { marginMm: 1.6, perCardMm: 0.32 },
  single_sleeved: { marginMm: 4.0, perCardMm: 0.54 },
  double_sleeved: { marginMm: 5.2, perCardMm: 0.72 },
};

export interface CardCavityDimensions {
  widthMm: number;
  heightMm: number;
  stackDepthMm: number;
}

export interface TabletopCardDiceOptions {
  [key: string]: string | number | boolean;
  mode: TabletopMode;
  cardPreset: CardPresetId;
  customCardWidthMm: number;
  customCardHeightMm: number;
  sleeveType: SleeveType;
  cardCount: number;
  wallThicknessMm: number;
  clearanceMm: number;
  // Deck box
  includeSlidingLid: boolean;
  includeDiceCompartment: boolean;
  deckLabel: string;
  // Draw / discard tray
  wellCount: 1 | 2;
  tiltAngleDeg: number;
  // Token tray
  trayCols: number;
  trayRows: number;
  cellWidthMm: number;
  cellDepthMm: number;
  trayHeightMm: number;
  stackableRim: boolean;
  // Dice tower
  maxDiceSizeMm: number;
  baffleCount: 2 | 3;
  towerHeightMm: number;
  catchTrayLengthMm: number;
  // Colors
  bodyColorHex: string;
  accentColorHex: string;
}

export const DEFAULT_TABLETOP_OPTIONS: TabletopCardDiceOptions = {
  mode: 'deck_box',
  cardPreset: 'standard_tcg',
  customCardWidthMm: 63.5,
  customCardHeightMm: 88.9,
  sleeveType: 'double_sleeved',
  cardCount: 100,
  wallThicknessMm: 2.6,
  clearanceMm: 0.22,
  includeSlidingLid: true,
  includeDiceCompartment: false,
  deckLabel: 'COMMANDER',
  wellCount: 2,
  tiltAngleDeg: 10,
  trayCols: 2,
  trayRows: 2,
  cellWidthMm: 48,
  cellDepthMm: 48,
  trayHeightMm: 26,
  stackableRim: true,
  maxDiceSizeMm: 22,
  baffleCount: 3,
  towerHeightMm: 150,
  catchTrayLengthMm: 85,
  bodyColorHex: '#1E293B',
  accentColorHex: '#F59E0B',
};

export interface TabletopMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  cavityWidthMm: number;
  cavityStackMm: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
