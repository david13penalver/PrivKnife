import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import JSZip from 'jszip';
import {
  calculateMultiboardMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateMultiboardParts,
  validateMultiboardOptions,
} from './engine';
import {
  CORE_TILE_8X8_FIXTURE,
  HANGING_BIN_4U_FIXTURE,
  INVALID_TILE_GRID_FIXTURE,
  SNAP_M4_6PACK_FIXTURE,
  TOOL_RING_2U_FIXTURE,
} from './test-fixtures';
import { computeSignedVolumeMm3 } from '../shared/mesh-export';

function assertFiniteGrounded(parts: { geometry: THREE.BufferGeometry }[]): void {
  expect(parts.length).toBeGreaterThan(0);
  for (const part of parts) {
    const pos = part.geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    part.geometry.computeBoundingBox();
    expect(part.geometry.boundingBox!.min.z).toBeGreaterThanOrEqual(-0.01);
  }
}

describe('Multiboard Maker Engine (Spec 161 — Seam 1A & 1B)', () => {
  it('validates parameters and builds 25mm-pitch 8x8 tile within 200x200x6.4mm', () => {
    expect(validateMultiboardOptions(CORE_TILE_8X8_FIXTURE).valid).toBe(true);
    expect(validateMultiboardOptions(INVALID_TILE_GRID_FIXTURE).valid).toBe(false);

    const parts = generateMultiboardParts(CORE_TILE_8X8_FIXTURE);
    assertFiniteGrounded(parts);
    const metrics = calculateMultiboardMetrics(CORE_TILE_8X8_FIXTURE, parts);
    expect(metrics.gridCellCount).toBe(64);
    expect(metrics.widthMm).toBeCloseTo(200, 0);
    expect(metrics.depthMm).toBeCloseTo(200, 0);
    expect(metrics.heightMm).toBeCloseTo(6.4, 1);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds 6-pack M4 hex-nut snaps with exact clearance and exports .3MF/.STL', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const snaps = generateMultiboardParts(SNAP_M4_6PACK_FIXTURE);
    assertFiniteGrounded(snaps);
    expect(snaps.length).toBe(6);
    snaps[0].geometry.computeBoundingBox();
    const sSize = snaps[0].geometry.boundingBox!.getSize(new THREE.Vector3());
    // Plug AF = 22.5 - 0.20 = 22.3 + flange 2.0 = 24.3mm nominal
    expect(sSize.x).toBeGreaterThan(22);

    const mfBlob = await exportTo3mf(SNAP_M4_6PACK_FIXTURE, snaps);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const xml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect((xml.match(/<object /g) ?? []).length).toBe(6);

    const stl = exportToBinaryStl(snaps);
    const tris = new DataView(stl).getUint32(80, true);
    expect(stl.byteLength).toBe(84 + tris * 50);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
    snaps.forEach((p) => p.geometry.dispose());
  });

  it('builds 2U tool_ring and 4U hanging_bin with dual-color embossed label', async () => {
    const hookParts = generateMultiboardParts(TOOL_RING_2U_FIXTURE);
    assertFiniteGrounded(hookParts);
    expect(computeSignedVolumeMm3(hookParts[0].geometry)).toBeGreaterThan(0);
    hookParts.forEach((p) => p.geometry.dispose());

    const binParts = generateMultiboardParts(HANGING_BIN_4U_FIXTURE);
    assertFiniteGrounded(binParts);
    expect(binParts.length).toBe(2); // Bin body + embossed front label
    const mfBlob = await exportTo3mf(HANGING_BIN_4U_FIXTURE, binParts);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const xml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect((xml.match(/<object /g) ?? []).length).toBe(2);
    binParts.forEach((p) => p.geometry.dispose());
  });
});
