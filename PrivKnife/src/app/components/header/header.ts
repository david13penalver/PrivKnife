import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Badge } from '../badge/badge';
import { BrandLogo } from '../brand-logo/brand-logo';
import { Button } from '../button/button';
import { LangSelector } from '../lang-selector/lang-selector';
import { TranslatePipe } from '../../core/i18n';

const THEME_STORAGE_KEY = 'privknife_theme';

@Component({
  selector: 'app-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Badge, BrandLogo, Button, LangSelector, TranslatePipe],
  template: `
    <header class="c-header">
      <div class="c-header__inner">
        <a class="c-header__brand" routerLink="/">
          <app-brand-logo class="c-header__logo" size="md" [decorative]="true" />
          <div>
            <div class="c-header__title">{{ 'header.title' | translate }}</div>
            <div class="c-header__tagline">{{ 'header.tagline' | translate }}</div>
          </div>
        </a>

        <div class="c-header__actions">
          <app-badge variant="privacy" [dot]="true">
            {{ 'common.inBrowserBadge' | translate }}
          </app-badge>

          <app-lang-selector />

          <app-button
            variant="ghost"
            size="small"
            (clicked)="toggleTheme()"
            [attr.aria-label]="isDarkMode() ? ('common.themeLight' | translate) : ('common.themeDark' | translate)">
            {{ isDarkMode() ? ('common.themeLight' | translate) : ('common.themeDark' | translate) }}
          </app-button>
        </div>
      </div>
    </header>
  `,
})
export class Header {
  protected readonly isDarkMode = signal<boolean>(this.resolveInitialDarkMode());

  constructor() {
    this.applyTheme(this.isDarkMode());
  }

  protected toggleTheme(): void {
    const nextMode = !this.isDarkMode();
    this.isDarkMode.set(nextMode);
    this.applyTheme(nextMode);
    this.persistTheme(nextMode);
  }

  private resolveInitialDarkMode(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    try {
      const saved = window.localStorage?.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // Ignore storage access errors in restricted contexts
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  }

  private applyTheme(isDark: boolean): void {
    if (typeof document === 'undefined') {
      return;
    }
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  private persistTheme(isDark: boolean): void {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.localStorage?.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }
}
