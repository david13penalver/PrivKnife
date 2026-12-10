import { describe, expect, it } from 'vitest';
import { handleSvgExtruderWorkerMessage } from './worker';
import { extractSvgColorLayers, sanitizeSvgInput } from './svg-parse';
import { buildDefaultLayerConfigs } from './engine';
import { KEYCHAIN_VALID_OPTIONS, STARTER_SVG_PRESETS } from './test-fixtures';
import { SvgExtruderWorkerResponse } from './types';

describe('SVG to 3D Extruder Worker (Spec 158 — Seam 2)', () => {
  it('emits progress and transfers preview and .3mf/.stl export buffers cleanly', async () => {
    const clean = sanitizeSvgInput(STARTER_SVG_PRESETS[0].svg);
    const extracted = extractSvgColorLayers(clean, 12);
    const options = {
      ...KEYCHAIN_VALID_OPTIONS,
      layers: buildDefaultLayerConfigs(extracted, 'keychain'),
    };

    const messages: SvgExtruderWorkerResponse[] = [];
    const post = (m: SvgExtruderWorkerResponse) => messages.push(m);

    await handleSvgExtruderWorkerMessage({ id: 1, type: 'preview', extracted, options }, post);
    const progress = messages
      .filter((m) => m.type === 'progress')
      .map((m) => (m as { percent: number }).percent);
    expect(progress).toEqual([15, 70, 100]);

    const preview = messages.find((m) => m.type === 'preview');
    expect(preview?.type).toBe('preview');
    if (preview?.type === 'preview') {
      expect(preview.parts.length).toBe(4);
      expect(preview.metrics.activeColorCount).toBe(4);
    }

    await handleSvgExtruderWorkerMessage(
      { id: 2, type: 'export', format: '3mf', extracted, options },
      post
    );
    const exp = messages.find((m) => m.id === 2 && m.type === 'export-result');
    expect(exp?.type).toBe('export-result');
    if (exp?.type === 'export-result') {
      expect(exp.fileName.endsWith('.3mf')).toBe(true);
      expect(exp.buffer.byteLength).toBeGreaterThan(200);
    }
  });

  it('reports typed validation error for invalid options', async () => {
    const clean = sanitizeSvgInput(STARTER_SVG_PRESETS[0].svg);
    const extracted = extractSvgColorLayers(clean, 12);
    const messages: SvgExtruderWorkerResponse[] = [];
    await handleSvgExtruderWorkerMessage(
      {
        id: 9,
        type: 'preview',
        extracted,
        options: { ...KEYCHAIN_VALID_OPTIONS, targetWidthMm: 500 },
      },
      (m) => messages.push(m)
    );
    expect(messages.find((m) => m.type === 'error')).toEqual({
      id: 9,
      type: 'error',
      errorKey: 'invalid',
    });
  });
});
