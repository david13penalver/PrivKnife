import * as THREE from 'three';
import {
  booleanMesh,
  box,
  cylinder,
  extrude,
  MeshPart,
  within,
} from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import {
  DisplayStandMetrics,
  DisplayStandMiniBaseOptions,
  MiniBaseShape,
} from './types';

export function validateDisplayStandOptions(
  options: DisplayStandMiniBaseOptions
): { valid: boolean; error?: string } {
  const errors: string[] = [];
  if (!within(options.clearanceMm, 0.1, 0.4)) errors.push('clearanceMm 0.10-0.40');
  if (!within(options.baseWidthMm, 20, 120)) errors.push('baseWidthMm 20-120');
  if (!within(options.baseDepthMm, 20, 120)) errors.push('baseDepthMm 20-120');
  if (!within(options.baseHeightMm, 3.0, 6.0)) errors.push('baseHeightMm 3.0-6.0');
  if (!within(options.magnetDiameterMm, 4, 12)) errors.push('magnetDiameterMm 4-12');
  if (!within(options.magnetThicknessMm, 1.0, 3.5)) errors.push('magnetThicknessMm 1.0-3.5');
  if (
    options.mode === 'mini_base' &&
    options.includeMagnetPocket &&
    options.baseHeightMm < options.magnetThicknessMm + 0.8
  ) {
    errors.push('baseHeightMm must exceed magnetThicknessMm + 0.8 mm roof');
  }
  if (!Number.isInteger(options.copyCount) || !within(options.copyCount, 1, 20)) {
    errors.push('copyCount 1-20');
  }
  if (!within(options.standWidthMm, 40, 140)) errors.push('standWidthMm 40-140');
  if (!within(options.itemThicknessMm, 3, 35)) errors.push('itemThicknessMm 3-35');
  if (!within(options.backrestHeightMm, 50, 150)) errors.push('backrestHeightMm 50-150');
  if (!within(options.tiltAngleDeg, 10, 35)) errors.push('tiltAngleDeg 10-35');
  if (!Number.isInteger(options.tierCount) || !within(options.tierCount, 1, 4)) {
    errors.push('tierCount 1-4');
  }
  if (!within(options.riserWidthMm, 70, 240)) errors.push('riserWidthMm 70-240');
  if (!within(options.tierDepthMm, 30, 75)) errors.push('tierDepthMm 30-75');
  if (!within(options.tierStepHeightMm, 18, 55)) errors.push('tierStepHeightMm 18-55');
  if (!within(options.gripWidthMm, 40, 110)) errors.push('gripWidthMm 40-110');
  if (!within(options.cradleDepthMm, 20, 55)) errors.push('cradleDepthMm 20-55');

  return errors.length > 0 ? { valid: false, error: errors.join('; ') } : { valid: true };
}

function makeBeveledFrustum(
  shape: MiniBaseShape,
  bottomRadius: number,
  topRadius: number,
  height: number,
  bottomZ: number,
  ovalScaleY: number
): THREE.BufferGeometry {
  if (shape === 'square') {
    const g = cylinder(topRadius * Math.SQRT2, height, 0, 0, bottomZ, 4, bottomRadius * Math.SQRT2);
    g.rotateZ(Math.PI / 4);
    return g;
  }
  if (shape === 'hex') {
    const invCos30 = 1 / Math.cos(Math.PI / 6);
    return cylinder(topRadius * invCos30, height, 0, 0, bottomZ, 6, bottomRadius * invCos30);
  }
  const g = cylinder(topRadius, height, 0, 0, bottomZ, 48, bottomRadius);
  if (shape === 'oval') {
    g.scale(1, ovalScaleY, 1);
  }
  return g;
}

function buildSingleMiniBase(options: DisplayStandMiniBaseOptions): THREE.BufferGeometry {
  const w = options.baseWidthMm;
  const d = options.baseShape === 'oval' ? options.baseDepthMm : w;
  const h = options.baseHeightMm;
  const bevelInset = h * Math.tan((12 * Math.PI) / 180);
  const bottomR = w / 2;
  const topR = Math.max(4, bottomR - bevelInset);
  const ovalScaleY = d / w;

  let base = makeBeveledFrustum(options.baseShape, bottomR, topR, h, 0, ovalScaleY);

  // Hollow underside cavity leaving >= 1.2mm top plate
  const hollowBottomR = Math.max(3, bottomR - 2.2);
  const hollowTopR = Math.max(2, topR - 2.2);
  const cavityH = Math.max(0.8, h - 1.2);
  const cavity = makeBeveledFrustum(options.baseShape, hollowBottomR, hollowTopR, cavityH + 0.2, -0.2, ovalScaleY);
  const hollowed = booleanMesh(base, cavity, 'subtract');
  base.dispose();
  cavity.dispose();
  base = hollowed;

  if (options.includeMagnetPocket) {
    const holeR = (options.magnetDiameterMm + options.clearanceMm) / 2;
    const bossR = holeR + 1.4;
    const bossH = Math.min(h - 0.1, options.magnetThicknessMm + 0.8);
    const boss = cylinder(bossR, bossH, 0, 0, 0, 32);
    const withBoss = booleanMesh(base, boss, 'add');
    base.dispose();
    boss.dispose();
    base = withBoss;

    const pocket = cylinder(holeR, options.magnetThicknessMm + 0.25, 0, 0, -0.1, 32);
    const carved = booleanMesh(base, pocket, 'subtract');
    base.dispose();
    pocket.dispose();
    base = carved;
  }

  if (options.includeSlottaSlot) {
    const slotW = Math.min(w * 0.72, w - 8);
    const slot = box(slotW, 2.2, h + 2, 0, 0, -0.5);
    const slotted = booleanMesh(base, slot, 'subtract');
    base.dispose();
    slot.dispose();
    base = slotted;
  }

  return base;
}

function buildMiniBaseBatch(
  options: DisplayStandMiniBaseOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(20);
  const template = buildSingleMiniBase(options);
  template.computeBoundingBox();
  const size = template.boundingBox!.getSize(new THREE.Vector3());
  const minZ = template.boundingBox!.min.z;
  template.translate(0, 0, -minZ);

  const count = options.copyCount;
  const cols = Math.min(count, 5);
  const rows = Math.ceil(count / cols);
  const pitchX = size.x + 4.5;
  const pitchY = size.y + 4.5;
  const parts: MeshPart[] = [];

  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col - (cols - 1) / 2) * pitchX;
    const y = ((rows - 1) / 2 - row) * pitchY;
    const copy = template.clone();
    copy.translate(x, y, 0);
    parts.push({ name: `Miniature Base ${i + 1}`, geometry: copy, material: 0 });
    onProgress?.(30 + Math.round(((i + 1) / count) * 65));
  }

  template.dispose();
  return parts;
}

function buildCollectorEasel(
  options: DisplayStandMiniBaseOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(25);
  const width = options.standWidthMm;
  const slotDepth = options.itemThicknessMm + 1.2;
  const lipH = Math.min(20, Math.max(9, options.itemThicknessMm * 0.55 + 6));
  const backH = options.backrestHeightMm;
  const tiltRad = (options.tiltAngleDeg * Math.PI) / 180;
  const leanBack = Math.sin(tiltRad) * backH;
  const rearHeel = Math.max(40, leanBack + 28);
  const t = 4.2;
  const frontLipT = 3.2;

  // Build side profile (X_2d = Y_world depth, Y_2d = Z_world height) grounded at Y_2d = 0
  const baseFront = -(slotDepth + frontLipT + 4);
  const heelEnd = baseFront + frontLipT + slotDepth + rearHeel;
  const backTopY = Math.cos(tiltRad) * backH;
  const backTopX = baseFront + frontLipT + slotDepth + leanBack;

  const profile = new THREE.Shape();
  profile.moveTo(baseFront, 0);
  profile.lineTo(heelEnd, 0);
  profile.lineTo(heelEnd, t);
  profile.lineTo(backTopX + t, backTopY);
  profile.lineTo(backTopX, backTopY);
  profile.lineTo(baseFront + frontLipT + slotDepth, t);
  profile.lineTo(baseFront + frontLipT, t);
  profile.lineTo(baseFront + frontLipT, lipH);
  profile.lineTo(baseFront, lipH);
  profile.closePath();

  let easel = extrude(profile, width);
  easel.rotateX(Math.PI / 2);
  easel.rotateZ(Math.PI / 2);
  easel.computeBoundingBox();
  const cx = (easel.boundingBox!.min.x + easel.boundingBox!.max.x) / 2;
  const cy = (easel.boundingBox!.min.y + easel.boundingBox!.max.y) / 2;
  easel.translate(-cx, -cy, -easel.boundingBox!.min.z);

  onProgress?.(75);
  if (options.includeCableNotch) {
    const notch = box(14, Math.abs(baseFront) + slotDepth + 24, lipH + 4, 0, -rearHeel * 0.25, -0.5);
    const notched = booleanMesh(easel, notch, 'subtract');
    easel.dispose();
    notch.dispose();
    easel = notched;
  }

  onProgress?.(95);
  return [{ name: 'Collector Easel', geometry: easel, material: 0 }];
}

function buildDisplayRiser(
  options: DisplayStandMiniBaseOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(25);
  const w = options.riserWidthMm;
  const tiers = options.tierCount;
  const td = options.tierDepthMm;
  const stepH = options.tierStepHeightMm;
  const totalD = tiers * td;

  // Build solid stepped terrace profile grounded at Z = 0
  const pieces: THREE.BufferGeometry[] = [];
  for (let i = 0; i < tiers; i++) {
    const h = (i + 1) * stepH;
    const cy = -totalD / 2 + i * td + td / 2;
    pieces.push(box(w, td + (i < tiers - 1 ? 0.05 : 0), h, 0, cy, 0));
  }

  let riser = pieces[0];
  for (let i = 1; i < pieces.length; i++) {
    const next = booleanMesh(riser, pieces[i], 'add');
    riser.dispose();
    pieces[i].dispose();
    riser = next;
  }

  onProgress?.(65);
  // Carve 45-degree vaulted arches through back/middle under elevated steps (zero overhang supports)
  if (tiers >= 2 && w >= 70) {
    const archW = w - 24;
    const archH = Math.max(10, tiers * stepH - 10);
    const peak = Math.min(archH, archW / 2);
    const vaultShape = new THREE.Shape();
    vaultShape.moveTo(-archW / 2, -0.5);
    vaultShape.lineTo(archW / 2, -0.5);
    vaultShape.lineTo(archW / 2, Math.max(2, archH - peak));
    vaultShape.lineTo(0, archH);
    vaultShape.lineTo(-archW / 2, Math.max(2, archH - peak));
    vaultShape.closePath();

    const vaultLen = (tiers - 1) * td + 2;
    const vault = extrude(vaultShape, vaultLen);
    vault.rotateX(Math.PI / 2);
    vault.computeBoundingBox();
    const vcx = (vault.boundingBox!.min.x + vault.boundingBox!.max.x) / 2;
    const rearStartY = -totalD / 2 + td + (vaultLen - 2) / 2;
    const vcy = (vault.boundingBox!.min.y + vault.boundingBox!.max.y) / 2;
    vault.translate(-vcx, rearStartY - vcy, -0.1);

    const carved = booleanMesh(riser, vault, 'subtract');
    riser.dispose();
    vault.dispose();
    riser = carved;
  }

  onProgress?.(95);
  return [{ name: 'Tiered Display Riser', geometry: riser, material: 0 }];
}

function buildControllerStand(
  options: DisplayStandMiniBaseOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(25);
  const gripW = options.gripWidthMm;
  const cradleD = options.cradleDepthMm;
  const baseW = Math.max(76, gripW + 24);
  const baseD = Math.max(85, cradleD + 52);
  const baseH = 6.0;

  const basePlate = box(baseW, baseD, baseH, 0, 0, 0);
  const armW = 14;
  const armOffsetX = gripW / 2 + armW * 0.45;
  const armH = 62;
  const armBody = box(armW, cradleD + 14, armH, 0, 4, baseH - 0.1);
  const hookCut = box(armW + 2, cradleD, 24, 0, -2, baseH + armH - 22);
  const cradleArm = booleanMesh(armBody, hookCut, 'subtract');
  armBody.dispose();
  hookCut.dispose();

  const leftArm = cradleArm.clone();
  leftArm.translate(-armOffsetX, 0, 0);
  const rightArm = cradleArm;
  rightArm.translate(armOffsetX, 0, 0);

  let stand = booleanMesh(basePlate, leftArm, 'add');
  basePlate.dispose();
  leftArm.dispose();
  const standFull = booleanMesh(stand, rightArm, 'add');
  stand.dispose();
  rightArm.dispose();
  stand = standFull;

  onProgress?.(85);
  const parts: MeshPart[] = [{ name: 'Controller Stand', geometry: stand, material: 0 }];
  const lbl = options.standLabel.trim();
  if (lbl.length > 0) {
    const textGeo = strokeLabel(lbl, 6.2, baseW - 14, 0.85, 0);
    if (textGeo) {
      textGeo.scale(1, 1, 0.8 / 0.55);
      textGeo.translate(0, baseD / 2 - 11, baseH - 0.02);
      parts.push({ name: 'Stand Label', geometry: textGeo, material: 1 });
    }
  }

  onProgress?.(95);
  return parts;
}

export function generateDisplayStandParts(
  options: DisplayStandMiniBaseOptions,
  onProgress?: (percent: number) => void
): MeshPart[] {
  const validation = validateDisplayStandOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid display stand options');
  }
  onProgress?.(5);

  switch (options.mode) {
    case 'mini_base':
      return buildMiniBaseBatch(options, onProgress);
    case 'collector_easel':
      return buildCollectorEasel(options, onProgress);
    case 'display_riser':
      return buildDisplayRiser(options, onProgress);
    case 'controller_stand':
      return buildControllerStand(options, onProgress);
  }
}

export function calculateDisplayStandMetrics(
  _options: DisplayStandMiniBaseOptions,
  parts: readonly MeshPart[]
): DisplayStandMetrics {
  const base = measureMeshes(parts);
  return {
    widthMm: Math.round(base.widthMm * 10) / 10,
    depthMm: Math.round(base.depthMm * 10) / 10,
    heightMm: Math.round(base.heightMm * 10) / 10,
    partCount: parts.length,
    triangleCount: base.triangleCount,
    estimatedWeightG: Math.max(1, Math.round(base.estimatedWeightG * 10) / 10),
    estimatedPrintTimeHours: Math.max(0.2, Math.round(base.estimatedPrintTimeHours * 100) / 100),
  };
}

export function exportToBinaryStl(parts: readonly MeshPart[]): ArrayBuffer {
  return exportMeshStl(parts);
}

export async function exportTo3mf(
  options: DisplayStandMiniBaseOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf('PrivKnife Miniature Base & Display Stand', parts, [
    { name: 'Primary Body', hex: options.bodyColorHex },
    { name: 'Accent Label', hex: options.labelColorHex },
  ]);
}
