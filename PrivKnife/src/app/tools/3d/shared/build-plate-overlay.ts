import * as THREE from 'three';
import { clampCustomProfile, evaluateBuildPlateFit, profileForPreset } from './build-plate-fit';
import {
  BuildPlateFitResult,
  BuildPlateProfile,
  ModelDimensionsMm,
} from './build-plate-types';

export interface BuildPlateOverlayOptions {
  upAxis: 'z' | 'y';
  surfaceOffsetMm?: number;
}

const FIT_BORDER_HEX = 0x16a34a;
const FIT_SURFACE_HEX = 0x22c55e;
const OVERFLOW_BORDER_HEX = 0xdc2626;
const OVERFLOW_SURFACE_HEX = 0xef4444;
const MINOR_GRID_HEX = 0x64748b;
const MAJOR_GRID_HEX = 0x94a3b8;

export class BuildPlateOverlay {
  private readonly group = new THREE.Group();
  private readonly upAxis: 'z' | 'y';
  private readonly offset: number;
  private attached = false;

  constructor(
    private readonly scene: THREE.Scene,
    options: BuildPlateOverlayOptions
  ) {
    this.upAxis = options.upAxis;
    this.offset = options.surfaceOffsetMm ?? -0.06;
    this.group.name = 'privknife-build-plate-overlay';
    if (this.upAxis === 'y') {
      this.group.rotation.x = -Math.PI / 2;
    }
  }

  update(
    rawProfile: BuildPlateProfile,
    boundsOrDims: THREE.Box3 | ModelDimensionsMm | null
  ): BuildPlateFitResult {
    this.clearMeshes();

    let dims: ModelDimensionsMm = { widthMm: 0, depthMm: 0, heightMm: 0 };
    let centerX = 0;
    let centerDepth = 0;
    let baseAltitude = 0;

    if (boundsOrDims && 'getSize' in boundsOrDims) {
      if (!boundsOrDims.isEmpty()) {
        const size = boundsOrDims.getSize(new THREE.Vector3());
        const center = boundsOrDims.getCenter(new THREE.Vector3());
        if (this.upAxis === 'z') {
          dims = { widthMm: size.x, depthMm: size.y, heightMm: size.z };
          centerX = center.x;
          centerDepth = center.y;
          baseAltitude = boundsOrDims.min.z;
        } else {
          dims = { widthMm: size.x, depthMm: size.z, heightMm: size.y };
          centerX = center.x;
          centerDepth = center.z;
          baseAltitude = boundsOrDims.min.y;
        }
      }
    } else if (boundsOrDims) {
      dims = boundsOrDims;
    }

    const fit = evaluateBuildPlateFit(dims, rawProfile);
    if (!fit.active) {
      this.detach();
      return fit;
    }

    const profile =
      rawProfile.presetId === 'custom'
        ? clampCustomProfile(rawProfile)
        : profileForPreset(rawProfile.presetId, rawProfile.showVolumeCage);

    const w = profile.widthMm;
    const d = profile.depthMm;
    const h = profile.heightMm;
    const hw = w / 2;
    const hd = d / 2;

    if (!this.attached) {
      this.scene.add(this.group);
      this.attached = true;
    }

    if (this.upAxis === 'z') {
      this.group.position.set(centerX, centerDepth, baseAltitude + this.offset);
    } else {
      this.group.position.set(centerX, baseAltitude + this.offset, centerDepth);
    }

    // 1. Translucent bed surface plane
    const plateGeo = new THREE.PlaneGeometry(w, d);
    const plateMat = new THREE.MeshBasicMaterial({
      color: fit.fits ? FIT_SURFACE_HEX : OVERFLOW_SURFACE_HEX,
      transparent: true,
      opacity: fit.fits ? 0.08 : 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.group.add(new THREE.Mesh(plateGeo, plateMat));

    // 2. Clipped 10mm minor & 50mm major rectangular bed grid
    const minorPts: number[] = [];
    const majorPts: number[] = [];
    for (let x = -hw; x <= hw + 0.01; x += 10) {
      const clampedX = Math.min(hw, Math.max(-hw, x));
      const isMajor = Math.abs(Math.round(x) % 50) < 0.01;
      const target = isMajor ? majorPts : minorPts;
      target.push(clampedX, -hd, 0.02, clampedX, hd, 0.02);
    }
    for (let y = -hd; y <= hd + 0.01; y += 10) {
      const clampedY = Math.min(hd, Math.max(-hd, y));
      const isMajor = Math.abs(Math.round(y) % 50) < 0.01;
      const target = isMajor ? majorPts : minorPts;
      target.push(-hw, clampedY, 0.02, hw, clampedY, 0.02);
    }

    if (minorPts.length > 0) {
      const g = new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute(minorPts, 3)
      );
      const m = new THREE.LineBasicMaterial({
        color: MINOR_GRID_HEX,
        transparent: true,
        opacity: 0.35,
      });
      this.group.add(new THREE.LineSegments(g, m));
    }
    if (majorPts.length > 0) {
      const g = new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute(majorPts, 3)
      );
      const m = new THREE.LineBasicMaterial({
        color: MAJOR_GRID_HEX,
        transparent: true,
        opacity: 0.6,
      });
      this.group.add(new THREE.LineSegments(g, m));
    }

    // 3. Perimeter boundary frame + front orientation notch
    const borderColor = fit.fits ? FIT_BORDER_HEX : OVERFLOW_BORDER_HEX;
    const borderPts = [
      -hw, -hd, 0.06, hw, -hd, 0.06,
      hw, -hd, 0.06, hw, hd, 0.06,
      hw, hd, 0.06, -hw, hd, 0.06,
      -hw, hd, 0.06, -hw, -hd, 0.06,
      -6, -hd, 0.06, 0, -hd + 5, 0.06,
      0, -hd + 5, 0.06, 6, -hd, 0.06,
    ];
    const borderGeo = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute(borderPts, 3)
    );
    const borderMat = new THREE.LineBasicMaterial({ color: borderColor });
    this.group.add(new THREE.LineSegments(borderGeo, borderMat));

    // 4. Optional Z-height volume ceiling cage
    if (profile.showVolumeCage || fit.overflowZMm > 0 || (h > 0 && fit.modelHeightMm > h * 0.75)) {
      const boxGeo = new THREE.BoxGeometry(w, d, h);
      boxGeo.translate(0, 0, h / 2);
      const edgesGeo = new THREE.EdgesGeometry(boxGeo);
      boxGeo.dispose();
      const cageMat = new THREE.LineBasicMaterial({
        color: borderColor,
        transparent: true,
        opacity: 0.35,
      });
      this.group.add(new THREE.LineSegments(edgesGeo, cageMat));
    }

    return fit;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  dispose(): void {
    this.clearMeshes();
    this.detach();
  }

  private detach(): void {
    if (this.attached) {
      this.group.removeFromParent();
      this.attached = false;
    }
  }

  private clearMeshes(): void {
    for (const child of [...this.group.children]) {
      const meshLike = child as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      meshLike.geometry?.dispose();
      if (Array.isArray(meshLike.material)) {
        meshLike.material.forEach((m) => m.dispose());
      } else {
        meshLike.material?.dispose();
      }
      this.group.remove(child);
    }
  }
}

function computeVisibleBox(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    let cur: THREE.Object3D | null = obj.parent;
    while (cur) {
      if (!cur.visible) return;
      if (cur === root) break;
      cur = cur.parent;
    }
    const geo = obj.geometry;
    if (!geo) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (geo.boundingBox) {
      const transformed = geo.boundingBox.clone().applyMatrix4(obj.matrixWorld);
      box.union(transformed);
    }
  });
  return box;
}

export function syncBuildPlateOverlay(
  overlay: BuildPlateOverlay | null,
  profile: BuildPlateProfile,
  group: THREE.Object3D | null,
  grid?: THREE.GridHelper | null,
  fallbackDims?: ModelDimensionsMm | null
): BuildPlateFitResult | null {
  const bounds = group ? computeVisibleBox(group) : null;
  if (overlay) {
    const source = bounds && !bounds.isEmpty() ? bounds : fallbackDims ?? null;
    if (!source) {
      overlay.setVisible(false);
      if (grid) grid.visible = true;
      return null;
    }
    overlay.setVisible(true);
    const fit = overlay.update(profile, source);
    if (grid) grid.visible = !fit.active;
    return fit;
  }
  return fallbackDims ? evaluateBuildPlateFit(fallbackDims, profile) : null;
}
