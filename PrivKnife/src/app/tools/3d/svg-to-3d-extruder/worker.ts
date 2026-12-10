/// <reference lib="webworker" />

import {
  BuiltSvgPart,
  calculateSvg3dMetrics,
  exportSvgTo3mf,
  exportSvgToBinaryStl,
  generateSvg3dParts,
  validateSvgTo3dOptions,
} from './engine';
import {
  SvgExtruderWorkerRequest,
  SvgExtruderWorkerResponse,
  SvgPreviewPartPayload,
} from './types';

export async function handleSvgExtruderWorkerMessage(
  request: SvgExtruderWorkerRequest,
  post: (msg: SvgExtruderWorkerResponse, transfer?: Transferable[]) => void
): Promise<void> {
  const id = request?.id ?? 0;
  if (!request || !request.extracted || !request.options) {
    post({ id, type: 'error', errorKey: 'invalid' });
    return;
  }

  const validation = validateSvgTo3dOptions(request.options);
  if (!validation.valid) {
    post({ id, type: 'error', errorKey: validation.error ?? 'invalid' });
    return;
  }

  let parts: BuiltSvgPart[] = [];
  try {
    post({ id, type: 'progress', percent: 15 });
    const built = generateSvg3dParts(request.extracted, request.options);
    parts = built.parts;
    const metrics = calculateSvg3dMetrics(request.extracted, request.options, parts);
    post({ id, type: 'progress', percent: 70 });

    if (request.type === 'export') {
      const buffer =
        request.format === 'stl'
          ? exportSvgToBinaryStl(parts)
          : await (await exportSvgTo3mf(request.options, parts)).arrayBuffer();
      post({ id, type: 'progress', percent: 100 });
      post(
        {
          id,
          type: 'export-result',
          format: request.format,
          buffer,
          fileName: `privknife-svg-3d-${request.options.mode}.${request.format}`,
          mimeType: `model/${request.format}`,
          metrics,
        },
        [buffer]
      );
      return;
    }

    const payload: SvgPreviewPartPayload[] = [];
    const transfers: Transferable[] = [];
    for (const part of parts) {
      const posAttr = part.geometry.getAttribute('position');
      const positions = Float32Array.from(posAttr.array as ArrayLike<number>).buffer;
      const indices = part.geometry.index
        ? Uint32Array.from(part.geometry.index.array as ArrayLike<number>).buffer
        : null;
      transfers.push(positions);
      if (indices) transfers.push(indices);
      payload.push({
        name: part.name,
        positions,
        indices,
        colorHex: part.colorHex,
        material: part.material,
      });
    }

    post({ id, type: 'progress', percent: 100 });
    post({ id, type: 'preview', parts: payload, metrics }, transfers);
  } catch (err) {
    const known =
      err instanceof Error &&
      ['invalid', 'magnetDepthExceedsBase', 'inlayTooDeep', 'noVisibleLayers'].includes(
        err.message
      );
    post({ id, type: 'error', errorKey: known ? err.message : 'generationError' });
  } finally {
    parts.forEach((p) => p.geometry.dispose());
  }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  addEventListener('message', (event: MessageEvent<SvgExtruderWorkerRequest>) => {
    void handleSvgExtruderWorkerMessage(event.data, (msg, transfer) =>
      postMessage(msg, { transfer: transfer ?? [] })
    );
  });
}
