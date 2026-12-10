import { describe, expect, it, vi } from 'vitest';
import { WorkshopResponse } from '../shared/workshop-protocol';
import {
  CONTROLLER_CRADLE_FIXTURE,
  INVALID_MAGNET_ROOF_FIXTURE,
  MINI_BASE_32MM_10PACK_FIXTURE,
} from './test-fixtures';
import { handleDisplayStandWorkerMessage } from './worker';

describe('display-stand-mini-base-maker worker', () => {
  it('handles preview, stl, 3mf, and magnet roof validation errors without network calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');
    const posted: { message: WorkshopResponse; transfer?: Transferable[] }[] = [];
    const post = (message: WorkshopResponse, transfer?: Transferable[]) => {
      posted.push({ message, transfer });
    };

    await handleDisplayStandWorkerMessage(
      { type: 'preview', options: MINI_BASE_32MM_10PACK_FIXTURE },
      post
    );
    const previewMsg = posted.find((p) => p.message.type === 'preview');
    expect(previewMsg?.message.type).toBe('preview');
    if (previewMsg?.message.type === 'preview') {
      expect(previewMsg.message.parts.length).toBe(10);
    }
    expect(previewMsg!.transfer?.length).toBeGreaterThan(0);

    posted.length = 0;
    await handleDisplayStandWorkerMessage(
      { type: 'stl', options: CONTROLLER_CRADLE_FIXTURE },
      post
    );
    expect(posted.some((p) => p.message.type === 'download')).toBe(true);

    posted.length = 0;
    await handleDisplayStandWorkerMessage(
      { type: '3mf', options: MINI_BASE_32MM_10PACK_FIXTURE },
      post
    );
    expect(posted.some((p) => p.message.type === 'download')).toBe(true);

    posted.length = 0;
    await handleDisplayStandWorkerMessage(
      { type: 'preview', options: INVALID_MAGNET_ROOF_FIXTURE },
      post
    );
    const errMsg = posted.find((p) => p.message.type === 'error');
    expect(errMsg?.message.type).toBe('error');

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });
});
