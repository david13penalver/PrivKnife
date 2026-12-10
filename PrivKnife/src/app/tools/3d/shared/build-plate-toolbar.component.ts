import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { I18nService, TranslatePipe } from '../../../core/i18n';
import { BuildPlateProfileService } from './build-plate-profile.service';
import { BUILD_PLATE_PRESETS, BuildPlateFitResult, BuildPlatePresetId } from './build-plate-types';

@Component({
  selector: 'app-build-plate-toolbar',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  templateUrl: './build-plate-toolbar.component.html',
  styleUrl: './build-plate-toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuildPlateToolbarComponent {
  private readonly profileService = inject(BuildPlateProfileService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router, { optional: true });

  readonly fit = input<BuildPlateFitResult | null>(null);
  readonly hideSplitterLink = input<boolean>(false);
  readonly presets = BUILD_PLATE_PRESETS;
  readonly profile = this.profileService.profile;

  readonly overflowText = computed(() => {
    const f = this.fit();
    if (!f || !f.active || f.fits) return '';
    const parts: string[] = [];
    if (f.overflowXMm > 0) parts.push(`+${f.overflowXMm}mm X`);
    if (f.overflowYMm > 0) parts.push(`+${f.overflowYMm}mm Y`);
    if (f.overflowZMm > 0) parts.push(`+${f.overflowZMm}mm Z`);
    return parts.join(', ');
  });

  readonly statusMessage = computed(() => {
    const f = this.fit();
    const p = this.profile();
    if (!f || !f.active || p.presetId === 'none') {
      return this.i18n.t('common.buildPlate.off');
    }
    if (f.fits && f.fitsRotated90) {
      return `${this.i18n.t('common.buildPlate.fitsRotated')} (${p.widthMm}×${p.depthMm}×${p.heightMm} mm)`;
    }
    if (f.fits) {
      return `${this.i18n.t('common.buildPlate.fits')} ${p.widthMm}×${p.depthMm}×${p.heightMm} mm`;
    }
    const delta = this.overflowText();
    return delta
      ? `${this.i18n.t('common.buildPlate.exceeds')} (${delta})`
      : this.i18n.t('common.buildPlate.exceeds');
  });

  onPresetChange(presetId: BuildPlatePresetId): void {
    this.profileService.setPreset(presetId);
  }

  onCustomAxisChange(axis: 'widthMm' | 'depthMm' | 'heightMm', value: number): void {
    this.profileService.updateCustomDimensions({ [axis]: Number(value) });
  }

  onVolumeCageChange(checked: boolean): void {
    this.profileService.setShowVolumeCage(Boolean(checked));
  }

  openBedSplitter(event: Event): void {
    event.preventDefault();
    this.router?.navigateByUrl('/tools/stl-bed-splitter');
  }
}
