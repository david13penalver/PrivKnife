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
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { I18nService, TranslatePipe } from '../../../core/i18n';
import { sanitizeHtmlMarkup } from '../../../core/security/markup-sanitizer';
import {
  exportCheatsheetPdfBlob,
  generateCheatsheetPreviewHtml,
} from './engine';
import {
  DEFAULT_CHEATSHEET_CONFIG,
  GIT_CHEATSHEET_CONFIG,
  JAVASCRIPT_CHEATSHEET_CONFIG,
} from './test-fixtures';
import {
  CheatsheetConfig,
  CheatsheetPresetKey,
  ColumnCount,
  Orientation,
  PaperSize,
} from './types';

@Component({
  selector: 'app-markdown-cheatsheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Card, FormsModule, TranslatePipe],
  templateUrl: './markdown-cheatsheet.component.html',
  styleUrl: './markdown-cheatsheet.component.scss',
})
export class MarkdownCheatsheetComponent implements OnInit {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly STORAGE_KEY = 'privknife_markdown_cheatsheet_draft';
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  readonly config = signal<CheatsheetConfig>(this.clone(DEFAULT_CHEATSHEET_CONFIG));
  readonly activePreset = signal<CheatsheetPresetKey>('python');
  readonly copiedHtmlState = signal<boolean>(false);

  readonly validationWarning = computed<string | null>(() =>
    !this.config().markdownContent.trim()
      ? this.i18n.t('tools.markdownCheatsheet.warnEmptyMarkdown')
      : null
  );

  readonly previewBadgeText = computed<string>(() => {
    const cfg = this.config();
    const orientation =
      cfg.orientation === 'landscape'
        ? this.i18n.t('tools.markdownCheatsheet.orientLandscape')
        : this.i18n.t('tools.markdownCheatsheet.orientPortrait');
    return this.i18n.t('tools.markdownCheatsheet.previewBadge', {
      paper: cfg.paperSize.toUpperCase(),
      orientation,
      columns: cfg.columns,
    });
  });

  readonly renderedHtml = computed(() =>
    generateCheatsheetPreviewHtml(this.config(), {
      footerText: this.i18n.t('tools.markdownCheatsheet.footerText'),
      pageLabel: this.i18n.t('tools.markdownCheatsheet.pageLabel'),
    })
  );

  readonly safePreviewHtml = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(sanitizeHtmlMarkup(this.renderedHtml()))
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.copyTimer) {
        clearTimeout(this.copyTimer);
        this.copyTimer = null;
      }
    });
  }

  ngOnInit(): void {
    this.loadSavedDraft();
  }

  updateColumns(columns: ColumnCount): void {
    this.config.update((c) => {
      const next = { ...c, columns };
      this.saveDraft(next);
      return next;
    });
  }

  updatePaperSize(paperSize: PaperSize): void {
    this.config.update((c) => {
      const next = { ...c, paperSize };
      this.saveDraft(next);
      return next;
    });
  }

  updateOrientation(orientation: Orientation): void {
    this.config.update((c) => {
      const next = { ...c, orientation };
      this.saveDraft(next);
      return next;
    });
  }

  updateFontSize(fontSizePt: number): void {
    this.config.update((c) => {
      const next = { ...c, fontSizePt };
      this.saveDraft(next);
      return next;
    });
  }

  updateAccentColor(accentColor: string): void {
    this.config.update((c) => {
      const next = { ...c, accentColor };
      this.saveDraft(next);
      return next;
    });
  }

  updateIncludeFooter(includeFooter: boolean): void {
    this.config.update((c) => {
      const next = { ...c, includeFooter };
      this.saveDraft(next);
      return next;
    });
  }

  updateTitle(title: string): void {
    this.config.update((c) => {
      const next = { ...c, title };
      this.saveDraft(next);
      return next;
    });
  }

  updateSubtitle(subtitle: string): void {
    this.config.update((c) => {
      const next = { ...c, subtitle };
      this.saveDraft(next);
      return next;
    });
  }

  updateMarkdownContent(markdownContent: string): void {
    this.config.update((c) => {
      const next = { ...c, markdownContent };
      this.saveDraft(next);
      return next;
    });
  }

  loadPreset(preset: CheatsheetPresetKey): void {
    this.activePreset.set(preset);
    let target: CheatsheetConfig;
    switch (preset) {
      case 'git':
        target = GIT_CHEATSHEET_CONFIG;
        break;
      case 'javascript':
        target = JAVASCRIPT_CHEATSHEET_CONFIG;
        break;
      case 'python':
      default:
        target = DEFAULT_CHEATSHEET_CONFIG;
        break;
    }
    const cloned = this.clone(target);
    this.config.set(cloned);
    this.saveDraft(cloned);
  }

  insertSnippet(type: 'table' | 'code' | 'callout' | 'list'): void {
    let snippet = '';
    switch (type) {
      case 'table':
        snippet = '\n\n| Feature | Details |\n| :--- | :--- |\n| Item 1 | Description 1 |\n| Item 2 | Description 2 |\n';
        break;
      case 'code':
        snippet = '\n\n```python\ndef handler(event):\n    return {"status": "ok"}\n```\n';
        break;
      case 'callout':
        snippet = '\n\n> **Important**: Crucial exam or architecture tip here.\n';
        break;
      case 'list':
        snippet = '\n\n- Parameter A: Description\n- Parameter B: Description\n';
        break;
    }
    this.config.update((c) => {
      const next = { ...c, markdownContent: c.markdownContent + snippet };
      this.saveDraft(next);
      return next;
    });
  }

  resetToDefaults(): void {
    const fresh = this.clone(DEFAULT_CHEATSHEET_CONFIG);
    this.config.set(fresh);
    this.activePreset.set('python');
    this.saveDraft(fresh);
  }

  downloadPdf(): void {
    const blob = exportCheatsheetPdfBlob(this.config());
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.config().title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'cheatsheet'}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  printCheatsheet(): void {
    window.print();
  }

  async copyHtml(): Promise<void> {
    const html = this.renderedHtml();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(html);
      }
      if (this.copyTimer) {
        clearTimeout(this.copyTimer);
      }
      this.copiedHtmlState.set(true);
      this.copyTimer = setTimeout(() => {
        this.copiedHtmlState.set(false);
        this.copyTimer = null;
      }, 3000);
    } catch {
      // Ignore
    }
  }

  private saveDraft(cfg: CheatsheetConfig): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      // Ignore
    }
  }

  private loadSavedDraft(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.title && parsed.markdownContent) {
          this.config.set(parsed);
        }
      }
    } catch {
      // Ignore
    }
  }

  private clone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
  }
}
