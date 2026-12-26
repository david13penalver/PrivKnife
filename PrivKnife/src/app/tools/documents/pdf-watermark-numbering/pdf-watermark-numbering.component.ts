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
import { detectWatermarkImageMime } from './engine';
import { createSyntheticPdf } from './test-fixtures';
import type { AnchorPosition } from './types';
import { PdfWatermarkNumberingViewModel } from './view-model';

const ANCHOR_LABEL_KEYS: Record<AnchorPosition, string> = {
  'top-left': 'tools.pdfWatermarkNumbering.anchorTopLeft',
  'top-center': 'tools.pdfWatermarkNumbering.anchorTopCenter',
  'top-right': 'tools.pdfWatermarkNumbering.anchorTopRight',
  'middle-left': 'tools.pdfWatermarkNumbering.anchorMiddleLeft',
  center: 'tools.pdfWatermarkNumbering.anchorCenter',
  'middle-right': 'tools.pdfWatermarkNumbering.anchorMiddleRight',
  'bottom-left': 'tools.pdfWatermarkNumbering.anchorBottomLeft',
  'bottom-center': 'tools.pdfWatermarkNumbering.anchorBottomCenter',
  'bottom-right': 'tools.pdfWatermarkNumbering.anchorBottomRight',
};

@Component({
  selector: 'app-pdf-watermark-numbering',
  standalone: true,
  providers: [PdfWatermarkNumberingViewModel],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './pdf-watermark-numbering.component.html',
  styleUrl: './pdf-watermark-numbering.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfWatermarkNumberingComponent implements OnDestroy {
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

  readonly vm = inject(PdfWatermarkNumberingViewModel);

  private logoSelection = 0;

  ngOnDestroy(): void {
    this.selection++;
    this.logoSelection++;
    this.preview.clear();
    this.vm.clearJob();
    this.vm.pdfBytes.set(null);
    this.vm.pageVisualSizes.set([]);
    this.revokeLogoPreview();
    this.vm.resetOptions();
    const canvas = this.canvas;
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  anchorLabelKey(anchor: AnchorPosition): string {
    return ANCHOR_LABEL_KEYS[anchor];
  }

  formatKb(bytes: number): string {
    return (bytes / 1024).toFixed(1);
  }

  async onPdfDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      this.vm.errorMessage.set('tools.pdfWatermarkNumbering.errInvalidPdf');
      return;
    }

    await this.loadPdfBytes(file.arrayBuffer().then((buffer) => new Uint8Array(buffer)), file.name);
  }

  async loadSamplePdf(): Promise<void> {
    await this.loadPdfBytes(createSyntheticPdf(3), 'sample-agreement.pdf');
  }

  async onLogoImageDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);
    const isJpeg =
      file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);

    if (!isPng && !isJpeg) {
      this.vm.errorMessage.set('tools.pdfWatermarkNumbering.errInvalidImage');
      return;
    }

    const selection = ++this.logoSelection;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (selection !== this.logoSelection) return;

    const detectedMime = detectWatermarkImageMime(bytes);
    if (!detectedMime) {
      this.vm.errorMessage.set('tools.pdfWatermarkNumbering.errInvalidImage');
      return;
    }

    this.vm.errorMessage.set(null);
    this.vm.logoImageBytes.set(bytes);
    this.vm.logoMimeType.set(detectedMime);
    this.vm.logoFileName.set(file.name);
    this.vm.form.controls.watermarkKind.setValue('image');

    this.revokeLogoPreview();

    if (typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: detectedMime })
      );
      this.vm.logoPreviewUrl.set(url);
    }
  }

  removeLogo(): void {
    this.logoSelection++;
    this.revokeLogoPreview();
    this.vm.logoImageBytes.set(undefined);
    this.vm.logoMimeType.set(undefined);
    this.vm.logoFileName.set(null);
  }

  prevPage(): void {
    if (this.vm.currentPreviewPage() > 1) {
      this.vm.currentPreviewPage.update((p) => p - 1);
      void this.renderPreviewCanvas();
    }
  }

  nextPage(): void {
    if (this.vm.currentPreviewPage() < this.vm.totalPages()) {
      this.vm.currentPreviewPage.update((p) => p + 1);
      void this.renderPreviewCanvas();
    }
  }

  downloadResult(): void {
    const res = this.vm.lastResult();
    if (!res?.blob || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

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
    this.logoSelection++;
    this.preview.clear();
    this.vm.clearJob();
    this.revokeLogoPreview();

    this.vm.pdfBytes.set(null);
    this.vm.fileName.set('document.pdf');
    this.vm.documentLoaded.set(false);
    this.vm.totalPages.set(0);
    this.vm.pageVisualSizes.set([]);
    this.vm.currentPreviewPage.set(1);
    this.vm.resetOptions();
  }

  private async loadPdfBytes(input: Promise<Uint8Array>, name: string): Promise<void> {
    const selection = ++this.selection;
    this.isLoadingPdf = true;
    this.vm.clearJob();
    this.preview.clear();
    this.vm.pdfBytes.set(null);
    this.vm.documentLoaded.set(false);
    this.vm.totalPages.set(0);
    this.vm.pageVisualSizes.set([]);

    try {
      const bytes = await input;
      if (selection !== this.selection) return;
      const doc = await PDFDocument.load(new Uint8Array(bytes), {
        updateMetadata: false,
        ignoreEncryption: false,
      });
      if (selection !== this.selection) return;
      const count = doc.getPageCount();
      if (count <= 0) {
        this.vm.errorMessage.set('tools.pdfWatermarkNumbering.errZeroPages');
        return;
      }

      const visualSizes = doc.getPages().map((p) => {
        const crop = p.getCropBox();
        const rot = ((p.getRotation().angle % 360) + 360) % 360;
        return rot === 90 || rot === 270
          ? { width: crop.height, height: crop.width }
          : { width: crop.width, height: crop.height };
      });

      this.vm.pdfBytes.set(bytes);
      this.vm.fileName.set(name);
      this.vm.totalPages.set(count);
      this.vm.pageVisualSizes.set(visualSizes);
      this.vm.currentPreviewPage.set(1);
      this.vm.documentLoaded.set(true);
      this.cdr.detectChanges();
      this.isLoadingPdf = false;
      await this.renderPreviewCanvas();
    } catch (err: unknown) {
      if (selection !== this.selection) return;
      this.vm.documentLoaded.set(false);
      this.vm.pdfBytes.set(null);
      this.vm.pageVisualSizes.set([]);
      const isEncrypted =
        err instanceof EncryptedPDFError ||
        (err instanceof Error && /encrypted/i.test(err.message));
      this.vm.errorMessage.set(
        isEncrypted
          ? 'tools.pdfWatermarkNumbering.errEncryptedPdf'
          : 'tools.pdfWatermarkNumbering.errCorruptPdf'
      );
    } finally {
      if (selection === this.selection) {
        this.isLoadingPdf = false;
      }
    }
  }

  private async renderPreviewCanvas(): Promise<void> {
    if (typeof document === 'undefined') return;
    const canvas = this.canvas;
    const bytes = this.vm.pdfBytes();
    if (!canvas || !bytes) return;

    try {
      await this.preview.draw(bytes, this.vm.currentPreviewPage(), canvas,
        (width) => Math.min(1.4, 420 / Math.max(1, width)));
    } catch {
      // The CSS preview remains available if a page cannot be rendered.
    }
  }

  private revokeLogoPreview(): void {
    const url = this.vm.logoPreviewUrl();
    if (url) URL.revokeObjectURL(url);
    this.vm.logoPreviewUrl.set(null);
  }
}
