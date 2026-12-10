import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { CompliantClipClampMakerComponent } from './compliant-clip-clamp-maker.component';

afterEach(() => vi.unstubAllGlobals());

it('applies compliant presets, queues preview, and terminates worker on destroy', async () => {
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
  await i18n.loadEnglishTools('compliantClipClampMaker');
  await i18n.setLanguage('en');

  const fixture = TestBed.createComponent(CompliantClipClampMakerComponent);
  fixture.detectChanges();
  await new Promise((r) => setTimeout(r, 170));
  expect(workers[0].postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'preview' }));

  const btns = Array.from(
    fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
  );
  const zipBtn = btns.find((b) => b.textContent?.includes('4.8mm Zip-Tie'));
  expect(zipBtn).toBeDefined();
  zipBtn!.click();
  fixture.detectChanges();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers[workers.length - 1].postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: 'preview',
      options: expect.objectContaining({ mode: 'zip_tie_anchor', copyCount: 9 }),
    })
  );

  fixture.destroy();
  expect(workers[workers.length - 1].terminate).toHaveBeenCalled();
});
