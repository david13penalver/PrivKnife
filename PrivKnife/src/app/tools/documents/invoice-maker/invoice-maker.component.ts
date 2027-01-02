import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Badge } from '../../../components/badge/badge';
import { Card } from '../../../components/card/card';
import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  calculateTotals,
  createDefaultInvoice,
  deserializeDraft,
  formatCurrency,
  generateInvoicePdf,
  serializeDraft,
} from './engine';
import { SAMPLE_INVOICE } from './test-fixtures';
import {
  COLOR_PRESETS,
  DocumentType,
  InvoiceDocument,
  InvoiceLineItem,
  InvoiceRecipient,
  InvoiceSender,
  SUPPORTED_CURRENCIES,
  TemplateStyle,
} from './types';

const DRAFT_STORAGE_KEY = 'privknife_invoice_draft';
const ALLOWED_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_LOGO_BYTES = 5 * 1024 * 1024;

function clampNonNegative(val: number | undefined, fallback: number): number {
  if (val === undefined) return fallback;
  return Number.isFinite(val) ? Math.max(0, val) : 0;
}

@Component({
  selector: 'app-invoice-maker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Card, FormsModule, TranslatePipe],
  templateUrl: './invoice-maker.component.html',
  styleUrl: './invoice-maker.component.scss',
})
export class InvoiceMakerComponent implements OnInit {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = inject(I18nService);

  readonly supportedCurrencies = SUPPORTED_CURRENCIES;
  readonly colorPresets = COLOR_PRESETS;

  readonly invoice = signal<InvoiceDocument>(createDefaultInvoice());
  readonly totals = computed(() => calculateTotals(this.invoice()));
  readonly recipientSubline = computed(() => {
    const r = this.invoice().recipient;
    return [r.email, r.phone, r.address].filter(Boolean).join(' • ');
  });
  readonly activeMobileTab = signal<'edit' | 'preview'>('edit');
  readonly showDownloadModal = signal<boolean>(false);
  readonly isGenerating = signal<boolean>(false);
  readonly previewDataUri = signal<string>('');
  readonly saveFeedback = signal<string>('');
  readonly errorMessage = signal<string | null>(null);

  readonly safePreviewUrl = computed<SafeResourceUrl | null>(() => {
    const uri = this.previewDataUri();
    if (!uri) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(uri);
  });

  private previewDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.loadDraftFromStorage();
    this.schedulePreviewRefresh();

    this.destroyRef.onDestroy(() => {
      if (this.previewDebounceTimer) {
        clearTimeout(this.previewDebounceTimer);
      }
      if (this.feedbackTimer) {
        clearTimeout(this.feedbackTimer);
      }
    });
  }

  // --- Document & Line Item Mutations ---

  getLineTotal(item: InvoiceLineItem): number {
    return Math.max(0, item.quantity || 0) * Math.max(0, item.unitPrice || 0);
  }

  addLineItem(): void {
    const current = this.invoice();
    const newItem: InvoiceLineItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      description: '',
      quantity: 1,
      unitPrice: 0,
    };
    this.invoice.set({
      ...current,
      items: [...current.items, newItem],
    });
    this.schedulePreviewRefresh();
  }

  updateLineItem(index: number, changes: Partial<InvoiceLineItem>): void {
    const current = this.invoice();
    const updatedItems = [...current.items];
    if (updatedItems[index]) {
      const sanitized: Partial<InvoiceLineItem> = { ...changes };
      if ('quantity' in changes) {
        sanitized.quantity = clampNonNegative(changes.quantity, updatedItems[index].quantity);
      }
      if ('unitPrice' in changes) {
        sanitized.unitPrice = clampNonNegative(changes.unitPrice, updatedItems[index].unitPrice);
      }
      updatedItems[index] = { ...updatedItems[index], ...sanitized };
      this.invoice.set({
        ...current,
        items: updatedItems,
      });
      this.schedulePreviewRefresh();
    }
  }

  removeLineItem(index: number): void {
    const current = this.invoice();
    const updatedItems = current.items.filter((_, i) => i !== index);
    this.invoice.set({
      ...current,
      items: updatedItems,
    });
    this.schedulePreviewRefresh();
  }

  updateSender(changes: Partial<InvoiceSender>): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      sender: { ...current.sender, ...changes },
    });
    this.schedulePreviewRefresh();
  }

  updateRecipient(changes: Partial<InvoiceRecipient>): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      recipient: { ...current.recipient, ...changes },
    });
    this.schedulePreviewRefresh();
  }

  updateFinancials(changes: {
    taxRate?: number;
    discountRate?: number;
    shipping?: number;
    amountPaid?: number;
  }): void {
    const current = this.invoice();
    const next: Partial<InvoiceDocument> = {};
    if ('discountRate' in changes) {
      const raw = clampNonNegative(changes.discountRate, current.discountRate);
      next.discountRate = Math.min(100, raw);
    }
    if ('taxRate' in changes) {
      next.taxRate = clampNonNegative(changes.taxRate, current.taxRate);
    }
    if ('shipping' in changes) {
      next.shipping = clampNonNegative(changes.shipping, current.shipping);
    }
    if ('amountPaid' in changes) {
      next.amountPaid = clampNonNegative(changes.amountPaid, current.amountPaid);
    }
    this.invoice.set({
      ...current,
      ...next,
    });
    this.schedulePreviewRefresh();
  }

  updateDocField<K extends keyof InvoiceDocument>(field: K, value: InvoiceDocument[K]): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      [field]: value,
    });
    this.schedulePreviewRefresh();
  }

  setDocumentType(type: DocumentType): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      documentType: type,
    });
    this.schedulePreviewRefresh();
  }

  setTemplateStyle(style: TemplateStyle): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      templateStyle: style,
    });
    this.schedulePreviewRefresh();
  }

  setThemeColor(color: string): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      themeColor: color,
    });
    this.schedulePreviewRefresh();
  }

  setCurrency(curr: string): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      currency: curr,
    });
    this.schedulePreviewRefresh();
  }

  // --- Logo Handling ---

  onLogoFileInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target?.files?.[0];
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      this.errorMessage.set(this.i18n.t('tools.invoiceMaker.errInvalidLogo'));
      target.value = '';
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      this.errorMessage.set(this.i18n.t('tools.invoiceMaker.errLogoTooLarge'));
      target.value = '';
      return;
    }

    this.errorMessage.set(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      if (base64) {
        this.setLogoBase64(base64);
      }
    };
    reader.readAsDataURL(file);
    target.value = '';
  }

  setLogoBase64(base64: string): void {
    this.updateSender({ logoBase64: base64 });
  }

  removeLogo(): void {
    const current = this.invoice();
    this.invoice.set({
      ...current,
      sender: { ...current.sender, logoBase64: undefined },
    });
    this.schedulePreviewRefresh();
  }

  // --- Storage & Draft Management ---

  saveDraftToStorage(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        const serialized = serializeDraft(this.invoice());
        localStorage.setItem(DRAFT_STORAGE_KEY, serialized);
        this.errorMessage.set(null);
        this.showFeedback(this.i18n.t('tools.invoiceMaker.draftSaved'));
      } catch {
        this.errorMessage.set(this.i18n.t('tools.invoiceMaker.errStorageFull'));
      }
    }
  }

  loadDraftFromStorage(): void {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const restored = deserializeDraft(saved);
        if (restored) {
          this.invoice.set(restored);
        }
      }
    }
  }

  resetToDefault(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    }
    this.errorMessage.set(null);
    this.invoice.set(createDefaultInvoice());
    this.schedulePreviewRefresh();
  }

  loadSampleInvoice(): void {
    this.errorMessage.set(null);
    this.invoice.set({
      ...SAMPLE_INVOICE,
      sender: { ...SAMPLE_INVOICE.sender, logoBase64: undefined },
      recipient: { ...SAMPLE_INVOICE.recipient },
      items: SAMPLE_INVOICE.items.map((item) => ({ ...item })),
    });
    this.schedulePreviewRefresh();
  }

  // --- PDF Export, Print & JSON ---

  async downloadPdf(): Promise<void> {
    this.isGenerating.set(true);
    try {
      const { blob } = await generateInvoicePdf(this.invoice());
      const fileName = `${this.invoice().documentType}-${this.invoice().documentNumber || 'doc'}.pdf`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Strict memory hygiene: revoke object URL immediately
      URL.revokeObjectURL(url);

      this.showDownloadModal.set(true);
    } finally {
      this.isGenerating.set(false);
    }
  }

  async printPdf(): Promise<void> {
    if (typeof window !== 'undefined') {
      const { dataUri } = await generateInvoicePdf(this.invoice());
      const printWindow = window.open(dataUri);
      if (printWindow) {
        printWindow.focus();
        printWindow.print();
      }
    }
  }

  exportDraftJson(): void {
    const jsonStr = serializeDraft(this.invoice());
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.invoice().documentNumber || 'invoice'}-draft.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
  }

  onImportFileInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        this.importDraftJson(content);
      }
    };
    reader.readAsText(file);
    target.value = '';
  }

  importDraftJson(jsonStr: string): void {
    const imported = deserializeDraft(jsonStr);
    if (!imported) {
      this.errorMessage.set(this.i18n.t('tools.invoiceMaker.errInvalidDraft'));
      return;
    }
    this.errorMessage.set(null);
    this.invoice.set(imported);
    this.schedulePreviewRefresh();
    this.showFeedback(this.i18n.t('tools.invoiceMaker.draftImported'));
  }

  closeDownloadModal(): void {
    this.showDownloadModal.set(false);
  }

  setMobileTab(tab: 'edit' | 'preview'): void {
    this.activeMobileTab.set(tab);
    if (tab === 'preview') {
      this.schedulePreviewRefresh();
    }
  }

  formatMoney(val: number): string {
    return formatCurrency(val, this.invoice().currency);
  }

  refreshPreview(): void {
    generateInvoicePdf(this.invoice()).then(({ dataUri }) => {
      this.previewDataUri.set(dataUri);
    });
  }

  private showFeedback(message: string): void {
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
    }
    this.saveFeedback.set(message);
    this.feedbackTimer = setTimeout(() => {
      this.saveFeedback.set('');
      this.feedbackTimer = null;
    }, 2500);
  }

  private schedulePreviewRefresh(): void {
    if (this.previewDebounceTimer) {
      clearTimeout(this.previewDebounceTimer);
    }
    this.previewDebounceTimer = setTimeout(() => {
      this.refreshPreview();
    }, 200);
  }
}
