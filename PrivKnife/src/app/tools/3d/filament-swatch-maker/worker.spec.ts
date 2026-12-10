import { describe, expect, it, vi } from 'vitest';
import { WorkshopResponse } from '../shared/workshop-protocol';
import {
  INVALID_FILAMENT_SWATCH_OPTIONS,
  PRUSA_SWATCH_FIXTURE,
  TD_WEDGE_10_FIXTURE,
} from './test-fixtures';
import { handleFilamentSwatchWorkerMessage } from './worker';

describe('filament-swatch-maker worker', () => {
  it('handles preview, stl, 3mf, and validation errors without network calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');
    const posted: { message: WorkshopResponse; transfer?: Transferable[] }[] = [];
    const post = (message: WorkshopResponse, transfer?: Transferable[]) => {
      posted.push({ message, transfer });
    };

    await handleFilamentSwatchWorkerMessage(
      { type: 'preview', options: PRUSA_SWATCH_FIXTURE },
      post
    );
    const previewMsg = posted.find((p) => p.message.type === 'preview');
    expect(previewMsg).toBeDefined();
    if (previewMsg?.message.type === 'preview') {
      expect(previewMsg.message.parts.length).toBe(2);
    }
    expect(previewMsg!.transfer?.length).toBeGreaterThan(0);

    posted.length = 0;
    await handleFilamentSwatchWorkerMessage(
      { type: 'stl', options: TD_WEDGE_10_FIXTURE },
      post
    );
    const stlMsg = posted.find((p) => p.message.type === 'download');
    expect(stlMsg?.message.type).toBe('download');
    if (stlMsg?.message.type === 'download') {
      expect(stlMsg.message.buffer.byteLength).toBeGreaterThan(84);
    }

    posted.length = 0;
    await handleFilamentSwatchWorkerMessage(
      { type: '3mf', options: PRUSA_SWATCH_FIXTURE },
      post
    );
    const threeMfMsg = posted.find((p) => p.message.type === 'download');
    expect(threeMfMsg?.message.type).toBe('download');
    if (threeMfMsg?.message.type === 'download') {
      expect(threeMfMsg.message.buffer.byteLength).toBeGreaterThan(200);
    }

    posted.length = 0;
    await handleFilamentSwatchWorkerMessage(
      { type: 'preview', options: INVALID_FILAMENT_SWATCH_OPTIONS },
      post
    );
    const errMsg = posted.find((p) => p.message.type === 'error');
    expect(errMsg).toBeDefined();
    if (errMsg?.message.type === 'error') {
      expect(errMsg.message.key).toContain('layerHeightMm');
    }

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });
});
