import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { openOffscreenPdf } from '../../../core/pdf/offscreen-pdf';
import {
  PageRedaction,
  RedactionDocument,
  RedactionPageInfo,
  RedactionPreviewResult,
  RedactionProgressEvent,
  SanitizationOptions,
} from './types';

// Configure PDF.js worker in browser environments
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

const MAX_RASTER_PIXELS = 32_000_000;
const MIN_SAFE_SCALE = 0.5;
const MAX_PREVIEW_CACHE_ENTRIES = 6;
const PASSWORD_ERROR_MESSAGE =
  'This PDF is password-protected. Unlock it first before redacting.';
const INVALID_PDF_ERROR_MESSAGE =
  'The selected file is not a valid or supported PDF document.';

function isPasswordError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: string; message?: string };
  return (
    candidate.name === 'PasswordException' ||
    (typeof candidate.message === 'string' && /password/i.test(candidate.message))
  );
}

/**
 * Load and inspect a PDF file for redactions.
 */
export async function loadPdfForRedaction(
  buffer: ArrayBuffer,
  fileName: string
): Promise<RedactionDocument> {
  if (buffer.byteLength === 0) {
    throw new Error('The selected PDF file is empty.');
  }

  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  } catch (error: unknown) {
    if (isPasswordError(error)) {
      throw new Error(PASSWORD_ERROR_MESSAGE);
    }
    throw new Error(INVALID_PDF_ERROR_MESSAGE);
  }

  const pageCount = pdfDoc.getPageCount();
  if (pageCount === 0) {
    throw new Error('This PDF document contains no pages.');
  }

  const docId = `redact-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const pages: RedactionPageInfo[] = [];
  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    const crop = page.getCropBox();
    const rotated = Math.abs(page.getRotation().angle % 180) === 90;
    const width = rotated ? crop.height : crop.width;
    const height = rotated ? crop.width : crop.height;
    pages.push({
      pageIndex: i,
      displayNumber: i + 1,
      width,
      height,
    });
  }

  return {
    id: docId,
    name: fileName,
    pageCount,
    pages,
    buffer,
    isEncrypted: pdfDoc.isEncrypted,
  };
}

/**
 * Reusable PDF.js preview session with bounded LRU object URL cache.
 * Avoids re-parsing the PDF document on every page switch or zoom change.
 */
export class PdfPreviewSession {
  private loadingTask?: ReturnType<typeof pdfjsLib.getDocument>;
  private pdfDocPromise?: Promise<pdfjsLib.PDFDocumentProxy>;
  private readonly cache = new Map<string, RedactionPreviewResult>();
  private destroyed = false;

  constructor(private readonly buffer: ArrayBuffer) {}

  private ensureDocument(): Promise<pdfjsLib.PDFDocumentProxy> {
    if (this.destroyed) {
      return Promise.reject(new Error('Preview session has been destroyed.'));
    }
    if (!this.pdfDocPromise) {
      this.loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(this.buffer.slice(0)),
        useWorkerFetch: false,
        useSystemFonts: true,
      });
      this.pdfDocPromise = this.loadingTask.promise.catch((error: unknown) => {
        this.pdfDocPromise = undefined;
        throw error;
      });
    }
    return this.pdfDocPromise;
  }

  async renderPage(
    pageIndex: number,
    targetWidth = 700
  ): Promise<RedactionPreviewResult | undefined> {
    if (this.destroyed || typeof document === 'undefined') {
      return undefined;
    }

    const bucketWidth = Math.max(400, Math.min(2000, Math.ceil(targetWidth / 200) * 200));
    const cacheKey = `${pageIndex}@${bucketWidth}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      // Refresh LRU order
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return cached;
    }

    let page: pdfjsLib.PDFPageProxy | undefined;
    let canvas: HTMLCanvasElement | undefined;
    try {
      const pdfDoc = await this.ensureDocument();
      if (this.destroyed || pageIndex < 0 || pageIndex >= pdfDoc.numPages) {
        return undefined;
      }

      page = await pdfDoc.getPage(pageIndex + 1);
      const unscaledViewport = page.getViewport({ scale: 1 });
      const scale = bucketWidth / (unscaledViewport.width || bucketWidth);
      const viewport = page.getViewport({ scale });

      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return undefined;
      }

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
        annotationMode: pdfjsLib.AnnotationMode.DISABLE,
        background: '#ffffff',
      }).promise;

      if (this.destroyed) {
        return undefined;
      }

      let result: RedactionPreviewResult | undefined;
      if (typeof canvas.toBlob === 'function' && typeof URL.createObjectURL === 'function') {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas!.toBlob((value) => resolve(value), 'image/png')
        );
        if (this.destroyed) {
          return undefined;
        }
        if (blob) {
          result = {
            url: URL.createObjectURL(blob),
            width: unscaledViewport.width,
            height: unscaledViewport.height,
            isObjectUrl: true,
          };
        }
      }

      if (!result) {
        const url = canvas.toDataURL('image/png');
        if (url.startsWith('data:image/png,') || url.startsWith('data:image/png;')) {
          result = {
            url,
            width: unscaledViewport.width,
            height: unscaledViewport.height,
            isObjectUrl: false,
          };
        }
      }

      if (!result) {
        return undefined;
      }

      if (this.destroyed) {
        if (result.isObjectUrl) URL.revokeObjectURL(result.url);
        return undefined;
      }

      this.cache.set(cacheKey, result);
      this.evictOverflow();
      return result;
    } catch (error: unknown) {
      if (isPasswordError(error)) {
        throw new Error(PASSWORD_ERROR_MESSAGE);
      }
      return undefined;
    } finally {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      page?.cleanup();
    }
  }

  private evictOverflow(): void {
    while (this.cache.size > MAX_PREVIEW_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      const entry = this.cache.get(oldestKey);
      this.cache.delete(oldestKey);
      if (entry?.isObjectUrl) {
        URL.revokeObjectURL(entry.url);
      }
    }
  }

  async destroy(): Promise<void> {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const entry of this.cache.values()) {
      if (entry.isObjectUrl) {
        URL.revokeObjectURL(entry.url);
      }
    }
    this.cache.clear();
    const task = this.loadingTask;
    this.loadingTask = undefined;
    this.pdfDocPromise = undefined;
    if (task) {
      try {
        await task.destroy();
      } catch {
        // Ignore teardown errors from already-destroyed workers
      }
    }
  }
}

/**
 * Render a single PDF page into a visual data URL preview using PDF.js.
 * Returns undefined if canvas 2D rendering is unsupported in the current environment.
 */
export async function renderPagePreview(
  buffer: ArrayBuffer,
  pageIndex: number,
  targetWidth = 600
): Promise<{ url: string; width: number; height: number } | undefined> {
  if (typeof document === 'undefined') {
    return undefined;
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer.slice(0)),
    useWorkerFetch: false,
    useSystemFonts: true,
  });
  let page: pdfjsLib.PDFPageProxy | undefined;
  let canvas: HTMLCanvasElement | undefined;
  try {
    const pdfDoc = await loadingTask.promise;
    if (pageIndex < 0 || pageIndex >= pdfDoc.numPages) {
      return undefined;
    }

    page = await pdfDoc.getPage(pageIndex + 1);
    const unscaledViewport = page.getViewport({ scale: 1 });
    const scale = targetWidth / (unscaledViewport.width || targetWidth);
    const viewport = page.getViewport({ scale });

    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    await page.render({
      canvas,
      canvasContext: ctx,
      viewport,
      annotationMode: pdfjsLib.AnnotationMode.DISABLE,
      background: '#ffffff',
    }).promise;

    const url = canvas.toDataURL('image/png');
    return url.startsWith('data:image/png,') || url.startsWith('data:image/png;')
      ? { url, width: unscaledViewport.width, height: unscaledViewport.height }
      : undefined;
  } catch (error: unknown) {
    if (isPasswordError(error)) {
      throw new Error(PASSWORD_ERROR_MESSAGE);
    }
    return undefined;
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    page?.cleanup();
    await loadingTask.destroy();
  }
}

/**
 * Flatten PDF pages into pure high-density raster imagery with redactions permanently burned in.
 * Eliminates all underlying vector text layers, bookmarks, annotations, and form streams.
 */
export async function flattenPdfPages(
  buffer: ArrayBuffer,
  redactions: PageRedaction[],
  options?: SanitizationOptions,
  onProgress?: (progress: RedactionProgressEvent) => void
): Promise<Uint8Array> {
  const task = openOffscreenPdf(buffer);
  try {
    let source: pdfjsLib.PDFDocumentProxy;
    try {
      source = await task.promise;
    } catch (error: unknown) {
      if (isPasswordError(error)) {
        throw new Error(PASSWORD_ERROR_MESSAGE);
      }
      throw error;
    }

    const output = await PDFDocument.create();
    const boxesByPage = new Map<number, PageRedaction['boxes']>();
    for (const { pageIndex, boxes } of redactions) {
      if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= source.numPages) {
        throw new Error('A redaction refers to a page outside the document.');
      }
      const pageBoxes = boxesByPage.get(pageIndex) ?? [];
      pageBoxes.push(...boxes);
      boxesByPage.set(pageIndex, pageBoxes);
    }

    for (let index = 0; index < source.numPages; index++) {
      onProgress?.({
        currentPage: index + 1,
        totalPages: source.numPages,
        percent: Math.round((index / source.numPages) * 95),
      });

      const page = await source.getPage(index + 1);
      const native = page.getViewport({ scale: 1 });
      const nativePixels = Math.max(1, native.width * native.height);
      const safeScale = Math.min(2, Math.sqrt(MAX_RASTER_PIXELS / nativePixels));
      if (safeScale < MIN_SAFE_SCALE) {
        page.cleanup();
        throw new Error('This PDF page is too large to rasterize safely in the browser.');
      }

      const viewport = page.getViewport({ scale: safeScale });
      const width = Math.max(1, Math.ceil(viewport.width));
      const height = Math.max(1, Math.ceil(viewport.height));
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      if (!context) {
        page.cleanup();
        throw new Error('PDF canvas rendering is unavailable.');
      }

      try {
        await page.render({
          canvas: null,
          canvasContext: context as unknown as CanvasRenderingContext2D,
          viewport,
          annotationMode: pdfjsLib.AnnotationMode.DISABLE,
          background: '#ffffff',
        }).promise;
        for (const box of boxesByPage.get(index) ?? []) {
          if (
            ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
            box.width <= 0 ||
            box.height <= 0 ||
            (box.color !== 'black' && box.color !== 'white')
          ) {
            throw new Error('A redaction has invalid bounds.');
          }
          const left = Math.max(0, Math.floor(box.x * viewport.scale));
          const right = Math.min(width, Math.ceil((box.x + box.width) * viewport.scale));
          const top = Math.max(0, Math.floor((native.height - box.y - box.height) * viewport.scale));
          const bottom = Math.min(height, Math.ceil((native.height - box.y) * viewport.scale));
          if (right > left && bottom > top) {
            context.fillStyle = box.color === 'white' ? '#ffffff' : '#000000';
            context.fillRect(left, top, right - left, bottom - top);
          }
        }
        const raster = await canvas.convertToBlob({ type: 'image/png' });
        const image = await output.embedPng(await raster.arrayBuffer());
        output.addPage([native.width, native.height]).drawImage(image, {
          x: 0,
          y: 0,
          width: native.width,
          height: native.height,
        });
      } finally {
        canvas.width = canvas.height = 0;
        page.cleanup();
      }

      onProgress?.({
        currentPage: index + 1,
        totalPages: source.numPages,
        percent: Math.round(((index + 1) / source.numPages) * 95),
      });
    }

    if (options?.stripMetadata !== false) {
      output.setTitle('');
      output.setAuthor('');
      output.setSubject('');
      output.setKeywords([]);
      output.setProducer('');
      output.setCreator('');
    }
    const bytes = await output.save();
    onProgress?.({
      currentPage: source.numPages,
      totalPages: source.numPages,
      percent: 100,
    });
    return bytes;
  } finally {
    await task.destroy();
  }
}

export async function sanitizePdf(
  buffer: ArrayBuffer,
  redactions: PageRedaction[],
  options?: SanitizationOptions,
  onProgress?: (progress: RedactionProgressEvent) => void
): Promise<Uint8Array> {
  if (options?.flattenRaster === false) {
    throw new Error('Sanitized PDF export requires raster flattening.');
  }
  return flattenPdfPages(buffer, redactions, options, onProgress);
}
