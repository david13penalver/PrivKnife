import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { Badge } from '../../../components/badge/badge';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Dropzone } from '../../../components/dropzone/dropzone';
import { ProgressBar } from '../../../components/progress-bar/progress-bar';
import { createSamplePhotoWithExif, parseMetadata, stripMetadata } from './engine';
import { ExifCategory, ParsedMetadata, StrippedResult } from './types';

export type FilterCategory = 'All' | 'Sensitive' | ExifCategory;

@Component({
  selector: 'app-exif-stripper',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Card, Dropzone, ProgressBar, TranslatePipe],
  templateUrl: './exif-stripper.component.html',
  styleUrl: './exif-stripper.component.scss',
})
export class ExifStripperComponent implements OnDestroy {
  private readonly i18n = inject(I18nService);
  private selectionRequest = 0;

  readonly selectedFile = signal<File | null>(null);
  readonly previewUrl = signal<string | null>(null);
  readonly metadata = signal<ParsedMetadata | null>(null);
  readonly isProcessing = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly strippedResult = signal<StrippedResult | null>(null);
  readonly cleanedDownloadUrl = signal<string | null>(null);
  readonly cleanedFileName = signal<string | null>(null);
  readonly activeCategory = signal<FilterCategory>('All');

  readonly formattedOriginalSize = computed(() => {
    const file = this.selectedFile();
    return file ? this.formatBytes(file.size) : '0 B';
  });

  readonly formattedCleanedSize = computed(() => {
    const res = this.strippedResult();
    return res ? this.formatBytes(res.cleanedSize) : '0 B';
  });

  readonly savedBytesText = computed(() => {
    const res = this.strippedResult();
    if (!res || res.originalSize <= 0 || res.cleanedSize >= res.originalSize) return '';
    const saved = res.originalSize - res.cleanedSize;
    const pct = Math.round((saved / res.originalSize) * 100);
    return this.i18n.t('tools.exifStripper.savedStats', {
      saved: this.formatBytes(saved),
      percent: pct,
    });
  });

  readonly orientationLabel = computed(() => {
    const tag = this.metadata()?.tags.find((t) => t.name === 'Orientation');
    return tag?.value || String(this.metadata()?.orientation || '');
  });

  readonly availableCategories = computed(() => {
    const tags = this.metadata()?.tags || [];
    const items: Array<{ id: FilterCategory; label: string; count: number }> = [
      { id: 'All', label: this.i18n.t('tools.exifStripper.filterAll'), count: tags.length },
    ];
    const sensitiveCount = tags.filter((t) => t.isSensitive).length;
    if (sensitiveCount > 0) {
      items.push({
        id: 'Sensitive',
        label: this.i18n.t('tools.exifStripper.filterSensitive'),
        count: sensitiveCount,
      });
    }
    const categories: Array<{ id: ExifCategory; key: string }> = [
      { id: 'Location', key: 'tools.exifStripper.filterLocation' },
      { id: 'Device', key: 'tools.exifStripper.filterDevice' },
      { id: 'Timestamp', key: 'tools.exifStripper.filterTimestamp' },
      { id: 'Technical', key: 'tools.exifStripper.filterTechnical' },
      { id: 'Other', key: 'tools.exifStripper.filterOther' },
    ];
    for (const cat of categories) {
      const count = tags.filter((t) => t.category === cat.id).length;
      if (count > 0) {
        items.push({ id: cat.id, label: this.i18n.t(cat.key), count });
      }
    }
    return items;
  });

  readonly filteredTags = computed(() => {
    const tags = this.metadata()?.tags || [];
    const filter = this.activeCategory();
    if (filter === 'All') return tags;
    if (filter === 'Sensitive') return tags.filter((t) => t.isSensitive);
    return tags.filter((t) => t.category === filter);
  });

  onFilesDropped(files: File[]): void {
    if (files && files.length > 0) {
      void this.onFileSelected(files[0]);
    }
  }

  onFileRejected(message: string): void {
    this.errorMessage.set(message);
  }

  async loadSamplePhoto(): Promise<void> {
    const sampleFile = createSamplePhotoWithExif();
    await this.onFileSelected(sampleFile);
  }

  async onFileSelected(file: File): Promise<void> {
    const request = ++this.selectionRequest;
    this.errorMessage.set(null);
    this.cleanObjectUrls();

    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      if (request !== this.selectionRequest) return;
      const parsed = parseMetadata(buffer, file.name);

      this.selectedFile.set(file);
      this.metadata.set(parsed);
      this.activeCategory.set('All');
      this.previewUrl.set(URL.createObjectURL(file));
      this.strippedResult.set(null);
      this.cleanedDownloadUrl.set(null);
      this.cleanedFileName.set(null);
    } catch (err: unknown) {
      if (request !== this.selectionRequest) return;
      this.reset(true);
      this.errorMessage.set(
        err instanceof Error && err.message
          ? err.message
          : this.i18n.t('tools.exifStripper.errorParse')
      );
    }
  }

  async stripAndDownload(): Promise<void> {
    const file = this.selectedFile();
    if (!file || this.isProcessing()) return;

    this.isProcessing.set(true);
    this.errorMessage.set(null);

    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const result = stripMetadata(buffer, file.name);
      if (this.selectedFile() !== file) return;

      const prevDownload = this.cleanedDownloadUrl();
      if (prevDownload) {
        URL.revokeObjectURL(prevDownload);
      }

      const blob = new Blob([result.cleanedBuffer as BlobPart], { type: result.mimeType });
      const downloadUrl = URL.createObjectURL(blob);
      const cleanName = `clean-${file.name}`;

      this.strippedResult.set(result);
      this.cleanedDownloadUrl.set(downloadUrl);
      this.cleanedFileName.set(cleanName);

      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = cleanName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch (err: unknown) {
      if (this.selectedFile() === file) {
        this.errorMessage.set(
          err instanceof Error && err.message
            ? err.message
            : this.i18n.t('tools.exifStripper.errorStrip')
        );
      }
    } finally {
      if (this.selectedFile() === file) {
        this.isProcessing.set(false);
      }
    }
  }

  reset(preserveError: boolean = false): void {
    this.selectionRequest++;
    this.cleanObjectUrls();
    this.selectedFile.set(null);
    this.metadata.set(null);
    this.activeCategory.set('All');
    this.strippedResult.set(null);
    this.cleanedDownloadUrl.set(null);
    this.cleanedFileName.set(null);
    if (!preserveError) {
      this.errorMessage.set(null);
    }
    this.isProcessing.set(false);
  }

  ngOnDestroy(): void {
    this.selectionRequest++;
    this.cleanObjectUrls();
  }

  private cleanObjectUrls(): void {
    const pUrl = this.previewUrl();
    if (pUrl) {
      URL.revokeObjectURL(pUrl);
      this.previewUrl.set(null);
    }
    const dUrl = this.cleanedDownloadUrl();
    if (dUrl) {
      URL.revokeObjectURL(dUrl);
      this.cleanedDownloadUrl.set(null);
    }
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
