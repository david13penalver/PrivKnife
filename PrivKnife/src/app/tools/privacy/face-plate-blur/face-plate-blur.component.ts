import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BlurPoint,
  BlurRegion,
  CensorMode,
  ExportImageFormat,
  FacePlateBlurOptions,
  FacePlateBlurResult,
  FacePlateBlurWorkerRequest,
  FacePlateBlurWorkerResponse,
  SelectionMode,
} from './types';
import {
  canvasToBlobSafe,
  censorImageBuffer,
  computeRegionIoU,
  createSampleCarSaleBlob,
  detectPrivacyRegions,
  isJsdomEnvironment,
  loadImageElement,
  mapPointerToImageCoords,
  processPrivacyBlur,
} from './engine';

type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se';
const MAX_PREVIEW_DIM = 1400;
const HANDLE_HIT_PX = 14;
const MAX_HISTORY = 40;

@Component({
  selector: 'app-face-plate-blur',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe],
  templateUrl: './face-plate-blur.component.html',
  styleUrls: ['./face-plate-blur.component.scss'],
  host: {
    '(window:keydown)': 'onKeyDown($event)',
  },
})
export class FacePlateBlurComponent implements OnDestroy {
  private readonly i18n = inject(I18nService);
  @ViewChild('previewCanvas') previewCanvasRef?: ElementRef<HTMLCanvasElement>;

  // Reactive state signals
  readonly censorMode = signal<CensorMode>('mosaic_pixelate');
  readonly mosaicBlockSize = signal<number>(16);
  readonly blurRadiusPx = signal<number>(12);
  readonly selectionMode = signal<SelectionMode>('manual_rect');
  readonly brushRadiusPx = signal<number>(20);
  readonly exportQuality = signal<number>(0.92);
  readonly exportFormat = signal<ExportImageFormat>('jpeg');
  readonly stripExif = signal<boolean>(true);
  readonly regions = signal<BlurRegion[]>([]);
  readonly isProcessing = signal<boolean>(false);
  readonly isDetecting = signal<boolean>(false);
  readonly isDragOver = signal<boolean>(false);
  readonly compareOriginal = signal<boolean>(false);
  readonly selectedRegionId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly previewUrl = signal<string | null>(null);
  readonly originalImage = signal<{
    file: File | Blob;
    name: string;
    url: string;
    size: number;
  } | null>(null);
  readonly lastResult = signal<FacePlateBlurResult | null>(null);

  private readonly undoStack = signal<BlurRegion[][]>([]);
  private readonly redoStack = signal<BlurRegion[][]>([]);
  readonly canUndo = computed(() => this.undoStack().length > 0);
  readonly canRedo = computed(() => this.redoStack().length > 0);

  private createdBlobUrls: string[] = [];
  private revokeTimers = new Set<ReturnType<typeof setTimeout>>();
  private activeWorkers = new Set<Worker>();
  private activeImageElement: HTMLImageElement | null = null;
  private cleanPreviewBuffer: { data: Uint8ClampedArray; width: number; height: number } | null = null;
  private loadRequest = 0;
  private rafPending = false;

  // Pointer drawing / moving / resizing state
  private isDrawingRect = false;
  private rectStartX = 0;
  private rectStartY = 0;
  private currentRectX = 0;
  private currentRectY = 0;

  private isDrawingBrush = false;
  private currentBrushPoints: BlurPoint[] = [];

  private movingRegionId: string | null = null;
  private moveOriginX = 0;
  private moveOriginY = 0;
  private moveStartRegion: BlurRegion | null = null;
  private moveSnapshotTaken = false;

  private resizingRegionId: string | null = null;
  private activeResizeHandle: ResizeHandle | null = null;
  private resizeStartRegion: BlurRegion | null = null;
  private resizeSnapshotTaken = false;

  ngOnDestroy(): void {
    this.loadRequest++;
    this.terminateWorkers();
    this.cleanPreviewBuffer = null;
    this.activeImageElement = null;
    this.cleanUpUrls();
  }

  private terminateWorkers(): void {
    for (const worker of this.activeWorkers) {
      try {
        worker.terminate();
      } catch {
        // ignore
      }
    }
    this.activeWorkers.clear();
  }

  private pushHistory(snapshot: BlurRegion[] = this.regions()): void {
    const clone = snapshot.map((r) => ({
      ...r,
      points: r.points ? r.points.map((p) => ({ ...p })) : undefined,
    }));
    this.undoStack.update((stack) => [...stack.slice(-(MAX_HISTORY - 1)), clone]);
    this.redoStack.set([]);
  }

  undo(): void {
    const stack = this.undoStack();
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    this.undoStack.set(stack.slice(0, -1));
    this.redoStack.update((rStack) => [
      ...rStack.slice(-(MAX_HISTORY - 1)),
      this.regions().map((r) => ({
        ...r,
        points: r.points ? r.points.map((p) => ({ ...p })) : undefined,
      })),
    ]);
    this.regions.set(prev);
    this.scheduleRender();
  }

  redo(): void {
    const stack = this.redoStack();
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    this.redoStack.set(stack.slice(0, -1));
    this.undoStack.update((uStack) => [
      ...uStack.slice(-(MAX_HISTORY - 1)),
      this.regions().map((r) => ({
        ...r,
        points: r.points ? r.points.map((p) => ({ ...p })) : undefined,
      })),
    ]);
    this.regions.set(next);
    this.scheduleRender();
  }

  toggleCompareOriginal(): void {
    this.compareOriginal.update((v) => !v);
    this.scheduleRender();
  }

  setSelectionMode(mode: SelectionMode): void {
    this.selectionMode.set(mode);
  }

  setCensorMode(mode: CensorMode): void {
    this.censorMode.set(mode);
  }

  setMosaicBlockSize(size: number): void {
    const clamped = Math.max(2, Math.min(100, Number(size) || 16));
    this.mosaicBlockSize.set(clamped);
    // Live-update mosaic regions so slider provides instant visual feedback
    if (this.regions().some((r) => r.mode === 'mosaic_pixelate')) {
      this.regions.update((list) =>
        list.map((r) => (r.mode === 'mosaic_pixelate' ? { ...r, blockSize: clamped } : r))
      );
      this.scheduleRender();
    }
  }

  setBlurRadius(radius: number): void {
    const clamped = Math.max(1, Math.min(100, Number(radius) || 12));
    this.blurRadiusPx.set(clamped);
    if (this.regions().some((r) => r.mode === 'gaussian_blur')) {
      this.regions.update((list) =>
        list.map((r) => (r.mode === 'gaussian_blur' ? { ...r, blurRadius: clamped } : r))
      );
      this.scheduleRender();
    }
  }

  setBrushRadius(radius: number): void {
    const clamped = Math.max(5, Math.min(100, Number(radius) || 20));
    this.brushRadiusPx.set(clamped);
  }

  setExportQuality(quality: number): void {
    const clamped = Math.max(0.1, Math.min(1.0, Number(quality) || 0.92));
    this.exportQuality.set(+clamped.toFixed(2));
  }

  setExportFormat(format: ExportImageFormat): void {
    this.exportFormat.set(format);
  }

  addRegion(region: Omit<BlurRegion, 'id'> & { id?: string }, recordHistory = true): string {
    if (recordHistory) this.pushHistory();
    const id = region.id || 'reg-' + Math.random().toString(36).substring(2, 9);
    const newRegion: BlurRegion = {
      ...region,
      id,
      mode: region.mode || this.censorMode(),
      blockSize: region.blockSize || this.mosaicBlockSize(),
      blurRadius: region.blurRadius || this.blurRadiusPx(),
    };
    this.regions.update((list) => [...list, newRegion]);
    this.selectedRegionId.set(id);
    this.renderCanvas();
    return id;
  }

  private getImageDimensions(): { width: number; height: number } {
    const img = this.activeImageElement;
    if (img) {
      return {
        width: img.naturalWidth || img.width || 800,
        height: img.naturalHeight || img.height || 600,
      };
    }
    return { width: 800, height: 600 };
  }

  addPresetRegion(type: 'face' | 'plate'): void {
    const { width: imgW, height: imgH } = this.getImageDimensions();
    const offset = (this.regions().length % 4) * Math.min(12, Math.floor(Math.min(imgW, imgH) * 0.04));

    if (type === 'face') {
      const w = Math.max(16, Math.min(imgW, Math.round(imgW * 0.22)));
      const h = Math.max(16, Math.min(imgH, Math.round(imgH * 0.28)));
      const x = Math.max(0, Math.min(imgW - w, Math.round((imgW - w) / 2) + offset));
      const y = Math.max(0, Math.min(imgH - h, Math.round(imgH * 0.14) + offset));
      this.addRegion({ x, y, width: w, height: h, mode: this.censorMode() });
    } else {
      const w = Math.max(20, Math.min(imgW, Math.round(imgW * 0.34)));
      const h = Math.max(12, Math.min(imgH, Math.round(imgH * 0.12)));
      const x = Math.max(0, Math.min(imgW - w, Math.round((imgW - w) / 2) + offset));
      const y = Math.max(0, Math.min(imgH - h, Math.round(imgH * 0.68) - offset));
      this.addRegion({ x, y, width: w, height: h, mode: this.censorMode() });
    }
  }

  removeRegion(id: string): void {
    this.pushHistory();
    this.regions.update((list) => list.filter((r) => r.id !== id));
    if (this.selectedRegionId() === id) this.selectedRegionId.set(null);
    this.renderCanvas();
  }

  clearAllRegions(): void {
    if (this.regions().length === 0) return;
    this.pushHistory();
    this.regions.set([]);
    this.selectedRegionId.set(null);
    this.renderCanvas();
  }

  updateRegionCoord(
    id: string,
    prop: 'x' | 'y' | 'width' | 'height',
    val: number | string
  ): void {
    const { width: imgW, height: imgH } = this.getImageDimensions();
    const raw = Math.round(Number(val) || 0);
    const clamped =
      prop === 'width'
        ? Math.max(4, Math.min(imgW, raw))
        : prop === 'height'
          ? Math.max(4, Math.min(imgH, raw))
          : prop === 'x'
            ? Math.max(0, Math.min(imgW - 4, raw))
            : Math.max(0, Math.min(imgH - 4, raw));

    this.regions.update((list) =>
      list.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, [prop]: clamped };
        if (prop === 'x' && next.x + next.width > imgW) next.width = Math.max(4, imgW - next.x);
        if (prop === 'y' && next.y + next.height > imgH) next.height = Math.max(4, imgH - next.y);
        return next;
      })
    );
    this.scheduleRender();
  }

  updateRegionMode(id: string, mode: CensorMode): void {
    this.pushHistory();
    this.regions.update((list) =>
      list.map((r) => (r.id === id ? { ...r, mode } : r))
    );
    this.renderCanvas();
  }

  // File loading & strict validation
  async handleFileSelected(file: File | Blob, name?: string): Promise<void> {
    const request = ++this.loadRequest;
    this.terminateWorkers();
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    if (file.size === 0) {
      this.errorMessage.set(this.i18n.t('tools.facePlateBlur.errorEmptyFile'));
      return;
    }

    let decodedImg: HTMLImageElement;
    try {
      decodedImg = await loadImageElement(file);
    } catch (error: unknown) {
      if (request === this.loadRequest) {
        this.errorMessage.set(
          error instanceof Error && error.message
            ? error.message
            : this.i18n.t('tools.facePlateBlur.errorInvalidImage')
        );
      }
      return;
    }

    if (request !== this.loadRequest) return;

    // Cleanly revoke previous image & preview URLs
    const prevOrig = this.originalImage()?.url;
    if (prevOrig) this.revokeBlobUrl(prevOrig);
    const prevPreview = this.previewUrl();
    if (prevPreview) {
      this.revokeBlobUrl(prevPreview);
      this.previewUrl.set(null);
    }

    this.lastResult.set(null);
    this.regions.set([]);
    this.undoStack.set([]);
    this.redoStack.set([]);
    this.selectedRegionId.set(null);
    this.compareOriginal.set(false);

    const fileName =
      name || (file instanceof File ? file.name : 'sample-photo.png');
    const url = URL.createObjectURL(file);
    this.createdBlobUrls.push(url);

    this.activeImageElement = decodedImg;
    this.cachePreviewBuffer(decodedImg);
    this.originalImage.set({
      file,
      name: fileName,
      url,
      size: file.size,
    });
    this.renderCanvas();
  }

  private cachePreviewBuffer(img: HTMLImageElement): void {
    if (isJsdomEnvironment()) {
      this.cleanPreviewBuffer = null;
      return;
    }
    const natW = img.naturalWidth || img.width || 800;
    const natH = img.naturalHeight || img.height || 600;
    const scale = Math.min(1, MAX_PREVIEW_DIM / Math.max(natW, natH));
    const pw = Math.max(1, Math.round(natW * scale));
    const ph = Math.max(1, Math.round(natH * scale));
    const temp = document.createElement('canvas');
    temp.width = pw;
    temp.height = ph;
    try {
      const ctx = temp.getContext('2d');
      if (!ctx) {
        this.cleanPreviewBuffer = null;
        return;
      }
      ctx.drawImage(img, 0, 0, pw, ph);
      const imgData = ctx.getImageData(0, 0, pw, ph);
      this.cleanPreviewBuffer = {
        data: imgData.data,
        width: pw,
        height: ph,
      };
    } catch {
      this.cleanPreviewBuffer = null;
    } finally {
      temp.width = temp.height = 0;
    }
  }

  async loadSamplePhoto(): Promise<void> {
    const sampleBlob = await createSampleCarSaleBlob();
    await this.handleFileSelected(sampleBlob, 'car-sale-sample.png');

    // Aligned directly over driver face (160, 155) and PRIV-01 plate (170, 245, 60x20)
    this.addRegion(
      { x: 138, y: 128, width: 46, height: 54, mode: 'mosaic_pixelate' },
      false
    );
    this.addRegion(
      { x: 165, y: 240, width: 70, height: 28, mode: 'blackout_box' },
      false
    );
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      void this.handleFileSelected(input.files[0]);
      input.value = '';
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(): void {
    this.isDragOver.set(false);
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      void this.handleFileSelected(event.dataTransfer.files[0]);
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (!this.originalImage()) return;
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
      return;
    }

    if (event.key === 'Escape') {
      this.isDrawingRect = false;
      this.isDrawingBrush = false;
      this.movingRegionId = null;
      this.resizingRegionId = null;
      this.selectedRegionId.set(null);
      this.scheduleRender();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) {
        this.redo();
      } else {
        this.undo();
      }
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      this.redo();
      return;
    }

    if ((event.key === 'Delete' || event.key === 'Backspace') && this.selectedRegionId()) {
      event.preventDefault();
      this.removeRegion(this.selectedRegionId()!);
    }
  }

  private getCanvasCoords(event: PointerEvent): { x: number; y: number; scale: number } | null {
    const canvas = this.previewCanvasRef?.nativeElement;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const natW = canvas.width || 800;
    const natH = canvas.height || 600;
    const coords = mapPointerToImageCoords(event.clientX, event.clientY, rect, natW, natH);
    const scale = rect.width > 0 ? natW / rect.width : 1;
    return { ...coords, scale };
  }

  private findResizeHandle(x: number, y: number, r: BlurRegion, tol: number): ResizeHandle | null {
    if (r.points && r.points.length > 0) return null;
    const corners: Array<[ResizeHandle, number, number]> = [
      ['nw', r.x, r.y],
      ['ne', r.x + r.width, r.y],
      ['sw', r.x, r.y + r.height],
      ['se', r.x + r.width, r.y + r.height],
    ];
    for (const [handle, cx, cy] of corners) {
      if (Math.abs(x - cx) <= tol && Math.abs(y - cy) <= tol) {
        return handle;
      }
    }
    return null;
  }

  // Pointer event handlers (draw, move, resize)
  onCanvasPointerDown(event: PointerEvent): void {
    if (!this.originalImage() || !this.previewCanvasRef?.nativeElement) return;
    if (event.button !== undefined && event.button !== 0) return;
    const canvas = this.previewCanvasRef.nativeElement;
    const coords = this.getCanvasCoords(event);
    if (!coords) return;

    if (this.selectionMode() === 'manual_rect') {
      const tol = HANDLE_HIT_PX * coords.scale;
      const list = this.regions();

      // 1. Check corner resize handles (top-most first)
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i];
        const handle = this.findResizeHandle(coords.x, coords.y, r, tol);
        if (handle) {
          this.selectedRegionId.set(r.id);
          this.resizingRegionId = r.id;
          this.activeResizeHandle = handle;
          this.resizeStartRegion = { ...r };
          this.resizeSnapshotTaken = false;
          canvas.setPointerCapture?.(event.pointerId);
          return;
        }
      }

      // 2. Check dragging inside an existing rectangle to move it
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i];
        if (r.points && r.points.length > 0) continue;
        if (
          coords.x >= r.x &&
          coords.x <= r.x + r.width &&
          coords.y >= r.y &&
          coords.y <= r.y + r.height
        ) {
          this.selectedRegionId.set(r.id);
          this.movingRegionId = r.id;
          this.moveOriginX = coords.x;
          this.moveOriginY = coords.y;
          this.moveStartRegion = { ...r };
          this.moveSnapshotTaken = false;
          canvas.setPointerCapture?.(event.pointerId);
          this.scheduleRender();
          return;
        }
      }

      // 3. Start drawing a new rectangle
      this.selectedRegionId.set(null);
      this.isDrawingRect = true;
      this.rectStartX = coords.x;
      this.rectStartY = coords.y;
      this.currentRectX = coords.x;
      this.currentRectY = coords.y;
      canvas.setPointerCapture?.(event.pointerId);
    } else if (this.selectionMode() === 'brush_stroke') {
      this.isDrawingBrush = true;
      this.currentBrushPoints = [{ x: coords.x, y: coords.y }];
      canvas.setPointerCapture?.(event.pointerId);
      this.scheduleRender();
    }
  }

  onCanvasPointerMove(event: PointerEvent): void {
    const canvas = this.previewCanvasRef?.nativeElement;
    if (!canvas) return;
    const coords = this.getCanvasCoords(event);
    if (!coords) return;
    const natW = canvas.width || 800;
    const natH = canvas.height || 600;

    if (this.resizingRegionId && this.activeResizeHandle && this.resizeStartRegion) {
      if (!this.resizeSnapshotTaken) {
        this.pushHistory();
        this.resizeSnapshotTaken = true;
      }
      const s = this.resizeStartRegion;
      let left = s.x;
      let top = s.y;
      let right = s.x + s.width;
      let bottom = s.y + s.height;

      if (this.activeResizeHandle.includes('w')) left = Math.max(0, Math.min(right - 8, coords.x));
      if (this.activeResizeHandle.includes('e')) right = Math.min(natW, Math.max(left + 8, coords.x));
      if (this.activeResizeHandle.includes('n')) top = Math.max(0, Math.min(bottom - 8, coords.y));
      if (this.activeResizeHandle.includes('s')) bottom = Math.min(natH, Math.max(top + 8, coords.y));

      this.regions.update((list) =>
        list.map((r) =>
          r.id === this.resizingRegionId
            ? { ...r, x: left, y: top, width: right - left, height: bottom - top }
            : r
        )
      );
      this.scheduleRender();
      return;
    }

    if (this.movingRegionId && this.moveStartRegion) {
      if (!this.moveSnapshotTaken) {
        this.pushHistory();
        this.moveSnapshotTaken = true;
      }
      const s = this.moveStartRegion;
      const dx = coords.x - this.moveOriginX;
      const dy = coords.y - this.moveOriginY;
      const nx = Math.max(0, Math.min(natW - s.width, s.x + dx));
      const ny = Math.max(0, Math.min(natH - s.height, s.y + dy));

      this.regions.update((list) =>
        list.map((r) => (r.id === this.movingRegionId ? { ...r, x: nx, y: ny } : r))
      );
      this.scheduleRender();
      return;
    }

    if (this.isDrawingRect) {
      this.currentRectX = coords.x;
      this.currentRectY = coords.y;
      this.scheduleRender();
    } else if (this.isDrawingBrush) {
      this.currentBrushPoints.push({ x: coords.x, y: coords.y });
      this.scheduleRender();
    }
  }

  onCanvasPointerUp(event: PointerEvent): void {
    const canvas = this.previewCanvasRef?.nativeElement;
    if (!canvas) return;
    try {
      canvas.releasePointerCapture?.(event.pointerId);
    } catch {
      // ignore
    }

    if (this.resizingRegionId) {
      this.resizingRegionId = null;
      this.activeResizeHandle = null;
      this.resizeStartRegion = null;
      this.resizeSnapshotTaken = false;
      this.renderCanvas();
      return;
    }

    if (this.movingRegionId) {
      this.movingRegionId = null;
      this.moveStartRegion = null;
      this.moveSnapshotTaken = false;
      this.renderCanvas();
      return;
    }

    if (this.isDrawingRect) {
      this.isDrawingRect = false;
      const rx = Math.min(this.rectStartX, this.currentRectX);
      const ry = Math.min(this.rectStartY, this.currentRectY);
      const rw = Math.abs(this.currentRectX - this.rectStartX);
      const rh = Math.abs(this.currentRectY - this.rectStartY);

      if (rw >= 6 && rh >= 6) {
        this.addRegion({
          x: rx,
          y: ry,
          width: rw,
          height: rh,
          mode: this.censorMode(),
        });
      } else {
        this.renderCanvas();
      }
    } else if (this.isDrawingBrush) {
      this.isDrawingBrush = false;
      if (this.currentBrushPoints.length > 0) {
        this.addRegion({
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          points: [...this.currentBrushPoints],
          brushRadius: this.brushRadiusPx(),
          mode: this.censorMode(),
        });
        this.currentBrushPoints = [];
      } else {
        this.renderCanvas();
      }
    }
  }

  onCanvasPointerLeave(event: PointerEvent): void {
    if (this.isDrawingRect || this.isDrawingBrush || this.movingRegionId || this.resizingRegionId) {
      this.onCanvasPointerUp(event);
    }
  }

  private scheduleRender(): void {
    if (isJsdomEnvironment()) return;
    if (this.rafPending) return;
    this.rafPending = true;
    const run = () => {
      this.rafPending = false;
      this.renderCanvas();
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(run);
    } else {
      run();
    }
  }

  // Live WYSIWYG Canvas Viewport Redraw
  renderCanvas(): void {
    if (isJsdomEnvironment() || !this.previewCanvasRef?.nativeElement) return;
    const canvas = this.previewCanvasRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!this.activeImageElement) {
      canvas.width = 400;
      canvas.height = 300;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const img = this.activeImageElement;
    const targetW = img.naturalWidth || img.width || 800;
    const targetH = img.naturalHeight || img.height || 600;
    // Always check BOTH width AND height to prevent squishing same-width different-height images
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.clearRect(0, 0, targetW, targetH);

    const regions = this.regions();
    if (this.compareOriginal() || regions.length === 0) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
    } else if (this.cleanPreviewBuffer) {
      // Apply real live mosaic / blur / blackout on fast cached preview buffer
      const buf = this.cleanPreviewBuffer;
      const sx = buf.width / targetW;
      const sy = buf.height / targetH;
      const copyData = new Uint8ClampedArray(buf.data);
      const scaledRegions: BlurRegion[] = regions.map((r) => ({
        ...r,
        x: r.x * sx,
        y: r.y * sy,
        width: r.width * sx,
        height: r.height * sy,
        blockSize: Math.max(2, Math.round((r.blockSize || this.mosaicBlockSize()) * sx)),
        blurRadius: Math.max(1, Math.round((r.blurRadius || this.blurRadiusPx()) * sx)),
        brushRadius: Math.max(2, Math.round((r.brushRadius || this.brushRadiusPx()) * sx)),
        points: r.points?.map((p) => ({ x: p.x * sx, y: p.y * sy })),
      }));
      censorImageBuffer(
        { data: copyData, width: buf.width, height: buf.height },
        scaledRegions,
        {
          censorMode: this.censorMode(),
          mosaicBlockSize: Math.max(2, Math.round(this.mosaicBlockSize() * sx)),
          blurRadiusPx: Math.max(1, Math.round(this.blurRadiusPx() * sx)),
          selectionMode: this.selectionMode(),
          brushRadiusPx: Math.max(2, Math.round(this.brushRadiusPx() * sx)),
          exportQuality: this.exportQuality(),
          exportFormat: this.exportFormat(),
          stripExif: this.stripExif(),
        }
      );

      if (buf.width === targetW && buf.height === targetH) {
        ctx.putImageData(new ImageData(copyData, buf.width, buf.height), 0, 0);
      } else {
        const tmp = document.createElement('canvas');
        tmp.width = buf.width;
        tmp.height = buf.height;
        const tCtx = tmp.getContext('2d');
        if (tCtx) {
          tCtx.putImageData(new ImageData(copyData, buf.width, buf.height), 0, 0);
          ctx.drawImage(tmp, 0, 0, targetW, targetH);
        }
        tmp.width = tmp.height = 0;
      }
    } else {
      ctx.drawImage(img, 0, 0, targetW, targetH);
    }

    // Draw lightweight dashed selection outlines & corner handles when not comparing original
    if (!this.compareOriginal()) {
      const selectedId = this.selectedRegionId();
      const handleSize = Math.max(8, Math.round(Math.min(targetW, targetH) * 0.015));

      for (const r of regions) {
        if (r.points && r.points.length > 0) continue;
        const isSelected = r.id === selectedId;
        ctx.save();
        ctx.strokeStyle = isSelected ? '#e11d48' : 'rgba(59, 130, 246, 0.85)';
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(r.x, r.y, r.width, r.height);
        ctx.setLineDash([]);

        if (isSelected || this.selectionMode() === 'manual_rect') {
          const half = handleSize / 2;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = isSelected ? '#e11d48' : '#2563eb';
          ctx.lineWidth = 1.5;
          for (const [cx, cy] of [
            [r.x, r.y],
            [r.x + r.width, r.y],
            [r.x, r.y + r.height],
            [r.x + r.width, r.y + r.height],
          ]) {
            ctx.fillRect(cx - half, cy - half, handleSize, handleSize);
            ctx.strokeRect(cx - half, cy - half, handleSize, handleSize);
          }
        }
        ctx.restore();
      }
    }

    // Live drag rectangle preview
    if (this.isDrawingRect) {
      const rx = Math.min(this.rectStartX, this.currentRectX);
      const ry = Math.min(this.rectStartY, this.currentRectY);
      const rw = Math.abs(this.currentRectX - this.rectStartX);
      const rh = Math.abs(this.currentRectY - this.rectStartY);

      ctx.save();
      ctx.fillStyle = 'rgba(59, 130, 246, 0.32)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }

    // Live brush stroke preview
    if (this.isDrawingBrush && this.currentBrushPoints.length > 0) {
      ctx.save();
      ctx.strokeStyle =
        this.censorMode() === 'blackout_box'
          ? 'rgba(0, 0, 0, 0.85)'
          : 'rgba(59, 130, 246, 0.65)';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = this.brushRadiusPx() * 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (this.currentBrushPoints.length === 1) {
        ctx.beginPath();
        ctx.arc(
          this.currentBrushPoints[0].x,
          this.currentBrushPoints[0].y,
          this.brushRadiusPx(),
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(this.currentBrushPoints[0].x, this.currentBrushPoints[0].y);
        for (let i = 1; i < this.currentBrushPoints.length; i++) {
          ctx.lineTo(this.currentBrushPoints[i].x, this.currentBrushPoints[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Auto-detection runner with zero-copy worker transfer and deduplication
  async runAutoDetection(): Promise<void> {
    const original = this.originalImage();
    if (!original || !this.activeImageElement) return;

    this.isDetecting.set(true);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    const canvas = document.createElement('canvas');
    try {
      let detected: BlurRegion[] = [];
      canvas.width = this.activeImageElement.naturalWidth || this.activeImageElement.width || 800;
      canvas.height = this.activeImageElement.naturalHeight || this.activeImageElement.height || 600;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.drawImage(this.activeImageElement, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

        if (typeof Worker !== 'undefined' && !isJsdomEnvironment()) {
          try {
            detected = await this.detectWithWorker(imgData);
          } catch {
            detected = await detectPrivacyRegions({
              data: imgData.data,
              width: canvas.width,
              height: canvas.height,
            });
          }
        } else {
          detected = await detectPrivacyRegions({
            data: imgData.data,
            width: canvas.width,
            height: canvas.height,
          });
        }
      }

      // Deduplicate against existing regions (IoU > 0.65)
      const existing = this.regions();
      const added: BlurRegion[] = [];
      for (const candidate of detected) {
        const isDuplicate =
          existing.some((e) => !e.points?.length && computeRegionIoU(e, candidate) > 0.65) ||
          added.some((a) => computeRegionIoU(a, candidate) > 0.65);
        if (!isDuplicate) {
          added.push(candidate);
        }
      }

      if (added.length > 0) {
        this.pushHistory();
        for (const reg of added) {
          this.addRegion(reg, false);
        }
        this.statusMessage.set(
          this.i18n.t('tools.facePlateBlur.detectedCount', { count: added.length })
        );
      } else {
        this.statusMessage.set(this.i18n.t('tools.facePlateBlur.detectedNone'));
      }
    } catch {
      this.errorMessage.set(this.i18n.t('tools.facePlateBlur.errorProcessing'));
    } finally {
      canvas.width = canvas.height = 0;
      this.isDetecting.set(false);
    }
  }

  private detectWithWorker(imageData: ImageData): Promise<BlurRegion[]> {
    return new Promise((resolve, reject) => {
      let worker: Worker;
      try {
        worker = new Worker(new URL('./worker', import.meta.url), {
          type: 'module',
        });
      } catch (err) {
        reject(err);
        return;
      }
      this.activeWorkers.add(worker);
      const cleanup = () => {
        worker.terminate();
        this.activeWorkers.delete(worker);
      };

      worker.onmessage = (event: MessageEvent<FacePlateBlurWorkerResponse>) => {
        if (event.data.type === 'detect') {
          cleanup();
          if (event.data.success && event.data.detectedRegions) {
            resolve(event.data.detectedRegions);
          } else {
            reject(new Error(event.data.error || 'Worker detection failed'));
          }
        }
      };

      worker.onerror = (err) => {
        cleanup();
        reject(err);
      };

      const copy = new Uint8ClampedArray(imageData.data);
      worker.postMessage(
        {
          type: 'detect',
          imageData: {
            data: copy,
            width: imageData.width,
            height: imageData.height,
          },
        } satisfies FacePlateBlurWorkerRequest,
        [copy.buffer]
      );
    });
  }

  private censorWithWorker(
    imageData: ImageData,
    regions: BlurRegion[],
    options: FacePlateBlurOptions
  ): Promise<Uint8ClampedArray> {
    return new Promise((resolve, reject) => {
      let worker: Worker;
      try {
        worker = new Worker(new URL('./worker', import.meta.url), {
          type: 'module',
        });
      } catch (err) {
        reject(err);
        return;
      }
      this.activeWorkers.add(worker);
      const cleanup = () => {
        worker.terminate();
        this.activeWorkers.delete(worker);
      };

      worker.onmessage = (event: MessageEvent<FacePlateBlurWorkerResponse>) => {
        if (event.data.type === 'censor') {
          cleanup();
          if (event.data.success && event.data.imageData) {
            resolve(event.data.imageData.data);
          } else {
            reject(new Error(event.data.error || 'Worker censoring failed'));
          }
        }
      };

      worker.onerror = (err) => {
        cleanup();
        reject(err);
      };

      const copy = new Uint8ClampedArray(imageData.data);
      worker.postMessage(
        {
          type: 'censor',
          imageData: {
            data: copy,
            width: imageData.width,
            height: imageData.height,
          },
          regions,
          options,
        } satisfies FacePlateBlurWorkerRequest,
        [copy.buffer]
      );
    });
  }

  async processImage(): Promise<void> {
    const original = this.originalImage();
    if (!original || this.isProcessing()) return;

    this.isProcessing.set(true);
    this.errorMessage.set(null);

    const options: FacePlateBlurOptions = {
      censorMode: this.censorMode(),
      mosaicBlockSize: this.mosaicBlockSize(),
      blurRadiusPx: this.blurRadiusPx(),
      selectionMode: this.selectionMode(),
      brushRadiusPx: this.brushRadiusPx(),
      exportQuality: this.exportQuality(),
      exportFormat: this.exportFormat(),
      stripExif: this.stripExif(),
      regions: this.regions(),
    };

    try {
      let result: FacePlateBlurResult;
      if (
        typeof Worker !== 'undefined' &&
        !isJsdomEnvironment() &&
        this.activeImageElement
      ) {
        const img = this.activeImageElement;
        const w = img.naturalWidth || img.width || 800;
        const h = img.naturalHeight || img.height || 600;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D unavailable');
          ctx.drawImage(img, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          const censoredPixels = await this.censorWithWorker(
            imgData,
            this.regions(),
            options
          );
          const outPixels = new Uint8ClampedArray(censoredPixels);
          ctx.putImageData(new ImageData(outPixels, w, h), 0, 0);

          const mimeType = options.exportFormat === 'png' ? 'image/png' : 'image/jpeg';
          const ext = options.exportFormat === 'png' ? 'png' : 'jpg';
          const baseName = original.name.replace(/\.[^/.]+$/, '');
          const blob = await canvasToBlobSafe(canvas, mimeType, options.exportQuality);
          result = {
            success: true,
            blob,
            fileName: `${baseName}-sanitized.${ext}`,
            fileSize: blob.size,
            mimeType,
            metadata: {
              width: w,
              height: h,
              regionsCensored: this.regions().length,
              exifStripped: true,
            },
          };
        } catch {
          result = await processPrivacyBlur(original.file, options, original.name);
        } finally {
          canvas.width = canvas.height = 0;
        }
      } else {
        result = await processPrivacyBlur(original.file, options, original.name);
      }

      if (this.originalImage() !== original) return;

      this.lastResult.set(result);

      const previewBlobUrl = URL.createObjectURL(result.blob);
      this.createdBlobUrls.push(previewBlobUrl);

      const currentPreview = this.previewUrl();
      if (currentPreview) {
        this.revokeBlobUrl(currentPreview);
      }
      this.previewUrl.set(previewBlobUrl);
      this.compareOriginal.set(false);
      this.renderCanvas();
    } catch (error: unknown) {
      this.errorMessage.set(
        error instanceof Error && error.message
          ? error.message
          : this.i18n.t('tools.facePlateBlur.errorProcessing')
      );
    } finally {
      this.isProcessing.set(false);
    }
  }

  downloadDeliverable(): void {
    const result = this.lastResult();
    if (!result) return;

    const downloadUrl = URL.createObjectURL(result.blob);
    this.createdBlobUrls.push(downloadUrl);

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = result.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    const timer = setTimeout(() => {
      this.revokeTimers.delete(timer);
      this.revokeBlobUrl(downloadUrl);
    }, 1000);
    this.revokeTimers.add(timer);
  }

  resetToDefaults(): void {
    this.loadRequest++;
    this.terminateWorkers();
    this.cleanUpUrls();
    this.censorMode.set('mosaic_pixelate');
    this.mosaicBlockSize.set(16);
    this.blurRadiusPx.set(12);
    this.selectionMode.set('manual_rect');
    this.brushRadiusPx.set(20);
    this.exportQuality.set(0.92);
    this.exportFormat.set('jpeg');
    this.stripExif.set(true);
    this.regions.set([]);
    this.undoStack.set([]);
    this.redoStack.set([]);
    this.selectedRegionId.set(null);
    this.compareOriginal.set(false);
    this.errorMessage.set(null);
    this.statusMessage.set(null);
    this.isDragOver.set(false);
    this.previewUrl.set(null);
    this.originalImage.set(null);
    this.activeImageElement = null;
    this.cleanPreviewBuffer = null;
    this.lastResult.set(null);
    this.renderCanvas();
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  private revokeBlobUrl(url: string): void {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
    const idx = this.createdBlobUrls.indexOf(url);
    if (idx !== -1) {
      this.createdBlobUrls.splice(idx, 1);
    }
  }

  private cleanUpUrls(): void {
    for (const timer of this.revokeTimers) {
      clearTimeout(timer);
    }
    this.revokeTimers.clear();
    for (const url of this.createdBlobUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    this.createdBlobUrls = [];
  }
}
