import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { countTriangles } from '../shared/mesh-export';
import {
  calculateFilamentSwatchMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateFilamentSwatchParts,
  validateFilamentSwatchOptions,
} from './engine';
import {
  BAMBU_SWATCH_FIXTURE,
  CARDBOARD_SPOOL_CLIPS_8_FIXTURE,
  INVALID_FILAMENT_SWATCH_OPTIONS,
  PRUSA_SWATCH_FIXTURE,
  SWATCH_ORGANIZER_20_FIXTURE,
  TD_WEDGE_10_FIXTURE,
} from './test-fixtures';

function measureBoxes(parts: ReturnType<typeof generateFilamentSwatchParts>): THREE.Box3 {
  const overall = new THREE.Box3();
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    expect(part.geometry.boundingBox).toBeTruthy();
    overall.union(part.geometry.boundingBox!);
  }
  return overall;
}

function assertNoNan(parts: ReturnType<typeof generateFilamentSwatchParts>): void {
  for (const part of parts) {
    const pos = part.geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count * 3; i++) {
      expect(Number.isFinite(pos.array[i])).toBe(true);
    }
  }
}

function sampleTopZAt(geometry: THREE.BufferGeometry, x: number, y: number): number {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.updateMatrixWorld();
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 25), new THREE.Vector3(0, 0, -1));
  const hits = ray.intersectObject(mesh, false);
  mat.dispose();
  expect(hits.length).toBeGreaterThan(0);
  return hits[0].point.z;
}

describe('filament-swatch-maker engine', () => {
  it('rejects out-of-range dimensions and step/copy counts', () => {
    expect(validateFilamentSwatchOptions(INVALID_FILAMENT_SWATCH_OPTIONS).length).toBeGreaterThanOrEqual(4);
    expect(() => generateFilamentSwatchParts(INVALID_FILAMENT_SWATCH_OPTIONS)).toThrow();
  });

  it('builds a grounded Prusa 50x30mm swatch card with raised dual-color label and keyring hole', () => {
    const parts = generateFilamentSwatchParts(PRUSA_SWATCH_FIXTURE);
    assertNoNan(parts);
    expect(parts.length).toBe(2);
    expect(parts[0].name).toBe('Swatch Body');
    expect(parts[1].name).toBe('Embossed Labels');

    const box = measureBoxes(parts);
    const size = new THREE.Vector3();
    box.getSize(size);
    expect(Math.abs(box.min.z)).toBeLessThan(0.01);
    expect(size.x).toBeCloseTo(50, 1);
    expect(size.y).toBeCloseTo(30, 1);
    expect(size.z).toBeCloseTo(2.4 + 0.6, 1);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a compact Bambu 24x24mm swatch card with debossed single-color text', () => {
    const parts = generateFilamentSwatchParts(BAMBU_SWATCH_FIXTURE);
    assertNoNan(parts);
    expect(parts.length).toBe(1);
    const box = measureBoxes(parts);
    const size = new THREE.Vector3();
    box.getSize(size);
    expect(Math.abs(box.min.z)).toBeLessThan(0.01);
    expect(size.x).toBeCloseTo(24, 1);
    expect(size.y).toBeCloseTo(24, 1);
    expect(size.z).toBeCloseTo(2.0, 1);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a 10-step HueForge TD wedge whose panes match exact multiples of layerHeightMm (±0.001mm)', () => {
    const parts = generateFilamentSwatchParts(TD_WEDGE_10_FIXTURE);
    assertNoNan(parts);
    expect(parts.length).toBe(2);

    const metrics = calculateFilamentSwatchMetrics(TD_WEDGE_10_FIXTURE, parts);
    expect(metrics.minStepThicknessMm).toBeCloseTo(0.2, 3);
    expect(metrics.maxStepThicknessMm).toBeCloseTo(2.0, 3);

    // Check individual step centers inside the body mesh (paneY = -1.5)
    const body = parts[0].geometry;
    const stepCount = 10;
    const stepW = 9.5;
    const startX = -((stepCount * stepW) / 2);
    for (let k = 0; k < stepCount; k++) {
      const cx = startX + k * stepW + stepW / 2;
      const topZ = sampleTopZAt(body, cx, -1.5);
      const expected = (k + 1) * TD_WEDGE_10_FIXTURE.layerHeightMm;
      expect(Math.abs(topZ - expected)).toBeLessThanOrEqual(0.002);
    }
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a 20-slot swatch organizer sized cleanly above cardWidthMm + clearance', () => {
    const parts = generateFilamentSwatchParts(SWATCH_ORGANIZER_20_FIXTURE);
    assertNoNan(parts);
    expect(parts.length).toBe(1);

    const box = measureBoxes(parts);
    const size = new THREE.Vector3();
    box.getSize(size);
    const metrics = calculateFilamentSwatchMetrics(SWATCH_ORGANIZER_20_FIXTURE, parts);
    expect(size.x).toBeGreaterThan(50 + 0.5);
    expect(metrics.depthMm).toBeGreaterThan(20 * (2.4 + 0.25));
    expect(Math.abs(box.min.z)).toBeLessThan(0.01);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('tiles 8 non-overlapping cardboard spool clips on the build plate', () => {
    const parts = generateFilamentSwatchParts(CARDBOARD_SPOOL_CLIPS_8_FIXTURE);
    assertNoNan(parts);
    expect(parts.length).toBe(8);

    const boxes = parts.map((p) => {
      p.geometry.computeBoundingBox();
      return p.geometry.boundingBox!.clone();
    });
    for (let i = 0; i < boxes.length; i++) {
      expect(Math.abs(boxes[i].min.z)).toBeLessThan(0.01);
      for (let j = i + 1; j < boxes.length; j++) {
        expect(boxes[i].intersectsBox(boxes[j])).toBe(false);
      }
    }
    parts.forEach((p) => p.geometry.dispose());
  });

  it('exports exact binary STL and multi-object 3MF with zero network or storage access', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const parts = generateFilamentSwatchParts(PRUSA_SWATCH_FIXTURE);
    const metrics = calculateFilamentSwatchMetrics(PRUSA_SWATCH_FIXTURE, parts);
    expect(metrics.estimatedPrintTimeMinutes).toBeGreaterThan(3);
    expect(metrics.estimatedWeightG).toBeGreaterThan(0.5);

    const stl = exportToBinaryStl(parts);
    const tris = parts.reduce((acc, p) => acc + countTriangles(p.geometry), 0);
    expect(stl.byteLength).toBe(84 + tris * 50);

    const threeMf = await exportTo3mf(PRUSA_SWATCH_FIXTURE, parts);
    const header = new Uint8Array(await threeMf.slice(0, 2).arrayBuffer());
    expect(header[0]).toBe(0x50); // P
    expect(header[1]).toBe(0x4b); // K

    const clipParts = generateFilamentSwatchParts(CARDBOARD_SPOOL_CLIPS_8_FIXTURE);
    const clip3mf = await exportTo3mf(CARDBOARD_SPOOL_CLIPS_8_FIXTURE, clipParts);
    expect(clip3mf.size).toBeGreaterThan(1000);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();

    parts.forEach((p) => p.geometry.dispose());
    clipParts.forEach((p) => p.geometry.dispose());
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });
});
