import { Injectable, computed, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { map } from 'rxjs';
import { PdfExportJob } from '../../../core/pdf/pdf-export-job';
import {
  computeTiledPositions,
  formatStampLabel,
  isPageRangeSyntaxValid,
  mirrorAnchorForFacingPage,
  parsePageRange,
  sanitizeWinAnsiText,
} from './engine';
import { DEFAULT_WATERMARK_OPTIONS } from './test-fixtures';
import type { PdfWatermarkNumberingOptions, PdfWatermarkWorkerRequest, PdfWatermarkNumberingResult, AnchorPosition, NumberingAnchor, PdfStandardFontChoice } from './types';

export const ANCHOR_GRID: AnchorPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

export const NUMBERING_ANCHORS: NumberingAnchor[] = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

export function toCssFontFamily(choice: PdfStandardFontChoice): string {
  switch (choice) {
    case 'times':
      return "'Times New Roman', Times, Georgia, serif";
    case 'courier':
      return "'Courier New', Courier, monospace";
    case 'helvetica':
    default:
      return "'Helvetica Neue', Helvetica, Arial, sans-serif";
  }
}

@Injectable()
export class PdfWatermarkNumberingViewModel {
  private readonly job = new PdfExportJob<PdfWatermarkNumberingResult>();
  readonly isProcessing = this.job.busy.asReadonly();
  readonly progressPercent = this.job.percent.asReadonly();
  readonly progressStage = this.job.stage.asReadonly();
  readonly errorMessage = this.job.error;
  readonly lastResult = this.job.result;

  readonly form = new FormGroup({
    pageRange: new FormControl<string>(DEFAULT_WATERMARK_OPTIONS.pageRange, { nonNullable: true }),
    watermarkEnabled: new FormControl<boolean>(DEFAULT_WATERMARK_OPTIONS.watermark.enabled, { nonNullable: true }),
    watermarkKind: new FormControl<'text' | 'image'>(DEFAULT_WATERMARK_OPTIONS.watermark.kind, { nonNullable: true }),
    watermarkText: new FormControl<string>(DEFAULT_WATERMARK_OPTIONS.watermark.text, { nonNullable: true }),
    watermarkFontFamily: new FormControl<PdfStandardFontChoice>(DEFAULT_WATERMARK_OPTIONS.watermark.fontFamily, { nonNullable: true }),
    watermarkFontSizePt: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.watermark.fontSizePt, { nonNullable: true }),
    watermarkColorHex: new FormControl<string>(DEFAULT_WATERMARK_OPTIONS.watermark.colorHex, { nonNullable: true }),
    watermarkOpacity: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.watermark.opacity, { nonNullable: true }),
    watermarkRotationDeg: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.watermark.rotationDeg, { nonNullable: true }),
    watermarkLayout: new FormControl<'single' | 'tiled'>(DEFAULT_WATERMARK_OPTIONS.watermark.layout, { nonNullable: true }),
    watermarkAnchor: new FormControl<AnchorPosition>(DEFAULT_WATERMARK_OPTIONS.watermark.anchor, { nonNullable: true }),
    watermarkTileGapPt: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.watermark.tileGapPt, { nonNullable: true }),
    watermarkLayer: new FormControl<'over' | 'under'>(DEFAULT_WATERMARK_OPTIONS.watermark.layer, { nonNullable: true }),
    watermarkMarginPt: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.watermark.marginPt, { nonNullable: true }),
    logoScalePercent: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.watermark.imageScalePercent, { nonNullable: true }),
    numberingEnabled: new FormControl<boolean>(DEFAULT_WATERMARK_OPTIONS.numbering.enabled, { nonNullable: true }),
    numberingMode: new FormControl<'page_numbers' | 'bates'>(DEFAULT_WATERMARK_OPTIONS.numbering.mode, { nonNullable: true }),
    numberingTemplate: new FormControl<string>(DEFAULT_WATERMARK_OPTIONS.numbering.template, { nonNullable: true }),
    numberingAnchor: new FormControl<NumberingAnchor>(DEFAULT_WATERMARK_OPTIONS.numbering.anchor, { nonNullable: true }),
    startNumber: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.numbering.startNumber, { nonNullable: true }),
    skipFirstPages: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.numbering.skipFirstPages, { nonNullable: true }),
    mirrorFacingPages: new FormControl<boolean>(DEFAULT_WATERMARK_OPTIONS.numbering.mirrorFacingPages, { nonNullable: true }),
    numberingFontFamily: new FormControl<PdfStandardFontChoice>(DEFAULT_WATERMARK_OPTIONS.numbering.fontFamily, { nonNullable: true }),
    numberingFontSizePt: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.numbering.fontSizePt, { nonNullable: true }),
    numberingColorHex: new FormControl<string>(DEFAULT_WATERMARK_OPTIONS.numbering.colorHex, { nonNullable: true }),
    numberingMarginPt: new FormControl<number>(DEFAULT_WATERMARK_OPTIONS.numbering.marginPt, { nonNullable: true }),
    opaqueBackdrop: new FormControl<boolean>(DEFAULT_WATERMARK_OPTIONS.numbering.opaqueBackdrop, { nonNullable: true }),
  });
  private readonly values = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly anchorGrid = ANCHOR_GRID;
  readonly numberingAnchors = NUMBERING_ANCHORS;

  // Document signals
  readonly pdfBytes = signal<Uint8Array | null>(null);
  readonly fileName = signal<string>('document.pdf');
  readonly documentLoaded = signal<boolean>(false);
  readonly totalPages = signal<number>(0);
  readonly currentPreviewPage = signal<number>(1);
  readonly pageVisualSizes = signal<Array<{ width: number; height: number }>>([]);
  readonly pageRange = computed(() => this.values().pageRange);
  private readonly lastExportSignature = signal<string | null>(null);

  // Watermark signals
  readonly activeTab = signal<'watermark' | 'numbering'>('watermark');
  readonly watermarkEnabled = computed(() => this.values().watermarkEnabled);
  readonly watermarkKind = computed(() => this.values().watermarkKind);
  readonly watermarkText = computed(() => this.values().watermarkText);
  readonly watermarkFontFamily = computed(() => this.values().watermarkFontFamily);
  readonly watermarkFontSizePt = computed(() => this.values().watermarkFontSizePt);
  readonly watermarkColorHex = computed(() => this.values().watermarkColorHex);
  readonly watermarkOpacity = computed(() => this.values().watermarkOpacity);
  readonly watermarkRotationDeg = computed(() => this.values().watermarkRotationDeg);
  readonly watermarkLayout = computed(() => this.values().watermarkLayout);
  readonly watermarkAnchor = computed(() => this.values().watermarkAnchor);
  readonly watermarkTileGapPt = computed(() => this.values().watermarkTileGapPt);
  readonly watermarkLayer = computed(() => this.values().watermarkLayer);
  readonly watermarkMarginPt = computed(() => this.values().watermarkMarginPt);
  readonly logoImageBytes = signal<Uint8Array | undefined>(undefined);
  readonly logoMimeType = signal<'image/png' | 'image/jpeg' | undefined>(undefined);
  readonly logoFileName = signal<string | null>(null);
  readonly logoPreviewUrl = signal<string | null>(null);
  readonly logoScalePercent = computed(() => this.values().logoScalePercent);

  // Numbering & Bates signals
  readonly numberingEnabled = computed(() => this.values().numberingEnabled);
  readonly numberingMode = computed(() => this.values().numberingMode);
  readonly numberingTemplate = computed(() => this.values().numberingTemplate);
  readonly numberingAnchor = computed(() => this.values().numberingAnchor);
  readonly startNumber = computed(() => this.values().startNumber);
  readonly skipFirstPages = computed(() => this.values().skipFirstPages);
  readonly mirrorFacingPages = computed(() => this.values().mirrorFacingPages);
  readonly numberingFontFamily = computed(() => this.values().numberingFontFamily);
  readonly numberingFontSizePt = computed(() => this.values().numberingFontSizePt);
  readonly numberingColorHex = computed(() => this.values().numberingColorHex);
  readonly numberingMarginPt = computed(() => this.values().numberingMarginPt);
  readonly opaqueBackdrop = computed(() => this.values().opaqueBackdrop);

  // Processing & output state
  readonly currentOptions = computed<PdfWatermarkNumberingOptions>(() => ({
    pageRange: this.pageRange(),
    watermark: {
      enabled: this.watermarkEnabled(),
      kind: this.watermarkKind(),
      text: this.watermarkText(),
      fontFamily: this.watermarkFontFamily(),
      fontSizePt: this.watermarkFontSizePt(),
      colorHex: this.watermarkColorHex(),
      opacity: this.watermarkOpacity(),
      rotationDeg: this.watermarkRotationDeg(),
      layout: this.watermarkLayout(),
      anchor: this.watermarkAnchor(),
      tileGapPt: this.watermarkTileGapPt(),
      layer: this.watermarkLayer(),
      imageBytes: this.logoImageBytes(),
      imageMimeType: this.logoMimeType(),
      imageScalePercent: this.logoScalePercent(),
      marginPt: this.watermarkMarginPt(),
    },
    numbering: {
      enabled: this.numberingEnabled(),
      mode: this.numberingMode(),
      template: this.numberingTemplate(),
      anchor: this.numberingAnchor(),
      startNumber: this.startNumber(),
      skipFirstPages: this.skipFirstPages(),
      mirrorFacingPages: this.mirrorFacingPages(),
      fontFamily: this.numberingFontFamily(),
      fontSizePt: this.numberingFontSizePt(),
      colorHex: this.numberingColorHex(),
      marginPt: this.numberingMarginPt(),
      opaqueBackdrop: this.opaqueBackdrop(),
    },
  }));

  readonly previewPageSize = computed<{ width: number; height: number }>(
    () => this.pageVisualSizes()[this.currentPreviewPage() - 1] ?? { width: 595.28, height: 841.89 }
  );

  readonly previewAspectRatio = computed<string>(() => {
    const size = this.previewPageSize();
    return `${size.width} / ${size.height}`;
  });

  readonly previewWatermarkFontFamilyCss = computed<string>(() =>
    toCssFontFamily(this.watermarkFontFamily())
  );

  readonly previewNumberingFontFamilyCss = computed<string>(() =>
    toCssFontFamily(this.numberingFontFamily())
  );

  readonly previewWatermarkFontSizeCqw = computed<string>(
    () => `${(this.watermarkFontSizePt() / Math.max(1, this.previewPageSize().width)) * 100}cqw`
  );

  readonly previewNumberingFontSizeCqw = computed<string>(
    () => `${(this.numberingFontSizePt() / Math.max(1, this.previewPageSize().width)) * 100}cqw`
  );

  readonly previewWatermarkMarginXPct = computed<number>(
    () => Math.min(40, (this.watermarkMarginPt() / Math.max(1, this.previewPageSize().width)) * 100)
  );

  readonly previewWatermarkMarginYPct = computed<number>(
    () => Math.min(40, (this.watermarkMarginPt() / Math.max(1, this.previewPageSize().height)) * 100)
  );

  readonly previewNumberingMarginXPct = computed<number>(
    () => Math.min(40, (this.numberingMarginPt() / Math.max(1, this.previewPageSize().width)) * 100)
  );

  readonly previewNumberingMarginYPct = computed<number>(
    () => Math.min(40, (this.numberingMarginPt() / Math.max(1, this.previewPageSize().height)) * 100)
  );

  readonly previewTiledPositions = computed<Array<{ leftPct: number; topPct: number }>>(() => {
    if (!this.watermarkEnabled() || this.watermarkLayout() !== 'tiled') {
      return [];
    }
    const size = this.previewPageSize();
    const centers = computeTiledPositions(
      { x: 0, y: 0, width: size.width, height: size.height },
      this.watermarkTileGapPt()
    );
    return centers.map((pt) => ({
      leftPct: (pt.centerX / Math.max(1, size.width)) * 100,
      topPct: ((size.height - pt.centerY) / Math.max(1, size.height)) * 100,
    }));
  });

  readonly previewRangeValid = computed<boolean>(() => {
    const total = this.totalPages();
    if (total <= 0) return isPageRangeSyntaxValid(this.pageRange());
    return parsePageRange(this.pageRange(), total).valid;
  });

  readonly watermarkNeedsText = computed<boolean>(
    () => this.watermarkEnabled() && this.watermarkKind() === 'text' && !this.watermarkText().trim()
  );

  readonly watermarkNeedsImage = computed<boolean>(
    () => this.watermarkEnabled() && this.watermarkKind() === 'image' && !this.logoImageBytes()
  );

  readonly numberingNeedsTemplate = computed<boolean>(
    () => this.numberingEnabled() && !this.numberingTemplate().trim()
  );

  readonly previewWinAnsiSubstitutions = computed<number>(() => {
    let count = 0;
    if (this.watermarkEnabled() && this.watermarkKind() === 'text') {
      count += sanitizeWinAnsiText(this.watermarkText()).replacedCount;
    }
    if (this.numberingEnabled()) {
      const sample = this.previewNumberingLabel() || this.numberingTemplate();
      count += sanitizeWinAnsiText(sample).replacedCount;
    }
    return count;
  });

  readonly currentExportSignature = computed<string>(() =>
    JSON.stringify({
      fileName: this.fileName(),
      totalPages: this.totalPages(),
      logoFileName: this.logoFileName(),
      logoLen: this.logoImageBytes()?.byteLength ?? 0,
      form: this.values(),
    })
  );

  readonly isResultStale = computed<boolean>(() =>
    Boolean(
      this.lastResult()?.success &&
        this.lastExportSignature() &&
        this.lastExportSignature() !== this.currentExportSignature()
    )
  );

  readonly isPreviewPageInTargetRange = computed<boolean>(() => {
    const total = this.totalPages();
    if (total <= 0) return true;
    const parsed = parsePageRange(this.pageRange(), total);
    return parsed.valid && parsed.pages.includes(this.currentPreviewPage());
  });

  readonly previewNumberingLabel = computed<string>(() => {
    if (!this.numberingEnabled()) return '';
    const total = Math.max(1, this.totalPages() || 1);
    const cur = this.currentPreviewPage();
    if (cur <= this.skipFirstPages()) return '';

    const parsed = parsePageRange(this.pageRange(), total);
    if (!parsed.valid || !parsed.pages.includes(cur)) return '';

    const stampedPages = parsed.pages.filter((p) => p > this.skipFirstPages());
    const seqIdx = stampedPages.indexOf(cur);
    if (seqIdx < 0) return '';

    return formatStampLabel(
      this.numberingTemplate(),
      seqIdx,
      this.startNumber(),
      total
    );
  });

  readonly effectivePreviewNumberingAnchor = computed<NumberingAnchor>(() =>
    mirrorAnchorForFacingPage(
      this.numberingAnchor(),
      this.currentPreviewPage(),
      this.mirrorFacingPages()
    )
  );

  readonly canExport = computed<boolean>(
    () =>
      this.documentLoaded() &&
      !this.isProcessing() &&
      (this.watermarkEnabled() || this.numberingEnabled()) &&
      this.previewRangeValid() &&
      !this.watermarkNeedsText() &&
      !this.watermarkNeedsImage() &&
      !this.numberingNeedsTemplate()
  );

  setActiveTab(tab: 'watermark' | 'numbering'): void {
    this.activeTab.set(tab);
  }

  setPageRange(range: string): void {
    this.form.controls.pageRange.setValue(range);
    this.errorMessage.set(null);
  }

  setWatermarkEnabled(enabled: boolean): void {
    this.form.controls.watermarkEnabled.setValue(enabled);
  }

  setWatermarkKind(kind: 'text' | 'image'): void {
    this.form.controls.watermarkKind.setValue(kind);
  }

  setWatermarkFontFamily(font: PdfStandardFontChoice): void {
    this.form.controls.watermarkFontFamily.setValue(font);
  }

  setWatermarkFontSize(size: number): void {
    const val = Math.min(200, Math.max(6, Math.round(Number(size) || 6)));
    this.form.controls.watermarkFontSizePt.setValue(val);
  }

  setWatermarkColorHex(hex: string): void {
    this.form.controls.watermarkColorHex.setValue(hex);
  }

  setWatermarkOpacity(opacity: number): void {
    const num = Number(opacity);
    const clamped = Math.min(1, Math.max(0.05, Math.round((Number.isFinite(num) ? num : 0.2) * 100) / 100));
    this.form.controls.watermarkOpacity.setValue(clamped);
  }

  setWatermarkRotation(deg: number): void {
    const clamped = Math.min(180, Math.max(-180, Math.round(Number(deg) || 0)));
    this.form.controls.watermarkRotationDeg.setValue(clamped);
  }

  setWatermarkLayout(layout: 'single' | 'tiled'): void {
    this.form.controls.watermarkLayout.setValue(layout);
  }

  setWatermarkAnchor(anchor: AnchorPosition): void {
    this.form.controls.watermarkAnchor.setValue(anchor);
  }

  setWatermarkTileGap(gap: number): void {
    const clamped = Math.min(1000, Math.max(40, Math.round(Number(gap) || 160)));
    this.form.controls.watermarkTileGapPt.setValue(clamped);
  }

  setWatermarkLayer(layer: 'over' | 'under'): void {
    this.form.controls.watermarkLayer.setValue(layer);
  }

  setWatermarkMarginPt(pt: number): void {
    const parsed = Number(pt);
    const clamped = Math.min(300, Math.max(0, Math.round(Number.isFinite(parsed) ? parsed : 36)));
    this.form.controls.watermarkMarginPt.setValue(clamped);
  }

  setLogoScalePercent(pct: number): void {
    const clamped = Math.min(100, Math.max(5, Math.round(Number(pct) || 30)));
    this.form.controls.logoScalePercent.setValue(clamped);
  }

  setNumberingEnabled(enabled: boolean): void {
    this.form.controls.numberingEnabled.setValue(enabled);
  }

  applyPageNumberPreset(): void {
    this.form.controls.numberingMode.setValue('page_numbers');
    this.form.controls.numberingTemplate.setValue('Page {n} of {total}');
    this.form.controls.startNumber.setValue(1);
  }

  applyBatesPreset(): void {
    this.form.controls.numberingMode.setValue('bates');
    this.form.controls.numberingTemplate.setValue('CASE-2026-{bates:6}');
    this.form.controls.startNumber.setValue(1);
    this.form.controls.opaqueBackdrop.setValue(true);
  }

  setNumberingAnchor(anchor: NumberingAnchor): void {
    this.form.controls.numberingAnchor.setValue(anchor);
  }

  setStartNumber(n: number): void {
    const parsed = Number(n);
    this.form.controls.startNumber.setValue(Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 1);
  }

  setSkipFirstPages(n: number): void {
    const parsed = Number(n);
    this.form.controls.skipFirstPages.setValue(Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0);
  }

  setNumberingMarginPt(pt: number): void {
    const parsed = Number(pt);
    const clamped = Math.min(300, Math.max(0, Math.round(Number.isFinite(parsed) ? parsed : 24)));
    this.form.controls.numberingMarginPt.setValue(clamped);
  }

  setMirrorFacingPages(enabled: boolean): void {
    this.form.controls.mirrorFacingPages.setValue(enabled);
  }

  setNumberingFontFamily(font: PdfStandardFontChoice): void {
    this.form.controls.numberingFontFamily.setValue(font);
  }

  setNumberingFontSize(size: number): void {
    const clamped = Math.min(72, Math.max(6, Math.round(Number(size) || 10)));
    this.form.controls.numberingFontSizePt.setValue(clamped);
  }

  setNumberingColorHex(hex: string): void {
    this.form.controls.numberingColorHex.setValue(hex);
  }

  setOpaqueBackdrop(enabled: boolean): void {
    this.form.controls.opaqueBackdrop.setValue(enabled);
  }

  async applyAndExport(): Promise<void> {
    const bytes = this.pdfBytes();
    if (!bytes || this.isProcessing()) return;
    if (!this.watermarkEnabled() && !this.numberingEnabled()) {
      this.errorMessage.set('tools.pdfWatermarkNumbering.errNoEffect');
      return;
    }
    const sig = this.currentExportSignature();
    await this.job.run<PdfWatermarkWorkerRequest>(
      () => new Worker(new URL('./worker', import.meta.url), { type: 'module' }),
      { type: 'stamp', pdfBytes: bytes, fileName: this.fileName(), options: this.currentOptions() },
      'Starting stamping pass',
      'common.pdfWorkerUnavailable',
    );
    if (this.lastResult()?.success) {
      this.lastExportSignature.set(sig);
    } else {
      this.lastExportSignature.set(null);
    }
  }

  cancelExport(): void {
    this.clearJob();
  }

  clearJob(): void {
    this.lastExportSignature.set(null);
    this.job.clear();
  }

  resetOptions(): void {
    this.lastExportSignature.set(null);
    this.form.reset();
    this.logoImageBytes.set(undefined);
    this.logoMimeType.set(undefined);
    this.logoFileName.set(null);
    this.logoPreviewUrl.set(null);
  }
}
