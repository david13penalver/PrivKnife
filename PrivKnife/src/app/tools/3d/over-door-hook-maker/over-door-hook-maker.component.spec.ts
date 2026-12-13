import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { OverDoorHookMakerComponent } from './over-door-hook-maker.component';

afterEach(() => vi.unstubAllGlobals());

it('applies door hanger presets, renders BuildPlateToolbar, and terminates worker on destroy', async () => {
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
  await i18n.loadEnglishTools('overDoorHookMaker');
  await i18n.setLanguage('en');

  const fixture = TestBed.createComponent(OverDoorHookMakerComponent);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('app-build-plate-toolbar')).not.toBeNull();
  expect(fixture.nativeElement.querySelectorAll('input[type="range"]').length).toBe(0);

  const numberInputs = fixture.nativeElement.querySelectorAll('input[type="number"]');
  const hints = fixture.nativeElement.querySelectorAll('.c-mesh-workshop__hint');
  expect(hints.length).toBe(numberInputs.length);
  expect(fixture.nativeElement.querySelector('#mesh-doorThicknessMm-hint')?.textContent).toContain('4–120 mm');

  const tooltipButtons = fixture.nativeElement.querySelectorAll('.c-mesh-workshop__info') as NodeListOf<HTMLButtonElement>;
  const tooltips = fixture.nativeElement.querySelectorAll('[role="tooltip"]');
  expect(tooltipButtons.length).toBe(tooltips.length);
  expect(tooltipButtons.length).toBeGreaterThan(10);
  const clearanceTip = fixture.nativeElement.querySelector('#mesh-doorClearanceMm-tooltip')?.textContent ?? '';
  expect(clearanceTip).toContain('Extra slip-fit margin');
  expect(clearanceTip).not.toContain('tools.overDoorHookMaker');

  tooltipButtons[0].click();
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.c-mesh-workshop__tooltip--open')).not.toBeNull();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers[0].postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'preview' }));

  const btns = Array.from(
    fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
  );
  const rackBtn = btns.find((b) => b.textContent?.includes('4-Hook'));
  expect(rackBtn).toBeDefined();
  rackBtn!.click();
  fixture.detectChanges();

  await new Promise((r) => setTimeout(r, 170));
  expect(workers[workers.length - 1].postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: 'preview',
      options: expect.objectContaining({ mode: 'multi_hook_rack', hookCount: 4 }),
    })
  );

  fixture.destroy();
  expect(workers[workers.length - 1].terminate).toHaveBeenCalled();
});
