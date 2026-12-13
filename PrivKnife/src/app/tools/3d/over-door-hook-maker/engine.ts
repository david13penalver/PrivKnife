import * as THREE from 'three';
import { booleanMesh, box, combine, extrude, MeshPart, within } from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import { HookTipStyle, OverDoorHookMetrics, OverDoorHookOptions } from './types';

type Pt = [number, number];

const MATERIAL_SIGMA_MPA: Record<OverDoorHookOptions['material'], number> = {
  pla: 18,
  petg: 15,
  asa: 16,
};

export function computeDoorHangerEngineering(options: OverDoorHookOptions): {
  effectiveDoorSlotMm: number;
  estimatedMaxLoadKg: number;
  frameGapWarning: number;
} {
  const padTotal = options.padRecessDepthMm > 0 ? options.padRecessDepthMm * 2 : 0;
  const effectiveDoorSlotMm = Number(
    (options.doorThicknessMm + options.doorClearanceMm + padTotal).toFixed(2)
  );
  const sigma = MATERIAL_SIGMA_MPA[options.material];
  const sectionModulus = (options.hookWidthMm * options.bodyThicknessMm ** 2) / 6;
  const leverMm = Math.max(
    12,
    options.mode === 'cabinet_towel_bar' ? options.towelBarStandOffMm : options.hookReachMm
  );
  const strapFactor = Math.min(1, options.topStrapThicknessMm / 1.8);
  const rawForceN = ((sigma / 3.5) * sectionModulus * strapFactor) / leverMm;
  const estimatedMaxLoadKg = Number(Math.max(0.4, Math.min(25, rawForceN / 9.81)).toFixed(1));
  const frameGapWarning =
    options.doorThicknessMm > 22 && options.topStrapThicknessMm > 2.5 ? 1 : 0;
  return { effectiveDoorSlotMm, estimatedMaxLoadKg, frameGapWarning };
}

export function validateOverDoorOptions(
  options: OverDoorHookOptions
): { valid: boolean; error?: string } {
  if (
    !options ||
    !['single_hook', 'double_sided_hook', 'multi_hook_rack', 'cabinet_towel_bar'].includes(
      options.mode
    ) ||
    !['pla', 'petg', 'asa'].includes(options.material) ||
    !['rounded', 'bulb_knob', 'angled_lip'].includes(options.tipStyle)
  ) {
    return { valid: false, error: 'invalid' };
  }
  if (
    !within(options.doorThicknessMm, 4, 120) ||
    !within(options.doorClearanceMm, 0.2, 1.5) ||
    !within(options.topStrapThicknessMm, 1.2, 6.0) ||
    !within(options.padRecessDepthMm, 0, 2.0) ||
    !within(options.hookWidthMm, 14, 45) ||
    !within(options.bodyThicknessMm, 3.5, 9.0) ||
    !within(options.frontDropMm, 30, 180) ||
    !within(options.backDropMm, 20, 100) ||
    !within(options.hookReachMm, 20, 65) ||
    !within(options.hookTipRiseMm, 10, 42) ||
    !within(options.backHookReachMm, 16, 55) ||
    !Number.isInteger(options.copyCount) ||
    !within(options.copyCount, 1, 6) ||
    !Number.isInteger(options.hookCount) ||
    !within(options.hookCount, 2, 6) ||
    !within(options.rackLengthMm, 140, 320) ||
    !within(options.dovetailClearanceMm, 0.15, 0.4) ||
    !within(options.towelBarLengthMm, 80, 220) ||
    !within(options.towelBarStandOffMm, 24, 55) ||
    !within(options.labelOffsetMm, -60, 60)
  ) {
    return { valid: false, error: 'invalid' };
  }
  return { valid: true };
}

function shapeFromCCW(rawPts: Pt[]): THREE.Shape {
  // Deduplicate nearly identical consecutive points
  const pts: Pt[] = [];
  for (const p of rawPts) {
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-4) {
      pts.push(p);
    }
  }
  if (pts.length > 1 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-4) {
    pts.pop();
  }
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area += x1 * y2 - x2 * y1;
  }
  const ordered = area < 0 ? [...pts].reverse() : pts;
  const shape = new THREE.Shape();
  shape.moveTo(ordered[0][0], ordered[0][1]);
  for (let i = 1; i < ordered.length; i++) {
    shape.lineTo(ordered[i][0], ordered[i][1]);
  }
  shape.closePath();
  return shape;
}

function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, steps = 10): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/** Appends a closed J-hook tip cap from outer tip (xOuter, yTip) to inner tip (xInner, yTip). */
function tipCapPts(
  xIn: number,
  xOut: number,
  yTip: number,
  thick: number,
  style: HookTipStyle,
  dir: 1 | -1
): Pt[] {
  const midX = (xIn + xOut) / 2;
  const r = thick / 2;
  if (style === 'rounded') {
    return arcPts(midX, yTip, r, dir === 1 ? 0 : Math.PI, Math.PI * (dir === 1 ? 1 : 0), 8);
  }
  if (style === 'angled_lip') {
    return [
      [xOut, yTip + 1.8],
      [xIn - dir * 1.4, yTip + 2.8],
      [xIn - dir * 1.4, yTip + 0.6],
      [xIn, yTip],
    ];
  }
  // bulb_knob
  const bulbR = r * 1.55;
  const bulbY = yTip + r * 0.9;
  const aOut = Math.atan2(yTip - bulbY, xOut - midX);
  const aIn = Math.atan2(yTip - bulbY, xIn - midX);
  const span = dir === 1 ? ((aIn - aOut + Math.PI * 2) % (Math.PI * 2)) : -((aOut - aIn + Math.PI * 2) % (Math.PI * 2));
  return arcPts(midX, bulbY, bulbR, aOut, aOut + span, 12);
}

/**
 * Traces the outer->tip->inner edge of a J-hook extending in `dir` (+1 = +X, -1 = -X)
 * from a vertical strap whose outer X is `xStrapOut` and inner X is `xStrapIn`.
 * Entry is at y = -drop + R; exit returns upward along outer/inner strap wall.
 */
function buildJHookLoop(
  xStrapIn: number,
  xStrapOut: number,
  drop: number,
  reach: number,
  rise: number,
  thick: number,
  tipStyle: HookTipStyle,
  dir: 1 | -1
): Pt[] {
  const R = Math.max(thick * 0.62, Math.min(reach * 0.42, 13));
  const Ro = R + thick / 2;
  const Ri = R - thick / 2;
  const yCenter = -drop + R;
  const c1x = xStrapIn + dir * (thick / 2 + R);
  const rawC2x = xStrapOut + dir * (reach - thick / 2 - R);
  const c2x = dir === 1 ? Math.max(c1x, rawC2x) : Math.min(c1x, rawC2x);
  const yTip = Math.min(-6, -drop + Math.max(R + 3, rise));

  const xTipOut = c2x + dir * Ro;
  const xTipIn = c2x + dir * Ri;

  if (dir === 1) {
    // Down from strap outer/inner transition: outer edge is xStrapIn, turning CCW around bottom to +X tip
    const pts: Pt[] = [];
    pts.push(...arcPts(c1x, yCenter, Ro, Math.PI, Math.PI * 1.5, 10));
    pts.push(...arcPts(c2x, yCenter, Ro, Math.PI * 1.5, Math.PI * 2, 10));
    pts.push([xTipOut, yTip]);
    pts.push(...tipCapPts(xTipIn, xTipOut, yTip, thick, tipStyle, 1));
    pts.push([xTipIn, yCenter]);
    pts.push(...arcPts(c2x, yCenter, Ri, Math.PI * 2, Math.PI * 1.5, 10));
    pts.push(...arcPts(c1x, yCenter, Ri, Math.PI * 1.5, Math.PI, 10));
    return pts;
  }

  // Symmetric -X hook (tracing down inner xStrapIn -> turning CW around bottom to -X tip -> up to xStrapOut)
  // Wait: in continuous CCW loop, we visit outer side FIRST (heading down from bridge top), then bottom, then tip, then back up inner side!
  const pts: Pt[] = [];
  // Outer curve goes up from yCenter to yTip? Wait: when tracing rear side CCW from top-left (-X) going DOWN along outer rear strap:
  // Outer rear strap x = xStrapOut, so going down -> turning right? No, rear hook extends -X!
  // So outer edge of rear strap is at yCenter: we go from xStrapIn (inner rear strap, heading UP after turning) OR down xStrapOut -> wait:
  // Let's trace CCW around the whole hanger:
  // Start top-right (xfOut, topT) -> top-left (xrOut, topT) -> DOWN outer rear wall along xrOut!
  //Wait: if outer rear wall goes down xrOut and then hook sticks out to -X, then xrOut meets the INNER corner of the rear hook!
  // So heading DOWN xrOut to yCenter, turning -X along the INNER corner (r = Ri around c1x) -> arc 0 -> PI/2?? Let's check:
  // Center c1x = xrIn - (thick/2 + R), c2x = xrOut - (reach - thick/2 - R).
  // At theta = 0: c1x + Ri = xrIn - (t/2 + R) + (R - t/2) = xrIn - t = xrOut!
  // At theta = 0: c1x + Ro = xrIn - (t/2 + R) + (R + t/2) = xrIn!
  // Sweeping bottom of rear hook: theta goes 0 -> -PI/2 -> -PI!
  // Inner curve (along xrOut -> bottom inner -> -X tip inner): Ri, theta: 0 -> -PI/2, then c2x theta: -PI/2 -> -PI -> yTip -> cap -> outer arc c2x Ro: -PI -> -PI/2, c1x Ro: -PI/2 -> 0 (ends at xrIn)!
  pts.push(...arcPts(c1x, yCenter, Ri, 0, -Math.PI * 0.5, 10));
  pts.push(...arcPts(c2x, yCenter, Ri, -Math.PI * 0.5, -Math.PI, 10));
  pts.push([xTipIn, yTip]);
  const cap = tipCapPts(xTipIn, xTipOut, yTip, thick, tipStyle, -1);
  // tipCapPts(-1) returns from xOut to xIn; reverse so we go xIn -> xOut cleanly
  pts.push(...[...cap].reverse());
  pts.push([xTipOut, yCenter]);
  pts.push(...arcPts(c2x, yCenter, Ro, -Math.PI, -Math.PI * 0.5, 10));
  pts.push(...arcPts(c1x, yCenter, Ro, -Math.PI * 0.5, 0, 10));
  return pts;
}

function buildSaddleProfile(
  options: OverDoorHookOptions,
  effectiveSlot: number,
  withFrontHook: boolean,
  withBackHook: boolean
): { geometry: THREE.BufferGeometry; frontFaceX: number } {
  const t = options.bodyThicknessMm;
  const topT = options.topStrapThicknessMm;
  const xrIn = -effectiveSlot / 2;
  const xrOut = xrIn - t;
  const xfIn = effectiveSlot / 2;
  const xfOut = xfIn + t;
  const taperX = options.antiRattleTaper
    ? Math.min(2.0, effectiveSlot * 0.1, (options.backDropMm * Math.tan((1.5 * Math.PI) / 180)))
    : 0;

  const pts: Pt[] = [];
  // Top edge (right to left)
  pts.push([xfOut, topT], [xrOut, topT]);

  // Rear leg down & back up to rear slot top
  if (withBackHook) {
    pts.push(...buildJHookLoop(xrIn, xrOut, options.backDropMm, options.backHookReachMm, options.hookTipRiseMm, t, options.tipStyle, -1));
  } else {
    pts.push([xrOut + taperX, -options.backDropMm], [xrIn + taperX, -options.backDropMm]);
  }
  pts.push([xrIn, 0], [xfIn, 0]);

  // Front leg down & back up
  if (withFrontHook) {
    pts.push(...buildJHookLoop(xfIn, xfOut, options.frontDropMm, options.hookReachMm, options.hookTipRiseMm, t, options.tipStyle, 1));
  } else {
    pts.push([xfIn, -options.frontDropMm], [xfOut, -options.frontDropMm]);
  }

  let body = extrude(shapeFromCCW(pts), options.hookWidthMm);

  // Optional secondary upper towel/washcloth hook in single_hook mode
  if (options.mode === 'single_hook' && options.secondaryUpperHook && options.frontDropMm >= 55) {
    const upperT = t * 0.9;
    const upperDrop = Math.max(28, options.frontDropMm * 0.44);
    const upperReach = Math.max(20, options.hookReachMm * 0.72);
    const upperRise = Math.max(10, Math.min(options.hookTipRiseMm * 0.75, upperDrop - 16));
    const upperR = Math.max(upperT * 0.62, Math.min(upperReach * 0.42, 13));
    const yTop = Math.min(-3, -upperDrop + upperR + 8);
    const upperPts: Pt[] = [
      [xfIn, yTop],
      ...buildJHookLoop(xfIn, xfOut, upperDrop, upperReach, upperRise, upperT, options.tipStyle, 1),
      [xfOut, yTop],
    ];
    const upperGeom = extrude(shapeFromCCW(upperPts), options.hookWidthMm);
    body = booleanMesh(body, upperGeom, 'add');
  }

  // Optional felt pad recess notches on inner door-contact faces
  if (options.padRecessDepthMm > 0) {
    const padD = Math.min(options.padRecessDepthMm, t * 0.45);
    const pocketH = Math.min(options.frontDropMm, options.backDropMm) - 18;
    if (pocketH >= 6 && padD >= 0.1) {
      const frontPocket = box(padD + 0.5, pocketH, options.hookWidthMm + 2, xfIn + padD * 0.5 - 0.25, -4 - pocketH / 2, -1);
      const backPocket = box(padD + 0.5, pocketH, options.hookWidthMm + 2, xrIn - padD * 0.5 + 0.25, -4 - pocketH / 2, -1);
      body = booleanMesh(body, frontPocket, 'subtract');
      body = booleanMesh(body, backPocket, 'subtract');
    }
  }

  return { geometry: body, frontFaceX: xfOut };
}

function tilePartsXY(
  prototype: THREE.BufferGeometry,
  copyCount: number,
  namePrefix: string,
  material: number
): { parts: MeshPart[]; protoCenter: THREE.Vector3 } {
  prototype.computeBoundingBox();
  const size = prototype.boundingBox!.getSize(new THREE.Vector3());
  const center = prototype.boundingBox!.getCenter(new THREE.Vector3());
  const minZ = prototype.boundingBox!.min.z;
  prototype.translate(-center.x, -center.y, -minZ);

  const cols = Math.ceil(Math.sqrt(copyCount));
  const rows = Math.ceil(copyCount / cols);
  const stepX = size.x + 8;
  const stepY = size.y + 8;
  const parts: MeshPart[] = [];

  for (let i = 0; i < copyCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col - (cols - 1) / 2) * stepX;
    const y = (row - (rows - 1) / 2) * stepY;
    parts.push({
      name: `${namePrefix}_${i + 1}`,
      geometry: prototype.clone().translate(x, y, 0),
      material,
    });
  }
  prototype.dispose();
  return { parts, protoCenter: center };
}

function createFrontStrapLabels(
  tiledBodies: readonly MeshPart[],
  options: OverDoorHookOptions,
  frontFaceX: number,
  protoCenter: THREE.Vector3
): THREE.BufferGeometry | null {
  const text = (options.strapLabel ?? '').trim();
  if (!text) return null;
  const hasSecondary =
    options.mode === 'single_hook' && options.secondaryUpperHook && options.frontDropMm >= 55;
  const labelH = Math.min(7.2, Math.max(4.0, options.hookWidthMm * 0.4));
  const maxW = hasSecondary
    ? Math.max(16, Math.min(options.frontDropMm * 0.34, 46))
    : Math.max(16, Math.min(options.frontDropMm * 0.55, 60));

  const protoLabelY = hasSecondary
    ? -(options.frontDropMm * 0.68)
    : -(options.frontDropMm * 0.45);
  const localStrapX = frontFaceX - protoCenter.x;
  const localLabelY = protoLabelY - protoCenter.y;

  const labels: THREE.BufferGeometry[] = [];
  for (const part of tiledBodies) {
    part.geometry.computeBoundingBox();
    const bb = part.geometry.boundingBox!;
    const tileCenter = bb.getCenter(new THREE.Vector3());
    const lbl = strokeLabel(text, labelH, maxW, 0.75, 0);
    if (lbl) {
      lbl.rotateZ(Math.PI / 2);
      lbl.rotateY(Math.PI / 2);
      const yPos = Math.max(
        bb.min.y + 14,
        Math.min(bb.max.y - 14, tileCenter.y + localLabelY + options.labelOffsetMm)
      );
      lbl.translate(tileCenter.x + localStrapX - 0.05, yPos, options.hookWidthMm / 2);
      labels.push(lbl);
    }
  }
  if (labels.length === 0) return null;
  if (labels.length === 1) return labels[0];
  const merged = combine(labels);
  labels.forEach((l) => l.dispose());
  return merged;
}

function computeDovetailWidths(options: OverDoorHookOptions) {
  const span = Math.max(60, options.rackLengthMm - 32);
  const baseTailW = Math.min(19, Math.max(8, (span / options.hookCount) * 0.62));
  const baseNeckW = baseTailW * 0.74;
  return {
    femaleNeckW: baseNeckW + options.dovetailClearanceMm * 2,
    femaleTailW: baseTailW + options.dovetailClearanceMm * 2,
    maleNeckW: baseNeckW - options.dovetailClearanceMm * 2,
    maleTailW: baseTailW - options.dovetailClearanceMm * 2,
  };
}

function buildDovetailSlotBracket(
  options: OverDoorHookOptions,
  effectiveSlot: number
): THREE.BufferGeometry {
  const t = options.bodyThicknessMm;
  const topT = options.topStrapThicknessMm;
  const drop = Math.max(55, Math.min(options.frontDropMm, 85));
  const backD = Math.max(28, Math.min(options.backDropMm, 55));
  const xrIn = -effectiveSlot / 2;
  const xrOut = xrIn - t;
  const xfIn = effectiveSlot / 2;
  const xfOut = xfIn + t + 3.2;

  const bracketPts: Pt[] = [
    [xfOut, topT],
    [xrOut, topT],
    [xrOut, -backD],
    [xrIn, -backD],
    [xrIn, 0],
    [xfIn, 0],
    [xfIn, -drop],
    [xfOut, -drop],
  ];
  let bracket = extrude(shapeFromCCW(bracketPts), options.hookWidthMm);

  // Female dovetail pocket on front drop face (+X) centered vertically around -drop * 0.55
  const { femaleNeckW: neckW, femaleTailW: tailW } = computeDovetailWidths(options);
  const slotDepth = 5.2;
  const cy = -drop * 0.55;
  const pocketPts: Pt[] = [
    [xfOut + 1.5, cy - neckW / 2],
    [xfOut + 1.5, cy + neckW / 2],
    [xfOut - slotDepth, cy + tailW / 2],
    [xfOut - slotDepth, cy - tailW / 2],
  ];
  const pocket = extrude(shapeFromCCW(pocketPts), options.hookWidthMm + 2).translate(0, 0, -1);
  bracket = booleanMesh(bracket, pocket, 'subtract');
  bracket.computeBoundingBox();
  const bb = bracket.boundingBox!;
  bracket.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  return bracket;
}

function buildSlideOnDovetailHook(options: OverDoorHookOptions): THREE.BufferGeometry {
  const t = options.bodyThicknessMm;
  const drop = 44;
  const { maleNeckW: neckW, maleTailW: tailW } = computeDovetailWidths(options);
  const tenonDepth = 4.9;
  const xBase = 0;
  const xOut = t;
  const cy = -drop * 0.35;

  const pts: Pt[] = [
    [xOut, 0],
    [xBase, 0],
    [xBase, cy + neckW / 2],
    [xBase - tenonDepth, cy + tailW / 2],
    [xBase - tenonDepth, cy - tailW / 2],
    [xBase, cy - neckW / 2],
    ...buildJHookLoop(xBase, xOut, drop, options.hookReachMm, options.hookTipRiseMm, t, options.tipStyle, 1),
  ];
  const geom = extrude(shapeFromCCW(pts), options.hookWidthMm);
  geom.computeBoundingBox();
  const bb = geom.boundingBox!;
  geom.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  return geom;
}

function buildMultiHookRackKit(
  options: OverDoorHookOptions,
  effectiveSlot: number
): MeshPart[] {
  const parts: MeshPart[] = [];
  const railH = 26;
  const railThick = 10;
  const railW = options.rackLengthMm;

  // Build horizontal CrossRail with N front (+Y) female dovetail pockets & 2 rear (-Y) male dovetail tabs
  const halfW = railW / 2;
  const halfH = railH / 2;
  const tenonH = 4.9;
  const { femaleNeckW: neckW, femaleTailW: tailW, maleNeckW: maleNeck, maleTailW: maleTail } =
    computeDovetailWidths(options);
  const pocketD = 5.2;

  const railPts: Pt[] = [];
  // Bottom edge (-Y): left -> right with 2 male dovetail tabs at +-0.34*railW
  railPts.push([-halfW, -halfH]);
  for (const bx of [-railW * 0.34, railW * 0.34]) {
    railPts.push([bx - maleNeck / 2, -halfH]);
    railPts.push([bx - maleTail / 2, -halfH - tenonH]);
    railPts.push([bx + maleTail / 2, -halfH - tenonH]);
    railPts.push([bx + maleNeck / 2, -halfH]);
  }
  railPts.push([halfW, -halfH], [halfW, halfH]);

  // Top edge (+Y): right -> left with N evenly spaced female dovetail pockets
  for (let i = options.hookCount - 1; i >= 0; i--) {
    const frac = (i + 0.5) / options.hookCount - 0.5;
    const hx = frac * (railW - 36);
    railPts.push([hx + neckW / 2, halfH]);
    railPts.push([hx + tailW / 2, halfH - pocketD]);
    railPts.push([hx - tailW / 2, halfH - pocketD]);
    railPts.push([hx - neckW / 2, halfH]);
  }
  railPts.push([-halfW, halfH]);

  const railGeom = extrude(shapeFromCCW(railPts), railThick);
  railGeom.computeBoundingBox();
  const railMinZ = railGeom.boundingBox!.min.z;
  railGeom.translate(0, 0, -railMinZ);

  // Place Brackets above rail (positive Y) & Hooks below rail (negative Y)
  const bracketProto = buildDovetailSlotBracket(options, effectiveSlot);
  bracketProto.computeBoundingBox();
  const bSize = bracketProto.boundingBox!.getSize(new THREE.Vector3());
  const bracketY = halfH + bSize.y / 2 + 12;
  const bracketSpacingX = Math.max(bSize.x + 14, railW * 0.52);

  parts.push({
    name: 'DoorBracket_1',
    geometry: bracketProto.clone().translate(-bracketSpacingX / 2, bracketY, 0),
    material: 0,
  });
  parts.push({
    name: 'DoorBracket_2',
    geometry: bracketProto.translate(bracketSpacingX / 2, bracketY, 0),
    material: 0,
  });

  parts.push({ name: 'CrossRail', geometry: railGeom, material: 0 });

  const hookProto = buildSlideOnDovetailHook(options);
  hookProto.computeBoundingBox();
  const hSize = hookProto.boundingBox!.getSize(new THREE.Vector3());
  const hookY = -halfH - tenonH - hSize.y / 2 - 12;
  const hookStepX = hSize.x + 10;
  for (let i = 0; i < options.hookCount; i++) {
    const x = (i - (options.hookCount - 1) / 2) * hookStepX;
    parts.push({
      name: `Hook_${i + 1}`,
      geometry: (i === options.hookCount - 1 ? hookProto : hookProto.clone()).translate(x, hookY, 0),
      material: 0,
    });
  }

  const labelText = (options.strapLabel ?? '').trim();
  if (labelText) {
    const lbl = strokeLabel(labelText, 7.5, Math.max(40, railW * 0.55), 0.9, railThick - 0.05);
    if (lbl) {
      const clampedX = Math.max(-railW * 0.3, Math.min(railW * 0.3, options.labelOffsetMm));
      lbl.translate(clampedX, -1.5, 0);
      parts.push({ name: 'RailLabel', geometry: lbl, material: 1 });
    }
  }

  return parts;
}

function buildCabinetBracket(
  options: OverDoorHookOptions,
  effectiveSlot: number
): THREE.BufferGeometry {
  const t = Math.min(options.bodyThicknessMm, 5.2);
  const topT = options.topStrapThicknessMm;
  const xrIn = -effectiveSlot / 2;
  const xrOut = xrIn - t;
  const xfIn = effectiveSlot / 2;
  const xfOut = xfIn + t;
  const backD = Math.max(26, Math.min(options.backDropMm, 44));
  const drop = 40;
  const barW = 14 + options.dovetailClearanceMm * 2;
  const standOff = options.towelBarStandOffMm;
  const armY = -drop + 10;
  const cradleBottom = armY - t;
  const xEnd = xfOut + standOff;

  const pts: Pt[] = [
    [xfOut, topT],
    [xrOut, topT],
    [xrOut, -backD],
    [xrIn, -backD],
    [xrIn, 0],
    [xfIn, 0],
    [xfIn, cradleBottom],
    [xEnd + barW + t, cradleBottom],
    [xEnd + barW + t, armY + 12],
    [xEnd + barW, armY + 12],
    [xEnd + barW, armY],
    [xEnd, armY],
    [xEnd, armY + 10],
    [xEnd - t, armY + 10],
    [xEnd - t, armY],
    [xfOut, armY],
  ];
  const geom = extrude(shapeFromCCW(pts), options.hookWidthMm);
  geom.computeBoundingBox();
  const bb = geom.boundingBox!;
  geom.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  return geom;
}

function buildCabinetTowelBarKit(
  options: OverDoorHookOptions,
  effectiveSlot: number
): MeshPart[] {
  const parts: MeshPart[] = [];
  const bracketProto = buildCabinetBracket(options, effectiveSlot);
  bracketProto.computeBoundingBox();
  const bSize = bracketProto.boundingBox!.getSize(new THREE.Vector3());

  const barLen = options.towelBarLengthMm;
  const barDepth = 13.8;
  const barHeight = 11.5;
  const barCore = box(barLen, barDepth, barHeight, 0, 0, 0);
  const leftStop = box(5, barDepth + 4, barHeight + 3, -barLen / 2 + 2.5, 0, 0);
  const rightStop = box(5, barDepth + 4, barHeight + 3, barLen / 2 - 2.5, 0, 0);
  let barGeom = booleanMesh(barCore, leftStop, 'add');
  barGeom = booleanMesh(barGeom, rightStop, 'add');
  barGeom.computeBoundingBox();
  const barSize = barGeom.boundingBox!.getSize(new THREE.Vector3());
  barGeom.translate(0, 0, -barGeom.boundingBox!.min.z);

  const bracketY = barSize.y / 2 + bSize.y / 2 + 12;
  const bracketSpanX = Math.max(bSize.x + 14, barLen * 0.55);

  parts.push({
    name: 'CabinetBracket_1',
    geometry: bracketProto.clone().translate(-bracketSpanX / 2, bracketY, 0),
    material: 0,
  });
  parts.push({
    name: 'CabinetBracket_2',
    geometry: bracketProto.translate(bracketSpanX / 2, bracketY, 0),
    material: 0,
  });
  parts.push({ name: 'TowelBar', geometry: barGeom, material: 0 });

  const labelText = (options.strapLabel ?? '').trim();
  if (labelText) {
    const lbl = strokeLabel(labelText, 7.0, Math.max(36, barLen * 0.55), 0.85, barHeight - 0.05);
    if (lbl) {
      const clampedX = Math.max(-barLen * 0.3, Math.min(barLen * 0.3, options.labelOffsetMm));
      lbl.translate(clampedX, 0, 0);
      parts.push({ name: 'BarLabel', geometry: lbl, material: 1 });
    }
  }

  return parts;
}

export function generateOverDoorHookParts(options: OverDoorHookOptions): MeshPart[] {
  const validation = validateOverDoorOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'invalid');
  }

  const { effectiveDoorSlotMm } = computeDoorHangerEngineering(options);

  if (options.mode === 'multi_hook_rack') {
    return buildMultiHookRackKit(options, effectiveDoorSlotMm);
  }
  if (options.mode === 'cabinet_towel_bar') {
    return buildCabinetTowelBarKit(options, effectiveDoorSlotMm);
  }

  const { geometry: proto, frontFaceX } = buildSaddleProfile(
    options,
    effectiveDoorSlotMm,
    true,
    options.mode === 'double_sided_hook'
  );
  const { parts: tiledBodies, protoCenter } = tilePartsXY(
    proto,
    options.copyCount,
    options.mode === 'double_sided_hook' ? 'DoubleHook' : 'Hook',
    0
  );
  const labelGeom = createFrontStrapLabels(tiledBodies, options, frontFaceX, protoCenter);
  return labelGeom
    ? [...tiledBodies, { name: 'Label_1', geometry: labelGeom, material: 1 }]
    : tiledBodies;
}

export function calculateOverDoorHookMetrics(
  options: OverDoorHookOptions,
  parts: readonly MeshPart[]
): OverDoorHookMetrics {
  const m = measureMeshes(parts);
  const eng = computeDoorHangerEngineering(options);
  const bodyCount = parts.filter((p) => (p.material ?? 0) === 0).length;
  return {
    widthMm: Number(m.widthMm.toFixed(1)),
    depthMm: Number(m.depthMm.toFixed(1)),
    heightMm: Number(m.heightMm.toFixed(1)),
    effectiveDoorSlotMm: eng.effectiveDoorSlotMm,
    estimatedMaxLoadKg: eng.estimatedMaxLoadKg,
    frameGapWarning: eng.frameGapWarning,
    partCount: bodyCount,
    triangleCount: m.triangleCount,
    estimatedWeightG: Number(m.estimatedWeightG.toFixed(1)),
    estimatedPrintTimeHours: Number(Math.max(0.1, m.estimatedPrintTimeHours).toFixed(2)),
  };
}

export function exportToBinaryStl(parts: readonly MeshPart[]): ArrayBuffer {
  return exportMeshStl(parts);
}

export async function exportTo3mf(
  options: OverDoorHookOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf(
    `PrivKnife Over-the-Door Hook (${options.mode})`,
    parts,
    [
      { name: 'Hanger Body', hex: options.bodyColorHex },
      { name: 'Strap / Rail Label', hex: options.labelColorHex },
    ],
    4
  );
}
