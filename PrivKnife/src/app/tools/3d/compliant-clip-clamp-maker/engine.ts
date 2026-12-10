import * as THREE from 'three';
import { booleanMesh, box, cylinder, extrude, MeshPart, within } from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import { CompliantClipClampOptions, CompliantClipMetrics } from './types';

export function computeClampFlexMetrics(options: CompliantClipClampOptions): {
  throatOpeningMm: number;
  estimatedStrainPercent: number;
  flexStrainWarning: number;
} {
  if (options.mode !== 'pipe_snap_clamp') {
    return { throatOpeningMm: 0, estimatedStrainPercent: 0, flexStrainWarning: 0 };
  }
  const dia = options.pipeDiameterMm + options.clearanceMm;
  const openAngleRad = ((360 - options.wrapAngleDeg) * Math.PI) / 180;
  const throatOpeningMm = dia * Math.sin(openAngleRad / 2);
  const deflectionRatio = Math.max(0, (dia - throatOpeningMm) / dia);
  const armFactor = options.armThicknessMm / Math.max(8, dia * 0.5);
  const estimatedStrainPercent = deflectionRatio * armFactor * 18;
  const flexStrainWarning =
    (options.material === 'pla' && estimatedStrainPercent > 2.2) ||
    estimatedStrainPercent > 4.0
      ? 1
      : 0;
  return {
    throatOpeningMm: Number(throatOpeningMm.toFixed(1)),
    estimatedStrainPercent: Number(estimatedStrainPercent.toFixed(2)),
    flexStrainWarning,
  };
}

export function validateCompliantOptions(
  options: CompliantClipClampOptions
): { valid: boolean; error?: string } {
  if (
    !options ||
    !['bag_clip', 'pipe_snap_clamp', 'zip_tie_anchor'].includes(options.mode) ||
    !['pla', 'petg', 'asa'].includes(options.material)
  ) {
    return { valid: false, error: 'invalid' };
  }
  if (
    !Number.isInteger(options.copyCount) ||
    !within(options.copyCount, 1, 12) ||
    !within(options.clearanceMm, 0.1, 0.4) ||
    !within(options.jawLengthMm, 50, 180) ||
    !within(options.clipWidthMm, 12, 28) ||
    !within(options.pipeDiameterMm, 10, 55) ||
    !within(options.wrapAngleDeg, 210, 255) ||
    !within(options.clampHeightMm, 12, 30) ||
    !within(options.armThicknessMm, 2.0, 5.5) ||
    !within(options.screwDiameterMm, 3.2, 5.5) ||
    !within(options.tieWidthMm, 2.5, 8.0) ||
    !within(options.tieThicknessMm, 1.0, 2.4)
  ) {
    return { valid: false, error: 'invalid' };
  }
  return { valid: true };
}

function tileParts(
  prototype: THREE.BufferGeometry,
  copyCount: number,
  namePrefix: string,
  material: number
): MeshPart[] {
  prototype.computeBoundingBox();
  const size = prototype.boundingBox!.getSize(new THREE.Vector3());
  const center = prototype.boundingBox!.getCenter(new THREE.Vector3());
  const minZ = prototype.boundingBox!.min.z;

  // Normalize prototype centered XY at Z = 0
  prototype.translate(-center.x, -center.y, -minZ);

  const cols = Math.ceil(Math.sqrt(copyCount));
  const rows = Math.ceil(copyCount / cols);
  const stepX = size.x + 6;
  const stepY = size.y + 6;
  const parts: MeshPart[] = [];

  for (let i = 0; i < copyCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col - (cols - 1) / 2) * stepX;
    const y = (row - (rows - 1) / 2) * stepY;
    const clone = prototype.clone().translate(x, y, 0);
    parts.push({
      name: `${namePrefix}_${i + 1}`,
      geometry: clone,
      material,
    });
  }
  prototype.dispose();
  return parts;
}

function buildSingleBagClip(options: CompliantClipClampOptions): {
  body: THREE.BufferGeometry;
  spineY: number;
} {
  const L = options.jawLengthMm;
  const flexWall = options.material === 'pla' ? 1.25 : options.material === 'asa' ? 1.45 : 1.65;
  const jawThick = 3.2;
  const hingeR = 7.5;
  const openAngleRad = (15 * Math.PI) / 180;
  const halfGap = 1.6;

  // Build lower arm + U-hinge + open upper arm + snap clasp as clean closed polygon
  const lowerBar = box(L, jawThick, options.clipWidthMm, L / 2, -halfGap - jawThick / 2, 0);
  // Lower sealing ridge
  const lowerTooth = box(L - 12, 1.4, options.clipWidthMm, L / 2 + 1, -halfGap + 0.6, 0);
  let body = booleanMesh(lowerBar, lowerTooth, 'add');

  // Living-hinge U-loop on left (x = 0)
  const hingeOuter = cylinder(hingeR + flexWall, options.clipWidthMm, 0, 0, 0, 32);
  const hingeInner = cylinder(hingeR, options.clipWidthMm + 2, 0, 0, -1, 32);
  const hingeRing = booleanMesh(hingeOuter, hingeInner, 'subtract');
  const hingeClip = box(hingeR + flexWall + 2, (hingeR + flexWall) * 2 + 2, options.clipWidthMm + 2, (hingeR + flexWall) / 2 + 1, 0, -1);
  const uLoop = booleanMesh(hingeRing, hingeClip, 'subtract');
  body = booleanMesh(body, uLoop, 'add');

  // Connect lower arm to U-loop bottom and upper arm rotated open by 15 deg
  const lowerBridge = box(8, flexWall, options.clipWidthMm, 4, -hingeR - flexWall / 2, 0);
  body = booleanMesh(body, lowerBridge, 'add');

  const upperBar = box(L, jawThick, options.clipWidthMm, L / 2, halfGap + jawThick / 2, 0);
  const upperHook = box(6, 7.5, options.clipWidthMm, L - 3, halfGap - 1.5, 0);
  const upperArm = booleanMesh(upperBar, upperHook, 'add');
  upperArm.rotateZ(openAngleRad);
  body = booleanMesh(body, upperArm, 'add');

  const upperBridge = box(8, flexWall, options.clipWidthMm, 4, hingeR + flexWall / 2, 0);
  body = booleanMesh(body, upperBridge, 'add');

  // Catch lip on lower tip
  const lowerCatch = box(5, 4.5, options.clipWidthMm, L - 2.5, -halfGap - jawThick - 1.5, 0);
  body = booleanMesh(body, lowerCatch, 'add');

  body.computeBoundingBox();
  const bb = body.boundingBox!;
  const center = bb.getCenter(new THREE.Vector3());
  body.translate(-center.x, -center.y, -bb.min.z);
  body.computeBoundingBox();

  return { body, spineY: body.boundingBox!.min.y };
}

function buildSinglePipeClamp(options: CompliantClipClampOptions): THREE.BufferGeometry {
  const innerR = (options.pipeDiameterMm + options.clearanceMm) / 2;
  const rootThick = options.armThicknessMm;
  const tipThick = Math.max(1.4, rootThick * 0.72);
  const halfWrapRad = ((options.wrapAngleDeg / 2) * Math.PI) / 180;
  // Opening faces +Y (angle = PI/2), backplate sits at -Y (angle = -PI/2)
  const startAngle = Math.PI / 2 + (Math.PI - halfWrapRad);
  const endAngle = Math.PI / 2 - (Math.PI - halfWrapRad) + Math.PI * 2;
  const steps = 48;

  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAngle + (endAngle - startAngle) * t;
    const edgeFactor = Math.abs(t - 0.5) * 2; // 0 at back spine, 1 at tips
    const thick = rootThick + (tipThick - rootThick) * edgeFactor;
    const rOut = innerR + thick;
    const x = Math.cos(a) * rOut;
    const y = Math.sin(a) * rOut;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // Flared entry lip at endAngle
  const flare = 3.2;
  shape.lineTo(
    Math.cos(endAngle) * (innerR + tipThick * 0.5) + flare * 0.6,
    Math.sin(endAngle) * (innerR + tipThick * 0.5) + flare * 0.8
  );
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const a = startAngle + (endAngle - startAngle) * t;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    shape.lineTo(x, y);
  }
  shape.lineTo(
    Math.cos(startAngle) * (innerR + tipThick * 0.5) - flare * 0.6,
    Math.sin(startAngle) * (innerR + tipThick * 0.5) + flare * 0.8
  );
  shape.closePath();

  let clamp = extrude(shape, options.clampHeightMm);
  const backY = -(innerR + rootThick);
  const plateThick = 4.2;

  if (options.mountStyle === 'adhesive') {
    const pad = box(Math.max(16, innerR * 1.4), plateThick, options.clampHeightMm, 0, backY - plateThick / 2 + 1, 0);
    return booleanMesh(clamp, pad, 'add');
  }

  if (options.mountStyle === 'screw_ears') {
    const earW = innerR * 2 + rootThick * 2 + 22;
    const pad = box(earW, plateThick, options.clampHeightMm, 0, backY - plateThick / 2 + 1, 0);
    clamp = booleanMesh(clamp, pad, 'add');
    const earOffset = earW / 2 - 5.5;
    for (const sx of [-earOffset, earOffset]) {
      const hole = cylinder(options.screwDiameterMm / 2, plateThick + 4, sx, backY - plateThick / 2 + 1, options.clampHeightMm / 2, 24)
        .rotateX(Math.PI / 2);
      // Note: cylinder() translates before rotateX if chained; place explicitly cleanly:
      hole.dispose();
      const screwCut = new THREE.CylinderGeometry(
        options.screwDiameterMm / 2,
        options.screwDiameterMm / 2,
        plateThick + 4,
        24
      ).translate(sx, backY - plateThick / 2 + 1, options.clampHeightMm / 2);
      clamp = booleanMesh(clamp, screwCut, 'subtract');
    }
    return clamp;
  }

  // screw_center: center countersunk bore accessible through the +Y opening
  const pad = box(Math.max(18, innerR * 1.2), plateThick, options.clampHeightMm, 0, backY - plateThick / 2 + 1, 0);
  clamp = booleanMesh(clamp, pad, 'add');
  const screwCut = new THREE.CylinderGeometry(
    options.screwDiameterMm / 2,
    options.screwDiameterMm / 2,
    plateThick + 4,
    24
  ).translate(0, backY - plateThick / 2 + 1, options.clampHeightMm / 2);
  return booleanMesh(clamp, screwCut, 'subtract');
}

function buildSingleZipTieAnchor(options: CompliantClipClampOptions): THREE.BufferGeometry {
  const chanW = options.tieWidthMm + 0.6;
  const chanH = options.tieThicknessMm + 0.7;
  const baseSize = Math.max(18, chanW + 10);
  const totalH = chanH + 4.4;

  let saddle: THREE.BufferGeometry = box(baseSize, baseSize, totalH, 0, 0, 0);
  const tunnelZ = 1.6;
  const tunnelX = box(baseSize + 2, chanW, chanH, 0, 0, tunnelZ);
  saddle = booleanMesh(saddle, tunnelX, 'subtract');

  if (options.fourWayEntry) {
    const tunnelY = box(chanW, baseSize + 2, chanH, 0, 0, tunnelZ);
    saddle = booleanMesh(saddle, tunnelY, 'subtract');
  }

  if (options.mountStyle !== 'adhesive') {
    const hole = cylinder(options.screwDiameterMm / 2, totalH + 2, 0, 0, -1, 24);
    const countersink = new THREE.CylinderGeometry(
      options.screwDiameterMm * 0.9,
      options.screwDiameterMm / 2,
      2.0,
      24
    )
      .rotateX(Math.PI / 2)
      .translate(0, 0, totalH - 0.9);
    saddle = booleanMesh(saddle, hole, 'subtract');
    saddle = booleanMesh(saddle, countersink, 'subtract');
  }

  return saddle;
}

export function generateCompliantClipParts(options: CompliantClipClampOptions): MeshPart[] {
  const validation = validateCompliantOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'invalid');
  }

  if (options.mode === 'bag_clip') {
    const { body, spineY } = buildSingleBagClip(options);
    const tiledBodies = tileParts(body, options.copyCount, 'bag_clip', 0);
    const text = (options.bagSpineLabel ?? '').trim();
    if (!text) return tiledBodies;

    const labels: THREE.BufferGeometry[] = [];
    for (const part of tiledBodies) {
      part.geometry.computeBoundingBox();
      const bb = part.geometry.boundingBox!;
      const c = bb.getCenter(new THREE.Vector3());
      const lbl = strokeLabel(text, 6.2, Math.max(24, options.jawLengthMm * 0.5), 0.75, 0);
      if (lbl) {
        lbl.rotateX(Math.PI / 2);
        lbl.translate(c.x, bb.min.y - 0.05, options.clipWidthMm / 2);
        labels.push(lbl);
      }
    }
    if (labels.length === 0) return tiledBodies;
    const mergedLabels =
      labels.length === 1
        ? labels[0]
        : (() => {
            let acc = labels[0];
            for (let i = 1; i < labels.length; i++) acc = booleanMesh(acc, labels[i], 'add');
            return acc;
          })();
    void spineY;
    return [...tiledBodies, { name: 'spine_label', geometry: mergedLabels, material: 1 }];
  }

  if (options.mode === 'pipe_snap_clamp') {
    const proto = buildSinglePipeClamp(options);
    return tileParts(proto, options.copyCount, 'pipe_clamp', 0);
  }

  const proto = buildSingleZipTieAnchor(options);
  return tileParts(proto, options.copyCount, 'zip_tie_anchor', 0);
}

export function calculateCompliantClipMetrics(
  options: CompliantClipClampOptions,
  parts: readonly MeshPart[]
): CompliantClipMetrics {
  const m = measureMeshes(parts);
  const flex = computeClampFlexMetrics(options);
  const bodyCount = parts.filter((p) => p.material === 0).length;
  return {
    widthMm: Number(m.widthMm.toFixed(1)),
    depthMm: Number(m.depthMm.toFixed(1)),
    heightMm: Number(m.heightMm.toFixed(1)),
    throatOpeningMm: flex.throatOpeningMm,
    estimatedStrainPercent: flex.estimatedStrainPercent,
    flexStrainWarning: flex.flexStrainWarning,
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
  options: CompliantClipClampOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf(
    `PrivKnife Compliant Clip (${options.mode})`,
    parts,
    [
      { name: 'Clip / Clamp Body', hex: options.bodyColorHex },
      { name: 'Spine Label', hex: options.labelColorHex },
    ],
    4
  );
}
