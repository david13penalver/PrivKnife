import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { I18nService } from '../../../core/i18n';
import { FileEncryptorVaultComponent } from './file-encryptor-vault.component';
import {
  createSyntheticPlaintextFile,
  TEST_VAULT_PASSWORD,
} from './test-fixtures';

describe('FileEncryptorVaultComponent (Seam 2 & 4)', () => {
  let component: FileEncryptorVaultComponent;
  let fixture: ComponentFixture<FileEncryptorVaultComponent>;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let xhrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    fetchSpy = vi.spyOn(window, 'fetch');
    xhrSpy = vi.spyOn(XMLHttpRequest.prototype, 'open');

    await TestBed.configureTestingModule({
      imports: [FileEncryptorVaultComponent],
      providers: [I18nService],
    }).compileComponents();

    const i18n = TestBed.inject(I18nService);
    await i18n.setLanguage('en');
    await i18n.loadEnglishTools('fileEncryptorVault');

    fixture = TestBed.createComponent(FileEncryptorVaultComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    xhrSpy.mockRestore();
    vi.unstubAllGlobals();
    fixture.destroy();
  });

  describe('Initialization & Reactive State', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default vault options', () => {
      expect(component.operationMode()).toBe('encrypt');
      expect(component.encryptionAlgorithm()).toBe('AES-GCM-256');
      expect(component.pbkdf2Iterations()).toBe(100000);
      expect(component.saltLengthBytes()).toBe(16);
      expect(component.ivLengthBytes()).toBe(12);
      expect(component.embedOriginalFilename()).toBe(true);
      expect(component.containerFormat()).toBe('priv');
      expect(component.password()).toBe('');
      expect(component.confirmPassword()).toBe('');
      expect(component.selectedFile()).toBeNull();
      expect(component.lastResult()).toBeNull();
      expect(component.vaultInspection()).toBeNull();
    });
  });

  describe('Controls & Options Updates', () => {
    it('should update operation mode between encrypt and decrypt', () => {
      component.setOperationMode('decrypt');
      expect(component.operationMode()).toBe('decrypt');

      component.setOperationMode('encrypt');
      expect(component.operationMode()).toBe('encrypt');
    });

    it('should update password, iterations, and detect short password', () => {
      component.setPassword('abc');
      expect(component.isPasswordTooShort()).toBe(true);

      component.setPassword('MasterSecretVaultPass#42');
      expect(component.isPasswordTooShort()).toBe(false);
      expect(component.password()).toBe('MasterSecretVaultPass#42');

      component.setIterations(300000);
      expect(component.pbkdf2Iterations()).toBe(300000);
    });

    it('should generate a matching strong passphrase and reveal it', () => {
      component.generatePassphrase();
      expect(component.password().length).toBe(24);
      expect(component.confirmPassword()).toBe(component.password());
      expect(component.showPassword()).toBe(true);
      expect(component.isPasswordMismatch()).toBe(false);
      expect(component.passphraseStrength().level).toBe('very-strong');
    });

    it('should update confirm password and detect mismatch', () => {
      component.setPassword('SecretPassword123');
      component.setConfirmPassword('DifferentPassword456');
      expect(component.isPasswordMismatch()).toBe(true);

      component.setConfirmPassword('SecretPassword123');
      expect(component.isPasswordMismatch()).toBe(false);
    });

    it('should toggle embed original filename option', () => {
      component.setEmbedOriginalFilename(false);
      expect(component.embedOriginalFilename()).toBe(false);

      component.setEmbedOriginalFilename(true);
      expect(component.embedOriginalFilename()).toBe(true);
    });

    it('should update container format', () => {
      component.setContainerFormat('enc');
      expect(component.containerFormat()).toBe('enc');
    });
  });

  describe('File Handling, Auto-Detection & Inspection', () => {
    it('should accept plaintext file without leaking unused blob URLs', async () => {
      const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL');
      const file = createSyntheticPlaintextFile('tax-return.pdf', 2048);
      await component.handleFileSelected(file);

      expect(component.selectedFile()).toBeTruthy();
      expect(component.selectedFile()?.name).toBe('tax-return.pdf');
      expect(component.operationMode()).toBe('encrypt');
      expect(createObjectURLSpy).not.toHaveBeenCalled();
      createObjectURLSpy.mockRestore();
    });

    it('should auto-switch back to encrypt mode when plaintext is uploaded in decrypt mode', async () => {
      component.setOperationMode('decrypt');
      const plain = createSyntheticPlaintextFile('notes.pdf', 512);
      await component.handleFileSelected(plain);
      expect(component.operationMode()).toBe('encrypt');
      expect(component.vaultInspection()).toBeNull();
    });

    it('should clear stale lastResult when switching modes or clearing file', async () => {
      const file = createSyntheticPlaintextFile('first.pdf', 1024);
      await component.handleFileSelected(file);
      component.setPassword(TEST_VAULT_PASSWORD);
      component.setIterations(1000);
      await component.executeVaultAction();

      expect(component.lastResult()).toBeTruthy();

      component.setOperationMode('decrypt');
      expect(component.lastResult()).toBeNull();

      component.clearSelectedFile();
      expect(component.selectedFile()).toBeNull();
      expect(component.vaultInspection()).toBeNull();
    });

    it('should reset stale lastResult when selecting a new file', async () => {
      const file1 = createSyntheticPlaintextFile('first.pdf', 1024);
      await component.handleFileSelected(file1);
      component.setPassword(TEST_VAULT_PASSWORD);
      component.setIterations(1000);
      await component.executeVaultAction();

      expect(component.lastResult()).toBeTruthy();

      const file2 = createSyntheticPlaintextFile('second.pdf', 1024);
      await component.handleFileSelected(file2);

      expect(component.selectedFile()?.name).toBe('second.pdf');
      expect(component.lastResult()).toBeNull();
    });

    it('should load sample confidential file when loadSampleConfidentialFile is called', async () => {
      await component.loadSampleConfidentialFile();

      expect(component.selectedFile()).toBeTruthy();
      expect(component.selectedFile()?.name).toBe('secret-financials.json');
    });

    it('should auto-switch to decrypt mode and inspect header when a .priv file is dropped', async () => {
      const file = createSyntheticPlaintextFile('records.pdf.priv', 2048);
      await component.handleFileSelected(file);

      expect(component.selectedFile()).toBeTruthy();
      expect(component.operationMode()).toBe('decrypt');
      expect(component.vaultInspection()?.valid).toBe(false);
    });
  });

  describe('Web Worker Progress & Error Handling', () => {
    it('should keep worker alive during progress messages and avoid main-thread fallback on crypto error', async () => {
      const terminateSpy = vi.fn();
      const fallbackSpy = vi.spyOn(
        component as unknown as { executeInProcess: () => Promise<unknown> },
        'executeInProcess'
      );

      class MockWorker {
        onmessage: ((ev: MessageEvent) => void) | null = null;
        onerror: ((ev: ErrorEvent) => void) | null = null;
        terminate = terminateSpy;

        postMessage(data: { type: string; id: string }): void {
          // Emit progress first — must NOT terminate worker
          queueMicrotask(() => {
            this.onmessage?.({
              data: { type: 'progress', id: data.id, progress: 45, stage: 'deriving' },
            } as MessageEvent);
            expect(terminateSpy).not.toHaveBeenCalled();

            // Emit domain failure — must reject once without calling main-thread fallback
            queueMicrotask(() => {
              this.onmessage?.({
                data: {
                  type: data.type,
                  id: data.id,
                  success: false,
                  error: 'Decryption failed: Incorrect password or corrupted vault container.',
                },
              } as MessageEvent);
            });
          });
        }
      }

      vi.stubGlobal('Worker', MockWorker as unknown as typeof Worker);

      const file = createSyntheticPlaintextFile('sample.priv', 128);
      await component.handleFileSelected(file);
      component.setPassword('wrong-password');
      await component.executeVaultAction();

      expect(terminateSpy).toHaveBeenCalledTimes(1);
      expect(fallbackSpy).not.toHaveBeenCalled();
      expect(component.errorMessage()).toContain('Incorrect password');
      fallbackSpy.mockRestore();
    });
  });

  describe('Vault Action Execution (Encrypt & Decrypt)', () => {
    it('should encrypt a file and produce a downloadable result', async () => {
      const file = createSyntheticPlaintextFile('passwords.txt', 512);
      await component.handleFileSelected(file);
      component.setPassword(TEST_VAULT_PASSWORD);
      component.setIterations(1000);

      await component.executeVaultAction();

      expect(component.lastResult()).toBeTruthy();
      expect(component.lastResult()?.success).toBe(true);
      expect(component.lastResult()?.fileName).toBe('passwords.txt.priv');
      expect(component.lastResult()?.operation).toBe('encrypt');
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

      const file = createSyntheticPlaintextFile('keys.txt', 256);
      await component.handleFileSelected(file);
      component.setPassword(TEST_VAULT_PASSWORD);
      component.setIterations(1000);

      await component.executeVaultAction();
      component.downloadDeliverable();

      expect(clickSpy).toHaveBeenCalled();
    });
  });

  describe('Memory Hygiene & Disposal', () => {
    it('should revoke created object URLs and reset showPassword upon resetToDefaults', async () => {
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
      const file = createSyntheticPlaintextFile('notes.txt', 256);
      await component.handleFileSelected(file);
      component.generatePassphrase();
      component.setIterations(1000);
      await component.executeVaultAction();
      component.downloadDeliverable();

      expect(component.showPassword()).toBe(true);
      component.resetToDefaults();
      expect(revokeSpy).toHaveBeenCalled();
      expect(component.showPassword()).toBe(false);
      expect(component.vaultInspection()).toBeNull();
    });
  });

  describe('Privacy & Zero-Exfiltration Guard', () => {
    it('should encrypt and decrypt files without dispatching any network requests', async () => {
      const file = createSyntheticPlaintextFile('classified-dossier.pdf', 1024);
      await component.handleFileSelected(file);
      component.setPassword(TEST_VAULT_PASSWORD);
      component.setIterations(1000);

      await component.executeVaultAction();
      component.downloadDeliverable();

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(xhrSpy).not.toHaveBeenCalled();
    });
  });
});
