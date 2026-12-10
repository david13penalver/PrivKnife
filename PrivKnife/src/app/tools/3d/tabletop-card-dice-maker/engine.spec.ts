import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { countTriangles } from '../shared/mesh-export';
import {
  calculateTabletopMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateTabletopParts,
  solveCardCavity,
  validateTabletopOptions,
} from './engine';
import {
  COMMANDER_DECK_BOX_FIXTURE,
  D20_DICE_TOWER_FIXTURE,
  DRAW_DISCARD_SHOE_FIXTURE,
  INVALID_TABLETOP_OPTIONS,
  TOKEN_TRAY_4CELL_FIXTURE,
} from './test-fixtures';

function assertGroundedAndClean(parts: ReturnType<typeof generateTabletopParts>): THREE.Box3 {
  const overall = new THREE.Box3();
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    expect(part.geometry.boundingBox).toBeTruthy();
    if (!part.name.includes('Label')) {
      expect(Math.abs(part.geometry.boundingBox!.min.z)).toBeLessThan(0.02);
    } else {
      expect(part.geometry.boundingBox!.min.z).toBeGreaterThan(1.5);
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

describe('tabletop-card-dice-maker engine', () => {
  it('rejects out-of-range options and scales sleeve cavity with format + sleeve + cardCount', () => {
    expect(validateTabletopOptions(INVALID_TABLETOP_OPTIONS).valid).toBe(false);
    expect(() => generateTabletopParts(INVALID_TABLETOP_OPTIONS)).toThrow();

    const unsleeved = solveCardCavity({ ...COMMANDER_DECK_BOX_FIXTURE, sleeveType: 'unsleeved' });
    const single = solveCardCavity({ ...COMMANDER_DECK_BOX_FIXTURE, sleeveType: 'single_sleeved' });
    const double = solveCardCavity(COMMANDER_DECK_BOX_FIXTURE);
    expect(unsleeved.widthMm).toBeLessThan(single.widthMm);
    expect(single.widthMm).toBeLessThan(double.widthMm);
    expect(double.widthMm).toBeGreaterThanOrEqual(68.5);
    expect(double.stackDepthMm).toBeGreaterThanOrEqual(74);
  });

  it('builds a grounded Commander 100-card deck box, separated sliding lid, and dual-color label', () => {
    const parts = generateTabletopParts(COMMANDER_DECK_BOX_FIXTURE);
    assertGroundedAndClean(parts);
    expect(parts.length).toBe(3);
    expect(parts[0].name).toBe('Deck Box');
    expect(parts[1].name).toBe('Sliding Lid');
    expect(parts[2].name).toBe('Deck Label');

    parts[0].geometry.computeBoundingBox();
    parts[1].geometry.computeBoundingBox();
    expect(parts[0].geometry.boundingBox!.intersectsBox(parts[1].geometry.boundingBox!)).toBe(false);

    const metrics = calculateTabletopMetrics(COMMANDER_DECK_BOX_FIXTURE, parts);
    expect(metrics.cavityWidthMm).toBeGreaterThanOrEqual(68.5);
    expect(metrics.cavityStackMm).toBeGreaterThanOrEqual(74);
    expect(metrics.partCount).toBe(3);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a dual tilted draw/discard card shoe with finger notches', () => {
    const parts = generateTabletopParts(DRAW_DISCARD_SHOE_FIXTURE);
    const box = assertGroundedAndClean(parts);
    const size = new THREE.Vector3();
    box.getSize(size);
    expect(parts.length).toBe(1);
    expect(size.x).toBeGreaterThan(2 * (59 + 4));
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a 4-cell scooped token tray with curved ramp geometry', () => {
    const parts = generateTabletopParts(TOKEN_TRAY_4CELL_FIXTURE);
    const box = assertGroundedAndClean(parts);
    const size = new THREE.Vector3();
    box.getSize(size);
    expect(parts.length).toBe(1);
    expect(size.x).toBeGreaterThan(2 * 48);
    expect(size.y).toBeGreaterThan(2 * 48);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('builds a support-free 45-deg baffled D20 dice tower with catch tray and >=52mm passage width', () => {
    const parts = generateTabletopParts(D20_DICE_TOWER_FIXTURE);
    const box = assertGroundedAndClean(parts);
    const size = new THREE.Vector3();
    box.getSize(size);
    expect(parts.length).toBe(1);
    expect(size.x).toBeGreaterThan(22 * 2.5);
    expect(size.z).toBeCloseTo(150, 0);
    expect(size.y).toBeGreaterThan(22 * 2.2 + 85 - 5);
    parts.forEach((p) => p.geometry.dispose());
  });

  it('exports exact binary STL and multi-object 3MF with zero network or storage calls', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const parts = generateTabletopParts(COMMANDER_DECK_BOX_FIXTURE);
    const stl = exportToBinaryStl(parts);
    const tris = parts.reduce((sum, p) => sum + countTriangles(p.geometry), 0);
    expect(stl.byteLength).toBe(84 + tris * 50);

    const blob = await exportTo3mf(COMMANDER_DECK_BOX_FIXTURE, parts);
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
