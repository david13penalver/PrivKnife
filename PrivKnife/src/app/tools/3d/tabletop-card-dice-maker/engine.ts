import * as THREE from 'three';
import {
  booleanMesh,
  box,
  combine,
  cylinder,
  extrude,
  MeshPart,
  within,
} from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import {
  CARD_FORMAT_DIMENSIONS,
  CardCavityDimensions,
  SLEEVE_PROFILES,
  TabletopCardDiceOptions,
  TabletopMetrics,
} from './types';

export function solveCardCavity(options: TabletopCardDiceOptions): CardCavityDimensions {
  const base =
    options.cardPreset === 'custom'
      ? { w: options.customCardWidthMm, h: options.customCardHeightMm }
      : CARD_FORMAT_DIMENSIONS[options.cardPreset];
  const sleeve = SLEEVE_PROFILES[options.sleeveType];
  return {
    widthMm: Math.round((base.w + sleeve.marginMm) * 10) / 10,
    heightMm: Math.round((base.h + sleeve.marginMm) * 10) / 10,
    stackDepthMm: Math.ceil(options.cardCount * sleeve.perCardMm + 2.5),
  };
}

export function validateTabletopOptions(
  options: TabletopCardDiceOptions
): { valid: boolean; error?: string } {
  const errors: string[] = [];
  if (!within(options.customCardWidthMm, 35, 100)) errors.push('customCardWidthMm 35-100');
  if (!within(options.customCardHeightMm, 50, 145)) errors.push('customCardHeightMm 50-145');
  if (!Number.isInteger(options.cardCount) || !within(options.cardCount, 20, 120)) {
    errors.push('cardCount 20-120');
  }
  if (!within(options.wallThicknessMm, 1.8, 4.0)) errors.push('wallThicknessMm 1.8-4.0');
  if (!within(options.clearanceMm, 0.12, 0.4)) errors.push('clearanceMm 0.12-0.40');
  if (options.wellCount !== 1 && options.wellCount !== 2) errors.push('wellCount 1 or 2');
  if (!within(options.tiltAngleDeg, 6, 15)) errors.push('tiltAngleDeg 6-15');
  if (!Number.isInteger(options.trayCols) || !within(options.trayCols, 1, 3)) {
    errors.push('trayCols 1-3');
  }
  if (!Number.isInteger(options.trayRows) || !within(options.trayRows, 1, 2)) {
    errors.push('trayRows 1-2');
  }
  if (!within(options.cellWidthMm, 35, 85)) errors.push('cellWidthMm 35-85');
  if (!within(options.cellDepthMm, 35, 85)) errors.push('cellDepthMm 35-85');
  if (!within(options.trayHeightMm, 18, 45)) errors.push('trayHeightMm 18-45');
  if (!within(options.maxDiceSizeMm, 14, 26)) errors.push('maxDiceSizeMm 14-26');
  if (options.baffleCount !== 2 && options.baffleCount !== 3) errors.push('baffleCount 2 or 3');
  if (!within(options.towerHeightMm, 110, 210)) errors.push('towerHeightMm 110-210');
  if (!within(options.catchTrayLengthMm, 65, 120)) errors.push('catchTrayLengthMm 65-120');

  return errors.length > 0 ? { valid: false, error: errors.join('; ') } : { valid: true };
}

function buildDeckBox(
  options: TabletopCardDiceOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(20);
  const cavity = solveCardCavity(options);
  const wall = options.wallThicknessMm;
  const diceW = options.includeDiceCompartment ? 22 : 0;
  const dividerW = options.includeDiceCompartment ? wall : 0;

  const outerW = cavity.widthMm + 2 * wall + diceW + dividerW;
  const outerD = cavity.stackDepthMm + 2 * wall;
  const boxH = Math.min(135, cavity.heightMm + wall + 4.0);

  const outer = box(outerW, outerD, boxH, 0, 0, 0);
  const cutouts: THREE.BufferGeometry[] = [];

  const cardCenterX = options.includeDiceCompartment ? -(diceW + dividerW) / 2 : 0;
  cutouts.push(box(cavity.widthMm, cavity.stackDepthMm, boxH + 4, cardCenterX, 0, wall));

  if (options.includeDiceCompartment) {
    const diceX = outerW / 2 - wall - diceW / 2;
    cutouts.push(box(diceW, cavity.stackDepthMm, boxH + 4, diceX, 0, wall));
  }

  // Front & back thumb U-notch cutouts for effortless deck grab
  const notchR = Math.min(15, cavity.widthMm * 0.22);
  const notchCyl = cylinder(notchR, outerD + 2, cardCenterX, 0, boxH - notchR * 0.65, 24);
  notchCyl.rotateX(Math.PI / 2);
  // Center along Y for both walls
  notchCyl.computeBoundingBox();
  const ncCenterY = (notchCyl.boundingBox!.min.y + notchCyl.boundingBox!.max.y) / 2;
  notchCyl.translate(0, -ncCenterY, boxH - notchR * 0.55 - notchCyl.boundingBox!.min.z);
  const notchTop = box(notchR * 2, outerD + 2, notchR + 4, cardCenterX, 0, boxH - notchR * 0.55);
  cutouts.push(notchCyl, notchTop);

  // Dovetail lid groove along upper side walls
  const railDepth = 1.1;
  const railZ = boxH - wall - 1.2;
  if (options.includeSlidingLid) {
    cutouts.push(box(outerW - wall * 0.8, outerD - wall * 1.1, wall + 0.4, 0, 0, railZ));
    void railDepth;
  }

  const allCuts = combine(cutouts);
  cutouts.forEach((c) => c.dispose());
  const body = booleanMesh(outer, allCuts, 'subtract');
  outer.dispose();
  allCuts.dispose();

  onProgress?.(70);
  const parts: MeshPart[] = [{ name: 'Deck Box', geometry: body, material: 0 }];

  if (options.includeSlidingLid) {
    const lidW = outerW - 2 * options.clearanceMm;
    const lidD = outerD - 2 * options.clearanceMm;
    const lidT = wall + 1.2;
    const lidX = outerW / 2 + 8 + lidW / 2;
    const lid = box(lidW, lidD, lidT, lidX, 0, 0);
    parts.push({ name: 'Sliding Lid', geometry: lid, material: 0 });

    const trimmedLabel = options.deckLabel.trim();
    if (trimmedLabel.length > 0) {
      const label = strokeLabel(trimmedLabel, 6.0, lidW - 10, 0.85, 0);
      if (label) {
        label.scale(1, 1, 0.8 / 0.55);
        label.translate(lidX, 0, lidT - 0.02);
        parts.push({ name: 'Deck Label', geometry: label, material: 1 });
      }
    }
  }

  onProgress?.(95);
  return parts;
}

function buildDrawDiscardTray(
  options: TabletopCardDiceOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(25);
  const cavity = solveCardCavity(options);
  const wall = options.wallThicknessMm;
  const wells = options.wellCount;
  const wellW = cavity.widthMm;
  const totalW = wells * wellW + (wells + 1) * wall;
  const trayD = Math.min(130, cavity.heightMm * 0.95);
  const tiltRad = (options.tiltAngleDeg * Math.PI) / 180;
  const rampRise = Math.sin(tiltRad) * trayD + 4.0;
  const backH = Math.min(72, Math.max(46, cavity.stackDepthMm * 0.65));

  // Wedge side profile extruded along width (rotate X -> extruded becomes X width)
  const block = box(totalW, trayD, backH, 0, 0, 0);
  const cuts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < wells; i++) {
    const cx = -totalW / 2 + wall + wellW / 2 + i * (wellW + wall);
    const pocket = box(wellW, trayD - 2 * wall, backH + 4, cx, 0, wall);
    cuts.push(pocket);
    // Front finger draw notch
    const slotW = wellW * 0.42;
    cuts.push(box(slotW, wall * 2.5, backH + 2, cx, trayD / 2, wall + 1.5));
  }

  const cutUnion = combine(cuts);
  cuts.forEach((c) => c.dispose());
  const shell = booleanMesh(block, cutUnion, 'subtract');
  block.dispose();
  cutUnion.dispose();

  // Union interior sloped wedge ramp inside each pocket for backward lean
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-trayD / 2 + wall, wall);
  wedgeShape.lineTo(trayD / 2 - wall, wall);
  wedgeShape.lineTo(trayD / 2 - wall, wall + rampRise);
  wedgeShape.closePath();
  const slopeGeo = extrude(wedgeShape, totalW - 2 * wall);
  slopeGeo.rotateY(Math.PI / 2);
  slopeGeo.rotateZ(Math.PI / 2);
  slopeGeo.computeBoundingBox();
  const sCenterX = (slopeGeo.boundingBox!.min.x + slopeGeo.boundingBox!.max.x) / 2;
  const sCenterY = (slopeGeo.boundingBox!.min.y + slopeGeo.boundingBox!.max.y) / 2;
  slopeGeo.translate(-sCenterX, -sCenterY, wall - slopeGeo.boundingBox!.min.z);

  const tray = booleanMesh(shell, slopeGeo, 'add');
  shell.dispose();
  slopeGeo.dispose();
  onProgress?.(95);
  return [{ name: 'Draw & Discard Shoe', geometry: tray, material: 0 }];
}

function buildTokenTray(
  options: TabletopCardDiceOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(25);
  const wall = options.wallThicknessMm;
  const cols = options.trayCols;
  const rows = options.trayRows;
  const cw = options.cellWidthMm;
  const cd = options.cellDepthMm;
  const th = options.trayHeightMm;
  const floorT = Math.max(2.2, wall);

  const totalW = cols * cw + (cols + 1) * wall;
  const totalD = rows * cd + (rows + 1) * wall;
  const outer = box(totalW, totalD, th, 0, 0, 0);

  // Side profile of one cell cavity in YZ with curved front scoop ramp, extruded along X
  const scoopR = Math.min(14, (th - floorT) * 0.65, cd * 0.4);
  const cavityShape = new THREE.Shape();
  cavityShape.moveTo(-cd / 2, th + 2);
  cavityShape.lineTo(-cd / 2, floorT);
  cavityShape.lineTo(cd / 2 - scoopR, floorT);
  cavityShape.quadraticCurveTo(cd / 2, floorT, cd / 2, floorT + scoopR);
  cavityShape.lineTo(cd / 2, th + 2);
  cavityShape.closePath();

  const unitCavity = extrude(cavityShape, cw);
  unitCavity.rotateY(Math.PI / 2);
  unitCavity.rotateZ(Math.PI / 2);
  unitCavity.computeBoundingBox();
  const ucx = (unitCavity.boundingBox!.min.x + unitCavity.boundingBox!.max.x) / 2;
  const ucy = (unitCavity.boundingBox!.min.y + unitCavity.boundingBox!.max.y) / 2;
  unitCavity.translate(-ucx, -ucy, floorT - unitCavity.boundingBox!.min.z);

  const cellCutouts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) {
    const cy = -totalD / 2 + wall + cd / 2 + r * (cd + wall);
    for (let c = 0; c < cols; c++) {
      const cx = -totalW / 2 + wall + cw / 2 + c * (cw + wall);
      const clone = unitCavity.clone();
      clone.translate(cx, cy, 0);
      cellCutouts.push(clone);
    }
  }
  unitCavity.dispose();

  if (options.stackableRim) {
    // Subtle outer bottom step groove so another tray stacks cleanly on top
    const outerGroove = box(totalW + 2, totalD + 2, 1.8, 0, 0, 0);
    const keepFoot = box(totalW - 2.2, totalD - 2.2, 2.0, 0, 0, 0);
    const rimCut = booleanMesh(outerGroove, keepFoot, 'subtract');
    outerGroove.dispose();
    keepFoot.dispose();
    cellCutouts.push(rimCut);
  }

  onProgress?.(70);
  const mergedCuts = combine(cellCutouts);
  cellCutouts.forEach((c) => c.dispose());
  const tray = booleanMesh(outer, mergedCuts, 'subtract');
  outer.dispose();
  mergedCuts.dispose();

  onProgress?.(95);
  return [{ name: 'Scooped Token Tray', geometry: tray, material: 0 }];
}

function buildDiceTower(
  options: TabletopCardDiceOptions,
  onProgress?: (p: number) => void
): MeshPart[] {
  onProgress?.(20);
  const wall = options.wallThicknessMm;
  const dice = options.maxDiceSizeMm;
  const innerW = Math.max(36, dice * 2.5);
  const innerD = Math.max(32, dice * 2.2);
  const towerW = innerW + 2 * wall;
  const towerD = innerD + 2 * wall;
  const towerH = options.towerHeightMm;
  const trayLen = options.catchTrayLengthMm;
  const trayWallH = Math.max(18, dice * 1.05);
  const exitH = Math.max(24, dice * 1.8);

  const shaftOuter = box(towerW, towerD, towerH, 0, -trayLen / 2, 0);
  const shaftHole = box(innerW, innerD, towerH + 2, 0, -trayLen / 2, wall);
  const exitCut = box(innerW, wall * 2.2, exitH, 0, -trayLen / 2 + towerD / 2, wall);

  const cuts = combine([shaftHole, exitCut]);
  shaftHole.dispose();
  exitCut.dispose();
  let tower = booleanMesh(shaftOuter, cuts, 'subtract');
  shaftOuter.dispose();
  cuts.dispose();

  onProgress?.(55);
  // Alternating 45-degree internal tumble baffles (zero overhang supports)
  const baffleCount = options.baffleCount;
  const rampRun = innerD * 0.56;
  const rampT = Math.max(3.0, wall);
  const zTop = Math.max(wall + exitH + 16, towerH - rampRun - 4);
  const zBottom = wall + exitH + 12;
  const baffleSpanZ = Math.max(10, zTop - zBottom);
  const solids: THREE.BufferGeometry[] = [];

  for (let i = 0; i < baffleCount; i++) {
    const zBase = zBottom + (i / Math.max(1, baffleCount - 1)) * baffleSpanZ;
    const fromBack = i % 2 === 0;
    const rampShape = new THREE.Shape();
    if (fromBack) {
      rampShape.moveTo(-innerD / 2, zBase + rampRun);
      rampShape.lineTo(-innerD / 2 + rampRun, zBase);
      rampShape.lineTo(-innerD / 2 + rampRun, zBase - rampT);
      rampShape.lineTo(-innerD / 2, zBase + rampRun - rampT);
    } else {
      rampShape.moveTo(innerD / 2, zBase + rampRun);
      rampShape.lineTo(innerD / 2 - rampRun, zBase);
      rampShape.lineTo(innerD / 2 - rampRun, zBase - rampT);
      rampShape.lineTo(innerD / 2, zBase + rampRun - rampT);
    }
    rampShape.closePath();

    const baffle = extrude(rampShape, innerW + 0.2);
    baffle.rotateX(Math.PI / 2);
    baffle.rotateZ(Math.PI / 2);
    baffle.translate(-(innerW + 0.2) / 2, -trayLen / 2, 0);
    solids.push(baffle);
  }

  // Front catch tray walls + floor
  const trayCenterY = -trayLen / 2 + towerD / 2 + trayLen / 2 - wall / 2;
  const trayOuter = box(towerW, trayLen + wall, trayWallH, 0, trayCenterY, 0);
  const trayInner = box(innerW, trayLen - wall, trayWallH + 2, 0, trayCenterY - wall * 0.5, wall);
  const catchTray = booleanMesh(trayOuter, trayInner, 'subtract');
  trayOuter.dispose();
  trayInner.dispose();
  solids.push(catchTray);

  onProgress?.(85);
  for (const piece of solids) {
    const next = booleanMesh(tower, piece, 'add');
    tower.dispose();
    piece.dispose();
    tower = next;
  }

  onProgress?.(95);
  return [{ name: 'Dice Tower', geometry: tower, material: 0 }];
}

export function generateTabletopParts(
  options: TabletopCardDiceOptions,
  onProgress?: (percent: number) => void
): MeshPart[] {
  const validation = validateTabletopOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid tabletop options');
  }
  onProgress?.(5);

  switch (options.mode) {
    case 'deck_box':
      return buildDeckBox(options, onProgress);
    case 'draw_discard_tray':
      return buildDrawDiscardTray(options, onProgress);
    case 'token_tray':
      return buildTokenTray(options, onProgress);
    case 'dice_tower':
      return buildDiceTower(options, onProgress);
  }
}

export function calculateTabletopMetrics(
  options: TabletopCardDiceOptions,
  parts: readonly MeshPart[]
): TabletopMetrics {
  const base = measureMeshes(parts);
  const cavity = solveCardCavity(options);
  return {
    widthMm: Math.round(base.widthMm * 10) / 10,
    depthMm: Math.round(base.depthMm * 10) / 10,
    heightMm: Math.round(base.heightMm * 10) / 10,
    cavityWidthMm: cavity.widthMm,
    cavityStackMm: cavity.stackDepthMm,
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
  options: TabletopCardDiceOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf('PrivKnife Tabletop Card & Dice Tools', parts, [
    { name: 'Primary Body', hex: options.bodyColorHex },
    { name: 'Accent Label', hex: options.accentColorHex },
  ]);
}
