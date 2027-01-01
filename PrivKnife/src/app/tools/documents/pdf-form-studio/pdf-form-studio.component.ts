import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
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
  compileFormPdf,
  ensureUniqueFieldName,
  inspectPdfForm,
  parseFormSnapshot,
  pdfWidgetRectToPercent,
  serializeFormSnapshot,
} from './engine';
import { createSampleAcroFormPdf } from './test-fixtures';
import {
  FormFontFamily,
  FormStudioMode,
  PdfFieldKind,
  PdfFormFieldModel,
  PdfFormInspection,
  PdfFormStudioResult,
  PdfFormWorkerRequest,
  PdfFormWorkerResponse,
} from './types';

const LARGE_FILE_THRESHOLD_BYTES = 100 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

type PdfJsDocProxyLike = {
  destroy?: () => Promise<void> | void;
  getPage?: (n: number) => Promise<any>;
};

@Component({
  selector: 'app-pdf-form-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './pdf-form-studio.component.html',
  styleUrl: './pdf-form-studio.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfFormStudioComponent implements OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly i18n = inject(I18nService);

  @ViewChild('pageCanvas') pageCanvasRef?: ElementRef<HTMLCanvasElement>;

  readonly mode = signal<FormStudioMode>('fill');
  readonly activeCreateKind = signal<PdfFieldKind>('text');

  readonly pdfBytes = signal<Uint8Array | null>(null);
  readonly pdfFileName = signal<string>('document.pdf');
  readonly pdfSizeBytes = signal<number>(0);
  readonly pageCount = signal<number>(0);
  readonly currentPage = signal<number>(1);
  readonly pageSizes = signal<Array<{ width: number; height: number }>>([]);
  readonly hasXfa = signal<boolean>(false);
  readonly previewAvailable = signal<boolean>(false);

  readonly fields = signal<PdfFormFieldModel[]>([]);
  readonly searchQuery = signal<string>('');
  readonly flattenOutput = signal<boolean>(false);
  readonly fontFamily = signal<FormFontFamily>('helvetica');

  readonly isProcessing = signal<boolean>(false);
  readonly progressPercent = signal<number>(0);
  readonly progressStage = signal<string>('');
  readonly errorMessage = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly warningMessages = signal<string[]>([]);
  readonly largeFileWarning = signal<boolean>(false);
  readonly lastResult = signal<PdfFormStudioResult | null>(null);
  readonly lastCompileSignature = signal<string | null>(null);

  private activeWorker: Worker | null = null;
  private pdfProxy: PdfJsDocProxyLike | null = null;
  private createdObjectUrls = new Set<string>();
  private nextFieldSeq = 1;
  private renderSeq = 0;
  private compileAborted = false;

  readonly formattedInputSize = computed(() => formatFileSize(this.pdfSizeBytes()));

  readonly formattedOutputSize = computed(() => {
    const res = this.lastResult();
    return res?.success ? formatFileSize(res.fileSize) : '';
  });

  private readonly currentCompileSignature = computed(() =>
    JSON.stringify({
      file: this.pdfFileName(),
      size: this.pdfSizeBytes(),
      flatten: this.flattenOutput(),
      font: this.fontFamily(),
      fields: this.fields().map((f) => ({
        id: f.id,
        name: f.name,
        kind: f.kind,
        value: f.value,
        isNew: f.isNew,
        placements: f.placements.map((p) => [p.pageIndex, p.x, p.y, p.width, p.height]),
      })),
    })
  );

  readonly isResultStale = computed<boolean>(() =>
    Boolean(
      this.lastResult()?.success &&
        this.lastCompileSignature() &&
        this.lastCompileSignature() !== this.currentCompileSignature()
    )
  );

  readonly filteredFields = computed<PdfFormFieldModel[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.fields();
    if (!q) return list;
    return list.filter((f) => f.name.toLowerCase().includes(q));
  });

  readonly currentPageOverlays = computed(() => {
    const pageIdx = this.currentPage() - 1;
    const result: Array<{
      field: PdfFormFieldModel;
      placementIndex: number;
      xPct: number;
      yPct: number;
      wPct: number;
      hPct: number;
    }> = [];

    for (const field of this.fields()) {
      field.placements.forEach((p, idx) => {
        if (p.pageIndex === pageIdx) {
          result.push({
            field,
            placementIndex: idx,
            xPct: p.xPct ?? 0,
            yPct: p.yPct ?? 0,
            wPct: p.wPct ?? 18,
            hPct: p.hPct ?? 4,
          });
        }
      });
    }
    return result;
  });

  readonly filledCount = computed<number>(() =>
    this.fields().filter((f) => {
      if (typeof f.value === 'boolean') return f.value;
      return String(f.value ?? '').trim().length > 0;
    }).length
  );

  readonly canCompile = computed<boolean>(
    () => Boolean(this.pdfBytes()) && !this.isProcessing()
  );

  ngOnDestroy(): void {
    this.terminateWorker();
    this.destroyPdfProxy();
    this.revokeAllObjectUrls();
    this.clearMemoryState();
  }

  getFieldKindLabelKey(kind: PdfFieldKind): string {
    switch (kind) {
      case 'textarea':
        return 'tools.pdfFormStudio.kindTextarea';
      case 'checkbox':
        return 'tools.pdfFormStudio.kindCheckbox';
      case 'dropdown':
        return 'tools.pdfFormStudio.kindDropdown';
      case 'radio':
        return 'tools.pdfFormStudio.kindRadio';
      case 'text':
      default:
        return 'tools.pdfFormStudio.kindText';
    }
  }

  setMode(nextMode: FormStudioMode): void {
    this.mode.set(nextMode);
    this.errorMessage.set(null);
  }

  async onFileDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      this.errorMessage.set(this.i18n.t('tools.pdfFormStudio.errInvalidPdf'));
      return;
    }

    this.errorMessage.set(null);
    this.statusMessage.set(null);
    this.warningMessages.set([]);
    this.lastResult.set(null);
    this.lastCompileSignature.set(null);
    this.largeFileWarning.set(file.size > LARGE_FILE_THRESHOLD_BYTES);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const inspection = await this.runWorkerInspect(bytes);
      this.destroyPdfProxy();
      this.renderSeq++;
      this.previewAvailable.set(false);
      this.pdfBytes.set(bytes);
      this.pdfFileName.set(file.name);
      this.pdfSizeBytes.set(file.size || bytes.byteLength);
      this.pageCount.set(inspection.pageCount);
      this.pageSizes.set(inspection.pageSizes);
      this.hasXfa.set(inspection.hasXfa);
      this.fields.set(inspection.fields);
      this.currentPage.set(1);

      this.cdr.detectChanges();
      await this.renderCurrentPagePreview();
    } catch (err: unknown) {
      this.destroyPdfProxy();
      this.clearMemoryState();
      this.errorMessage.set(this.mapPdfError(err));
    }
  }

  async loadSampleFormPdf(): Promise<void> {
    const bytes = await createSampleAcroFormPdf();
    const sample = new File([bytes.buffer as ArrayBuffer], 'sample-acroform.pdf', {
      type: 'application/pdf',
    });
    await this.onFileDropped([sample]);
  }

  async selectPage(pageNum: number): Promise<void> {
    const clamped = Math.min(Math.max(1, pageNum), Math.max(1, this.pageCount()));
    this.currentPage.set(clamped);
    await this.renderCurrentPagePreview();
  }

  updateFieldValue(fieldId: string, nextValue: string | boolean): void {
    this.statusMessage.set(null);
    this.fields.update((list) =>
      list.map((f) =>
        f.id === fieldId && !f.readOnly ? { ...f, value: nextValue } : f
      )
    );
  }

  updateFieldName(fieldId: string, nextName: string): void {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    this.statusMessage.set(null);
    this.fields.update((list) =>
      list.map((f) => (f.id === fieldId && f.isNew ? { ...f, name: trimmed } : f))
    );
  }

  removeNewField(fieldId: string): void {
    this.statusMessage.set(null);
    this.fields.update((list) =>
      list.filter((f) => !(f.id === fieldId && f.isNew))
    );
  }

  addFieldToCurrentPage(): void {
    const pageIndex = Math.max(0, this.currentPage() - 1);
    const kind = this.activeCreateKind();
    const pageSize = this.pageSizes()[pageIndex] ?? { width: 595, height: 842 };
    const existingOnPage = this.fields().filter(
      (f) => f.isNew && f.placements.some((p) => p.pageIndex === pageIndex)
    ).length;
    const xPt = 64 + Math.floor(existingOnPage / 12) * 40;
    const rawY = Math.min(pageSize.height - 80, 660) - (existingOnPage % 12) * 44;
    this.addFieldAt(kind, pageIndex, xPt, Math.max(24, rawY));
  }

  addFieldAt(
    kind: PdfFieldKind,
    pageIndex: number,
    xPt: number,
    yPt: number
  ): void {
    const sizes = this.pageSizes();
    const pageSize = sizes[pageIndex] ?? { width: 595, height: 842 };
    const usedNames = new Set(this.fields().map((f) => f.name));
    const base = `custom_${kind}`;
    const name = ensureUniqueFieldName(base, usedNames);

    const width = kind === 'checkbox' || kind === 'radio' ? 18 : 180;
    const height = kind === 'textarea' ? 60 : kind === 'checkbox' || kind === 'radio' ? 18 : 24;
    const clampedX = Math.max(0, Math.min(pageSize.width - width, xPt));
    const clampedY = Math.max(0, Math.min(pageSize.height - height, yPt));

    const placements =
      kind === 'radio'
        ? [
            {
              pageIndex,
              x: clampedX,
              y: clampedY,
              width,
              height,
              ...pdfWidgetRectToPercent(
                { x: clampedX, y: clampedY, width, height },
                { x: 0, y: 0, width: pageSize.width, height: pageSize.height }
              ),
            },
            {
              pageIndex,
              x: Math.min(pageSize.width - width, clampedX + 70),
              y: clampedY,
              width,
              height,
              ...pdfWidgetRectToPercent(
                {
                  x: Math.min(pageSize.width - width, clampedX + 70),
                  y: clampedY,
                  width,
                  height,
                },
                { x: 0, y: 0, width: pageSize.width, height: pageSize.height }
              ),
            },
          ]
        : [
            {
              pageIndex,
              x: clampedX,
              y: clampedY,
              width,
              height,
              ...pdfWidgetRectToPercent(
                { x: clampedX, y: clampedY, width, height },
                { x: 0, y: 0, width: pageSize.width, height: pageSize.height }
              ),
            },
          ];

    const created: PdfFormFieldModel = {
      id: `new-${this.nextFieldSeq++}-${name}`,
      name,
      kind,
      isNew: true,
      readOnly: false,
      required: false,
      value: kind === 'checkbox' ? false : kind === 'radio' ? 'Option 1' : '',
      options:
        kind === 'dropdown' || kind === 'radio' ? ['Option 1', 'Option 2'] : undefined,
      fontSizePt: 11,
      placements,
    };

    this.fields.update((list) => [...list, created]);
  }

  onStageClick(event: MouseEvent): void {
    if (this.mode() !== 'create') return;
    const canvas = this.pageCanvasRef?.nativeElement;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pageIdx = this.currentPage() - 1;
    const size = this.pageSizes()[pageIdx] ?? { width: 595, height: 842 };
    const kind = this.activeCreateKind();
    const fieldHeight = kind === 'textarea' ? 60 : kind === 'checkbox' || kind === 'radio' ? 18 : 24;
    const xPt = ((event.clientX - rect.left) / rect.width) * size.width;
    const yPt =
      size.height - ((event.clientY - rect.top) / rect.height) * size.height - fieldHeight / 2;

    this.addFieldAt(kind, pageIdx, xPt, yPt);
  }

  exportJsonSnapshot(): string {
    return serializeFormSnapshot(this.fields());
  }

  downloadJsonSnapshot(): void {
    const json = this.exportJsonSnapshot();
    const blob = new Blob([json], { type: 'application/json' });
    const stem = this.pdfFileName().replace(/\.pdf$/i, '') || 'form';
    this.triggerBlobDownload(blob, `${stem}-data.json`);
  }

  importJsonSnapshot(jsonText: string): boolean {
    const parsed = parseFormSnapshot(jsonText);
    if (!parsed.valid) {
      this.statusMessage.set(null);
      this.errorMessage.set(this.i18n.t('tools.pdfFormStudio.errInvalidJson'));
      return false;
    }

    this.errorMessage.set(null);
    let updatedCount = 0;
    this.fields.update((list) =>
      list.map((f) => {
        if (f.readOnly) return f;
        if (!Object.prototype.hasOwnProperty.call(parsed.values, f.name)) {
          return f;
        }
        updatedCount++;
        const incoming = parsed.values[f.name];
        if (f.kind === 'checkbox') {
          return { ...f, value: Boolean(incoming) };
        }
        return { ...f, value: String(incoming) };
      })
    );
    this.statusMessage.set(
      this.i18n.t('tools.pdfFormStudio.importJsonSuccess', { count: updatedCount })
    );
    return true;
  }

  async onSnapshotFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      this.importJsonSnapshot(text);
    } finally {
      if (input) input.value = '';
    }
  }

  cancelCompile(): void {
    if (!this.isProcessing()) return;
    this.compileAborted = true;
    this.terminateWorker();
    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
  }

  async compileDocument(): Promise<void> {
    const bytes = this.pdfBytes();
    if (!bytes || !this.canCompile()) return;

    this.compileAborted = false;
    this.isProcessing.set(true);
    this.progressPercent.set(5);
    this.progressStage.set(this.i18n.t('tools.pdfFormStudio.stagePreparing'));
    this.errorMessage.set(null);
    this.statusMessage.set(null);
    this.warningMessages.set([]);
    this.lastResult.set(null);
    this.lastCompileSignature.set(null);

    const signatureAtStart = this.currentCompileSignature();

    try {
      const result = await this.runWorkerCompile({
        type: 'compile',
        pdfBytes: bytes,
        fields: this.fields(),
        options: {
          flatten: this.flattenOutput(),
          fontFamily: this.fontFamily(),
          outputFileName: this.pdfFileName(),
        },
      });
      if (this.compileAborted) return;

      this.lastResult.set(result);
      if (result.warnings?.length) {
        this.warningMessages.set(result.warnings.map((w) => this.mapWarning(w)));
      }
      if (result.success) {
        this.lastCompileSignature.set(signatureAtStart);
      } else {
        this.errorMessage.set(
          result.error
            ? this.mapPdfError(result.error)
            : this.i18n.t('tools.pdfFormStudio.errCompileFailed')
        );
      }
    } catch (err: unknown) {
      if (this.compileAborted) return;
      this.errorMessage.set(this.mapPdfError(err));
    } finally {
      if (!this.compileAborted) {
        this.isProcessing.set(false);
      }
    }
  }

  downloadResult(): void {
    const res = this.lastResult();
    if (!res?.success || !res.blob) return;
    this.triggerBlobDownload(res.blob, res.fileName);
  }

  reset(): void {
    this.terminateWorker();
    this.destroyPdfProxy();
    this.revokeAllObjectUrls();
    this.clearMemoryState();
    this.flattenOutput.set(false);
    this.fontFamily.set('helvetica');
    this.mode.set('fill');
  }

  private clearMemoryState(): void {
    this.renderSeq++;
    this.compileAborted = false;
    const canvas = this.pageCanvasRef?.nativeElement;
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    this.pdfBytes.set(null);
    this.pdfFileName.set('document.pdf');
    this.pdfSizeBytes.set(0);
    this.pageCount.set(0);
    this.currentPage.set(1);
    this.pageSizes.set([]);
    this.hasXfa.set(false);
    this.previewAvailable.set(false);
    this.fields.set([]);
    this.searchQuery.set('');
    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
    this.errorMessage.set(null);
    this.statusMessage.set(null);
    this.warningMessages.set([]);
    this.largeFileWarning.set(false);
    this.lastResult.set(null);
    this.lastCompileSignature.set(null);
  }

  private mapPdfError(err: unknown): string {
    const raw = err instanceof Error ? err.message : String(err ?? '');
    if (/encrypt/i.test(raw)) return this.i18n.t('tools.pdfFormStudio.errEncryptedPdf');
    if (/zero pages/i.test(raw)) return this.i18n.t('tools.pdfFormStudio.errZeroPages');
    if (/valid %PDF-|Invalid PDF buffer/i.test(raw)) {
      return this.i18n.t('tools.pdfFormStudio.errInvalidPdf');
    }
    return this.i18n.t('tools.pdfFormStudio.errCorruptPdf');
  }

  private mapWarning(warning: string): string {
    if (/Non-WinAnsi Unicode characters/i.test(warning)) {
      return this.i18n.t('tools.pdfFormStudio.warnWinAnsiNormalized');
    }
    return warning;
  }

  private mapProgressStage(stage: string): string {
    if (stage === 'Loading AcroForm PDF') return this.i18n.t('tools.pdfFormStudio.stageLoading');
    if (stage === 'Applying form field values') return this.i18n.t('tools.pdfFormStudio.stageApplying');
    if (stage === 'Creating custom AcroForm fields') return this.i18n.t('tools.pdfFormStudio.stageCreating');
    if (stage === 'Flattening form fields') return this.i18n.t('tools.pdfFormStudio.stageFlattening');
    if (stage === 'Updating form appearances') return this.i18n.t('tools.pdfFormStudio.stageUpdating');
    if (stage === 'Complete') return this.i18n.t('tools.pdfFormStudio.stageComplete');
    return stage;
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

  private async renderCurrentPagePreview(): Promise<void> {
    const seq = ++this.renderSeq;
    const bytes = this.pdfBytes();
    const canvas = this.pageCanvasRef?.nativeElement;
    if (!bytes || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let page: any = null;
    try {
      if (!this.pdfProxy?.getPage) {
        const pdfjsLib = await import('pdfjs-dist');
        if (seq !== this.renderSeq) return;
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const proxy = (await pdfjsLib
          .getDocument({ data: new Uint8Array(bytes) })
          .promise) as unknown as PdfJsDocProxyLike;
        if (seq !== this.renderSeq) {
          void proxy?.destroy?.();
          return;
        }
        this.pdfProxy = proxy;
      }

      page = await this.pdfProxy!.getPage!(this.currentPage());
      if (seq !== this.renderSeq) return;

      const unscaled = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 480 / Math.max(1, unscaled.width));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));

      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      if (seq !== this.renderSeq) return;

      this.previewAvailable.set(true);
    } catch {
      if (seq === this.renderSeq) {
        this.previewAvailable.set(false);
      }
    } finally {
      try {
        page?.cleanup?.();
      } catch {
        // Ignore cleanup errors on destroyed proxies
      }
      this.cdr.markForCheck();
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

  private async runWorkerInspect(
    pdfBytes: Uint8Array
  ): Promise<PdfFormInspection> {
    const worker = this.createWorkerSafe();
    if (!worker) {
      return inspectPdfForm(pdfBytes);
    }

    this.activeWorker = worker;
    return new Promise<PdfFormInspection>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<PdfFormWorkerResponse>) => {
        const msg = event.data;
        if (msg.type === 'inspect_done') {
          this.terminateWorker();
          if (msg.inspection) {
            resolve(msg.inspection);
          } else {
            reject(new Error(msg.error || 'Unable to inspect form.'));
          }
        }
      };

      worker.onerror = (err) => {
        this.terminateWorker();
        reject(new Error(err.message || 'Worker execution failed.'));
      };

      const req: PdfFormWorkerRequest = { type: 'inspect', pdfBytes };
      worker.postMessage(req);
    });
  }

  private async runWorkerCompile(
    request: Extract<PdfFormWorkerRequest, { type: 'compile' }>
  ): Promise<PdfFormStudioResult> {
    const worker = this.createWorkerSafe();
    if (!worker) {
      return compileFormPdf(request.pdfBytes, request.fields, request.options, {
        onProgress: (percent, stage) => {
          this.progressPercent.set(percent);
          this.progressStage.set(this.mapProgressStage(stage));
        },
      });
    }

    this.activeWorker = worker;
    return new Promise<PdfFormStudioResult>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<PdfFormWorkerResponse>) => {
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

  private terminateWorker(): void {
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
  }

  private destroyPdfProxy(): void {
    if (this.pdfProxy?.destroy) {
      void this.pdfProxy.destroy();
    }
    this.pdfProxy = null;
  }

  private revokeAllObjectUrls(): void {
    for (const url of this.createdObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.createdObjectUrls.clear();
  }
}
