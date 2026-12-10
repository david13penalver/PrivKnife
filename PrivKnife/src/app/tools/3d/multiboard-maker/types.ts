export const GRID_PITCH_MM = 25.0;
export const TILE_THICKNESS_MM = 6.4;
export const OCTAGON_AF_MM = 22.5;
export const SMALL_HOLE_DIAMETER_MM = 6.1;
export const SNAP_DEPTH_MM = 6.4;

export type MultiboardMode = 'tile_grid' | 'snap_insert' | 'hook_peg' | 'hanging_bin';
export type TileBorderStyle = 'core_open' | 'side_edge' | 'corner_edge' | 'full_frame';
export type SnapCenterType =
  | 'blank'
  | 'hex_nut_m3'
  | 'hex_nut_m4'
  | 'hex_nut_m5'
  | 'screw_countersink'
  | 'magnet'
  | 'tile_connector';
export type HookAccessoryStyle = 'j_hook' | 'angled_peg' | 'tool_ring' | 'dual_prong';

export interface MultiboardOptions {
  [key: string]: string | number | boolean;
  mode: MultiboardMode;
  clearanceMm: number;
  // Tile grid
  tileCols: number;
  tileRows: number;
  borderStyle: TileBorderStyle;
  includeCornerStandoffs: boolean;
  // Snap insert
  snapCenter: SnapCenterType;
  magnetDiameterMm: number;
  magnetThicknessMm: number;
  copyCount: number;
  // Hook / peg
  spanUnits: number;
  hookStyle: HookAccessoryStyle;
  hookReachMm: number;
  ringDiameterMm: number;
  // Hanging bin
  binWidthUnits: number;
  binDepthMm: number;
  binHeightMm: number;
  binDividers: number;
  binFrontScoop: boolean;
  binLabel: string;
  // Colors
  bodyColorHex: string;
  labelColorHex: string;
}

export const DEFAULT_MULTIBOARD_OPTIONS: MultiboardOptions = {
  mode: 'tile_grid',
  clearanceMm: 0.2,
  tileCols: 8,
  tileRows: 8,
  borderStyle: 'core_open',
  includeCornerStandoffs: false,
  snapCenter: 'hex_nut_m4',
  magnetDiameterMm: 10,
  magnetThicknessMm: 2.5,
  copyCount: 6,
  spanUnits: 2,
  hookStyle: 'tool_ring',
  hookReachMm: 36,
  ringDiameterMm: 45,
  binWidthUnits: 4,
  binDepthMm: 60,
  binHeightMm: 50,
  binDividers: 2,
  binFrontScoop: true,
  binLabel: 'M3 BOLTS',
  bodyColorHex: '#334155',
  labelColorHex: '#F8FAFC',
};

export interface MultiboardMetrics {
  [key: string]: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  gridCellCount: number;
  partCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
}
