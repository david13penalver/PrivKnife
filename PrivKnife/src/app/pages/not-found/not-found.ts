import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Badge } from '../../components/badge/badge';
import { BrandLogo } from '../../components/brand-logo/brand-logo';
import { Card } from '../../components/card/card';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Badge, BrandLogo, Card],
  template: `
    <div class="l-columns l-columns--1 g--margin-x-auto g--text-center" style="max-width: 640px;">
      <div class="l-columns__area g--margin-bottom-4">
        <div class="g--flex-center g--margin-bottom-3">
          <app-badge variant="danger">
            404 &bull; Not Found
          </app-badge>
        </div>

        <div class="g--margin-bottom-4">
          <div
            style="position: relative; display: inline-flex; align-items: center; justify-content: center; width: 120px; height: 120px; border-radius: 24px; background: rgba(225, 29, 72, 0.1);">
            <app-brand-logo [size]="80" [decorative]="true" />
            <span
              aria-hidden="true"
              style="position: absolute; top: 8px; right: 8px; min-width: 28px; height: 28px; padding: 0 6px; border-radius: 9999px; background: #0f172a; color: #f87171; border: 2px solid #ffffff; display: inline-flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 800; letter-spacing: -0.02em;">
              404
            </span>
          </div>
        </div>

        <h1>Page Not Found</h1>
        <p class="g--margin-top-3" style="color: var(--color-text-muted); font-size: 1.125rem;">
          The tool or page you are looking for does not exist, was moved, or is still being forged.
        </p>
      </div>

      <div class="l-columns__area g--margin-bottom-6">
        <app-card>
          <div card-header>
            <h2 style="font-size: 1.125rem;">Looking for a tool?</h2>
          </div>
          <div>
            <p>
              PrivKnife features 90+ client-side tools designed for privacy, performance, and offline capability.
            </p>
            <div class="g--flex-center g--margin-top-4" style="gap: 12px; flex-wrap: wrap;">
              <a routerLink="/" class="c-button c-button--primary">
                &larr; Back to Tools Showcase
              </a>
              <a routerLink="/privacy" class="c-button c-button--outline">
                Privacy Architecture
              </a>
              <a
                href="https://github.com/david13penalver/PrivKnife/issues"
                target="_blank"
                rel="noopener noreferrer"
                class="c-button c-button--outline">
                Report an Issue
              </a>
            </div>
          </div>
        </app-card>
      </div>
    </div>
  `,
})
export class NotFound {}
