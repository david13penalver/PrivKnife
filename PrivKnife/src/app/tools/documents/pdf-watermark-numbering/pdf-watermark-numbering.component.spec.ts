import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { PdfWatermarkNumberingComponent } from './pdf-watermark-numbering.component';
import {
  createCorruptPdfBytes,
  createSyntheticPdf,
  MINIMAL_VALID_PNG,
} from './test-fixtures';

import { handlePdfWatermarkWorkerMessage } from './worker';
import type { PdfWatermarkWorkerRequest, PdfWatermarkWorkerResponse } from './types';

class ExportWorker {
  onmessage: ((event: MessageEvent<PdfWatermarkWorkerResponse>) => void) | null = null;
  terminate = vi.fn();

  postMessage(request: PdfWatermarkWorkerRequest): void {
    void handlePdfWatermarkWorkerMessage(request, (data) => this.onmessage?.(new MessageEvent('message', { data })));
  }
}

describe('PdfWatermarkNumberingComponent (Seam 3: Angular UI, Privacy & Resource Safety)', () => {
  let component: PdfWatermarkNumberingComponent;
  let fixture: ComponentFixture<PdfWatermarkNumberingComponent>;
  let i18nService: I18nService;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let xhrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.stubGlobal('Worker', ExportWorker);
    fetchSpy = vi.spyOn(window, 'fetch');
    xhrSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');

    await TestBed.configureTestingModule({
      imports: [PdfWatermarkNumberingComponent],
      providers: [I18nService],
    }).compileComponents();

    i18nService = TestBed.inject(I18nService);
    await i18nService.loadEnglishTools('pdfWatermarkNumbering');
    await i18nService.setLanguage('en');

    fixture = TestBed.createComponent(PdfWatermarkNumberingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    xhrSpy.mockRestore();
    vi.unstubAllGlobals();
    fixture.destroy();
  });

  it('initializes with standard defaults for watermark and page numbering', () => {
    expect(component).toBeTruthy();
    expect(component.vm.watermarkEnabled()).toBe(true);
    expect(component.vm.watermarkText()).toBe('CONFIDENTIAL');
    expect(component.vm.watermarkKind()).toBe('text');
    expect(component.vm.watermarkLayout()).toBe('single');
    expect(component.vm.watermarkLayer()).toBe('over');
    expect(component.vm.numberingEnabled()).toBe(true);
    expect(component.vm.numberingTemplate()).toBe('Page {n} of {total}');
    expect(component.vm.pageRange()).toBe('all');
    expect(component.vm.isProcessing()).toBe(false);
  });

  it('updates watermark, Bates numbering, anchors, and clamps numeric boundaries', () => {
    component.vm.setWatermarkKind('image');
    expect(component.vm.watermarkKind()).toBe('image');
    component.vm.setWatermarkKind('text');
    component.vm.setWatermarkLayout('tiled');
    component.vm.setWatermarkLayer('under');
    component.vm.setWatermarkAnchor('top-right');
    expect(component.vm.watermarkLayout()).toBe('tiled');
    expect(component.vm.watermarkLayer()).toBe('under');
    expect(component.vm.watermarkAnchor()).toBe('top-right');

    component.vm.setWatermarkOpacity(0.01);
    expect(component.vm.watermarkOpacity()).toBe(0.05);
    component.vm.setWatermarkOpacity(2);
    expect(component.vm.watermarkOpacity()).toBe(1);

    component.vm.setWatermarkRotation(-300);
    expect(component.vm.watermarkRotationDeg()).toBe(-180);
    component.vm.setWatermarkRotation(300);
    expect(component.vm.watermarkRotationDeg()).toBe(180);

    component.vm.setWatermarkFontSize(2);
    expect(component.vm.watermarkFontSizePt()).toBe(6);
    component.vm.setWatermarkFontSize(500);
    expect(component.vm.watermarkFontSizePt()).toBe(200);

    component.vm.applyBatesPreset();
    expect(component.vm.numberingMode()).toBe('bates');
    expect(component.vm.numberingTemplate()).toContain('{bates:');
    component.vm.setMirrorFacingPages(true);
    expect(component.vm.mirrorFacingPages()).toBe(true);
  });

  it('loads sample PDF, navigates pages, previews live numbering labels, and exports stamped PDF', async () => {
    await component.loadSamplePdf();
    expect(component.vm.documentLoaded()).toBe(true);
    expect(component.vm.totalPages()).toBe(3);
    expect(component.vm.currentPreviewPage()).toBe(1);
    expect(component.vm.previewNumberingLabel()).toBe('Page 1 of 3');

    component.vm.setSkipFirstPages(1);
    expect(component.vm.previewNumberingLabel()).toBe('');

    component.nextPage();
    expect(component.vm.currentPreviewPage()).toBe(2);
    expect(component.vm.previewNumberingLabel()).toBe('Page 1 of 3');

    component.prevPage();
    expect(component.vm.currentPreviewPage()).toBe(1);

    await component.vm.applyAndExport();
    expect(component.vm.errorMessage()).toBeNull();
    expect(component.vm.lastResult()).not.toBeNull();
    expect(component.vm.lastResult()?.success).toBe(true);
    expect(component.vm.lastResult()?.blob).toBeInstanceOf(Blob);
  });

  it('surfaces inline error for invalid page ranges or corrupt PDFs and resets cleanly', async () => {
    const validBytes = await createSyntheticPdf(2);
    const validFile = new File([validBytes.buffer as ArrayBuffer], 'doc.pdf', {
      type: 'application/pdf',
    });
    await component.onPdfDropped([validFile]);
    component.vm.setPageRange('5-8');
    await component.vm.applyAndExport();
    expect(component.vm.errorMessage()).toBeTruthy();

    const badFile = new File([createCorruptPdfBytes().buffer as ArrayBuffer], 'bad.pdf', {
      type: 'application/pdf',
    });
    await component.onPdfDropped([badFile]);
    expect(component.vm.errorMessage()).toBeTruthy();

    component.reset();
    expect(component.vm.errorMessage()).toBeNull();
    expect(component.vm.documentLoaded()).toBe(false);
    expect(component.vm.lastResult()).toBeNull();
  });

  it('accepts valid PNG watermark logo uploads and rejects unsupported image files', async () => {
    const badImg = new File([new Uint8Array([1, 2, 3])], 'logo.bmp', {
      type: 'image/bmp',
    });
    await component.onLogoImageDropped([badImg]);
    expect(component.vm.errorMessage()).toBeTruthy();

    const goodPng = new File([MINIMAL_VALID_PNG.buffer as ArrayBuffer], 'logo.png', {
      type: 'image/png',
    });
    await component.onLogoImageDropped([goodPng]);
    expect(component.vm.errorMessage()).toBeNull();
    expect(component.vm.logoFileName()).toBe('logo.png');
    expect(component.vm.logoImageBytes()?.byteLength).toBe(MINIMAL_VALID_PNG.byteLength);
  });

  it('updates UI copy reactively between English and Spanish', async () => {
    await i18nService.setLanguage('en');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('PDF Watermark');

    await i18nService.setLanguage('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Marca de Agua');
  });

  it('guarantees zero network exfiltration and revokes ObjectURLs and workers on teardown', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:wm-mock');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const terminateSpy = vi.fn();

    class MockWorker extends ExportWorker {
      override terminate = terminateSpy;
    }
    vi.stubGlobal('Worker', MockWorker);

    try {
      await component.loadSamplePdf();
      await component.vm.applyAndExport();
      component.downloadResult();

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(xhrSpy).not.toHaveBeenCalled();
      expect(createUrlSpy).toHaveBeenCalledTimes(1);

      component.reset();
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:wm-mock');
      expect(terminateSpy).toHaveBeenCalled();
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
    }
  });

  it('cancels on document replacement and settles the current job on navigation', async () => {
    const workers: HeldWorker[] = [];
    class HeldWorker extends ExportWorker {
      constructor() {
        super();
        workers.push(this);
      }
      override postMessage(): void {}
    }
    vi.stubGlobal('Worker', HeldWorker);
    await component.loadSamplePdf();

    const first = component.vm.applyAndExport();
    const firstCallback = workers[0].onmessage!;
    const replacement = await createSyntheticPdf(2);
    await component.onPdfDropped([
      new File([replacement.buffer as ArrayBuffer], 'replacement.pdf', { type: 'application/pdf' }),
    ]);
    await first;
    expect(workers[0].terminate).toHaveBeenCalledOnce();

    const second = component.vm.applyAndExport();
    firstCallback(new MessageEvent('message', { data: { type: 'progress', percent: 90, stage: 'Stale' } }));
    expect(component.vm.progressPercent()).toBe(5);
    expect(component.vm.lastResult()).toBeNull();

    fixture.destroy();
    await second;
    expect(workers[1].terminate).toHaveBeenCalledOnce();
    expect(component.vm.pdfBytes()).toBeNull();
    expect(component.vm.isProcessing()).toBe(false);
  });

  it('preserves startNumber 0, tracks stale results, and supports cancelExport()', async () => {
    component.vm.setStartNumber(0);
    expect(component.vm.startNumber()).toBe(0);

    await component.loadSamplePdf();
    await component.vm.applyAndExport();
    expect(component.vm.isResultStale()).toBe(false);

    component.vm.form.controls.watermarkText.setValue('UPDATED');
    expect(component.vm.isResultStale()).toBe(true);

    await component.vm.applyAndExport();
    expect(component.vm.isResultStale()).toBe(false);

    const heldWorkers: ExportWorker[] = [];
    class HeldWorker extends ExportWorker {
      constructor() {
        super();
        heldWorkers.push(this);
      }
      override postMessage(): void {}
    }
    vi.stubGlobal('Worker', HeldWorker);

    const pending = component.vm.applyAndExport();
    expect(component.vm.isProcessing()).toBe(true);
    component.vm.cancelExport();
    await pending;
    expect(component.vm.isProcessing()).toBe(false);
    expect(heldWorkers[0].terminate).toHaveBeenCalledOnce();
  });

  it('rejects spoofed .png logos immediately, removes valid logos safely, and detects WinAnsi substitutions', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:logo-mock');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    try {
      const spoofed = new File([Uint8Array.from('NOT_A_PNG_FILE', (c) => c.charCodeAt(0))], 'fake.png', {
        type: 'image/png',
      });
      await component.onLogoImageDropped([spoofed]);
      expect(component.vm.errorMessage()).toBe('tools.pdfWatermarkNumbering.errInvalidImage');
      expect(component.vm.logoFileName()).toBeNull();

      const validPng = new File([MINIMAL_VALID_PNG.buffer as ArrayBuffer], 'real.png', {
        type: 'image/png',
      });
      await component.onLogoImageDropped([validPng]);
      expect(component.vm.errorMessage()).toBeNull();
      expect(component.vm.logoFileName()).toBe('real.png');

      component.removeLogo();
      expect(component.vm.logoFileName()).toBeNull();
      expect(component.vm.logoImageBytes()).toBeUndefined();
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:logo-mock');

      component.vm.setWatermarkKind('text');
      component.vm.form.controls.watermarkText.setValue('CONFIDENCIAL — José 🔐');
      expect(component.vm.previewWinAnsiSubstitutions()).toBeGreaterThanOrEqual(1);
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
    }
  });

  it('adapts preview aspect ratio for rotated landscape PDFs and computes tiled preview positions', async () => {
    const rotatedBytes = await createSyntheticPdf(1, { rotationDeg: 90 });
    await component.onPdfDropped([
      new File([rotatedBytes.buffer as ArrayBuffer], 'landscape.pdf', { type: 'application/pdf' }),
    ]);
    const size = component.vm.previewPageSize();
    expect(size.width).toBeCloseTo(841.89, 1);
    expect(size.height).toBeCloseTo(595.28, 1);
    expect(component.vm.previewAspectRatio()).toContain('841.89');

    component.vm.setWatermarkLayout('tiled');
    expect(component.vm.previewTiledPositions().length).toBeGreaterThan(1);
  });

});
