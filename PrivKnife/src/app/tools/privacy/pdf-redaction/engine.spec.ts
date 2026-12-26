import { degrees, PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  flattenPdfPages,
  loadPdfForRedaction,
  renderPagePreview,
  sanitizePdf,
} from './engine';
import { createSensitiveTestPdfBuffer } from './test-fixtures';

describe('RedactionEngine (Seam 1: Pure PDF Redaction Burning & Sanitization)', () => {
  it('should load and inspect sensitive PDF extracting dimensions and page info', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const doc = await loadPdfForRedaction(buffer, 'w2-form.pdf');

    expect(doc.name).toBe('w2-form.pdf');
    expect(doc.pageCount).toBe(1);
    expect(doc.pages).toHaveLength(1);
    expect(doc.pages[0].width).toBe(600);
    expect(doc.pages[0].height).toBe(800);
  });

  it('rejects an empty PDF buffer with a friendly error', async () => {
    await expect(loadPdfForRedaction(new ArrayBuffer(0), 'empty.pdf')).rejects.toThrow(
      'The selected PDF file is empty.'
    );
  });

  it('rejects corrupt non-PDF bytes with a friendly error', async () => {
    const bad = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer;
    await expect(loadPdfForRedaction(bad, 'corrupt.pdf')).rejects.toThrow(
      'The selected file is not a valid or supported PDF document.'
    );
  });

  it('rejects a PDF document containing zero pages', async () => {
    const emptyDoc = await PDFDocument.create();
    const bytes = await emptyDoc.save({ useObjectStreams: false, addDefaultPage: false });
    await expect(
      loadPdfForRedaction(bytes.buffer as ArrayBuffer, 'zero-pages.pdf')
    ).rejects.toThrow('This PDF document contains no pages.');
  });

  it('extracts rotated and cropped dimensions accurately for multi-page PDFs', async () => {
    const pdf = await PDFDocument.create();
    const rotated = pdf.addPage([612, 792]);
    rotated.setRotation(degrees(90));
    const cropped = pdf.addPage([600, 800]);
    cropped.setCropBox(50, 50, 500, 700);
    const bytes = await pdf.save();

    const doc = await loadPdfForRedaction(bytes.buffer as ArrayBuffer, 'multi.pdf');
    expect(doc.pageCount).toBe(2);
    expect(doc.pages[0].width).toBe(792);
    expect(doc.pages[0].height).toBe(612);
    expect(doc.pages[1].width).toBe(500);
    expect(doc.pages[1].height).toBe(700);
  });

  it('rejects a sanitized export when raster rendering fails', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    await expect(
      flattenPdfPages(buffer, [
        {
          pageIndex: 0,
          boxes: [{ id: 'full', x: 0, y: 0, width: 600, height: 800, color: 'black' }],
        },
      ])
    ).rejects.toThrow();
  });

  it('rejects attempts to export overlay-only redactions', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    await expect(sanitizePdf(buffer, [], { flattenRaster: false })).rejects.toThrow();
  });

  it('should safely execute renderPagePreview returning undefined or data URL in headless environment', async () => {
    const buffer = await createSensitiveTestPdfBuffer();
    const preview = await renderPagePreview(buffer, 0, 300);
    expect(preview === undefined || preview.url.startsWith('data:image/png')).toBe(true);
  });
});
