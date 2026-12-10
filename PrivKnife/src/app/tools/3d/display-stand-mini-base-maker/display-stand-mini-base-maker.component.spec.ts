import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { DisplayStandMiniBaseMakerComponent } from './display-stand-mini-base-maker.component';

afterEach(() => vi.unstubAllGlobals());

it('applies Display Stand & Mini Base presets, queues preview, and terminates worker on destroy', async () => {
  const workers: { postMessage: ReturnType<typeof vi.fn>; terminate: ReturnType<typeof vi.fn> }[] = [];
  class MockWorker {
    postMessage = vi.fn();
    terminate = vi.fn();
    constructor() {
      workers.push(this);
    }
  }
  vi.stubGlobal('Worker', MockWorker);

  const i18n = TestBed.inject(I18nService);
  await i18n.loadEnglishTools('displayStandMiniBaseMaker');
  await i18n.setLanguage('en');

  const fixture = TestBed.createComponent(DisplayStandMiniBaseMakerComponent);
  fixture.detectChanges();
  await new Promise((r) => setTimeout(r, 170));
  expect(workers[0].postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'preview' }));

  const btns = Array.from(
    fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
  );
  const riserBtn = btns.find((b) => b.textContent?.includes('3-Tier Figurine Showcase Riser'));
  expect(riserBtn).toBeDefined();
  riserBtn!.click();
  fixture.detectChanges();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers[workers.length - 1].postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: 'preview',
      options: expect.objectContaining({ mode: 'display_riser', tierCount: 3, riserWidthMm: 180 }),
    })
  );

  fixture.destroy();
  expect(workers[workers.length - 1].terminate).toHaveBeenCalled();
});
