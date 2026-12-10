import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { countTriangles } from '../shared/mesh-export';
import {
  calculateDisplayStandMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateDisplayStandParts,
  validateDisplayStandOptions,
} from './engine';
import {
  CONTROLLER_CRADLE_FIXTURE,
  DISPLAY_RISER_3TIER_FIXTURE,
  INVALID_MAGNET_ROOF_FIXTURE,
  MINI_BASE_32MM_10PACK_FIXTURE,
  OVAL_BASE_SINGLE_FIXTURE,
  PSA_SLAB_EASEL_FIXTURE,
} from './test-fixtures';

function assertClean(parts: ReturnType<typeof generateDisplayStandParts>): THREE.Box3 {
  const overall = new THREE.Box3();
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    expect(part.geometry.boundingBox).toBeTruthy();
    if (!part.name.includes('Label')) {
      expect(Math.abs(part.geometry.boundingBox!.min.z)).toBeLessThan(0.02);
    } else {
      expect(part.geometry.boundingBox!.min.z).toBeGreaterThan(2.0);
    }
    const pos = part.geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count * 3; i++) {
      expect(Number.isFinite(pos.array[i])).toBe(true);
    }
    overall.union(part.geometry.boundingBox!);
  }
  return overall;
}

describe('display-stand-mini-base-maker engine', () => {
  it('rejects magnet thicknesses leaving <0.8mm top roof inside mini bases', () => {
    const check = validateDisplayStandOptions(INVALID_MAGNET_ROOF_FIXTURE);
    expect(check.valid).toBe(false);
    expect(() => generateDisplayStandParts(INVALID_MAGNET_ROOF_FIXTURE)).toThrow();
  });

  it('builds 10 non-overlapping 32mm beveled miniature bases with magnet pockets and all 4 base shapes', () => {
    const parts = generateDisplayStandParts(MINI_BASE_32MM_10PACK_FIXTURE);
    assertClean(parts);
    expect(parts.length).toBe(10);

    const boxes = parts.map((p) => {
      p.geometry.computeBoundingBox();
      return p.geometry.boundingBox!.clone();
    });
    const firstSize = boxes[0].getSize(new THREE.Vector3());
    expect(firstSize.x).toBeCloseTo(32, 0.5);
    expect(firstSize.z).toBeCloseTo(3.5, 1);

    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        expect(boxes[i].intersectsBox(boxes[j])).toBe(false);
      }
    }
    parts.forEach((p) => p.geometry.dispose());

    for (const shape of ['oval', 'square', 'hex'] as const) {
      const sp = generateDisplayStandParts({
        ...OVAL_BASE_SINGLE_FIXTURE,
        baseShape: shape,
      });
      assertClean(sp);
      expect(sp.length).toBe(1);
      sp.forEach((p) => p.geometry.dispose());
    }
  });

  it('builds a stable grounded PSA slab/phone collector easel with anti-tip heel and cable notch', () => {
    const parts = generateDisplayStandParts(PSA_SLAB_EASEL_FIXTURE);
    const box = assertClean(parts);
    const size = box.getSize(new THREE.Vector3());
    expect(parts.length).toBe(1);
    expect(size.x).toBeCloseTo(75, 1);
    expect(size.y).toBeGreaterThan(55);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a 3-tier vaulted display riser with exact 90mm height', () => {
    const parts = generateDisplayStandParts(DISPLAY_RISER_3TIER_FIXTURE);
    const box = assertClean(parts);
    const size = box.getSize(new THREE.Vector3());
    expect(parts.length).toBe(1);
    expect(size.x).toBeCloseTo(180, 1);
    expect(size.y).toBeCloseTo(3 * 45, 1);
    expect(size.z).toBeCloseTo(90, 0.5);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a dual-cradle controller stand with raised dual-color nameplate', () => {
    const parts = generateDisplayStandParts(CONTROLLER_CRADLE_FIXTURE);
    assertClean(parts);
    expect(parts.length).toBe(2);
    expect(parts[1].name).toBe('Stand Label');
    parts.forEach((p) => p.geometry.dispose());
  });

  it('exports exact binary STL and multi-object 3MF with zero network or storage access', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const parts = generateDisplayStandParts(MINI_BASE_32MM_10PACK_FIXTURE);
    const metrics = calculateDisplayStandMetrics(MINI_BASE_32MM_10PACK_FIXTURE, parts);
    expect(metrics.partCount).toBe(10);
    expect(metrics.estimatedWeightG).toBeGreaterThan(1);

    const stl = exportToBinaryStl(parts);
    const tris = parts.reduce((sum, p) => sum + countTriangles(p.geometry), 0);
    expect(stl.byteLength).toBe(84 + tris * 50);

    const blob = await exportTo3mf(MINI_BASE_32MM_10PACK_FIXTURE, parts);
    const hdr = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    expect(hdr[0]).toBe(0x50);
    expect(hdr[1]).toBe(0x4b);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    parts.forEach((p) => p.geometry.dispose());
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });
});
