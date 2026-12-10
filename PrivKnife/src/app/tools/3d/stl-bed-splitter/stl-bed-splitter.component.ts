import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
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
import { SAMPLE_MESH_PRESETS } from './test-fixtures';
import {
  BED_PRESETS,
  BedPreset,
  BedSplitterExportFormat,
  BedSplitterMetrics,
  BedSplitterOptions,
  BedSplitterWorkerRequest,
  BedSplitterWorkerResponse,
  ConnectorType,
  CutAxis,
  DEFAULT_BED_SPLITTER_OPTIONS,
  DowelProfile,
  InputMeshUnits,
  PreviewPartPayload,
  SampleMeshId,
  SplitMode,
  SplitPlanePreview,
} from './types';
import {
  BedSplitterWorkerState,
  createBedSplitterWorkerState,
  handleBedSplitterWorkerMessage,
} from './worker';

@Component({
  selector: 'app-stl-bed-splitter',
  standalone: true,
  imports: [Badge, BuildPlateToolbarComponent, Button, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './stl-bed-splitter.component.html',
  styleUrl: './stl-bed-splitter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StlBedSplitterComponent implements AfterViewInit, OnDestroy {
  @ViewChild('viewportContainer', { static: false })
  viewportContainer?: ElementRef<HTMLDivElement>;

  readonly options = signal<BedSplitterOptions>({ ...DEFAULT_BED_SPLITTER_OPTIONS });
  readonly activeSampleId = signal<SampleMeshId | null>('sword_guard');
  readonly activeFileName = signal<string>('');
  readonly metrics = signal<BedSplitterMetrics | null>(null);
  readonly errorKey = signal<string | null>(null);
  readonly isBusy = signal<boolean>(false);
  readonly progress = signal<number>(0);
  readonly wireframe = signal<boolean>(false);
  readonly noWebgl = signal<boolean>(false);
  readonly largeMeshWarning = signal<boolean>(false);

  readonly samplePresets = SAMPLE_MESH_PRESETS;
  readonly bedPresets = BED_PRESETS;
  readonly activeBedPresetId = computed(() => {
    const o = this.options();
    return (
      BED_PRESETS.find(
        (b) => b.widthMm === o.bedWidthMm && b.depthMm === o.bedDepthMm && b.heightMm === o.bedHeightMm
      )?.id ?? 'custom'
    );
  });

  readonly createdObjectUrls: string[] = [];

  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private controls: OrbitControls | null = null;
  private previewGroup: THREE.Group | null = null;
  private planeGroup: THREE.Group | null = null;
  private gridHelper: THREE.GridHelper | null = null;
  private buildPlateOverlay: BuildPlateOverlay | null = null;
  private readonly buildPlateProfile = inject(BuildPlateProfileService);
  readonly buildPlateFit = signal<BuildPlateFitResult | null>(null);
  private resizeObserver: ResizeObserver | null = null;

  private worker: Worker | null = null;
  private fallbackState: BedSplitterWorkerState | null = null;
  private requestCounter = 0;
  private activeRequestId = 0;
  private resliceTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPlanes: SplitPlanePreview[] = [];

  constructor() {
    effect(() => {
      this.syncBuildPlate();
    });
  }

  ngAfterViewInit(): void {
    this.initThree();
    this.loadSample('sword_guard');
  }

  ngOnDestroy(): void {
    if (this.resliceTimer !== null) {
      clearTimeout(this.resliceTimer);
      this.resliceTimer = null;
    }
    this.terminateWorker();
    this.fallbackState?.dispose();
    this.fallbackState = null;
    this.revokeAllObjectUrls();
    this.disposeSceneMeshes();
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

  loadSample(sampleId: SampleMeshId): void {
    this.activeSampleId.set(sampleId);
    this.activeFileName.set('');
    this.dispatchRequest({
      id: ++this.requestCounter,
      type: 'load-sample',
      sampleId,
      options: this.options(),
    });
  }

  onFilesSelected(files: File[]): void {
    const file = files[0];
    if (!file) return;
    this.activeSampleId.set(null);
    this.activeFileName.set(file.name);
    this.errorKey.set(null);
    this.isBusy.set(true);
    this.progress.set(5);

    void file
      .arrayBuffer()
      .then((buffer) => {
        this.dispatchRequest(
          {
            id: ++this.requestCounter,
            type: 'load-file',
            buffer,
            fileName: file.name,
            options: this.options(),
          },
          [buffer]
        );
      })
      .catch(() => {
        this.isBusy.set(false);
        this.errorKey.set('corruptMesh');
      });
  }

  onDropzoneRejected(reason: string): void {
    this.errorKey.set(reason.toLowerCase().includes('size') ? 'meshTooLarge' : 'unsupportedFormat');
  }

  applyBedPreset(presetId: string): void {
    const preset: BedPreset | undefined = BED_PRESETS.find((b) => b.id === presetId);
    if (!preset) return;
    this.options.update((curr) => ({
      ...curr,
      bedWidthMm: preset.widthMm,
      bedDepthMm: preset.depthMm,
      bedHeightMm: preset.heightMm,
    }));
    this.queueReslice();
  }

  updateOption<K extends keyof BedSplitterOptions>(key: K, value: BedSplitterOptions[K]): void {
    this.options.update((curr) => ({ ...curr, [key]: value }));
    if (key === 'explodedGapMm') {
      this.applyExplodedOffsets();
      this.renderScene();
      return;
    }
    if (key === 'inputUnits' && !this.activeSampleId()) {
      // Re-scale is only needed if user re-drops; keep reslice deterministic
      this.queueReslice();
      return;
    }
    this.queueReslice();
  }

  onModeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as SplitMode;
    this.updateOption('mode', value);
  }

  onAxisChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as CutAxis;
    this.updateOption('cutAxis', value);
  }

  onConnectorChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as ConnectorType;
    this.updateOption('connectorType', value);
  }

  onDowelProfileChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as DowelProfile;
    this.updateOption('dowelProfile', value);
  }

  onUnitsChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as InputMeshUnits;
    this.updateOption('inputUnits', value);
  }

  onBedPresetSelect(event: Event): void {
    this.applyBedPreset((event.target as HTMLSelectElement).value);
  }

  onNumberChange(key: keyof BedSplitterOptions, event: Event, isFloat = false): void {
    const raw = (event.target as HTMLInputElement).value;
    const parsed = isFloat ? parseFloat(raw) : parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    this.updateOption(key, parsed as never);
  }

  onCheckboxChange(key: keyof BedSplitterOptions, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.updateOption(key, checked as never);
  }

  toggleWireframe(): void {
    this.wireframe.update((on) => !on);
    const wf = this.wireframe();
    if (this.previewGroup) {
      for (const child of this.previewGroup.children) {
        const mesh = child as THREE.Mesh;
        if (mesh.material && 'wireframe' in mesh.material) {
          (mesh.material as THREE.MeshStandardMaterial).wireframe = wf;
        }
      }
    }
    this.renderScene();
  }

  resetCamera(): void {
    if (!this.camera || !this.controls || !this.previewGroup) return;
    const box = new THREE.Box3().setFromObject(this.previewGroup);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const extent = Math.max(40, box.getSize(new THREE.Vector3()).length());
    const distance = extent * Math.max(1, 1 / this.camera.aspect) * 1.25;
    this.camera.position.copy(center).addScaledVector(new THREE.Vector3(0.65, -1, 0.8).normalize(), distance);
    this.controls.target.copy(center);
    this.controls.update();
    this.renderScene();
  }

  download(format: BedSplitterExportFormat): void {
    if (!this.metrics() || this.isBusy()) return;
    this.dispatchRequest({
      id: ++this.requestCounter,
      type: 'export',
      format,
      options: this.options(),
    });
  }

  formatFixed(value: number | undefined, digits: number): string {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '0';
    return value.toFixed(digits);
  }

  private queueReslice(): void {
    if (this.resliceTimer !== null) clearTimeout(this.resliceTimer);
    this.resliceTimer = setTimeout(() => {
      this.resliceTimer = null;
      this.dispatchRequest({
        id: ++this.requestCounter,
        type: 'reslice',
        options: this.options(),
      });
    }, 120);
  }

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') return null;
    try {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<BedSplitterWorkerResponse>) => {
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

  private dispatchRequest(request: BedSplitterWorkerRequest, transfers: Transferable[] = []): void {
    this.activeRequestId = request.id;
    this.isBusy.set(true);
    this.progress.set(10);
    this.errorKey.set(null);

    const worker = this.ensureWorker();
    if (worker) {
      worker.postMessage(request, transfers);
      return;
    }

    if (!this.fallbackState) {
      this.fallbackState = createBedSplitterWorkerState();
    }
    void handleBedSplitterWorkerMessage(
      request,
      (msg) => this.handleWorkerResponse(msg),
      this.fallbackState
    );
  }

  private handleWorkerResponse(msg: BedSplitterWorkerResponse): void {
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
      this.largeMeshWarning.set(msg.largeMeshWarning);
      this.lastPlanes = msg.planes;
      this.updatePreviewMeshes(msg.parts, msg.planes);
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
      this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 5000);
      this.camera.up.set(0, 0, 1);
      this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false);
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'STL Bed Splitter 3D Preview');
      canvas.tabIndex = 0;
      host.append(canvas);

      this.controls = new OrbitControls(this.camera, canvas);
      this.controls.listenToKeyEvents(canvas);
      this.controls.addEventListener('change', this.renderScene);

      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, 2.1));
      const key = new THREE.DirectionalLight(0xffffff, 2.4);
      key.position.set(120, -180, 240);
      this.scene.add(key);

      this.previewGroup = new THREE.Group();
      this.planeGroup = new THREE.Group();
      this.scene.add(this.previewGroup, this.planeGroup);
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

  private updatePreviewMeshes(parts: PreviewPartPayload[], planes: SplitPlanePreview[]): void {
    if (!this.scene || !this.previewGroup || !this.planeGroup) return;
    this.disposeSceneMeshes();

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
        roughness: 0.58,
        wireframe: this.wireframe(),
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.userData = { gridCoord: part.gridCoord, isDowelPlate: part.isDowelPlate };
      this.previewGroup.add(mesh);
    }

    this.applyExplodedOffsets();
    this.rebuildPlanes(planes);

    const box = new THREE.Box3().setFromObject(this.previewGroup);
    const size = box.getSize(new THREE.Vector3());
    const gridSize = Math.ceil(Math.max(size.x, size.y, 120) / 40) * 40 + 40;
    this.gridHelper = new THREE.GridHelper(gridSize, Math.max(6, gridSize / 20), 0x94a3b8, 0x475569);
    this.gridHelper.rotateX(Math.PI / 2);
    this.gridHelper.position.z = -0.1;
    this.scene.add(this.gridHelper);

    this.syncBuildPlate();
    this.resetCamera();
  }

  private syncBuildPlate(): void {
    const m = this.metrics();
    const fallback = m
      ? { widthMm: m.originalWidthMm, depthMm: m.originalDepthMm, heightMm: m.originalHeightMm }
      : null;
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

  private applyExplodedOffsets(): void {
    if (!this.previewGroup) return;
    const gap = this.options().explodedGapMm;
    const bodyChildren = this.previewGroup.children.filter((c) => !c.userData['isDowelPlate']);
    if (bodyChildren.length === 0) return;

    let maxX = 0;
    let maxY = 0;
    let maxZ = 0;
    for (const c of bodyChildren) {
      const [ix, iy, iz] = (c.userData['gridCoord'] as [number, number, number]) ?? [0, 0, 0];
      maxX = Math.max(maxX, ix);
      maxY = Math.max(maxY, iy);
      maxZ = Math.max(maxZ, iz);
    }

    for (const child of bodyChildren) {
      const [ix, iy, iz] = (child.userData['gridCoord'] as [number, number, number]) ?? [0, 0, 0];
      child.position.set((ix - maxX / 2) * gap, (iy - maxY / 2) * gap, iz * gap);
    }
    this.rebuildPlanes(this.lastPlanes);
  }

  private rebuildPlanes(planes: SplitPlanePreview[]): void {
    if (!this.planeGroup) return;
    while (this.planeGroup.children.length > 0) {
      const obj = this.planeGroup.children[0] as THREE.Mesh;
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
      this.planeGroup.remove(obj);
    }
    if (this.options().explodedGapMm > 0) return;

    for (const p of planes) {
      const spanA = Math.max(10, p.maxA - p.minA + 16);
      const spanB = Math.max(10, p.maxB - p.minB + 16);
      const midA = (p.minA + p.maxA) / 2;
      const midB = (p.minB + p.maxB) / 2;
      const geom = new THREE.PlaneGeometry(spanA, spanB);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geom, mat);
      if (p.axis === 'x') {
        mesh.rotateY(Math.PI / 2);
        mesh.position.set(p.positionMm, midA, midB);
      } else if (p.axis === 'y') {
        mesh.rotateX(Math.PI / 2);
        mesh.position.set(midA, p.positionMm, midB);
      } else {
        mesh.position.set(midA, midB, p.positionMm);
      }
      this.planeGroup.add(mesh);
    }
  }

  private disposeSceneMeshes(): void {
    if (this.previewGroup) {
      while (this.previewGroup.children.length > 0) {
        const obj = this.previewGroup.children[0] as THREE.Mesh;
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
        this.previewGroup.remove(obj);
      }
    }
    if (this.planeGroup) {
      while (this.planeGroup.children.length > 0) {
        const obj = this.planeGroup.children[0] as THREE.Mesh;
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
        this.planeGroup.remove(obj);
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
