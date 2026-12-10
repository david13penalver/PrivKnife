export type SplitMode = 'single_plane' | 'auto_bed_grid' | 'custom_grid';
export type CutAxis = 'x' | 'y' | 'z';
export type ConnectorType = 'none' | 'dowels' | 'dovetail';
export type DowelProfile = 'octagonal' | 'cylindrical';
export type SampleMeshId = 'sword_guard' | 'large_tray' | 'tall_column';
export type InputMeshUnits = 'mm' | 'in';

export interface BedPreset {
  id: string;
  label: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export const BED_PRESETS: readonly BedPreset[] = [
  { id: 'a1_mini', label: 'Bambu A1 Mini (180×180×180)', widthMm: 180, depthMm: 180, heightMm: 180 },
  { id: 'ender3', label: 'Ender 3 (220×220×250)', widthMm: 220, depthMm: 220, heightMm: 250 },
  { id: 'prusa_mk4', label: 'Prusa MK4 (250×210×220)', widthMm: 250, depthMm: 210, heightMm: 220 },
  { id: 'bambu_256', label: 'Bambu P1S/X1C (256×256×256)', widthMm: 256, depthMm: 256, heightMm: 256 },
  { id: 'voron_300', label: 'Voron 300 (300×300×300)', widthMm: 300, depthMm: 300, heightMm: 300 },
  { id: 'voron_350', label: 'Voron 350 (350×350×350)', widthMm: 350, depthMm: 350, heightMm: 350 },
];

export interface BedSplitterOptions {
  mode: SplitMode;
  inputUnits: InputMeshUnits;
  // Single plane
  cutAxis: CutAxis;
  cutPositionRatio: number; // 0.15..0.85
  // Auto-fit bed
  bedWidthMm: number; // 120..400
  bedDepthMm: number; // 120..400
  bedHeightMm: number; // 120..450
  bedMarginMm: number; // 5..25
  // Custom grid
  splitsX: number; // 1..4
  splitsY: number; // 1..4
  splitsZ: number; // 1..3
  // Connectors
  connectorType: ConnectorType;
  dowelProfile: DowelProfile;
  dowelDiameterMm: number; // 3..12
  dowelDepthMm: number; // 4..18
  dowelCountPerSeam: number; // 1..4
  dovetailWidthMm: number; // 8..24
  dovetailDepthMm: number; // 4..14
  clearanceMm: number; // 0.10..0.50
  // Preview & export
  explodedGapMm: number; // 0..40
  autoGroundParts: boolean;
}

export const DEFAULT_BED_SPLITTER_OPTIONS: BedSplitterOptions = {
  mode: 'auto_bed_grid',
  inputUnits: 'mm',
  cutAxis: 'x',
  cutPositionRatio: 0.5,
  bedWidthMm: 180,
  bedDepthMm: 180,
  bedHeightMm: 180,
  bedMarginMm: 10,
  splitsX: 2,
  splitsY: 1,
  splitsZ: 1,
  connectorType: 'dowels',
  dowelProfile: 'octagonal',
  dowelDiameterMm: 6,
  dowelDepthMm: 8,
  dowelCountPerSeam: 2,
  dovetailWidthMm: 14,
  dovetailDepthMm: 8,
  clearanceMm: 0.25,
  explodedGapMm: 14,
  autoGroundParts: true,
};

export interface SplitPartSummary {
  id: string;
  name: string;
  gridCoord: [number, number, number];
  widthMm: number;
  depthMm: number;
  heightMm: number;
  triangleCount: number;
  fitsTargetBed: boolean;
}

export interface BedSplitterMetrics {
  originalWidthMm: number;
  originalDepthMm: number;
  originalHeightMm: number;
  originalTriangles: number;
  partCount: number;
  dowelPinCount: number;
  allPartsFitBed: boolean;
  totalEstimatedWeightG: number;
  parts: SplitPartSummary[];
  hasNonManifoldWarning: boolean;
  maxPartsExceededWarning: boolean;
}

export interface PreviewPartPayload {
  name: string;
  gridCoord: [number, number, number];
  isDowelPlate: boolean;
  positions: ArrayBuffer;
  indices: ArrayBuffer | null;
  colorHex: string;
}

export interface SplitPlanePreview {
  axis: CutAxis;
  positionMm: number;
  minA: number;
  maxA: number;
  minB: number;
  maxB: number;
}

export type BedSplitterExportFormat = '3mf' | 'zip' | 'stl';

export type BedSplitterWorkerRequest =
  | { id: number; type: 'load-sample'; sampleId: SampleMeshId; options: BedSplitterOptions }
  | { id: number; type: 'load-file'; buffer: ArrayBuffer; fileName: string; options: BedSplitterOptions }
  | { id: number; type: 'reslice'; options: BedSplitterOptions }
  | { id: number; type: 'export'; format: BedSplitterExportFormat; options: BedSplitterOptions };

export type BedSplitterWorkerResponse =
  | { id: number; type: 'progress'; percent: number }
  | {
      id: number;
      type: 'preview';
      parts: PreviewPartPayload[];
      planes: SplitPlanePreview[];
      metrics: BedSplitterMetrics;
      largeMeshWarning: boolean;
    }
  | {
      id: number;
      type: 'export-result';
      format: BedSplitterExportFormat;
      buffer: ArrayBuffer;
      fileName: string;
      mimeType: string;
      metrics: BedSplitterMetrics;
    }
  | { id: number; type: 'error'; errorKey: string };
