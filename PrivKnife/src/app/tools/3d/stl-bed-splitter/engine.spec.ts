import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import JSZip from 'jszip';
import {
  buildSampleMesh,
  computeSplitPlanes,
  exportCombinedStl,
  exportSplit3mf,
  exportSplitZip,
  parseUploadedMesh,
  splitMeshWithConnectors,
  validateBedSplitterOptions,
} from './engine';
import {
  AUTO_BED_GRID_OPTIONS,
  createSynthetic3mfBuffer,
  createSyntheticAsciiStlBuffer,
  createSyntheticBinaryStlBuffer,
  createSyntheticObjBuffer,
  DOVETAIL_OPTIONS,
  INVALID_BED_MARGIN_OPTIONS,
  INVALID_CLEARANCE_OPTIONS,
  SINGLE_PLANE_DOWEL_OPTIONS,
} from './test-fixtures';
import { countTriangles } from '../shared/mesh-export';

function assertFiniteGeometry(geom: THREE.BufferGeometry): void {
  const pos = geom.getAttribute('position');
  expect(pos).toBeDefined();
  expect(pos.count).toBeGreaterThan(0);
  for (let i = 0; i < pos.count; i++) {
    expect(Number.isFinite(pos.getX(i))).toBe(true);
    expect(Number.isFinite(pos.getY(i))).toBe(true);
    expect(Number.isFinite(pos.getZ(i))).toBe(true);
  }
}

describe('STL Bed Splitter Engine (Spec 157 — Seam 1A & 1B)', () => {
  it('builds grounded sample meshes with expected bounding boxes', () => {
    const sword = buildSampleMesh('sword_guard');
    sword.computeBoundingBox();
    const sSize = sword.boundingBox!.getSize(new THREE.Vector3());
    expect(sword.boundingBox!.min.z).toBeCloseTo(0, 3);
    expect(sSize.x).toBeCloseTo(360, 0);
    expect(sSize.y).toBeCloseTo(120, 0);
    expect(sSize.z).toBeCloseTo(35, 0);
    assertFiniteGeometry(sword);
    sword.dispose();

    const tray = buildSampleMesh('large_tray');
    tray.computeBoundingBox();
    const tSize = tray.boundingBox!.getSize(new THREE.Vector3());
    expect(tSize.x).toBeCloseTo(310, 0);
    expect(tSize.y).toBeCloseTo(240, 0);
    expect(tSize.z).toBeCloseTo(55, 0);
    tray.dispose();

    const col = buildSampleMesh('tall_column');
    col.computeBoundingBox();
    const cSize = col.boundingBox!.getSize(new THREE.Vector3());
    expect(cSize.x).toBeCloseTo(95, 0);
    expect(cSize.z).toBeCloseTo(320, 0);
    col.dispose();
  });

  it('parses binary STL, ASCII STL, OBJ, and 3MF buffers and scales inches cleanly', async () => {
    const binStl = createSyntheticBinaryStlBuffer(40, 30, 20);
    const rBin = await parseUploadedMesh(binStl, 'part.stl', 'mm');
    rBin.geometry.computeBoundingBox();
    expect(rBin.geometry.boundingBox!.min.z).toBeCloseTo(0, 3);
    expect(rBin.geometry.boundingBox!.getSize(new THREE.Vector3()).x).toBeCloseTo(40, 2);
    rBin.geometry.dispose();

    const asciiStl = createSyntheticAsciiStlBuffer(40, 30, 20);
    const rAscii = await parseUploadedMesh(asciiStl, 'ascii.STL', 'mm');
    rAscii.geometry.computeBoundingBox();
    expect(rAscii.geometry.boundingBox!.getSize(new THREE.Vector3()).y).toBeCloseTo(30, 2);
    rAscii.geometry.dispose();

    const objBuf = createSyntheticObjBuffer(50, 25, 15);
    const rObj = await parseUploadedMesh(objBuf, 'model.obj', 'in');
    rObj.geometry.computeBoundingBox();
    expect(rObj.geometry.boundingBox!.getSize(new THREE.Vector3()).x).toBeCloseTo(50 * 25.4, 1);
    rObj.geometry.dispose();

    const mfBuf = await createSynthetic3mfBuffer(60, 40, 20);
    const r3mf = await parseUploadedMesh(mfBuf, 'plate.3mf', 'mm');
    r3mf.geometry.computeBoundingBox();
    expect(r3mf.geometry.boundingBox!.getSize(new THREE.Vector3()).z).toBeCloseTo(20, 2);
    r3mf.geometry.dispose();
  });

  it('rejects empty, unsupported, and corrupt mesh files without crashing', async () => {
    await expect(parseUploadedMesh(new ArrayBuffer(0), 'empty.stl', 'mm')).rejects.toThrow('emptyFile');
    await expect(parseUploadedMesh(new ArrayBuffer(32), 'bad.gcode', 'mm')).rejects.toThrow(
      'unsupportedFormat'
    );
    const corrupt = new TextEncoder().encode('not-a-valid-3mf-zip').buffer;
    await expect(parseUploadedMesh(corrupt, 'broken.3mf', 'mm')).rejects.toThrow('corruptMesh');
  });

  it('validates bed splitter options and rejects out-of-range parameters', () => {
    expect(validateBedSplitterOptions(AUTO_BED_GRID_OPTIONS).valid).toBe(true);
    expect(validateBedSplitterOptions(INVALID_CLEARANCE_OPTIONS).valid).toBe(false);
    expect(validateBedSplitterOptions(INVALID_BED_MARGIN_OPTIONS).valid).toBe(false);
  });

  it('computes auto_bed_grid planes so sword_guard fits 180x180x180 bed in 3 X-parts', () => {
    const sword = buildSampleMesh('sword_guard');
    sword.computeBoundingBox();
    const planes = computeSplitPlanes(sword.boundingBox!, AUTO_BED_GRID_OPTIONS);
    expect(planes.x.length).toBe(2); // 3 pieces along X (360 / 160 = 2.25 -> 3)
    expect(planes.y.length).toBe(0);
    expect(planes.z.length).toBe(0);

    const result = splitMeshWithConnectors(sword, AUTO_BED_GRID_OPTIONS);
    sword.dispose();

    expect(result.metrics.partCount).toBe(3);
    expect(result.metrics.allPartsFitBed).toBe(true);
    expect(result.metrics.dowelPinCount).toBeGreaterThanOrEqual(2);
    for (const part of result.parts) {
      assertFiniteGeometry(part.geometry);
    }
    result.parts.forEach((p) => p.geometry.dispose());
    result.dowels?.geometry.dispose();
  });

  it('splits single_plane with dowels and matches socket/pin clearance tolerances', () => {
    const block = new THREE.BoxGeometry(100, 50, 40).translate(0, 0, 20);
    const result = splitMeshWithConnectors(block, SINGLE_PLANE_DOWEL_OPTIONS);
    block.dispose();

    expect(result.parts.length).toBe(2);
    expect(result.metrics.dowelPinCount).toBe(2);
    expect(result.dowels).not.toBeNull();
    assertFiniteGeometry(result.dowels!.geometry);

    result.dowels!.geometry.computeBoundingBox();
    expect(result.dowels!.geometry.boundingBox!.min.z).toBeCloseTo(0, 3);
    // Octagonal flat-print pin radius = 3.0mm -> diameter ~= 6.0mm (socket radius = 3.125mm)
    const pinBboxSize = result.dowels!.geometry.boundingBox!.getSize(new THREE.Vector3());
    expect(pinBboxSize.z).toBeLessThanOrEqual(SINGLE_PLANE_DOWEL_OPTIONS.dowelDiameterMm + 0.1);
    expect(result.pinRadiusMm).toBeCloseTo(SINGLE_PLANE_DOWEL_OPTIONS.dowelDiameterMm / 2, 4);
    expect(result.socketRadiusMm).toBeCloseTo(
      SINGLE_PLANE_DOWEL_OPTIONS.dowelDiameterMm / 2 + SINGLE_PLANE_DOWEL_OPTIONS.clearanceMm / 2,
      4
    );

    result.parts.forEach((p) => p.geometry.dispose());
    result.dowels?.geometry.dispose();
  });

  it('splits single_plane with interlocking dovetail key joint cleanly', () => {
    const block = new THREE.BoxGeometry(100, 50, 40).translate(0, 0, 20);
    const result = splitMeshWithConnectors(block, DOVETAIL_OPTIONS);
    block.dispose();

    expect(result.parts.length).toBe(2);
    expect(result.metrics.dowelPinCount).toBe(0);
    expect(countTriangles(result.parts[0].geometry)).toBeGreaterThan(12);
    expect(countTriangles(result.parts[1].geometry)).toBeGreaterThan(12);
    result.parts.forEach((p) => assertFiniteGeometry(p.geometry));

    result.parts.forEach((p) => p.geometry.dispose());
  });

  it('exports valid .3mf, .zip, and binary .stl without network or storage side effects', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const block = new THREE.BoxGeometry(100, 50, 40).translate(0, 0, 20);
    const result = splitMeshWithConnectors(block, SINGLE_PLANE_DOWEL_OPTIONS);
    block.dispose();

    const mfBlob = await exportSplit3mf(result, SINGLE_PLANE_DOWEL_OPTIONS);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const modelXml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect(modelXml).toContain('<object id="2"');
    expect(modelXml).toContain('alignment_dowels');

    const zipBlob = await exportSplitZip(result, SINGLE_PLANE_DOWEL_OPTIONS);
    const partZip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
    expect(partZip.file('manifest.txt')).toBeTruthy();
    expect(partZip.file('alignment_dowels.stl')).toBeTruthy();
    expect(Object.keys(partZip.files).filter((f) => f.endsWith('.stl')).length).toBe(3);

    const stlBuf = exportCombinedStl(result);
    const tris = new DataView(stlBuf).getUint32(80, true);
    expect(stlBuf.byteLength).toBe(84 + tris * 50);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();

    result.parts.forEach((p) => p.geometry.dispose());
    result.dowels?.geometry.dispose();
  });
});
