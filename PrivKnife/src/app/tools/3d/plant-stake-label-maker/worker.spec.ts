import { describe, expect, it, vi } from 'vitest';
import { WorkshopResponse } from '../shared/workshop-protocol';
import {
  CABLE_ID_TAGS_8PACK_FIXTURE,
  EMPTY_LABEL_BATCH_FIXTURE,
  HERB_TSTAKES_6PACK_FIXTURE,
} from './test-fixtures';
import { handlePlantStakeWorkerMessage } from './worker';

describe('plant-stake-label-maker worker', () => {
  it('handles preview, stl, 3mf, and empty-label validation errors without network calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');
    const posted: { message: WorkshopResponse; transfer?: Transferable[] }[] = [];
    const post = (message: WorkshopResponse, transfer?: Transferable[]) => {
      posted.push({ message, transfer });
    };

    await handlePlantStakeWorkerMessage(
      { type: 'preview', options: HERB_TSTAKES_6PACK_FIXTURE },
      post
    );
    const previewMsg = posted.find((p) => p.message.type === 'preview');
    expect(previewMsg?.message.type).toBe('preview');
    if (previewMsg?.message.type === 'preview') {
      expect(previewMsg.message.parts.length).toBe(12);
    }
    expect(previewMsg!.transfer?.length).toBeGreaterThan(0);

    posted.length = 0;
    await handlePlantStakeWorkerMessage(
      { type: 'stl', options: CABLE_ID_TAGS_8PACK_FIXTURE },
      post
    );
    expect(posted.some((p) => p.message.type === 'download')).toBe(true);

    posted.length = 0;
    await handlePlantStakeWorkerMessage(
      { type: '3mf', options: HERB_TSTAKES_6PACK_FIXTURE },
      post
    );
    expect(posted.some((p) => p.message.type === 'download')).toBe(true);

    posted.length = 0;
    await handlePlantStakeWorkerMessage(
      { type: 'preview', options: EMPTY_LABEL_BATCH_FIXTURE },
      post
    );
    expect(posted.some((p) => p.message.type === 'error')).toBe(true);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });
});
