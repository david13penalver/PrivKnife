import JSZip from 'jszip';
import { degrees, PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { DocumentPage, LoadedPdfDocument, RotationAngle, SplitPdfResult } from './types';

// A DOM can also exist under Node when tests run in jsdom.
const runtime = globalThis as typeof globalThis & {
  process?: { versions?: { node?: string } };
};
if (typeof window !== 'undefined' && !runtime.process?.versions?.node) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

/**
 * Load and inspect an uploaded PDF document.
 */
export async function loadPdfDocument(
  buffer: ArrayBuffer,
  fileName: string
): Promise<LoadedPdfDocument> {
  const docId = `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pageCount = pdfDoc.getPageCount();

  const pages: DocumentPage[] = [];
  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    const existingRotation = (((page.getRotation().angle % 360) + 360) % 360) as RotationAngle;

    pages.push({
      id: `${docId}-page-${i}`,
      documentId: docId,
      documentName: fileName,
      pageIndex: i,
      displayPageNumber: i + 1,
      rotation: existingRotation,
      width,
      height,
      selected: false,
    });
  }

  return {
    id: docId,
    name: fileName,
    size: buffer.byteLength,
    pageCount,
    buffer,
    pages,
  };
}

/**
 * Render thumbnails in page order using one PDF.js loading task per document.
 */
export async function* renderPageThumbnails(
  buffer: ArrayBuffer,
  pageIndices: readonly number[],
  targetWidth = 160
): AsyncGenerator<{ pageIndex: number; url: string }> {
  if (typeof document === 'undefined') {
    return;
  }

  // PDF.js transfers its input to the renderer. Merge and split still need the original bytes.
  const pdfWorker = new pdfjsLib.PDFWorker();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer.slice(0)),
    worker: pdfWorker,
    useWorkerFetch: false,
    useSystemFonts: true,
  });
  let canvas: HTMLCanvasElement | null = null;
  try {
    const pdfDoc = await loadingTask.promise;
    canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    for (const pageIndex of pageIndices) {
      if (pageIndex < 0 || pageIndex >= pdfDoc.numPages) continue;
      const page = await pdfDoc.getPage(pageIndex + 1);
      const unscaledViewport = page.getViewport({ scale: 1 });
      const scale = targetWidth / (unscaledViewport.width || targetWidth);
      const viewport = page.getViewport({ scale });
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      page.cleanup();
      yield { pageIndex, url: canvas.toDataURL('image/webp', 0.8) };
    }
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    try {
      await loadingTask.destroy();
    } catch {
      // Ignore teardown errors
    }
    try {
      if (typeof pdfWorker?.destroy === 'function') pdfWorker.destroy();
    } catch {
      // Ignore teardown errors
    }
  }
}

/**
 * Rotate a single document page clockwise by 90 degrees.
 */
export function rotatePage(page: DocumentPage): DocumentPage {
  const nextRotation = ((page.rotation + 90) % 360) as RotationAngle;
  return {
    ...page,
    rotation: nextRotation,
  };
}

/**
 * Rotate an array of document pages clockwise by 90 degrees.
 */
export function rotateAllPages(pages: DocumentPage[]): DocumentPage[] {
  return pages.map(rotatePage);
}

/**
 * Compile and assemble pages from multiple source PDF buffers into a single unified PDF.
 */
export async function assemblePdf(
  pages: DocumentPage[],
  sourceDocuments: Map<string, ArrayBuffer>
): Promise<Uint8Array> {
  const mergedPdf = await PDFDocument.create();

  // Cache only referenced PDFDocument instances to avoid redundant parsing
  const usedDocIds = new Set(pages.map((p) => p.documentId));
  const loadedDocs = new Map<string, PDFDocument>();
  for (const [docId, buffer] of sourceDocuments.entries()) {
    if (!usedDocIds.has(docId)) continue;
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    loadedDocs.set(docId, doc);
  }

  for (const pageItem of pages) {
    const sourceDoc = loadedDocs.get(pageItem.documentId);
    if (!sourceDoc) {
      continue;
    }

    const [copiedPage] = await mergedPdf.copyPages(sourceDoc, [pageItem.pageIndex]);
    copiedPage.setRotation(degrees(pageItem.rotation));
    mergedPdf.addPage(copiedPage);
  }

  return mergedPdf.save();
}

/**
 * Split document pages into individual single-page PDF files.
 */
export async function splitPdfIntoSinglePages(
  pages: DocumentPage[],
  sourceDocuments: Map<string, ArrayBuffer>
): Promise<SplitPdfResult[]> {
  const results: SplitPdfResult[] = [];
  const usedDocIds = new Set(pages.map((p) => p.documentId));
  const loadedDocs = new Map<string, PDFDocument>();

  for (const [docId, buffer] of sourceDocuments.entries()) {
    if (!usedDocIds.has(docId)) continue;
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    loadedDocs.set(docId, doc);
  }

  for (const pageItem of pages) {
    const sourceDoc = loadedDocs.get(pageItem.documentId);
    if (!sourceDoc) {
      continue;
    }

    const singleDoc = await PDFDocument.create();
    const [copiedPage] = await singleDoc.copyPages(sourceDoc, [pageItem.pageIndex]);
    copiedPage.setRotation(degrees(pageItem.rotation));
    singleDoc.addPage(copiedPage);
    const bytes = await singleDoc.save();

    const baseName = pageItem.documentName.replace(/\.pdf$/i, '');
    results.push({
      fileName: `${baseName}-p${pageItem.displayPageNumber}.pdf`,
      bytes,
      pageCount: 1,
    });
  }

  return results;
}

/**
 * Bundle multiple split PDF documents into a single .zip archive.
 */
export async function createSplitZip(splitResults: SplitPdfResult[]): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();
  for (const item of splitResults) {
    const count = (usedNames.get(item.fileName) ?? 0) + 1;
    usedNames.set(item.fileName, count);
    const entryName =
      count === 1
        ? item.fileName
        : item.fileName.replace(/(\.pdf)$/i, `-${count}$1`);
    zip.file(entryName, item.bytes);
  }
  return zip.generateAsync({ type: 'blob' });
}
