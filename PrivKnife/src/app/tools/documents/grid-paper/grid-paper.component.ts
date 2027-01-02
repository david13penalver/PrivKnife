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
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Badge } from '../../../components/badge/badge';
import { Card } from '../../../components/card/card';
import { I18nService, TranslatePipe } from '../../../core/i18n';
import { sanitizeSvgMarkup } from '../../../core/security/markup-sanitizer';
import {
  createDefaultOptions,
  generatePaperPdf,
  generatePaperSvg,
  getPaperDimensionsMm,
} from './engine';
import { POPULAR_PAPER_PRESETS } from './test-fixtures';
import {
  GridPaperOptions,
  GridStyle,
  PAPER_COLOR_PRESETS,
} from './types';

const STORAGE_KEY = 'privknife_grid_paper_settings';

function clampRange(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

@Component({
  selector: 'app-grid-paper',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Card, FormsModule, TranslatePipe],
  templateUrl: './grid-paper.component.html',
  styleUrl: './grid-paper.component.scss',
})
export class GridPaperComponent implements OnInit {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = inject(I18nService);

  protected readonly Math = Math;
  readonly presets = POPULAR_PAPER_PRESETS;
  readonly colorPresets = PAPER_COLOR_PRESETS;

  readonly options = signal<GridPaperOptions>(createDefaultOptions());
  readonly isGenerating = signal<boolean>(false);
  readonly showDownloadModal = signal<boolean>(false);
  readonly activeMobileTab = signal<'controls' | 'preview'>('controls');
  readonly saveFeedback = signal<string>('');

  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  readonly previewSvg = computed<string>(() => generatePaperSvg(this.options()));

  readonly safePreviewSvg = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(sanitizeSvgMarkup(this.previewSvg()))
  );

  readonly paperDimensions = computed(() => {
    const opt = this.options();
    return getPaperDimensionsMm(opt.paperSize, opt.orientation, {
      width: opt.customWidth,
      height: opt.customHeight,
    });
  });

  readonly paperAspectRatio = computed(() => {
    const dim = this.paperDimensions();
    return `${dim.width} / ${dim.height}`;
  });

  readonly paperSummary = computed(() => {
    const opt = this.options();
    const key =
      opt.gridStyle === 'dot'
        ? 'tools.gridPaper.patternDot'
        : opt.gridStyle === 'square'
          ? 'tools.gridPaper.patternSquare'
          : opt.gridStyle === 'isometric'
            ? 'tools.gridPaper.patternIsometric'
            : opt.gridStyle === 'hexagonal'
              ? 'tools.gridPaper.patternHexagonal'
              : 'tools.gridPaper.patternRuled';
    return `${this.i18n.t(key)} • ${opt.paperSize.toUpperCase()} • ${opt.spacing}mm`;
  });

  ngOnInit(): void {
    this.loadSettingsFromStorage();
    this.destroyRef.onDestroy(() => {
      if (this.feedbackTimer) {
        clearTimeout(this.feedbackTimer);
      }
    });
  }

  presetName(id: string): string {
    return this.i18n.t(`tools.gridPaper.preset_${id.replace(/-/g, '_')}`);
  }

  presetDesc(id: string): string {
    return this.i18n.t(`tools.gridPaper.presetDesc_${id.replace(/-/g, '_')}`);
  }

  setGridStyle(style: GridStyle): void {
    this.updateOption('gridStyle', style);
  }

  updateOption<K extends keyof GridPaperOptions>(key: K, value: GridPaperOptions[K]): void {
    let nextValue: GridPaperOptions[K] = value;
    switch (key) {
      case 'spacing':
        nextValue = clampRange(value as number, 1, 40, 5) as GridPaperOptions[K];
        break;
      case 'strokeOpacity':
        nextValue = clampRange(value as number, 0.1, 1, 0.75) as GridPaperOptions[K];
        break;
      case 'dotRadius':
        nextValue = clampRange(value as number, 0.1, 1.5, 0.35) as GridPaperOptions[K];
        break;
      case 'strokeWidth':
        nextValue = clampRange(value as number, 0.1, 2.5, 0.5) as GridPaperOptions[K];
        break;
      case 'majorInterval':
        nextValue = Math.round(clampRange(value as number, 2, 20, 5)) as GridPaperOptions[K];
        break;
      case 'majorStrokeWidth':
        nextValue = clampRange(value as number, 0.4, 3, 1) as GridPaperOptions[K];
        break;
      case 'marginTop':
      case 'marginBottom':
      case 'marginLeft':
      case 'marginRight':
        nextValue = clampRange(value as number, 0, 100, 10) as GridPaperOptions[K];
        break;
      case 'customWidth':
      case 'customHeight':
        nextValue = clampRange(value as number, 50, 1000, 210) as GridPaperOptions[K];
        break;
    }

    this.options.update((curr) => ({
      ...curr,
      [key]: nextValue,
    }));
  }

  applyPreset(presetId: string): void {
    const preset = this.presets.find((p) => p.id === presetId);
    if (preset) {
      this.options.update((curr) => ({
        ...curr,
        ...preset.options,
      }));
    }
  }

  saveSettingsToStorage(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.options()));
        if (this.feedbackTimer) {
          clearTimeout(this.feedbackTimer);
        }
        this.saveFeedback.set(this.i18n.t('tools.gridPaper.settingsSaved'));
        this.feedbackTimer = setTimeout(() => {
          this.saveFeedback.set('');
          this.feedbackTimer = null;
        }, 2500);
      } catch {
        // Storage limit or blocked
      }
    }
  }

  loadSettingsFromStorage(): void {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          this.options.set({
            ...createDefaultOptions(),
            ...parsed,
          });
        } catch {
          // Ignore parse errors
        }
      }
    }
  }

  resetToDefault(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
    this.options.set(createDefaultOptions());
  }

  async downloadPdf(): Promise<void> {
    this.isGenerating.set(true);
    try {
      const { blob } = await generatePaperPdf(this.options());
      const fileName = `grid-paper-${this.options().gridStyle}-${this.options().paperSize}.pdf`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      URL.revokeObjectURL(url);
      this.showDownloadModal.set(true);
    } finally {
      this.isGenerating.set(false);
    }
  }

  downloadSvg(): void {
    const svgStr = generatePaperSvg(this.options());
    const blob = new Blob([svgStr], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grid-paper-${this.options().gridStyle}-${this.options().paperSize}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
  }

  printSheet(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  closeDownloadModal(): void {
    this.showDownloadModal.set(false);
  }

  setMobileTab(tab: 'controls' | 'preview'): void {
    this.activeMobileTab.set(tab);
  }
}
