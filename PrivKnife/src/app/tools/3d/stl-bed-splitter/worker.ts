/// <reference lib="webworker" />

import * as THREE from 'three';
import {
  buildSampleMesh,
  DOWEL_COLOR_HEX,
  exportCombinedStl,
  exportSplit3mf,
  exportSplitZip,
  parseUploadedMesh,
  splitMeshWithConnectors,
  SplitResult,
  validateBedSplitterOptions,
  WARN_TRIANGLES_CAP,
  WARN_UPLOAD_BYTES,
} from './engine';
import { countTriangles } from '../shared/mesh-export';
import {
  BedSplitterWorkerRequest,
  BedSplitterWorkerResponse,
  PreviewPartPayload,
} from './types';

export interface BedSplitterWorkerState {
  sourceGeometry: THREE.BufferGeometry | null;
  hasNonManifoldWarning: boolean;
  largeMeshWarning: boolean;
  baseFileName: string;
  dispose(): void;
}

export function createBedSplitterWorkerState(): BedSplitterWorkerState {
  return {
    sourceGeometry: null,
    hasNonManifoldWarning: false,
    largeMeshWarning: false,
    baseFileName: 'model',
    dispose() {
      this.sourceGeometry?.dispose();
      this.sourceGeometry = null;
    },
  };
}

function serializePreviewPart(
  geometry: THREE.BufferGeometry,
  name: string,
  gridCoord: [number, number, number],
  colorHex: string,
  isDowelPlate: boolean
): { payload: PreviewPartPayload; transfers: Transferable[] } {
  const posAttr = geometry.getAttribute('position');
  const positions = Float32Array.from(posAttr.array as ArrayLike<number>).buffer;
  const indices = geometry.index ? Uint32Array.from(geometry.index.array as ArrayLike<number>).buffer : null;
  const transfers: Transferable[] = indices ? [positions, indices] : [positions];
  return {
    payload: {
      name,
      gridCoord,
      isDowelPlate,
      positions,
      indices,
      colorHex,
    },
    transfers,
  };
}

function disposeSplitResult(result: SplitResult | null): void {
  if (!result) return;
  result.parts.forEach((p) => p.geometry.dispose());
  result.dowels?.geometry.dispose();
}

export async function handleBedSplitterWorkerMessage(
  request: BedSplitterWorkerRequest,
  post: (msg: BedSplitterWorkerResponse, transfer?: Transferable[]) => void,
  state: BedSplitterWorkerState
): Promise<void> {
  const id = request?.id ?? 0;

  if (!request) {
    post({ id, type: 'error', errorKey: 'invalid' });
    return;
  }

  const validation = validateBedSplitterOptions(request.options);
  if (!validation.valid) {
    post({ id, type: 'error', errorKey: validation.error ?? 'invalid' });
    return;
  }

  let result: SplitResult | null = null;
  try {
    post({ id, type: 'progress', percent: 10 });

    if (request.type === 'load-sample') {
      state.sourceGeometry?.dispose();
      state.sourceGeometry = buildSampleMesh(request.sampleId);
      state.hasNonManifoldWarning = false;
      state.largeMeshWarning = false;
      state.baseFileName = request.sampleId;
    } else if (request.type === 'load-file') {
      const parsed = await parseUploadedMesh(
        request.buffer,
        request.fileName,
        request.options.inputUnits
      );
      state.sourceGeometry?.dispose();
      state.sourceGeometry = parsed.geometry;
      state.hasNonManifoldWarning = parsed.hasNonManifoldWarning;
      state.largeMeshWarning =
        request.buffer.byteLength > WARN_UPLOAD_BYTES ||
        countTriangles(parsed.geometry) > WARN_TRIANGLES_CAP;
      state.baseFileName =
        request.fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'model';
    } else if (!state.sourceGeometry) {
      post({ id, type: 'error', errorKey: 'noMeshLoaded' });
      return;
    }

    post({ id, type: 'progress', percent: 45 });
    result = splitMeshWithConnectors(state.sourceGeometry, request.options);
    result.metrics.hasNonManifoldWarning = state.hasNonManifoldWarning;
    post({ id, type: 'progress', percent: 80 });

    if (request.type === 'export') {
      let buffer: ArrayBuffer;
      let mimeType: string;
      let ext: string;
      if (request.format === '3mf') {
        const blob = await exportSplit3mf(result, request.options);
        buffer = await blob.arrayBuffer();
        mimeType = 'model/3mf';
        ext = '3mf';
      } else if (request.format === 'zip') {
        const blob = await exportSplitZip(result, request.options);
        buffer = await blob.arrayBuffer();
        mimeType = 'application/zip';
        ext = 'zip';
      } else {
        buffer = exportCombinedStl(result);
        mimeType = 'model/stl';
        ext = 'stl';
      }
      post({ id, type: 'progress', percent: 100 });
      post(
        {
          id,
          type: 'export-result',
          format: request.format,
          buffer,
          fileName: `privknife-${state.baseFileName}-split.${ext}`,
          mimeType,
          metrics: result.metrics,
        },
        [buffer]
      );
      return;
    }

    const parts: PreviewPartPayload[] = [];
    const transfers: Transferable[] = [];
    for (const part of result.parts) {
      const ser = serializePreviewPart(
        part.geometry,
        part.name,
        part.gridCoord,
        part.colorHex,
        false
      );
      parts.push(ser.payload);
      transfers.push(...ser.transfers);
    }

    if (result.dowels) {
      const dowelClone = result.dowels.geometry.clone();
      dowelClone.translate(0, -(result.metrics.originalDepthMm / 2 + 24), 0);
      try {
        const ser = serializePreviewPart(
          dowelClone,
          'alignment_dowels',
          [0, -1, 0],
          DOWEL_COLOR_HEX,
          true
        );
        parts.push(ser.payload);
        transfers.push(...ser.transfers);
      } finally {
        dowelClone.dispose();
      }
    }

    post({ id, type: 'progress', percent: 100 });
    post(
      {
        id,
        type: 'preview',
        parts,
        planes: result.planes,
        metrics: result.metrics,
        largeMeshWarning: state.largeMeshWarning,
      },
      transfers
    );
  } catch (err) {
    const known =
      err instanceof Error &&
      ['emptyFile', 'unsupportedFormat', 'corruptMesh', 'meshTooLarge', 'invalid'].includes(
        err.message
      );
    post({ id, type: 'error', errorKey: known ? err.message : 'generationError' });
  } finally {
    disposeSplitResult(result);
  }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const state = createBedSplitterWorkerState();
  addEventListener('message', (event: MessageEvent<BedSplitterWorkerRequest>) => {
    void handleBedSplitterWorkerMessage(
      event.data,
      (message, transfer) => postMessage(message, { transfer: transfer ?? [] }),
      state
    );
  });
}
