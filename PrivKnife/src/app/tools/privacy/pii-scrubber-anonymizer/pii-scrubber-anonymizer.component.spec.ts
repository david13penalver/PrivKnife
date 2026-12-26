import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { stubClipboard } from '../../../core/testing/clipboard-mock';
import { PiiScrubberAnonymizerComponent } from './pii-scrubber-anonymizer.component';
import {
  createSyntheticLogFile,
  SAMPLE_SERVER_LOG,
} from './test-fixtures';

describe('PiiScrubberAnonymizerComponent (Seam 2 & 4)', () => {
  let clipboardCleanup: (() => void) | undefined;
  let component: PiiScrubberAnonymizerComponent;
  let fixture: ComponentFixture<PiiScrubberAnonymizerComponent>;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let xhrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    fetchSpy = vi.spyOn(window, 'fetch');
    xhrSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');

    await TestBed.configureTestingModule({
      imports: [PiiScrubberAnonymizerComponent],
      providers: [I18nService],
    }).compileComponents();

    const i18n = TestBed.inject(I18nService);
    await i18n.setLanguage('en');
    await i18n.loadEnglishTools('piiScrubberAnonymizer');

    fixture = TestBed.createComponent(PiiScrubberAnonymizerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    clipboardCleanup?.();
    clipboardCleanup = undefined;
    fetchSpy.mockRestore();
    xhrSpy.mockRestore();
    vi.unstubAllGlobals();
    fixture.destroy();
  });

  describe('Initialization & Reactive State', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default PII scrubbing options', () => {
      expect(component.scrubEmails()).toBe(true);
      expect(component.scrubPhoneNumbers()).toBe(true);
      expect(component.scrubIpAddresses()).toBe(true);
      expect(component.scrubCreditCards()).toBe(true);
      expect(component.scrubSsnNationalIds()).toBe(true);
      expect(component.scrubApiTokens()).toBe(true);
      expect(component.redactionMode()).toBe('replacement_tag');
      expect(component.outputFormat()).toBe('txt');
      expect(component.lastResult()).toBeNull();
    });
  });

  describe('Controls & Options Updates', () => {
    it('should update redaction mode', () => {
      component.setRedactionMode('mask_characters');
      expect(component.redactionMode()).toBe('mask_characters');

      component.setRedactionMode('salted_hash_pseudonym');
      expect(component.redactionMode()).toBe('salted_hash_pseudonym');
    });

    it('should toggle PII entity filters', () => {
      component.toggleEntity('scrubEmails');
      expect(component.scrubEmails()).toBe(false);

      component.toggleEntity('scrubIpAddresses');
      expect(component.scrubIpAddresses()).toBe(false);
    });

    it('should update output format between txt, csv, and json', () => {
      component.setOutputFormat('csv');
      expect(component.outputFormat()).toBe('csv');

      component.setOutputFormat('json');
      expect(component.outputFormat()).toBe('json');
    });
  });

  describe('Sample Data & File Handling', () => {
    it('should populate input with sample server log', () => {
      component.loadSampleData();
      expect(component.inputText()).toContain('alice@acme.corp');
      expect(component.inputText()).toContain('192.168.1.45');
      expect(component.outputFormat()).toBe('txt');
    });

    it('should populate input with sample CSV and switch output format to csv', () => {
      component.loadSampleCsvData();
      expect(component.inputText()).toContain('id,name,email,ip,phone');
      expect(component.outputFormat()).toBe('csv');
    });

    it('should accept uploaded file and read content, and clear via clearSelectedFile', async () => {
      const file = createSyntheticLogFile('auth.log');
      await component.handleFileSelected(file);

      expect(component.selectedFile()).toBeTruthy();
      expect(component.selectedFile()?.name).toBe('auth.log');
      expect(component.inputText()).toContain('alice@acme.corp');

      component.clearSelectedFile();
      expect(component.selectedFile()).toBeNull();
      expect(component.inputText()).toBe('');
      expect(component.lastResult()).toBeNull();
    });
  });

  describe('Scrubbing, Stale Detection & Deliverable Export', () => {
    it('should scrub PII from text and produce sanitized deliverable', async () => {
      component.inputText.set(SAMPLE_SERVER_LOG);
      await component.scrubData();

      expect(component.lastResult()).toBeTruthy();
      expect(component.lastResult()?.success).toBe(true);
      expect(component.lastResult()?.sanitizedText).toContain('[EMAIL_REDACTED]');
      expect(component.lastResult()?.auditStats.totalRedactions).toBeGreaterThan(0);
      expect(component.isResultStale()).toBe(false);

      component.setOutputFormat('json');
      expect(component.isResultStale()).toBe(true);
      expect(component.downloadFormatLabel()).toBe('TXT');
    });

    it('should trigger browser download on valid result', async () => {
      const clickSpy = vi.fn();
      const origCreateElement = document.createElement.bind(document);
      vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        const el = origCreateElement(tag);
        if (tag === 'a') {
          el.click = clickSpy;
        }
        return el;
      });

      component.inputText.set(SAMPLE_SERVER_LOG);
      await component.scrubData();

      component.downloadDeliverable();
      expect(clickSpy).toHaveBeenCalled();
    });

    it('should copy sanitized content to clipboard', async () => {
      const writeTextSpy = vi.fn().mockResolvedValue(undefined);
      clipboardCleanup = stubClipboard(writeTextSpy);

      component.inputText.set(SAMPLE_SERVER_LOG);
      await component.scrubData();

      await component.copyToClipboard();
      expect(writeTextSpy).toHaveBeenCalled();
    });
  });

  describe('Web Worker Progress & Validation Handling', () => {
    it('should track worker progress updates and avoid main-thread fallback on validation errors', async () => {
      const terminateSpy = vi.fn();
      const fallbackSpy = vi.spyOn(
        component as unknown as { scrubInProcess: () => Promise<unknown> },
        'scrubInProcess'
      );

      class MockWorker {
        onmessage: ((ev: MessageEvent) => void) | null = null;
        onerror: ((ev: ErrorEvent) => void) | null = null;
        terminate = terminateSpy;

        postMessage(data: { id: number }): void {
          queueMicrotask(() => {
            this.onmessage?.({
              data: { id: data.id, type: 'progress', percent: 55 },
            } as MessageEvent);
            expect(component.progressPercent()).toBe(55);
            expect(terminateSpy).not.toHaveBeenCalled();

            queueMicrotask(() => {
              this.onmessage?.({
                data: {
                  id: data.id,
                  type: 'error',
                  error: 'Invalid custom regex pattern: bad syntax',
                },
              } as MessageEvent);
            });
          });
        }
      }

      vi.stubGlobal('Worker', MockWorker as unknown as typeof Worker);

      component.inputText.set('test line');
      await component.scrubData();

      expect(terminateSpy).toHaveBeenCalledTimes(1);
      expect(fallbackSpy).not.toHaveBeenCalled();
      expect(component.errorMessage()).toContain('Invalid custom regex');
      fallbackSpy.mockRestore();
    });
  });

  describe('Memory Hygiene & Disposal', () => {
    it('should not call URL.createObjectURL during handleFileSelected (DEFECT-49-07)', async () => {
      const createSpy = vi.spyOn(URL, 'createObjectURL');
      const file = createSyntheticLogFile('clean.log');
      await component.handleFileSelected(file);

      expect(createSpy).not.toHaveBeenCalled();
      createSpy.mockRestore();
    });

    it('should revoke created object URLs upon reset and destroy', async () => {
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
      const file = createSyntheticLogFile();
      await component.handleFileSelected(file);
      await component.scrubData();

      component.downloadDeliverable();
      component.resetToDefaults();
      expect(revokeSpy).toHaveBeenCalled();
    });
  });

  describe('Custom Regex Input & Error Feedback (DEFECT-49-02, DEFECT-49-05)', () => {
    it('should bind customRegexPatterns to #customRegexInput and display customMatchesRedacted in audit grid', async () => {
      const inputEl = fixture.nativeElement.querySelector('#customRegexInput') as HTMLInputElement;
      expect(inputEl).toBeTruthy();

      inputEl.value = 'EMP-\\d{4}';
      inputEl.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(component.customRegexPatterns()).toBe('EMP-\\d{4}');

      component.inputText.set('User EMP-9821 logged in');
      await component.scrubData();
      fixture.detectChanges();

      expect(component.lastResult()?.auditStats.customMatchesRedacted).toBe(1);
      const auditGrid = fixture.nativeElement.querySelector('.c-audit-grid');
      expect(auditGrid?.textContent).toContain('Custom');
    });

    it('should catch validation error and display alert banner when salt is empty in pseudonym mode', async () => {
      component.inputText.set('Some user alice@acme.corp');
      component.setRedactionMode('salted_hash_pseudonym');
      component.customSalt.set('');
      fixture.detectChanges();

      await component.scrubData();
      fixture.detectChanges();

      expect(component.errorMessage()).toContain('salt');
      const alertEl = fixture.nativeElement.querySelector('.c-alert--danger');
      expect(alertEl).toBeTruthy();
      expect(alertEl.textContent).toContain('salt');
    });

    it('should catch invalid custom regex syntax, clear stale output, and display alert banner', async () => {
      component.inputText.set(SAMPLE_SERVER_LOG);
      await component.scrubData();
      expect(component.lastResult()).toBeTruthy();

      component.customRegexPatterns.set('[unclosed');
      fixture.detectChanges();

      await component.scrubData();
      fixture.detectChanges();

      expect(component.lastResult()).toBeNull();
      expect(component.errorMessage()).toMatch(/invalid.*regex/i);
      const alertEl = fixture.nativeElement.querySelector('.c-alert--danger');
      expect(alertEl).toBeTruthy();
    });
  });

  describe('Privacy & Zero-Exfiltration Guard', () => {
    it('should scrub PII and export without dispatching any network requests', async () => {
      component.inputText.set(SAMPLE_SERVER_LOG);
      component.setRedactionMode('replacement_tag');
      await component.scrubData();
      component.downloadDeliverable();

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(xhrSpy).not.toHaveBeenCalled();
    });
  });
});
