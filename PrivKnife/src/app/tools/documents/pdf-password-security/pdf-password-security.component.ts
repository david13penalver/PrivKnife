import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Card, Dropzone, ProgressBar } from '../../../components';
import { TranslatePipe } from '../../../core/i18n';
import {
  evaluatePasswordStrength,
  generateStrongPassword,
  inspectPdfEncryption,
  protectPdf,
  unlockPdf,
  validateProtectOptions,
} from './engine';
import { createSyntheticPdf } from './test-fixtures';
import {
  PasswordStrengthReport,
  PdfEncryptionInfo,
  PdfModifyPermission,
  PdfPasswordSecurityResult,
  PdfPasswordWorkerRequest,
  PdfPasswordWorkerResponse,
  PdfPrintPermission,
  PdfProtectOptions,
  PdfSecurityErrorCode,
  PdfSecurityMode,
} from './types';

const LARGE_FILE_THRESHOLD_BYTES = 100 * 1024 * 1024;

const ERROR_CODE_KEYS: Record<PdfSecurityErrorCode, string> = {
  INVALID_INPUT: 'tools.pdfPasswordSecurity.errInvalidPdf',
  INVALID_OPTIONS: 'tools.pdfPasswordSecurity.errInvalidOptions',
  WRONG_PASSWORD: 'tools.pdfPasswordSecurity.errWrongPassword',
  ALREADY_UNENCRYPTED: 'tools.pdfPasswordSecurity.errAlreadyUnencrypted',
  INVALID_PDF: 'tools.pdfPasswordSecurity.errInvalidPdf',
  WASM_LOAD_ERROR: 'tools.pdfPasswordSecurity.errWasmLoad',
  WORKER_ERROR: 'tools.pdfPasswordSecurity.errWorkerFailed',
};

const STRENGTH_GRADE_KEYS: Record<PasswordStrengthReport['grade'], string> = {
  empty: 'tools.pdfPasswordSecurity.gradeEmpty',
  weak: 'tools.pdfPasswordSecurity.gradeWeak',
  fair: 'tools.pdfPasswordSecurity.gradeFair',
  strong: 'tools.pdfPasswordSecurity.gradeStrong',
  excellent: 'tools.pdfPasswordSecurity.gradeExcellent',
};

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

@Component({
  selector: 'app-pdf-password-security',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    Card,
    Dropzone,
    ProgressBar,
    TranslatePipe,
  ],
  templateUrl: './pdf-password-security.component.html',
  styleUrl: './pdf-password-security.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfPasswordSecurityComponent implements OnDestroy {
  readonly mode = signal<PdfSecurityMode>('protect');

  readonly pdfBytes = signal<Uint8Array | null>(null);
  readonly pdfFileName = signal<string>('document.pdf');
  readonly pdfSizeBytes = signal<number>(0);
  readonly encryptionInfo = signal<PdfEncryptionInfo | null>(null);

  readonly userPassword = signal<string>('');
  readonly confirmPassword = signal<string>('');
  readonly ownerPassword = signal<string>('');
  readonly unlockPassword = signal<string>('');

  readonly showUserPassword = signal<boolean>(false);
  readonly showOwnerPassword = signal<boolean>(false);
  readonly showUnlockPassword = signal<boolean>(false);

  readonly keyLength = signal<128 | 256>(256);
  readonly allowPrint = signal<PdfPrintPermission>('full');
  readonly allowModify = signal<PdfModifyPermission>('none');
  readonly allowExtractText = signal<boolean>(false);
  readonly allowAccessibility = signal<boolean>(true);

  readonly isProcessing = signal<boolean>(false);
  readonly progressPercent = signal<number>(0);
  readonly progressStage = signal<string>('');
  readonly errorMessage = signal<string | null>(null);
  readonly largeFileWarning = signal<boolean>(false);
  readonly lastResult = signal<PdfPasswordSecurityResult | null>(null);
  private readonly lastExportSignature = signal<string | null>(null);

  private activeWorker: Worker | null = null;
  private activeWorkerCancel: (() => void) | null = null;
  private createdObjectUrls = new Set<string>();

  readonly formattedInputSize = computed(() =>
    formatFileSize(this.pdfSizeBytes())
  );

  readonly formattedOutputSize = computed(() => {
    const res = this.lastResult();
    return res?.success ? formatFileSize(res.fileSize) : '';
  });

  readonly passwordStrength = computed<PasswordStrengthReport>(() =>
    evaluatePasswordStrength(this.userPassword())
  );

  readonly passwordsMismatch = computed<boolean>(() => {
    const userPw = this.userPassword();
    return userPw.length > 0 && this.confirmPassword() !== userPw;
  });

  readonly currentProtectOptions = computed<PdfProtectOptions>(() => ({
    userPassword: this.userPassword(),
    ownerPassword: this.ownerPassword(),
    keyLength: this.keyLength(),
    allowPrint: this.allowPrint(),
    allowModify: this.allowModify(),
    allowExtractText: this.allowExtractText(),
    allowAccessibility: this.allowAccessibility(),
  }));

  private readonly currentProtectSignature = computed<string>(() =>
    JSON.stringify({
      name: this.pdfFileName(),
      size: this.pdfSizeBytes(),
      options: this.currentProtectOptions(),
    })
  );

  readonly isResultStale = computed<boolean>(() => {
    const res = this.lastResult();
    const sig = this.lastExportSignature();
    return Boolean(
      res?.success &&
        res.mode === 'protect' &&
        sig &&
        sig !== this.currentProtectSignature()
    );
  });

  readonly canProtect = computed<boolean>(() => {
    if (!this.pdfBytes() || this.isProcessing()) return false;
    if (this.encryptionInfo()?.requiresUserPassword) return false;
    if (this.passwordsMismatch()) return false;
    return validateProtectOptions(this.currentProtectOptions());
  });

  readonly canUnlock = computed<boolean>(() => {
    if (!this.pdfBytes() || this.isProcessing()) return false;
    const info = this.encryptionInfo();
    if (info && !info.isEncrypted) return false;
    if (info?.requiresUserPassword && this.unlockPassword().length === 0) {
      return false;
    }
    return true;
  });

  ngOnDestroy(): void {
    this.cancelActiveWorker();
    this.revokeAllObjectUrls();
    this.clearSecretSignals();
    this.pdfBytes.set(null);
    this.lastResult.set(null);
    this.lastExportSignature.set(null);
  }

  strengthGradeKey(grade: PasswordStrengthReport['grade']): string {
    return STRENGTH_GRADE_KEYS[grade];
  }

  setMode(nextMode: PdfSecurityMode): void {
    this.mode.set(nextMode);
    this.errorMessage.set(null);
    this.lastResult.set(null);
    this.lastExportSignature.set(null);
  }

  setKeyLength(bits: number | string): void {
    this.keyLength.set(Number(bits) === 128 ? 128 : 256);
  }

  toggleShowUserPassword(): void {
    this.showUserPassword.update((v) => !v);
  }

  toggleShowOwnerPassword(): void {
    this.showOwnerPassword.update((v) => !v);
  }

  toggleShowUnlockPassword(): void {
    this.showUnlockPassword.update((v) => !v);
  }

  applyGeneratedPassword(): void {
    const pw = generateStrongPassword(20);
    this.userPassword.set(pw);
    this.confirmPassword.set(pw);
    this.showUserPassword.set(true);
  }

  async useProtectedResultInUnlock(): Promise<void> {
    const res = this.lastResult();
    if (!res?.success || res.mode !== 'protect' || !res.bytes) return;
    const copy = new Uint8Array(res.bytes);
    const file = new File([copy.buffer as ArrayBuffer], res.fileName, {
      type: 'application/pdf',
    });
    this.setMode('unlock');
    await this.onFileDropped([file]);
  }

  async onFileDropped(files: File[]): Promise<void> {
    if (!files || files.length === 0) return;
    const file = files[0];
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      this.largeFileWarning.set(false);
      this.errorMessage.set('tools.pdfPasswordSecurity.errInvalidPdf');
      return;
    }

    this.errorMessage.set(null);
    this.lastResult.set(null);
    this.lastExportSignature.set(null);
    this.largeFileWarning.set(file.size > LARGE_FILE_THRESHOLD_BYTES);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await this.runInspect(bytes);
      this.pdfBytes.set(bytes);
      this.pdfFileName.set(file.name);
      this.pdfSizeBytes.set(file.size || bytes.byteLength);
      this.encryptionInfo.set(info);
    } catch {
      this.pdfBytes.set(null);
      this.pdfSizeBytes.set(0);
      this.encryptionInfo.set(null);
      this.largeFileWarning.set(false);
      this.errorMessage.set('tools.pdfPasswordSecurity.errInspectFailed');
    }
  }

  async loadSamplePdf(): Promise<void> {
    const bytes = await createSyntheticPdf(2);
    const sample = new File([bytes.buffer as ArrayBuffer], 'sample-confidential.pdf', {
      type: 'application/pdf',
    });
    await this.onFileDropped([sample]);
  }

  async processProtect(): Promise<void> {
    const bytes = this.pdfBytes();
    if (!bytes || !this.canProtect()) return;

    this.isProcessing.set(true);
    this.progressPercent.set(5);
    this.progressStage.set('Initializing QPDF WASM encryption');
    this.errorMessage.set(null);
    this.lastResult.set(null);
    this.lastExportSignature.set(null);
    const sig = this.currentProtectSignature();

    try {
      const result = await this.runSecurityWorker({
        type: 'protect',
        pdfBytes: bytes,
        fileName: this.pdfFileName(),
        options: this.currentProtectOptions(),
      });
      this.lastResult.set(result);
      if (result.success) {
        this.lastExportSignature.set(sig);
      } else {
        this.errorMessage.set(
          this.mapErrorCodeKey(result.errorCode, 'tools.pdfPasswordSecurity.errProtectFailed')
        );
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        this.errorMessage.set('tools.pdfPasswordSecurity.errCancelled');
      } else {
        this.errorMessage.set('tools.pdfPasswordSecurity.errProtectFailed');
      }
    } finally {
      this.isProcessing.set(false);
    }
  }

  async processUnlock(): Promise<void> {
    const bytes = this.pdfBytes();
    if (!bytes || !this.canUnlock()) return;

    this.isProcessing.set(true);
    this.progressPercent.set(5);
    this.progressStage.set('Initializing QPDF WASM decryption');
    this.errorMessage.set(null);
    this.lastResult.set(null);
    this.lastExportSignature.set(null);

    try {
      const result = await this.runSecurityWorker({
        type: 'unlock',
        pdfBytes: bytes,
        fileName: this.pdfFileName(),
        options: { password: this.unlockPassword() },
      });
      this.lastResult.set(result);
      if (!result.success) {
        this.errorMessage.set(
          this.mapErrorCodeKey(result.errorCode, 'tools.pdfPasswordSecurity.errUnlockFailed')
        );
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        this.errorMessage.set('tools.pdfPasswordSecurity.errCancelled');
      } else {
        this.errorMessage.set('tools.pdfPasswordSecurity.errUnlockFailed');
      }
    } finally {
      this.isProcessing.set(false);
    }
  }

  cancelProcessing(): void {
    this.cancelActiveWorker();
    this.isProcessing.set(false);
    this.errorMessage.set('tools.pdfPasswordSecurity.errCancelled');
  }

  downloadResult(): void {
    const res = this.lastResult();
    if (!res?.success || !res.blob) return;

    const url = URL.createObjectURL(res.blob);
    this.createdObjectUrls.add(url);

    const a = document.createElement('a');
    a.href = url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      URL.revokeObjectURL(url);
      this.createdObjectUrls.delete(url);
    }, 150);
  }

  reset(): void {
    this.cancelActiveWorker();
    this.revokeAllObjectUrls();
    this.clearSecretSignals();

    this.pdfBytes.set(null);
    this.pdfFileName.set('document.pdf');
    this.pdfSizeBytes.set(0);
    this.encryptionInfo.set(null);
    this.showUserPassword.set(false);
    this.showOwnerPassword.set(false);
    this.showUnlockPassword.set(false);

    this.keyLength.set(256);
    this.allowPrint.set('full');
    this.allowModify.set('none');
    this.allowExtractText.set(false);
    this.allowAccessibility.set(true);

    this.isProcessing.set(false);
    this.progressPercent.set(0);
    this.progressStage.set('');
    this.errorMessage.set(null);
    this.largeFileWarning.set(false);
    this.lastResult.set(null);
    this.lastExportSignature.set(null);
  }

  private mapErrorCodeKey(code: PdfSecurityErrorCode | undefined, fallback: string): string {
    return code ? ERROR_CODE_KEYS[code] ?? fallback : fallback;
  }

  private clearSecretSignals(): void {
    this.userPassword.set('');
    this.confirmPassword.set('');
    this.ownerPassword.set('');
    this.unlockPassword.set('');
  }

  private async runInspect(bytes: Uint8Array): Promise<PdfEncryptionInfo> {
    if (typeof Worker !== 'undefined') {
      try {
        return await this.runWorkerInspect(bytes);
      } catch {
        // Fallback when Worker runtime is unavailable (e.g., restricted tests)
      }
    }
    return inspectPdfEncryption(bytes);
  }

  private runWorkerInspect(pdfBytes: Uint8Array): Promise<PdfEncryptionInfo> {
    this.cancelActiveWorker();
    return new Promise((resolve, reject) => {
      let settled = false;
      const settleResolve = (info: PdfEncryptionInfo) => {
        if (settled) return;
        settled = true;
        this.activeWorkerCancel = null;
        this.terminateWorker();
        resolve(info);
      };
      const settleReject = (err: unknown) => {
        if (settled) return;
        settled = true;
        this.activeWorkerCancel = null;
        this.terminateWorker();
        reject(err);
      };

      this.activeWorkerCancel = () => {
        settleReject(new DOMException('Cancelled by user', 'AbortError'));
      };

      try {
        const worker = new Worker(new URL('./worker', import.meta.url), {
          type: 'module',
        });
        this.activeWorker = worker;

        worker.onmessage = (event: MessageEvent<PdfPasswordWorkerResponse>) => {
          const msg = event.data;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'inspect_done') {
            if (msg.info) {
              settleResolve(msg.info);
            } else {
              settleReject(new Error(msg.error || 'Failed to inspect PDF.'));
            }
          }
        };

        worker.onerror = (err) => {
          settleReject(err);
        };

        worker.onmessageerror = () => {
          settleReject(new Error('Worker message error during inspection.'));
        };

        const req: PdfPasswordWorkerRequest = { type: 'inspect', pdfBytes };
        worker.postMessage(req);
      } catch (err) {
        settleReject(err);
      }
    });
  }

  private async runSecurityWorker(
    request: Extract<PdfPasswordWorkerRequest, { type: 'protect' | 'unlock' }>
  ): Promise<PdfPasswordSecurityResult> {
    if (typeof Worker !== 'undefined') {
      try {
        return await new Promise<PdfPasswordSecurityResult>((resolve, reject) => {
          this.cancelActiveWorker();
          let settled = false;
          const settleResolve = (result: PdfPasswordSecurityResult) => {
            if (settled) return;
            settled = true;
            this.activeWorkerCancel = null;
            this.terminateWorker();
            resolve(result);
          };
          const settleReject = (err: unknown) => {
            if (settled) return;
            settled = true;
            this.activeWorkerCancel = null;
            this.terminateWorker();
            reject(err);
          };

          this.activeWorkerCancel = () => {
            settleReject(new DOMException('Cancelled by user', 'AbortError'));
          };

          try {
            const worker = new Worker(new URL('./worker', import.meta.url), {
              type: 'module',
            });
            this.activeWorker = worker;

            worker.onmessage = (
              event: MessageEvent<PdfPasswordWorkerResponse>
            ) => {
              const msg = event.data;
              if (!msg || typeof msg !== 'object') return;
              if (msg.type === 'progress') {
                this.progressPercent.set(msg.percent);
                this.progressStage.set(msg.stage);
                return;
              }
              if (msg.type === 'done' && msg.result && typeof msg.result.success === 'boolean') {
                settleResolve(msg.result);
              }
            };

            worker.onerror = (err) => {
              settleReject(err);
            };

            worker.onmessageerror = () => {
              settleReject(new Error('Worker message error.'));
            };

            worker.postMessage(request);
          } catch (err) {
            settleReject(err);
          }
        });
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        // Fallback when Worker runtime is unavailable
      }
    }

    const onProgress = (percent: number, stage: string) => {
      this.progressPercent.set(percent);
      this.progressStage.set(stage);
    };

    if (request.type === 'protect') {
      return protectPdf(request.pdfBytes, request.fileName, request.options, {
        onProgress,
      });
    }
    return unlockPdf(request.pdfBytes, request.fileName, request.options, {
      onProgress,
    });
  }

  private cancelActiveWorker(): void {
    if (this.activeWorkerCancel) {
      this.activeWorkerCancel();
    } else {
      this.terminateWorker();
    }
  }

  private terminateWorker(): void {
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
  }

  private revokeAllObjectUrls(): void {
    for (const url of this.createdObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.createdObjectUrls.clear();
  }
}
