import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import JSZip from 'jszip';
import { extractSvgColorLayers, sanitizeSvgInput } from './svg-parse';
import {
  buildDefaultLayerConfigs,
  calculateSvg3dMetrics,
  exportSvgTo3mf,
  exportSvgToBinaryStl,
  generateSvg3dParts,
  validateSvgTo3dOptions,
} from './engine';
import {
  ADVERSARIAL_XSS_SVG,
  FLUSH_INLAY_VALID_OPTIONS,
  KEYCHAIN_VALID_OPTIONS,
  MAGNET_INVALID_DEPTH_OPTIONS,
  STARTER_SVG_PRESETS,
  TEXT_WARNING_SVG,
} from './test-fixtures';

function assertFiniteGeometry(geom: THREE.BufferGeometry): void {
  const pos = geom.getAttribute('position');
  expect(pos).toBeDefined();
  expect(pos.count).toBeGreaterThan(0);
  for (let i = 0; i < pos.count; i++) {
    expect(Number.isFinite(pos.getX(i))).toBe(true);
    expect(Number.isFinite(pos.getY(i))).toBe(true);
    expect(Number.isFinite(pos.getZ(i))).toBe(true);
  }
}

describe('SVG to 3D Extruder Engine (Spec 158 — Seam 1A & 1B)', () => {
  it('sanitizes adversarial XSS/SSRF SVG markup while preserving valid vector paths', () => {
    const clean = sanitizeSvgInput(ADVERSARIAL_XSS_SVG);
    expect(clean.toLowerCase()).not.toContain('<script');
    expect(clean.toLowerCase()).not.toContain('foreignobject');
    expect(clean.toLowerCase()).not.toContain('onload');
    expect(clean.toLowerCase()).not.toContain('https://evil.test');
    expect(clean).toContain('<rect');

    const extracted = extractSvgColorLayers(clean, 12);
    expect(extracted.layers.length).toBe(1);
    expect(extracted.layers[0].sourceHex).toBe('#16A34A');
  });

  it('detects raw <text> elements and clusters starter SVG colors cleanly', () => {
    const cleanText = sanitizeSvgInput(TEXT_WARNING_SVG);
    const textExtracted = extractSvgColorLayers(cleanText, 12);
    expect(textExtracted.hasTextElementsWarning).toBe(true);

    const shieldSvg = sanitizeSvgInput(STARTER_SVG_PRESETS[0].svg);
    const shieldExtracted = extractSvgColorLayers(shieldSvg, 12);
    expect(shieldExtracted.hasTextElementsWarning).toBe(false);
    expect(shieldExtracted.layers.length).toBe(3);
  });

  it('rejects magnet pocket configurations where baseThicknessMm is too thin', () => {
    expect(validateSvgTo3dOptions(KEYCHAIN_VALID_OPTIONS).valid).toBe(true);
    expect(validateSvgTo3dOptions(MAGNET_INVALID_DEPTH_OPTIONS)).toEqual({
      valid: false,
      error: 'magnetDepthExceedsBase',
    });
  });

  it('generates multi-color keychain with backing plate + 3 color objects and exports .3mf/.stl', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const storageSpy = vi.spyOn(Storage.prototype, 'setItem');

    const clean = sanitizeSvgInput(STARTER_SVG_PRESETS[0].svg);
    const extracted = extractSvgColorLayers(clean, 12);
    const layers = buildDefaultLayerConfigs(extracted, 'keychain');
    const options = { ...KEYCHAIN_VALID_OPTIONS, layers };

    const built = generateSvg3dParts(extracted, options);
    expect(built.parts.length).toBe(4); // 1 backing plate + 3 color layers
    built.parts.forEach((p) => {
      assertFiniteGeometry(p.geometry);
      p.geometry.computeBoundingBox();
      expect(p.geometry.boundingBox!.min.z).toBeGreaterThanOrEqual(-0.01);
    });

    const metrics = calculateSvg3dMetrics(extracted, options, built.parts);
    expect(metrics.activeColorCount).toBe(4);
    expect(metrics.heightMm).toBeGreaterThan(options.baseThicknessMm);

    const mfBlob = await exportSvgTo3mf(options, built.parts);
    const mfZip = await JSZip.loadAsync(await mfBlob.arrayBuffer());
    const xml = await mfZip.file('3D/3dmodel.model')!.async('string');
    expect((xml.match(/<object /g) ?? []).length).toBe(4);

    const stlBuf = exportSvgToBinaryStl(built.parts);
    const tris = new DataView(stlBuf).getUint32(80, true);
    expect(stlBuf.byteLength).toBe(84 + tris * 50);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    storageSpy.mockRestore();

    built.parts.forEach((p) => p.geometry.dispose());
  });

  it('builds flush_inlay coaster seated strictly at Z = 0 with total height === baseThicknessMm', () => {
    const clean = sanitizeSvgInput(STARTER_SVG_PRESETS[1].svg);
    const extracted = extractSvgColorLayers(clean, 12);
    const layers = buildDefaultLayerConfigs(extracted, 'flush_inlay');
    const options = { ...FLUSH_INLAY_VALID_OPTIONS, layers };

    const built = generateSvg3dParts(extracted, options);
    const metrics = calculateSvg3dMetrics(extracted, options, built.parts);
    expect(metrics.heightMm).toBeCloseTo(options.baseThicknessMm, 2);

    // Every inlay artwork part starts at Z = 0 and ends at inlayDepthMm
    const artworkParts = built.parts.filter((p) => p.name !== 'backing_plate');
    expect(artworkParts.length).toBeGreaterThan(0);
    for (const part of artworkParts) {
      part.geometry.computeBoundingBox();
      expect(part.geometry.boundingBox!.min.z).toBeCloseTo(0, 2);
      expect(part.geometry.boundingBox!.max.z).toBeCloseTo(options.inlayDepthMm, 2);
    }

    built.parts.forEach((p) => p.geometry.dispose());
  });

  it('builds magnet_badge with rear magnet pocket and freestanding_logo with base bar', () => {
    const clean = sanitizeSvgInput(STARTER_SVG_PRESETS[2].svg);
    const extracted = extractSvgColorLayers(clean, 12);
    const badgeLayers = buildDefaultLayerConfigs(extracted, 'magnet_badge');
    const badgeOpts = {
      ...KEYCHAIN_VALID_OPTIONS,
      mode: 'magnet_badge' as const,
      backingShape: 'rounded_rect' as const,
      mountType: 'magnet_dual' as const,
      magnetDiameterMm: 8,
      magnetThicknessMm: 2,
      baseThicknessMm: 3.5,
      layers: badgeLayers,
    };
    const badgeBuilt = generateSvg3dParts(extracted, badgeOpts);
    badgeBuilt.parts.forEach((p) => assertFiniteGeometry(p.geometry));
    badgeBuilt.parts.forEach((p) => p.geometry.dispose());

    const freeLayers = buildDefaultLayerConfigs(extracted, 'freestanding_logo');
    const freeOpts = {
      ...KEYCHAIN_VALID_OPTIONS,
      mode: 'freestanding_logo' as const,
      includeBaseBar: true,
      layers: freeLayers,
    };
    const freeBuilt = generateSvg3dParts(extracted, freeOpts);
    expect(freeBuilt.parts.some((p) => p.name === 'base_bar')).toBe(true);
    freeBuilt.parts.forEach((p) => assertFiniteGeometry(p.geometry));
    freeBuilt.parts.forEach((p) => p.geometry.dispose());
  });
});
