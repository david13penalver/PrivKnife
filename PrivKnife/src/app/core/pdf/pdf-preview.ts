import type { PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist';

export class PdfPreview {
  private loading?: PDFDocumentLoadingTask;
  private render?: RenderTask;
  private request = 0;

  async draw(
    bytes: Uint8Array,
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale: (width: number) => number,
  ): Promise<boolean> {
    const context = canvas.getContext('2d');
    if (!context) return false;
    const request = ++this.request;
    this.render?.cancel();

    if (!this.loading) {
      const pdfjs = await import('pdfjs-dist');
      if (this.request !== request) return false;
      const runtime = globalThis as typeof globalThis & { process?: { versions?: { node?: string } } };
      if (!runtime.process?.versions?.node) pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      this.loading = pdfjs.getDocument({ data: Uint8Array.from(bytes), useSystemFonts: true, useWorkerFetch: false });
    }

    const pdf = await this.loading.promise;
    const page = await pdf.getPage(pageNumber);
    if (this.request !== request) return false;
    const width = page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale: scale(width) });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const render = page.render({ canvas, canvasContext: context, viewport });
    this.render = render;
    try {
      await render.promise;
      return this.request === request;
    } catch (error) {
      if (this.request !== request) return false;
      throw error;
    } finally {
      if (this.render === render) this.render = undefined;
    }
  }

  clear(): void {
    this.request++;
    this.render?.cancel();
    this.render = undefined;
    const loading = this.loading;
    this.loading = undefined;
    void loading?.destroy().catch(() => {});
  }
}
