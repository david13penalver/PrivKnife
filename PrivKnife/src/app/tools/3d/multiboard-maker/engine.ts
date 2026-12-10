import * as THREE from 'three';
import { booleanMesh, box, combine, cylinder, extrude, MeshPart, within } from '../shared/mesh';
import { exportMeshStl, measureMeshes, write3mf } from '../shared/mesh-export';
import { strokeLabel } from '../shared/stroke-label';
import {
  GRID_PITCH_MM,
  MultiboardMetrics,
  MultiboardOptions,
  OCTAGON_AF_MM,
  SMALL_HOLE_DIAMETER_MM,
  SNAP_DEPTH_MM,
  TILE_THICKNESS_MM,
} from './types';

export function validateMultiboardOptions(
  options: MultiboardOptions
): { valid: boolean; error?: string } {
  if (
    !options ||
    !['tile_grid', 'snap_insert', 'hook_peg', 'hanging_bin'].includes(options.mode)
  ) {
    return { valid: false, error: 'invalid' };
  }
  if (
    !within(options.clearanceMm, 0.1, 0.4) ||
    !Number.isInteger(options.tileCols) ||
    !within(options.tileCols, 2, 12) ||
    !Number.isInteger(options.tileRows) ||
    !within(options.tileRows, 2, 12) ||
    !within(options.magnetDiameterMm, 6, 15) ||
    !within(options.magnetThicknessMm, 1.5, 4.0) ||
    !Number.isInteger(options.copyCount) ||
    !within(options.copyCount, 1, 12) ||
    !Number.isInteger(options.spanUnits) ||
    !within(options.spanUnits, 1, 4) ||
    !within(options.hookReachMm, 15, 90) ||
    !within(options.ringDiameterMm, 12, 85) ||
    !Number.isInteger(options.binWidthUnits) ||
    !within(options.binWidthUnits, 2, 8) ||
    !within(options.binDepthMm, 35, 120) ||
    !within(options.binHeightMm, 30, 120) ||
    !Number.isInteger(options.binDividers) ||
    !within(options.binDividers, 0, 3)
  ) {
    return { valid: false, error: 'invalid' };
  }
  return { valid: true };
}

function makeOctagonPath(cx: number, cy: number, af: number, clockwise: boolean): THREE.Path {
  const r = af / 2 / Math.cos(Math.PI / 8);
  const path = new THREE.Path();
  for (let idx = 0; idx < 8; idx++) {
    const i = clockwise ? 7 - idx : idx;
    const angle = (i + 0.5) * (Math.PI / 4);
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (idx === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

function makeCirclePath(cx: number, cy: number, radius: number, clockwise: boolean): THREE.Path {
  const path = new THREE.Path();
  path.absarc(cx, cy, radius, 0, Math.PI * 2, clockwise);
  return path;
}

function buildOctagonalPlug(af: number, depth: number, cx: number, cy: number, zBottom: number): THREE.BufferGeometry {
  const r = af / 2 / Math.cos(Math.PI / 8);
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * (Math.PI / 4);
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geom = extrude(shape, depth);
  geom.translate(0, 0, zBottom);
  return geom;
}

function buildTileGrid(options: MultiboardOptions): MeshPart[] {
  const cols = options.tileCols;
  const rows = options.tileRows;
  const pitch = GRID_PITCH_MM;

  const extraLeft = options.borderStyle === 'corner_edge' || options.borderStyle === 'full_frame' ? 3.5 : 0;
  const extraRight = options.borderStyle === 'side_edge' || options.borderStyle === 'full_frame' ? 3.5 : 0;
  const extraBottom = options.borderStyle === 'corner_edge' || options.borderStyle === 'full_frame' ? 3.5 : 0;
  const extraTop = options.borderStyle === 'full_frame' ? 3.5 : 0;

  const w = cols * pitch;
  const h = rows * pitch;
  const xMin = -w / 2 - extraLeft;
  const xMax = w / 2 + extraRight;
  const yMin = -h / 2 - extraBottom;
  const yMax = h / 2 + extraTop;

  const outer = new THREE.Shape();
  outer.moveTo(xMin, yMin);
  outer.lineTo(xMax, yMin);
  outer.lineTo(xMax, yMax);
  outer.lineTo(xMin, yMax);
  outer.closePath();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = -w / 2 + (c + 0.5) * pitch;
      const cy = -h / 2 + (r + 0.5) * pitch;
      outer.holes.push(makeOctagonPath(cx, cy, OCTAGON_AF_MM, true));
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const cx = -w / 2 + (c + 1) * pitch;
      const cy = -h / 2 + (r + 1) * pitch;
      outer.holes.push(makeCirclePath(cx, cy, SMALL_HOLE_DIAMETER_MM / 2, true));
    }
  }

  let tile = extrude(outer, TILE_THICKNESS_MM);

  if (options.includeCornerStandoffs) {
    const standoffH = 6.25;
    // Place standoffs on the 4 corners, shifted upward so Z=0 rests on standoff tips
    tile.translate(0, 0, standoffH);
    const corners: [number, number][] = [
      [xMin + 4, yMin + 4],
      [xMax - 4, yMin + 4],
      [xMin + 4, yMax - 4],
      [xMax - 4, yMax - 4],
    ];
    for (const [sx, sy] of corners) {
      const post = cylinder(4.5, standoffH + 0.5, sx, sy, 0, 16);
      const screw = cylinder(1.7, standoffH + TILE_THICKNESS_MM + 2, sx, sy, -1, 16);
      tile = booleanMesh(tile, post, 'add');
      tile = booleanMesh(tile, screw, 'subtract');
    }
  }

  return [{ name: 'multiboard_tile', geometry: tile, material: 0 }];
}

function buildSingleSnap(options: MultiboardOptions): THREE.BufferGeometry {
  const plugAf = OCTAGON_AF_MM - options.clearanceMm;
  const flangeAf = OCTAGON_AF_MM + 2.0;
  const flangeH = 1.4;

  // Flange sits at Z = 0..1.4, octagonal plug extends Z = 1.4..1.4 + SNAP_DEPTH_MM
  let snap = buildOctagonalPlug(flangeAf, flangeH, 0, 0, 0);
  const plug = buildOctagonalPlug(plugAf, SNAP_DEPTH_MM, 0, 0, flangeH);
  snap = booleanMesh(snap, plug, 'add');

  // Small retention detent ridges on 4 opposite sides near the plug midpoint
  for (const angle of [0, Math.PI / 2]) {
    const ridge = box(plugAf + 0.7, 2.2, 1.4, 0, 0, flangeH + SNAP_DEPTH_MM * 0.55).rotateZ(angle);
    snap = booleanMesh(snap, ridge, 'add');
  }

  if (options.snapCenter === 'tile_connector') {
    const bridge = box(GRID_PITCH_MM + 4, 14, flangeH + 1.2, GRID_PITCH_MM / 2, 0, 0);
    const secondPlug = buildOctagonalPlug(plugAf, SNAP_DEPTH_MM, GRID_PITCH_MM, 0, flangeH);
    const secondFlange = buildOctagonalPlug(flangeAf, flangeH, GRID_PITCH_MM, 0, 0);
    snap = booleanMesh(snap, bridge, 'add');
    snap = booleanMesh(snap, secondFlange, 'add');
    snap = booleanMesh(snap, secondPlug, 'add');
    return snap;
  }

  if (options.snapCenter === 'magnet') {
    const r = (options.magnetDiameterMm + options.clearanceMm) / 2;
    const depth = Math.min(SNAP_DEPTH_MM, options.magnetThicknessMm + 0.3);
    const pocket = cylinder(r, depth + 1, 0, 0, flangeH + SNAP_DEPTH_MM - depth, 32);
    return booleanMesh(snap, pocket, 'subtract');
  }

  if (options.snapCenter === 'screw_countersink') {
    const bore = cylinder(2.1, flangeH + SNAP_DEPTH_MM + 2, 0, 0, -1, 24);
    const csk = new THREE.CylinderGeometry(4.2, 2.1, 2.2, 24)
      .rotateX(Math.PI / 2)
      .translate(0, 0, 1.1);
    snap = booleanMesh(snap, bore, 'subtract');
    return booleanMesh(snap, csk, 'subtract');
  }

  if (options.snapCenter.startsWith('hex_nut_')) {
    const afMap: Record<string, number> = { hex_nut_m3: 5.5, hex_nut_m4: 7.0, hex_nut_m5: 8.0 };
    const boreMap: Record<string, number> = { hex_nut_m3: 1.7, hex_nut_m4: 2.2, hex_nut_m5: 2.75 };
    const nutAf = (afMap[options.snapCenter] ?? 7.0) + options.clearanceMm;
    const nutR = nutAf / Math.sqrt(3);
    const hex = new THREE.CylinderGeometry(nutR, nutR, 4.0, 6, 1)
      .rotateX(Math.PI / 2)
      .translate(0, 0, flangeH + SNAP_DEPTH_MM - 1.8);
    const boltHole = cylinder(boreMap[options.snapCenter] ?? 2.2, flangeH + SNAP_DEPTH_MM + 2, 0, 0, -1, 24);
    snap = booleanMesh(snap, hex, 'subtract');
    return booleanMesh(snap, boltHole, 'subtract');
  }

  return snap;
}

function tileParts(proto: THREE.BufferGeometry, count: number, prefix: string): MeshPart[] {
  proto.computeBoundingBox();
  const size = proto.boundingBox!.getSize(new THREE.Vector3());
  const center = proto.boundingBox!.getCenter(new THREE.Vector3());
  const minZ = proto.boundingBox!.min.z;
  proto.translate(-center.x, -center.y, -minZ);

  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const stepX = size.x + 6;
  const stepY = size.y + 6;
  const out: MeshPart[] = [];

  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col - (cols - 1) / 2) * stepX;
    const y = (row - (rows - 1) / 2) * stepY;
    out.push({ name: `${prefix}_${i + 1}`, geometry: proto.clone().translate(x, y, 0), material: 0 });
  }
  proto.dispose();
  return out;
}

function buildRearLugBackplate(spanUnits: number, heightMm: number, clearanceMm: number): THREE.BufferGeometry {
  const plateW = spanUnits * GRID_PITCH_MM - 2;
  const plateThick = 4.0;
  let plate: THREE.BufferGeometry = box(plateW, heightMm, plateThick, 0, 0, 0);
  const plugAf = OCTAGON_AF_MM - clearanceMm;

  for (let i = 0; i < spanUnits; i++) {
    const x = (i - (spanUnits - 1) / 2) * GRID_PITCH_MM;
    const lug = buildOctagonalPlug(plugAf, SNAP_DEPTH_MM, x, 0, plateThick);
    plate = booleanMesh(plate, lug, 'add');
  }
  return plate;
}

function buildHookPeg(options: MultiboardOptions): MeshPart[] {
  const backH = 26;
  // Backplate lies flat on XY? Actually print hook sideways or flat backplate with Z+ lugs?
  // Printing sideways (lying on its side) makes J-hooks/angled pegs 100% support-free!
  // Let's orient backplate upright on Z=0 for simple preview or sideways flat:
  // Wait: if backplate is flat on Z=0 and lugs point +Z, hooks extending +Y or -Z?
  // If backplate lies on XZ (standing on Z=0 bottom edge) with lugs extending -Y, hooks extend +Y cleanly, and tool_ring lies flat!
  const plateW = options.spanUnits * GRID_PITCH_MM - 2;
  const plateThick = 4.2;
  const plateH = 24;
  let body: THREE.BufferGeometry = box(plateW, plateThick, plateH, 0, 0, 0);
  const plugAf = OCTAGON_AF_MM - options.clearanceMm;

  for (let i = 0; i < options.spanUnits; i++) {
    const x = (i - (options.spanUnits - 1) / 2) * GRID_PITCH_MM;
    // Lugs extend toward -Y (into wall tile)
    const lug = buildOctagonalPlug(plugAf, SNAP_DEPTH_MM, x, 0, 0)
      .rotateX(Math.PI / 2)
      .translate(0, -plateThick / 2, plateH / 2);
    body = booleanMesh(body, lug, 'add');
  }

  const frontY = plateThick / 2;
  if (options.hookStyle === 'tool_ring') {
    const outerR = options.ringDiameterMm / 2 + 4.5;
    const innerR = options.ringDiameterMm / 2;
    const ringOuter = cylinder(outerR, 7, 0, frontY + outerR - 1, 0, 48);
    const ringInner = cylinder(innerR, 9, 0, frontY + outerR - 1, -1, 48);
    const ring = booleanMesh(ringOuter, ringInner, 'subtract');
    const neck = box(18, 6, 7, 0, frontY + 2, 0);
    body = booleanMesh(body, neck, 'add');
    body = booleanMesh(body, ring, 'add');
  } else if (options.hookStyle === 'dual_prong') {
    const prongOffset = Math.min(plateW * 0.35, 18);
    for (const sx of [-prongOffset, prongOffset]) {
      const arm = box(6, options.hookReachMm, 8, sx, frontY + options.hookReachMm / 2, 0);
      const tip = box(6, 6, 14, sx, frontY + options.hookReachMm - 3, 0);
      body = booleanMesh(body, arm, 'add');
      body = booleanMesh(body, tip, 'add');
    }
  } else {
    // j_hook or angled_peg: build 45-degree gusseted arm flat on Z=0
    const arm = box(10, options.hookReachMm, 10, 0, frontY + options.hookReachMm / 2, 0);
    const gusset = box(10, 14, 10, 0, frontY + 7, 4);
    body = booleanMesh(body, arm, 'add');
    body = booleanMesh(body, gusset, 'add');
    if (options.hookStyle === 'j_hook') {
      const tip = box(10, 7, 18, 0, frontY + options.hookReachMm - 3.5, 0);
      body = booleanMesh(body, tip, 'add');
    }
  }
  void backH;
  body.computeBoundingBox();
  body.translate(0, 0, -body.boundingBox!.min.z);
  return [{ name: 'multiboard_hook', geometry: body, material: 0 }];
}

function buildHangingBin(options: MultiboardOptions): MeshPart[] {
  const w = options.binWidthUnits * GRID_PITCH_MM - 1;
  const d = options.binDepthMm;
  const h = options.binHeightMm;
  const wall = 2.4;

  let bin: THREE.BufferGeometry = box(w, d, h, 0, 0, 0);
  const cavity = box(w - wall * 2, d - wall * 2, h - wall + 1, 0, 0, wall);
  bin = booleanMesh(bin, cavity, 'subtract');

  if (options.binFrontScoop) {
    const scoopW = Math.min(w * 0.52, w - 16);
    const scoop = box(scoopW, wall + 4, h * 0.45, 0, -(d / 2), h * 0.58);
    bin = booleanMesh(bin, scoop, 'subtract');
  }

  for (let i = 1; i <= options.binDividers; i++) {
    const x = -w / 2 + (w * i) / (options.binDividers + 1);
    const div = box(1.8, d - wall * 1.5, h - wall - 3, x, 0, wall);
    bin = booleanMesh(bin, div, 'add');
  }

  // Rear 25mm-pitched octagonal snap lugs on +Y back face
  const plugAf = OCTAGON_AF_MM - options.clearanceMm;
  const lugCount = Math.min(options.binWidthUnits, Math.max(2, Math.floor(options.binWidthUnits / 2) + 1));
  for (let i = 0; i < lugCount; i++) {
    const unitIndex = Math.round((i * (options.binWidthUnits - 1)) / Math.max(1, lugCount - 1));
    const x = (unitIndex - (options.binWidthUnits - 1) / 2) * GRID_PITCH_MM;
    const lug = buildOctagonalPlug(plugAf, SNAP_DEPTH_MM, 0, 0, 0)
      .rotateX(-Math.PI / 2)
      .translate(x, d / 2, h - 14);
    bin = booleanMesh(bin, lug, 'add');
  }

  const parts: MeshPart[] = [{ name: 'multiboard_bin', geometry: bin, material: 0 }];
  const labelText = (options.binLabel ?? '').trim();
  if (labelText) {
    const lbl = strokeLabel(labelText, 5.8, Math.max(20, w * 0.65), 0.75, 0);
    if (lbl) {
      lbl.rotateX(Math.PI / 2);
      lbl.translate(0, -(d / 2 + 0.05), Math.max(8, h * 0.25));
      parts.push({ name: 'bin_label', geometry: lbl, material: 1 });
    }
  }
  return parts;
}

export function generateMultiboardParts(options: MultiboardOptions): MeshPart[] {
  const validation = validateMultiboardOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'invalid');
  }

  if (options.mode === 'tile_grid') return buildTileGrid(options);
  if (options.mode === 'snap_insert') {
    const proto = buildSingleSnap(options);
    return tileParts(proto, options.copyCount, 'multiboard_snap');
  }
  if (options.mode === 'hook_peg') return buildHookPeg(options);
  return buildHangingBin(options);
}

export function calculateMultiboardMetrics(
  options: MultiboardOptions,
  parts: readonly MeshPart[]
): MultiboardMetrics {
  const m = measureMeshes(parts);
  const gridCellCount =
    options.mode === 'tile_grid'
      ? options.tileCols * options.tileRows
      : options.mode === 'hook_peg'
        ? options.spanUnits
        : options.mode === 'hanging_bin'
          ? options.binWidthUnits
          : options.copyCount;

  return {
    widthMm: Number(m.widthMm.toFixed(1)),
    depthMm: Number(m.depthMm.toFixed(1)),
    heightMm: Number(m.heightMm.toFixed(1)),
    gridCellCount,
    partCount: parts.filter((p) => p.material === 0).length,
    triangleCount: m.triangleCount,
    estimatedWeightG: Number(m.estimatedWeightG.toFixed(1)),
    estimatedPrintTimeHours: Number(Math.max(0.1, m.estimatedPrintTimeHours).toFixed(2)),
  };
}

export function exportToBinaryStl(parts: readonly MeshPart[]): ArrayBuffer {
  return exportMeshStl(parts);
}

export async function exportTo3mf(
  options: MultiboardOptions,
  parts: readonly MeshPart[]
): Promise<Blob> {
  return write3mf(
    `PrivKnife Multiboard (${options.mode})`,
    parts,
    [
      { name: 'Multiboard Body', hex: options.bodyColorHex },
      { name: 'Bin Label', hex: options.labelColorHex },
    ],
    4
  );
}
