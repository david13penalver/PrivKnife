import { describe, expect, it, vi } from 'vitest';
import { computeSignedVolumeMm3, countTriangles } from '../shared/mesh-export';
import {
  calculatePlantStakeMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generatePlantStakeParts,
  parseLabelBatch,
  validatePlantStakeOptions,
} from './engine';
import {
  CABLE_ID_TAGS_8PACK_FIXTURE,
  EMPTY_LABEL_BATCH_FIXTURE,
  HERB_TSTAKES_6PACK_FIXTURE,
  POT_RIM_CLIPS_FIXTURE,
  SEEDLING_SPIKES_FIXTURE,
} from './test-fixtures';

function assertAllClean(parts: ReturnType<typeof generatePlantStakeParts>, expectedBaseMm: number): void {
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    expect(part.geometry.boundingBox).toBeTruthy();
    if (part.material === 0) {
      expect(Math.abs(part.geometry.boundingBox!.min.z)).toBeLessThan(0.02);
    } else {
      expect(part.geometry.boundingBox!.min.z).toBeCloseTo(expectedBaseMm, 1);
    }
    const pos = part.geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count * 3; i++) {
      expect(Number.isFinite(pos.array[i])).toBe(true);
    }
  }
}

describe('plant-stake-label-maker engine', () => {
  it('parses comma/newline label batches up to 12 uppercase labels and rejects empty batches', () => {
    expect(parseLabelBatch('basil, , mint, rosemary\nthyme')).toEqual([
      'BASIL',
      'MINT',
      'ROSEMARY',
      'THYME',
    ]);
    expect(parseLabelBatch(Array.from({ length: 16 }, (_, i) => `TAG${i}`).join(','))).toHaveLength(12);
    expect(validatePlantStakeOptions(EMPTY_LABEL_BATCH_FIXTURE).valid).toBe(false);
    expect(() => generatePlantStakeParts(EMPTY_LABEL_BATCH_FIXTURE)).toThrow();
  });

  it('builds 6 non-overlapping grounded T-stakes with labels at Z = baseThicknessMm', () => {
    const parts = generatePlantStakeParts(HERB_TSTAKES_6PACK_FIXTURE);
    assertAllClean(parts, HERB_TSTAKES_6PACK_FIXTURE.baseThicknessMm);
    const bodies = parts.filter((p) => p.material === 0);
    const labels = parts.filter((p) => p.material === 1);
    expect(bodies.length).toBe(6);
    expect(labels.length).toBe(6);

    const boxes = bodies.map((b) => {
      b.geometry.computeBoundingBox();
      return b.geometry.boundingBox!.clone();
    });
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        expect(boxes[i].intersectsBox(boxes[j])).toBe(false);
      }
    }

    const metrics = calculatePlantStakeMetrics(HERB_TSTAKES_6PACK_FIXTURE, parts);
    expect(metrics.tagCount).toBe(6);
    expect(metrics.colorSwapHeightMm).toBeCloseTo(2.4, 2);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds seedling spike markers with along-shaft labels', () => {
    const parts = generatePlantStakeParts(SEEDLING_SPIKES_FIXTURE);
    assertAllClean(parts, SEEDLING_SPIKES_FIXTURE.baseThicknessMm);
    expect(parts.filter((p) => p.material === 0)).toHaveLength(6);
    expect(parts.filter((p) => p.material === 1)).toHaveLength(6);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds pot-rim saddle clips with positive signed volume', () => {
    const parts = generatePlantStakeParts(POT_RIM_CLIPS_FIXTURE);
    assertAllClean(parts, POT_RIM_CLIPS_FIXTURE.baseThicknessMm);
    const bodies = parts.filter((p) => p.material === 0);
    expect(bodies).toHaveLength(4);
    for (const body of bodies) {
      expect(computeSignedVolumeMm3(body.geometry)).toBeGreaterThan(200);
    }
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds 8 dual-slot zip-tie cable tags and exports exact binary STL & multi-object 3MF offline', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const parts = generatePlantStakeParts(CABLE_ID_TAGS_8PACK_FIXTURE);
    assertAllClean(parts, CABLE_ID_TAGS_8PACK_FIXTURE.baseThicknessMm);
    expect(parts.filter((p) => p.material === 0)).toHaveLength(8);
    expect(parts.filter((p) => p.material === 1)).toHaveLength(8);

    const stl = exportToBinaryStl(parts);
    const tris = parts.reduce((sum, p) => sum + countTriangles(p.geometry), 0);
    expect(stl.byteLength).toBe(84 + tris * 50);

    const blob = await exportTo3mf(CABLE_ID_TAGS_8PACK_FIXTURE, parts);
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
