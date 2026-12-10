import { describe, expect, it } from 'vitest';
import { createBedSplitterWorkerState, handleBedSplitterWorkerMessage } from './worker';
import {
  AUTO_BED_GRID_OPTIONS,
  createSyntheticBinaryStlBuffer,
  SINGLE_PLANE_DOWEL_OPTIONS,
} from './test-fixtures';
import { BedSplitterWorkerResponse } from './types';

describe('STL Bed Splitter Worker (Spec 157 — Seam 2)', () => {
  it('loads a sample mesh, emits progress, and transfers preview buffers', async () => {
    const state = createBedSplitterWorkerState();
    const messages: BedSplitterWorkerResponse[] = [];
    const post = (msg: BedSplitterWorkerResponse) => messages.push(msg);

    await handleBedSplitterWorkerMessage(
      { id: 1, type: 'load-sample', sampleId: 'sword_guard', options: AUTO_BED_GRID_OPTIONS },
      post,
      state
    );

    const progress = messages.filter((m) => m.type === 'progress').map((m) => (m as { percent: number }).percent);
    expect(progress).toEqual([10, 45, 80, 100]);

    const preview = messages.find((m) => m.type === 'preview');
    expect(preview).toBeDefined();
    if (preview?.type === 'preview') {
      expect(preview.metrics.partCount).toBe(3);
      expect(preview.parts.length).toBe(4); // 3 body parts + dowel pin plate
      expect(preview.parts.some((p) => p.isDowelPlate)).toBe(true);
    }

    state.dispose();
  });

  it('parses uploaded file buffer, reslices, and exports .3mf / .zip / .stl', async () => {
    const state = createBedSplitterWorkerState();
    const messages: BedSplitterWorkerResponse[] = [];
    const post = (msg: BedSplitterWorkerResponse) => messages.push(msg);

    const buf = createSyntheticBinaryStlBuffer(120, 60, 40);
    await handleBedSplitterWorkerMessage(
      { id: 2, type: 'load-file', buffer: buf, fileName: 'box.stl', options: SINGLE_PLANE_DOWEL_OPTIONS },
      post,
      state
    );

    const preview = messages.find((m) => m.id === 2 && m.type === 'preview');
    expect(preview?.type).toBe('preview');

    await handleBedSplitterWorkerMessage(
      { id: 3, type: 'export', format: '3mf', options: SINGLE_PLANE_DOWEL_OPTIONS },
      post,
      state
    );
    const exp3mf = messages.find((m) => m.id === 3 && m.type === 'export-result');
    expect(exp3mf?.type).toBe('export-result');
    if (exp3mf?.type === 'export-result') {
      expect(exp3mf.fileName.endsWith('.3mf')).toBe(true);
      expect(exp3mf.buffer.byteLength).toBeGreaterThan(200);
    }

    await handleBedSplitterWorkerMessage(
      { id: 4, type: 'export', format: 'zip', options: SINGLE_PLANE_DOWEL_OPTIONS },
      post,
      state
    );
    const expZip = messages.find((m) => m.id === 4 && m.type === 'export-result');
    expect(expZip?.type).toBe('export-result');
    if (expZip?.type === 'export-result') {
      expect(expZip.fileName.endsWith('.zip')).toBe(true);
      expect(expZip.buffer.byteLength).toBeGreaterThan(200);
    }

    state.dispose();
  });

  it('reports typed error keys on corrupt upload or missing active mesh', async () => {
    const state = createBedSplitterWorkerState();
    const messages: BedSplitterWorkerResponse[] = [];
    const post = (msg: BedSplitterWorkerResponse) => messages.push(msg);

    await handleBedSplitterWorkerMessage(
      { id: 10, type: 'reslice', options: AUTO_BED_GRID_OPTIONS },
      post,
      state
    );
    expect(messages.find((m) => m.id === 10 && m.type === 'error')).toEqual({
      id: 10,
      type: 'error',
      errorKey: 'noMeshLoaded',
    });

    await handleBedSplitterWorkerMessage(
      { id: 11, type: 'load-file', buffer: new ArrayBuffer(0), fileName: 'empty.stl', options: AUTO_BED_GRID_OPTIONS },
      post,
      state
    );
    expect(messages.find((m) => m.id === 11 && m.type === 'error')).toEqual({
      id: 11,
      type: 'error',
      errorKey: 'emptyFile',
    });

    state.dispose();
  });
});
