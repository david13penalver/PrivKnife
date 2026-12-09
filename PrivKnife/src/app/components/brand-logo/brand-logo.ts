import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BrandLogoSize = 'sm' | 'md' | 'lg';

const SIZE_MAP: Record<BrandLogoSize, number> = {
  sm: 24,
  md: 36,
  lg: 56,
};

let nextBrandLogoId = 0;

/**
 * Reusable PrivKnife brand emblem: rounded crimson square with a bold white checkmark.
 */
@Component({
  selector: 'app-brand-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="c-brand-logo"
      [attr.role]="decorative() ? null : 'img'"
      [attr.aria-hidden]="decorative() ? 'true' : null"
      [attr.aria-label]="decorative() ? null : label()">
      <svg
        class="c-brand-logo__svg"
        [attr.width]="pixelSize()"
        [attr.height]="pixelSize()"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true">
        <defs>
          <linearGradient [attr.id]="gradientId" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f43f5e" />
            <stop offset="100%" stop-color="#be123c" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="14" [attr.fill]="'url(#' + gradientId + ')'" />
        <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="13.25" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1.5" />
        <path
          d="M18.5 33.5 L28 43 L46.5 22"
          stroke="#ffffff"
          stroke-width="7.5"
          stroke-linecap="round"
          stroke-linejoin="round" />
      </svg>
    </span>
  `,
})
export class BrandLogo {
  readonly size = input<BrandLogoSize | number>('md');
  readonly decorative = input<boolean>(true);
  readonly label = input<string>('PrivKnife');

  protected readonly gradientId = `pk-brand-red-${++nextBrandLogoId}`;

  protected readonly pixelSize = computed<number>(() => {
    const val = this.size();
    return typeof val === 'number' ? val : (SIZE_MAP[val] ?? 36);
  });
}
