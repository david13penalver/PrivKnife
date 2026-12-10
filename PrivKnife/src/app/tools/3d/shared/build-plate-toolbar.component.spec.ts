import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { evaluateBuildPlateFit, profileForPreset } from './build-plate-fit';
import { BuildPlateProfileService } from './build-plate-profile.service';
import { BuildPlateToolbarComponent } from './build-plate-toolbar.component';

describe('BuildPlateToolbarComponent & ProfileService (Spec 166 — Seam 2)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('persists printer bed preset selection to localStorage and handles SecurityError gracefully', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });

    const service = TestBed.inject(BuildPlateProfileService);
    service.setPreset('a1_mini');
    expect(service.profile()).toMatchObject({ presetId: 'a1_mini', widthMm: 180, depthMm: 180 });
    expect(store.get('privknife:printer-bed-profile')).toContain('a1_mini');

    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {},
    });
    expect(() => service.setPreset('prusa_mk4')).not.toThrow();
    expect(service.profile().presetId).toBe('prusa_mk4');
  });

  it('renders localized fit status, custom inputs, and Bed Splitter link on overflow', async () => {
    const i18n = TestBed.inject(I18nService);
    await i18n.setLanguage('en');

    const service = TestBed.inject(BuildPlateProfileService);
    service.setPreset('bambu_256');

    const fixture = TestBed.createComponent(BuildPlateToolbarComponent);
    const overFit = evaluateBuildPlateFit(
      { widthMm: 280, depthMm: 190, heightMm: 30 },
      profileForPreset('bambu_256')
    );
    fixture.componentRef.setInput('fit', overFit);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Exceeds Bed');
    expect(text).toContain('+24mm X');
    const splitLink = fixture.nativeElement.querySelector('.c-build-plate-bar__split-link');
    expect(splitLink).toBeTruthy();

    service.setPreset('custom');
    fixture.detectChanges();
    const customInputs = fixture.nativeElement.querySelectorAll('.c-build-plate-bar__input');
    expect(customInputs.length).toBe(3);

    fixture.destroy();
  });
});
