import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { SvgTo3dExtruderComponent } from './svg-to-3d-extruder.component';
import { STARTER_SVG_PRESETS } from './test-fixtures';

describe('SvgTo3dExtruderComponent (Spec 158 — Seam 3)', () => {
  let component: SvgTo3dExtruderComponent;
  let fixture: ComponentFixture<SvgTo3dExtruderComponent>;
  let i18n: I18nService;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let xhrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    fetchSpy = vi.spyOn(globalThis, 'fetch');
    xhrSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');

    await TestBed.configureTestingModule({
      imports: [SvgTo3dExtruderComponent],
      providers: [I18nService],
    }).compileComponents();

    i18n = TestBed.inject(I18nService);
    await i18n.loadEnglishTools('svgTo3dExtruder');
    await i18n.setLanguage('en');

    fixture = TestBed.createComponent(SvgTo3dExtruderComponent);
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

  it('renders privacy badge, localized title, and starter shield SVG layers', async () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.c-badge--privacy')?.textContent).toContain('100% In-Browser');
    expect(el.querySelector('.c-header__title')?.textContent).toContain(
      'SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker'
    );
    expect(component.options().layers.length).toBe(3);
    expect(component.metrics()?.activeColorCount).toBe(4);

    await i18n.setLanguage('es');
    fixture.detectChanges();
    expect(el.querySelector('.c-header__title')?.textContent).toContain(
      'Conversor de SVG y Logotipos a Letrero 3D, Llavero e Insignia Multicolor'
    );
  });

  it('switches presets, edits layer visibility, and ingests uploaded .svg files without network calls', async () => {
    component.applyStarterPreset(STARTER_SVG_PRESETS[1]);
    await new Promise((r) => setTimeout(r, 40));
    fixture.detectChanges();
    expect(component.options().mode).toBe('flush_inlay');

    const firstLayerId = component.options().layers[0].id;
    component.updateLayer(firstLayerId, { visible: false });
    await new Promise((r) => setTimeout(r, 140));
    fixture.detectChanges();
    expect(component.options().layers[0].visible).toBe(false);

    const svgText = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><rect x="5" y="5" width="40" height="40" fill="#EF4444"/></svg>';
    const file = new File([svgText], 'badge.svg', { type: 'image/svg+xml' });
    component.onFilesSelected([file]);
    await new Promise((r) => setTimeout(r, 60));
    fixture.detectChanges();
    expect(component.activeFileName()).toBe('badge.svg');
    expect(component.options().layers.length).toBe(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrSpy).not.toHaveBeenCalled();
  });

  it('exports .3mf with paired ObjectURL cleanup', async () => {
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-svg-3mf');
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    component.download('3mf');
    await new Promise((r) => setTimeout(r, 80));

    expect(createSpy).toHaveBeenCalled();
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-svg-3mf');
    expect(component.createdObjectUrls.length).toBe(0);

    clickSpy.mockRestore();
    createSpy.mockRestore();
    revokeSpy.mockRestore();
  });
});
