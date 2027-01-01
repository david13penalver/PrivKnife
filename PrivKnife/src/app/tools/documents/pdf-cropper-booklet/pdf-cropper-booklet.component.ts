import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { EncryptedPDFError, PDFDocument } from 'pdf-lib';
import { Card, Dropzone, ProgressBar } from '../../../components';
import { TranslatePipe } from '../../../core/i18n';
import { PdfPreview } from '../../../core/pdf/pdf-preview';
import { detectWhitespaceMarginsFromRgba, normalizeRotationDeg } from './engine';
import { createSyntheticPdf } from './test-fixtures';
import { PdfCropperBookletViewModel } from './view-model';
import type { MarginInsetsPt } from './types';

const LARGE_FILE_THRESHOLD_BYTES = 100 * 1024 * 1024;

@Component({
  selector: 'app-pdf-cropper-booklet',
  standalone: true,
  providers: [PdfCropperBookletViewModel],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './pdf-cropper-booklet.component.html',
  styleUrl: './pdf-cropper-booklet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfCropperBookletComponent implements OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private canvas?: HTMLCanvasElement;
  private readonly preview = new PdfPreview();
  private selection = 0;
  private isLoadingPdf = false;

  @ViewChild('previewCanvas')
  set previewCanvasRef(ref: ElementRef<HTMLCanvasElement> | undefined) {
    const next = ref?.nativeElement;
    if (next === this.canvas) return;
    this.canvas = next;
    if (this.canvas && !this.isLoadingPdf) void this.renderPreviewCanvas();
  }

  readonly vm = inject(PdfCropperBookletViewModel);

  private pageVisualSizes: Array<{ width: number; height: number; rotation: number }> = [];
  private dragState: {
    active: boolean;
    handle: keyof MarginInsetsPt;
    startClientX: number;
    startClientY: number;
    startInsetPt: number;
    scaleX: number;
    scaleY: number;
  } | null = null;

  ngOnDestroy(): void {
    this.selection++;
    this.preview.clear();
    this.vm.clearJob();
    this.vm.pdfBytes.set(null);
    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
    }
  }

  formatImpositionPages(pages: Array<number | null>, blankLabel: string): string {
    return `[${pages.map((p) => (p === null ? blankLabel : String(p))).join(' | ')}]`;
  }

  onHandlePointerDown(side: keyof MarginInsetsPt, event: PointerEvent): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const target = event.currentTarget as HTMLElement | null;
    if (target && typeof target.setPointerCapture === 'function') {
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Ignore in synthetic environments
      }
    }

    this.dragState = {
      active: true,
      handle: side,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startInsetPt: this.vm.readInsetPt(side),
      scaleX: this.vm.currentPageWidthPt() / rect.width,
      scaleY: this.vm.currentPageHeightPt() / rect.height,
    };
  }

  onHandlePointerMove(event: PointerEvent): void {
    if (!this.dragState?.active) return;
    const dx = event.clientX - this.dragState.startClientX;
    const dy = event.clientY - this.dragState.startClientY;

    let deltaPt = 0;
    if (this.dragState.handle === 'left') deltaPt = dx * this.dragState.scaleX;
    else if (this.dragState.handle === 'right') deltaPt = -dx * this.dragState.scaleX;
    else if (this.dragState.handle === 'top') deltaPt = dy * this.dragState.scaleY;
    else if (this.dragState.handle === 'bottom') deltaPt = -dy * this.dragState.scaleY;

    const maxInset =
      this.dragState.handle === 'left' || this.dragState.handle === 'right'
        ? this.vm.currentPageWidthPt() - 12
        : this.vm.currentPageHeightPt() - 12;

    const next = Math.min(
      Math.max(0, maxInset),
      Math.max(0, Number((this.dragState.startInsetPt + deltaPt).toFixed(1)))
    );
    this.vm.assignInsetPt(this.dragState.handle, next);
  }

  onHandlePointerUp(): void {
    this.dragState = null;
  }

  onOverlayKeydown(side: keyof MarginInsetsPt, event: KeyboardEvent): void {
    const step = event.shiftKey ? 10 : 1;
    let delta = 0;
    if (
      (side === 'top' && event.key === 'ArrowDown') ||
      (side === 'bottom' && event.key === 'ArrowUp') ||
      (side === 'left' && event.key === 'ArrowRight') ||
      (side === 'right' && event.key === 'ArrowLeft')
    ) {
      delta = step;
    } else if (
      (side === 'top' && event.key === 'ArrowUp') ||
      (side === 'bottom' && event.key === 'ArrowDown') ||
      (side === 'left' && event.key === 'ArrowLeft') ||
      (side === 'right' && event.key === 'ArrowRight')
    ) {
      delta = -step;
    }
    if (delta !== 0) {
      event.preventDefault();
      this.vm.nudgeCropInset(side, delta);
    }
  }

  async selectPreviewPage(pageNum: number): Promise<void> {
    const clamped = Math.min(Math.max(1, pageNum), Math.max(1, this.vm.pageCount()));
    this.vm.currentPage.set(clamped);
    this.syncCurrentPageDimensions(clamped);
    await this.renderPreviewCanvas();
  }

  async onFileDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      this.vm.largeFileWarning.set(false);
      this.vm.errorMessage.set('tools.pdfCropperBooklet.errInvalidPdf');
      return;
    }

    const selection = ++this.selection;
    this.isLoadingPdf = true;
    this.vm.clearJob();
    this.preview.clear();
    this.vm.pdfBytes.set(null);
    this.vm.previewAvailable.set(false);
    this.vm.isScanningWhitespace.set(false);
    this.vm.pageCount.set(0);
    this.vm.largeFileWarning.set(file.size > LARGE_FILE_THRESHOLD_BYTES);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(new Uint8Array(bytes), {
        updateMetadata: false,
      });
      if (selection !== this.selection) return;
      const count = doc.getPageCount();
      if (count <= 0) {
        this.vm.largeFileWarning.set(false);
        this.vm.errorMessage.set('tools.pdfCropperBooklet.errZeroPages');
        return;
      }

      this.pageVisualSizes = doc.getPages().map((p) => {
        const box = p.getCropBox();
        const rot = normalizeRotationDeg(p.getRotation().angle);
        const swap = rot === 90 || rot === 270;
        return {
          width: swap ? box.height : box.width,
          height: swap ? box.width : box.height,
          rotation: rot,
        };
      });

      this.vm.pdfBytes.set(bytes);
      this.vm.pdfFileName.set(file.name);
      this.vm.pdfSizeBytes.set(file.size || bytes.byteLength);
      this.vm.pageCount.set(count);
      this.vm.currentPage.set(1);
      this.syncCurrentPageDimensions(1);
      this.cdr.detectChanges();
      this.isLoadingPdf = false;
      await this.renderPreviewCanvas();
    } catch (err: unknown) {
      if (selection !== this.selection) return;
      this.vm.pdfBytes.set(null);
      this.vm.pageCount.set(0);
      this.vm.largeFileWarning.set(false);
      this.pageVisualSizes = [];
      const isEncrypted =
        err instanceof EncryptedPDFError ||
        (err instanceof Error && /encrypt/i.test(err.message));
      this.vm.errorMessage.set(
        isEncrypted
          ? 'tools.pdfCropperBooklet.errEncryptedPdf'
          : 'tools.pdfCropperBooklet.errCorruptPdf'
      );
    } finally {
      if (selection === this.selection) {
        this.isLoadingPdf = false;
      }
    }
  }

  async loadSamplePdf(): Promise<void> {
    const bytes = await createSyntheticPdf(6, { width: 595, height: 842 });
    const sample = new File([bytes.buffer as ArrayBuffer], 'sample-manuscript.pdf', {
      type: 'application/pdf',
    });
    await this.onFileDropped([sample]);
  }

  async autoTrimWhitespace(): Promise<void> {
    const bytes = this.vm.pdfBytes();
    if (!bytes) return;
    this.vm.isScanningWhitespace.set(true);
    this.vm.errorMessage.set(null);

    try {
      const offscreen = document.createElement('canvas');
      const ctx = offscreen.getContext('2d');
      if (!ctx) {
        this.vm.errorMessage.set('tools.pdfCropperBooklet.errCanvasUnavailable');
        return;
      }

      if (!await this.preview.draw(bytes, this.vm.currentPage(), offscreen, () => 1)) return;
      if (bytes !== this.vm.pdfBytes()) return;

      const imgData = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
      const scan = detectWhitespaceMarginsFromRgba(
        imgData.data,
        offscreen.width,
        offscreen.height,
        {
          paddingPt: this.vm.autoTrimPaddingPt(),
          whiteThreshold: this.vm.whiteThreshold(),
          scale: 1.0,
        }
      );

      offscreen.width = 0;
      offscreen.height = 0;

      if (scan.isBlank) {
        this.vm.errorMessage.set('tools.pdfCropperBooklet.errBlankPage');
        return;
      }

      this.vm.form.controls.insetTopPt.setValue(scan.insetsPt.top);
      this.vm.form.controls.insetRightPt.setValue(scan.insetsPt.right);
      this.vm.form.controls.insetBottomPt.setValue(scan.insetsPt.bottom);
      this.vm.form.controls.insetLeftPt.setValue(scan.insetsPt.left);
    } catch {
      if (bytes === this.vm.pdfBytes()) {
        this.vm.errorMessage.set('tools.pdfCropperBooklet.errAutoTrimFailed');
      }
    } finally {
      if (bytes === this.vm.pdfBytes()) this.vm.isScanningWhitespace.set(false);
    }
  }

  downloadResult(): void {
    const res = this.vm.lastResult();
    if (!res?.success || !res.blob) return;

    const url = URL.createObjectURL(res.blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
  }

  reset(): void {
    this.selection++;
    this.preview.clear();
    this.vm.clearJob();

    this.vm.pdfBytes.set(null);
    this.vm.pdfFileName.set('document.pdf');
    this.vm.pdfSizeBytes.set(0);
    this.vm.pageCount.set(0);
    this.vm.currentPage.set(1);
    this.vm.currentPageWidthPt.set(595);
    this.vm.currentPageHeightPt.set(842);
    this.vm.currentPageRotation.set(0);
    this.pageVisualSizes = [];
    this.vm.previewAvailable.set(false);
    this.vm.isScanningWhitespace.set(false);

    this.vm.largeFileWarning.set(false);
    this.vm.resetOptions();
  }

  private syncCurrentPageDimensions(pageNum: number): void {
    const info = this.pageVisualSizes[pageNum - 1];
    if (!info) return;
    this.vm.currentPageWidthPt.set(info.width);
    this.vm.currentPageHeightPt.set(info.height);
    this.vm.currentPageRotation.set(info.rotation);
  }

  private async renderPreviewCanvas(): Promise<void> {
    const bytes = this.vm.pdfBytes();
    const canvas = this.canvas;
    if (!bytes || !canvas) return;
    try {
      const drawn = await this.preview.draw(bytes, this.vm.currentPage(), canvas,
        (width) => Math.min(1.5, 420 / Math.max(1, width)));
      if (drawn) this.vm.previewAvailable.set(true);
    } catch {
      if (bytes === this.vm.pdfBytes()) this.vm.previewAvailable.set(false);
    }
  }

}
