import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { TabletopCardDiceMakerComponent } from './tabletop-card-dice-maker.component';

afterEach(() => vi.unstubAllGlobals());

it('applies Tabletop presets, queues preview, and terminates worker on destroy', async () => {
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
  await i18n.loadEnglishTools('tabletopCardDiceMaker');
  await i18n.setLanguage('en');

  const fixture = TestBed.createComponent(TabletopCardDiceMakerComponent);
  fixture.detectChanges();
  await new Promise((r) => setTimeout(r, 170));
  expect(workers[0].postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'preview' }));

  const btns = Array.from(
    fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
  );
  const towerBtn = btns.find((b) => b.textContent?.includes('Compact D20 Travel Dice Tower'));
  expect(towerBtn).toBeDefined();
  towerBtn!.click();
  fixture.detectChanges();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers[workers.length - 1].postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: 'preview',
      options: expect.objectContaining({ mode: 'dice_tower', maxDiceSizeMm: 22, baffleCount: 3 }),
    })
  );

  fixture.destroy();
  expect(workers[workers.length - 1].terminate).toHaveBeenCalled();
});
