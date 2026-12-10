import DOMPurify from 'dompurify';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { ExtractedSvgContour, ExtractedSvgData, ExtractedSvgLayer } from './types';

export const MAX_SVG_BYTES = 5 * 1024 * 1024;
export const MAX_SVG_LAYERS = 8;

export function sanitizeSvgInput(rawSvg: string): string {
  const trimmed = (rawSvg ?? '').trim();
  if (!trimmed) {
    throw new Error('emptySvg');
  }
  if (new Blob([trimmed]).size > MAX_SVG_BYTES) {
    throw new Error('svgTooLarge');
  }

  const sanitized = DOMPurify.sanitize(trimmed, {
    USE_PROFILES: { svg: true, svgFilters: false },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'link'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus'],
  });

  // Strip any remaining remote href / xlink:href attributes so SVG stays strictly offline
  const offlineClean = sanitized.replace(
    /\s(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|javascript:)[^"']*["']/gi,
    ''
  );

  if (!/<svg\b/i.test(offlineClean)) {
    throw new Error('invalidSvg');
  }
  return offlineClean;
}

function normalizeColorHex(color: THREE.Color): string {
  return `#${color.getHexString().toUpperCase()}`;
}

function colorDistance(hexA: string, hexB: string): number {
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  const dr = (cA.r - cB.r) * 255;
  const dg = (cA.g - cB.g) * 255;
  const db = (cA.b - cB.b) * 255;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function shapeToContour(shape: THREE.Shape): ExtractedSvgContour | null {
  const pts = shape.getPoints(16);
  if (pts.length < 3) return null;
  const outer: [number, number][] = pts.map((p) => [p.x, p.y]);
  const holes: [number, number][][] = [];
  for (const hole of shape.holes) {
    const hPts = hole.getPoints(12);
    if (hPts.length >= 3) {
      holes.push(hPts.map((p) => [p.x, p.y]));
    }
  }
  return { outer, holes };
}

export function extractSvgColorLayers(
  sanitizedSvg: string,
  mergeThreshold = 12
): ExtractedSvgData {
  const hasTextElementsWarning = /<text\b/i.test(sanitizedSvg);
  const loader = new SVGLoader();
  const parsed = loader.parse(sanitizedSvg);

  const rawGroups: { hex: string; contours: ExtractedSvgContour[] }[] = [];

  for (const path of parsed.paths) {
    const style = (path.userData?.['style'] ?? {}) as Record<string, unknown>;
    const fill = style['fill'];
    const fillOpacity = Number(style['fillOpacity'] ?? 1);
    const stroke = style['stroke'];
    const strokeWidth = Number(style['strokeWidth'] ?? 1);

    if (fill !== 'none' && fillOpacity > 0) {
      const shapes = path.toShapes();
      const contours = shapes
        .map(shapeToContour)
        .filter((c): c is ExtractedSvgContour => c !== null);
      if (contours.length > 0) {
        rawGroups.push({ hex: normalizeColorHex(path.color), contours });
      }
    } else if (stroke && stroke !== 'none' && strokeWidth > 0) {
      const strokeColor = new THREE.Color(String(stroke));
      const strokeStyle = SVGLoader.getStrokeStyle(
        strokeWidth,
        String(stroke),
        String(style['strokeLineJoin'] ?? 'miter'),
        String(style['strokeLineCap'] ?? 'butt'),
        Number(style['strokeMiterLimit'] ?? 4)
      );
      const strokeContours: ExtractedSvgContour[] = [];
      for (const subPath of path.subPaths) {
        const pts = subPath.getPoints(16);
        if (pts.length < 2) continue;
        const geom = SVGLoader.pointsToStroke(pts, strokeStyle);
        if (!geom) continue;
        const pos = geom.getAttribute('position');
        if (pos && pos.count >= 3) {
          // Sample outer vertices from triangles as bounding polygon strips if needed; convert via edges
          for (let i = 0; i < pos.count; i += 3) {
            strokeContours.push({
              outer: [
                [pos.getX(i), pos.getY(i)],
                [pos.getX(i + 1), pos.getY(i + 1)],
                [pos.getX(i + 2), pos.getY(i + 2)],
              ],
              holes: [],
            });
          }
        }
        geom.dispose();
      }
      if (strokeContours.length > 0) {
        rawGroups.push({ hex: normalizeColorHex(strokeColor), contours: strokeContours });
      }
    }
  }

  if (rawGroups.length === 0) {
    throw new Error('emptySvgGeometry');
  }

  // Compute global bounds (SVG Y-down -> flip Y)
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const g of rawGroups) {
    for (const c of g.contours) {
      for (const [px, py] of c.outer) {
        const fy = -py;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (fy < minY) minY = fy;
        if (fy > maxY) maxY = fy;
      }
    }
  }

  const rawW = Math.max(1e-4, maxX - minX);
  const rawH = Math.max(1e-4, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const normScale = 1 / rawW;
  const aspectRatio = rawH / rawW;

  // Cluster colors within mergeThreshold up to MAX_SVG_LAYERS
  const clustered: { hex: string; contours: ExtractedSvgContour[]; minSpanRatio: number }[] = [];

  for (const g of rawGroups) {
    const transformed = g.contours.map((c) => {
      let cMinX = Infinity;
      let cMaxX = -Infinity;
      let cMinY = Infinity;
      let cMaxY = -Infinity;
      const outer: [number, number][] = c.outer.map(([px, py]) => {
        const nx = (px - cx) * normScale;
        const ny = (-py - cy) * normScale;
        if (nx < cMinX) cMinX = nx;
        if (nx > cMaxX) cMaxX = nx;
        if (ny < cMinY) cMinY = ny;
        if (ny > cMaxY) cMaxY = ny;
        return [nx, ny];
      });
      const holes: [number, number][][] = c.holes.map((h) =>
        h.map(([hx, hy]) => [(hx - cx) * normScale, (-hy - cy) * normScale])
      );
      const span = Math.min(cMaxX - cMinX, cMaxY - cMinY);
      return { contour: { outer, holes }, span };
    });

    const minGroupSpan = Math.min(...transformed.map((t) => t.span));

    const match = clustered.find((existing) => colorDistance(existing.hex, g.hex) <= mergeThreshold);
    if (match) {
      match.contours.push(...transformed.map((t) => t.contour));
      match.minSpanRatio = Math.min(match.minSpanRatio, minGroupSpan);
    } else if (clustered.length < MAX_SVG_LAYERS) {
      clustered.push({
        hex: g.hex,
        contours: transformed.map((t) => t.contour),
        minSpanRatio: minGroupSpan,
      });
    } else {
      // Fold excess colors into nearest existing cluster
      let best = clustered[0];
      let bestDist = colorDistance(best.hex, g.hex);
      for (let i = 1; i < clustered.length; i++) {
        const d = colorDistance(clustered[i].hex, g.hex);
        if (d < bestDist) {
          best = clustered[i];
          bestDist = d;
        }
      }
      best.contours.push(...transformed.map((t) => t.contour));
      best.minSpanRatio = Math.min(best.minSpanRatio, minGroupSpan);
    }
  }

  const layers: ExtractedSvgLayer[] = clustered.map((c, idx) => ({
    id: `layer_${idx + 1}`,
    sourceHex: c.hex,
    contours: c.contours,
    minSpanRatio: c.minSpanRatio,
  }));

  const minFeatureRatio = Math.min(...layers.map((l) => l.minSpanRatio));
  return {
    aspectRatio,
    minFeatureRatio,
    hasTextElementsWarning,
    layers,
  };
}
