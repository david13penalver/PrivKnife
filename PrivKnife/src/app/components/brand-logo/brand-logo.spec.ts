import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrandLogo } from './brand-logo';

describe('BrandLogo Component', () => {
  let fixture: ComponentFixture<BrandLogo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandLogo],
    }).compileComponents();

    fixture = TestBed.createComponent(BrandLogo);
    fixture.detectChanges();
  });

  it('should render the red rounded square and white tick SVG without Swiss flag emoji', () => {
    const el = fixture.nativeElement as HTMLElement;
    const svg = el.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('viewBox')).toBe('0 0 64 64');
    expect(el.textContent || '').not.toContain('🇨🇭');

    const tick = svg?.querySelector('path');
    expect(tick?.getAttribute('d')).toBe('M18.5 33.5 L28 43 L46.5 22');
    expect(tick?.getAttribute('stroke')).toBe('#ffffff');
  });

  it('should default to decorative md (36px) size and scale for sm, lg, and numeric inputs', () => {
    const el = fixture.nativeElement as HTMLElement;
    const wrapper = el.querySelector('.c-brand-logo');
    const svg = el.querySelector('svg');

    expect(wrapper?.getAttribute('aria-hidden')).toBe('true');
    expect(wrapper?.getAttribute('role')).toBeNull();
    expect(svg?.getAttribute('width')).toBe('36');
    expect(svg?.getAttribute('height')).toBe('36');

    fixture.componentRef.setInput('size', 'sm');
    fixture.detectChanges();
    expect(svg?.getAttribute('width')).toBe('24');

    fixture.componentRef.setInput('size', 'lg');
    fixture.detectChanges();
    expect(svg?.getAttribute('width')).toBe('56');

    fixture.componentRef.setInput('size', 80);
    fixture.detectChanges();
    expect(svg?.getAttribute('width')).toBe('80');
  });

  it('should expose role="img" and aria-label when non-decorative', () => {
    fixture.componentRef.setInput('decorative', false);
    fixture.componentRef.setInput('label', 'PrivKnife brand emblem');
    fixture.detectChanges();

    const wrapper = (fixture.nativeElement as HTMLElement).querySelector('.c-brand-logo');
    expect(wrapper?.getAttribute('aria-hidden')).toBeNull();
    expect(wrapper?.getAttribute('role')).toBe('img');
    expect(wrapper?.getAttribute('aria-label')).toBe('PrivKnife brand emblem');
  });
});
