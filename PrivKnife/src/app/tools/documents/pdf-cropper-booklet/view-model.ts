import { Injectable, computed, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { map } from 'rxjs';
import { PdfExportJob } from '../../../core/pdf/pdf-export-job';
import { computeBookletImposition, computeNupImposition, parsePageRange, ptToUnit, unitToPt } from './engine';
import { DEFAULT_CROP_CONFIG, DEFAULT_NUP_CONFIG, DEFAULT_RESIZE_CONFIG } from './test-fixtures';
import type { PdfCropperBookletOptions, PdfCropperWorkerRequest, PdfCropperBookletResult, CropBookletMode, CropScope, ImpositionSheetEntry, MarginInsetsPt, MeasurementUnit, PaperOrientation, ResizeScaleMode, TargetPaperPreset } from './types';

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

@Injectable()
export class PdfCropperBookletViewModel {
  private readonly job = new PdfExportJob<PdfCropperBookletResult>();
  readonly isProcessing = this.job.busy.asReadonly();
  readonly progressPercent = this.job.percent.asReadonly();
  readonly progressStage = this.job.stage.asReadonly();
  readonly errorMessage = this.job.error;
  readonly lastResult = this.job.result;

  readonly form = new FormGroup({
    insetTopPt: new FormControl<number>(DEFAULT_CROP_CONFIG.insetsPt.top, { nonNullable: true }),
    insetRightPt: new FormControl<number>(DEFAULT_CROP_CONFIG.insetsPt.right, { nonNullable: true }),
    insetBottomPt: new FormControl<number>(DEFAULT_CROP_CONFIG.insetsPt.bottom, { nonNullable: true }),
    insetLeftPt: new FormControl<number>(DEFAULT_CROP_CONFIG.insetsPt.left, { nonNullable: true }),
    cropScope: new FormControl<CropScope>(DEFAULT_CROP_CONFIG.scope, { nonNullable: true }),
    pageRange: new FormControl<string>(DEFAULT_CROP_CONFIG.pageRange, { nonNullable: true }),
    autoTrimPaddingPt: new FormControl<number>(DEFAULT_CROP_CONFIG.autoTrimPaddingPt, { nonNullable: true }),
    whiteThreshold: new FormControl<number>(DEFAULT_CROP_CONFIG.whiteThreshold, { nonNullable: true }),
    targetPaper: new FormControl<TargetPaperPreset>(DEFAULT_RESIZE_CONFIG.targetPaper, { nonNullable: true }),
    resizeOrientation: new FormControl<PaperOrientation>(DEFAULT_RESIZE_CONFIG.orientation, { nonNullable: true }),
    customWidthPt: new FormControl<number>(DEFAULT_RESIZE_CONFIG.customWidthPt ?? 595.28, { nonNullable: true }),
    customHeightPt: new FormControl<number>(DEFAULT_RESIZE_CONFIG.customHeightPt ?? 841.89, { nonNullable: true }),
    scaleMode: new FormControl<ResizeScaleMode>(DEFAULT_RESIZE_CONFIG.scaleMode, { nonNullable: true }),
    gutterMarginPt: new FormControl<number>(DEFAULT_RESIZE_CONFIG.gutterMarginPt, { nonNullable: true }),
    pagesPerSheet: new FormControl<2 | 4 | 6>(DEFAULT_NUP_CONFIG.pagesPerSheet, { nonNullable: true }),
    nupPaper: new FormControl<'a4' | 'letter'>(DEFAULT_NUP_CONFIG.targetPaper, { nonNullable: true }),
    sheetOrientation: new FormControl<PaperOrientation>(DEFAULT_NUP_CONFIG.sheetOrientation, { nonNullable: true }),
    outerMarginPt: new FormControl<number>(DEFAULT_NUP_CONFIG.outerMarginPt, { nonNullable: true }),
    cellGapPt: new FormControl<number>(DEFAULT_NUP_CONFIG.cellGapPt, { nonNullable: true }),
    drawCutGuides: new FormControl<boolean>(DEFAULT_NUP_CONFIG.drawCutGuides, { nonNullable: true }),
    readingDirection: new FormControl<'ltr' | 'rtl'>(DEFAULT_NUP_CONFIG.readingDirection, { nonNullable: true }),
  });
  private readonly values = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly mode = signal<CropBookletMode>('crop');

  // Document state
  readonly pdfBytes = signal<Uint8Array | null>(null);
  readonly pdfFileName = signal<string>('document.pdf');
  readonly pdfSizeBytes = signal<number>(0);
  readonly pageCount = signal<number>(0);
  readonly currentPage = signal<number>(1);
  readonly currentPageWidthPt = signal<number>(595);
  readonly currentPageHeightPt = signal<number>(842);
  readonly currentPageRotation = signal<number>(0);
  readonly previewAvailable = signal<boolean>(false);

  // Crop signals
  readonly unit = signal<MeasurementUnit>('pt');
  readonly insetTopPt = computed(() => this.values().insetTopPt);
  readonly insetRightPt = computed(() => this.values().insetRightPt);
  readonly insetBottomPt = computed(() => this.values().insetBottomPt);
  readonly insetLeftPt = computed(() => this.values().insetLeftPt);
  readonly cropScope = computed(() => this.values().cropScope);
  readonly pageRange = computed(() => this.values().pageRange);
  readonly autoTrimPaddingPt = computed(() => this.values().autoTrimPaddingPt);
  readonly whiteThreshold = computed(() => this.values().whiteThreshold);
  readonly largeFileWarning = signal(false);
  readonly isScanningWhitespace = signal<boolean>(false);
  private readonly lastExportSignature = signal<string | null>(null);

  // Resize signals
  readonly targetPaper = computed(() => this.values().targetPaper);
  readonly resizeOrientation = computed(() => this.values().resizeOrientation);
  readonly customWidthPt = computed(() => this.values().customWidthPt);
  readonly customHeightPt = computed(() => this.values().customHeightPt);
  readonly scaleMode = computed(() => this.values().scaleMode);
  readonly gutterMarginPt = computed(() => this.values().gutterMarginPt);

  // N-Up & Booklet signals
  readonly pagesPerSheet = computed(() => this.values().pagesPerSheet);
  readonly nupPaper = computed(() => this.values().nupPaper);
  readonly sheetOrientation = computed(() => this.values().sheetOrientation);
  readonly outerMarginPt = computed(() => this.values().outerMarginPt);
  readonly cellGapPt = computed(() => this.values().cellGapPt);
  readonly drawCutGuides = computed(() => this.values().drawCutGuides);
  readonly readingDirection = computed(() => this.values().readingDirection);

  // Processing & status signals
  readonly formattedInputSize = computed(() => formatFileSize(this.pdfSizeBytes()));

  readonly formattedOutputSize = computed(() => {
    const res = this.lastResult();
    return res?.success ? formatFileSize(res.fileSize) : '';
  });

  readonly displayInsets = computed<MarginInsetsPt>(() => {
    const u = this.unit();
    return {
      top: ptToUnit(this.insetTopPt(), u),
      right: ptToUnit(this.insetRightPt(), u),
      bottom: ptToUnit(this.insetBottomPt(), u),
      left: ptToUnit(this.insetLeftPt(), u),
    };
  });

  readonly cropOverlayPercent = computed(() => {
    const w = Math.max(1, this.currentPageWidthPt());
    const h = Math.max(1, this.currentPageHeightPt());
    const leftPct = Math.min(95, Math.max(0, (this.insetLeftPt() / w) * 100));
    const rightPct = Math.min(95, Math.max(0, (this.insetRightPt() / w) * 100));
    const topPct = Math.min(95, Math.max(0, (this.insetTopPt() / h) * 100));
    const bottomPct = Math.min(95, Math.max(0, (this.insetBottomPt() / h) * 100));
    return { topPct, rightPct, bottomPct, leftPct };
  });

  readonly hasInvalidCropInsets = computed<boolean>(() => {
    if (this.mode() !== 'crop') return false;
    const remW =
      this.currentPageWidthPt() - this.insetLeftPt() - this.insetRightPt();
    const remH =
      this.currentPageHeightPt() - this.insetTopPt() - this.insetBottomPt();
    return (
      this.insetTopPt() < 0 ||
      this.insetRightPt() < 0 ||
      this.insetBottomPt() < 0 ||
      this.insetLeftPt() < 0 ||
      remW < 10 ||
      remH < 10
    );
  });

  readonly hasInvalidCropRange = computed<boolean>(
    () =>
      this.mode() === 'crop' &&
      this.cropScope() === 'range' &&
      this.pageCount() > 0 &&
      parsePageRange(this.pageRange(), this.pageCount()).length === 0
  );

  readonly hasInvalidCustomSize = computed<boolean>(
    () =>
      this.mode() === 'resize' &&
      this.targetPaper() === 'custom' &&
      (!Number.isFinite(this.customWidthPt()) ||
        !Number.isFinite(this.customHeightPt()) ||
        this.customWidthPt() < 20 ||
        this.customHeightPt() < 20)
  );

  readonly hasAnyCropInset = computed<boolean>(
    () =>
      this.insetTopPt() > 0 ||
      this.insetRightPt() > 0 ||
      this.insetBottomPt() > 0 ||
      this.insetLeftPt() > 0
  );

  readonly bookletPreviewMap = computed<ImpositionSheetEntry[]>(() =>
    computeBookletImposition(this.pageCount(), this.readingDirection())
  );

  readonly nupPreviewMap = computed<ImpositionSheetEntry[]>(() =>
    computeNupImposition(
      this.pageCount(),
      this.pagesPerSheet(),
      this.readingDirection()
    )
  );

  readonly currentOptions = computed<PdfCropperBookletOptions>(() => ({
    mode: this.mode(),
    crop: {
      insetsPt: {
        top: this.insetTopPt(),
        right: this.insetRightPt(),
        bottom: this.insetBottomPt(),
        left: this.insetLeftPt(),
      },
      scope: this.cropScope(),
      currentPage: this.currentPage(),
      pageRange: this.pageRange(),
      autoTrimPaddingPt: this.autoTrimPaddingPt(),
      whiteThreshold: this.whiteThreshold(),
    },
    resize: {
      targetPaper: this.targetPaper(),
      orientation: this.resizeOrientation(),
      customWidthPt: this.customWidthPt(),
      customHeightPt: this.customHeightPt(),
      scaleMode: this.scaleMode(),
      gutterMarginPt: this.gutterMarginPt(),
    },
    nup: {
      pagesPerSheet: this.pagesPerSheet(),
      targetPaper: this.nupPaper(),
      sheetOrientation: this.sheetOrientation(),
      outerMarginPt: this.outerMarginPt(),
      cellGapPt: this.cellGapPt(),
      drawCutGuides: this.drawCutGuides(),
      readingDirection: this.readingDirection(),
    },
  }));

  private readonly currentExportSignature = computed<string>(() =>
    JSON.stringify({
      fileName: this.pdfFileName(),
      size: this.pdfSizeBytes(),
      pages: this.pageCount(),
      options: this.currentOptions(),
    })
  );

  readonly isResultStale = computed<boolean>(() =>
    Boolean(
      this.lastResult()?.success &&
        this.lastExportSignature() &&
        this.lastExportSignature() !== this.currentExportSignature()
    )
  );

  readonly canProcess = computed<boolean>(() => {
    if (!this.pdfBytes() || this.isProcessing()) return false;
    if (this.mode() === 'crop' && (this.hasInvalidCropInsets() || this.hasInvalidCropRange())) return false;
    if (this.mode() === 'resize' && this.hasInvalidCustomSize()) return false;
    return true;
  });

  setMode(nextMode: CropBookletMode): void {
    this.mode.set(nextMode);
    this.clearJob();
  }

  setUnit(nextUnit: MeasurementUnit): void {
    this.unit.set(nextUnit);
  }

  setPagesPerSheet(count: number | string): void {
    const n = Number(count);
    if (n === 2 || n === 4 || n === 6) {
      this.form.controls.pagesPerSheet.setValue(n);
    }
  }

  setInsetFromDisplay(side: keyof MarginInsetsPt, value: number | string): void {
    const num = Math.max(0, Number(value) || 0);
    const pt = Number(unitToPt(num, this.unit()).toFixed(3));
    this.assignInsetPt(side, pt);
  }

  nudgeCropInset(side: keyof MarginInsetsPt, deltaPt: number): void {
    const current = this.readInsetPt(side);
    this.assignInsetPt(side, Math.max(0, Number((current + deltaPt).toFixed(2))));
  }

  clearCropInsets(): void {
    this.form.controls.insetTopPt.setValue(0);
    this.form.controls.insetRightPt.setValue(0);
    this.form.controls.insetBottomPt.setValue(0);
    this.form.controls.insetLeftPt.setValue(0);
  }

  readInsetPt(side: keyof MarginInsetsPt): number {
    if (side === 'top') return this.insetTopPt();
    if (side === 'right') return this.insetRightPt();
    if (side === 'bottom') return this.insetBottomPt();
    return this.insetLeftPt();
  }

  assignInsetPt(side: keyof MarginInsetsPt, valuePt: number): void {
    if (side === 'top') this.form.controls.insetTopPt.setValue(valuePt);
    else if (side === 'right') this.form.controls.insetRightPt.setValue(valuePt);
    else if (side === 'bottom') this.form.controls.insetBottomPt.setValue(valuePt);
    else this.form.controls.insetLeftPt.setValue(valuePt);
  }

  async processDocument(): Promise<void> {
    const bytes = this.pdfBytes();
    if (!bytes || !this.canProcess()) return;
    const sig = this.currentExportSignature();
    await this.job.run<PdfCropperWorkerRequest>(
      () => new Worker(new URL('./worker', import.meta.url), { type: 'module' }),
      { type: 'process', pdfBytes: bytes, fileName: this.pdfFileName(), options: this.currentOptions() },
      'Starting local PDF transformation',
      'common.pdfWorkerUnavailable',
    );
    if (this.lastResult()?.success) {
      this.lastExportSignature.set(sig);
    } else {
      this.lastExportSignature.set(null);
    }
  }

  cancelProcess(): void {
    this.clearJob();
  }

  clearJob(): void {
    this.lastExportSignature.set(null);
    this.job.clear();
  }

  resetOptions(): void {
    this.lastExportSignature.set(null);
    this.form.reset();
    this.unit.set('pt');
  }
}
