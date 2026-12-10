export type SvgExtrudeMode = 'keychain' | 'magnet_badge' | 'flush_inlay' | 'freestanding_logo';
export type BackingShape = 'rounded_rect' | 'circle' | 'stadium_pill' | 'hexagon' | 'shield';
export type LayerReliefMode = 'embossed' | 'debossed' | 'flush';
export type KeyringPosition = 'top_center' | 'top_left';
export type BadgeMountType = 'none' | 'magnet_single' | 'magnet_dual' | 'keyhole';
export type StarterSvgId = 'maker_shield' | 'coffee_emblem' | 'mountain_badge' | 'paw_charm';

export interface MagnetPreset {
  id: string;
  label: string;
  diameterMm: number;
  thicknessMm: number;
}

export const MAGNET_PRESETS: readonly MagnetPreset[] = [
  { id: '6x2', label: '6 × 2 mm', diameterMm: 6, thicknessMm: 2 },
  { id: '8x2', label: '8 × 2 mm', diameterMm: 8, thicknessMm: 2 },
  { id: '10x2', label: '10 × 2 mm', diameterMm: 10, thicknessMm: 2 },
  { id: '10x3', label: '10 × 3 mm', diameterMm: 10, thicknessMm: 3 },
  { id: '12x3', label: '12 × 3 mm', diameterMm: 12, thicknessMm: 3 },
];

export interface SvgColorLayerConfig {
  id: string;
  sourceHex: string;
  filamentHex: string;
  visible: boolean;
  relief: LayerReliefMode;
  heightMm: number; // 0.4..15.0
  shapeCount: number;
}

export interface ExtractedSvgContour {
  outer: [number, number][];
  holes: [number, number][][];
}

export interface ExtractedSvgLayer {
  id: string;
  sourceHex: string;
  contours: ExtractedSvgContour[];
  minSpanRatio: number;
}

export interface ExtractedSvgData {
  aspectRatio: number; // height / width
  minFeatureRatio: number;
  hasTextElementsWarning: boolean;
  layers: ExtractedSvgLayer[];
}

export interface SvgTo3dOptions {
  mode: SvgExtrudeMode;
  targetWidthMm: number; // 20..240
  backingShape: BackingShape;
  backingPaddingMm: number; // 2..15
  baseThicknessMm: number; // 1.6..10.0
  baseColorHex: string;
  inlayDepthMm: number; // 0.4..1.2
  // Keychain
  keyringPosition: KeyringPosition;
  keyringHoleDiameterMm: number; // 3.0..6.5
  // Magnet / Wall badge
  mountType: BadgeMountType;
  magnetDiameterMm: number; // 5..20
  magnetThicknessMm: number; // 1..5
  clearanceMm: number; // 0.10..0.40
  // Freestanding
  includeBaseBar: boolean;
  // Nozzle check & clustering
  nozzleDiameterMm: number; // 0.2..0.8
  colorMergeThreshold: number; // 0..40
  layers: SvgColorLayerConfig[];
}

export const DEFAULT_SVG_TO_3D_OPTIONS: SvgTo3dOptions = {
  mode: 'keychain',
  targetWidthMm: 58,
  backingShape: 'shield',
  backingPaddingMm: 6,
  baseThicknessMm: 3.0,
  baseColorHex: '#1E293B',
  inlayDepthMm: 0.6,
  keyringPosition: 'top_center',
  keyringHoleDiameterMm: 4.5,
  mountType: 'magnet_single',
  magnetDiameterMm: 8,
  magnetThicknessMm: 2,
  clearanceMm: 0.2,
  includeBaseBar: true,
  nozzleDiameterMm: 0.4,
  colorMergeThreshold: 12,
  layers: [],
};

export interface SvgTo3dMetrics {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  activeColorCount: number;
  layerSwapCount: number;
  triangleCount: number;
  estimatedWeightG: number;
  estimatedPrintTimeHours: number;
  thinFeatureWarning: boolean;
  hasTextElementsWarning: boolean;
}

export interface SvgPreviewPartPayload {
  name: string;
  positions: ArrayBuffer;
  indices: ArrayBuffer | null;
  colorHex: string;
  material: number;
}

export type SvgExtruderWorkerRequest =
  | {
      id: number;
      type: 'preview';
      extracted: ExtractedSvgData;
      options: SvgTo3dOptions;
    }
  | {
      id: number;
      type: 'export';
      format: '3mf' | 'stl';
      extracted: ExtractedSvgData;
      options: SvgTo3dOptions;
    };

export type SvgExtruderWorkerResponse =
  | { id: number; type: 'progress'; percent: number }
  | {
      id: number;
      type: 'preview';
      parts: SvgPreviewPartPayload[];
      metrics: SvgTo3dMetrics;
    }
  | {
      id: number;
      type: 'export-result';
      format: '3mf' | 'stl';
      buffer: ArrayBuffer;
      fileName: string;
      mimeType: string;
      metrics: SvgTo3dMetrics;
    }
  | { id: number; type: 'error'; errorKey: string };
