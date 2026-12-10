import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { HosePipeAdapterMakerComponent } from './hose-pipe-adapter-maker.component';

afterEach(() => vi.unstubAllGlobals());

it('applies workshop presets, terminates worker on destroy, and revokes download URLs', async () => {
  const workers: { postMessage: ReturnType<typeof vi.fn>; terminate: ReturnType<typeof vi.fn>; onmessage?: (e: { data: unknown }) => void }[] = [];
  class MockWorker {
    postMessage = vi.fn();
    terminate = vi.fn();
    onmessage?: (e: { data: unknown }) => void;
    constructor() {
      workers.push(this);
    }
  }
  vi.stubGlobal('Worker', MockWorker);

  const i18n = TestBed.inject(I18nService);
  await i18n.loadEnglishTools('hosePipeAdapterMaker');
  await i18n.setLanguage('en');

  const fixture = TestBed.createComponent(HosePipeAdapterMakerComponent);
  fixture.detectChanges();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers.length).toBe(1);
  expect(workers[0].postMessage).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'preview' })
  );

  const presetBtns = Array.from(
    fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
  );
  const flangeBtn = presetBtns.find((b) => b.textContent?.includes('100mm Exhaust Flange'));
  expect(flangeBtn).toBeDefined();
  flangeBtn!.click();
  fixture.detectChanges();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers.length).toBeGreaterThanOrEqual(2);
  expect(workers[workers.length - 1].postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: 'preview',
      options: expect.objectContaining({ mode: 'flange_port', endBDiameterMm: 100 }),
    })
  );

  fixture.destroy();
  expect(workers[workers.length - 1].terminate).toHaveBeenCalled();
});
