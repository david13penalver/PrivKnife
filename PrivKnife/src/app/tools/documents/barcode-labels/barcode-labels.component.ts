import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Badge } from '../../../components/badge/badge';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Dropzone } from '../../../components/dropzone/dropzone';
import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  calculateLabelPositions,
  generateBarcodeDataUri,
  generateLabelSheetPdf,
  generateSequenceItems,
  getPresetTemplate,
  parseCsvItems,
} from './engine';
import {
  DEFAULT_SHEET_CONFIG,
  STANDARD_LABEL_TEMPLATES,
} from './test-fixtures';
import {
  BarcodeSymbology,
  DataInputMode,
  LabelItem,
  LabelPosition,
  LabelSheetConfig,
  LabelTemplate,
  SequenceConfig,
} from './types';

@Component({
  selector: 'app-barcode-labels',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Card, Dropzone, FormsModule, TranslatePipe],
  templateUrl: './barcode-labels.component.html',
  styleUrl: './barcode-labels.component.scss',
})
export class BarcodeLabelsComponent {
  private readonly i18n = inject(I18nService);

  readonly templates = STANDARD_LABEL_TEMPLATES;
  readonly symbologies: { id: BarcodeSymbology; label: string }[] = [
    { id: 'CODE128', label: 'Code 128' },
    { id: 'EAN13', label: 'EAN-13' },
    { id: 'UPC', label: 'UPC-A' },
    { id: 'CODE39', label: 'Code 39' },
    { id: 'QR', label: 'QR Code' },
  ];

  // Config State
  readonly config = signal<LabelSheetConfig>({
    ...DEFAULT_SHEET_CONFIG,
    items: [...DEFAULT_SHEET_CONFIG.items],
  });

  readonly csvText = signal<string>('');
  readonly csvFileName = signal<string>('');
  readonly generatingPdf = signal<boolean>(false);
  readonly showDownloadModal = signal<boolean>(false);
  readonly activeMobileTab = signal<'controls' | 'preview'>('controls');
  readonly previewDataUrls = signal<Map<string, string>>(new Map());

  // Computed state
  readonly selectedTemplate = computed<LabelTemplate>(() => this.config().template);
  readonly positions = computed<LabelPosition[]>(() =>
    calculateLabelPositions(this.selectedTemplate())
  );

  readonly sheetAspectRatio = computed<string>(() => {
    const tmpl = this.selectedTemplate();
    return `${tmpl.paperWidthMm} / ${tmpl.paperHeightMm}`;
  });

  readonly previewSheetTitle = computed<string>(() => {
    const tmpl = this.selectedTemplate();
    const total = tmpl.columns * tmpl.rows;
    return this.i18n.t('tools.barcodeLabels.previewTitle', {
      name: this.templateName(tmpl.id),
      count: total,
      format: tmpl.paperFormat.toUpperCase(),
    });
  });

  readonly computedItems = computed<LabelItem[]>(() => {
    const cfg = this.config();
    const totalSlots = this.positions().length;

    if (cfg.dataMode === 'single') {
      return Array(totalSlots).fill(cfg.singleItem);
    }

    if (cfg.dataMode === 'sequence') {
      const seq = cfg.sequenceConfig;
      const count = Math.max(seq.count, totalSlots);
      const seqItems = generateSequenceItems(
        seq.prefix,
        seq.startNumber,
        count,
        seq.digits,
        seq.suffix
      );
      return seqItems.map((item) => ({
        ...item,
        title: cfg.singleItem.title,
        subtext: cfg.singleItem.subtext,
      }));
    }

    // CSV Mode
    const parsed = parseCsvItems(this.csvText());
    if (parsed.length > 0) {
      return parsed;
    }
    return [cfg.singleItem];
  });

  readonly validationWarning = computed<string | null>(() => {
    const cfg = this.config();
    const sampleVal = (
      cfg.dataMode === 'single'
        ? cfg.singleItem.value
        : (this.computedItems()[0]?.value ?? '')
    ).trim();

    if (cfg.dataMode === 'single' && !sampleVal) {
      return this.i18n.t('tools.barcodeLabels.warnEmptyValue');
    }
    if (cfg.symbology === 'EAN13' && !/^\d{12,13}$/.test(sampleVal)) {
      return this.i18n.t('tools.barcodeLabels.warnInvalidEan13');
    }
    if (cfg.symbology === 'UPC' && !/^\d{11,12}$/.test(sampleVal)) {
      return this.i18n.t('tools.barcodeLabels.warnInvalidUpc');
    }
    return null;
  });

  constructor() {
    effect((onCleanup) => {
      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      const items = this.computedItems();
      const symbology = this.config().symbology;

      void (async () => {
        const urlMap = new Map<string, string>();
        const uniqueValues = Array.from(new Set(items.map((i) => i.value))).slice(0, 40);

        for (const val of uniqueValues) {
          if (cancelled) return;
          try {
            const uri = await generateBarcodeDataUri(val, symbology, { showText: false });
            urlMap.set(val, uri);
          } catch {
            // ignore rendering fallback
          }
        }

        if (!cancelled) {
          this.previewDataUrls.set(urlMap);
        }
      })();
    });
  }

  templateName(id: string): string {
    return this.i18n.t(`tools.barcodeLabels.tpl_${id.replace(/-/g, '_')}`);
  }

  templateDesc(id: string): string {
    return this.i18n.t(`tools.barcodeLabels.tplDesc_${id.replace(/-/g, '_')}`);
  }

  symbologyLabel(id: BarcodeSymbology): string {
    return id === 'QR'
      ? this.i18n.t('tools.barcodeLabels.symQr')
      : (this.symbologies.find((s) => s.id === id)?.label ?? id);
  }

  setMobileTab(tab: 'controls' | 'preview'): void {
    this.activeMobileTab.set(tab);
  }

  selectTemplate(templateId: string): void {
    const tmpl = getPresetTemplate(templateId);
    this.config.update((c) => ({
      ...c,
      template: tmpl,
      startOffsetIndex: 0,
    }));
  }

  setSymbology(symbology: BarcodeSymbology): void {
    this.config.update((c) => ({ ...c, symbology }));
  }

  setDataMode(dataMode: DataInputMode): void {
    this.config.update((c) => ({ ...c, dataMode }));
  }

  updateSingleItem(field: 'value' | 'title' | 'subtext', val: string): void {
    this.config.update((c) => ({
      ...c,
      singleItem: {
        ...c.singleItem,
        [field]: val,
      },
    }));
  }

  setStartOffsetIndex(index: number): void {
    const maxIdx = Math.max(0, this.positions().length - 1);
    const safeIdx = Math.min(Math.max(0, Number.isFinite(index) ? index : 0), maxIdx);
    this.config.update((c) => ({ ...c, startOffsetIndex: safeIdx }));
  }

  updateSequenceConfig(patch: Partial<SequenceConfig>): void {
    const sanitized: Partial<SequenceConfig> = { ...patch };
    if ('digits' in patch) {
      const raw = Number.isFinite(patch.digits) ? (patch.digits as number) : 4;
      sanitized.digits = Math.max(1, Math.min(8, Math.round(raw)));
    }
    if ('startNumber' in patch) {
      const raw = Number.isFinite(patch.startNumber) ? (patch.startNumber as number) : 0;
      sanitized.startNumber = Math.max(0, Math.round(raw));
    }
    this.config.update((c) => ({
      ...c,
      sequenceConfig: {
        ...c.sequenceConfig,
        ...sanitized,
      },
    }));
  }

  setCsvText(text: string): void {
    this.csvText.set(text);
  }

  loadSampleCsv(): void {
    const sample = `Product,Barcode,Price
Wireless Keyboard,SKU-8921-A,$49.99
Ergonomic Mouse,SKU-8921-B,$29.99
USB-C Fast Charger,SKU-8921-C,$19.99
Braided HDMI Cable,SKU-8921-D,$12.50
Noise-Canceling Pods,SKU-8921-E,$89.00
Mechanical Numpad,SKU-8921-F,$34.00`;
    this.setCsvText(sample);
  }

  async onFilesSelected(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    this.csvFileName.set(file.name);
    try {
      const text = await file.text();
      this.setCsvText(text);
    } catch {
      // ignore
    }
  }

  toggleGuideLines(): void {
    this.config.update((c) => ({ ...c, showGuideLines: !c.showGuideLines }));
  }

  toggleHumanReadable(): void {
    this.config.update((c) => ({
      ...c,
      showHumanReadableBarcode: !c.showHumanReadableBarcode,
    }));
  }

  getLabelItemForSlot(slotIndex: number): LabelItem {
    const offset = this.config().startOffsetIndex;
    const items = this.computedItems();
    if (items.length === 0) return this.config().singleItem;

    const itemIdx = slotIndex - offset;
    return items[itemIdx % items.length];
  }

  async downloadPdf(): Promise<void> {
    this.generatingPdf.set(true);
    try {
      const currentConfig: LabelSheetConfig = {
        ...this.config(),
        items: this.computedItems(),
      };

      const result = await generateLabelSheetPdf(currentConfig);
      const url = URL.createObjectURL(result.blob);

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${this.selectedTemplate().id}-labels.pdf`;
      anchor.click();

      // Memory hygiene: immediately revoke object URL
      URL.revokeObjectURL(url);

      this.showDownloadModal.set(true);
    } finally {
      this.generatingPdf.set(false);
    }
  }

  closeDownloadModal(): void {
    this.showDownloadModal.set(false);
  }

  resetToDefaults(): void {
    this.config.set({
      ...DEFAULT_SHEET_CONFIG,
      items: [...DEFAULT_SHEET_CONFIG.items],
    });
    this.csvText.set('');
    this.csvFileName.set('');
  }
}
