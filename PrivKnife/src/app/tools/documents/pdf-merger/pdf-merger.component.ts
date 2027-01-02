import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Badge } from '../../../components/badge/badge';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Dropzone } from '../../../components/dropzone/dropzone';
import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  assemblePdf,
  createSplitZip,
  loadPdfDocument,
  renderPageThumbnails,
  rotateAllPages,
  rotatePage,
  splitPdfIntoSinglePages,
} from './engine';
import { DocumentPage, LoadedPdfDocument } from './types';

@Component({
  selector: 'app-pdf-merger',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Card, Dropzone, TranslatePipe],
  templateUrl: './pdf-merger.component.html',
  styleUrl: './pdf-merger.component.scss',
})
export class PdfMergerComponent implements OnDestroy {
  private readonly i18n = inject(I18nService);

  readonly loadedDocuments = signal<LoadedPdfDocument[]>([]);
  readonly pages = signal<DocumentPage[]>([]);
  readonly isProcessing = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  // Drag and drop state
  readonly draggedIndex = signal<number | null>(null);
  readonly dragOverIndex = signal<number | null>(null);

  readonly selectedCount = computed(() => this.pages().filter((p) => p.selected).length);

  private activeBlobUrls: string[] = [];

  async onFilesDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    this.isProcessing.set(true);
    this.errorMessage.set(null);

    try {
      const newDocs: LoadedPdfDocument[] = [];
      const newPages: DocumentPage[] = [];

      for (const file of files) {
        if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
          const buffer = await file.arrayBuffer();
          const doc = await loadPdfDocument(buffer, file.name);
          newDocs.push(doc);
          newPages.push(...doc.pages);
        }
      }

      if (newDocs.length === 0) {
        this.errorMessage.set(this.i18n.t('tools.pdfMerger.errNoValidPdfs'));
        return;
      }

      this.loadedDocuments.update((docs) => [...docs, ...newDocs]);
      this.pages.update((pgs) => [...pgs, ...newPages]);

      // Generate thumbnails asynchronously with PDF.js in the background
      for (const doc of newDocs) {
        void this.loadThumbnails(doc).catch(() => {});
      }
    } catch (err: any) {
      const detail =
        err?.message || this.i18n.t('tools.pdfMerger.errPasswordOrCorrupt');
      this.errorMessage.set(
        this.i18n.t('tools.pdfMerger.errReadPdf', { detail })
      );
    } finally {
      this.isProcessing.set(false);
    }
  }

  onDropzoneRejected(reason: string): void {
    this.errorMessage.set(
      reason || this.i18n.t('tools.pdfMerger.errNoValidPdfs')
    );
  }

  private async loadThumbnails(doc: LoadedPdfDocument): Promise<void> {
    const pageIndices = doc.pages.map((page) => page.pageIndex);
    for await (const { pageIndex, url } of renderPageThumbnails(doc.buffer, pageIndices)) {
      if (!this.loadedDocuments().includes(doc)) return;
      const pageId = doc.pages[pageIndex].id;
      this.pages.update((pages) =>
        pages.map((page) => (page.id === pageId ? { ...page, thumbnailUrl: url } : page))
      );
    }
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      void this.onFilesDropped(Array.from(input.files));
      input.value = '';
    }
  }

  toggleSelectPage(index: number): void {
    const current = [...this.pages()];
    if (index >= 0 && index < current.length) {
      current[index] = { ...current[index], selected: !current[index].selected };
      this.pages.set(current);
    }
  }

  selectAll(): void {
    this.pages.update((pgs) => pgs.map((p) => ({ ...p, selected: true })));
  }

  deselectAll(): void {
    this.pages.update((pgs) => pgs.map((p) => ({ ...p, selected: false })));
  }

  deleteSelected(): void {
    this.pages.update((pgs) => pgs.filter((p) => !p.selected));
    this.pruneUnusedDocuments();
  }

  rotateSelected(): void {
    this.pages.update((pgs) =>
      pgs.map((p) => (p.selected ? rotatePage(p) : p))
    );
  }

  sortByFile(): void {
    const current = [...this.pages()];
    current.sort((a, b) => {
      if (a.documentName === b.documentName) {
        return a.pageIndex - b.pageIndex;
      }
      return a.documentName.localeCompare(b.documentName);
    });
    this.pages.set(current);
  }

  rotateSinglePage(index: number): void {
    const current = [...this.pages()];
    if (index >= 0 && index < current.length) {
      current[index] = rotatePage(current[index]);
      this.pages.set(current);
    }
  }

  rotateAll(): void {
    this.pages.update((pgs) => rotateAllPages(pgs));
  }

  deletePage(index: number): void {
    const current = [...this.pages()];
    if (index >= 0 && index < current.length) {
      current.splice(index, 1);
      this.pages.set(current);
      this.pruneUnusedDocuments();
    }
  }

  movePage(index: number, direction: 'left' | 'right'): void {
    const current = [...this.pages()];
    const targetIdx = direction === 'left' ? index - 1 : index + 1;
    if (targetIdx >= 0 && targetIdx < current.length) {
      const temp = current[index];
      current[index] = current[targetIdx];
      current[targetIdx] = temp;
      this.pages.set(current);
    }
  }

  onDragStart(index: number, event: DragEvent): void {
    this.draggedIndex.set(index);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(index));
    }
  }

  onDragOver(index: number, event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    if (this.dragOverIndex() !== index) {
      this.dragOverIndex.set(index);
    }
  }

  onDrop(targetIndex: number, event: DragEvent): void {
    event.preventDefault();
    const sourceIndex = this.draggedIndex();
    this.draggedIndex.set(null);
    this.dragOverIndex.set(null);

    if (sourceIndex === null || sourceIndex === targetIndex) return;

    const current = [...this.pages()];
    const [removed] = current.splice(sourceIndex, 1);
    current.splice(targetIndex, 0, removed);
    this.pages.set(current);
  }

  onDragEnd(): void {
    this.draggedIndex.set(null);
    this.dragOverIndex.set(null);
  }

  clearAll(): void {
    this.pages.set([]);
    this.loadedDocuments.set([]);
    this.errorMessage.set(null);
    this.cleanBlobUrls();
  }

  async mergeAndDownload(): Promise<void> {
    const allPages = this.pages();
    if (allPages.length === 0) return;

    const targetPages = this.selectedCount() > 0
      ? allPages.filter((p) => p.selected)
      : allPages;

    this.isProcessing.set(true);
    try {
      const sourceMap = new Map<string, ArrayBuffer>();
      for (const doc of this.loadedDocuments()) {
        sourceMap.set(doc.id, doc.buffer);
      }

      const mergedBytes = await assemblePdf(targetPages, sourceMap);
      const blob = new Blob([mergedBytes as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      this.activeBlobUrls.push(url);

      const a = document.createElement('a');
      a.href = url;
      a.download = `merged-${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      URL.revokeObjectURL(url);
      const idx = this.activeBlobUrls.indexOf(url);
      if (idx !== -1) {
        this.activeBlobUrls.splice(idx, 1);
      }
    } catch (err: any) {
      const detail = err?.message || this.i18n.t('tools.pdfMerger.errUnknown');
      this.errorMessage.set(
        this.i18n.t('tools.pdfMerger.errMergeFailed', { detail })
      );
    } finally {
      this.isProcessing.set(false);
    }
  }

  async splitAndDownloadZip(): Promise<void> {
    const allPages = this.pages();
    if (allPages.length === 0) return;

    const targetPages = this.selectedCount() > 0
      ? allPages.filter((p) => p.selected)
      : allPages;

    this.isProcessing.set(true);
    try {
      const sourceMap = new Map<string, ArrayBuffer>();
      for (const doc of this.loadedDocuments()) {
        sourceMap.set(doc.id, doc.buffer);
      }

      const splitResults = await splitPdfIntoSinglePages(targetPages, sourceMap);
      const zipBlob = await createSplitZip(splitResults);

      const url = URL.createObjectURL(zipBlob);
      this.activeBlobUrls.push(url);

      const a = document.createElement('a');
      a.href = url;
      a.download = `split-pages-${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      URL.revokeObjectURL(url);
      const idx = this.activeBlobUrls.indexOf(url);
      if (idx !== -1) {
        this.activeBlobUrls.splice(idx, 1);
      }
    } catch (err: any) {
      const detail = err?.message || this.i18n.t('tools.pdfMerger.errUnknown');
      this.errorMessage.set(
        this.i18n.t('tools.pdfMerger.errSplitFailed', { detail })
      );
    } finally {
      this.isProcessing.set(false);
    }
  }

  ngOnDestroy(): void {
    this.clearAll();
  }

  private pruneUnusedDocuments(): void {
    const remainingIds = new Set(this.pages().map((p) => p.documentId));
    this.loadedDocuments.update((docs) => docs.filter((d) => remainingIds.has(d.id)));
    if (remainingIds.size === 0) {
      this.errorMessage.set(null);
    }
  }

  private cleanBlobUrls(): void {
    for (const url of this.activeBlobUrls) {
      URL.revokeObjectURL(url);
    }
    this.activeBlobUrls = [];
  }
}
