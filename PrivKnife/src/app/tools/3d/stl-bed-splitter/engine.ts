import * as THREE from 'three';
import JSZip from 'jszip';
import { ADDITION, Brush, Evaluator, INTERSECTION, SUBTRACTION } from 'three-bvh-csg';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { booleanMesh, box, combine, extrude, MeshPart, weldPositions, within } from '../shared/mesh';
import {
  computeSignedVolumeMm3,
  countTriangles,
  exportMeshStl,
  write3mf,
  writeBinaryStl,
} from '../shared/mesh-export';
import {
  BedSplitterMetrics,
  BedSplitterOptions,
  CutAxis,
  InputMeshUnits,
  SampleMeshId,
  SplitPartSummary,
  SplitPlanePreview,
} from './types';

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
export const WARN_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_TRIANGLES_CAP = 750_000;
export const WARN_TRIANGLES_CAP = 350_000;

export const PART_PALETTE = [
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#059669',
  '#EA580C',
  '#4F46E5',
];
export const DOWEL_COLOR_HEX = '#F59E0B';

export interface SplitPartEntry {
  id: string;
  name: string;
  gridCoord: [number, number, number];
  geometry: THREE.BufferGeometry;
  center: THREE.Vector3;
  colorHex: string;
  materialIndex: number;
  summary: SplitPartSummary;
}

export interface SplitResult {
  parts: SplitPartEntry[];
  dowels: { geometry: THREE.BufferGeometry; count: number } | null;
  planes: SplitPlanePreview[];
  metrics: BedSplitterMetrics;
  pinRadiusMm: number;
  socketRadiusMm: number;
}

function createEvaluator(): Evaluator {
  const evaluator = new Evaluator();
  evaluator.attributes = ['position'];
  Object.assign(evaluator, { useCDTClipping: true });
  evaluator.useGroups = false;
  return evaluator;
}

function intersectGeometryWithBox(
  evaluator: Evaluator,
  sourceBrush: Brush,
  boxGeom: THREE.BufferGeometry
): THREE.BufferGeometry | null {
  const boxBrush = new Brush(boxGeom);
  try {
    const res = evaluator.evaluate(sourceBrush, boxBrush, INTERSECTION);
    const geom = res.geometry;
    geom.clearGroups();
    const count = geom.drawRange.count;
    if (geom.index && count < geom.index.count) {
      geom.setIndex(new THREE.BufferAttribute(geom.index.array.slice(0, count), 1));
    }
    if (countTriangles(geom) === 0) {
      geom.dispose();
      return null;
    }
    geom.computeBoundingBox();
    return geom;
  } finally {
    boxGeom.dispose();
  }
}

function prepareNormalizedGeometry(raw: THREE.BufferGeometry, units: InputMeshUnits): THREE.BufferGeometry {
  const scale = units === 'in' ? 25.4 : 1;
  const nonIndexed = raw.index ? raw.toNonIndexed() : raw.clone();
  for (const attr of Object.keys(nonIndexed.attributes)) {
    if (attr !== 'position') nonIndexed.deleteAttribute(attr);
  }
  if (scale !== 1) nonIndexed.scale(scale, scale, scale);

  const pos = nonIndexed.getAttribute('position');
  if (!pos || pos.count < 3) {
    nonIndexed.dispose();
    throw new Error('corruptMesh');
  }
  for (let i = 0; i < pos.count; i++) {
    if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) {
      nonIndexed.dispose();
      throw new Error('corruptMesh');
    }
  }

  const welded = weldPositions(nonIndexed);
  nonIndexed.dispose();

  welded.computeBoundingBox();
  const bb = welded.boundingBox;
  if (!bb || bb.isEmpty()) {
    welded.dispose();
    throw new Error('corruptMesh');
  }
  const center = bb.getCenter(new THREE.Vector3());
  welded.translate(-center.x, -center.y, -bb.min.z);
  welded.computeBoundingBox();
  welded.computeVertexNormals();
  return welded;
}

function parse3mfTransform(attr: string | undefined): THREE.Matrix4 | null {
  if (!attr) return null;
  const nums = attr
    .trim()
    .split(/\s+/)
    .map((v) => Number(v));
  if (nums.length !== 12 || nums.some((n) => !Number.isFinite(n))) return null;
  // 3MF 3x4 affine row-major? In 3MF spec: m00 m01 m02 m10 m11 m12 m20 m21 m22 m30 m31 m32 (column vectors as rows)
  return new THREE.Matrix4().set(
    nums[0], nums[3], nums[6], nums[9],
    nums[1], nums[4], nums[7], nums[10],
    nums[2], nums[5], nums[8], nums[11],
    0, 0, 0, 1
  );
}

function parseAttr(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`).exec(tag);
  return match?.[1];
}

function parse3mfModelXml(xml: string): THREE.BufferGeometry {
  const objectGeometries = new Map<string, THREE.BufferGeometry>();
  const objectRegex = /<object\b([^>]*)>([\s\S]*?)<\/object>/g;
  let objMatch: RegExpExecArray | null;

  while ((objMatch = objectRegex.exec(xml)) !== null) {
    const objId = parseAttr(objMatch[1], 'id');
    const body = objMatch[2];
    if (!objId) continue;

    const verts: number[] = [];
    const vertRegex = /<vertex\b([^>]*)\/?>/g;
    let vMatch: RegExpExecArray | null;
    while ((vMatch = vertRegex.exec(body)) !== null) {
      const x = Number(parseAttr(vMatch[1], 'x'));
      const y = Number(parseAttr(vMatch[1], 'y'));
      const z = Number(parseAttr(vMatch[1], 'z'));
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        throw new Error('corruptMesh');
      }
      verts.push(x, y, z);
    }

    const indices: number[] = [];
    const triRegex = /<triangle\b([^>]*)\/?>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = triRegex.exec(body)) !== null) {
      const v1 = Number(parseAttr(tMatch[1], 'v1'));
      const v2 = Number(parseAttr(tMatch[1], 'v2'));
      const v3 = Number(parseAttr(tMatch[1], 'v3'));
      if (!Number.isInteger(v1) || !Number.isInteger(v2) || !Number.isInteger(v3)) {
        throw new Error('corruptMesh');
      }
      indices.push(v1, v2, v3);
    }

    if (verts.length >= 9 && indices.length >= 3) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geom.setIndex(indices);
      objectGeometries.set(objId, geom);
    }
  }

  if (objectGeometries.size === 0) {
    throw new Error('corruptMesh');
  }

  const buildInstances: THREE.BufferGeometry[] = [];
  const itemRegex = /<item\b([^>]*)\/?>/g;
  let itemMatch: RegExpExecArray | null;
  while ((itemMatch = itemRegex.exec(xml)) !== null) {
    const oid = parseAttr(itemMatch[1], 'objectid');
    const source = oid ? objectGeometries.get(oid) : undefined;
    if (!source) continue;
    const cloned = source.clone();
    const matrix = parse3mfTransform(parseAttr(itemMatch[1], 'transform'));
    if (matrix) cloned.applyMatrix4(matrix);
    buildInstances.push(cloned);
  }

  const targets = buildInstances.length > 0 ? buildInstances : [...objectGeometries.values()];
  try {
    const merged = combine(targets);
    return merged;
  } finally {
    buildInstances.forEach((g) => g.dispose());
    objectGeometries.forEach((g) => g.dispose());
  }
}

export async function parseUploadedMesh(
  buffer: ArrayBuffer,
  fileName: string,
  units: InputMeshUnits
): Promise<{ geometry: THREE.BufferGeometry; hasNonManifoldWarning: boolean }> {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error('emptyFile');
  }
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('meshTooLarge');
  }

  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  let rawGeometry: THREE.BufferGeometry;

  try {
    if (ext === 'stl') {
      const loader = new STLLoader();
      rawGeometry = loader.parse(buffer);
    } else if (ext === 'obj') {
      const text = new TextDecoder().decode(buffer);
      const loader = new OBJLoader();
      const group = loader.parse(text);
      const parts: THREE.BufferGeometry[] = [];
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && (child as THREE.Mesh).geometry) {
          const g = (child as THREE.Mesh).geometry.clone();
          child.updateMatrixWorld();
          g.applyMatrix4(child.matrixWorld);
          parts.push(g);
        }
      });
      if (parts.length === 0) throw new Error('corruptMesh');
      rawGeometry = combine(parts);
      parts.forEach((g) => g.dispose());
    } else if (ext === '3mf') {
      const zip = await JSZip.loadAsync(buffer);
      const modelEntry =
        zip.file('3D/3dmodel.model') ??
        Object.values(zip.files).find((f) => f.name.toLowerCase().endsWith('.model'));
      if (!modelEntry) throw new Error('corruptMesh');
      const xml = await modelEntry.async('string');
      rawGeometry = parse3mfModelXml(xml);
    } else {
      throw new Error('unsupportedFormat');
    }
  } catch (err) {
    if (err instanceof Error && ['emptyFile', 'unsupportedFormat', 'meshTooLarge', 'corruptMesh'].includes(err.message)) {
      throw err;
    }
    throw new Error('corruptMesh');
  }

  try {
    const triCount = countTriangles(rawGeometry);
    if (triCount === 0) throw new Error('corruptMesh');
    if (triCount > MAX_TRIANGLES_CAP) throw new Error('meshTooLarge');

    const normalized = prepareNormalizedGeometry(rawGeometry, units);
    const hasNonManifoldWarning = estimateOpenBoundaryRisk(normalized);
    return { geometry: normalized, hasNonManifoldWarning };
  } finally {
    rawGeometry.dispose();
  }
}

function estimateOpenBoundaryRisk(geom: THREE.BufferGeometry): boolean {
  const idx = geom.getIndex();
  if (!idx) return true;
  const edgeCounts = new Map<string, number>();
  const tris = Math.floor(idx.count / 3);
  // Sample up to 25k triangles to keep check <10ms
  if (tris > 25_000) return false;
  for (let t = 0; t < tris; t++) {
    const a = idx.getX(t * 3);
    const b = idx.getX(t * 3 + 1);
    const c = idx.getX(t * 3 + 2);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = u < v ? `${u}:${v}` : `${v}:${u}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    }
  }
  for (const count of edgeCounts.values()) {
    if (count !== 2) return true;
  }
  return false;
}

export function buildSampleMesh(sampleId: SampleMeshId): THREE.BufferGeometry {
  if (sampleId === 'sword_guard') {
    const bladeBar = box(360, 44, 24, 0, 0, 0);
    const centerCross = box(86, 120, 35, 0, 0, 0);
    const leftTip = box(28, 72, 30, -166, 0, 0);
    const rightTip = box(28, 72, 30, 166, 0, 0);
    let merged = booleanMesh(bladeBar, centerCross, 'add');
    merged = booleanMesh(merged, leftTip, 'add');
    merged = booleanMesh(merged, rightTip, 'add');
    return merged;
  }

  if (sampleId === 'large_tray') {
    const outer = box(310, 240, 55, 0, 0, 0);
    const cavity = box(294, 224, 52, 0, 0, 6);
    const divider = box(6, 226, 46, 0, 0, 4);
    const tray = booleanMesh(outer, cavity, 'subtract');
    return booleanMesh(tray, divider, 'add');
  }

  // tall_column: 95 x 95 x 320 mm architectural plinth + shaft + capital
  const base = box(95, 95, 32, 0, 0, 0);
  const shaft = box(64, 64, 260, 0, 0, 30);
  const capital = box(95, 95, 32, 0, 0, 288);
  let col = booleanMesh(base, shaft, 'add');
  col = booleanMesh(col, capital, 'add');
  return col;
}

export function validateBedSplitterOptions(options: BedSplitterOptions): { valid: boolean; error?: string } {
  if (!options || !['single_plane', 'auto_bed_grid', 'custom_grid'].includes(options.mode)) {
    return { valid: false, error: 'invalid' };
  }
  if (!within(options.cutPositionRatio, 0.15, 0.85)) return { valid: false, error: 'invalid' };
  if (!within(options.bedWidthMm, 120, 400) || !within(options.bedDepthMm, 120, 400)) {
    return { valid: false, error: 'invalid' };
  }
  if (!within(options.bedHeightMm, 120, 450) || !within(options.bedMarginMm, 5, 25)) {
    return { valid: false, error: 'invalid' };
  }
  if (options.bedWidthMm - 2 * options.bedMarginMm < 40 || options.bedDepthMm - 2 * options.bedMarginMm < 40) {
    return { valid: false, error: 'invalid' };
  }
  if (
    !Number.isInteger(options.splitsX) || !within(options.splitsX, 1, 4) ||
    !Number.isInteger(options.splitsY) || !within(options.splitsY, 1, 4) ||
    !Number.isInteger(options.splitsZ) || !within(options.splitsZ, 1, 3)
  ) {
    return { valid: false, error: 'invalid' };
  }
  if (!within(options.dowelDiameterMm, 3, 12) || !within(options.dowelDepthMm, 4, 18)) {
    return { valid: false, error: 'invalid' };
  }
  if (!Number.isInteger(options.dowelCountPerSeam) || !within(options.dowelCountPerSeam, 1, 4)) {
    return { valid: false, error: 'invalid' };
  }
  if (!within(options.dovetailWidthMm, 8, 24) || !within(options.dovetailDepthMm, 4, 14)) {
    return { valid: false, error: 'invalid' };
  }
  if (!within(options.clearanceMm, 0.1, 0.5) || !within(options.explodedGapMm, 0, 40)) {
    return { valid: false, error: 'invalid' };
  }
  return { valid: true };
}

export function computeSplitPlanes(
  bounds: THREE.Box3,
  options: BedSplitterOptions
): { x: number[]; y: number[]; z: number[]; capped: boolean } {
  const size = bounds.getSize(new THREE.Vector3());
  const x: number[] = [];
  const y: number[] = [];
  const z: number[] = [];
  let capped = false;

  if (options.mode === 'single_plane') {
    if (options.cutAxis === 'x') x.push(bounds.min.x + size.x * options.cutPositionRatio);
    else if (options.cutAxis === 'y') y.push(bounds.min.y + size.y * options.cutPositionRatio);
    else z.push(bounds.min.z + size.z * options.cutPositionRatio);
    return { x, y, z, capped };
  }

  let sx = options.splitsX;
  let sy = options.splitsY;
  let sz = options.splitsZ;

  if (options.mode === 'auto_bed_grid') {
    const usableX = Math.max(20, options.bedWidthMm - 2 * options.bedMarginMm);
    const usableY = Math.max(20, options.bedDepthMm - 2 * options.bedMarginMm);
    const usableZ = Math.max(20, options.bedHeightMm - 5);
    const reqX = Math.max(1, Math.ceil((size.x - 0.05) / usableX));
    const reqY = Math.max(1, Math.ceil((size.y - 0.05) / usableY));
    const reqZ = Math.max(1, Math.ceil((size.z - 0.05) / usableZ));
    if (reqX > 4 || reqY > 4 || reqZ > 3) capped = true;
    sx = Math.min(4, reqX);
    sy = Math.min(4, reqY);
    sz = Math.min(3, reqZ);
  }

  for (let i = 1; i < sx; i++) x.push(bounds.min.x + (size.x * i) / sx);
  for (let j = 1; j < sy; j++) y.push(bounds.min.y + (size.y * j) / sy);
  for (let k = 1; k < sz; k++) z.push(bounds.min.z + (size.z * k) / sz);
  return { x, y, z, capped };
}

function buildChamferedPin(
  radius: number,
  length: number,
  segments: number,
  x: number,
  y: number
): THREE.BufferGeometry {
  const halfLen = length / 2;
  const chamfer = Math.min(0.65, radius * 0.25, halfLen * 0.2);
  const tipRadius = Math.max(0.5, radius - chamfer);
  const profile: [number, number][] = [
    [0, -halfLen],
    [tipRadius, -halfLen],
    [radius, -halfLen + chamfer],
    [radius, halfLen - chamfer],
    [tipRadius, halfLen],
    [0, halfLen],
  ];
  // Revolve creates Z-axis cylinder; rotate onto XY bed (lying flat along X) and lift to Z = 0
  const pin = new THREE.BufferGeometry();
  const points = profile.map(([r, z]) => new THREE.Vector2(r, z));
  const lathed = new THREE.LatheGeometry(points, segments);
  // Lathe revolves around Y; rotate Z by PI/2 so pin lies along X, resting flat at Z_min = 0
  lathed.rotateZ(Math.PI / 2);
  lathed.computeBoundingBox();
  const minZ = lathed.boundingBox ? lathed.boundingBox.min.z : -radius;
  lathed.translate(x, y, -minZ);
  pin.dispose();
  return lathed;
}

function buildConnectorCylinder(
  axis: CutAxis,
  radius: number,
  totalLength: number,
  segments: number,
  center: THREE.Vector3
): THREE.BufferGeometry {
  const geom = new THREE.CylinderGeometry(radius, radius, totalLength, segments, 1);
  // Default cylinder is along Y
  if (axis === 'x') geom.rotateZ(Math.PI / 2);
  else if (axis === 'z') geom.rotateX(Math.PI / 2);
  geom.translate(center.x, center.y, center.z);
  return geom;
}

function buildDovetailKey(
  axis: CutAxis,
  seamCoord: number,
  uCenter: number,
  vCenter: number,
  width: number,
  depth: number,
  spanLength: number,
  clearance: number,
  isFemale: boolean
): THREE.BufferGeometry {
  const flare = Math.tan((15 * Math.PI) / 180) * depth;
  const halfBase = width / 2 + (isFemale ? clearance : 0);
  const halfTip = halfBase + flare;
  const d = depth + (isFemale ? clearance : 0);
  const shape = new THREE.Shape();
  // Cross section in (depth along cut normal, width along tangential U)
  shape.moveTo(-0.4, -halfBase);
  shape.lineTo(d, -halfTip);
  shape.lineTo(d, halfTip);
  shape.lineTo(-0.4, halfBase);
  shape.closePath();

  const len = Math.max(4, spanLength - (isFemale ? 0 : clearance));
  const geom = extrude(shape, len);
  // Extrude is along +Z from 0..len, shape X = depth along normal (+axis), shape Y = U
  geom.translate(0, 0, -len / 2);

  if (axis === 'x') {
    // Shape X -> +X (normal), Shape Y -> Y (U), Extrude Z -> Z (V)
    geom.translate(seamCoord, uCenter, vCenter);
  } else if (axis === 'y') {
    // Rotate +90 around Z so Shape X -> +Y, Shape Y -> -X
    geom.rotateZ(Math.PI / 2);
    geom.translate(uCenter, seamCoord, vCenter);
  } else {
    // Cut along Z: Shape X -> +Z (rotate Y by -PI/2), Shape Y -> Y, Extrude Z -> +X
    geom.rotateY(-Math.PI / 2);
    geom.translate(uCenter, vCenter, seamCoord);
  }
  return geom;
}

function tileDowelPins(
  specs: readonly { radius: number; length: number; segments: number }[]
): THREE.BufferGeometry | null {
  if (specs.length === 0) return null;
  const pins: THREE.BufferGeometry[] = [];
  const cols = Math.ceil(Math.sqrt(specs.length));
  const maxLen = Math.max(...specs.map((s) => s.length));
  const maxDia = Math.max(...specs.map((s) => s.radius * 2));
  const stepX = maxLen + 6;
  const stepY = maxDia + 6;
  const totalCols = Math.min(cols, specs.length);
  const totalRows = Math.ceil(specs.length / cols);

  specs.forEach((spec, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = (col - (totalCols - 1) / 2) * stepX;
    const y = (row - (totalRows - 1) / 2) * stepY;
    pins.push(buildChamferedPin(spec.radius, spec.length, spec.segments, x, y));
  });

  const merged = combine(pins);
  pins.forEach((p) => p.dispose());
  return merged;
}

export function splitMeshWithConnectors(
  sourceGeometry: THREE.BufferGeometry,
  options: BedSplitterOptions
): SplitResult {
  const validation = validateBedSplitterOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'invalid');
  }

  sourceGeometry.computeBoundingBox();
  const bounds = sourceGeometry.boundingBox!.clone();
  const origSize = bounds.getSize(new THREE.Vector3());
  const origTriangles = countTriangles(sourceGeometry);

  const { x: xPlanes, y: yPlanes, z: zPlanes, capped } = computeSplitPlanes(bounds, options);
  const pad = 2;
  const xEdges = [bounds.min.x - pad, ...xPlanes, bounds.max.x + pad];
  const yEdges = [bounds.min.y - pad, ...yPlanes, bounds.max.y + pad];
  const zEdges = [bounds.min.z - pad, ...zPlanes, bounds.max.z + pad];

  const evaluator = createEvaluator();
  const sourceBrush = new Brush(sourceGeometry);

  interface RawCell {
    ix: number;
    iy: number;
    iz: number;
    geometry: THREE.BufferGeometry;
    bounds: THREE.Box3;
  }

  const cells = new Map<string, RawCell>();
  const keyOf = (ix: number, iy: number, iz: number) => `${ix}:${iy}:${iz}`;

  for (let iz = 0; iz < zEdges.length - 1; iz++) {
    for (let iy = 0; iy < yEdges.length - 1; iy++) {
      for (let ix = 0; ix < xEdges.length - 1; ix++) {
        const x0 = xEdges[ix];
        const x1 = xEdges[ix + 1];
        const y0 = yEdges[iy];
        const y1 = yEdges[iy + 1];
        const z0 = zEdges[iz];
        const z1 = zEdges[iz + 1];
        const cellBox = box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, z0);
        const sliced = intersectGeometryWithBox(evaluator, sourceBrush, cellBox);
        if (sliced) {
          cells.set(keyOf(ix, iy, iz), {
            ix,
            iy,
            iz,
            geometry: sliced,
            bounds: sliced.boundingBox!.clone(),
          });
        }
      }
    }
  }

  // Apply alignment connectors across adjacent internal seam pairs
  const pinSpecs: { radius: number; length: number; segments: number }[] = [];
  const pinRadiusMm = options.dowelDiameterMm / 2;
  const socketRadiusMm = pinRadiusMm + options.clearanceMm / 2;
  const segments = options.dowelProfile === 'octagonal' ? 8 : 32;

  if (options.connectorType !== 'none' && cells.size > 1) {
    const seamPairs: { a: RawCell; b: RawCell; axis: CutAxis; coord: number }[] = [];
    for (const cell of cells.values()) {
      const nextX = cells.get(keyOf(cell.ix + 1, cell.iy, cell.iz));
      if (nextX) seamPairs.push({ a: cell, b: nextX, axis: 'x', coord: xEdges[cell.ix + 1] });
      const nextY = cells.get(keyOf(cell.ix, cell.iy + 1, cell.iz));
      if (nextY) seamPairs.push({ a: cell, b: nextY, axis: 'y', coord: yEdges[cell.iy + 1] });
      const nextZ = cells.get(keyOf(cell.ix, cell.iy, cell.iz + 1));
      if (nextZ) seamPairs.push({ a: cell, b: nextZ, axis: 'z', coord: zEdges[cell.iz + 1] });
    }

    for (const { a, b, axis, coord } of seamPairs) {
      const bA = a.bounds;
      const bB = b.bounds;
      const overlapMinX = Math.max(bA.min.x, bB.min.x);
      const overlapMaxX = Math.min(bA.max.x, bB.max.x);
      const overlapMinY = Math.max(bA.min.y, bB.min.y);
      const overlapMaxY = Math.min(bA.max.y, bB.max.y);
      const overlapMinZ = Math.max(bA.min.z, bB.min.z);
      const overlapMaxZ = Math.min(bA.max.z, bB.max.z);

      const sizeA = bA.getSize(new THREE.Vector3());
      const sizeB = bB.getSize(new THREE.Vector3());
      const normalThick =
        axis === 'x'
          ? Math.min(sizeA.x, sizeB.x)
          : axis === 'y'
            ? Math.min(sizeA.y, sizeB.y)
            : Math.min(sizeA.z, sizeB.z);

      const uMin = axis === 'x' ? overlapMinY : overlapMinX;
      const uMax = axis === 'x' ? overlapMaxY : overlapMaxX;
      const vMin = axis === 'z' ? overlapMinY : overlapMinZ;
      const vMax = axis === 'z' ? overlapMaxY : overlapMaxZ;
      const uSpan = uMax - uMin;
      const vSpan = vMax - vMin;

      if (options.connectorType === 'dowels') {
        const clampedDepth = Math.min(options.dowelDepthMm, normalThick * 0.35);
        const minCross = socketRadiusMm * 2 + 2.4;
        if (clampedDepth < 3.0 || uSpan < minCross || vSpan < minCross) continue;

        const inset = socketRadiusMm + 1.4;
        const usableU = Math.max(0, uSpan - 2 * inset);
        const usableV = Math.max(0, vSpan - 2 * inset);
        const count =
          usableU < socketRadiusMm * 2.5 ? 1 : Math.min(options.dowelCountPerSeam, Math.max(1, Math.floor(uSpan / (socketRadiusMm * 3)) + 1));

        const anchors: THREE.Vector3[] = [];
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.5 : (i + 0.5) / count;
          const u = uMin + inset + usableU * t;
          const v = vMin + vSpan * 0.5 + (usableV > socketRadiusMm * 3 && count > 1 && i % 2 === 1 ? usableV * 0.12 : 0);
          if (axis === 'x') anchors.push(new THREE.Vector3(coord, u, v));
          else if (axis === 'y') anchors.push(new THREE.Vector3(u, coord, v));
          else anchors.push(new THREE.Vector3(u, v, coord));
        }

        const socketTotalLen = (clampedDepth + 0.6) * 2;
        for (const anchor of anchors) {
          const sockA = buildConnectorCylinder(axis, socketRadiusMm, socketTotalLen, segments, anchor);
          const sockB = buildConnectorCylinder(axis, socketRadiusMm, socketTotalLen, segments, anchor);
          a.geometry = booleanMesh(a.geometry, sockA, 'subtract');
          b.geometry = booleanMesh(b.geometry, sockB, 'subtract');
          pinSpecs.push({
            radius: pinRadiusMm,
            length: Math.max(4, clampedDepth * 2 - 0.8),
            segments,
          });
        }
      } else if (options.connectorType === 'dovetail') {
        const dtDepth = Math.min(options.dovetailDepthMm, normalThick * 0.32);
        const dtWidth = Math.min(options.dovetailWidthMm, uSpan * 0.55);
        const dtSpan = Math.min(vSpan * 0.75, Math.max(8, vSpan - 4));
        if (dtDepth < 3 || dtWidth < 5 || dtSpan < 6) continue;

        const uCenter = (uMin + uMax) / 2;
        const vCenter = (vMin + vMax) / 2;
        const male = buildDovetailKey(axis, coord, uCenter, vCenter, dtWidth, dtDepth, dtSpan, options.clearanceMm, false);
        const female = buildDovetailKey(axis, coord, uCenter, vCenter, dtWidth, dtDepth, dtSpan, options.clearanceMm, true);
        a.geometry = booleanMesh(a.geometry, male, 'add');
        b.geometry = booleanMesh(b.geometry, female, 'subtract');
      }
    }
  }

  const parts: SplitPartEntry[] = [];
  const summaries: SplitPartSummary[] = [];
  let totalVolumeMm3 = 0;
  let allPartsFitBed = true;
  let idx = 0;

  const usableW = options.bedWidthMm - 2 * options.bedMarginMm;
  const usableD = options.bedDepthMm - 2 * options.bedMarginMm;
  const usableH = options.bedHeightMm;

  for (const cell of cells.values()) {
    idx++;
    cell.geometry.computeBoundingBox();
    const cb = cell.geometry.boundingBox!;
    const size = cb.getSize(new THREE.Vector3());
    const center = cb.getCenter(new THREE.Vector3());
    const tris = countTriangles(cell.geometry);
    totalVolumeMm3 += computeSignedVolumeMm3(cell.geometry);

    const fitsNative = size.x <= usableW + 0.5 && size.y <= usableD + 0.5 && size.z <= usableH + 0.5;
    const fitsRotated = size.y <= usableW + 0.5 && size.x <= usableD + 0.5 && size.z <= usableH + 0.5;
    const fitsTargetBed = fitsNative || fitsRotated;
    if (!fitsTargetBed) allPartsFitBed = false;

    const name = `part_${String(idx).padStart(2, '0')}_x${cell.ix + 1}_y${cell.iy + 1}_z${cell.iz + 1}`;
    const summary: SplitPartSummary = {
      id: name,
      name,
      gridCoord: [cell.ix, cell.iy, cell.iz],
      widthMm: Number(size.x.toFixed(1)),
      depthMm: Number(size.y.toFixed(1)),
      heightMm: Number(size.z.toFixed(1)),
      triangleCount: tris,
      fitsTargetBed,
    };
    summaries.push(summary);
    parts.push({
      id: name,
      name,
      gridCoord: [cell.ix, cell.iy, cell.iz],
      geometry: cell.geometry,
      center,
      colorHex: PART_PALETTE[(idx - 1) % PART_PALETTE.length],
      materialIndex: (idx - 1) % PART_PALETTE.length,
      summary,
    });
  }

  const dowelGeom = tileDowelPins(pinSpecs);
  if (dowelGeom) {
    totalVolumeMm3 += computeSignedVolumeMm3(dowelGeom);
  }

  const planes: SplitPlanePreview[] = [];
  for (const x of xPlanes) {
    planes.push({ axis: 'x', positionMm: x, minA: bounds.min.y, maxA: bounds.max.y, minB: bounds.min.z, maxB: bounds.max.z });
  }
  for (const y of yPlanes) {
    planes.push({ axis: 'y', positionMm: y, minA: bounds.min.x, maxA: bounds.max.x, minB: bounds.min.z, maxB: bounds.min.z + origSize.z });
  }
  for (const z of zPlanes) {
    planes.push({ axis: 'z', positionMm: z, minA: bounds.min.x, maxA: bounds.max.x, minB: bounds.min.y, maxB: bounds.max.y });
  }

  const totalEstimatedWeightG = Number(((totalVolumeMm3 / 1000) * 1.24 * 0.35).toFixed(1));

  return {
    parts,
    dowels: dowelGeom ? { geometry: dowelGeom, count: pinSpecs.length } : null,
    planes,
    pinRadiusMm,
    socketRadiusMm,
    metrics: {
      originalWidthMm: Number(origSize.x.toFixed(1)),
      originalDepthMm: Number(origSize.y.toFixed(1)),
      originalHeightMm: Number(origSize.z.toFixed(1)),
      originalTriangles: origTriangles,
      partCount: parts.length,
      dowelPinCount: pinSpecs.length,
      allPartsFitBed,
      totalEstimatedWeightG,
      parts: summaries,
      hasNonManifoldWarning: false,
      maxPartsExceededWarning: capped,
    },
  };
}

function buildGroundedExportClone(geom: THREE.BufferGeometry, autoGround: boolean): THREE.BufferGeometry {
  const clone = geom.clone();
  if (autoGround) {
    clone.computeBoundingBox();
    if (clone.boundingBox) {
      clone.translate(0, 0, -clone.boundingBox.min.z);
    }
  }
  return clone;
}

export async function exportSplit3mf(result: SplitResult, options: BedSplitterOptions): Promise<Blob> {
  const meshParts: MeshPart[] = [];
  const colors: { name: string; hex: string }[] = PART_PALETTE.map((hex, idx) => ({
    name: `Part Color ${idx + 1}`,
    hex,
  }));
  const dowelMatIndex = colors.length;
  colors.push({ name: 'Alignment Dowels', hex: DOWEL_COLOR_HEX });

  const clones: THREE.BufferGeometry[] = [];
  try {
    result.parts.forEach((part, idx) => {
      const clone = buildGroundedExportClone(part.geometry, options.autoGroundParts);
      // Offset parts cleanly on plate when auto-grounded so they don't overlap in Z-cut stacks
      if (options.autoGroundParts && result.parts.length > 1) {
        const gap = Math.max(8, options.explodedGapMm);
        clone.translate(
          part.gridCoord[0] * gap,
          part.gridCoord[1] * gap + part.gridCoord[2] * (result.metrics.originalDepthMm + 16),
          0
        );
      }
      clones.push(clone);
      meshParts.push({
        name: part.name,
        geometry: clone,
        material: idx % PART_PALETTE.length,
      });
    });

    if (result.dowels) {
      const dowelClone = buildGroundedExportClone(result.dowels.geometry, true);
      dowelClone.translate(0, -(result.metrics.originalDepthMm / 2 + 30), 0);
      clones.push(dowelClone);
      meshParts.push({
        name: 'alignment_dowels',
        geometry: dowelClone,
        material: dowelMatIndex,
      });
    }

    return await write3mf('PrivKnife Large Model Bed Split', meshParts, colors, 4);
  } finally {
    clones.forEach((g) => g.dispose());
  }
}

export async function exportSplitZip(result: SplitResult, options: BedSplitterOptions): Promise<Blob> {
  const zip = new JSZip();
  const manifestLines: string[] = [
    'PrivKnife Large Model Bed Splitter Manifest',
    `Original Size (mm): ${result.metrics.originalWidthMm} x ${result.metrics.originalDepthMm} x ${result.metrics.originalHeightMm}`,
    `Total Parts: ${result.metrics.partCount}`,
    `Alignment Dowel Pins: ${result.metrics.dowelPinCount}`,
    `Clearance Tolerance: ${options.clearanceMm.toFixed(2)} mm`,
    '',
    'Parts:',
  ];

  for (const part of result.parts) {
    const clone = buildGroundedExportClone(part.geometry, options.autoGroundParts);
    try {
      const stlBuf = writeBinaryStl(clone, `PrivKnife ${part.name}`);
      zip.file(`${part.name}.stl`, stlBuf);
      manifestLines.push(
        `- ${part.name}.stl | ${part.summary.widthMm}x${part.summary.depthMm}x${part.summary.heightMm} mm | Fits Bed: ${part.summary.fitsTargetBed ? 'YES' : 'NO'}`
      );
    } finally {
      clone.dispose();
    }
  }

  if (result.dowels) {
    const dClone = buildGroundedExportClone(result.dowels.geometry, true);
    try {
      const dowelBuf = writeBinaryStl(dClone, 'PrivKnife alignment_dowels');
      zip.file('alignment_dowels.stl', dowelBuf);
      manifestLines.push(`- alignment_dowels.stl | ${result.dowels.count} pins (${options.dowelProfile})`);
    } finally {
      dClone.dispose();
    }
  }

  zip.file('manifest.txt', manifestLines.join('\n'));
  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export function exportCombinedStl(result: SplitResult): ArrayBuffer {
  const meshParts: MeshPart[] = result.parts.map((part) => ({
    name: part.name,
    geometry: part.geometry,
  }));
  if (result.dowels) {
    const dowelClone = result.dowels.geometry.clone();
    dowelClone.translate(0, -(result.metrics.originalDepthMm / 2 + 30), 0);
    meshParts.push({ name: 'alignment_dowels', geometry: dowelClone });
    try {
      return exportMeshStl(meshParts);
    } finally {
      dowelClone.dispose();
    }
  }
  return exportMeshStl(meshParts);
}
