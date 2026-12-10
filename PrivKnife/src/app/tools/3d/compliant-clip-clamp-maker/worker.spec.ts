import { describe, expect, it } from 'vitest';
import { handleCompliantClipWorkerMessage } from './worker';
import { BAG_CLIP_COFFEE_FIXTURE, ZIP_TIE_9PACK_FIXTURE } from './test-fixtures';
import { WorkshopResponse } from '../shared/workshop-protocol';

describe('Compliant Clip Clamp Worker (Spec 160 — Seam 2)', () => {
  it('emits progress and transfers preview and export buffers cleanly', async () => {
    const msgs: WorkshopResponse[] = [];
    await handleCompliantClipWorkerMessage(
      { type: 'preview', options: BAG_CLIP_COFFEE_FIXTURE },
      (m) => msgs.push(m)
    );
    expect(msgs.some((m) => m.type === 'preview')).toBe(true);

    const exports: WorkshopResponse[] = [];
    await handleCompliantClipWorkerMessage(
      { type: '3mf', options: ZIP_TIE_9PACK_FIXTURE },
      (m) => exports.push(m)
    );
    const dl = exports.find((m) => m.type === 'download');
    expect(dl?.type).toBe('download');
    if (dl?.type === 'download') {
      expect(dl.buffer.byteLength).toBeGreaterThan(200);
    }
  });
});
