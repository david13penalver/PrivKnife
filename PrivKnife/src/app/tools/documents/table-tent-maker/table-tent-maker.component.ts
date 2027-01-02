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
import { I18nService, TranslatePipe } from '../../../core/i18n';
import {
  calculateTentGeometry,
  generateQrDataUri,
  generateTableTentPdf,
} from './engine';
import {
  DEFAULT_TENT_CONFIG,
  TENT_PRESETS,
  THEME_PRESETS,
} from './test-fixtures';
import {
  FontFamily,
  Orientation,
  PanelContent,
  PaperFormat,
  TableTentConfig,
  TentFoldType,
  TentGeometry,
} from './types';

@Component({
  selector: 'app-table-tent-maker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Card, FormsModule, TranslatePipe],
  templateUrl: './table-tent-maker.component.html',
  styleUrl: './table-tent-maker.component.scss',
})
export class TableTentMakerComponent {
  private readonly i18n = inject(I18nService);

  readonly presets = TENT_PRESETS;
  readonly themes = THEME_PRESETS;

  readonly config = signal<TableTentConfig>({
    ...DEFAULT_TENT_CONFIG,
    frontPanel: { ...DEFAULT_TENT_CONFIG.frontPanel },
    backPanel: { ...DEFAULT_TENT_CONFIG.backPanel },
  });

  readonly generatingPdf = signal<boolean>(false);
  readonly showDownloadModal = signal<boolean>(false);
  readonly activeMobileTab = signal<'controls' | 'preview'>('controls');
  readonly activePanelTab = signal<'front' | 'back'>('front');

  readonly frontQrPreview = signal<string>('');
  readonly backQrPreview = signal<string>('');

  readonly geometry = computed<TentGeometry>(() =>
    calculateTentGeometry(this.config())
  );

  readonly effectiveBackPanel = computed<PanelContent>(() =>
    this.config().mirrorPanels
      ? this.config().frontPanel
      : this.config().backPanel
  );

  readonly sheetAspectRatio = computed<string>(() => {
    const geo = this.geometry();
    return `${geo.pageWidthMm} / ${geo.pageHeightMm}`;
  });

  readonly previewFontFamily = computed<string>(() => {
    switch (this.config().fontFamily) {
      case 'times':
        return "Georgia, 'Times New Roman', serif";
      case 'courier':
        return "'Courier New', Courier, monospace";
      default:
        return "'Helvetica Neue', Arial, sans-serif";
    }
  });

  readonly validationWarning = computed<string | null>(() => {
    const cfg = this.config();
    const panel =
      this.activePanelTab() === 'front' || cfg.mirrorPanels
        ? cfg.frontPanel
        : cfg.backPanel;
    if (!panel.title.trim()) {
      return this.i18n.t('tools.tableTentMaker.warnEmptyTitle');
    }
    if (cfg.includeQrCode && !(panel.qrUrl || '').trim()) {
      return this.i18n.t('tools.tableTentMaker.warnEmptyQr');
    }
    return null;
  });

  readonly previewTitle = computed<string>(() => {
    const cfg = this.config();
    const geo = this.geometry();
    const fold =
      cfg.foldType === 'bi-fold'
        ? this.i18n.t('tools.tableTentMaker.foldBiFold')
        : this.i18n.t('tools.tableTentMaker.foldTriFold');
    return this.i18n.t('tools.tableTentMaker.previewTitle', {
      format: cfg.paperFormat.toUpperCase(),
      width: geo.pageWidthMm,
      height: geo.pageHeightMm,
      fold,
    });
  });

  constructor() {
    effect((onCleanup) => {
      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      const cfg = this.config();
      const frontUrl = (cfg.frontPanel.qrUrl || '').trim();
      const backUrl = (this.effectiveBackPanel().qrUrl || '').trim();
      const textColor = cfg.theme.textColor;

      if (!frontUrl) {
        this.frontQrPreview.set('');
      }
      if (!backUrl) {
        this.backQrPreview.set('');
      }

      if (!frontUrl && !backUrl) return;

      void (async () => {
        if (frontUrl && backUrl && (cfg.mirrorPanels || frontUrl === backUrl)) {
          try {
            const uri = await generateQrDataUri(frontUrl, textColor);
            if (!cancelled) {
              this.frontQrPreview.set(uri);
              this.backQrPreview.set(uri);
            }
          } catch {
            // ignore preview error
          }
          return;
        }

        if (frontUrl) {
          try {
            const uri = await generateQrDataUri(frontUrl, textColor);
            if (!cancelled) {
              this.frontQrPreview.set(uri);
            }
          } catch {
            // ignore preview error
          }
        }

        if (backUrl) {
          try {
            const uri = await generateQrDataUri(backUrl, textColor);
            if (!cancelled) {
              this.backQrPreview.set(uri);
            }
          } catch {
            // ignore preview error
          }
        }
      })();
    });
  }

  presetName(id: string): string {
    return this.i18n.t(`tools.tableTentMaker.preset_${id.replace(/-/g, '_')}`);
  }

  presetDesc(id: string): string {
    return this.i18n.t(`tools.tableTentMaker.presetDesc_${id.replace(/-/g, '_')}`);
  }

  themeName(id: string): string {
    return this.i18n.t(`tools.tableTentMaker.theme_${id.replace(/-/g, '_')}`);
  }

  setMobileTab(tab: 'controls' | 'preview'): void {
    this.activeMobileTab.set(tab);
  }

  applyPreset(presetId: string): void {
    const preset = this.presets.find((p) => p.id === presetId);
    if (!preset) return;

    this.config.update((c) => ({
      ...c,
      foldType: DEFAULT_TENT_CONFIG.foldType,
      mirrorPanels: DEFAULT_TENT_CONFIG.mirrorPanels,
      theme: DEFAULT_TENT_CONFIG.theme,
      fontFamily: DEFAULT_TENT_CONFIG.fontFamily,
      showTableNumberBadge: DEFAULT_TENT_CONFIG.showTableNumberBadge,
      includeQrCode: DEFAULT_TENT_CONFIG.includeQrCode,
      ...preset.config,
      paperFormat: c.paperFormat,
      orientation: c.orientation,
      showFoldLines: c.showFoldLines,
      showCutMarks: c.showCutMarks,
      frontPanel: preset.config.frontPanel
        ? { ...preset.config.frontPanel }
        : { ...c.frontPanel },
      backPanel: preset.config.backPanel
        ? { ...preset.config.backPanel }
        : { ...c.backPanel },
    }));
  }

  setPaperFormat(paperFormat: PaperFormat): void {
    this.config.update((c) => ({ ...c, paperFormat }));
  }

  setOrientation(orientation: Orientation): void {
    this.config.update((c) => ({ ...c, orientation }));
  }

  setFoldType(foldType: TentFoldType): void {
    this.config.update((c) => ({ ...c, foldType }));
  }

  setTheme(themeId: string): void {
    const th = this.themes.find((t) => t.id === themeId);
    if (th) {
      this.config.update((c) => ({ ...c, theme: th }));
    }
  }

  setFontFamily(fontFamily: FontFamily): void {
    this.config.update((c) => ({ ...c, fontFamily }));
  }

  updateFrontContent(field: keyof PanelContent, val: string): void {
    this.config.update((c) => ({
      ...c,
      frontPanel: {
        ...c.frontPanel,
        [field]: val,
      },
    }));
  }

  updateBackContent(field: keyof PanelContent, val: string): void {
    this.config.update((c) => ({
      ...c,
      backPanel: {
        ...c.backPanel,
        [field]: val,
      },
    }));
  }

  updateActivePanel(field: keyof PanelContent, val: string): void {
    if (this.config().mirrorPanels || this.activePanelTab() === 'front') {
      this.updateFrontContent(field, val);
    } else {
      this.updateBackContent(field, val);
    }
  }

  toggleMirrorPanels(): void {
    this.config.update((c) => ({ ...c, mirrorPanels: !c.mirrorPanels }));
  }

  toggleFoldLines(): void {
    this.config.update((c) => ({ ...c, showFoldLines: !c.showFoldLines }));
  }

  toggleCutMarks(): void {
    this.config.update((c) => ({ ...c, showCutMarks: !c.showCutMarks }));
  }

  toggleTableNumberBadge(): void {
    this.config.update((c) => ({
      ...c,
      showTableNumberBadge: !c.showTableNumberBadge,
    }));
  }

  toggleQrCode(): void {
    this.config.update((c) => ({ ...c, includeQrCode: !c.includeQrCode }));
  }

  async downloadPdf(): Promise<void> {
    this.generatingPdf.set(true);
    try {
      const result = await generateTableTentPdf(this.config());
      const url = URL.createObjectURL(result.blob);

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `table-tent-${this.config().foldType}.pdf`;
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
      ...DEFAULT_TENT_CONFIG,
      frontPanel: { ...DEFAULT_TENT_CONFIG.frontPanel },
      backPanel: { ...DEFAULT_TENT_CONFIG.backPanel },
    });
  }
}
