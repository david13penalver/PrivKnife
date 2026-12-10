import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import JSZip from 'jszip';
import {
  calculateCompliantClipMetrics,
  computeClampFlexMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateCompliantClipParts,
  validateCompliantOptions,
} from './engine';
import {
  BAG_CLIP_COFFEE_FIXTURE,
  BROOM_CLAMP_4PACK_FIXTURE,
  HIGH_STRAIN_PLA_CLAMP_FIXTURE,
  INVALID_COPY_COUNT_FIXTURE,
  INVALID_PIPE_DIAMETER_FIXTURE,
  ZIP_TIE_9PACK_FIXTURE,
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

describe('Compliant Clip, Snap Clamp & Zip-Tie Anchor Engine (Spec 160 — Seam 1A & 1B)', () => {
  it('validates ranges and flags high flexural strain in rigid PLA pipe clamps', () => {
    expect(validateCompliantOptions(BAG_CLIP_COFFEE_FIXTURE).valid).toBe(true);
    expect(validateCompliantOptions(INVALID_PIPE_DIAMETER_FIXTURE).valid).toBe(false);
    expect(validateCompliantOptions(INVALID_COPY_COUNT_FIXTURE).valid).toBe(false);

    const safeFlex = computeClampFlexMetrics(BROOM_CLAMP_4PACK_FIXTURE);
    expect(safeFlex.throatOpeningMm).toBeLessThan(24);
    expect(safeFlex.flexStrainWarning).toBe(0);

    const highStrain = computeClampFlexMetrics(HIGH_STRAIN_PLA_CLAMP_FIXTURE);
    expect(highStrain.flexStrainWarning).toBe(1);
  });

  it('builds grounded living-hinge bag_clip with dual-color spine label and exports .3MF/.STL', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const parts = generateCompliantClipParts(BAG_CLIP_COFFEE_FIXTURE);
    assertFiniteGrounded(parts);
    expect(parts.length).toBe(2); // Clip body + spine label
    expect(computeSignedVolumeMm3(parts[0].geometry)).toBeGreaterThan(0);

    const mfBlob = await exportTo3mf(BAG_CLIP_COFFEE_FIXTURE, parts);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const xml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect((xml.match(/<object /g) ?? []).length).toBe(2);

    const stl = exportToBinaryStl(parts);
    const tris = new DataView(stl).getUint32(80, true);
    expect(stl.byteLength).toBe(84 + tris * 50);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();
    parts.forEach((p) => p.geometry.dispose());
  });

  it('tiles 4 pipe_snap_clamp copies and 9 zip_tie_anchor copies as distinct .3MF objects', async () => {
    const clamps = generateCompliantClipParts(BROOM_CLAMP_4PACK_FIXTURE);
    assertFiniteGrounded(clamps);
    expect(clamps.length).toBe(4);
    const clampMetrics = calculateCompliantClipMetrics(BROOM_CLAMP_4PACK_FIXTURE, clamps);
    expect(clampMetrics.partCount).toBe(4);
    clamps.forEach((p) => p.geometry.dispose());

    const anchors = generateCompliantClipParts(ZIP_TIE_9PACK_FIXTURE);
    assertFiniteGrounded(anchors);
    expect(anchors.length).toBe(9);
    const anchorMetrics = calculateCompliantClipMetrics(ZIP_TIE_9PACK_FIXTURE, anchors);
    expect(anchorMetrics.partCount).toBe(9);

    const mfBlob = await exportTo3mf(ZIP_TIE_9PACK_FIXTURE, anchors);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const xml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect((xml.match(/<object /g) ?? []).length).toBe(9);

    anchors.forEach((p) => p.geometry.dispose());
  });
});
