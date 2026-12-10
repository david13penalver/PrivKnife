import { DEFAULT_MULTIBOARD_OPTIONS, MultiboardOptions } from './types';

export const CORE_TILE_8X8_FIXTURE: MultiboardOptions = {
  ...DEFAULT_MULTIBOARD_OPTIONS,
  mode: 'tile_grid',
  tileCols: 8,
  tileRows: 8,
  borderStyle: 'core_open',
};

export const SNAP_M4_6PACK_FIXTURE: MultiboardOptions = {
  ...DEFAULT_MULTIBOARD_OPTIONS,
  mode: 'snap_insert',
  snapCenter: 'hex_nut_m4',
  clearanceMm: 0.2,
  copyCount: 6,
};

export const TOOL_RING_2U_FIXTURE: MultiboardOptions = {
  ...DEFAULT_MULTIBOARD_OPTIONS,
  mode: 'hook_peg',
  spanUnits: 2,
  hookStyle: 'tool_ring',
  ringDiameterMm: 45,
  clearanceMm: 0.2,
};

export const HANGING_BIN_4U_FIXTURE: MultiboardOptions = {
  ...DEFAULT_MULTIBOARD_OPTIONS,
  mode: 'hanging_bin',
  binWidthUnits: 4,
  binDepthMm: 60,
  binHeightMm: 50,
  binDividers: 2,
  binFrontScoop: true,
  binLabel: 'M3 BOLTS',
};

export const INVALID_TILE_GRID_FIXTURE: MultiboardOptions = {
  ...DEFAULT_MULTIBOARD_OPTIONS,
  mode: 'tile_grid',
  tileCols: 20,
};
