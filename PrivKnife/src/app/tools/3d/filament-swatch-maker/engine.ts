import * as THREE from 'three';
import {
  booleanMesh,
  box,
  combine,
  extrude,
  MeshPart,
  within,
} from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import {
  FilamentSwatchMetrics,
  FilamentSwatchOptions,
  SWATCH_CORNER_RADIUS_MM,
  SWATCH_KEYRING_HOLE_DIAMETER_MM,
  SWATCH_TRANSPARENCY_STEPS,
} from './types';

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function validateFilamentSwatchOptions(options: FilamentSwatchOptions): string[] {
  const errors: string[] = [];
  if (!within(options.layerHeightMm, 0.08, 0.32)) errors.push('layerHeightMm must be 0.08-0.32 mm');
  if (!within(options.clearanceMm, 0.1, 0.4)) errors.push('clearanceMm must be 0.10-0.40 mm');
  if (!within(options.cardWidthMm, 24, 75)) errors.push('cardWidthMm must be 24-75 mm');
  if (!within(options.cardHeightMm, 24, 50)) errors.push('cardHeightMm must be 24-50 mm');
  if (!within(options.cardThicknessMm, 1.8, 3.6)) errors.push('cardThicknessMm must be 1.8-3.6 mm');
  if (!Number.isInteger(options.stepCount) || !within(options.stepCount, 5, 10)) {
    errors.push('stepCount must be an integer 5-10');
  }
  if (!Number.isInteger(options.slotCount) || !within(options.slotCount, 8, 36)) {
    errors.push('slotCount must be an integer 8-36');
  }
  if (!within(options.spoolRimThicknessMm, 2.0, 6.0)) {
    errors.push('spoolRimThicknessMm must be 2.0-6.0 mm');
  }
  if (options.filamentDiameterMm !== 1.75 && options.filamentDiameterMm !== 2.85) {
    errors.push('filamentDiameterMm must be 1.75 or 2.85');
  }
  if (!Number.isInteger(options.copyCount) || !within(options.copyCount, 1, 12)) {
    errors.push('copyCount must be an integer 1-12');
  }
  return errors;
}

function makeRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.25, hh * 0.25);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function addRectHole(shape: THREE.Shape, cx: number, cy: number, width: number, height: number): void {
  const hw = width / 2;
  const hh = height / 2;
  const hole = new THREE.Path();
  hole.moveTo(cx - hw, cy - hh);
  hole.lineTo(cx - hw, cy + hh);
  hole.lineTo(cx + hw, cy + hh);
  hole.lineTo(cx + hw, cy - hh);
  hole.closePath();
  shape.holes.push(hole);
}

function addCircleHole(shape: THREE.Shape, cx: number, cy: number, radius: number): void {
  const hole = new THREE.Path();
  hole.absarc(cx, cy, radius, 0, Math.PI * 2, true);
  shape.holes.push(hole);
}

function buildTextBlock(
  lines: string[],
  maxWidth: number,
  yCenter: number,
  areaHeight: number,
  reliefHeight: number,
  zBottom: number
): THREE.BufferGeometry | null {
  const active = lines.map((line) => line.trim()).filter((line) => line.length > 0);
  if (active.length === 0) return null;

  const lineCount = active.length;
  const linePitch = Math.min(5.2, areaHeight / lineCount);
  const letterH = Math.max(1.8, Math.min(3.5, linePitch * 0.68));
  const stroke = Math.max(0.55, Math.min(0.72, letterH * 0.2));
  const parts: THREE.BufferGeometry[] = [];

  active.forEach((line, index) => {
    const raw = strokeLabel(line, letterH, maxWidth, stroke, 0);
    if (!raw) return;
    raw.scale(1, 1, reliefHeight / 0.55);
    const offsetY = yCenter + ((lineCount - 1) / 2 - index) * linePitch;
    raw.translate(0, offsetY, zBottom);
    parts.push(raw);
  });

  if (parts.length === 0) return null;
  const merged = combine(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

function unionStepsIntoFrame(
  frame: THREE.BufferGeometry,
  stepCount: number,
  stepWidth: number,
  paneHeight: number,
  paneY: number,
  startX: number,
  layerHeightMm: number,
  maxThickness: number
): THREE.BufferGeometry {
  let current = frame;
  for (let k = 0; k < stepCount; k++) {
    const stepH = Math.min(maxThickness, round3((k + 1) * layerHeightMm));
    const cx = startX + k * stepWidth + stepWidth / 2;
    const pane = box(stepWidth + 0.04, paneHeight + 0.08, stepH, cx, paneY, 0);
    const next = booleanMesh(current, pane, 'add');
    current.dispose();
    pane.dispose();
    current = next;
  }
  return current;
}

function buildSwatchCard(
  options: FilamentSwatchOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(20);
  const w = options.cardWidthMm;
  const h = options.cardHeightMm;
  const t = options.cardThicknessMm;
  const shape = makeRoundedRectShape(w, h, SWATCH_CORNER_RADIUS_MM);

  if (options.includeKeyringHole) {
    const holeR = SWATCH_KEYRING_HOLE_DIAMETER_MM / 2;
    addCircleHole(shape, -w / 2 + holeR + 2.2, h / 2 - holeR - 2.2, holeR);
  }

  const winW = Math.min(w - 6, 30);
  const winH = h <= 26 ? 4.8 : 6.0;
  const winY = -h / 2 + 2.0 + winH / 2;
  if (options.includeTranslucencySteps) {
    addRectHole(shape, 0, winY, winW, winH);
  }

  let body = extrude(shape, t);
  onProgress?.(45);

  if (options.includeTranslucencySteps) {
    const stepW = winW / SWATCH_TRANSPARENCY_STEPS;
    const startX = -winW / 2;
    body = unionStepsIntoFrame(
      body,
      SWATCH_TRANSPARENCY_STEPS,
      stepW,
      winH,
      winY,
      startX,
      options.layerHeightMm,
      t
    );
  }

  onProgress?.(75);
  const textBottomY = options.includeTranslucencySteps ? winY + winH / 2 + 1.2 : -h / 2 + 2.4;
  const textTopY = h / 2 - 2.2;
  const textCenterY = (textBottomY + textTopY) / 2;
  const textAreaH = Math.max(8, textTopY - textBottomY);
  const maxTextW = Math.max(14, w - (options.includeKeyringHole && w <= 34 ? 10 : 6));
  const labelGeo = buildTextBlock(
    [options.labelLine1, options.labelLine2, options.labelLine3],
    maxTextW,
    textCenterY,
    textAreaH,
    0.62,
    options.textStyle === 'raised' ? t - 0.02 : t - 0.6
  );

  onProgress?.(95);
  if (!labelGeo) {
    return [{ name: 'Swatch Body', geometry: body, material: 0 }];
  }

  if (options.textStyle === 'debossed') {
    const carved = booleanMesh(body, labelGeo, 'subtract');
    body.dispose();
    labelGeo.dispose();
    return [{ name: 'Swatch Body', geometry: carved, material: 0 }];
  }

  return [
    { name: 'Swatch Body', geometry: body, material: 0 },
    { name: 'Embossed Labels', geometry: labelGeo, material: 1 },
  ];
}

function buildTdStepWedge(
  options: FilamentSwatchOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(20);
  const stepCount = options.stepCount;
  const stepW = 9.5;
  const paneH = 18.0;
  const frameMargin = 4.0;
  const headerH = 7.0;
  const winW = stepCount * stepW;
  const totalW = winW + 2 * frameMargin;
  const totalH = paneH + frameMargin + headerH;
  const frameThickness = Math.max(3.2, round3(stepCount * options.layerHeightMm + 0.6));
  const paneY = -(headerH - frameMargin) / 2;

  const shape = makeRoundedRectShape(totalW, totalH, 3.0);
  addRectHole(shape, 0, paneY, winW, paneH);
  addCircleHole(shape, totalW / 2 - 3.6, totalH / 2 - 3.6, 1.75);

  let frame = extrude(shape, frameThickness);
  onProgress?.(50);

  frame = unionStepsIntoFrame(
    frame,
    stepCount,
    stepW,
    paneH,
    paneY,
    -winW / 2,
    options.layerHeightMm,
    frameThickness
  );

  onProgress?.(85);
  const labelPieces: THREE.BufferGeometry[] = [];
  const labelY = totalH / 2 - headerH / 2 - 0.3;
  for (let k = 0; k < stepCount; k++) {
    const mm = round3((k + 1) * options.layerHeightMm).toFixed(1);
    const lbl = strokeLabel(mm, 2.6, stepW - 1.2, 0.55, 0);
    if (!lbl) continue;
    lbl.scale(1, 1, 0.6 / 0.55);
    lbl.translate(-winW / 2 + k * stepW + stepW / 2, labelY, frameThickness - 0.02);
    labelPieces.push(lbl);
  }

  onProgress?.(95);
  if (labelPieces.length === 0) {
    return [{ name: 'TD Wedge Frame', geometry: frame, material: 0 }];
  }

  const labelMerged = combine(labelPieces);
  labelPieces.forEach((p) => p.dispose());
  return [
    { name: 'TD Wedge Frame', geometry: frame, material: 0 },
    { name: 'Step Labels', geometry: labelMerged, material: 1 },
  ];
}

function buildSwatchOrganizer(
  options: FilamentSwatchOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(25);
  const innerW = options.cardWidthMm + 2 * options.clearanceMm;
  const sideWall = 2.6;
  const dividerT = 1.4;
  const slotPitch = options.cardThicknessMm + options.clearanceMm + dividerT;
  const outerW = innerW + 2 * sideWall;
  const outerD = options.slotCount * slotPitch + dividerT + 2 * sideWall;
  const baseH = 2.2;
  const wallH = Math.min(24, Math.max(14, options.cardHeightMm * 0.55));
  const dividerH = wallH - 3.0;

  const solids: THREE.BufferGeometry[] = [];
  solids.push(box(outerW, outerD, baseH, 0, 0, 0));

  // Front and back end walls
  solids.push(box(outerW, sideWall, wallH, 0, -outerD / 2 + sideWall / 2, 0));
  solids.push(box(outerW, sideWall, wallH, 0, outerD / 2 - sideWall / 2, 0));

  // Left and right rails with low center thumb rail for easy card flipping
  const railH = wallH - 5.0 - baseH;
  solids.push(box(sideWall, outerD - 2 * sideWall, railH, -outerW / 2 + sideWall / 2, 0, baseH));
  solids.push(box(sideWall, outerD - 2 * sideWall, railH, outerW / 2 - sideWall / 2, 0, baseH));

  onProgress?.(60);
  // Slotted dividers with open central finger channel (left & right teeth per divider)
  const toothW = Math.max(8, innerW * 0.3);
  const yStart = -outerD / 2 + sideWall + dividerT / 2;
  for (let i = 0; i <= options.slotCount; i++) {
    const y = yStart + i * slotPitch;
    if (i === 0 || i === options.slotCount) {
      solids.push(box(innerW + 0.1, dividerT, dividerH, 0, y, 0));
    } else {
      const toothCenter = innerW / 2 - toothW / 2;
      solids.push(box(toothW, dividerT, dividerH, -toothCenter, y, 0));
      solids.push(box(toothW, dividerT, dividerH, toothCenter, y, 0));
    }
  }

  onProgress?.(90);
  const merged = combine(solids);
  solids.forEach((s) => s.dispose());
  return [{ name: 'Swatch Organizer', geometry: merged, material: 0 }];
}

function buildSingleSpoolClip(rimThicknessMm: number, filamentDiaMm: number): THREE.BufferGeometry {
  const jawGap = Math.max(1.5, rimThicknessMm - 0.15);
  const armT = 2.4;
  const jawLen = 14.0;
  const spineT = 3.2;
  const outerH = jawGap + 2 * armT;
  const halfGap = jawGap / 2;
  const halfOuter = outerH / 2;
  const widthZ = 11.0;

  // U-shaped rim clamp
  const uShape = new THREE.Shape();
  uShape.moveTo(jawLen, -halfOuter);
  uShape.lineTo(-spineT, -halfOuter);
  uShape.lineTo(-spineT, halfOuter);
  uShape.lineTo(jawLen, halfOuter);
  uShape.lineTo(jawLen + 1.2, halfGap + 0.7);
  uShape.lineTo(jawLen, halfGap);
  uShape.lineTo(0, halfGap);
  uShape.lineTo(0, -halfGap);
  uShape.lineTo(jawLen, -halfGap);
  uShape.lineTo(jawLen + 1.2, -halfGap - 0.7);
  uShape.closePath();

  const uBody = extrude(uShape, widthZ);

  // S-grip filament retainer block attached to rear spine
  const gripD = filamentDiaMm + 4.4;
  const gripW = 10.5;
  const cx = -spineT - gripW / 2 + 0.4;
  const block = box(gripW, gripD + 2.4, widthZ, cx, 0, 0);
  let clip = booleanMesh(uBody, block, 'add');
  uBody.dispose();
  block.dispose();

  // Subtractive filament snap bore & entry slot
  const boreR = (filamentDiaMm - 0.04) / 2;
  const bore = new THREE.CylinderGeometry(boreR, boreR, widthZ + 2, 18);
  bore.rotateX(Math.PI / 2);
  bore.translate(cx - 1.2, 0, widthZ / 2);

  const entrySlot = box(gripW * 0.6, filamentDiaMm * 0.72, widthZ + 2, cx - gripW * 0.3, 0, -1);
  const holes = combine([bore, entrySlot]);
  bore.dispose();
  entrySlot.dispose();

  const finished = booleanMesh(clip, holes, 'subtract');
  clip.dispose();
  holes.dispose();
  return finished;
}

function buildSpoolClipBatch(
  options: FilamentSwatchOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(25);
  const template = buildSingleSpoolClip(options.spoolRimThicknessMm, options.filamentDiameterMm);
  template.computeBoundingBox();
  const size = template.boundingBox!.getSize(new THREE.Vector3());
  const center = template.boundingBox!.getCenter(new THREE.Vector3());
  template.translate(-center.x, -center.y, -template.boundingBox!.min.z);

  const count = options.copyCount;
  const cols = Math.min(count, 4);
  const rows = Math.ceil(count / cols);
  const pitchX = size.x + 6.0;
  const pitchY = size.y + 6.0;
  const parts: MeshPart[] = [];

  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col - (cols - 1) / 2) * pitchX;
    const y = ((rows - 1) / 2 - row) * pitchY;
    const copy = template.clone();
    copy.translate(x, y, 0);
    parts.push({
      name: `Spool Clip ${i + 1}`,
      geometry: copy,
      material: 0,
    });
    onProgress?.(30 + Math.round(((i + 1) / count) * 65));
  }

  template.dispose();
  return parts;
}

export function generateFilamentSwatchParts(
  options: FilamentSwatchOptions,
  onProgress?: (percent: number) => void
): MeshPart[] {
  const errors = validateFilamentSwatchOptions(options);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }
  onProgress?.(5);

  switch (options.mode) {
    case 'swatch_card':
      return buildSwatchCard(options, onProgress);
    case 'td_step_wedge':
      return buildTdStepWedge(options, onProgress);
    case 'swatch_organizer':
      return buildSwatchOrganizer(options, onProgress);
    case 'spool_clip':
      return buildSpoolClipBatch(options, onProgress);
  }
}

export function calculateFilamentSwatchMetrics(
  options: FilamentSwatchOptions,
  parts: readonly MeshPart[]
): FilamentSwatchMetrics {
  const base = measureMeshes(parts);
  let minStepThicknessMm = 0;
  let maxStepThicknessMm = round3(base.heightMm);

  if (options.mode === 'td_step_wedge') {
    minStepThicknessMm = round3(options.layerHeightMm);
    maxStepThicknessMm = round3(options.stepCount * options.layerHeightMm);
  } else if (options.mode === 'swatch_card' && options.includeTranslucencySteps) {
    minStepThicknessMm = round3(options.layerHeightMm);
    maxStepThicknessMm = round3(SWATCH_TRANSPARENCY_STEPS * options.layerHeightMm);
  }

  const estimatedWeightG = Math.max(0.8, Math.round(base.estimatedWeightG * 100) / 100);
  const estimatedPrintTimeMinutes = Math.max(5, Math.round((estimatedWeightG * 4.2 + 2) * 10) / 10);

  return {
    widthMm: Math.round(base.widthMm * 10) / 10,
    depthMm: Math.round(base.depthMm * 10) / 10,
    heightMm: Math.round(base.heightMm * 100) / 100,
    minStepThicknessMm,
    maxStepThicknessMm,
    partCount: parts.length,
    triangleCount: base.triangleCount,
    estimatedWeightG,
    estimatedPrintTimeMinutes,
  };
}

export function exportToBinaryStl(parts: readonly MeshPart[]): ArrayBuffer {
  return exportMeshStl(parts);
}

export async function exportTo3mf(
  options: FilamentSwatchOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf('PrivKnife Filament Swatch & TD Tools', parts, [
    { name: 'Filament Body', hex: options.bodyColorHex },
    { name: 'Swatch Label', hex: options.labelColorHex },
  ]);
}
