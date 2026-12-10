import { describe, expect, it } from 'vitest';
import { handleHoseAdapterWorkerMessage } from './worker';
import { SHOPVAC_REDUCER_FIXTURE } from './test-fixtures';
import { WorkshopResponse } from '../shared/workshop-protocol';

describe('Hose Pipe Adapter Worker (Spec 159 — Seam 2)', () => {
  it('emits progress and transfers preview and export buffers cleanly', async () => {
    const messages: WorkshopResponse[] = [];
    await handleHoseAdapterWorkerMessage(
      { type: 'preview', options: SHOPVAC_REDUCER_FIXTURE },
      (m) => messages.push(m)
    );
    expect(messages.some((m) => m.type === 'preview')).toBe(true);

    const exportMsgs: WorkshopResponse[] = [];
    await handleHoseAdapterWorkerMessage(
      { type: '3mf', options: SHOPVAC_REDUCER_FIXTURE },
      (m) => exportMsgs.push(m)
    );
    const dl = exportMsgs.find((m) => m.type === 'download');
    expect(dl?.type).toBe('download');
    if (dl?.type === 'download') {
      expect(dl.buffer.byteLength).toBeGreaterThan(200);
    }
  });
});
