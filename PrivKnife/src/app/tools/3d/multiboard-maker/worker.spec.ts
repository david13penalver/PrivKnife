import { describe, expect, it } from 'vitest';
import { handleMultiboardWorkerMessage } from './worker';
import { CORE_TILE_8X8_FIXTURE, SNAP_M4_6PACK_FIXTURE } from './test-fixtures';
import { WorkshopResponse } from '../shared/workshop-protocol';

describe('Multiboard Maker Worker (Spec 161 — Seam 2)', () => {
  it('emits progress and transfers preview and .3mf export buffers cleanly', async () => {
    const msgs: WorkshopResponse[] = [];
    await handleMultiboardWorkerMessage(
      { type: 'preview', options: CORE_TILE_8X8_FIXTURE },
      (m) => msgs.push(m)
    );
    expect(msgs.some((m) => m.type === 'preview')).toBe(true);

    const exp: WorkshopResponse[] = [];
    await handleMultiboardWorkerMessage(
      { type: '3mf', options: SNAP_M4_6PACK_FIXTURE },
      (m) => exp.push(m)
    );
    const dl = exp.find((m) => m.type === 'download');
    expect(dl?.type).toBe('download');
    if (dl?.type === 'download') {
      expect(dl.buffer.byteLength).toBeGreaterThan(200);
    }
  });
});
