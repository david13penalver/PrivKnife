import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  Card,
  Dropzone,
  ProgressBar,
  SplitPreview,
} from '../../../components';
import { TranslatePipe } from '../../../core/i18n';
import {
  compressBatchPdfs,
  getPresetOptions,
  PRESET_CONFIGS,
} from './engine';
import { createSyntheticImagePdf } from './test-fixtures';
import {
  CompressionMode,
  CompressionPreset,
  PdfCompressorFileInput,
  PdfCompressorFileResult,
  PdfCompressorOptions,
  PdfCompressorResult,
  PdfCompressorWorkerRequest,
  PdfCompressorWorkerResponse,
} from './types';

interface QueuedPdfFile {
  fileName: string;
  sizeBytes: number;
  bytes: Uint8Array;
}

const LARGE_FILE_THRESHOLD_BYTES = 100 * 1024 * 1024;

/**
 * Generates a realistic 1-page A4 brochure PDF with a genuine high-res JPEG graphic
 * encoded via HTML5 Canvas so browser compression and split preview show crisp results.
 * Returns null if Canvas JPEG encoding is unavailable (e.g., jsdom tests).
 */
async function createBrowserVisualSamplePdf(): Promise<Uint8Array | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  try {
    // Rich sky gradient
    const sky = ctx.createLinearGradient(0, 0, 1400, 900);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.45, '#1d4ed8');
    sky.addColorStop(0.8, '#0ea5e9');
    sky.addColorStop(1, '#38bdf8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1400, 900);

    // Sun glow
    const sun = ctx.createRadialGradient(1080, 230, 15, 1080, 230, 220);
    sun.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    sun.addColorStop(0.5, 'rgba(251, 146, 60, 0.45)');
    sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(1080, 230, 220, 0, Math.PI * 2);
    ctx.fill();

    // Layered mountains for crisp visual edge comparison
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 900);
    ctx.lineTo(0, 620);
    ctx.lineTo(280, 400);
    ctx.lineTo(540, 580);
    ctx.lineTo(860, 340);
    ctx.lineTo(1180, 560);
    ctx.lineTo(1400, 440);
    ctx.lineTo(1400, 900);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.moveTo(0, 900);
    ctx.lineTo(0, 720);
    ctx.lineTo(360, 540);
    ctx.lineTo(740, 700);
    ctx.lineTo(1080, 520);
    ctx.lineTo(1400, 680);
    ctx.lineTo(1400, 900);
    ctx.closePath();
    ctx.fill();

    // Color swatch bars for visible JPEG & grayscale comparison
    const swatches = ['#e11d48', '#f59e0b', '#10b981', '#06b6d4', '#6366f1', '#ec4899'];
    swatches.forEach((color, idx) => {
      ctx.fillStyle = color;
      ctx.fillRect(60 + idx * 215, 760, 195, 80);
    });

    // Subtle photographic noise / grain to make JPEG compression savings realistic
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    for (let x = 60; x <= 1340; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x, 730);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('PRIVKNIFE BROCHURE', 70, 150);
    ctx.font = '28px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('Client-Side JPEG Downsampling & Visual Fidelity Demo', 70, 200);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.96)
    );
    if (!blob || blob.size < 1000) return null;

    const jpgBytes = new Uint8Array(await blob.arrayBuffer());
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle('PrivKnife Sample Brochure');
    pdfDoc.setAuthor('PrivKnife Local Generator');
    pdfDoc.setSubject('PDF Compression & Image Downsampling Demo');
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const bodyFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const embeddedImg = await pdfDoc.embedJpg(jpgBytes);

    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawText('PrivKnife Sample Brochure', {
      x: 40,
      y: 790,
      size: 22,
      font,
      color: rgb(0.06, 0.09, 0.16),
    });
    page.drawText('100% client-side PDF compression & image downsampling verification page.', {
      x: 40,
      y: 765,
      size: 11,
      font: bodyFont,
      color: rgb(0.3, 0.35, 0.42),
    });
    page.drawImage(embeddedImg, {
      x: 40,
      y: 410,
      width: 515.28,
      height: 331.25,
    });
    page.drawText('Vector text remains sharp under Smart Stream compression.', {
      x: 40,
      y: 375,
      size: 12,
      font: bodyFont,
      color: rgb(0.1, 0.12, 0.18),
    });

    return await pdfDoc.save({ useObjectStreams: false });
  } catch {
    return null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

@Component({
  selector: 'app-pdf-compressor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    Card,
    Dropzone,
    ProgressBar,
    SplitPreview,
    TranslatePipe,
  ],
  templateUrl: './pdf-compressor.component.html',
  styleUrl: './pdf-compressor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfCompressorComponent implements OnDestroy {
  @ViewChild('beforeCanvas') beforeCanvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('afterCanvas') afterCanvasRef?: ElementRef<HTMLCanvasElement>;

  readonly preset = signal<CompressionPreset>('recommended');
  readonly mode = signal<CompressionMode>('smart_stream');
  readonly targetDpi = signal<number>(PRESET_CONFIGS.recommended.targetDpi);
  readonly maxImageDimensionPx = signal<number>(
    PRESET_CONFIGS.recommended.maxImageDimensionPx
  );
  readonly jpegQuality = signal<number>(PRESET_CONFIGS.recommended.jpegQuality);
  readonly convertToGrayscale = signal<boolean>(false);
  readonly stripMetadata = signal<boolean>(
    PRESET_CONFIGS.recommended.stripMetadata
  );
  readonly removeThumbnails = signal<boolean>(
    PRESET_CONFIGS.recommended.removeThumbnails
  );

  readonly queuedFiles = signal<QueuedPdfFile[]>([]);
  readonly results = signal<PdfCompressorFileResult[]>([]);
  readonly bundleZipBlob = signal<Blob | null>(null);
  readonly bundleZipFileName = signal<string>('privknife-compressed-pdfs.zip');

  readonly isProcessing = signal<boolean>(false);
  readonly progressPercent = signal<number>(0);
  readonly progressStage = signal<string>('');
  readonly errorMessage = signal<string | null>(null);
  readonly largeFileWarning = signal<boolean>(false);
  readonly selectedPreviewIndex = signal<number>(0);
  readonly previewPageNumber = signal<number>(1);
  readonly previewAvailable = signal<boolean>(false);
  readonly lastResultSignature = signal<string | null>(null);

  private activeWorker: Worker | null = null;
  private createdObjectUrls: string[] = [];
  private activeRequestId = 0;
  private previewRequestId = 0;

  constructor(private readonly cdr: ChangeDetectorRef) {}

  readonly currentOptions = computed<PdfCompressorOptions>(() => ({
    preset: this.preset(),
    mode: this.mode(),
    targetDpi: this.targetDpi(),
    maxImageDimensionPx: this.maxImageDimensionPx(),
    jpegQuality: this.jpegQuality(),
    convertToGrayscale: this.convertToGrayscale(),
    stripMetadata: this.stripMetadata(),
    removeThumbnails: this.removeThumbnails(),
  }));

  readonly currentOptionsSignature = computed<string>(() =>
    JSON.stringify({
      opts: this.currentOptions(),
      files: this.queuedFiles().map((f) => [f.fileName, f.sizeBytes]),
    })
  );

  readonly isResultStale = computed<boolean>(
    () =>
      this.results().length > 0 &&
      this.lastResultSignature() !== this.currentOptionsSignature()
  );

  readonly canCompress = computed<boolean>(
    () => this.queuedFiles().length > 0 && !this.isProcessing()
  );

  readonly totalOriginalBytes = computed<number>(() =>
    this.results().reduce((acc, item) => acc + item.metrics.originalBytes, 0)
  );

  readonly totalCompressedBytes = computed<number>(() =>
    this.results().reduce((acc, item) => acc + item.metrics.compressedBytes, 0)
  );

  readonly totalSavedBytes = computed<number>(() =>
    Math.max(0, this.totalOriginalBytes() - this.totalCompressedBytes())
  );

  readonly totalSavingsPercent = computed<number>(() => {
    const orig = this.totalOriginalBytes();
    if (orig <= 0) return 0;
    return Number(((this.totalSavedBytes() / orig) * 100).toFixed(1));
  });

  readonly activeResult = computed<PdfCompressorFileResult | null>(() => {
    const list = this.results();
    const idx = this.selectedPreviewIndex();
    return list[idx] ?? list[0] ?? null;
  });

  ngOnDestroy(): void {
    this.activeRequestId += 1;
    this.previewRequestId += 1;
    this.terminateActiveWorker();
    this.revokeAllObjectUrls();
    this.clearCanvasBuffers();
  }

  selectPreset(preset: Exclude<CompressionPreset, 'custom'>): void {
    const opts = getPresetOptions(preset, {
      convertToGrayscale: this.convertToGrayscale(),
      mode: this.mode(),
    });
    this.preset.set(preset);
    this.targetDpi.set(opts.targetDpi);
    this.maxImageDimensionPx.set(opts.maxImageDimensionPx);
    this.jpegQuality.set(opts.jpegQuality);
    this.stripMetadata.set(opts.stripMetadata);
    this.removeThumbnails.set(opts.removeThumbnails);
  }

  setMode(mode: CompressionMode): void {
    this.mode.set(mode);
  }

  setTargetDpi(dpi: number): void {
    const clamped = Math.min(300, Math.max(72, Math.round(Number(dpi) || 72)));
    this.preset.set('custom');
    this.targetDpi.set(clamped);
  }

  setMaxImageDimensionPx(px: number): void {
    const clamped = Math.min(4000, Math.max(800, Math.round(Number(px) || 800)));
    this.preset.set('custom');
    this.maxImageDimensionPx.set(clamped);
  }

  setJpegQuality(quality: number): void {
    const num = Number(quality);
    const safe = Number.isFinite(num) ? num : 0.72;
    const clamped = Math.min(0.95, Math.max(0.25, Math.round(safe * 100) / 100));
    this.preset.set('custom');
    this.jpegQuality.set(clamped);
  }

  toggleGrayscale(): void {
    this.convertToGrayscale.update((v) => !v);
  }

  toggleStripMetadata(): void {
    this.preset.set('custom');
    this.stripMetadata.update((v) => !v);
  }

  toggleRemoveThumbnails(): void {
    this.preset.set('custom');
    this.removeThumbnails.update((v) => !v);
  }

  async onFilesDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;

    this.errorMessage.set(null);
    const validQueue: QueuedPdfFile[] = [];
    const rejectedNames: string[] = [];

    for (const file of files) {
      const isPdf =
        file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      if (!isPdf) {
        rejectedNames.push(file.name);
        continue;
      }
      const buffer = await file.arrayBuffer();
      validQueue.push({
        fileName: file.name,
        sizeBytes: Math.max(file.size || 0, buffer.byteLength),
        bytes: new Uint8Array(buffer),
      });
    }

    if (validQueue.length === 0) {
      this.errorMessage.set(
        rejectedNames.length > 0
          ? `Unsupported file format: ${rejectedNames.join(', ')}. Please drop .pdf files.`
          : 'No valid PDF files selected.'
      );
      return;
    }

    if (rejectedNames.length > 0) {
      this.errorMessage.set(
        `Skipped non-PDF files: ${rejectedNames.join(', ')}`
      );
    }

    this.queuedFiles.set(validQueue);
    this.clearResultsState();
    this.recomputeLargeFileWarning(validQueue);
  }

  removeQueuedFile(index: number): void {
    const next = this.queuedFiles().filter((_, idx) => idx !== index);
    this.queuedFiles.set(next);
    this.recomputeLargeFileWarning(next);
    this.clearResultsState();
  }

  async loadSamplePdf(): Promise<void> {
    this.errorMessage.set(null);
    const visual = await createBrowserVisualSamplePdf();
    const bytes =
      visual ??
      (await createSyntheticImagePdf({
        width: 2400,
        height: 1600,
        streamByteSize: 32000,
        pageCount: 1,
      }));
    const sample: QueuedPdfFile = {
      fileName: 'sample-brochure.pdf',
      sizeBytes: bytes.byteLength,
      bytes,
    };
    this.queuedFiles.set([sample]);
    this.clearResultsState();
    this.largeFileWarning.set(false);
  }

  cancelCompression(): void {
    this.activeRequestId += 1;
    this.terminateActiveWorker();
    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
  }

  async compressAll(): Promise<void> {
    const queue = this.queuedFiles();
    if (queue.length === 0 || this.isProcessing()) {
      return;
    }

    const requestId = ++this.activeRequestId;
    const signature = this.currentOptionsSignature();

    this.isProcessing.set(true);
    this.errorMessage.set(null);
    this.progressPercent.set(5);
    this.progressStage.set('Preparing documents');
    this.revokeAllObjectUrls();

    const inputs: PdfCompressorFileInput[] = queue.map((item) => ({
      fileName: item.fileName,
      bytes: item.bytes,
    }));
    const options = this.currentOptions();
    const onProgress = (pct: number, stage: string) => {
      if (this.activeRequestId !== requestId) return;
      this.progressPercent.set(pct);
      this.progressStage.set(stage);
    };
    const shouldCancel = () => this.activeRequestId !== requestId;

    try {
      let result: PdfCompressorResult;

      // Full Rasterize uses pdfjs-dist (which runs its own worker + HTMLCanvasElement),
      // so execute on the main thread to avoid nested-worker crashes.
      if (options.mode === 'rasterize_pages') {
        result = await compressBatchPdfs(inputs, options, {
          onProgress,
          shouldCancel,
        });
      } else if (typeof Worker !== 'undefined') {
        try {
          result = await this.compressWithWorker(inputs, options, requestId);
        } catch {
          if (shouldCancel()) return;
          result = await compressBatchPdfs(inputs, options, {
            onProgress,
            shouldCancel,
          });
        }
      } else {
        result = await compressBatchPdfs(inputs, options, {
          onProgress,
          shouldCancel,
        });
      }

      if (shouldCancel()) return;

      if (!result || !result.success) {
        this.clearResultsState();
        this.errorMessage.set(
          result?.error || 'Failed to compress the PDF document.'
        );
        return;
      }

      this.results.set(result.files);
      this.lastResultSignature.set(signature);
      this.bundleZipBlob.set(result.bundleZipBlob ?? null);
      if (result.bundleZipFileName) {
        this.bundleZipFileName.set(result.bundleZipFileName);
      }
      this.selectedPreviewIndex.set(0);
      this.previewPageNumber.set(1);

      // Flush DOM so @ViewChild('beforeCanvas') and @ViewChild('afterCanvas') exist immediately
      this.cdr.detectChanges();

      const firstQueued = queue[0];
      const firstResult = result.files[0];
      if (firstQueued && firstResult) {
        await this.renderSplitComparison(
          firstQueued.bytes,
          firstResult.bytes,
          1
        );
      }
    } catch (err: unknown) {
      if (shouldCancel()) return;
      this.clearResultsState();
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Unexpected compression error.'
      );
    } finally {
      if (this.activeRequestId === requestId) {
        this.isProcessing.set(false);
      }
    }
  }

  async selectPreviewFile(index: number): Promise<void> {
    const queue = this.queuedFiles();
    const resList = this.results();
    if (!queue[index] || !resList[index]) return;
    this.selectedPreviewIndex.set(index);
    this.previewPageNumber.set(1);
    this.cdr.detectChanges();
    await this.renderSplitComparison(queue[index].bytes, resList[index].bytes, 1);
  }

  async changePreviewPage(delta: number): Promise<void> {
    const active = this.activeResult();
    const queueItem = this.queuedFiles()[this.selectedPreviewIndex()];
    if (!active || !queueItem) return;
    const next = Math.min(
      active.metrics.pageCount,
      Math.max(1, this.previewPageNumber() + delta)
    );
    if (next === this.previewPageNumber()) return;
    this.previewPageNumber.set(next);
    await this.renderSplitComparison(queueItem.bytes, active.bytes, next);
  }

  downloadFile(index: number): void {
    const item = this.results()[index];
    if (!item) return;
    this.triggerBlobDownload(item.blob, item.outputFileName);
  }

  downloadZipBundle(): void {
    const zipBlob = this.bundleZipBlob();
    if (!zipBlob) return;
    this.triggerBlobDownload(zipBlob, this.bundleZipFileName());
  }

  formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  reset(): void {
    this.activeRequestId += 1;
    this.previewRequestId += 1;
    this.terminateActiveWorker();
    this.revokeAllObjectUrls();
    this.clearCanvasBuffers();

    this.selectPreset('recommended');
    this.mode.set('smart_stream');
    this.convertToGrayscale.set(false);
    this.queuedFiles.set([]);
    this.clearResultsState();
    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
    this.errorMessage.set(null);
    this.largeFileWarning.set(false);
  }

  private clearResultsState(): void {
    this.previewRequestId += 1;
    this.results.set([]);
    this.lastResultSignature.set(null);
    this.bundleZipBlob.set(null);
    this.selectedPreviewIndex.set(0);
    this.previewPageNumber.set(1);
    this.previewAvailable.set(false);
    this.clearCanvasBuffers();
  }

  private recomputeLargeFileWarning(files: QueuedPdfFile[]): void {
    this.largeFileWarning.set(
      files.some((f) => f.sizeBytes >= LARGE_FILE_THRESHOLD_BYTES)
    );
  }

  private compressWithWorker(
    files: PdfCompressorFileInput[],
    options: PdfCompressorOptions,
    requestId: number
  ): Promise<PdfCompressorResult> {
    return new Promise((resolve, reject) => {
      try {
        const worker = new Worker(new URL('./worker', import.meta.url), {
          type: 'module',
        });
        this.activeWorker = worker;

        worker.onmessage = (
          event: MessageEvent<PdfCompressorWorkerResponse>
        ) => {
          const msg = event.data;
          if (!msg || typeof msg !== 'object') return;
          if (this.activeRequestId !== requestId) {
            this.terminateActiveWorker();
            return;
          }
          if (msg.type === 'progress') {
            this.progressPercent.set(msg.percent);
            this.progressStage.set(msg.stage);
            return;
          }
          if (msg.type === 'done' && msg.result) {
            this.terminateActiveWorker();
            resolve(msg.result);
            return;
          }
          this.terminateActiveWorker();
          reject(new Error('Invalid worker response payload.'));
        };

        worker.onerror = (err) => {
          this.terminateActiveWorker();
          reject(err);
        };

        worker.postMessage({
          type: 'compress',
          files,
          options,
        } as PdfCompressorWorkerRequest);
      } catch (err) {
        this.terminateActiveWorker();
        reject(err);
      }
    });
  }

  private terminateActiveWorker(): void {
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
  }

  private async renderSplitComparison(
    beforeBytes: Uint8Array,
    afterBytes: Uint8Array,
    pageNum: number
  ): Promise<void> {
    if (typeof document === 'undefined') return;
    const beforeCanvas = this.beforeCanvasRef?.nativeElement;
    const afterCanvas = this.afterCanvasRef?.nativeElement;
    if (!beforeCanvas || !afterCanvas) {
      this.previewAvailable.set(false);
      return;
    }

    const reqId = ++this.previewRequestId;

    try {
      const pdfjsLib = await import('pdfjs-dist');
      if (pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      }

      const [okBefore, okAfter] = await Promise.all([
        this.renderPdfPageToCanvas(pdfjsLib, beforeBytes, pageNum, beforeCanvas),
        this.renderPdfPageToCanvas(pdfjsLib, afterBytes, pageNum, afterCanvas),
      ]);
      if (reqId !== this.previewRequestId) return;
      this.previewAvailable.set(okBefore && okAfter);
      this.cdr.markForCheck();
    } catch {
      if (reqId !== this.previewRequestId) return;
      this.previewAvailable.set(false);
      this.cdr.markForCheck();
    }
  }

  private async renderPdfPageToCanvas(
    pdfjsLib: typeof import('pdfjs-dist'),
    bytes: Uint8Array,
    pageNum: number,
    canvas: HTMLCanvasElement
  ): Promise<boolean> {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(bytes),
      useWorkerFetch: false,
      useSystemFonts: true,
    });
    let page: import('pdfjs-dist').PDFPageProxy | null = null;
    try {
      const doc = await loadingTask.promise;
      if (pageNum < 1 || pageNum > doc.numPages) return false;
      page = await doc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 480 / Math.max(1, baseVp.width));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      return true;
    } catch {
      return false;
    } finally {
      try {
        page?.cleanup();
      } catch {
        // ignore
      }
      await loadingTask.destroy();
    }
  }

  private clearCanvasBuffers(): void {
    const before = this.beforeCanvasRef?.nativeElement;
    const after = this.afterCanvasRef?.nativeElement;
    if (before) {
      before.width = 0;
      before.height = 0;
    }
    if (after) {
      after.width = 0;
      after.height = 0;
    }
  }

  private triggerBlobDownload(blob: Blob, fileName: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    const url = URL.createObjectURL(blob);
    this.createdObjectUrls.push(url);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    setTimeout(() => {
      URL.revokeObjectURL(url);
      const idx = this.createdObjectUrls.indexOf(url);
      if (idx !== -1) {
        this.createdObjectUrls.splice(idx, 1);
      }
    }, 150);
  }

  private revokeAllObjectUrls(): void {
    for (const url of this.createdObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.createdObjectUrls = [];
  }
}
