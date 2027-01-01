import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { PdfCropperBookletComponent } from './pdf-cropper-booklet.component';
import { createMixedSizePdf, createSyntheticPdf } from './test-fixtures';

import { handlePdfCropperWorkerMessage } from './worker';
import type { PdfCropperWorkerRequest, PdfCropperWorkerResponse } from './types';

class ExportWorker {
  onmessage: ((event: MessageEvent<PdfCropperWorkerResponse>) => void) | null = null;
  terminate = vi.fn();

  postMessage(request: PdfCropperWorkerRequest): void {
    void handlePdfCropperWorkerMessage(request, (data) => this.onmessage?.(new MessageEvent('message', { data })));
  }
}

describe('PdfCropperBookletComponent (Seam 3: Angular UI, Geometry & Resource Hygiene)', () => {
  let component: PdfCropperBookletComponent;
  let fixture: ComponentFixture<PdfCropperBookletComponent>;
  let i18nService: I18nService;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let xhrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.stubGlobal('Worker', ExportWorker);
    fetchSpy = vi.spyOn(window, 'fetch');
    xhrSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');

    await TestBed.configureTestingModule({
      imports: [PdfCropperBookletComponent],
      providers: [I18nService],
    }).compileComponents();

    i18nService = TestBed.inject(I18nService);
    await i18nService.loadEnglishTools('pdfCropperBooklet');
    await i18nService.setLanguage('en');

    fixture = TestBed.createComponent(PdfCropperBookletComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    xhrSpy.mockRestore();
    vi.unstubAllGlobals();
    fixture.destroy();
  });

  it('initializes with default crop/resize/nup settings and no loaded PDF', () => {
    expect(component).toBeTruthy();
    expect(component.vm.mode()).toBe('crop');
    expect(component.vm.unit()).toBe('pt');
    expect(component.vm.insetTopPt()).toBe(0);
    expect(component.vm.insetRightPt()).toBe(0);
    expect(component.vm.insetBottomPt()).toBe(0);
    expect(component.vm.insetLeftPt()).toBe(0);
    expect(component.vm.cropScope()).toBe('all');
    expect(component.vm.targetPaper()).toBe('a4');
    expect(component.vm.pagesPerSheet()).toBe(4);
    expect(component.vm.isProcessing()).toBe(false);
    expect(component.vm.pdfBytes()).toBeNull();
    expect(component.vm.canProcess()).toBe(false);
  });

  it('converts display insets across pt/mm/in, handles keyboard nudging, and flags invalid over-cropping', async () => {
    const srcBytes = await createSyntheticPdf(2, { width: 400, height: 600 });
    await component.onFileDropped([
      new File([srcBytes.buffer as ArrayBuffer], 'sample.pdf', { type: 'application/pdf' }),
    ]);

    expect(component.vm.pageCount()).toBe(2);
    expect(component.vm.currentPageWidthPt()).toBeCloseTo(400, 1);
    expect(component.vm.currentPageHeightPt()).toBeCloseTo(600, 1);

    component.vm.setInsetFromDisplay('left', 72);
    expect(component.vm.insetLeftPt()).toBeCloseTo(72, 2);

    component.vm.setUnit('in');
    expect(component.vm.displayInsets().left).toBeCloseTo(1, 2);

    component.vm.setUnit('mm');
    expect(component.vm.displayInsets().left).toBeCloseTo(25.4, 1);

    component.vm.setUnit('pt');
    component.vm.nudgeCropInset('top', 10);
    expect(component.vm.insetTopPt()).toBeCloseTo(10, 2);

    // Push left + right >= pageWidth (400)
    component.vm.form.controls.insetLeftPt.setValue(200);
    component.vm.form.controls.insetRightPt.setValue(200);
    expect(component.vm.hasInvalidCropInsets()).toBe(true);
    expect(component.vm.canProcess()).toBe(false);
  });

  it('rejects non-PDF files cleanly and flags files > 100 MB with a non-blocking warning', async () => {
    const pngFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'img.png', {
      type: 'image/png',
    });
    await component.onFileDropped([pngFile]);
    expect(component.vm.errorMessage()).toBeTruthy();
    expect(component.vm.pdfBytes()).toBeNull();

    const smallPdf = await createSyntheticPdf(1);
    const hugePdf = new File([smallPdf.buffer as ArrayBuffer], 'massive.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(hugePdf, 'size', { value: 112 * 1024 * 1024 });

    await component.onFileDropped([hugePdf]);
    expect(component.vm.largeFileWarning()).toBe(true);
    expect(component.vm.pdfBytes()).not.toBeNull();
  });

  it('processes Crop, Resize, N-Up, and Booklet modes with reactive booklet signature preview', async () => {
    const sixPages = await createSyntheticPdf(6, { width: 595, height: 842 });
    await component.onFileDropped([
      new File([sixPages.buffer as ArrayBuffer], 'zine.pdf', { type: 'application/pdf' }),
    ]);

    expect(component.vm.bookletPreviewMap()).toEqual([
      { sheet: 1, side: 'front', pages: [null, 1] },
      { sheet: 1, side: 'back', pages: [2, null] },
      { sheet: 2, side: 'front', pages: [6, 3] },
      { sheet: 2, side: 'back', pages: [4, 5] },
    ]);

    // Crop mode
    component.vm.form.controls.insetTopPt.setValue(24);
    component.vm.form.controls.insetBottomPt.setValue(24);
    await component.vm.processDocument();
    expect(component.vm.lastResult()?.success).toBe(true);
    expect(component.vm.lastResult()?.fileName).toBe('zine-cropped.pdf');
    expect(component.vm.lastResult()?.outputPageCount).toBe(6);

    // Resize mode
    const mixed = await createMixedSizePdf();
    await component.onFileDropped([
      new File([mixed.buffer as ArrayBuffer], 'mixed.pdf', { type: 'application/pdf' }),
    ]);
    component.vm.setMode('resize');
    component.vm.form.controls.targetPaper.setValue('letter');
    await component.vm.processDocument();
    expect(component.vm.lastResult()?.success).toBe(true);
    expect(component.vm.lastResult()?.outputPageCount).toBe(3);

    // N-Up mode
    await component.onFileDropped([
      new File([sixPages.buffer as ArrayBuffer], 'zine.pdf', { type: 'application/pdf' }),
    ]);
    component.vm.setMode('nup');
    component.vm.form.controls.pagesPerSheet.setValue(4);
    await component.vm.processDocument();
    expect(component.vm.lastResult()?.success).toBe(true);
    expect(component.vm.lastResult()?.outputPageCount).toBe(2);

    // Booklet mode
    component.vm.setMode('booklet');
    await component.vm.processDocument();
    expect(component.vm.lastResult()?.success).toBe(true);
    expect(component.vm.lastResult()?.outputPageCount).toBe(4);
    expect(component.vm.lastResult()?.impositionMap).toEqual(component.vm.bookletPreviewMap());

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrSpy).not.toHaveBeenCalled();
  });

  it('updates localized UI text EN <-> ES and cleans up ObjectURLs & workers on reset/destroy', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-cropper');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const sampleBytes = await createSyntheticPdf(2);
    await component.onFileDropped([
      new File([sampleBytes.buffer as ArrayBuffer], 'doc.pdf', { type: 'application/pdf' }),
    ]);
    component.vm.setMode('booklet');
    await component.vm.processDocument();

    component.downloadResult();
    expect(createUrlSpy).toHaveBeenCalledTimes(1);

    await i18nService.setLanguage('es');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Recortador');

    component.reset();
    expect(component.vm.pdfBytes()).toBeNull();
    expect(component.vm.pageCount()).toBe(0);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-cropper');

    createUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
  });

  it('reports worker startup failure without exporting on the UI thread', async () => {
    vi.stubGlobal('Worker', class {
      constructor() { throw new Error('Worker is unavailable'); }
    });
    await component.loadSamplePdf();
    await component.vm.processDocument();
    expect(component.vm.lastResult()).toBeNull();
    expect(component.vm.errorMessage()).toBe('common.pdfWorkerUnavailable');
    expect(component.vm.isProcessing()).toBe(false);
    await i18nService.setLanguage('es');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No se pudo procesar el PDF. Vuelve a intentarlo.');
    vi.stubGlobal('Worker', ExportWorker);
    await component.vm.processDocument();
    expect(component.vm.lastResult()?.success).toBe(true);
  });

  it('settles reset during a crop job and ignores a callback from the terminated worker', async () => {
    const workers: ControlledWorker[] = [];
    class ControlledWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      terminate = vi.fn();
      postMessage(): void {}
      constructor() { workers.push(this); }
    }
    vi.stubGlobal('Worker', ControlledWorker);
    await component.loadSamplePdf();
    const processing = component.vm.processDocument();
    const lateMessage = workers[0].onmessage!;
    component.reset();
    await processing;
    expect(workers[0].terminate).toHaveBeenCalledOnce();
    lateMessage(new MessageEvent('message', { data: { type: 'done', result: { success: true } } }));
    expect(component.vm.lastResult()).toBeNull();
    expect(component.vm.isProcessing()).toBe(false);
  });

  it('validates custom crop ranges and custom paper sizes, clears margins, tracks stale outputs, and formats blank imposition slots', async () => {
    await component.loadSamplePdf();
    component.vm.form.controls.cropScope.setValue('range');
    component.vm.form.controls.pageRange.setValue('abc');
    expect(component.vm.hasInvalidCropRange()).toBe(true);
    expect(component.vm.canProcess()).toBe(false);

    component.vm.form.controls.pageRange.setValue('1-2');
    expect(component.vm.hasInvalidCropRange()).toBe(false);
    expect(component.vm.canProcess()).toBe(true);

    component.vm.form.controls.insetTopPt.setValue(24);
    expect(component.vm.hasAnyCropInset()).toBe(true);
    await component.vm.processDocument();
    expect(component.vm.lastResult()?.success).toBe(true);
    expect(component.vm.isResultStale()).toBe(false);

    component.vm.form.controls.insetTopPt.setValue(36);
    expect(component.vm.isResultStale()).toBe(true);

    await component.vm.processDocument();
    expect(component.vm.isResultStale()).toBe(false);

    component.vm.clearCropInsets();
    expect(component.vm.hasAnyCropInset()).toBe(false);

    component.vm.setMode('resize');
    component.vm.form.controls.targetPaper.setValue('custom');
    component.vm.form.controls.customWidthPt.setValue(10);
    expect(component.vm.hasInvalidCustomSize()).toBe(true);
    expect(component.vm.canProcess()).toBe(false);

    expect(component.formatImpositionPages([null, 1], 'Blank')).toBe('[Blank | 1]');
  });

});
