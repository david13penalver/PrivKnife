import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Badge } from '../../../components/badge/badge';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import {
  exportBatch,
  formatUuid,
  generateRawUuids,
  hashBatch,
} from './engine';
import {
  CasingOption,
  ExportFormat,
  HashAlgorithm,
  HashResultItem,
  QuoteOption,
} from './types';

@Component({
  selector: 'app-crypto-hash-uuid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Card, FormsModule, TranslatePipe],
  templateUrl: './crypto-hash-uuid.component.html',
  styleUrl: './crypto-hash-uuid.component.scss',
})
export class CryptoHashUuidComponent implements OnInit, OnDestroy {
  private readonly i18n = inject(I18nService);
  private hashRequest = 0;

  readonly activeMode = signal<'uuid' | 'hasher'>('uuid');

  // UUID Options (rawUuids preserved across formatting edits!)
  private readonly rawUuids = signal<string[]>([]);
  readonly uuidQuantity = signal<number>(10);
  readonly quantityInput = signal<string>('10');
  readonly uuidCasing = signal<CasingOption>('lowercase');
  readonly uuidHyphens = signal<boolean>(true);
  readonly uuidQuotes = signal<QuoteOption>('none');
  readonly uuidPrefix = signal<string>('');
  readonly uuidSuffix = signal<string>('');
  readonly uuidDelimiter = signal<string>('\n');

  readonly generatedUuids = computed(() => {
    const opts = {
      casing: this.uuidCasing(),
      includeHyphens: this.uuidHyphens(),
      quotes: this.uuidQuotes(),
      prefix: this.uuidPrefix(),
      suffix: this.uuidSuffix(),
    };
    return this.rawUuids().map((id) => formatUuid(id, opts));
  });

  // Hasher Options
  readonly hasherInput = signal<string>('hello world\nPrivKnife\npassword123');
  readonly hasherAlgorithm = signal<HashAlgorithm>('SHA-256');
  readonly hasherCasing = signal<CasingOption>('lowercase');
  readonly hashResults = signal<HashResultItem[]>([]);
  readonly expectedHash = signal<string>('');

  // UI state
  readonly copied = signal<boolean>(false);
  readonly copiedRowIndex = signal<number | null>(null);
  readonly isProcessing = signal<boolean>(false);

  private copyTimeoutId?: ReturnType<typeof setTimeout>;
  private rowCopyTimeoutId?: ReturnType<typeof setTimeout>;
  private activeBlobUrls: string[] = [];

  readonly previewText = computed(() =>
    this.generatedUuids().join(this.uuidDelimiter())
  );

  readonly hasOutput = computed(() =>
    this.activeMode() === 'uuid'
      ? this.generatedUuids().length > 0
      : this.hashResults().length > 0
  );

  readonly uuidCountLabel = computed(() => {
    const count = this.generatedUuids().length;
    return count === 1
      ? this.i18n.t('tools.cryptoHash.uuidCountOne')
      : this.i18n.t('tools.cryptoHash.uuidCountMany', { count });
  });

  readonly hashCountLabel = computed(() => {
    const count = this.hashResults().length;
    return count === 1
      ? this.i18n.t('tools.cryptoHash.hashCountOne')
      : this.i18n.t('tools.cryptoHash.hashCountMany', { count });
  });

  readonly matchedHashCount = computed(() => {
    const needle = this.expectedHash().trim().toLowerCase();
    if (!needle) return 0;
    return this.hashResults().filter((r) => r.hash.toLowerCase() === needle).length;
  });

  ngOnInit(): void {
    this.generateUuids();
  }

  setMode(mode: 'uuid' | 'hasher'): void {
    this.activeMode.set(mode);
    this.copied.set(false);
    this.copiedRowIndex.set(null);
    if (mode === 'hasher' && this.hashResults().length === 0 && this.hasherInput().trim().length > 0) {
      void this.computeHashes();
    }
  }

  generateUuids(): void {
    this.rawUuids.set(generateRawUuids(this.uuidQuantity()));
    this.copied.set(false);
  }

  private resizeRawUuids(newQty: number): void {
    const current = this.rawUuids();
    if (newQty === current.length) return;
    if (newQty < current.length) {
      this.rawUuids.set(current.slice(0, newQty));
    } else {
      const extra = generateRawUuids(newQty - current.length);
      this.rawUuids.set([...current, ...extra]);
    }
    this.copied.set(false);
  }

  async computeHashes(): Promise<void> {
    const request = ++this.hashRequest;
    this.isProcessing.set(true);
    try {
      const lines = this.hasherInput()
        .split(/\r?\n/)
        .filter((line) => line.length > 0);

      const results = await hashBatch(lines, {
        algorithm: this.hasherAlgorithm(),
        casing: this.hasherCasing(),
      });

      if (request !== this.hashRequest) return;
      this.hashResults.set(results);
      this.copied.set(false);
      this.copiedRowIndex.set(null);
    } finally {
      if (request === this.hashRequest) {
        this.isProcessing.set(false);
      }
    }
  }

  clearHasher(): void {
    this.hashRequest++;
    this.hasherInput.set('');
    this.hashResults.set([]);
    this.expectedHash.set('');
    this.copied.set(false);
    this.copiedRowIndex.set(null);
  }

  isHashMatch(hash: string): boolean {
    const needle = this.expectedHash().trim().toLowerCase();
    return needle.length > 0 && hash.toLowerCase() === needle;
  }

  async copyToClipboard(): Promise<void> {
    if (!this.hasOutput()) return;
    const textToCopy =
      this.activeMode() === 'uuid'
        ? this.generatedUuids().join(this.uuidDelimiter())
        : exportBatch(this.hashResults(), 'txt', { delimiter: '\n' });

    if (navigator?.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(textToCopy);
        this.copied.set(true);
        if (this.copyTimeoutId) clearTimeout(this.copyTimeoutId);
        this.copyTimeoutId = setTimeout(() => this.copied.set(false), 2000);
      } catch {
        // Ignore clipboard permission errors safely
      }
    }
  }

  async copySingleHash(hash: string, index: number): Promise<void> {
    if (navigator?.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(hash);
        this.copiedRowIndex.set(index);
        if (this.rowCopyTimeoutId) clearTimeout(this.rowCopyTimeoutId);
        this.rowCopyTimeoutId = setTimeout(() => this.copiedRowIndex.set(null), 1500);
      } catch {
        // Ignore clipboard permission errors safely
      }
    }
  }

  download(format: ExportFormat): void {
    if (!this.hasOutput()) return;
    const timestamp = Date.now();
    let content: string;
    let filename: string;

    if (this.activeMode() === 'uuid') {
      content = exportBatch(this.generatedUuids(), format, {
        delimiter: this.uuidDelimiter(),
        csvHeader: 'uuid',
      });
      filename = `uuids-${timestamp}.${format}`;
    } else {
      content = exportBatch(this.hashResults(), format, {
        csvHeader: 'input,algorithm,hash',
        delimiter: '\n',
      });
      filename = `hashes-${timestamp}.${format}`;
    }

    const mimeType =
      format === 'json'
        ? 'application/json'
        : format === 'csv'
          ? 'text/csv'
          : 'text/plain';

    const blob = new Blob([content], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);
    this.activeBlobUrls.push(blobUrl);

    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    URL.revokeObjectURL(blobUrl);
    const index = this.activeBlobUrls.indexOf(blobUrl);
    if (index !== -1) {
      this.activeBlobUrls.splice(index, 1);
    }
  }

  reset(): void {
    this.uuidQuantity.set(10);
    this.quantityInput.set('10');
    this.uuidCasing.set('lowercase');
    this.uuidHyphens.set(true);
    this.uuidQuotes.set('none');
    this.uuidPrefix.set('');
    this.uuidSuffix.set('');
    this.uuidDelimiter.set('\n');
    this.generateUuids();
  }

  onQuantityTyped(event: Event): void {
    const target = event.target as HTMLInputElement;
    const raw = target.value;
    this.quantityInput.set(raw);

    const val = parseInt(raw, 10);
    if (!isNaN(val) && val >= 1) {
      const clamped = Math.min(val, 1000);
      this.uuidQuantity.set(clamped);
      this.resizeRawUuids(clamped);
    }
  }

  onQuantityBlur(event: Event): void {
    const target = event.target as HTMLInputElement;
    let val = parseInt(target.value.trim(), 10);
    if (isNaN(val) || val < 1) val = 1;
    else if (val > 1000) val = 1000;
    this.quantityInput.set(String(val));
    this.uuidQuantity.set(val);
    target.value = String(val);
    this.resizeRawUuids(val);
  }

  onQuantitySliderChange(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.quantityInput.set(String(val));
    this.uuidQuantity.set(val);
    this.resizeRawUuids(val);
  }

  onCasingChange(event: Event): void {
    this.uuidCasing.set((event.target as HTMLSelectElement).value as CasingOption);
  }

  onHyphensChange(event: Event): void {
    this.uuidHyphens.set((event.target as HTMLInputElement).checked);
  }

  onQuotesChange(event: Event): void {
    this.uuidQuotes.set((event.target as HTMLSelectElement).value as QuoteOption);
  }

  onPrefixChange(event: Event): void {
    this.uuidPrefix.set((event.target as HTMLInputElement).value);
  }

  onSuffixChange(event: Event): void {
    this.uuidSuffix.set((event.target as HTMLInputElement).value);
  }

  onDelimiterChange(event: Event): void {
    this.uuidDelimiter.set((event.target as HTMLSelectElement).value);
  }

  onAlgorithmChange(event: Event): void {
    this.hasherAlgorithm.set((event.target as HTMLSelectElement).value as HashAlgorithm);
    void this.computeHashes();
  }

  onHasherCasingChange(event: Event): void {
    this.hasherCasing.set((event.target as HTMLSelectElement).value as CasingOption);
    void this.computeHashes();
  }

  onHasherInputChange(event: Event): void {
    this.hasherInput.set((event.target as HTMLTextAreaElement).value);
  }

  onExpectedHashChange(event: Event): void {
    this.expectedHash.set((event.target as HTMLInputElement).value);
  }

  ngOnDestroy(): void {
    this.hashRequest++;
    if (this.copyTimeoutId) clearTimeout(this.copyTimeoutId);
    if (this.rowCopyTimeoutId) clearTimeout(this.rowCopyTimeoutId);
    for (const url of this.activeBlobUrls) {
      URL.revokeObjectURL(url);
    }
    this.activeBlobUrls = [];
  }
}
