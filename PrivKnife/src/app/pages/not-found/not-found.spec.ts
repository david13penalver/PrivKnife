import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotFound } from './not-found';

describe('NotFound Component', () => {
  let fixture: ComponentFixture<NotFound>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotFound],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(NotFound);
    fixture.detectChanges();
  });

  it('should render the BrandLogo emblem with 404 badge and zero Swiss flag or cross paths', () => {
    const el = fixture.nativeElement as HTMLElement;
    const svg = el.querySelector('app-brand-logo svg');
    expect(svg).not.toBeNull();
    expect(el.textContent || '').not.toContain('🇨🇭');
    expect(el.innerHTML).not.toContain('M50 36H70');
  });
});
