import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  Component,
  ChangeDetectionStrategy,
  signal,
  computed,
  effect,
  OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { sanitizeSvgMarkup } from '../../../core/security/markup-sanitizer';
import { EmergencyRecoveryKitOptions, PaperFormat, SheetLabels } from './types';
import {
  DEFAULT_EMERGENCY_KIT_OPTIONS,
  SAMPLE_CRYPTO_VAULT_OPTIONS,
} from './test-fixtures';
import {
  generateEmergencyKitPdf,
  generateEmergencyKitSvg,
  computeTemplateHash,
} from './engine';

const LATIN1_PDF_LOCALES = new Set(['en', 'es', 'fr', 'it', 'de']);

@Component({
  selector: 'app-emergency-recovery-kit',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  templateUrl: './emergency-recovery-kit.component.html',
  styleUrls: ['./emergency-recovery-kit.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmergencyRecoveryKitComponent implements OnDestroy {
  readonly options = signal<EmergencyRecoveryKitOptions>(
    JSON.parse(JSON.stringify(DEFAULT_EMERGENCY_KIT_OPTIONS))
  );

  readonly activePreset = signal<'comprehensive' | 'crypto_vault'>('comprehensive');

  readonly ephemeralChecksum = signal<string>(
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );

  readonly isExporting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly copiedFingerprint = signal<boolean>(false);

  readonly hasAnySection = computed<boolean>(() => {
    const o = this.options();
    return (
      o.includeMasterVaultSection ||
      o.includeTwoFaCodesSection ||
      o.includeSeedPhraseSection ||
      o.includeEmergencyContacts
    );
  });

  readonly paperFormatDisplay = computed<string>(() =>
    this.options().paperFormat === 'us_letter' ? 'US Letter' : 'ISO A4'
  );

  readonly sheetLabels = computed<SheetLabels>(() => {
    // Establish reactive dependency on active language & loaded translations
    this.i18n.currentLang();
    this.i18n.translations();

    const tr = (key: string): string | undefined => {
      const fullKey = `tools.emergencyRecoveryKit.${key}`;
      const val = this.i18n.t(fullKey);
      return val && val !== fullKey ? val : undefined;
    };

    return {
      defaultTitle: tr('sheetDefaultTitle'),
      defaultCustodian: tr('sheetDefaultCustodian'),
      custodianPrefix: tr('sheetCustodianPrefix'),
      verificationStandard: tr('sheetVerificationStandard'),
      masterVaultTitle: tr('sheetMasterVaultTitle'),
      passwordManagerPrompt: tr('sheetPasswordManagerPrompt'),
      primaryCredentialsPrompt: tr('sheetPrimaryCredentialsPrompt'),
      twoFaTitle: tr('sheetTwoFaTitle'),
      seedPhraseTitle: tr('sheetSeedPhraseTitle'),
      wordsLabel: tr('sheetWordsLabel'),
      emergencyContactsTitle: tr('sheetEmergencyContactsTitle'),
      executorPrompt: tr('sheetExecutorPrompt'),
      nextOfKinPrompt: tr('sheetNextOfKinPrompt'),
      directivesTitle: tr('sheetDirectivesTitle'),
      tamperFoldLine: tr('sheetTamperFoldLine'),
      tamperBoxTitle: tr('sheetTamperBoxTitle'),
      tamperBoxNotice: tr('sheetTamperBoxNotice'),
      defaultStorageNotice: tr('sheetDefaultStorageNotice'),
      footerText: tr('sheetFooterText'),
    };
  });

  readonly svgPreview = computed<string>(() => {
    return generateEmergencyKitSvg(
      this.options(),
      this.ephemeralChecksum(),
      this.sheetLabels()
    );
  });

  readonly sanitizedSvg = computed<SafeHtml>(() => {
    const cleanSvg = sanitizeSvgMarkup(this.svgPreview());
    return this.sanitizer.bypassSecurityTrustHtml(cleanSvg);
  });

  private readonly activeObjectUrls: string[] = [];
  private checksumRequestId = 0;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly sanitizer: DomSanitizer,
    private readonly i18n: I18nService
  ) {
    // Reactive checksum synchronization (runs initially and on every options change)
    effect(() => {
      const opts = this.options();
      const reqId = ++this.checksumRequestId;
      void computeTemplateHash(opts).then((hash) => {
        if (reqId === this.checksumRequestId) {
          this.ephemeralChecksum.set(hash);
        }
      });
    });
  }

  async syncChecksum(): Promise<string> {
    const reqId = ++this.checksumRequestId;
    const hash = await computeTemplateHash(this.options());
    if (reqId === this.checksumRequestId) {
      this.ephemeralChecksum.set(hash);
    }
    return hash;
  }

  loadPreset(preset: 'comprehensive' | 'crypto_vault'): void {
    this.activePreset.set(preset);
    this.errorMessage.set(null);
    if (preset === 'crypto_vault') {
      this.options.set(JSON.parse(JSON.stringify(SAMPLE_CRYPTO_VAULT_OPTIONS)));
    } else {
      this.options.set(JSON.parse(JSON.stringify(DEFAULT_EMERGENCY_KIT_OPTIONS)));
    }
  }

  updateKitTitle(title: string): void {
    this.options.update((o) => ({ ...o, kitTitle: title }));
  }

  updateCustodian(custodian: string): void {
    this.options.update((o) => ({ ...o, vaultCustodian: custodian }));
  }

  updateFormat(format: PaperFormat): void {
    this.options.update((o) => ({ ...o, paperFormat: format }));
  }

  updateWordCount(count: 12 | 24): void {
    this.options.update((o) => ({ ...o, seedPhraseWordCount: count }));
  }

  updateInstructions(instructions: string): void {
    this.options.update((o) => ({ ...o, additionalInstructions: instructions }));
  }

  toggleOption(key: keyof EmergencyRecoveryKitOptions): void {
    this.options.update((o) => ({ ...o, [key]: !o[key] }));
  }

  resetToDefaults(): void {
    this.errorMessage.set(null);
    this.loadPreset('comprehensive');
  }

  printSheet(): void {
    window.print();
  }

  async copyFingerprint(): Promise<void> {
    try {
      await navigator.clipboard?.writeText(this.ephemeralChecksum());
      this.copiedFingerprint.set(true);
      this.clearCopyTimer();
      this.copyTimer = setTimeout(() => {
        this.copiedFingerprint.set(false);
        this.copyTimer = null;
      }, 2000);
    } catch {
      // Clipboard API unavailable or denied
    }
  }

  async downloadPdf(): Promise<void> {
    if (this.isExporting()) return;
    this.errorMessage.set(null);
    this.isExporting.set(true);

    try {
      const langCode = this.i18n.currentLang().code;
      const pdfLabels = LATIN1_PDF_LOCALES.has(langCode)
        ? this.sheetLabels()
        : undefined;
      const result = await generateEmergencyKitPdf(
        this.options(),
        this.ephemeralChecksum(),
        pdfLabels
      );
      this.triggerDownload(result.blob, result.fileName);
    } catch (err: unknown) {
      const fallbackMsg = this.i18n.t('tools.emergencyRecoveryKit.exportError');
      this.errorMessage.set(
        fallbackMsg && fallbackMsg !== 'tools.emergencyRecoveryKit.exportError'
          ? fallbackMsg
          : err instanceof Error
            ? err.message
            : 'Failed to generate PDF.'
      );
    } finally {
      this.isExporting.set(false);
    }
  }

  private triggerDownload(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    this.activeObjectUrls.push(url);

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Immediate cleanup as per Directive 4
    URL.revokeObjectURL(url);
    const idx = this.activeObjectUrls.indexOf(url);
    if (idx !== -1) {
      this.activeObjectUrls.splice(idx, 1);
    }
  }

  private clearCopyTimer(): void {
    if (this.copyTimer !== null) {
      clearTimeout(this.copyTimer);
      this.copyTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.clearCopyTimer();
    for (const url of this.activeObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.activeObjectUrls.length = 0;
  }
}
