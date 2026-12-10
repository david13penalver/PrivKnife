import { describe, expect, it, vi } from 'vitest';
import { WorkshopResponse } from '../shared/workshop-protocol';
import {
  COMMANDER_DECK_BOX_FIXTURE,
  D20_DICE_TOWER_FIXTURE,
  INVALID_TABLETOP_OPTIONS,
} from './test-fixtures';
import { handleTabletopWorkerMessage } from './worker';

describe('tabletop-card-dice-maker worker', () => {
  it('handles preview, stl, 3mf, and validation errors without network calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');
    const posted: { message: WorkshopResponse; transfer?: Transferable[] }[] = [];
    const post = (message: WorkshopResponse, transfer?: Transferable[]) => {
      posted.push({ message, transfer });
    };

    await handleTabletopWorkerMessage({ type: 'preview', options: COMMANDER_DECK_BOX_FIXTURE }, post);
    const previewMsg = posted.find((p) => p.message.type === 'preview');
    expect(previewMsg?.message.type).toBe('preview');
    if (previewMsg?.message.type === 'preview') {
      expect(previewMsg.message.parts.length).toBe(3);
    }
    expect(previewMsg!.transfer?.length).toBeGreaterThan(0);

    posted.length = 0;
    await handleTabletopWorkerMessage({ type: 'stl', options: D20_DICE_TOWER_FIXTURE }, post);
    const stlMsg = posted.find((p) => p.message.type === 'download');
    expect(stlMsg?.message.type).toBe('download');

    posted.length = 0;
    await handleTabletopWorkerMessage({ type: '3mf', options: COMMANDER_DECK_BOX_FIXTURE }, post);
    const threeMfMsg = posted.find((p) => p.message.type === 'download');
    expect(threeMfMsg?.message.type).toBe('download');

    posted.length = 0;
    await handleTabletopWorkerMessage({ type: 'preview', options: INVALID_TABLETOP_OPTIONS }, post);
    const errMsg = posted.find((p) => p.message.type === 'error');
    expect(errMsg?.message.type).toBe('error');

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });
});
