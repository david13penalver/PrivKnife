import * as THREE from 'three';
import {
  box,
  combine,
  extrude,
  MeshPart,
  within,
} from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import { PlantStakeLabelOptions, PlantStakeMetrics } from './types';

export function parseLabelBatch(labelsCsv: string): string[] {
  return labelsCsv
    .split(/[,\n]+/)
    .map((s) => s.trim().toUpperCase().slice(0, 18))
    .filter((s) => s.length > 0)
    .slice(0, 12);
}

export function validatePlantStakeOptions(
  options: PlantStakeLabelOptions
): { valid: boolean; error?: string } {
  const errors: string[] = [];
  const labels = parseLabelBatch(options.labelsCsv);
  if (labels.length === 0) errors.push('labelsCsv must contain at least 1 label');
  if (!within(options.baseThicknessMm, 1.8, 4.5)) errors.push('baseThicknessMm 1.8-4.5');
  if (!within(options.textReliefMm, 0.4, 1.4)) errors.push('textReliefMm 0.4-1.4');
  if (!within(options.headWidthMm, 45, 110)) errors.push('headWidthMm 45-110');
  if (!within(options.headHeightMm, 18, 38)) errors.push('headHeightMm 18-38');
  if (!within(options.stakeLengthMm, 60, 145)) errors.push('stakeLengthMm 60-145');
  if (!within(options.spikeLengthMm, 85, 170)) errors.push('spikeLengthMm 85-170');
  if (!within(options.spikeWidthMm, 16, 28)) errors.push('spikeWidthMm 16-28');
  if (!within(options.potRimThicknessMm, 3, 14)) errors.push('potRimThicknessMm 3-14');
  if (!within(options.tagWidthMm, 30, 75)) errors.push('tagWidthMm 30-75');
  if (!within(options.tagHeightMm, 12, 26)) errors.push('tagHeightMm 12-26');
  if (!within(options.tieSlotWidthMm, 3.0, 6.5)) errors.push('tieSlotWidthMm 3.0-6.5');

  return errors.length > 0 ? { valid: false, error: errors.join('; ') } : { valid: true };
}

function buildTextAtZ(
  text: string,
  letterH: number,
  maxWidth: number,
  reliefMm: number,
  baseZ: number
): THREE.BufferGeometry {
  const stroke = Math.max(0.55, Math.min(0.85, letterH * 0.19));
  const raw = strokeLabel(text, letterH, maxWidth, stroke, 0);
  if (!raw) {
    return box(2, 2, reliefMm, 0, 0, baseZ);
  }
  raw.scale(1, 1, reliefMm / 0.55);
  raw.translate(0, 0, baseZ);
  return raw;
}

function makeTStakePiece(
  label: string,
  options: PlantStakeLabelOptions
): { body: THREE.BufferGeometry; text: THREE.BufferGeometry } {
  const hw = options.headWidthMm / 2;
  const hh = options.headHeightMm;
  const stakeL = options.stakeLengthMm;
  const halfNeck = 7.0;
  const halfTip = 1.4;
  const r = 4.0;
  const totalH = hh + stakeL;
  const topY = totalH / 2;
  const headBottomY = topY - hh;
  const tipY = -totalH / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, topY);
  shape.lineTo(hw - r, topY);
  shape.quadraticCurveTo(hw, topY, hw, topY - r);
  shape.lineTo(hw, headBottomY + r);
  shape.quadraticCurveTo(hw, headBottomY, hw - r, headBottomY);
  shape.lineTo(halfNeck + 4, headBottomY);
  shape.quadraticCurveTo(halfNeck, headBottomY, halfNeck, headBottomY - 5);
  shape.lineTo(halfTip, tipY + 6);
  shape.lineTo(0, tipY);
  shape.lineTo(-halfTip, tipY + 6);
  shape.lineTo(-halfNeck, headBottomY - 5);
  shape.quadraticCurveTo(-halfNeck, headBottomY, -halfNeck - 4, headBottomY);
  shape.lineTo(-hw + r, headBottomY);
  shape.quadraticCurveTo(-hw, headBottomY, -hw, headBottomY + r);
  shape.lineTo(-hw, topY - r);
  shape.quadraticCurveTo(-hw, topY, -hw + r, topY);

  const body = extrude(shape, options.baseThicknessMm);
  const letterH = Math.min(8.5, options.headHeightMm * 0.45);
  const text = buildTextAtZ(
    label,
    letterH,
    options.headWidthMm - 10,
    options.textReliefMm,
    options.baseThicknessMm
  );
  text.translate(0, topY - hh / 2, 0);
  return { body, text };
}

function makeSpikePiece(
  label: string,
  options: PlantStakeLabelOptions
): { body: THREE.BufferGeometry; text: THREE.BufferGeometry } {
  const w = options.spikeWidthMm;
  const hw = w / 2;
  const len = options.spikeLengthMm;
  const topY = len / 2;
  const tipY = -len / 2;
  const pointLen = 22;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + 3, topY);
  shape.lineTo(hw - 3, topY);
  shape.quadraticCurveTo(hw, topY, hw, topY - 3);
  shape.lineTo(hw, tipY + pointLen);
  shape.lineTo(0, tipY);
  shape.lineTo(-hw, tipY + pointLen);
  shape.lineTo(-hw, topY - 3);
  shape.quadraticCurveTo(-hw, topY, -hw + 3, topY);

  const body = extrude(shape, options.baseThicknessMm);
  const textZoneL = len - pointLen - 16;
  const letterH = Math.min(8.0, w * 0.48);
  const text = buildTextAtZ(
    label,
    letterH,
    textZoneL,
    options.textReliefMm,
    options.baseThicknessMm
  );
  text.rotateZ(Math.PI / 2);
  text.translate(0, topY - textZoneL / 2 - 6, 0);
  return { body, text };
}

function makePotRimClipPiece(
  label: string,
  options: PlantStakeLabelOptions
): { body: THREE.BufferGeometry; text: THREE.BufferGeometry } {
  const rimGap = Math.max(2.6, options.potRimThicknessMm - 0.2);
  const legW = 3.2;
  const clipDepth = 20;
  const flagW = 44;
  const flagH = 18;

  // Flat tag plaque grounded at Z=0 fused with planar side-channel saddle grip
  const armX = rimGap / 2 + legW / 2;
  const plate = box(flagW, flagH, options.baseThicknessMm, 0, flagH / 2, 0);
  const leftLeg = box(legW, clipDepth, options.baseThicknessMm, -armX, -clipDepth / 2 + 0.5, 0);
  const rightLeg = box(legW, clipDepth, options.baseThicknessMm, armX, -clipDepth / 2 + 0.5, 0);
  const clipBody = combine([plate, leftLeg, rightLeg]);
  plate.dispose();
  leftLeg.dispose();
  rightLeg.dispose();

  const text = buildTextAtZ(
    label,
    6.4,
    flagW - 8,
    options.textReliefMm,
    options.baseThicknessMm
  );
  text.translate(0, flagH / 2, 0);
  return { body: clipBody, text };
}

function makeCableTagPiece(
  label: string,
  options: PlantStakeLabelOptions
): { body: THREE.BufferGeometry; text: THREE.BufferGeometry } {
  const w = options.tagWidthMm;
  const h = options.tagHeightMm;
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(4.0, hh * 0.45);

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

  let textMaxW = w - 10;
  let textOffsetX = 0;

  if (options.singleEyeletMode) {
    const hole = new THREE.Path();
    hole.absarc(-hw + 5.5, 0, 2.25, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    textMaxW = w - 15;
    textOffsetX = 3.5;
  } else {
    const slotW = 2.6;
    const slotH = Math.min(h - 4, options.tieSlotWidthMm);
    const addSlot = (cx: number) => {
      const hole = new THREE.Path();
      hole.moveTo(cx - slotW / 2, -slotH / 2);
      hole.lineTo(cx - slotW / 2, slotH / 2);
      hole.lineTo(cx + slotW / 2, slotH / 2);
      hole.lineTo(cx + slotW / 2, -slotH / 2);
      hole.closePath();
      shape.holes.push(hole);
    };
    const slotX = hw - 4.5;
    addSlot(-slotX);
    addSlot(slotX);
    textMaxW = w - 16;
  }

  const body = extrude(shape, options.baseThicknessMm);
  const letterH = Math.min(6.4, h * 0.48);
  const text = buildTextAtZ(
    label,
    letterH,
    Math.max(12, textMaxW),
    options.textReliefMm,
    options.baseThicknessMm
  );
  if (textOffsetX !== 0) text.translate(textOffsetX, 0, 0);
  return { body, text };
}

export function generatePlantStakeParts(
  options: PlantStakeLabelOptions,
  onProgress?: (percent: number) => void
): MeshPart[] {
  const validation = validatePlantStakeOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid plant stake options');
  }
  onProgress?.(5);

  const labels = parseLabelBatch(options.labelsCsv);
  const built = labels.map((label, idx) => {
    let pair: { body: THREE.BufferGeometry; text: THREE.BufferGeometry };
    switch (options.mode) {
      case 't_stake':
        pair = makeTStakePiece(label, options);
        break;
      case 'spike_marker':
        pair = makeSpikePiece(label, options);
        break;
      case 'pot_rim_clip':
        pair = makePotRimClipPiece(label, options);
        break;
      case 'cable_id_tag':
        pair = makeCableTagPiece(label, options);
        break;
    }

    // Alternating 180° bed orientation for T-stakes when batching > 2
    if (options.mode === 't_stake' && labels.length > 2 && idx % 2 === 1) {
      pair.body.rotateZ(Math.PI);
      pair.text.rotateZ(Math.PI);
    }

    pair.body.computeBoundingBox();
    const size = pair.body.boundingBox!.getSize(new THREE.Vector3());
    onProgress?.(10 + Math.round(((idx + 1) / labels.length) * 80));
    return { label, ...pair, size };
  });

  const maxW = Math.max(...built.map((b) => b.size.x));
  const maxD = Math.max(...built.map((b) => b.size.y));
  const cols = options.mode === 'spike_marker' ? Math.min(built.length, 6) : Math.min(built.length, 3);
  const rows = Math.ceil(built.length / cols);
  const pitchX = maxW + 5.0;
  const pitchY = maxD + 5.0;

  const parts: MeshPart[] = [];
  built.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = (col - (cols - 1) / 2) * pitchX;
    const y = ((rows - 1) / 2 - row) * pitchY;
    item.body.translate(x, y, 0);
    item.text.translate(x, y, 0);
    parts.push({ name: `Tag Body ${idx + 1} (${item.label})`, geometry: item.body, material: 0 });
    parts.push({ name: `Tag Label ${idx + 1} (${item.label})`, geometry: item.text, material: 1 });
  });

  onProgress?.(95);
  return parts;
}

export function calculatePlantStakeMetrics(
  options: PlantStakeLabelOptions,
  parts: readonly MeshPart[]
): PlantStakeMetrics {
  const base = measureMeshes(parts);
  const tagCount = parseLabelBatch(options.labelsCsv).length;
  const estimatedWeightG = Math.max(0.8, Math.round(base.estimatedWeightG * 100) / 100);
  const estimatedPrintTimeMinutes = Math.max(6, Math.round((estimatedWeightG * 3.8 + 3) * 10) / 10);

  return {
    widthMm: Math.round(base.widthMm * 10) / 10,
    depthMm: Math.round(base.depthMm * 10) / 10,
    heightMm: Math.round(base.heightMm * 100) / 100,
    tagCount,
    colorSwapHeightMm: Math.round(options.baseThicknessMm * 100) / 100,
    triangleCount: base.triangleCount,
    estimatedWeightG,
    estimatedPrintTimeMinutes,
  };
}

export function exportToBinaryStl(parts: readonly MeshPart[]): ArrayBuffer {
  return exportMeshStl(parts);
}

export async function exportTo3mf(
  options: PlantStakeLabelOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf('PrivKnife Garden Plant Stakes & Cable Tags', parts, [
    { name: 'Tag Body', hex: options.bodyColorHex },
    { name: 'Raised Label', hex: options.labelColorHex },
  ]);
}
