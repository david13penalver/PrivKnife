import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EncryptedPDFError, PDFDocument } from 'pdf-lib';
import { Card, Dropzone, ProgressBar } from '../../../components';
import { TranslatePipe } from '../../../core/i18n';
import {
  convertImagesToPdf,
  convertPdfToImages,
  detectSupportedImageMime,
  parsePageSelectionRange,
} from './engine';
import {
  createSyntheticPdf,
  DEFAULT_IMAGES_TO_PDF_OPTIONS,
  DEFAULT_PDF_TO_IMAGES_OPTIONS,
  LANDSCAPE_PNG_BYTES,
  PORTRAIT_PNG_BYTES,
} from './test-fixtures';
import {
  ConverterDirection,
  ImagePageInput,
  ImagesToPdfOptions,
  OutputImageFormat,
  PageOrientation,
  PageSizePreset,
  PdfImageConverterErrorCode,
  PdfImageConverterResult,
  PdfImageWorkerRequest,
  PdfImageWorkerResponse,
  PdfToImagesOptions,
  ScanFilterPreset,
} from './types';

export interface QueuedImageItem extends ImagePageInput {
  thumbnailUrl: string;
}

const ERROR_CODE_KEYS: Record<PdfImageConverterErrorCode, string> = {
  INVALID_INPUT: 'tools.pdfImageConverter.errCorruptPdf',
  INVALID_OPTIONS: 'tools.pdfImageConverter.errInvalidOptions',
  INVALID_RANGE: 'tools.pdfImageConverter.errInvalidRange',
  INVALID_IMAGE: 'tools.pdfImageConverter.errInvalidImage',
  ENCRYPTED_PDF: 'tools.pdfImageConverter.errEncryptedPdf',
  CORRUPT_PDF: 'tools.pdfImageConverter.errCorruptPdf',
  CANCELLED: 'tools.pdfImageConverter.errCancelled',
  WORKER_ERROR: 'tools.pdfImageConverter.errWorkerFailed',
};

const SCAN_FILTER_KEYS: Record<ScanFilterPreset, string> = {
  none: 'tools.pdfImageConverter.filterOriginal',
  enhanced_color: 'tools.pdfImageConverter.filterEnhanced',
  bw_document: 'tools.pdfImageConverter.filterBw',
};

@Component({
  selector: 'app-pdf-image-converter',
  standalone: true,
  imports: [CommonModule, FormsModule, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './pdf-image-converter.component.html',
  styleUrl: './pdf-image-converter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfImageConverterComponent implements OnDestroy {
  readonly direction = signal<ConverterDirection>('pdf_to_images');

  // Mode A: PDF -> Images signals
  readonly pdfBytes = signal<Uint8Array | null>(null);
  readonly pdfFileName = signal<string>('document.pdf');
  readonly pdfTotalPages = signal<number>(0);
  readonly selectedPages = signal<number[]>([]);
  readonly rangeInput = signal<string>('all');
  readonly rangeError = signal<boolean>(false);
  readonly outputFormat = signal<OutputImageFormat>(DEFAULT_PDF_TO_IMAGES_OPTIONS.format);
  readonly dpi = signal<number>(DEFAULT_PDF_TO_IMAGES_OPTIONS.dpi);
  readonly imageQuality = signal<number>(DEFAULT_PDF_TO_IMAGES_OPTIONS.quality);
  readonly transparentBackground = signal<boolean>(
    DEFAULT_PDF_TO_IMAGES_OPTIONS.transparentBackground
  );

  // Mode B: Images -> PDF signals
  readonly imageQueue = signal<QueuedImageItem[]>([]);
  readonly pageSize = signal<PageSizePreset>(DEFAULT_IMAGES_TO_PDF_OPTIONS.pageSize);
  readonly orientation = signal<PageOrientation>(
    DEFAULT_IMAGES_TO_PDF_OPTIONS.orientation
  );
  readonly marginPt = signal<number>(DEFAULT_IMAGES_TO_PDF_OPTIONS.marginPt);
  readonly pdfJpegQuality = signal<number>(
    DEFAULT_IMAGES_TO_PDF_OPTIONS.jpegQuality
  );
  readonly outputPdfFileName = signal<string>(
    DEFAULT_IMAGES_TO_PDF_OPTIONS.outputFileName
  );

  // Mode-isolated outputs & stale tracking
  private readonly pdfToImagesResult = signal<PdfImageConverterResult | null>(null);
  private readonly imagesToPdfResult = signal<PdfImageConverterResult | null>(null);
  private readonly lastPdfExportSig = signal<string | null>(null);
  private readonly lastImagesExportSig = signal<string | null>(null);
  readonly pdfToImagesPreviewUrl = signal<string | null>(null);

  // Shared status signals
  readonly isProcessing = signal<boolean>(false);
  readonly progressPercent = signal<number>(0);
  readonly progressStage = signal<string>('');
  readonly errorMessage = signal<string | null>(null);
  readonly errorParams = signal<Record<string, string | number> | undefined>(undefined);

  readonly lastResult = computed<PdfImageConverterResult | null>(() =>
    this.direction() === 'pdf_to_images'
      ? this.pdfToImagesResult()
      : this.imagesToPdfResult()
  );

  private activeWorker: Worker | null = null;
  private activeWorkerCancel: (() => void) | null = null;
  private abortController: AbortController | null = null;
  private createdObjectUrls: Set<string> = new Set<string>();
  private nextImageId = 0;

  readonly pdfPagesList = computed<number[]>(() =>
    Array.from({ length: this.pdfTotalPages() }, (_, i) => i + 1)
  );

  readonly pdfToImagesOptions = computed<PdfToImagesOptions>(() => ({
    format: this.outputFormat(),
    dpi: this.dpi(),
    quality: this.imageQuality(),
    selectedPages: this.selectedPages(),
    transparentBackground: this.transparentBackground(),
  }));

  readonly imagesToPdfOptions = computed<ImagesToPdfOptions>(() => ({
    pageSize: this.pageSize(),
    orientation: this.orientation(),
    marginPt: this.marginPt(),
    jpegQuality: this.pdfJpegQuality(),
    outputFileName: this.outputPdfFileName(),
  }));

  private readonly currentPdfExportSig = computed<string>(() =>
    JSON.stringify({
      name: this.pdfFileName(),
      total: this.pdfTotalPages(),
      format: this.outputFormat(),
      dpi: this.dpi(),
      quality: this.imageQuality(),
      transparent: this.transparentBackground(),
      pages: this.selectedPages(),
    })
  );

  private readonly currentImagesExportSig = computed<string>(() =>
    JSON.stringify({
      pageSize: this.pageSize(),
      orientation: this.orientation(),
      marginPt: this.marginPt(),
      jpegQuality: this.pdfJpegQuality(),
      outputFileName: this.outputPdfFileName(),
      queue: this.imageQueue().map((item) => ({
        id: item.id,
        rot: item.rotationDeg,
        filter: item.scanFilter,
      })),
    })
  );

  readonly isActiveResultStale = computed<boolean>(() => {
    if (this.direction() === 'pdf_to_images') {
      const res = this.pdfToImagesResult();
      const sig = this.lastPdfExportSig();
      return Boolean(res?.success && sig && sig !== this.currentPdfExportSig());
    }
    const res = this.imagesToPdfResult();
    const sig = this.lastImagesExportSig();
    return Boolean(res?.success && sig && sig !== this.currentImagesExportSig());
  });

  readonly canConvertPdfToImages = computed<boolean>(
    () =>
      this.pdfBytes() !== null &&
      this.selectedPages().length > 0 &&
      !this.rangeError() &&
      !this.isProcessing()
  );

  readonly canCompileImagesToPdf = computed<boolean>(
    () => this.imageQueue().length > 0 && !this.isProcessing()
  );

  readonly outputFormatShortLabel = computed<string>(() => {
    const fmt = this.outputFormat();
    return fmt === 'image/jpeg' ? 'JPG' : fmt === 'image/webp' ? 'WebP' : 'PNG';
  });

  ngOnDestroy(): void {
    this.abortController?.abort();
    this.cancelActiveWorker();
    this.revokeAllObjectUrls();
  }

  scanFilterLabelKey(filter: ScanFilterPreset): string {
    return SCAN_FILTER_KEYS[filter];
  }

  formatKb(bytes: number): string {
    return (bytes / 1024).toFixed(1);
  }

  setDirection(dir: ConverterDirection): void {
    this.direction.set(dir);
    this.setError(null);
  }

  setOutputFormat(fmt: OutputImageFormat): void {
    this.outputFormat.set(fmt);
  }

  setDpi(val: number): void {
    const allowed = [72, 150, 200, 300];
    const num = Number(val);
    if (allowed.includes(num)) {
      this.dpi.set(num);
    } else {
      this.dpi.set(Math.min(300, Math.max(72, Math.round(num || 150))));
    }
  }

  setImageQuality(q: number): void {
    const num = Number(q);
    const safe = Number.isFinite(num) ? num : 0.9;
    this.imageQuality.set(Math.min(1, Math.max(0.5, Math.round(safe * 100) / 100)));
  }

  setPdfJpegQuality(q: number): void {
    const num = Number(q);
    const safe = Number.isFinite(num) ? num : DEFAULT_IMAGES_TO_PDF_OPTIONS.jpegQuality;
    this.pdfJpegQuality.set(Math.min(1, Math.max(0.5, Math.round(safe * 100) / 100)));
  }

  setTransparentBackground(enabled: boolean): void {
    this.transparentBackground.set(enabled);
  }

  async onPdfDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      this.setError('tools.pdfImageConverter.errInvalidPdf');
      return;
    }

    this.setError(null);
    this.clearPdfPreviewUrl();
    this.pdfToImagesResult.set(null);
    this.lastPdfExportSig.set(null);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(new Uint8Array(bytes), {
        updateMetadata: false,
        ignoreEncryption: false,
      });
      const count = doc.getPageCount();
      if (count <= 0) {
        this.setError('tools.pdfImageConverter.errZeroPages');
        return;
      }
      this.pdfBytes.set(bytes);
      this.pdfFileName.set(file.name);
      this.pdfTotalPages.set(count);
      this.selectedPages.set(Array.from({ length: count }, (_, i) => i + 1));
      this.rangeInput.set('all');
      this.rangeError.set(false);
    } catch (err: unknown) {
      this.pdfBytes.set(null);
      this.pdfTotalPages.set(0);
      this.selectedPages.set([]);
      this.rangeError.set(false);
      const isEncrypted =
        err instanceof EncryptedPDFError ||
        (err instanceof Error && /encrypted/i.test(err.message));
      this.setError(
        isEncrypted
          ? 'tools.pdfImageConverter.errEncryptedPdf'
          : 'tools.pdfImageConverter.errCorruptPdf'
      );
    }
  }

  async loadSamplePdf(): Promise<void> {
    const bytes = await createSyntheticPdf(3);
    const sample = new File([bytes.buffer as ArrayBuffer], 'sample-slides.pdf', {
      type: 'application/pdf',
    });
    await this.onPdfDropped([sample]);
  }

  togglePageSelection(pageNum: number): void {
    const current = new Set(this.selectedPages());
    if (current.has(pageNum)) {
      current.delete(pageNum);
    } else {
      current.add(pageNum);
    }
    const next = Array.from(current).sort((a, b) => a - b);
    this.selectedPages.set(next);
    this.rangeError.set(false);
    if (next.length === 0) {
      this.rangeInput.set('');
    } else if (next.length === this.pdfTotalPages()) {
      this.rangeInput.set('all');
    } else {
      this.rangeInput.set(next.join(', '));
    }
  }

  selectAllPages(): void {
    this.selectedPages.set(this.pdfPagesList());
    this.rangeInput.set('all');
    this.rangeError.set(false);
  }

  deselectAllPages(): void {
    this.selectedPages.set([]);
    this.rangeInput.set('');
    this.rangeError.set(false);
  }

  applyRangeSelection(expr: string): void {
    this.rangeInput.set(expr);
    const total = this.pdfTotalPages();
    if (total <= 0) {
      this.rangeError.set(false);
      return;
    }
    const parsed = parsePageSelectionRange(expr, total);
    if (parsed.valid) {
      this.rangeError.set(false);
      this.selectedPages.set(parsed.pages);
    } else {
      this.rangeError.set(true);
      this.selectedPages.set([]);
    }
  }

  async convertPdfPagesToImages(): Promise<void> {
    const bytes = this.pdfBytes();
    if (!bytes || !this.canConvertPdfToImages()) return;

    this.isProcessing.set(true);
    this.setError(null);
    this.progressPercent.set(5);
    this.progressStage.set('Preparing page renderer');
    this.abortController = new AbortController();

    const options = this.pdfToImagesOptions();
    const name = this.pdfFileName();
    const sig = this.currentPdfExportSig();

    try {
      const result = await convertPdfToImages(bytes, name, options, {
        signal: this.abortController.signal,
        onProgress: (pct, stage) => {
          this.progressPercent.set(pct);
          this.progressStage.set(stage);
        },
      });

      if (!result.success) {
        this.clearPdfPreviewUrl();
        this.pdfToImagesResult.set(null);
        this.lastPdfExportSig.set(null);
        this.setError(this.mapResultErrorKey(result.errorCode, 'tools.pdfImageConverter.errCorruptPdf'));
        return;
      }

      this.clearPdfPreviewUrl();
      if (result.mimeType.startsWith('image/') && result.blob && typeof URL.createObjectURL === 'function') {
        const previewUrl = URL.createObjectURL(result.blob);
        this.createdObjectUrls.add(previewUrl);
        this.pdfToImagesPreviewUrl.set(previewUrl);
      }

      this.pdfToImagesResult.set(result);
      this.lastPdfExportSig.set(sig);
    } catch (err: unknown) {
      this.clearPdfPreviewUrl();
      if (err instanceof DOMException && err.name === 'AbortError') {
        this.setError('tools.pdfImageConverter.errCancelled');
      } else {
        this.setError('tools.pdfImageConverter.errCorruptPdf');
      }
    } finally {
      this.abortController = null;
      this.isProcessing.set(false);
    }
  }

  // Mode B: Images -> PDF methods
  setPageSize(size: PageSizePreset): void {
    this.pageSize.set(size);
  }

  setOrientation(ori: PageOrientation): void {
    this.orientation.set(ori);
  }

  setMarginPt(val: number): void {
    const num = Number(val);
    const clamped = Math.min(144, Math.max(0, Math.round(Number.isFinite(num) ? num : 0)));
    this.marginPt.set(clamped);
  }

  setOutputPdfFileName(name: string): void {
    this.outputPdfFileName.set(name);
  }

  async onImagesDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;

    this.setError(null);
    const added: QueuedImageItem[] = [];
    const rejected: string[] = [];

    for (const file of files) {
      const isImg =
        /^image\/(png|jpeg|webp|gif)$/i.test(file.type) ||
        /\.(png|jpe?g|webp|gif)$/i.test(file.name);
      if (!isImg) {
        rejected.push(file.name);
        continue;
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const detectedMime = detectSupportedImageMime(bytes);
      if (!detectedMime) {
        rejected.push(file.name);
        continue;
      }

      let thumbUrl = '';
      if (typeof URL.createObjectURL === 'function') {
        thumbUrl = URL.createObjectURL(
          new Blob([new Uint8Array(bytes)], { type: detectedMime })
        );
        this.createdObjectUrls.add(thumbUrl);
      }

      added.push({
        id: `img-${++this.nextImageId}`,
        fileName: file.name,
        bytes,
        mimeType: detectedMime,
        rotationDeg: 0,
        scanFilter: 'none',
        thumbnailUrl: thumbUrl,
      });
    }

    if (rejected.length > 0) {
      this.setError('tools.pdfImageConverter.errSkippedImages', {
        files: rejected.join(', '),
      });
    }

    if (added.length > 0) {
      this.imageQueue.update((prev) => [...prev, ...added]);
      this.imagesToPdfResult.set(null);
      this.lastImagesExportSig.set(null);
    }
  }

  async loadSampleImages(): Promise<void> {
    const wide = new File([LANDSCAPE_PNG_BYTES.buffer as ArrayBuffer], 'landscape-diagram.png', {
      type: 'image/png',
    });
    const tall = new File([PORTRAIT_PNG_BYTES.buffer as ArrayBuffer], 'portrait-receipt.png', {
      type: 'image/png',
    });
    await this.onImagesDropped([wide, tall]);
  }

  moveImageUp(index: number): void {
    if (index <= 0) return;
    this.imageQueue.update((list) => {
      if (index >= list.length) return list;
      const copy = [...list];
      [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
      return copy;
    });
  }

  moveImageDown(index: number): void {
    this.imageQueue.update((list) => {
      if (index < 0 || index >= list.length - 1) return list;
      const copy = [...list];
      [copy[index], copy[index + 1]] = [copy[index + 1], copy[index]];
      return copy;
    });
  }

  rotateImage(index: number): void {
    this.imageQueue.update((list) =>
      list.map((item, idx) =>
        idx === index
          ? {
              ...item,
              rotationDeg: ((item.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270,
            }
          : item
      )
    );
  }

  setImageScanFilter(index: number, filter: ScanFilterPreset): void {
    this.imageQueue.update((list) =>
      list.map((item, idx) =>
        idx === index ? { ...item, scanFilter: filter } : item
      )
    );
  }

  removeImage(index: number): void {
    const item = this.imageQueue()[index];
    if (item?.thumbnailUrl) {
      URL.revokeObjectURL(item.thumbnailUrl);
      this.createdObjectUrls.delete(item.thumbnailUrl);
    }
    this.imageQueue.update((list) => list.filter((_, idx) => idx !== index));
    if (this.imageQueue().length === 0) {
      this.imagesToPdfResult.set(null);
      this.lastImagesExportSig.set(null);
    }
  }

  async compileImagesToPdf(): Promise<void> {
    const queue = this.imageQueue();
    if (queue.length === 0 || this.isProcessing()) return;

    this.isProcessing.set(true);
    this.setError(null);
    this.progressPercent.set(5);
    this.progressStage.set('Compiling PDF from images');
    const controller = new AbortController();
    this.abortController = controller;

    const inputs: ImagePageInput[] = queue.map(({ thumbnailUrl: _t, ...rest }) => rest);
    const options = this.imagesToPdfOptions();
    const sig = this.currentImagesExportSig();

    try {
      let result: PdfImageConverterResult;
      if (typeof Worker !== 'undefined') {
        try {
          result = await this.runInWorker({
            type: 'images_to_pdf',
            images: inputs,
            options,
          });
        } catch (workerErr: unknown) {
          if (controller.signal.aborted || (workerErr instanceof DOMException && workerErr.name === 'AbortError')) {
            this.setError('tools.pdfImageConverter.errCancelled');
            return;
          }
          result = await convertImagesToPdf(inputs, options, {
            signal: controller.signal,
            onProgress: (pct, stage) => {
              this.progressPercent.set(pct);
              this.progressStage.set(stage);
            },
          });
        }
      } else {
        result = await convertImagesToPdf(inputs, options, {
          signal: controller.signal,
          onProgress: (pct, stage) => {
            this.progressPercent.set(pct);
            this.progressStage.set(stage);
          },
        });
      }

      if (!result.success) {
        this.imagesToPdfResult.set(null);
        this.lastImagesExportSig.set(null);
        this.setError(this.mapResultErrorKey(result.errorCode, 'tools.pdfImageConverter.errInvalidImage'));
        return;
      }
      this.imagesToPdfResult.set(result);
      this.lastImagesExportSig.set(sig);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        this.setError('tools.pdfImageConverter.errCancelled');
      } else {
        this.setError('tools.pdfImageConverter.errWorkerFailed');
      }
    } finally {
      this.abortController = null;
      this.isProcessing.set(false);
    }
  }

  cancelProcessing(): void {
    this.abortController?.abort();
    this.cancelActiveWorker();
    this.isProcessing.set(false);
  }

  downloadResult(): void {
    const res = this.lastResult();
    if (!res?.blob || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const url = URL.createObjectURL(res.blob);
    this.createdObjectUrls.add(url);

    const a = document.createElement('a');
    a.href = url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      URL.revokeObjectURL(url);
      this.createdObjectUrls.delete(url);
    }, 150);
  }

  reset(): void {
    this.abortController?.abort();
    this.cancelActiveWorker();
    this.revokeAllObjectUrls();

    this.pdfBytes.set(null);
    this.pdfFileName.set('document.pdf');
    this.pdfTotalPages.set(0);
    this.selectedPages.set([]);
    this.rangeInput.set('all');
    this.rangeError.set(false);
    this.outputFormat.set(DEFAULT_PDF_TO_IMAGES_OPTIONS.format);
    this.dpi.set(DEFAULT_PDF_TO_IMAGES_OPTIONS.dpi);
    this.imageQuality.set(DEFAULT_PDF_TO_IMAGES_OPTIONS.quality);
    this.transparentBackground.set(
      DEFAULT_PDF_TO_IMAGES_OPTIONS.transparentBackground
    );

    this.imageQueue.set([]);
    this.pageSize.set(DEFAULT_IMAGES_TO_PDF_OPTIONS.pageSize);
    this.orientation.set(DEFAULT_IMAGES_TO_PDF_OPTIONS.orientation);
    this.marginPt.set(DEFAULT_IMAGES_TO_PDF_OPTIONS.marginPt);
    this.pdfJpegQuality.set(DEFAULT_IMAGES_TO_PDF_OPTIONS.jpegQuality);
    this.outputPdfFileName.set(DEFAULT_IMAGES_TO_PDF_OPTIONS.outputFileName);

    this.pdfToImagesResult.set(null);
    this.imagesToPdfResult.set(null);
    this.lastPdfExportSig.set(null);
    this.lastImagesExportSig.set(null);
    this.pdfToImagesPreviewUrl.set(null);

    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
    this.setError(null);
  }

  private setError(key: string | null, params?: Record<string, string | number>): void {
    this.errorMessage.set(key);
    this.errorParams.set(params);
  }

  private mapResultErrorKey(code: PdfImageConverterErrorCode | undefined, fallback: string): string {
    return code ? ERROR_CODE_KEYS[code] ?? fallback : fallback;
  }

  private clearPdfPreviewUrl(): void {
    const prev = this.pdfToImagesPreviewUrl();
    if (prev) {
      URL.revokeObjectURL(prev);
      this.createdObjectUrls.delete(prev);
      this.pdfToImagesPreviewUrl.set(null);
    }
  }

  private runInWorker(
    request: PdfImageWorkerRequest
  ): Promise<PdfImageConverterResult> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const settleResolve = (val: PdfImageConverterResult) => {
        if (settled) return;
        settled = true;
        this.activeWorkerCancel = null;
        this.terminateWorker();
        resolve(val);
      };
      const settleReject = (err: unknown) => {
        if (settled) return;
        settled = true;
        this.activeWorkerCancel = null;
        this.terminateWorker();
        reject(err);
      };

      this.activeWorkerCancel = () => {
        settleReject(new DOMException('Cancelled by user', 'AbortError'));
      };

      try {
        const worker = new Worker(new URL('./worker', import.meta.url), {
          type: 'module',
        });
        this.activeWorker = worker;

        worker.onmessage = (
          event: MessageEvent<PdfImageWorkerResponse>
        ) => {
          const msg = event.data;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'progress') {
            this.progressPercent.set(msg.percent);
            this.progressStage.set(msg.stage);
            return;
          }
          if (msg.type === 'done' && msg.result && typeof msg.result.success === 'boolean') {
            settleResolve(msg.result);
          }
        };

        worker.onerror = (err) => {
          settleReject(err);
        };

        worker.onmessageerror = () => {
          settleReject(new Error('Worker message deserialization failed.'));
        };

        worker.postMessage(request);
      } catch (err) {
        settleReject(err);
      }
    });
  }

  private cancelActiveWorker(): void {
    if (this.activeWorkerCancel) {
      this.activeWorkerCancel();
    } else {
      this.terminateWorker();
    }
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
    this.pdfToImagesPreviewUrl.set(null);
  }
}
