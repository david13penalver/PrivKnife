import * as THREE from 'three';
import { booleanMesh, box, cylinder, MeshPart, revolve, within } from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import { HoseAdapterMetrics, HoseFitMode, HosePipeAdapterOptions } from './types';

export interface EndRadii {
  innerRoot: number;
  outerRoot: number;
  innerTip: number;
  outerTip: number;
}

export function resolveEndRadii(
  diameterMm: number,
  fit: HoseFitMode,
  wallMm: number,
  clearanceMm: number,
  taperDeg: number,
  lengthMm: number
): EndRadii {
  const taperOffset = lengthMm * Math.tan((taperDeg * Math.PI) / 180);
  if (fit === 'outside') {
    const innerRoot = (diameterMm + clearanceMm) / 2;
    const outerRoot = innerRoot + wallMm;
    const innerTip = innerRoot + taperOffset;
    const outerTip = innerTip + wallMm;
    return { innerRoot, outerRoot, innerTip, outerTip };
  }
  const outerRoot = (diameterMm - clearanceMm) / 2;
  const innerRoot = outerRoot - wallMm;
  const outerTip = outerRoot - taperOffset;
  const innerTip = outerTip - wallMm;
  return { innerRoot, outerRoot, innerTip, outerTip };
}

function computeTransitionGeometry(options: HosePipeAdapterOptions): {
  endA: EndRadii;
  endB: EndRadii;
  transitionH: number;
  angleDeg: number;
} {
  const endA = resolveEndRadii(
    options.endADiameterMm,
    options.endAFit,
    options.wallThicknessMm,
    options.clearanceMm,
    options.taperAngleDeg,
    options.endALengthMm
  );
  const endB = resolveEndRadii(
    options.endBDiameterMm,
    options.endBFit,
    options.wallThicknessMm,
    options.clearanceMm,
    options.taperAngleDeg,
    options.endBLengthMm
  );
  const deltaR = Math.max(
    Math.abs(endA.outerRoot - endB.outerRoot),
    Math.abs(endA.innerRoot - endB.innerRoot)
  );
  const min45H = deltaR; // tan(45deg) = 1
  const transitionH = options.autoSupportFreeTransition
    ? Math.max(options.transitionLengthMm, min45H)
    : options.transitionLengthMm;
  const angleDeg = transitionH > 0 ? (Math.atan2(deltaR, transitionH) * 180) / Math.PI : 0;
  return { endA, endB, transitionH, angleDeg };
}

export function validateHoseAdapterOptions(
  options: HosePipeAdapterOptions
): { valid: boolean; error?: string } {
  if (
    !options ||
    !['reducer_coupler', 'stepped_cone', 'flange_port', 'barbed_coupler'].includes(options.mode)
  ) {
    return { valid: false, error: 'invalid' };
  }
  if (
    !within(options.endADiameterMm, 6, 160) ||
    !within(options.endBDiameterMm, 6, 160) ||
    !within(options.endALengthMm, 12, 65) ||
    !within(options.endBLengthMm, 12, 65) ||
    !within(options.wallThicknessMm, 1.6, 6.0) ||
    !within(options.clearanceMm, 0, 0.6) ||
    !within(options.taperAngleDeg, 0, 3.0) ||
    !within(options.transitionLengthMm, 10, 80) ||
    !within(options.stepCount, 3, 5) ||
    !within(options.flangeThicknessMm, 3, 8) ||
    !within(options.flangeWidthExtraMm, 14, 36) ||
    !within(options.boltHoleDiameterMm, 3.2, 6.5) ||
    !within(options.barbCount, 2, 4)
  ) {
    return { valid: false, error: 'invalid' };
  }

  if (options.mode === 'barbed_coupler') {
    if (
      options.endADiameterMm / 2 - options.wallThicknessMm < 1.8 ||
      options.endBDiameterMm / 2 - options.wallThicknessMm < 1.8
    ) {
      return { valid: false, error: 'boreTooSmall' };
    }
    return { valid: true };
  }

  const endA = resolveEndRadii(
    options.endADiameterMm,
    options.endAFit,
    options.wallThicknessMm,
    options.clearanceMm,
    options.taperAngleDeg,
    options.endALengthMm
  );
  const endB = resolveEndRadii(
    options.endBDiameterMm,
    options.endBFit,
    options.wallThicknessMm,
    options.clearanceMm,
    options.taperAngleDeg,
    options.endBLengthMm
  );

  if (options.mode !== 'flange_port' && (endA.innerRoot < 1.8 || endA.innerTip < 1.8)) {
    return { valid: false, error: 'boreTooSmall' };
  }
  if (endB.innerRoot < 1.8 || endB.innerTip < 1.8) {
    return { valid: false, error: 'boreTooSmall' };
  }
  return { valid: true };
}

function buildReducerCoupler(options: HosePipeAdapterOptions): THREE.BufferGeometry {
  const { endA, endB, transitionH } = computeTransitionGeometry(options);
  const c = 0.7;
  const z0 = 0;
  const z1 = options.endALengthMm;
  const z2 = z1 + transitionH;
  const z3 = z2 + options.endBLengthMm;

  const profile: [number, number][] = [
    [endA.innerTip + c, z0],
    [endA.outerTip - c, z0],
    [endA.outerTip, z0 + c],
    [endA.outerRoot, z1],
    [endB.outerRoot, z2],
    [endB.outerTip, z3 - c],
    [endB.outerTip - c, z3],
    [endB.innerTip + c, z3],
    [endB.innerTip, z3 - c],
    [endB.innerRoot, z2],
    [endA.innerRoot, z1],
    [endA.innerTip, z0 + c],
  ];
  return revolve(profile, 72);
}

function buildSteppedCone(options: HosePipeAdapterOptions): THREE.BufferGeometry {
  const steps = Math.round(options.stepCount);
  const hiD = Math.max(options.endADiameterMm, options.endBDiameterMm);
  const loD = Math.min(options.endADiameterMm, options.endBDiameterMm);
  const stepLen = options.endALengthMm;
  const wall = options.wallThicknessMm;
  const outerPts: [number, number][] = [];
  const innerPts: [number, number][] = [];

  let z = 0;
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0 : i / (steps - 1);
    const d = hiD - (hiD - loD) * t;
    const innerR = Math.max(2, d / 2 - wall);
    const outerR = Math.max(innerR + wall, d / 2);

    if (i > 0) {
      const prevOuter = outerPts[outerPts.length - 1][0];
      const delta = Math.abs(prevOuter - outerR);
      z += Math.max(3, delta); // >= 45deg transition
    }
    outerPts.push([outerR, z]);
    innerPts.push([innerR, z]);
    z += stepLen;
    outerPts.push([outerR, z]);
    innerPts.push([innerR, z]);
  }

  const profile: [number, number][] = [...outerPts, ...innerPts.reverse()];
  return revolve(profile, 72);
}

function buildFlangePort(options: HosePipeAdapterOptions): THREE.BufferGeometry {
  const endB = resolveEndRadii(
    options.endBDiameterMm,
    options.endBFit,
    options.wallThicknessMm,
    options.clearanceMm,
    options.taperAngleDeg,
    options.endBLengthMm
  );
  const flangeR = endB.outerRoot + options.flangeWidthExtraMm;
  const fThick = options.flangeThicknessMm;
  const totalH = fThick + options.endBLengthMm;

  const profile: [number, number][] = [
    [endB.innerRoot, 0],
    [endB.outerRoot + 3, 0],
    [endB.outerRoot + 3, fThick],
    [endB.outerRoot, fThick + 3],
    [endB.outerTip, totalH - 0.6],
    [endB.outerTip - 0.6, totalH],
    [endB.innerTip + 0.6, totalH],
    [endB.innerTip, totalH - 0.6],
    [endB.innerRoot, fThick],
  ];
  const collar = revolve(profile, 72);

  let plate: THREE.BufferGeometry =
    options.flangeShape === 'round'
      ? cylinder(flangeR, fThick, 0, 0, 0, 72)
      : box(flangeR * 2, flangeR * 2, fThick, 0, 0, 0);

  const boreCut = cylinder(endB.innerRoot, fThick + 2, 0, 0, -1, 64);
  plate = booleanMesh(plate, boreCut, 'subtract');

  const holeDist = endB.outerRoot + options.flangeWidthExtraMm * 0.58;
  const holeR = options.boltHoleDiameterMm / 2;
  const angles =
    options.flangeShape === 'round'
      ? [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]
      : [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

  for (const a of angles) {
    const hx = Math.cos(a) * holeDist;
    const hy = Math.sin(a) * holeDist;
    const hole = cylinder(holeR, fThick + 2, hx, hy, -1, 24);
    plate = booleanMesh(plate, hole, 'subtract');
  }

  return booleanMesh(plate, collar, 'add');
}

function buildBarbedCoupler(options: HosePipeAdapterOptions): THREE.BufferGeometry {
  const rA = Math.max(2.0, options.endADiameterMm / 2 - options.wallThicknessMm);
  const rB = Math.max(2.0, options.endBDiameterMm / 2 - options.wallThicknessMm);
  const oA = options.endADiameterMm / 2;
  const oB = options.endBDiameterMm / 2;
  const barbs = Math.round(options.barbCount);
  const barbFlare = 0.9;
  const collarH = 7;
  const collarR = Math.max(oA, oB) + 2.5;
  const segA = options.endALengthMm / barbs;
  const segB = options.endBLengthMm / barbs;

  const outer: [number, number][] = [];
  let z = 0;

  // Bottom barb section (End A, barbs pointing down/out toward collar)
  outer.push([Math.max(rA + 1.0, oA - 0.5), z]);
  for (let i = 0; i < barbs; i++) {
    outer.push([oA + barbFlare, z + segA * 0.65]);
    outer.push([oA - 0.3, z + segA * 0.72]);
    z += segA;
  }

  // Central stop collar
  outer.push([collarR, z]);
  z += collarH;
  outer.push([collarR, z]);

  // Top barb section (End B)
  for (let i = 0; i < barbs; i++) {
    outer.push([oB - 0.3, z + segB * 0.28]);
    outer.push([oB + barbFlare, z + segB * 0.35]);
    z += segB;
  }
  outer.push([Math.max(rB + 1.0, oB - 0.5), z]);

  const inner: [number, number][] = [
    [rB, z],
    [rB, options.endALengthMm + collarH],
    [rA, options.endALengthMm],
    [rA, 0],
  ];

  return revolve([...outer, ...inner], 56);
}

export function generateHoseAdapterParts(options: HosePipeAdapterOptions): MeshPart[] {
  const validation = validateHoseAdapterOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'invalid');
  }

  let body: THREE.BufferGeometry;
  if (options.mode === 'reducer_coupler') body = buildReducerCoupler(options);
  else if (options.mode === 'stepped_cone') body = buildSteppedCone(options);
  else if (options.mode === 'flange_port') body = buildFlangePort(options);
  else body = buildBarbedCoupler(options);

  const parts: MeshPart[] = [{ name: 'adapter_body', geometry: body, material: 0 }];

  if (options.includeSizeLabel) {
    body.computeBoundingBox();
    const bb = body.boundingBox!;
    const labelText =
      options.mode === 'flange_port'
        ? `${Math.round(options.endBDiameterMm)}MM`
        : `${Math.round(options.endADiameterMm)}-${Math.round(options.endBDiameterMm)}`;

    if (options.mode === 'flange_port') {
      const yPos = -(bb.max.y - 5.5);
      const label = strokeLabel(labelText, 4.5, bb.getSize(new THREE.Vector3()).x * 0.45, 0.75, options.flangeThicknessMm);
      if (label) {
        label.translate(0, yPos, 0);
        parts.push({ name: 'size_label', geometry: label, material: 1 });
      }
    } else {
      // Place embossed callout badge along the outer lower collar
      const maxOuterR = Math.max(
        options.endADiameterMm / 2 + options.wallThicknessMm,
        options.endBDiameterMm / 2 + options.wallThicknessMm
      );
      const label = strokeLabel(labelText, 4.2, 22, 0.7, 0);
      if (label) {
        label.rotateX(Math.PI / 2);
        label.translate(0, -(maxOuterR + 0.1), Math.max(6, options.endALengthMm * 0.5));
        parts.push({ name: 'size_label', geometry: label, material: 1 });
      }
    }
  }

  return parts;
}

export function calculateHoseAdapterMetrics(
  options: HosePipeAdapterOptions,
  parts: readonly MeshPart[]
): HoseAdapterMetrics {
  const m = measureMeshes(parts);
  const { endA, endB, angleDeg } = computeTransitionGeometry(options);

  const computedEndAIdMm =
    options.mode === 'barbed_coupler'
      ? Math.max(4, options.endADiameterMm - options.wallThicknessMm * 2)
      : endA.innerRoot * 2;
  const computedEndBIdMm =
    options.mode === 'barbed_coupler'
      ? Math.max(4, options.endBDiameterMm - options.wallThicknessMm * 2)
      : endB.innerRoot * 2;

  return {
    widthMm: Number(m.widthMm.toFixed(1)),
    depthMm: Number(m.depthMm.toFixed(1)),
    heightMm: Number(m.heightMm.toFixed(1)),
    computedEndAIdMm: Number(computedEndAIdMm.toFixed(1)),
    computedEndBIdMm: Number(computedEndBIdMm.toFixed(1)),
    transitionAngleDeg: Number(angleDeg.toFixed(1)),
    needsSupportWarning: options.mode === 'reducer_coupler' && angleDeg > 45.5 ? 1 : 0,
    triangleCount: m.triangleCount,
    estimatedWeightG: Number(m.estimatedWeightG.toFixed(1)),
    estimatedPrintTimeHours: Number(Math.max(0.1, m.estimatedPrintTimeHours).toFixed(2)),
  };
}

export function exportToBinaryStl(parts: readonly MeshPart[]): ArrayBuffer {
  return exportMeshStl(parts);
}

export async function exportTo3mf(
  options: HosePipeAdapterOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf(
    `PrivKnife Hose Adapter (${options.mode})`,
    parts,
    [
      { name: 'Adapter Body', hex: options.bodyColorHex },
      { name: 'Size Label', hex: options.labelColorHex },
    ],
    4
  );
}
