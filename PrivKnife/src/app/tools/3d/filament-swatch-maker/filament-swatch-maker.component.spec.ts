import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { FilamentSwatchMakerComponent } from './filament-swatch-maker.component';

afterEach(() => vi.unstubAllGlobals());

it('applies Filament Swatch presets, queues preview, and terminates worker on destroy', async () => {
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
  await i18n.loadEnglishTools('filamentSwatchMaker');
  await i18n.setLanguage('en');

  const fixture = TestBed.createComponent(FilamentSwatchMakerComponent);
  fixture.detectChanges();
  await new Promise((r) => setTimeout(r, 170));
  expect(workers[0].postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'preview' }));

  const btns = Array.from(
    fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
  );
  const wedgeBtn = btns.find((b) => b.textContent?.includes('10-Step TD Lithophane Wedge'));
  expect(wedgeBtn).toBeDefined();
  wedgeBtn!.click();
  fixture.detectChanges();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers[workers.length - 1].postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: 'preview',
      options: expect.objectContaining({ mode: 'td_step_wedge', stepCount: 10 }),
    })
  );

  fixture.destroy();
  expect(workers[workers.length - 1].terminate).toHaveBeenCalled();
});
