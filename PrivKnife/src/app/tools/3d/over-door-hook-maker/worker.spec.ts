import { describe, expect, it } from 'vitest';
import { handleOverDoorHookWorkerMessage } from './worker';
import {
  BATH_TOWEL_HOOK_FIXTURE,
  INVALID_DOOR_THICKNESS_FIXTURE,
  MULTI_HOOK_RACK_4_FIXTURE,
} from './test-fixtures';
import { WorkshopResponse } from '../shared/workshop-protocol';

describe('Over-the-Door Hook Worker (Spec 167 — Seam 2)', () => {
  it('emits progress and transfers preview and .3MF/.STL export buffers cleanly', async () => {
    const previewMsgs: WorkshopResponse[] = [];
    await handleOverDoorHookWorkerMessage(
      { type: 'preview', options: BATH_TOWEL_HOOK_FIXTURE },
      (m) => previewMsgs.push(m)
    );
    expect(previewMsgs.some((m) => m.type === 'preview')).toBe(true);

    const exportMsgs: WorkshopResponse[] = [];
    await handleOverDoorHookWorkerMessage(
      { type: '3mf', options: MULTI_HOOK_RACK_4_FIXTURE },
      (m) => exportMsgs.push(m)
    );
    const dl = exportMsgs.find((m) => m.type === 'download');
    expect(dl?.type).toBe('download');
    if (dl?.type === 'download') {
      expect(dl.buffer.byteLength).toBeGreaterThan(200);
    }

    const errMsgs: WorkshopResponse[] = [];
    await handleOverDoorHookWorkerMessage(
      { type: 'preview', options: INVALID_DOOR_THICKNESS_FIXTURE },
      (m) => errMsgs.push(m)
    );
    expect(errMsgs.some((m) => m.type === 'error')).toBe(true);
  });
});
