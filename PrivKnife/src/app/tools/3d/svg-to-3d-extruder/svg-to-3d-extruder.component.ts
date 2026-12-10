import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Badge, Button, Card, Dropzone, ProgressBar } from '../../../components';
import { TranslatePipe } from '../../../core/i18n';
import { BuildPlateOverlay, syncBuildPlateOverlay } from '../shared/build-plate-overlay';
import { BuildPlateProfileService } from '../shared/build-plate-profile.service';
import { BuildPlateToolbarComponent } from '../shared/build-plate-toolbar.component';
import type { BuildPlateFitResult } from '../shared/build-plate-types';
import { buildDefaultLayerConfigs } from './engine';
import { extractSvgColorLayers, sanitizeSvgInput } from './svg-parse';
import { STARTER_SVG_PRESETS, StarterSvgPreset } from './test-fixtures';
import {
  BackingShape,
  BadgeMountType,
  DEFAULT_SVG_TO_3D_OPTIONS,
  ExtractedSvgData,
  KeyringPosition,
  LayerReliefMode,
  MAGNET_PRESETS,
  StarterSvgId,
  SvgColorLayerConfig,
  SvgExtruderWorkerRequest,
  SvgExtruderWorkerResponse,
  SvgExtrudeMode,
  SvgPreviewPartPayload,
  SvgTo3dMetrics,
  SvgTo3dOptions,
} from './types';
import { handleSvgExtruderWorkerMessage } from './worker';

@Component({
  selector: 'app-svg-to-3d-extruder',
  standalone: true,
  imports: [Badge, BuildPlateToolbarComponent, Button, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './svg-to-3d-extruder.component.html',
  styleUrl: './svg-to-3d-extruder.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SvgTo3dExtruderComponent implements AfterViewInit, OnDestroy {
  @ViewChild('viewportContainer', { static: false })
  viewportContainer?: ElementRef<HTMLDivElement>;

  readonly options = signal<SvgTo3dOptions>({ ...DEFAULT_SVG_TO_3D_OPTIONS });
  readonly activeStarterId = signal<StarterSvgId | null>('maker_shield');
  readonly activeFileName = signal<string>('');
  readonly showPastePanel = signal<boolean>(false);
  readonly pastedSvgText = signal<string>('');
  readonly extracted = signal<ExtractedSvgData | null>(null);
  readonly metrics = signal<SvgTo3dMetrics | null>(null);
  readonly errorKey = signal<string | null>(null);
  readonly isBusy = signal<boolean>(false);
  readonly progress = signal<number>(0);
  readonly wireframe = signal<boolean>(false);
  readonly bottomView = signal<boolean>(false);
  readonly noWebgl = signal<boolean>(false);

  readonly starterPresets = STARTER_SVG_PRESETS;
  readonly magnetPresets = MAGNET_PRESETS;
  readonly createdObjectUrls: string[] = [];

  private rawSanitizedSvg = '';
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private controls: OrbitControls | null = null;
  private previewGroup: THREE.Group | null = null;
  private gridHelper: THREE.GridHelper | null = null;
  private buildPlateOverlay: BuildPlateOverlay | null = null;
  private readonly buildPlateProfile = inject(BuildPlateProfileService);
  readonly buildPlateFit = signal<BuildPlateFitResult | null>(null);
  private resizeObserver: ResizeObserver | null = null;

  private worker: Worker | null = null;
  private requestCounter = 0;
  private activeRequestId = 0;
  private rebuildTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      this.syncBuildPlate();
    });
  }

  ngAfterViewInit(): void {
    this.initThree();
    this.applyStarterPreset(STARTER_SVG_PRESETS[0]);
  }

  ngOnDestroy(): void {
    if (this.rebuildTimer !== null) {
      clearTimeout(this.rebuildTimer);
      this.rebuildTimer = null;
    }
    this.terminateWorker();
    this.revokeAllObjectUrls();
    this.disposePreviewGroup();
    this.buildPlateOverlay?.dispose();
    this.buildPlateOverlay = null;

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controls?.removeEventListener('change', this.renderScene);
    this.controls?.dispose();
    this.controls = null;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
  }

  applyStarterPreset(preset: StarterSvgPreset): void {
    this.activeStarterId.set(preset.id);
    this.activeFileName.set('');
    this.options.update((o) => ({
      ...o,
      mode: preset.recommendedMode,
      backingShape: preset.recommendedMode === 'flush_inlay' ? 'circle' : preset.id === 'maker_shield' ? 'shield' : 'rounded_rect',
    }));
    this.loadSvgMarkup(preset.svg);
  }

  onFilesSelected(files: File[]): void {
    const file = files[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      this.errorKey.set('invalidSvg');
      return;
    }
    this.activeStarterId.set(null);
    this.activeFileName.set(file.name);
    void file.text().then(
      (text) => this.loadSvgMarkup(text),
      () => this.errorKey.set('invalidSvg')
    );
  }

  onDropzoneRejected(reason: string): void {
    this.errorKey.set(reason.toLowerCase().includes('size') ? 'svgTooLarge' : 'invalidSvg');
  }

  togglePastePanel(): void {
    this.showPastePanel.update((v) => !v);
  }

  onPasteInput(event: Event): void {
    this.pastedSvgText.set((event.target as HTMLTextAreaElement).value);
  }

  applyPastedSvg(): void {
    this.activeStarterId.set(null);
    this.activeFileName.set('pasted-artwork.svg');
    this.loadSvgMarkup(this.pastedSvgText());
  }

  loadSvgMarkup(rawSvg: string): void {
    try {
      const sanitized = sanitizeSvgInput(rawSvg);
      this.rawSanitizedSvg = sanitized;
      const data = extractSvgColorLayers(sanitized, this.options().colorMergeThreshold);
      this.extracted.set(data);
      const layerConfigs = buildDefaultLayerConfigs(data, this.options().mode);
      this.options.update((o) => ({ ...o, layers: layerConfigs }));
      this.errorKey.set(null);
      this.dispatchBuild('preview');
    } catch (err) {
      const known =
        err instanceof Error &&
        ['emptySvg', 'svgTooLarge', 'invalidSvg', 'emptySvgGeometry'].includes(err.message);
      this.errorKey.set(known ? err.message : 'invalidSvg');
    }
  }

  applyMagnetPreset(diameterMm: number, thicknessMm: number): void {
    this.options.update((curr) => ({
      ...curr,
      magnetDiameterMm: diameterMm,
      magnetThicknessMm: thicknessMm,
      baseThicknessMm: Math.max(curr.baseThicknessMm, thicknessMm + 1.2),
    }));
    this.queueRebuild();
  }

  updateOption<K extends keyof SvgTo3dOptions>(key: K, value: SvgTo3dOptions[K]): void {
    if (key === 'colorMergeThreshold' && this.rawSanitizedSvg) {
      this.options.update((curr) => ({ ...curr, [key]: value }));
      this.loadSvgMarkup(this.rawSanitizedSvg);
      return;
    }
    this.options.update((curr) => {
      const next = { ...curr, [key]: value };
      if (key === 'mode') {
        const mode = value as SvgExtrudeMode;
        next.layers = curr.layers.map((l) => ({
          ...l,
          relief: mode === 'flush_inlay' ? 'flush' : l.relief === 'flush' ? 'embossed' : l.relief,
        }));
      }
      return next;
    });
    this.queueRebuild();
  }

  updateLayer(
    layerId: string,
    patch: Partial<Pick<SvgColorLayerConfig, 'visible' | 'filamentHex' | 'relief' | 'heightMm'>>
  ): void {
    this.options.update((curr) => ({
      ...curr,
      layers: curr.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
    }));
    this.queueRebuild();
  }

  onModeChange(event: Event): void {
    this.updateOption('mode', (event.target as HTMLSelectElement).value as SvgExtrudeMode);
  }

  onShapeChange(event: Event): void {
    this.updateOption('backingShape', (event.target as HTMLSelectElement).value as BackingShape);
  }

  onKeyringPosChange(event: Event): void {
    this.updateOption('keyringPosition', (event.target as HTMLSelectElement).value as KeyringPosition);
  }

  onMountTypeChange(event: Event): void {
    this.updateOption('mountType', (event.target as HTMLSelectElement).value as BadgeMountType);
  }

  onNumberChange(key: keyof SvgTo3dOptions, event: Event, isFloat = false): void {
    const raw = (event.target as HTMLInputElement).value;
    const parsed = isFloat ? parseFloat(raw) : parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    this.updateOption(key, parsed as never);
  }

  onColorChange(key: 'baseColorHex', event: Event): void {
    this.updateOption(key, (event.target as HTMLInputElement).value);
  }

  onCheckboxChange(key: keyof SvgTo3dOptions, event: Event): void {
    this.updateOption(key, (event.target as HTMLInputElement).checked as never);
  }

  onLayerVisible(layerId: string, event: Event): void {
    this.updateLayer(layerId, { visible: (event.target as HTMLInputElement).checked });
  }

  onLayerColor(layerId: string, event: Event): void {
    this.updateLayer(layerId, { filamentHex: (event.target as HTMLInputElement).value.toUpperCase() });
  }

  onLayerRelief(layerId: string, event: Event): void {
    this.updateLayer(layerId, { relief: (event.target as HTMLSelectElement).value as LayerReliefMode });
  }

  onLayerHeight(layerId: string, event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    if (!Number.isFinite(val)) return;
    this.updateLayer(layerId, { heightMm: val });
  }

  toggleWireframe(): void {
    this.wireframe.update((w) => !w);
    const wf = this.wireframe();
    if (this.previewGroup) {
      for (const child of this.previewGroup.children) {
        const m = (child as THREE.Mesh).material;
        if (m && 'wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = wf;
        }
      }
    }
    this.renderScene();
  }

  toggleBottomView(): void {
    this.bottomView.update((b) => !b);
    this.resetCamera();
  }

  resetCamera(): void {
    if (!this.camera || !this.controls || !this.previewGroup) return;
    const box = new THREE.Box3().setFromObject(this.previewGroup);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const extent = Math.max(25, box.getSize(new THREE.Vector3()).length());
    const dist = extent * Math.max(1, 1 / this.camera.aspect) * 1.35;
    const dir = this.bottomView()
      ? new THREE.Vector3(0.15, -0.5, -1.0).normalize()
      : new THREE.Vector3(0.4, -0.85, 0.95).normalize();
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.controls.target.copy(center);
    this.controls.update();
    this.renderScene();
  }

  download(format: '3mf' | 'stl'): void {
    if (!this.extracted() || this.isBusy()) return;
    this.dispatchBuild('export', format);
  }

  formatFixed(value: number | undefined, digits: number): string {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '0';
    return value.toFixed(digits);
  }

  private queueRebuild(): void {
    if (!this.extracted()) return;
    if (this.rebuildTimer !== null) clearTimeout(this.rebuildTimer);
    this.rebuildTimer = setTimeout(() => {
      this.rebuildTimer = null;
      this.dispatchBuild('preview');
    }, 100);
  }

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') return null;
    try {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<SvgExtruderWorkerResponse>) => {
        this.handleWorkerResponse(data);
      };
      worker.onerror = () => {
        this.isBusy.set(false);
        this.errorKey.set('generationError');
        this.terminateWorker();
      };
      this.worker = worker;
      return worker;
    } catch {
      return null;
    }
  }

  private terminateWorker(): void {
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
      this.worker = null;
    }
  }

  private dispatchBuild(type: 'preview' | 'export', format: '3mf' | 'stl' = '3mf'): void {
    const ext = this.extracted();
    if (!ext) return;

    const id = ++this.requestCounter;
    this.activeRequestId = id;
    this.isBusy.set(true);
    this.progress.set(10);
    this.errorKey.set(null);

    const request: SvgExtruderWorkerRequest =
      type === 'export'
        ? { id, type: 'export', format, extracted: ext, options: this.options() }
        : { id, type: 'preview', extracted: ext, options: this.options() };

    const worker = this.ensureWorker();
    if (worker) {
      worker.postMessage(request);
      return;
    }

    void handleSvgExtruderWorkerMessage(request, (msg) => this.handleWorkerResponse(msg));
  }

  private handleWorkerResponse(msg: SvgExtruderWorkerResponse): void {
    if (msg.id !== this.activeRequestId) return;

    if (msg.type === 'progress') {
      this.progress.set(msg.percent);
      return;
    }

    this.isBusy.set(false);
    if (msg.type === 'error') {
      this.errorKey.set(msg.errorKey);
      return;
    }

    this.metrics.set(msg.metrics);
    if (msg.type === 'preview') {
      this.updatePreviewMeshes(msg.parts);
      return;
    }

    this.triggerDownload(msg.buffer, msg.fileName, msg.mimeType);
  }

  private triggerDownload(buffer: ArrayBuffer, fileName: string, mimeType: string): void {
    const url = URL.createObjectURL(new Blob([buffer], { type: mimeType }));
    this.createdObjectUrls.push(url);
    const link = document.createElement('a');
    try {
      link.href = url;
      link.download = fileName;
      link.click();
    } finally {
      URL.revokeObjectURL(url);
      const idx = this.createdObjectUrls.indexOf(url);
      if (idx >= 0) this.createdObjectUrls.splice(idx, 1);
    }
  }

  private revokeAllObjectUrls(): void {
    this.createdObjectUrls.splice(0).forEach((url) => URL.revokeObjectURL(url));
  }

  private initThree(): void {
    const host = this.viewportContainer?.nativeElement;
    if (!host || typeof WebGL2RenderingContext === 'undefined') {
      this.noWebgl.set(true);
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
      if (!context) {
        this.noWebgl.set(true);
        return;
      }
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 4000);
      this.camera.up.set(0, 0, 1);
      this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false);
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'SVG to 3D Extruder Preview');
      canvas.tabIndex = 0;
      host.append(canvas);

      this.controls = new OrbitControls(this.camera, canvas);
      this.controls.listenToKeyEvents(canvas);
      this.controls.addEventListener('change', this.renderScene);

      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, 2.2));
      const key = new THREE.DirectionalLight(0xffffff, 2.3);
      key.position.set(80, -140, 200);
      this.scene.add(key);

      this.previewGroup = new THREE.Group();
      this.scene.add(this.previewGroup);
      this.buildPlateOverlay = new BuildPlateOverlay(this.scene, { upAxis: 'z' });
      this.syncBuildPlate();

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          if (!this.camera || !this.renderer) return;
          const w = Math.max(1, host.clientWidth);
          const h = Math.max(1, host.clientHeight);
          this.camera.aspect = w / h;
          this.camera.updateProjectionMatrix();
          this.renderer.setSize(w, h, false);
          this.renderScene();
        });
        this.resizeObserver.observe(host);
      }
    } catch {
      this.noWebgl.set(true);
    }
  }

  private updatePreviewMeshes(parts: SvgPreviewPartPayload[]): void {
    if (!this.scene || !this.previewGroup) return;
    this.disposePreviewGroup();

    for (const part of parts) {
      const geom = new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(part.positions), 3)
      );
      if (part.indices) {
        geom.setIndex(new THREE.BufferAttribute(new Uint32Array(part.indices), 1));
      }
      geom.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: part.colorHex,
        roughness: 0.55,
        wireframe: this.wireframe(),
      });
      this.previewGroup.add(new THREE.Mesh(geom, mat));
    }

    const box = new THREE.Box3().setFromObject(this.previewGroup);
    const size = box.getSize(new THREE.Vector3());
    const gridSize = Math.ceil(Math.max(size.x, size.y, 40) / 20) * 20 + 20;
    this.gridHelper = new THREE.GridHelper(gridSize, Math.max(4, gridSize / 10), 0x94a3b8, 0x475569);
    this.gridHelper.rotateX(Math.PI / 2);
    this.gridHelper.position.z = -0.05;
    this.scene.add(this.gridHelper);

    this.syncBuildPlate();
    this.resetCamera();
  }

  private syncBuildPlate(): void {
    const m = this.metrics();
    const fallback = m ? { widthMm: m.widthMm, depthMm: m.depthMm, heightMm: m.heightMm } : null;
    this.buildPlateFit.set(
      syncBuildPlateOverlay(
        this.buildPlateOverlay,
        this.buildPlateProfile.profile(),
        this.previewGroup,
        this.gridHelper,
        fallback
      )
    );
    this.renderScene();
  }

  private disposePreviewGroup(): void {
    if (this.previewGroup) {
      while (this.previewGroup.children.length > 0) {
        const obj = this.previewGroup.children[0] as THREE.Mesh;
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
        this.previewGroup.remove(obj);
      }
    }
    if (this.gridHelper) {
      this.gridHelper.removeFromParent();
      this.gridHelper.dispose();
      this.gridHelper = null;
    }
  }

  private readonly renderScene = (): void => {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  };
}
