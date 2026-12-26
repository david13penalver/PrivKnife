import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { Badge } from '../../../components/badge/badge';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Dropzone } from '../../../components/dropzone/dropzone';
import { ProgressBar } from '../../../components/progress-bar/progress-bar';
import { loadPdfForRedaction, PdfPreviewSession } from './engine';
import {
  PageRedaction,
  RedactionBox,
  RedactionColor,
  RedactionDocument,
  RedactionInteractionMode,
  RedactionPreviewResult,
  RedactionWorkerResponse,
} from './types';

@Component({
  selector: 'app-pdf-redaction',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './pdf-redaction.component.html',
  styleUrl: './pdf-redaction.component.scss',
  host: {
    '(window:keydown)': 'onKeyDown($event)',
  },
})
export class PdfRedactionComponent implements OnDestroy {
  readonly Math = Math;
  readonly minZoom = 0.5;
  readonly maxZoom = 2.5;
  private readonly i18n = inject(I18nService);

  readonly canvasContainer = viewChild<ElementRef<HTMLDivElement>>('canvasContainer');
  readonly stageViewport = viewChild<ElementRef<HTMLDivElement>>('stageViewport');

  readonly loadedDocument = signal<RedactionDocument | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly currentPageIndex = signal<number>(0);
  readonly redactionsByPage = signal<Map<number, RedactionBox[]>>(new Map());
  readonly redoByPage = signal<Map<number, RedactionBox[]>>(new Map());
  readonly activeTool = signal<RedactionColor>('black');
  readonly interactionMode = signal<RedactionInteractionMode>('draw');
  readonly zoomLevel = signal<number>(1.0);
  readonly isProcessing = signal<boolean>(false);
  readonly isRenderingPreview = signal<boolean>(false);
  readonly exportProgress = signal<number>(0);
  readonly exportStage = signal<string>('');
  readonly hoveredBoxId = signal<string | null>(null);
  readonly stageWidth = signal<number>(760);

  private readonly preview = signal<RedactionPreviewResult | undefined>(undefined);
  readonly currentPagePreview = computed(() => this.preview()?.url ?? null);
  readonly activeDragBox = signal<{ x: number; y: number; width: number; height: number } | null>(null);

  private previewSession?: PdfPreviewSession;
  private activeBlobUrls: string[] = [];
  private revokeTimers = new Set<ReturnType<typeof setTimeout>>();
  private cancelExport?: () => void;
  private cancelSelection?: () => void;
  private resizeObserver?: ResizeObserver;
  private previewRequest = 0;
  private documentRequest = 0;
  private lastRenderedBucket = 0;

  constructor() {
    effect((onCleanup) => {
      const stageEl = this.stageViewport()?.nativeElement;
      if (!stageEl || typeof ResizeObserver === 'undefined') {
        return;
      }
      const updateWidth = () => {
        const style = getComputedStyle(stageEl);
        const padLeft = parseFloat(style.paddingLeft) || 0;
        const padRight = parseFloat(style.paddingRight) || 0;
        const inner = Math.max(220, Math.floor(stageEl.clientWidth - padLeft - padRight));
        if (Math.abs(inner - this.stageWidth()) >= 4) {
          this.stageWidth.set(inner);
        }
      };
      updateWidth();
      const observer = new ResizeObserver(updateWidth);
      observer.observe(stageEl);
      this.resizeObserver = observer;
      onCleanup(() => {
        observer.disconnect();
        if (this.resizeObserver === observer) {
          this.resizeObserver = undefined;
        }
      });
    });
  }

  readonly currentPageRedactions = computed<RedactionBox[]>(() => {
    const pageIdx = this.currentPageIndex();
    return this.redactionsByPage().get(pageIdx) || [];
  });

  readonly canRedo = computed<boolean>(() => {
    const pageIdx = this.currentPageIndex();
    return (this.redoByPage().get(pageIdx)?.length ?? 0) > 0;
  });

  readonly totalRedactionCount = computed<number>(() => {
    let total = 0;
    for (const boxes of this.redactionsByPage().values()) {
      total += boxes.length;
    }
    return total;
  });

  readonly pageSummaries = computed(() => {
    const doc = this.loadedDocument();
    if (!doc) return [];
    const map = this.redactionsByPage();
    return doc.pages.map((page) => ({
      pageIndex: page.pageIndex,
      displayNumber: page.displayNumber,
      boxCount: map.get(page.pageIndex)?.length ?? 0,
    }));
  });

  readonly currentPageDimensions = computed(() => {
    const doc = this.loadedDocument();
    const idx = this.currentPageIndex();
    const zoom = this.zoomLevel();
    if (!doc || !doc.pages[idx]) {
      return { pdfWidth: 600, pdfHeight: 800, displayWidth: 500 * zoom, displayHeight: 666 * zoom };
    }
    const page = this.preview() ?? doc.pages[idx];
    const availableWidth = Math.max(220, this.stageWidth());
    const baseFitWidth = Math.min(availableWidth, 960);
    const scale = (baseFitWidth / page.width) * zoom;
    return {
      pdfWidth: page.width,
      pdfHeight: page.height,
      displayWidth: Math.max(1, Math.round(page.width * scale)),
      displayHeight: Math.max(1, Math.round(page.height * scale)),
    };
  });

  readonly verticalScale = computed(() => {
    const dims = this.currentPageDimensions();
    return dims.displayHeight / dims.pdfHeight;
  });

  readonly displayScale = computed(() => {
    const dims = this.currentPageDimensions();
    return dims.displayWidth / dims.pdfWidth;
  });

  async onFilesSelected(files: File[]): Promise<void> {
    if (files && files.length > 0) {
      await this.onFileDropped(files[0]);
    }
  }

  onFileRejected(message: string): void {
    this.errorMessage.set(message);
  }

  async onFileDropped(file: File): Promise<void> {
    const request = ++this.documentRequest;
    this.cancelExport?.();
    this.cancelSelection?.();
    this.previewRequest++;
    this.destroyPreviewSession();
    this.preview.set(undefined);
    this.loadedDocument.set(null);
    this.exportProgress.set(0);
    this.exportStage.set('');
    this.hoveredBoxId.set(null);
    this.lastRenderedBucket = 0;

    if (file.size === 0) {
      this.errorMessage.set(this.i18n.t('tools.pdfRedaction.errorEmptyFile'));
      this.isProcessing.set(false);
      return;
    }

    this.isProcessing.set(true);
    this.errorMessage.set(null);
    try {
      const buffer = await file.arrayBuffer();
      const doc = await loadPdfForRedaction(buffer, file.name);
      if (request !== this.documentRequest) return;
      this.previewSession = new PdfPreviewSession(doc.buffer);
      this.loadedDocument.set(doc);
      this.currentPageIndex.set(0);
      this.redactionsByPage.set(new Map());
      this.redoByPage.set(new Map());
      this.zoomLevel.set(1.0);
      this.interactionMode.set('draw');
      await this.loadActivePagePreview(true);
    } catch (error: unknown) {
      if (request === this.documentRequest) {
        this.errorMessage.set(
          error instanceof Error
            ? error.message
            : this.i18n.t('tools.pdfRedaction.errorInvalidPdf')
        );
      }
    } finally {
      if (request === this.documentRequest) this.isProcessing.set(false);
    }
  }

  setActiveTool(tool: RedactionColor): void {
    this.activeTool.set(tool);
  }

  setInteractionMode(mode: RedactionInteractionMode): void {
    this.cancelSelection?.();
    this.interactionMode.set(mode);
  }

  zoomIn(): void {
    this.zoomLevel.update((z) => Math.min(this.maxZoom, +(z + 0.25).toFixed(2)));
    this.maybeRefreshPreviewResolution();
  }

  zoomOut(): void {
    this.zoomLevel.update((z) => Math.max(this.minZoom, +(z - 0.25).toFixed(2)));
  }

  fitZoom(): void {
    this.zoomLevel.set(1.0);
  }

  onPageInputChange(event: Event): void {
    const doc = this.loadedDocument();
    if (!doc) return;
    const input = event.target as HTMLInputElement;
    const parsed = parseInt(input.value, 10);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(1, Math.min(doc.pageCount, parsed));
      input.value = String(clamped);
      void this.goToPage(clamped - 1);
    } else {
      input.value = String(this.currentPageIndex() + 1);
    }
  }

  async goToPage(index: number): Promise<void> {
    const doc = this.loadedDocument();
    if (doc && index >= 0 && index < doc.pageCount && index !== this.currentPageIndex()) {
      this.hoveredBoxId.set(null);
      this.currentPageIndex.set(index);
      await this.loadActivePagePreview(true);
    }
  }

  private computeTargetPreviewWidth(): number {
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const raw = Math.ceil(this.currentPageDimensions().displayWidth * dpr);
    return Math.min(1800, Math.max(800, Math.ceil(raw / 200) * 200));
  }

  private maybeRefreshPreviewResolution(): void {
    const desired = this.computeTargetPreviewWidth();
    if (this.loadedDocument() && desired > this.lastRenderedBucket) {
      void this.loadActivePagePreview(false);
    }
  }

  private async loadActivePagePreview(clearPrevious: boolean): Promise<void> {
    const session = this.previewSession;
    const doc = this.loadedDocument();
    if (!doc || !session) {
      this.preview.set(undefined);
      return;
    }
    this.cancelSelection?.();
    const request = ++this.previewRequest;
    const pageIndex = this.currentPageIndex();
    const targetWidth = this.computeTargetPreviewWidth();
    if (clearPrevious) {
      this.preview.set(undefined);
    }
    this.isRenderingPreview.set(true);
    try {
      const result = await session.renderPage(pageIndex, targetWidth);
      if (request === this.previewRequest) {
        this.preview.set(result);
        this.lastRenderedBucket = targetWidth;
      }
    } catch (error: unknown) {
      if (request === this.previewRequest) {
        this.preview.set(undefined);
        if (error instanceof Error && error.message) {
          this.errorMessage.set(error.message);
        }
      }
    } finally {
      if (request === this.previewRequest) this.isRenderingPreview.set(false);
    }
  }

  addRedactionBox(box: Omit<RedactionBox, 'id'>): void {
    const pageIdx = this.currentPageIndex();
    const newBox: RedactionBox = {
      ...box,
      id: `box-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    };

    const currentMap = new Map(this.redactionsByPage());
    const pageBoxes = [...(currentMap.get(pageIdx) || []), newBox];
    currentMap.set(pageIdx, pageBoxes);
    this.redactionsByPage.set(currentMap);

    // Clear redo stack for this page on new edit
    if ((this.redoByPage().get(pageIdx)?.length ?? 0) > 0) {
      const redoMap = new Map(this.redoByPage());
      redoMap.delete(pageIdx);
      this.redoByPage.set(redoMap);
    }
  }

  undoRedaction(): void {
    const pageIdx = this.currentPageIndex();
    const currentMap = new Map(this.redactionsByPage());
    const pageBoxes = [...(currentMap.get(pageIdx) || [])];
    const removed = pageBoxes.pop();
    if (!removed) return;

    currentMap.set(pageIdx, pageBoxes);
    this.redactionsByPage.set(currentMap);

    const redoMap = new Map(this.redoByPage());
    const redoStack = [...(redoMap.get(pageIdx) || []), removed];
    redoMap.set(pageIdx, redoStack);
    this.redoByPage.set(redoMap);
    if (this.hoveredBoxId() === removed.id) {
      this.hoveredBoxId.set(null);
    }
  }

  redoRedaction(): void {
    const pageIdx = this.currentPageIndex();
    const redoMap = new Map(this.redoByPage());
    const redoStack = [...(redoMap.get(pageIdx) || [])];
    const restored = redoStack.pop();
    if (!restored) return;

    redoMap.set(pageIdx, redoStack);
    this.redoByPage.set(redoMap);

    const currentMap = new Map(this.redactionsByPage());
    const pageBoxes = [...(currentMap.get(pageIdx) || []), restored];
    currentMap.set(pageIdx, pageBoxes);
    this.redactionsByPage.set(currentMap);
  }

  removeRedactionBox(boxId: string): void {
    const pageIdx = this.currentPageIndex();
    const currentMap = new Map(this.redactionsByPage());
    const pageBoxes = currentMap.get(pageIdx) || [];
    const target = pageBoxes.find((b) => b.id === boxId);
    if (!target) return;

    currentMap.set(
      pageIdx,
      pageBoxes.filter((b) => b.id !== boxId)
    );
    this.redactionsByPage.set(currentMap);
    if (this.hoveredBoxId() === boxId) {
      this.hoveredBoxId.set(null);
    }
  }

  clearCurrentPageRedactions(): void {
    const pageIdx = this.currentPageIndex();
    const currentMap = new Map(this.redactionsByPage());
    currentMap.set(pageIdx, []);
    this.redactionsByPage.set(currentMap);

    const redoMap = new Map(this.redoByPage());
    redoMap.delete(pageIdx);
    this.redoByPage.set(redoMap);
    this.hoveredBoxId.set(null);
  }

  clearAllRedactions(): void {
    this.redactionsByPage.set(new Map());
    this.redoByPage.set(new Map());
    this.hoveredBoxId.set(null);
  }

  resetDocument(): void {
    this.cancelExport?.();
    this.cancelSelection?.();
    this.previewRequest++;
    this.documentRequest++;
    this.destroyPreviewSession();
    this.isProcessing.set(false);
    this.isRenderingPreview.set(false);
    this.exportProgress.set(0);
    this.exportStage.set('');
    this.loadedDocument.set(null);
    this.errorMessage.set(null);
    this.currentPageIndex.set(0);
    this.redactionsByPage.set(new Map());
    this.redoByPage.set(new Map());
    this.preview.set(undefined);
    this.zoomLevel.set(1.0);
    this.interactionMode.set('draw');
    this.activeDragBox.set(null);
    this.hoveredBoxId.set(null);
    this.lastRenderedBucket = 0;
    this.cleanBlobUrls();
  }

  cancelCurrentExport(): void {
    this.cancelExport?.();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (!this.loadedDocument()) return;
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
      return;
    }

    if (event.key === 'Escape') {
      this.cancelSelection?.();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) {
        this.redoRedaction();
      } else {
        this.undoRedaction();
      }
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      this.redoRedaction();
      return;
    }

    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        void this.goToPage(this.currentPageIndex() - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        void this.goToPage(this.currentPageIndex() + 1);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        this.zoomIn();
      } else if (event.key === '-') {
        event.preventDefault();
        this.zoomOut();
      }
    }
  }

  onPointerDown(event: PointerEvent): void {
    const container = this.canvasContainer()?.nativeElement;
    if (!container || !event.isPrimary || event.button !== 0) return;

    // Pan mode: drag-to-scroll for mouse/pen; touch uses native touch-action: pan-x pan-y
    if (this.interactionMode() === 'pan') {
      if (event.pointerType === 'touch') return;
      const stage = this.stageViewport()?.nativeElement;
      if (!stage) return;
      event.preventDefault();
      this.cancelSelection?.();
      const startX = event.clientX;
      const startY = event.clientY;
      const startLeft = stage.scrollLeft;
      const startTop = stage.scrollTop;
      const pointerId = event.pointerId;
      const move = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        stage.scrollLeft = startLeft - (moveEvent.clientX - startX);
        stage.scrollTop = startTop - (moveEvent.clientY - startY);
      };
      const finish = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        this.cancelSelection = undefined;
      };
      const up = (endEvent: PointerEvent) => {
        if (endEvent.pointerId === pointerId) finish();
      };
      this.cancelSelection = finish;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      return;
    }

    if (!this.currentPagePreview()) return;
    event.preventDefault();

    this.cancelSelection?.();
    try {
      container.setPointerCapture?.(event.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }

    const { clientX: startX, clientY: startY, pointerId } = event;
    const bounds = ({ clientX, clientY }: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));
      const x = clamp(Math.min(startX, clientX) - rect.left, rect.width);
      const y = clamp(Math.min(startY, clientY) - rect.top, rect.height);
      return {
        x,
        y,
        width: clamp(Math.max(startX, clientX) - rect.left, rect.width) - x,
        height: clamp(Math.max(startY, clientY) - rect.top, rect.height) - y,
        rectWidth: rect.width,
        rectHeight: rect.height,
      };
    };
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const b = bounds(moveEvent);
      this.activeDragBox.set({ x: b.x, y: b.y, width: b.width, height: b.height });
    };
    const finish = () => {
      this.activeDragBox.set(null);
      try {
        container.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore release errors
      }
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', commit);
      window.removeEventListener('pointercancel', abort);
      this.cancelSelection = undefined;
    };
    const commit = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      const box = bounds(upEvent);
      finish();
      if (box.width <= 5 || box.height <= 5 || box.rectWidth <= 0 || box.rectHeight <= 0) return;
      const { pdfWidth, pdfHeight } = this.currentPageDimensions();
      const xScale = pdfWidth / box.rectWidth;
      const yScale = pdfHeight / box.rectHeight;
      this.addRedactionBox({
        x: box.x * xScale,
        y: pdfHeight - (box.y + box.height) * yScale,
        width: box.width * xScale,
        height: box.height * yScale,
        color: this.activeTool(),
      });
    };
    const abort = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId === pointerId) finish();
    };
    this.cancelSelection = finish;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', commit);
    window.addEventListener('pointercancel', abort);
  }

  async downloadSanitizedPdf(): Promise<void> {
    const doc = this.loadedDocument();
    if (!doc || this.isProcessing()) return;

    this.errorMessage.set(null);
    this.isProcessing.set(true);
    this.exportProgress.set(0);
    this.exportStage.set(this.i18n.t('tools.pdfRedaction.exportingLabel'));
    try {
      const pageRedactions: PageRedaction[] = [];
      for (let i = 0; i < doc.pageCount; i++) {
        pageRedactions.push({
          pageIndex: i,
          boxes: this.redactionsByPage().get(i) || [],
        });
      }

      const sanitizedBytes = await this.renderExport(doc.buffer, pageRedactions);
      if (!sanitizedBytes || this.loadedDocument() !== doc) return;
      const blob = new Blob([sanitizedBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      this.activeBlobUrls.push(url);

      const a = document.createElement('a');
      a.href = url;
      const baseName = doc.name.replace(/\.pdf$/i, '');
      a.download = `${baseName}-redacted.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Deferred revocation for reliable browser download initiation
      const timer = setTimeout(() => {
        this.revokeTimers.delete(timer);
        this.revokeBlobUrl(url);
      }, 1000);
      this.revokeTimers.add(timer);
    } catch (error: unknown) {
      if (this.loadedDocument() === doc) {
        this.errorMessage.set(
          error instanceof Error && error.message
            ? error.message
            : this.i18n.t('tools.pdfRedaction.errorRenderFailed')
        );
      }
    } finally {
      if (this.loadedDocument() === doc) {
        this.isProcessing.set(false);
        this.exportProgress.set(0);
        this.exportStage.set('');
      }
    }
  }

  private renderExport(
    source: ArrayBuffer,
    redactions: PageRedaction[]
  ): Promise<Uint8Array<ArrayBuffer> | undefined> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      const finish = () => {
        worker.terminate();
        this.cancelExport = undefined;
      };
      const fail = (message?: string) => {
        finish();
        reject(new Error(message || this.i18n.t('tools.pdfRedaction.errorRenderFailed')));
      };
      this.cancelExport = () => {
        finish();
        this.isProcessing.set(false);
        this.exportProgress.set(0);
        this.exportStage.set('');
        resolve(undefined);
      };
      worker.onmessage = ({ data }: MessageEvent<RedactionWorkerResponse>) => {
        if (data.type === 'progress') {
          this.exportProgress.set(data.percent);
          this.exportStage.set(
            this.i18n.t('tools.pdfRedaction.exportingPage', {
              current: data.currentPage,
              total: data.totalPages,
            })
          );
          return;
        }
        if (data.type === 'error') {
          fail(data.error);
          return;
        }
        finish();
        resolve(data.bytes);
      };
      worker.onerror = () => fail();
      worker.onmessageerror = () => fail();
      try {
        const buffer = source.slice(0);
        worker.postMessage({ buffer, redactions }, [buffer]);
      } catch {
        fail();
      }
    });
  }

  private destroyPreviewSession(): void {
    const session = this.previewSession;
    this.previewSession = undefined;
    if (session) {
      void session.destroy();
    }
  }

  private revokeBlobUrl(url: string): void {
    URL.revokeObjectURL(url);
    const idx = this.activeBlobUrls.indexOf(url);
    if (idx !== -1) {
      this.activeBlobUrls.splice(idx, 1);
    }
  }

  ngOnDestroy(): void {
    this.cancelExport?.();
    this.cancelSelection?.();
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.previewRequest++;
    this.documentRequest++;
    this.destroyPreviewSession();
    this.cleanBlobUrls();
  }

  private cleanBlobUrls(): void {
    for (const timer of this.revokeTimers) {
      clearTimeout(timer);
    }
    this.revokeTimers.clear();
    for (const url of this.activeBlobUrls) {
      URL.revokeObjectURL(url);
    }
    this.activeBlobUrls = [];
  }
}
