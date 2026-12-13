import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import JSZip from 'jszip';
import {
  calculateOverDoorHookMetrics,
  computeDoorHangerEngineering,
  exportTo3mf,
  exportToBinaryStl,
  generateOverDoorHookParts,
  validateOverDoorOptions,
} from './engine';
import {
  BATH_TOWEL_HOOK_FIXTURE,
  CABINET_TOWEL_BAR_FIXTURE,
  INVALID_DOOR_THICKNESS_FIXTURE,
  INVALID_HOOK_COUNT_FIXTURE,
  INVALID_TOP_STRAP_FIXTURE,
  MULTI_HOOK_RACK_4_FIXTURE,
  SHOWER_GLASS_DOUBLE_HOOK_FIXTURE,
  THICK_BRIDGE_WARNING_FIXTURE,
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
    expect(part.geometry.boundingBox!.min.z).toBeGreaterThanOrEqual(-0.02);
  }
}

function assertNonOverlappingXY(parts: { geometry: THREE.BufferGeometry; material?: number }[]): void {
  const bodies = parts.filter((p) => (p.material ?? 0) === 0);
  const boxes = bodies.map((p) => {
    p.geometry.computeBoundingBox();
    return p.geometry.boundingBox!;
  });
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const overlapX = a.min.x < b.max.x - 0.5 && a.max.x > b.min.x + 0.5;
      const overlapY = a.min.y < b.max.y - 0.5 && a.max.y > b.min.y + 0.5;
      expect(overlapX && overlapY).toBe(false);
    }
  }
}

describe('Over-the-Door Towel, Coat & Cabinet Hook Engine (Spec 167 — Seam 1A & 1B)', () => {
  it('validates parameter ranges and computes accurate door slot, load, and frame-gap telemetry', () => {
    expect(validateOverDoorOptions(BATH_TOWEL_HOOK_FIXTURE).valid).toBe(true);
    expect(validateOverDoorOptions(INVALID_DOOR_THICKNESS_FIXTURE).valid).toBe(false);
    expect(validateOverDoorOptions(INVALID_TOP_STRAP_FIXTURE).valid).toBe(false);
    expect(validateOverDoorOptions(INVALID_HOOK_COUNT_FIXTURE).valid).toBe(false);

    const bathEng = computeDoorHangerEngineering(BATH_TOWEL_HOOK_FIXTURE);
    expect(bathEng.effectiveDoorSlotMm).toBeCloseTo(40.6, 2);
    expect(bathEng.frameGapWarning).toBe(0);
    expect(bathEng.estimatedMaxLoadKg).toBeGreaterThan(1);

    const thickWarn = computeDoorHangerEngineering(THICK_BRIDGE_WARNING_FIXTURE);
    expect(thickWarn.frameGapWarning).toBe(1);

    const glassEng = computeDoorHangerEngineering(SHOWER_GLASS_DOUBLE_HOOK_FIXTURE);
    expect(glassEng.effectiveDoorSlotMm).toBeCloseTo(12.5, 2);
    expect(glassEng.frameGapWarning).toBe(0);
  });

  it('builds grounded single_hook with dual-color label and exports watertight .STL/.3MF with zero network calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const parts = generateOverDoorHookParts(BATH_TOWEL_HOOK_FIXTURE);
    assertFiniteGrounded(parts);
    expect(parts.length).toBe(2);
    expect(computeSignedVolumeMm3(parts[0].geometry)).toBeGreaterThan(0);

    const metrics = calculateOverDoorHookMetrics(BATH_TOWEL_HOOK_FIXTURE, parts);
    expect(metrics.heightMm).toBeCloseTo(22, 0);
    expect(metrics.effectiveDoorSlotMm).toBeCloseTo(40.6, 2);
    expect(metrics.frameGapWarning).toBe(0);
    expect(metrics.partCount).toBe(1);

    const mfBlob = await exportTo3mf(BATH_TOWEL_HOOK_FIXTURE, parts);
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

  it('builds 2 non-overlapping double_sided_hook copies for frameless shower glass', () => {
    const parts = generateOverDoorHookParts(SHOWER_GLASS_DOUBLE_HOOK_FIXTURE);
    assertFiniteGrounded(parts);
    assertNonOverlappingXY(parts);
    expect(parts.length).toBe(2);

    const metrics = calculateOverDoorHookMetrics(SHOWER_GLASS_DOUBLE_HOOK_FIXTURE, parts);
    expect(metrics.partCount).toBe(2);
    expect(metrics.effectiveDoorSlotMm).toBeCloseTo(12.5, 2);

    const stl = exportToBinaryStl(parts);
    const tris = new DataView(stl).getUint32(80, true);
    expect(stl.byteLength).toBe(84 + tris * 50);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('packs flat-pack multi_hook_rack kit (2 brackets + rail + 4 hooks + label) without XY overlap', async () => {
    const parts = generateOverDoorHookParts(MULTI_HOOK_RACK_4_FIXTURE);
    assertFiniteGrounded(parts);
    assertNonOverlappingXY(parts);
    expect(parts.length).toBe(8);

    const metrics = calculateOverDoorHookMetrics(MULTI_HOOK_RACK_4_FIXTURE, parts);
    expect(metrics.partCount).toBe(7);

    const mfBlob = await exportTo3mf(MULTI_HOOK_RACK_4_FIXTURE, parts);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const xml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect((xml.match(/<object /g) ?? []).length).toBe(8);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds grounded 3-part cabinet_towel_bar kit (2 brackets + bar) without XY overlap', () => {
    const parts = generateOverDoorHookParts(CABINET_TOWEL_BAR_FIXTURE);
    assertFiniteGrounded(parts);
    assertNonOverlappingXY(parts);
    expect(parts.length).toBe(3);

    const metrics = calculateOverDoorHookMetrics(CABINET_TOWEL_BAR_FIXTURE, parts);
    expect(metrics.partCount).toBe(3);
    expect(metrics.frameGapWarning).toBe(0);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('rejects out-of-range door thicknesses (<4mm or >120mm) and handles 66mm + full parametric sweep across all 4 modes', () => {
    expect(validateOverDoorOptions({ ...BATH_TOWEL_HOOK_FIXTURE, doorThicknessMm: 3 }).valid).toBe(false);
    expect(validateOverDoorOptions({ ...BATH_TOWEL_HOOK_FIXTURE, doorThicknessMm: 121 }).valid).toBe(false);

    const doorThicknesses = [4, 6, 10, 19, 40, 65, 66, 80, 100, 120];
    const sweepCases = [
      ...doorThicknesses.map((doorThicknessMm) => ({
        ...BATH_TOWEL_HOOK_FIXTURE,
        doorThicknessMm,
        strapLabel: '',
      })),
      ...doorThicknesses.map((doorThicknessMm) => ({
        ...SHOWER_GLASS_DOUBLE_HOOK_FIXTURE,
        doorThicknessMm,
        copyCount: 1,
      })),
      ...doorThicknesses.map((doorThicknessMm) => ({
        ...MULTI_HOOK_RACK_4_FIXTURE,
        doorThicknessMm,
        strapLabel: '',
      })),
      ...doorThicknesses.map((doorThicknessMm) => ({
        ...CABINET_TOWEL_BAR_FIXTURE,
        doorThicknessMm,
      })),
      // Extreme single_hook min bounds + secondaryUpperHook
      {
        ...BATH_TOWEL_HOOK_FIXTURE,
        doorThicknessMm: 4,
        doorClearanceMm: 0.2,
        topStrapThicknessMm: 1.2,
        frontDropMm: 30,
        backDropMm: 20,
        hookReachMm: 20,
        hookTipRiseMm: 10,
        bodyThicknessMm: 3.5,
        hookWidthMm: 14,
        secondaryUpperHook: true,
        strapLabel: '',
      },
      // Extreme single_hook max bounds (120mm + pad recess + 6 copies + angled_lip)
      {
        ...BATH_TOWEL_HOOK_FIXTURE,
        doorThicknessMm: 120,
        doorClearanceMm: 1.5,
        topStrapThicknessMm: 6.0,
        padRecessDepthMm: 2.0,
        frontDropMm: 180,
        backDropMm: 100,
        hookReachMm: 65,
        hookTipRiseMm: 42,
        bodyThicknessMm: 9.0,
        hookWidthMm: 45,
        tipStyle: 'angled_lip' as const,
        secondaryUpperHook: true,
        copyCount: 6,
        strapLabel: 'BATHROOM TOWEL',
      },
      // Extreme double_sided_hook with thick walls, 66mm slab, short drop, and rounded tips
      {
        ...SHOWER_GLASS_DOUBLE_HOOK_FIXTURE,
        doorThicknessMm: 66,
        frontDropMm: 35,
        backDropMm: 20,
        hookReachMm: 20,
        backHookReachMm: 16,
        bodyThicknessMm: 9.0,
        padRecessDepthMm: 2.0,
        tipStyle: 'rounded' as const,
        copyCount: 3,
      },
      // Tightest multi_hook_rack (140mm rail, 6 hooks, 66mm door) and widest (320mm rail, 120mm door)
      {
        ...MULTI_HOOK_RACK_4_FIXTURE,
        doorThicknessMm: 66,
        rackLengthMm: 140,
        hookCount: 6,
        dovetailClearanceMm: 0.4,
      },
      {
        ...MULTI_HOOK_RACK_4_FIXTURE,
        doorThicknessMm: 120,
        rackLengthMm: 320,
        hookCount: 2,
        dovetailClearanceMm: 0.15,
      },
      // Extreme cabinet_towel_bar (min & max + label)
      {
        ...CABINET_TOWEL_BAR_FIXTURE,
        doorThicknessMm: 4,
        towelBarLengthMm: 80,
        towelBarStandOffMm: 24,
      },
      {
        ...CABINET_TOWEL_BAR_FIXTURE,
        doorThicknessMm: 66,
        towelBarLengthMm: 220,
        towelBarStandOffMm: 55,
        strapLabel: 'KITCHEN',
      },
    ];

    for (const opts of sweepCases) {
      expect(validateOverDoorOptions(opts).valid).toBe(true);
      const parts = generateOverDoorHookParts(opts);
      assertFiniteGrounded(parts);
      assertNonOverlappingXY(parts);
      for (const part of parts) {
        expect(computeSignedVolumeMm3(part.geometry)).toBeGreaterThan(0);
      }
      const stl = exportToBinaryStl(parts);
      const tris = new DataView(stl).getUint32(80, true);
      expect(stl.byteLength).toBe(84 + tris * 50);
      parts.forEach((p) => p.geometry.dispose());
    }
  });

  it('shifts embossed label cleanly via labelOffsetMm in single_hook and multi_hook_rack modes', () => {
    expect(validateOverDoorOptions({ ...BATH_TOWEL_HOOK_FIXTURE, labelOffsetMm: 80 }).valid).toBe(false);

    const negHook = generateOverDoorHookParts({ ...BATH_TOWEL_HOOK_FIXTURE, labelOffsetMm: -16 });
    const posHook = generateOverDoorHookParts({ ...BATH_TOWEL_HOOK_FIXTURE, labelOffsetMm: 16 });
    negHook[1].geometry.computeBoundingBox();
    posHook[1].geometry.computeBoundingBox();
    const negY = negHook[1].geometry.boundingBox!.getCenter(new THREE.Vector3()).y;
    const posY = posHook[1].geometry.boundingBox!.getCenter(new THREE.Vector3()).y;
    expect(posY - negY).toBeGreaterThan(20);
    negHook.forEach((p) => p.geometry.dispose());
    posHook.forEach((p) => p.geometry.dispose());

    const negRack = generateOverDoorHookParts({ ...MULTI_HOOK_RACK_4_FIXTURE, labelOffsetMm: -25 });
    const posRack = generateOverDoorHookParts({ ...MULTI_HOOK_RACK_4_FIXTURE, labelOffsetMm: 25 });
    const negLabel = negRack.find((p) => p.name === 'RailLabel')!;
    const posLabel = posRack.find((p) => p.name === 'RailLabel')!;
    negLabel.geometry.computeBoundingBox();
    posLabel.geometry.computeBoundingBox();
    const negX = negLabel.geometry.boundingBox!.getCenter(new THREE.Vector3()).x;
    const posX = posLabel.geometry.boundingBox!.getCenter(new THREE.Vector3()).x;
    expect(posX - negX).toBeGreaterThan(40);
    negRack.forEach((p) => p.geometry.dispose());
    posRack.forEach((p) => p.geometry.dispose());
  });
});
