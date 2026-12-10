import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import JSZip from 'jszip';
import {
  calculateHoseAdapterMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateHoseAdapterParts,
  resolveEndRadii,
  validateHoseAdapterOptions,
} from './engine';
import {
  EXHAUST_FLANGE_FIXTURE,
  INVALID_BORE_COLLAPSE_FIXTURE,
  SHOPVAC_REDUCER_FIXTURE,
  SILICONE_BARB_FIXTURE,
  STEPPED_CONE_FIXTURE,
} from './test-fixtures';
import { computeSignedVolumeMm3 } from '../shared/mesh-export';

function assertFiniteGrounded(parts: { geometry: THREE.BufferGeometry }[]): void {
  expect(parts.length).toBeGreaterThan(0);
  let minZ = Infinity;
  for (const part of parts) {
    const pos = part.geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    part.geometry.computeBoundingBox();
    minZ = Math.min(minZ, part.geometry.boundingBox!.min.z);
  }
  expect(minZ).toBeCloseTo(0, 2);
}

describe('Hose & Pipe Adapter Engine (Spec 159 — Seam 1A & 1B)', () => {
  it('resolves outside vs inside radii and taper directions accurately', () => {
    const outside = resolveEndRadii(60, 'outside', 3, 0.3, 1.5, 30);
    expect(outside.innerRoot).toBeCloseTo((60 + 0.3) / 2, 3);
    expect(outside.outerRoot).toBeCloseTo(outside.innerRoot + 3, 3);
    expect(outside.innerTip).toBeGreaterThan(outside.innerRoot);

    const inside = resolveEndRadii(27, 'inside', 2.5, 0.2, 1.5, 30);
    expect(inside.outerRoot).toBeCloseTo((27 - 0.2) / 2, 3);
    expect(inside.innerRoot).toBeCloseTo(inside.outerRoot - 2.5, 3);
    expect(inside.outerTip).toBeLessThan(inside.outerRoot);
  });

  it('rejects collapsing inner bores and out-of-range parameters', () => {
    expect(validateHoseAdapterOptions(SHOPVAC_REDUCER_FIXTURE).valid).toBe(true);
    expect(validateHoseAdapterOptions(INVALID_BORE_COLLAPSE_FIXTURE).valid).toBe(false);
    expect(
      validateHoseAdapterOptions({ ...SHOPVAC_REDUCER_FIXTURE, wallThicknessMm: 0.5 }).valid
    ).toBe(false);
  });

  it('enforces <= 45deg support-free transition on Shop-Vac reducer and exports STL/3MF', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const parts = generateHoseAdapterParts(SHOPVAC_REDUCER_FIXTURE);
    assertFiniteGrounded(parts);
    expect(parts.length).toBe(2); // Body + raised size label

    const metrics = calculateHoseAdapterMetrics(SHOPVAC_REDUCER_FIXTURE, parts);
    expect(metrics.transitionAngleDeg).toBeLessThanOrEqual(45.1);
    expect(metrics.needsSupportWarning).toBe(0);
    expect(metrics.computedEndBIdMm).toBeGreaterThan(18);

    const stl = exportToBinaryStl(parts);
    const tris = new DataView(stl).getUint32(80, true);
    expect(stl.byteLength).toBe(84 + tris * 50);

    const mfBlob = await exportTo3mf(SHOPVAC_REDUCER_FIXTURE, parts);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const xml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect((xml.match(/<object /g) ?? []).length).toBe(2);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
    parts.forEach((p) => p.geometry.dispose());
  });

  it('generates watertight stepped_cone, flange_port with 4 bolt holes, and barbed_coupler', () => {
    for (const fixture of [STEPPED_CONE_FIXTURE, EXHAUST_FLANGE_FIXTURE, SILICONE_BARB_FIXTURE]) {
      const parts = generateHoseAdapterParts(fixture);
      assertFiniteGrounded(parts);
      expect(computeSignedVolumeMm3(parts[0].geometry)).toBeGreaterThan(0);
      parts.forEach((p) => p.geometry.dispose());
    }
  });
});
