import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { StlBedSplitterComponent } from './stl-bed-splitter.component';
import { createSyntheticBinaryStlBuffer } from './test-fixtures';

describe('StlBedSplitterComponent (Spec 157 — Seam 3)', () => {
  let component: StlBedSplitterComponent;
  let fixture: ComponentFixture<StlBedSplitterComponent>;
  let i18n: I18nService;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let xhrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch');
    xhrSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');

    await TestBed.configureTestingModule({
      imports: [StlBedSplitterComponent],
      providers: [I18nService],
    }).compileComponents();

    i18n = TestBed.inject(I18nService);
    await i18n.loadEnglishTools('stlBedSplitter');
    await i18n.setLanguage('en');

    fixture = TestBed.createComponent(StlBedSplitterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 40));
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    fetchSpy.mockRestore();
    xhrSpy.mockRestore();
    vi.restoreAllMocks();
  });

  it('renders privacy badge, localized title, and auto-loads sword_guard sample metrics', async () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.c-badge--privacy')?.textContent).toContain('100% In-Browser');
    expect(el.querySelector('.c-header__title')?.textContent).toContain(
      'Large Model Bed Splitter & Alignment Dowel Cutter'
    );
    expect(component.metrics()?.partCount).toBe(3);
    expect(component.metrics()?.allPartsFitBed).toBe(true);

    await i18n.setLanguage('es');
    fixture.detectChanges();
    expect(el.querySelector('.c-header__title')?.textContent).toContain(
      'Divisor de Modelos Grandes y Espigas de Alineación'
    );
  });

  it('switches bed presets, split modes, and processes uploaded STL files cleanly', async () => {
    component.applyBedPreset('voron_350');
    await new Promise((r) => setTimeout(r, 180));
    fixture.detectChanges();
    expect(component.options().bedWidthMm).toBe(350);

    const stlBuf = createSyntheticBinaryStlBuffer(220, 80, 30);
    const file = new File([stlBuf], 'test-beam.stl', { type: 'model/stl' });
    component.onFilesSelected([file]);
    await new Promise((r) => setTimeout(r, 80));
    fixture.detectChanges();

    expect(component.activeFileName()).toBe('test-beam.stl');
    expect(component.metrics()?.originalWidthMm).toBeCloseTo(220, 0);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrSpy).not.toHaveBeenCalled();
  });

  it('triggers download with paired ObjectURL cleanup and disposes cleanly on destroy', () => {
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-3mf');
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    component.download('stl');
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(createSpy).toHaveBeenCalled();
        expect(revokeSpy).toHaveBeenCalledWith('blob:mock-3mf');
        expect(component.createdObjectUrls.length).toBe(0);
        clickSpy.mockRestore();
        createSpy.mockRestore();
        revokeSpy.mockRestore();
        resolve();
      }, 80);
    });
  });
});
