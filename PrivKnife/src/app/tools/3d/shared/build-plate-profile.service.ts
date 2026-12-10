import { Injectable, signal } from '@angular/core';
import { clampCustomProfile, profileForPreset } from './build-plate-fit';
import {
  BuildPlatePresetId,
  BuildPlateProfile,
  DEFAULT_BUILD_PLATE_PROFILE,
} from './build-plate-types';

const STORAGE_KEY = 'privknife:printer-bed-profile';

const VALID_PRESETS: readonly BuildPlatePresetId[] = [
  'none',
  'a1_mini',
  'ender3',
  'prusa_mk4',
  'bambu_256',
  'voron_300',
  'voron_350',
  'custom',
];

@Injectable({ providedIn: 'root' })
export class BuildPlateProfileService {
  readonly profile = signal<BuildPlateProfile>(this.loadInitial());

  setPreset(presetId: BuildPlatePresetId): void {
    const current = this.profile();
    const next =
      presetId === 'custom'
        ? clampCustomProfile({ ...current, presetId: 'custom' })
        : profileForPreset(presetId, current.showVolumeCage);
    this.commit(next);
  }

  updateCustomDimensions(
    patch: Partial<Pick<BuildPlateProfile, 'widthMm' | 'depthMm' | 'heightMm'>>
  ): void {
    const current = this.profile();
    const next = clampCustomProfile({
      ...current,
      ...patch,
      presetId: 'custom',
    });
    this.commit(next);
  }

  setShowVolumeCage(showVolumeCage: boolean): void {
    const current = this.profile();
    this.commit({ ...current, showVolumeCage });
  }

  private commit(profile: BuildPlateProfile): void {
    this.profile.set(profile);
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Safe fallback when storage is unavailable or blocked
    }
  }

  private loadInitial(): BuildPlateProfile {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_BUILD_PLATE_PROFILE };
      const parsed = JSON.parse(raw) as Partial<BuildPlateProfile>;
      if (!parsed || !VALID_PRESETS.includes(parsed.presetId as BuildPlatePresetId)) {
        return { ...DEFAULT_BUILD_PLATE_PROFILE };
      }
      if (parsed.presetId === 'custom') {
        return clampCustomProfile({
          presetId: 'custom',
          widthMm: Number(parsed.widthMm ?? 256),
          depthMm: Number(parsed.depthMm ?? 256),
          heightMm: Number(parsed.heightMm ?? 256),
          showVolumeCage: Boolean(parsed.showVolumeCage),
        });
      }
      return profileForPreset(parsed.presetId as BuildPlatePresetId, Boolean(parsed.showVolumeCage));
    } catch {
      return { ...DEFAULT_BUILD_PLATE_PROFILE };
    }
  }
}
