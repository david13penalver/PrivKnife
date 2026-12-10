import * as THREE from 'three';
import JSZip from 'jszip';
import { writeBinaryStl } from '../shared/mesh-export';
import { BedSplitterOptions, DEFAULT_BED_SPLITTER_OPTIONS, SampleMeshId } from './types';

export interface SampleMeshPreset {
  id: SampleMeshId;
  i18nKey: string;
  dimensionsLabel: string;
}

export const SAMPLE_MESH_PRESETS: readonly SampleMeshPreset[] = [
  { id: 'sword_guard', i18nKey: 'sampleSwordGuard', dimensionsLabel: '360×120×35 mm' },
  { id: 'large_tray', i18nKey: 'sampleLargeTray', dimensionsLabel: '310×240×55 mm' },
  { id: 'tall_column', i18nKey: 'sampleTallColumn', dimensionsLabel: '95×95×320 mm' },
];

export const AUTO_BED_GRID_OPTIONS: BedSplitterOptions = {
  ...DEFAULT_BED_SPLITTER_OPTIONS,
  mode: 'auto_bed_grid',
  bedWidthMm: 180,
  bedDepthMm: 180,
  bedHeightMm: 180,
  bedMarginMm: 10,
  connectorType: 'dowels',
  dowelCountPerSeam: 2,
  clearanceMm: 0.25,
};

export const SINGLE_PLANE_DOWEL_OPTIONS: BedSplitterOptions = {
  ...DEFAULT_BED_SPLITTER_OPTIONS,
  mode: 'single_plane',
  cutAxis: 'x',
  cutPositionRatio: 0.5,
  connectorType: 'dowels',
  dowelProfile: 'octagonal',
  dowelDiameterMm: 6,
  dowelDepthMm: 8,
  dowelCountPerSeam: 2,
  clearanceMm: 0.25,
};

export const DOVETAIL_OPTIONS: BedSplitterOptions = {
  ...DEFAULT_BED_SPLITTER_OPTIONS,
  mode: 'single_plane',
  cutAxis: 'x',
  cutPositionRatio: 0.5,
  connectorType: 'dovetail',
  dovetailWidthMm: 14,
  dovetailDepthMm: 8,
  clearanceMm: 0.25,
};

export const INVALID_CLEARANCE_OPTIONS: BedSplitterOptions = {
  ...DEFAULT_BED_SPLITTER_OPTIONS,
  clearanceMm: 1.5,
};

export const INVALID_BED_MARGIN_OPTIONS: BedSplitterOptions = {
  ...DEFAULT_BED_SPLITTER_OPTIONS,
  bedWidthMm: 120,
  bedMarginMm: 60,
};

export function createSyntheticBinaryStlBuffer(w = 40, d = 30, h = 20): ArrayBuffer {
  const geom = new THREE.BoxGeometry(w, d, h).translate(0, 0, h / 2);
  try {
    return writeBinaryStl(geom, 'Synthetic Box Binary STL');
  } finally {
    geom.dispose();
  }
}

export function createSyntheticAsciiStlBuffer(w = 40, d = 30, h = 20): ArrayBuffer {
  const geom = new THREE.BoxGeometry(w, d, h).translate(0, 0, h / 2);
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
  const pos = nonIndexed.getAttribute('position');
  const lines: string[] = ['solid synthetic_box'];
  for (let i = 0; i < pos.count; i += 3) {
    lines.push('  facet normal 0 0 1');
    lines.push('    outer loop');
    for (let k = 0; k < 3; k++) {
      lines.push(`      vertex ${pos.getX(i + k)} ${pos.getY(i + k)} ${pos.getZ(i + k)}`);
    }
    lines.push('    endloop');
    lines.push('  endfacet');
  }
  lines.push('endsolid synthetic_box');
  if (nonIndexed !== geom) nonIndexed.dispose();
  geom.dispose();
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

export function createSyntheticObjBuffer(w = 50, d = 25, h = 15): ArrayBuffer {
  const hw = w / 2;
  const hd = d / 2;
  const obj = [
    '# Synthetic Box OBJ',
    `v ${-hw} ${-hd} 0`,
    `v ${hw} ${-hd} 0`,
    `v ${hw} ${hd} 0`,
    `v ${-hw} ${hd} 0`,
    `v ${-hw} ${-hd} ${h}`,
    `v ${hw} ${-hd} ${h}`,
    `v ${hw} ${hd} ${h}`,
    `v ${-hw} ${hd} ${h}`,
    'f 1 3 2',
    'f 1 4 3',
    'f 5 6 7',
    'f 5 7 8',
    'f 1 2 6',
    'f 1 6 5',
    'f 2 3 7',
    'f 2 7 6',
    'f 3 4 8',
    'f 3 8 7',
    'f 4 1 5',
    'f 4 5 8',
  ].join('\n');
  return new TextEncoder().encode(obj).buffer;
}

export async function createSynthetic3mfBuffer(w = 60, d = 40, h = 20): Promise<ArrayBuffer> {
  const hw = w / 2;
  const hd = d / 2;
  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <resources>
    <object id="2" type="model">
      <mesh>
        <vertices>
          <vertex x="${-hw}" y="${-hd}" z="0" />
          <vertex x="${hw}" y="${-hd}" z="0" />
          <vertex x="${hw}" y="${hd}" z="0" />
          <vertex x="${-hw}" y="${hd}" z="0" />
          <vertex x="${-hw}" y="${-hd}" z="${h}" />
          <vertex x="${hw}" y="${-hd}" z="${h}" />
          <vertex x="${hw}" y="${hd}" z="${h}" />
          <vertex x="${-hw}" y="${hd}" z="${h}" />
        </vertices>
        <triangles>
          <triangle v1="0" v2="2" v3="1" />
          <triangle v1="0" v2="3" v3="2" />
          <triangle v1="4" v2="5" v3="6" />
          <triangle v1="4" v2="6" v3="7" />
          <triangle v1="0" v2="1" v3="5" />
          <triangle v1="0" v2="5" v3="4" />
          <triangle v1="1" v2="2" v3="6" />
          <triangle v1="1" v2="6" v3="5" />
          <triangle v1="2" v2="3" v3="7" />
          <triangle v1="2" v2="7" v3="6" />
          <triangle v1="3" v2="0" v3="4" />
          <triangle v1="3" v2="4" v3="7" />
        </triangles>
      </mesh>
    </object>
  </resources>
  <build>
    <item objectid="2" />
  </build>
</model>`;
  const zip = new JSZip();
  zip.file('3D/3dmodel.model', modelXml);
  const blob = await zip.generateAsync({ type: 'blob' });
  return blob.arrayBuffer();
}
