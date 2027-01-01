import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Card, Dropzone, ProgressBar } from '../../../components';
import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  buildHtmlDiffReport,
  buildPdfDiffReport,
  compareExtractedDocuments,
  extractPagesWithPdfJs,
} from './engine';
import {
  createContractPdfPair,
  DEFAULT_COMPARE_OPTIONS,
} from './test-fixtures';
import {
  CompareViewMode,
  ExtractedPageData,
  OverlayRenderStyle,
  PageDiffDetail,
  PdfCompareOptions,
  PdfCompareWorkerRequest,
  PdfCompareWorkerResponse,
  PdfVisualCompareResult,
} from './types';

const LARGE_FILE_THRESHOLD_BYTES = 100 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

@Component({
  selector: 'app-pdf-visual-compare',
  standalone: true,
  imports: [CommonModule, FormsModule, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './pdf-visual-compare.component.html',
  styleUrl: './pdf-visual-compare.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfVisualCompareComponent implements OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly i18n = inject(I18nService);

  @ViewChild('overlayCanvas') overlayCanvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('sideACanvas') sideACanvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('sideBCanvas') sideBCanvasRef?: ElementRef<HTMLCanvasElement>;

  readonly pdfBytesA = signal<Uint8Array | null>(null);
  readonly fileNameA = signal<string>('original.pdf');
  readonly fileSizeA = signal<number>(0);

  readonly pdfBytesB = signal<Uint8Array | null>(null);
  readonly fileNameB = signal<string>('revised.pdf');
  readonly fileSizeB = signal<number>(0);

  readonly viewMode = signal<CompareViewMode>(DEFAULT_COMPARE_OPTIONS.viewMode);
  readonly overlayStyle = signal<OverlayRenderStyle>(
    DEFAULT_COMPARE_OPTIONS.overlayStyle
  );
  readonly pixelSensitivity = signal<number>(
    DEFAULT_COMPARE_OPTIONS.pixelSensitivity
  );
  readonly ignoreWhitespace = signal<boolean>(
    DEFAULT_COMPARE_OPTIONS.ignoreWhitespace
  );
  readonly ignoreCase = signal<boolean>(DEFAULT_COMPARE_OPTIONS.ignoreCase);
  readonly pageOffsetB = signal<number>(DEFAULT_COMPARE_OPTIONS.pageOffsetB);
  readonly showChangedOnly = signal<boolean>(
    DEFAULT_COMPARE_OPTIONS.showChangedOnly
  );
  readonly curtainSplitPct = signal<number>(50);
  readonly activePairIndex = signal<number>(1);

  readonly isProcessing = signal<boolean>(false);
  readonly progressPercent = signal<number>(0);
  readonly progressStage = signal<string>('');
  readonly errorMessage = signal<string | null>(null);
  readonly largeFileWarning = signal<boolean>(false);
  readonly compareResult = signal<PdfVisualCompareResult | null>(null);
  readonly lastCompareSignature = signal<string | null>(null);

  private activeWorker: Worker | null = null;
  private extractedA: ExtractedPageData[] = [];
  private extractedB: ExtractedPageData[] = [];
  private createdObjectUrls = new Set<string>();
  private compareAborted = false;

  readonly formattedSizeA = computed(() => formatFileSize(this.fileSizeA()));
  readonly formattedSizeB = computed(() => formatFileSize(this.fileSizeB()));

  private readonly currentCompareSignature = computed(() =>
    JSON.stringify({
      fileA: this.fileNameA(),
      sizeA: this.fileSizeA(),
      fileB: this.fileNameB(),
      sizeB: this.fileSizeB(),
      overlayStyle: this.overlayStyle(),
      sensitivity: this.pixelSensitivity(),
      ignoreWhitespace: this.ignoreWhitespace(),
      ignoreCase: this.ignoreCase(),
      offsetB: this.pageOffsetB(),
    })
  );

  readonly isResultStale = computed<boolean>(() =>
    Boolean(
      this.compareResult()?.success &&
        this.lastCompareSignature() &&
        this.lastCompareSignature() !== this.currentCompareSignature()
    )
  );

  readonly currentOptions = computed<PdfCompareOptions>(() => ({
    viewMode: this.viewMode(),
    overlayStyle: this.overlayStyle(),
    renderScale: 1.0,
    pixelSensitivity: this.pixelSensitivity(),
    ignoreWhitespace: this.ignoreWhitespace(),
    ignoreCase: this.ignoreCase(),
    pageOffsetB: this.pageOffsetB(),
    showChangedOnly: this.showChangedOnly(),
  }));

  readonly visibleSummaries = computed<PageDiffDetail[]>(() => {
    const res = this.compareResult();
    if (!res?.summaries) return [];
    if (!this.showChangedOnly()) return res.summaries;
    return res.summaries.filter(
      (s) => s.hasVisualDiff || s.hasTextDiff || s.dimensionMismatch
    );
  });

  readonly activeSummary = computed<PageDiffDetail | null>(() => {
    const res = this.compareResult();
    if (!res?.summaries?.length) return null;
    const idx = this.activePairIndex();
    return (
      res.summaries.find((s) => s.pairIndex === idx) ?? res.summaries[0] ?? null
    );
  });

  readonly canCompare = computed<boolean>(
    () =>
      Boolean(this.pdfBytesA()) &&
      Boolean(this.pdfBytesB()) &&
      !this.isProcessing()
  );

  ngOnDestroy(): void {
    this.terminateWorker();
    this.revokeAllObjectUrls();
    this.clearMemory();
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    if (!event.altKey) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.jumpToNextChangedPage();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.jumpToPrevChangedPage();
    }
  }

  setViewMode(nextMode: CompareViewMode): void {
    this.viewMode.set(nextMode);
    this.cdr.detectChanges();
    this.paintActivePairCanvases();
  }

  onSensitivityChange(value: number | string): void {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      this.pixelSensitivity.set(Math.min(0.45, Math.max(0.05, parsed)));
    }
  }

  onPageOffsetChange(value: number | string): void {
    const parsed = Number(value);
    this.pageOffsetB.set(Number.isFinite(parsed) ? Math.trunc(parsed) : 0);
  }

  onCurtainSplitChange(value: number | string): void {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      this.curtainSplitPct.set(Math.min(100, Math.max(0, parsed)));
    }
  }

  cancelCompare(): void {
    if (!this.isProcessing()) return;
    this.compareAborted = true;
    this.terminateWorker();
    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
  }

  async onFileADropped(files: File[]): Promise<void> {
    await this.handleFileDrop(files, 'A');
  }

  async onFileBDropped(files: File[]): Promise<void> {
    await this.handleFileDrop(files, 'B');
  }

  async loadSampleContractPair(): Promise<void> {
    const { pdfA, pdfB } = await createContractPdfPair();
    await this.onFileADropped([
      new File([pdfA.buffer as ArrayBuffer], 'master-agreement-v1.pdf', {
        type: 'application/pdf',
      }),
    ]);
    await this.onFileBDropped([
      new File([pdfB.buffer as ArrayBuffer], 'master-agreement-v2.pdf', {
        type: 'application/pdf',
      }),
    ]);
  }

  selectPair(pairIndex: number): void {
    this.activePairIndex.set(pairIndex);
    this.cdr.detectChanges();
    this.paintActivePairCanvases();
  }

  jumpToNextChangedPage(): void {
    const res = this.compareResult();
    if (!res?.summaries?.length) return;
    const changed = res.summaries.filter(
      (s) => s.hasVisualDiff || s.hasTextDiff || s.dimensionMismatch
    );
    if (changed.length === 0) return;

    const current = this.activePairIndex();
    const next = changed.find((s) => s.pairIndex > current) ?? changed[0];
    this.selectPair(next.pairIndex);
  }

  jumpToPrevChangedPage(): void {
    const res = this.compareResult();
    if (!res?.summaries?.length) return;
    const changed = res.summaries.filter(
      (s) => s.hasVisualDiff || s.hasTextDiff || s.dimensionMismatch
    );
    if (changed.length === 0) return;

    const current = this.activePairIndex();
    const prevCandidates = changed.filter((s) => s.pairIndex < current);
    const prev =
      prevCandidates.length > 0
        ? prevCandidates[prevCandidates.length - 1]
        : changed[changed.length - 1];
    this.selectPair(prev.pairIndex);
  }

  async compareDocuments(): Promise<void> {
    const bytesA = this.pdfBytesA();
    const bytesB = this.pdfBytesB();
    if (!bytesA || !bytesB || this.isProcessing()) return;

    this.compareAborted = false;
    this.isProcessing.set(true);
    this.progressPercent.set(5);
    this.progressStage.set(this.i18n.t('tools.pdfVisualCompare.stageExtracting'));
    this.errorMessage.set(null);
    this.lastCompareSignature.set(null);

    const signatureAtStart = this.currentCompareSignature();

    try {
      this.extractedA = await extractPagesWithPdfJs(bytesA);
      if (this.compareAborted) return;
      this.progressPercent.set(20);
      this.progressStage.set(this.i18n.t('tools.pdfVisualCompare.stageExtractedA'));

      this.extractedB = await extractPagesWithPdfJs(bytesB);
      if (this.compareAborted) return;
      this.progressPercent.set(35);
      this.progressStage.set(this.i18n.t('tools.pdfVisualCompare.stageRunningDiff'));

      const result = await this.runWorkerCompare({
        type: 'compare_frames',
        fileNameA: this.fileNameA(),
        fileNameB: this.fileNameB(),
        pagesA: this.extractedA,
        pagesB: this.extractedB,
        options: this.currentOptions(),
      });
      if (this.compareAborted) return;

      this.compareResult.set(result);
      if (!result.success) {
        this.errorMessage.set(
          result.error
            ? this.mapCompareError(result.error)
            : this.i18n.t('tools.pdfVisualCompare.errCompareFailed')
        );
      } else {
        this.lastCompareSignature.set(signatureAtStart);
        this.activePairIndex.set(1);
        this.cdr.detectChanges();
        this.paintActivePairCanvases();
      }
    } catch (err: unknown) {
      if (this.compareAborted) return;
      this.errorMessage.set(this.mapCompareError(err));
    } finally {
      if (!this.compareAborted) {
        this.isProcessing.set(false);
      }
    }
  }

  downloadHtmlReport(): void {
    const res = this.compareResult();
    if (!res?.success) return;
    const html = buildHtmlDiffReport(res);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    this.triggerBlobDownload(blob, 'privknife-pdf-diff-report.html');
  }

  async downloadPdfReport(): Promise<void> {
    const res = this.compareResult();
    if (!res?.success) return;
    const rep = await buildPdfDiffReport(res, this.showChangedOnly());
    if (rep.success && rep.blob) {
      this.triggerBlobDownload(rep.blob, rep.fileName);
    } else if (rep.error) {
      this.errorMessage.set(rep.error);
    }
  }

  reset(): void {
    this.terminateWorker();
    this.revokeAllObjectUrls();
    this.clearMemory();

    this.viewMode.set(DEFAULT_COMPARE_OPTIONS.viewMode);
    this.overlayStyle.set(DEFAULT_COMPARE_OPTIONS.overlayStyle);
    this.pixelSensitivity.set(DEFAULT_COMPARE_OPTIONS.pixelSensitivity);
    this.ignoreWhitespace.set(DEFAULT_COMPARE_OPTIONS.ignoreWhitespace);
    this.ignoreCase.set(DEFAULT_COMPARE_OPTIONS.ignoreCase);
    this.pageOffsetB.set(0);
    this.showChangedOnly.set(false);
    this.curtainSplitPct.set(50);
  }

  private async handleFileDrop(files: File[], slot: 'A' | 'B'): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      this.errorMessage.set(this.i18n.t('tools.pdfVisualCompare.errInvalidPdf'));
      return;
    }

    this.errorMessage.set(null);
    this.compareResult.set(null);
    this.lastCompareSignature.set(null);

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (slot === 'A') {
      this.pdfBytesA.set(bytes);
      this.fileNameA.set(file.name);
      this.fileSizeA.set(file.size || bytes.byteLength);
      this.extractedA = [];
    } else {
      this.pdfBytesB.set(bytes);
      this.fileNameB.set(file.name);
      this.fileSizeB.set(file.size || bytes.byteLength);
      this.extractedB = [];
    }

    this.largeFileWarning.set(
      this.fileSizeA() > LARGE_FILE_THRESHOLD_BYTES ||
        this.fileSizeB() > LARGE_FILE_THRESHOLD_BYTES
    );
  }

  private mapCompareError(err: unknown): string {
    const raw = err instanceof Error ? err.message : String(err ?? '');
    if (/encrypt/i.test(raw)) return this.i18n.t('tools.pdfVisualCompare.errEncryptedPdf');
    if (/zero pages/i.test(raw)) return this.i18n.t('tools.pdfVisualCompare.errZeroPages');
    if (/valid %PDF-|Invalid PDF buffer/i.test(raw)) {
      return this.i18n.t('tools.pdfVisualCompare.errInvalidPdf');
    }
    return this.i18n.t('tools.pdfVisualCompare.errCorruptPdf');
  }

  private mapProgressStage(stage: string): string {
    if (/complete/i.test(stage)) return this.i18n.t('tools.pdfVisualCompare.stageComplete');
    if (/extract/i.test(stage)) return this.i18n.t('tools.pdfVisualCompare.stageExtracting');
    if (/diff|compar/i.test(stage)) return this.i18n.t('tools.pdfVisualCompare.stageRunningDiff');
    return stage;
  }

  private clearCanvas(ref?: ElementRef<HTMLCanvasElement>): void {
    const canvas = ref?.nativeElement;
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  private paintActivePairCanvases(): void {
    const summary = this.activeSummary();
    if (!summary) {
      this.clearCanvas(this.overlayCanvasRef);
      this.clearCanvas(this.sideACanvasRef);
      this.clearCanvas(this.sideBCanvasRef);
      return;
    }

    const frameOverlay = summary.overlayFrame;
    const overlayCanvas = this.overlayCanvasRef?.nativeElement;
    if (overlayCanvas) {
      if (frameOverlay) {
        const ctx = overlayCanvas.getContext('2d');
        if (ctx) {
          overlayCanvas.width = frameOverlay.width;
          overlayCanvas.height = frameOverlay.height;
          const imgData = new ImageData(
            new Uint8ClampedArray(frameOverlay.data),
            frameOverlay.width,
            frameOverlay.height
          );
          ctx.putImageData(imgData, 0, 0);
        }
      } else {
        this.clearCanvas(this.overlayCanvasRef);
      }
    }

    const pageDataA = summary.pageA
      ? this.extractedA.find((p) => p.pageNumber === summary.pageA)
      : undefined;
    const pageDataB = summary.pageB
      ? this.extractedB.find((p) => p.pageNumber === summary.pageB)
      : undefined;

    const canvasA = this.sideACanvasRef?.nativeElement;
    if (canvasA) {
      if (pageDataA?.frame) {
        const ctx = canvasA.getContext('2d');
        if (ctx) {
          canvasA.width = pageDataA.frame.width;
          canvasA.height = pageDataA.frame.height;
          ctx.putImageData(
            new ImageData(
              new Uint8ClampedArray(pageDataA.frame.data),
              pageDataA.frame.width,
              pageDataA.frame.height
            ),
            0,
            0
          );
        }
      } else {
        this.clearCanvas(this.sideACanvasRef);
      }
    }

    const canvasB = this.sideBCanvasRef?.nativeElement;
    if (canvasB) {
      if (pageDataB?.frame) {
        const ctx = canvasB.getContext('2d');
        if (ctx) {
          canvasB.width = pageDataB.frame.width;
          canvasB.height = pageDataB.frame.height;
          ctx.putImageData(
            new ImageData(
              new Uint8ClampedArray(pageDataB.frame.data),
              pageDataB.frame.width,
              pageDataB.frame.height
            ),
            0,
            0
          );
        }
      } else {
        this.clearCanvas(this.sideBCanvasRef);
      }
    }
  }

  private createWorkerSafe(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    try {
      return new Worker(new URL('./worker', import.meta.url), { type: 'module' });
    } catch {
      return null;
    }
  }

  private async runWorkerCompare(
    request: Extract<PdfCompareWorkerRequest, { type: 'compare_frames' }>
  ): Promise<PdfVisualCompareResult> {
    const worker = this.createWorkerSafe();
    if (!worker) {
      return compareExtractedDocuments(
        request.fileNameA,
        request.fileNameB,
        request.pagesA,
        request.pagesB,
        request.options,
        (percent, stage) => {
          this.progressPercent.set(percent);
          this.progressStage.set(this.mapProgressStage(stage));
        }
      );
    }

    this.activeWorker = worker;
    return new Promise<PdfVisualCompareResult>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<PdfCompareWorkerResponse>) => {
        const msg = event.data;
        if (msg.type === 'progress') {
          this.progressPercent.set(msg.percent);
          this.progressStage.set(this.mapProgressStage(msg.stage));
          return;
        }
        if (msg.type === 'done') {
          this.terminateWorker();
          resolve(msg.result);
        }
      };

      worker.onerror = (err) => {
        this.terminateWorker();
        reject(new Error(err.message || 'Worker execution failed.'));
      };

      worker.postMessage(request);
    });
  }

  private triggerBlobDownload(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    this.createdObjectUrls.add(url);

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      URL.revokeObjectURL(url);
      this.createdObjectUrls.delete(url);
    }, 150);
  }

  private clearMemory(): void {
    this.compareAborted = false;
    this.clearCanvas(this.overlayCanvasRef);
    this.clearCanvas(this.sideACanvasRef);
    this.clearCanvas(this.sideBCanvasRef);
    this.pdfBytesA.set(null);
    this.fileNameA.set('original.pdf');
    this.fileSizeA.set(0);
    this.pdfBytesB.set(null);
    this.fileNameB.set('revised.pdf');
    this.fileSizeB.set(0);
    this.extractedA = [];
    this.extractedB = [];
    this.compareResult.set(null);
    this.lastCompareSignature.set(null);
    this.activePairIndex.set(1);
    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
    this.errorMessage.set(null);
    this.largeFileWarning.set(false);
  }

  private terminateWorker(): void {
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
  }

  private revokeAllObjectUrls(): void {
    for (const url of this.createdObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.createdObjectUrls.clear();
  }
}
