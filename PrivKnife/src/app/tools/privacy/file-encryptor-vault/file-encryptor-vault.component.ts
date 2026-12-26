import { TranslatePipe } from '../../../core/i18n';
import { Component, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ContainerFormat,
  FileEncryptorVaultOptions,
  FileEncryptorVaultResult,
  FileEncryptorVaultWorkerRequest,
  FileEncryptorVaultWorkerResponse,
  VaultEncryptionAlgorithm,
  VaultHeaderInspection,
  VaultOperationMode,
  VaultProgressStage,
} from './types';
import {
  LARGE_FILE_WARNING_BYTES,
  createSampleConfidentialFile,
  decryptVaultToFile,
  encryptFileToVault,
  evaluatePassphraseStrength,
  generateStrongPassphrase,
  inspectVaultHeader,
  isPrivKnifeVaultContainer,
} from './engine';

class WorkerUnavailableError extends Error {}
class WorkerCancelledError extends Error {}

@Component({
  selector: 'app-file-encryptor-vault',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  templateUrl: './file-encryptor-vault.component.html',
  styleUrls: ['./file-encryptor-vault.component.scss'],
})
export class FileEncryptorVaultComponent implements OnDestroy {
  // Core state signals
  readonly operationMode = signal<VaultOperationMode>('encrypt');
  readonly encryptionAlgorithm = signal<VaultEncryptionAlgorithm>('AES-GCM-256');
  readonly pbkdf2Iterations = signal<number>(100000);
  readonly saltLengthBytes = signal<number>(16);
  readonly ivLengthBytes = signal<number>(12);
  readonly embedOriginalFilename = signal<boolean>(true);
  readonly containerFormat = signal<ContainerFormat>('priv');
  readonly password = signal<string>('');
  readonly confirmPassword = signal<string>('');
  readonly showPassword = signal<boolean>(false);

  readonly selectedFile = signal<{
    name: string;
    size: number;
    file: File;
    isVault: boolean;
  } | null>(null);

  readonly isDragOver = signal<boolean>(false);
  readonly isProcessing = signal<boolean>(false);
  readonly progressPercent = signal<number>(0);
  readonly progressStage = signal<VaultProgressStage>('deriving');
  readonly vaultInspection = signal<VaultHeaderInspection | null>(null);
  readonly copiedPassphrase = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly lastResult = signal<FileEncryptorVaultResult | null>(null);

  // Derived signals
  readonly passphraseStrength = computed(() =>
    evaluatePassphraseStrength(this.password())
  );

  readonly isPasswordTooShort = computed(
    () =>
      this.operationMode() === 'encrypt' &&
      this.password().length > 0 &&
      this.password().length < 6
  );

  readonly isLargeFile = computed(
    () => (this.selectedFile()?.size ?? 0) > LARGE_FILE_WARNING_BYTES
  );

  readonly canExecute = computed(() => {
    if (this.isProcessing() || !this.selectedFile()) return false;
    if (this.operationMode() === 'encrypt') {
      return this.password().length >= 6 && !this.isPasswordMismatch();
    }
    return this.password().length > 0;
  });

  readonly strengthLabelKey = computed(() => {
    switch (this.passphraseStrength().level) {
      case 'weak':
        return 'tools.fileEncryptorVault.strengthWeak';
      case 'fair':
        return 'tools.fileEncryptorVault.strengthFair';
      case 'strong':
        return 'tools.fileEncryptorVault.strengthStrong';
      case 'very-strong':
        return 'tools.fileEncryptorVault.strengthVeryStrong';
      default:
        return '';
    }
  });

  readonly stageLabelKey = computed(() => {
    switch (this.progressStage()) {
      case 'cipher':
        return 'tools.fileEncryptorVault.stageCipher';
      case 'packaging':
        return 'tools.fileEncryptorVault.stagePackaging';
      default:
        return 'tools.fileEncryptorVault.stageDeriving';
    }
  });

  private createdBlobUrls: string[] = [];
  private worker: Worker | null = null;
  private activeRequestId = 0;
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private rejectActiveWorker: ((reason?: unknown) => void) | null = null;

  ngOnDestroy(): void {
    this.terminateWorker();
    this.clearCopiedTimer();
    this.cleanUpUrls();
  }

  setOperationMode(mode: VaultOperationMode): void {
    this.operationMode.set(mode);
    this.errorMessage.set(null);
    if (this.lastResult()?.operation !== mode) {
      this.lastResult.set(null);
    }
    if (mode === 'decrypt') {
      this.confirmPassword.set('');
    }
  }

  setPassword(pwd: string): void {
    this.password.set(pwd);
    this.errorMessage.set(null);
  }

  setConfirmPassword(pwd: string): void {
    this.confirmPassword.set(pwd);
  }

  setIterations(iterations: number): void {
    this.pbkdf2Iterations.set(iterations);
  }

  setContainerFormat(format: ContainerFormat): void {
    this.containerFormat.set(format);
  }

  setEmbedOriginalFilename(val: boolean): void {
    this.embedOriginalFilename.set(val);
  }

  isPasswordMismatch(): boolean {
    return (
      this.operationMode() === 'encrypt' &&
      this.confirmPassword().length > 0 &&
      this.password() !== this.confirmPassword()
    );
  }

  generatePassphrase(): void {
    const generated = generateStrongPassphrase(24);
    this.password.set(generated);
    this.confirmPassword.set(generated);
    this.showPassword.set(true);
    this.errorMessage.set(null);
  }

  async copyPassphrase(): Promise<void> {
    const pwd = this.password();
    if (!pwd) return;
    try {
      await navigator.clipboard?.writeText(pwd);
      this.copiedPassphrase.set(true);
      this.clearCopiedTimer();
      this.copiedTimer = setTimeout(() => {
        this.copiedPassphrase.set(false);
        this.copiedTimer = null;
      }, 2000);
    } catch {
      // Clipboard API unavailable or denied; ignore silently
    }
  }

  async handleFileSelected(file: File): Promise<void> {
    const lowerName = file.name.toLowerCase();
    const isVaultName = lowerName.endsWith('.priv') || lowerName.endsWith('.enc');
    const isVaultMagic = await isPrivKnifeVaultContainer(file);
    const isVault = isVaultName || isVaultMagic;

    // Reset stale result state on re-upload (DEFECT-48-03)
    this.lastResult.set(null);
    this.errorMessage.set(null);

    this.selectedFile.set({
      name: file.name,
      size: file.size,
      file,
      isVault,
    });

    if (isVault) {
      const inspection = await inspectVaultHeader(file);
      this.vaultInspection.set(inspection);
      this.setOperationMode('decrypt');
    } else {
      this.vaultInspection.set(null);
      this.setOperationMode('encrypt');
    }
  }

  clearSelectedFile(): void {
    this.selectedFile.set(null);
    this.vaultInspection.set(null);
    this.lastResult.set(null);
    this.errorMessage.set(null);
  }

  async loadSampleConfidentialFile(): Promise<void> {
    const sample = createSampleConfidentialFile();
    await this.handleFileSelected(sample);
  }

  async loadResultIntoDecrypt(): Promise<void> {
    const res = this.lastResult();
    if (!res || res.operation !== 'encrypt') return;
    const vaultFile = new File([res.blob], res.fileName, {
      type: res.mimeType || 'application/octet-stream',
    });
    await this.handleFileSelected(vaultFile);
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      void this.handleFileSelected(input.files[0]);
    }
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      void this.handleFileSelected(event.dataTransfer.files[0]);
    }
  }

  cancelOperation(): void {
    this.activeRequestId += 1;
    const rejectPending = this.rejectActiveWorker;
    this.rejectActiveWorker = null;
    this.terminateWorker();
    if (rejectPending) {
      rejectPending(new WorkerCancelledError('Operation cancelled'));
    }
    this.isProcessing.set(false);
    this.progressPercent.set(0);
  }

  async executeVaultAction(): Promise<void> {
    const item = this.selectedFile();
    if (!item || this.isPasswordMismatch()) return;

    const requestId = ++this.activeRequestId;
    const mode = this.operationMode();
    const pwd = this.password();

    this.errorMessage.set(null);
    this.isProcessing.set(true);
    this.progressPercent.set(5);
    this.progressStage.set('deriving');

    try {
      const options: FileEncryptorVaultOptions = {
        operationMode: mode,
        encryptionAlgorithm: this.encryptionAlgorithm(),
        pbkdf2Iterations: this.pbkdf2Iterations(),
        saltLengthBytes: this.saltLengthBytes(),
        ivLengthBytes: this.ivLengthBytes(),
        embedOriginalFilename: this.embedOriginalFilename(),
        containerFormat: this.containerFormat(),
      };

      const onProgress = (percent: number, stage: VaultProgressStage) => {
        if (this.activeRequestId !== requestId) return;
        this.progressPercent.set(percent);
        this.progressStage.set(stage);
      };

      let result: FileEncryptorVaultResult;

      if (typeof Worker !== 'undefined') {
        try {
          const buffer = await item.file.arrayBuffer();
          if (this.activeRequestId !== requestId) return;

          result = await this.executeWithWorker(
            mode,
            String(requestId),
            buffer,
            pwd,
            options,
            item.name,
            item.file.type || 'application/octet-stream',
            onProgress
          );
        } catch (workerErr: unknown) {
          if (workerErr instanceof WorkerCancelledError) {
            return;
          }
          if (!(workerErr instanceof WorkerUnavailableError)) {
            throw workerErr;
          }
          // Fallback to in-process execution ONLY when Web Worker is unavailable
          result = await this.executeInProcess(
            mode,
            item.file,
            pwd,
            options,
            item.name,
            onProgress
          );
        }
      } else {
        result = await this.executeInProcess(
          mode,
          item.file,
          pwd,
          options,
          item.name,
          onProgress
        );
      }

      if (this.activeRequestId !== requestId) return;
      this.progressPercent.set(100);
      this.lastResult.set(result);
    } catch (err: unknown) {
      if (this.activeRequestId !== requestId) return;
      if (err instanceof WorkerCancelledError) return;
      const msg = err instanceof Error ? err.message : String(err);
      this.errorMessage.set(msg);
    } finally {
      if (this.activeRequestId === requestId) {
        this.isProcessing.set(false);
      }
    }
  }

  private async executeInProcess(
    mode: VaultOperationMode,
    file: File,
    password: string,
    options: FileEncryptorVaultOptions,
    fileName: string,
    onProgress: (percent: number, stage: VaultProgressStage) => void
  ): Promise<FileEncryptorVaultResult> {
    if (mode === 'encrypt') {
      return await encryptFileToVault(
        file,
        password,
        options,
        fileName,
        file.type || 'application/octet-stream',
        onProgress
      );
    }
    return await decryptVaultToFile(file, password, onProgress);
  }

  private executeWithWorker(
    type: 'encrypt' | 'decrypt',
    id: string,
    sourceBuffer: ArrayBuffer,
    password: string,
    options: FileEncryptorVaultOptions,
    originalFileName: string,
    originalMimeType: string,
    onProgress: (percent: number, stage: VaultProgressStage) => void
  ): Promise<FileEncryptorVaultResult> {
    return new Promise((resolve, reject) => {
      let receivedAnyMessage = false;
      let worker: Worker;

      try {
        worker = new Worker(new URL('./worker', import.meta.url), {
          type: 'module',
        });
      } catch (err) {
        reject(
          new WorkerUnavailableError(
            err instanceof Error ? err.message : 'Worker unavailable'
          )
        );
        return;
      }

      this.worker = worker;
      this.rejectActiveWorker = reject;

      const cleanup = () => {
        if (this.rejectActiveWorker === reject) {
          this.rejectActiveWorker = null;
        }
        try {
          worker.terminate();
        } catch {
          // ignore
        }
        if (this.worker === worker) {
          this.worker = null;
        }
      };

      worker.onmessage = (
        event: MessageEvent<FileEncryptorVaultWorkerResponse>
      ) => {
        const data = event.data;
        if (!data || (data.id && data.id !== id)) return;
        receivedAnyMessage = true;

        if (data.type === 'progress') {
          if (typeof data.progress === 'number') {
            onProgress(data.progress, data.stage ?? 'deriving');
          }
          return;
        }

        if (data.type === type) {
          cleanup();
          if (data.success && data.result) {
            resolve(data.result);
          } else {
            reject(new Error(data.error || 'Worker vault operation failed'));
          }
        }
      };

      worker.onerror = (err) => {
        cleanup();
        const message =
          err instanceof ErrorEvent
            ? err.message || 'Worker failed'
            : 'Worker failed';
        if (!receivedAnyMessage) {
          reject(new WorkerUnavailableError(message));
        } else {
          reject(new Error(message));
        }
      };

      const request: FileEncryptorVaultWorkerRequest = {
        type,
        id,
        sourceBuffer,
        password,
        options,
        originalFileName,
        originalMimeType,
      };

      try {
        worker.postMessage(request, [sourceBuffer]);
      } catch (err) {
        cleanup();
        reject(
          new WorkerUnavailableError(
            err instanceof Error ? err.message : 'Worker postMessage failed'
          )
        );
      }
    });
  }

  downloadDeliverable(): void {
    const result = this.lastResult();
    if (!result) return;

    const downloadUrl = URL.createObjectURL(result.blob);
    this.createdBlobUrls.push(downloadUrl);

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = result.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      try {
        URL.revokeObjectURL(downloadUrl);
      } catch {
        // ignore
      }
      const idx = this.createdBlobUrls.indexOf(downloadUrl);
      if (idx !== -1) {
        this.createdBlobUrls.splice(idx, 1);
      }
    }, 100);
  }

  resetToDefaults(): void {
    this.cancelOperation();
    this.clearCopiedTimer();
    this.cleanUpUrls();
    this.operationMode.set('encrypt');
    this.encryptionAlgorithm.set('AES-GCM-256');
    this.pbkdf2Iterations.set(100000);
    this.saltLengthBytes.set(16);
    this.ivLengthBytes.set(12);
    this.embedOriginalFilename.set(true);
    this.containerFormat.set('priv');
    this.password.set('');
    this.confirmPassword.set('');
    this.showPassword.set(false);
    this.selectedFile.set(null);
    this.vaultInspection.set(null);
    this.lastResult.set(null);
    this.errorMessage.set(null);
    this.progressPercent.set(0);
    this.progressStage.set('deriving');
    this.copiedPassphrase.set(false);
    this.isDragOver.set(false);
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  private terminateWorker(): void {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
  }

  private clearCopiedTimer(): void {
    if (this.copiedTimer !== null) {
      clearTimeout(this.copiedTimer);
      this.copiedTimer = null;
    }
  }

  private cleanUpUrls(): void {
    for (const url of this.createdBlobUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore errors
      }
    }
    this.createdBlobUrls = [];
  }
}
