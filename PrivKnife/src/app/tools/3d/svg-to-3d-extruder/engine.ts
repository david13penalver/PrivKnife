import * as THREE from 'three';
import { booleanMesh, box, combine, cylinder, extrude, within } from '../shared/mesh';
import {
  countTriangles,
  exportMeshStl,
  measureMeshes,
  write3mf,
} from '../shared/mesh-export';
import {
  BackingShape,
  ExtractedSvgData,
  ExtractedSvgLayer,
  SvgColorLayerConfig,
  SvgExtrudeMode,
  SvgTo3dMetrics,
  SvgTo3dOptions,
} from './types';

export interface BuiltSvgPart {
  name: string;
  geometry: THREE.BufferGeometry;
  material: number;
  colorHex: string;
}

export interface Svg3dBuildResult {
  parts: BuiltSvgPart[];
}

export function buildDefaultLayerConfigs(
  extracted: ExtractedSvgData,
  mode: SvgExtrudeMode
): SvgColorLayerConfig[] {
  return extracted.layers.map((layer, index) => ({
    id: layer.id,
    sourceHex: layer.sourceHex,
    filamentHex: layer.sourceHex,
    visible: true,
    relief: mode === 'flush_inlay' ? 'flush' : 'embossed',
    heightMm: mode === 'freestanding_logo' ? 6.0 : Number((1.0 + index * 0.4).toFixed(1)),
    shapeCount: layer.contours.length,
  }));
}

export function validateSvgTo3dOptions(options: SvgTo3dOptions): { valid: boolean; error?: string } {
  if (!options || !['keychain', 'magnet_badge', 'flush_inlay', 'freestanding_logo'].includes(options.mode)) {
    return { valid: false, error: 'invalid' };
  }
  if (!within(options.targetWidthMm, 20, 240)) return { valid: false, error: 'invalid' };
  if (!within(options.backingPaddingMm, 2, 15)) return { valid: false, error: 'invalid' };
  if (!within(options.baseThicknessMm, 1.6, 10)) return { valid: false, error: 'invalid' };
  if (!within(options.inlayDepthMm, 0.4, 1.2)) return { valid: false, error: 'invalid' };
  if (!within(options.keyringHoleDiameterMm, 3, 6.5)) return { valid: false, error: 'invalid' };
  if (!within(options.magnetDiameterMm, 5, 20) || !within(options.magnetThicknessMm, 1, 5)) {
    return { valid: false, error: 'invalid' };
  }
  if (!within(options.clearanceMm, 0.1, 0.4)) return { valid: false, error: 'invalid' };
  if (!within(options.nozzleDiameterMm, 0.2, 0.8)) return { valid: false, error: 'invalid' };

  if (
    options.mode === 'magnet_badge' &&
    (options.mountType === 'magnet_single' || options.mountType === 'magnet_dual') &&
    options.baseThicknessMm < options.magnetThicknessMm + 1.0
  ) {
    return { valid: false, error: 'magnetDepthExceedsBase' };
  }
  if (options.mode === 'flush_inlay' && options.inlayDepthMm >= options.baseThicknessMm - 0.6) {
    return { valid: false, error: 'inlayTooDeep' };
  }
  return { valid: true };
}

function buildRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.48, hh * 0.48);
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

function buildBackingShape(shapeType: BackingShape, width: number, height: number): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;

  if (shapeType === 'circle') {
    const r = Math.max(hw, hh);
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
    return s;
  }

  if (shapeType === 'stadium_pill') {
    return buildRoundedRectShape(width, height, Math.min(hw, hh));
  }

  if (shapeType === 'hexagon') {
    const r = Math.max(hw, hh) * 1.06;
    const s = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 + Math.PI / 6;
      const x = r * Math.cos(angle);
      const y = r * Math.sin(angle);
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  if (shapeType === 'shield') {
    const s = new THREE.Shape();
    s.moveTo(0, hh);
    s.lineTo(hw, hh * 0.72);
    s.lineTo(hw, -hh * 0.12);
    s.quadraticCurveTo(hw * 0.78, -hh * 0.78, 0, -hh);
    s.quadraticCurveTo(-hw * 0.78, -hh * 0.78, -hw, -hh * 0.12);
    s.lineTo(-hw, hh * 0.72);
    s.closePath();
    return s;
  }

  return buildRoundedRectShape(width, height, Math.min(6, width * 0.12, height * 0.12));
}

function buildLayerGeometry(
  extractedLayer: ExtractedSvgLayer,
  scaleMm: number,
  extrudeDepthMm: number,
  zBottomMm: number,
  mirrorX: boolean
): THREE.BufferGeometry | null {
  const meshes: THREE.BufferGeometry[] = [];
  const xSign = mirrorX ? -1 : 1;

  for (const contour of extractedLayer.contours) {
    if (contour.outer.length < 3) continue;
    const pts = contour.outer.map(([x, y]) => new THREE.Vector2(x * scaleMm * xSign, y * scaleMm));
    if (mirrorX) pts.reverse();
    const shape = new THREE.Shape(pts);

    for (const hole of contour.holes) {
      if (hole.length < 3) continue;
      const hPts = hole.map(([x, y]) => new THREE.Vector2(x * scaleMm * xSign, y * scaleMm));
      if (mirrorX) hPts.reverse();
      shape.holes.push(new THREE.Path(hPts));
    }

    const geom = extrude(shape, extrudeDepthMm);
    if (countTriangles(geom) === 0) {
      geom.dispose();
      continue;
    }
    geom.translate(0, 0, zBottomMm);
    meshes.push(geom);
  }

  if (meshes.length === 0) return null;
  if (meshes.length === 1) return meshes[0];

  const merged = combine(meshes);
  meshes.forEach((m) => m.dispose());
  return merged;
}

export function generateSvg3dParts(
  extracted: ExtractedSvgData,
  options: SvgTo3dOptions
): Svg3dBuildResult {
  const validation = validateSvgTo3dOptions(options);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'invalid');
  }

  const targetW = options.targetWidthMm;
  const targetH = targetW * extracted.aspectRatio;
  const layerConfigs =
    options.layers.length > 0
      ? options.layers
      : buildDefaultLayerConfigs(extracted, options.mode);

  const visiblePairs = extracted.layers
    .map((layer, idx) => ({
      layer,
      config: layerConfigs.find((c) => c.id === layer.id) ?? {
        id: layer.id,
        sourceHex: layer.sourceHex,
        filamentHex: layer.sourceHex,
        visible: true,
        relief: options.mode === 'flush_inlay' ? 'flush' : 'embossed',
        heightMm: options.mode === 'freestanding_logo' ? 6 : 1.2 + idx * 0.3,
        shapeCount: layer.contours.length,
      },
    }))
    .filter((pair) => pair.config.visible);

  if (visiblePairs.length === 0) {
    throw new Error('noVisibleLayers');
  }

  const parts: BuiltSvgPart[] = [];

  if (options.mode === 'freestanding_logo') {
    let minZ = Infinity;
    let maxW = targetW;
    let minY = -targetH / 2;

    visiblePairs.forEach((pair, idx) => {
      const h = Math.max(0.4, Math.min(25, pair.config.heightMm));
      const geom = buildLayerGeometry(pair.layer, targetW, h, 0, false);
      if (geom) {
        geom.computeBoundingBox();
        if (geom.boundingBox) {
          minZ = Math.min(minZ, geom.boundingBox.min.z);
          minY = Math.min(minY, geom.boundingBox.min.y);
          maxW = Math.max(maxW, geom.boundingBox.getSize(new THREE.Vector3()).x);
        }
        parts.push({
          name: `layer_${idx + 1}_${pair.config.filamentHex.replace('#', '')}`,
          geometry: geom,
          material: idx,
          colorHex: pair.config.filamentHex,
        });
      }
    });

    if (options.includeBaseBar) {
      const bar = box(maxW + 6, 6, 2.4, 0, minY - 2, 0);
      parts.push({
        name: 'base_bar',
        geometry: bar,
        material: parts.length,
        colorHex: options.baseColorHex,
      });
    }

    return { parts };
  }

  // Backing plate for keychain, magnet_badge, flush_inlay
  const plateW = targetW + options.backingPaddingMm * 2;
  const plateH = targetH + options.backingPaddingMm * 2;
  const backingShape = buildBackingShape(options.backingShape, plateW, plateH);
  let backingGeom = extrude(backingShape, options.baseThicknessMm);

  if (options.mode === 'keychain') {
    const earOuterR = options.keyringHoleDiameterMm / 2 + 2.8;
    const earX = options.keyringPosition === 'top_left' ? -plateW * 0.34 : 0;
    const earY =
      (options.backingShape === 'circle' ? Math.max(plateW, plateH) / 2 : plateH / 2) +
      earOuterR * 0.45;
    const earBoss = cylinder(earOuterR, options.baseThicknessMm, earX, earY, 0, 36);
    const holeCyl = cylinder(
      options.keyringHoleDiameterMm / 2,
      options.baseThicknessMm + 2,
      earX,
      earY,
      -1,
      36
    );
    backingGeom = booleanMesh(backingGeom, earBoss, 'add');
    backingGeom = booleanMesh(backingGeom, holeCyl, 'subtract');
  } else if (options.mode === 'magnet_badge') {
    const pocketR = (options.magnetDiameterMm + options.clearanceMm) / 2;
    const pocketDepth = options.magnetThicknessMm + 0.25;
    if (options.mountType === 'magnet_single') {
      const pocket = cylinder(pocketR, pocketDepth + 0.4, 0, 0, -0.4, 40);
      backingGeom = booleanMesh(backingGeom, pocket, 'subtract');
    } else if (options.mountType === 'magnet_dual') {
      const offsetX = Math.min(plateW * 0.32, Math.max(pocketR + 4, plateW * 0.28));
      const pL = cylinder(pocketR, pocketDepth + 0.4, -offsetX, 0, -0.4, 40);
      const pR = cylinder(pocketR, pocketDepth + 0.4, offsetX, 0, -0.4, 40);
      backingGeom = booleanMesh(backingGeom, pL, 'subtract');
      backingGeom = booleanMesh(backingGeom, pR, 'subtract');
    } else if (options.mountType === 'keyhole') {
      const keyholeDepth = Math.min(options.baseThicknessMm - 0.8, 2.2);
      const entry = cylinder(4.0, keyholeDepth + 0.4, 0, -3, -0.4, 28);
      const slot = box(4.5, 9, keyholeDepth + 0.4, 0, 1.5, -0.4);
      backingGeom = booleanMesh(backingGeom, entry, 'subtract');
      backingGeom = booleanMesh(backingGeom, slot, 'subtract');
    }
  }

  const artworkParts: BuiltSvgPart[] = [];

  if (options.mode === 'flush_inlay') {
    const inlayGeomsToSubtract: THREE.BufferGeometry[] = [];
    visiblePairs.forEach((pair, idx) => {
      const geom = buildLayerGeometry(pair.layer, targetW, options.inlayDepthMm, 0, true);
      if (!geom) return;
      inlayGeomsToSubtract.push(geom.clone());
      artworkParts.push({
        name: `inlay_${idx + 1}_${pair.config.filamentHex.replace('#', '')}`,
        geometry: geom,
        material: idx + 1,
        colorHex: pair.config.filamentHex,
      });
    });

    for (const sub of inlayGeomsToSubtract) {
      // Overshoot slightly below Z=0 so bottom CSG cut is clean and non-coplanar
      sub.translate(0, 0, -0.05);
      backingGeom = booleanMesh(backingGeom, sub, 'subtract');
    }
  } else {
    visiblePairs.forEach((pair, idx) => {
      if (pair.config.relief === 'debossed') {
        const recessDepth = Math.min(0.8, options.baseThicknessMm * 0.35);
        const cutter = buildLayerGeometry(
          pair.layer,
          targetW,
          recessDepth + 0.2,
          options.baseThicknessMm - recessDepth,
          false
        );
        if (cutter) {
          backingGeom = booleanMesh(backingGeom, cutter, 'subtract');
        }
        return;
      }

      const h =
        pair.config.relief === 'flush'
          ? Math.min(0.8, options.baseThicknessMm * 0.35)
          : Math.max(0.4, Math.min(15, pair.config.heightMm));
      const zStart =
        pair.config.relief === 'flush'
          ? options.baseThicknessMm - h
          : options.baseThicknessMm;

      if (pair.config.relief === 'flush') {
        const recess = buildLayerGeometry(pair.layer, targetW, h + 0.2, zStart, false);
        if (recess) backingGeom = booleanMesh(backingGeom, recess, 'subtract');
      }

      const geom = buildLayerGeometry(pair.layer, targetW, h, zStart, false);
      if (geom) {
        artworkParts.push({
          name: `layer_${idx + 1}_${pair.config.filamentHex.replace('#', '')}`,
          geometry: geom,
          material: idx + 1,
          colorHex: pair.config.filamentHex,
        });
      }
    });
  }

  parts.push({
    name: 'backing_plate',
    geometry: backingGeom,
    material: 0,
    colorHex: options.baseColorHex,
  });
  parts.push(...artworkParts);

  return { parts };
}

export function calculateSvg3dMetrics(
  extracted: ExtractedSvgData,
  options: SvgTo3dOptions,
  parts: readonly BuiltSvgPart[]
): SvgTo3dMetrics {
  const m = measureMeshes(parts);
  const distinctColors = new Set(parts.map((p) => p.colorHex.toUpperCase()));
  const minFeatureMm = extracted.minFeatureRatio * options.targetWidthMm;
  const thinFeatureWarning = minFeatureMm < options.nozzleDiameterMm * 1.1;

  return {
    widthMm: Number(m.widthMm.toFixed(1)),
    depthMm: Number(m.depthMm.toFixed(1)),
    heightMm: Number(m.heightMm.toFixed(2)),
    activeColorCount: distinctColors.size,
    layerSwapCount: Math.max(0, distinctColors.size - 1),
    triangleCount: m.triangleCount,
    estimatedWeightG: Number(m.estimatedWeightG.toFixed(1)),
    estimatedPrintTimeHours: Number(Math.max(0.1, m.estimatedPrintTimeHours).toFixed(2)),
    thinFeatureWarning,
    hasTextElementsWarning: extracted.hasTextElementsWarning,
  };
}

export function exportSvgToBinaryStl(parts: readonly BuiltSvgPart[]): ArrayBuffer {
  return exportMeshStl(parts);
}

export async function exportSvgTo3mf(
  options: SvgTo3dOptions,
  parts: readonly BuiltSvgPart[]
): Promise<Blob> {
  const paletteMap = new Map<string, number>();
  const colors: { name: string; hex: string }[] = [];

  const remapped = parts.map((p) => {
    const hex = p.colorHex.toUpperCase();
    let idx = paletteMap.get(hex);
    if (idx === undefined) {
      idx = colors.length;
      paletteMap.set(hex, idx);
      colors.push({ name: `Filament ${hex}`, hex });
    }
    return {
      name: p.name,
      geometry: p.geometry,
      material: idx,
    };
  });

  return write3mf(`PrivKnife SVG 3D (${options.mode})`, remapped, colors, 4);
}
