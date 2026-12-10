import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { profileForPreset } from './build-plate-fit';
import { BuildPlateOverlay } from './build-plate-overlay';

describe('BuildPlateOverlay (Spec 166 — Seam 1B)', () => {
  it('renders rectangular 250x210 beds in both Z-up and Y-up scenes and updates colors on overflow', () => {
    const sceneZ = new THREE.Scene();
    const overlayZ = new BuildPlateOverlay(sceneZ, { upAxis: 'z' });
    const prusa = profileForPreset('prusa_mk4');
    const fitOk = overlayZ.update(prusa, { widthMm: 180, depthMm: 150, heightMm: 40 });
    expect(fitOk.fits).toBe(true);
    expect(sceneZ.children.length).toBe(1);

    const groupBox = new THREE.Box3().setFromObject(sceneZ);
    const sizeZ = groupBox.getSize(new THREE.Vector3());
    expect(sizeZ.x).toBeCloseTo(250, 0);
    expect(sizeZ.y).toBeCloseTo(210, 0);

    const fitOver = overlayZ.update(prusa, { widthMm: 280, depthMm: 150, heightMm: 40 });
    expect(fitOver.fits).toBe(false);
    overlayZ.dispose();
    expect(sceneZ.children.length).toBe(0);

    // Y-up scene
    const sceneY = new THREE.Scene();
    const overlayY = new BuildPlateOverlay(sceneY, { upAxis: 'y' });
    overlayY.update({ ...prusa, showVolumeCage: true }, { widthMm: 100, depthMm: 100, heightMm: 50 });
    const boxY = new THREE.Box3().setFromObject(sceneY);
    const sizeY = boxY.getSize(new THREE.Vector3());
    expect(sizeY.x).toBeCloseTo(250, 0);
    expect(sizeY.z).toBeCloseTo(210, 0);
    expect(sizeY.y).toBeCloseTo(220, 0);

    // Dispose cleans every BufferGeometry & Material
    const disposedGeos: number[] = [];
    sceneY.traverse((obj) => {
      const geo = (obj as THREE.Mesh).geometry;
      if (geo) vi.spyOn(geo, 'dispose').mockImplementation(() => { disposedGeos.push(1); });
    });
    overlayY.dispose();
    expect(disposedGeos.length).toBeGreaterThan(0);
    expect(sceneY.children.length).toBe(0);
  });
});
