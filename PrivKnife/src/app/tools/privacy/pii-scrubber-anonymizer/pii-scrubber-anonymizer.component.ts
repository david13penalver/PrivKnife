import { TranslatePipe } from '../../../core/i18n';
import { Component, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  OutputFormat,
  PiiScrubberAnonymizerOptions,
  PiiScrubberAnonymizerResult,
  PiiScrubberWorkerRequest,
  PiiScrubberWorkerResponse,
  RedactionMode,
} from './types';
import { LARGE_TEXT_WARNING_BYTES, processPiiScrub } from './engine';
import { SAMPLE_CSV_DATA, SAMPLE_SERVER_LOG } from './test-fixtures';

class WorkerUnavailableError extends Error {}
class WorkerCancelledError extends Error {}

@Component({
  selector: 'app-pii-scrubber-anonymizer',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  templateUrl: './pii-scrubber-anonymizer.component.html',
  styleUrl: './pii-scrubber-anonymizer.component.scss',
})
export class PiiScrubberAnonymizerComponent implements OnDestroy {
  // Core signals
  readonly inputText = signal<string>('');
  readonly scrubEmails = signal<boolean>(true);
  readonly scrubPhoneNumbers = signal<boolean>(true);
  readonly scrubIpAddresses = signal<boolean>(true);
  readonly scrubCreditCards = signal<boolean>(true);
  readonly scrubSsnNationalIds = signal<boolean>(true);
  readonly scrubApiTokens = signal<boolean>(true);
  readonly redactionMode = signal<RedactionMode>('replacement_tag');
  readonly customSalt = signal<string>('privknife_salt_2026');
  readonly customRegexPatterns = signal<string>('');
  readonly outputFormat = signal<OutputFormat>('txt');

  readonly isDragOver = signal<boolean>(false);
  readonly isProcessing = signal<boolean>(false);
  readonly progressPercent = signal<number>(0);
  readonly selectedFile = signal<{ name: string; size: number } | null>(null);
  readonly lastResult = signal<PiiScrubberAnonymizerResult | null>(null);
  readonly lastResultSignature = signal<string | null>(null);
  readonly copySuccess = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  // Derived state
  readonly isLargeInput = computed(
    () =>
      (this.selectedFile()?.size ?? this.inputText().length) >
      LARGE_TEXT_WARNING_BYTES
  );

  readonly hasAnyRuleEnabled = computed(
    () =>
      this.scrubEmails() ||
      this.scrubPhoneNumbers() ||
      this.scrubIpAddresses() ||
      this.scrubCreditCards() ||
      this.scrubSsnNationalIds() ||
      this.scrubApiTokens() ||
      this.customRegexPatterns().trim().length > 0
  );

  readonly currentOptionsSignature = computed(() =>
    JSON.stringify({
      text: this.inputText(),
      emails: this.scrubEmails(),
      phones: this.scrubPhoneNumbers(),
      ips: this.scrubIpAddresses(),
      cards: this.scrubCreditCards(),
      ssns: this.scrubSsnNationalIds(),
      tokens: this.scrubApiTokens(),
      mode: this.redactionMode(),
      salt: this.customSalt(),
      custom: this.customRegexPatterns(),
      format: this.outputFormat(),
    })
  );

  readonly isResultStale = computed(
    () =>
      this.lastResult() !== null &&
      this.lastResultSignature() !== this.currentOptionsSignature()
  );

  readonly downloadFormatLabel = computed(() =>
    (this.lastResult()?.metadata?.format ?? this.outputFormat()).toUpperCase()
  );

  private createdBlobUrls: string[] = [];
  private activeWorker: Worker | null = null;
  private rejectActiveWorker: ((reason?: unknown) => void) | null = null;
  private workerRequestId = 0;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnDestroy(): void {
    this.cleanUpUrls();
    this.terminateWorker();
    this.clearCopyTimer();
  }

  setRedactionMode(mode: RedactionMode): void {
    this.redactionMode.set(mode);
    this.errorMessage.set(null);
  }

  setOutputFormat(format: OutputFormat): void {
    this.outputFormat.set(format);
  }

  toggleEntity(
    key:
      | 'scrubEmails'
      | 'scrubPhoneNumbers'
      | 'scrubIpAddresses'
      | 'scrubCreditCards'
      | 'scrubSsnNationalIds'
      | 'scrubApiTokens'
  ): void {
    switch (key) {
      case 'scrubEmails':
        this.scrubEmails.update((v) => !v);
        break;
      case 'scrubPhoneNumbers':
        this.scrubPhoneNumbers.update((v) => !v);
        break;
      case 'scrubIpAddresses':
        this.scrubIpAddresses.update((v) => !v);
        break;
      case 'scrubCreditCards':
        this.scrubCreditCards.update((v) => !v);
        break;
      case 'scrubSsnNationalIds':
        this.scrubSsnNationalIds.update((v) => !v);
        break;
      case 'scrubApiTokens':
        this.scrubApiTokens.update((v) => !v);
        break;
    }
  }

  loadSampleData(): void {
    this.selectedFile.set(null);
    this.lastResult.set(null);
    this.lastResultSignature.set(null);
    this.errorMessage.set(null);
    this.inputText.set(SAMPLE_SERVER_LOG);
    this.outputFormat.set('txt');
  }

  loadSampleCsvData(): void {
    this.selectedFile.set(null);
    this.lastResult.set(null);
    this.lastResultSignature.set(null);
    this.errorMessage.set(null);
    this.inputText.set(SAMPLE_CSV_DATA);
    this.outputFormat.set('csv');
  }

  clearSelectedFile(): void {
    this.selectedFile.set(null);
    this.inputText.set('');
    this.lastResult.set(null);
    this.lastResultSignature.set(null);
    this.errorMessage.set(null);
  }

  async handleFileSelected(file: File): Promise<void> {
    const text = await file.text();
    this.lastResult.set(null);
    this.lastResultSignature.set(null);
    this.errorMessage.set(null);

    this.selectedFile.set({
      name: file.name,
      size: file.size,
    });
    this.inputText.set(text);

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.csv')) {
      this.outputFormat.set('csv');
    } else if (lower.endsWith('.json')) {
      this.outputFormat.set('json');
    } else {
      this.outputFormat.set('txt');
    }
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

  cancelScrub(): void {
    this.workerRequestId += 1;
    const rejectPending = this.rejectActiveWorker;
    this.rejectActiveWorker = null;
    this.terminateWorker();
    if (rejectPending) {
      rejectPending(new WorkerCancelledError('Scrub cancelled'));
    }
    this.isProcessing.set(false);
    this.progressPercent.set(0);
  }

  async scrubData(): Promise<void> {
    const text = this.inputText();
    if (!text.trim()) return;

    const requestId = ++this.workerRequestId;
    const signature = this.currentOptionsSignature();

    this.isProcessing.set(true);
    this.progressPercent.set(5);
    this.errorMessage.set(null);

    const options: PiiScrubberAnonymizerOptions = {
      scrubEmails: this.scrubEmails(),
      scrubPhoneNumbers: this.scrubPhoneNumbers(),
      scrubIpAddresses: this.scrubIpAddresses(),
      scrubCreditCards: this.scrubCreditCards(),
      scrubSsnNationalIds: this.scrubSsnNationalIds(),
      scrubApiTokens: this.scrubApiTokens(),
      redactionMode: this.redactionMode(),
      customSalt: this.customSalt(),
      customRegexPatterns: this.customRegexPatterns(),
      outputFormat: this.outputFormat(),
    };

    const originalName = this.selectedFile()?.name || 'sanitized-log.txt';

    try {
      let result: PiiScrubberAnonymizerResult;

      if (typeof Worker !== 'undefined') {
        try {
          result = await this.scrubWithWorker(
            requestId,
            text,
            options,
            originalName
          );
        } catch (workerErr: unknown) {
          if (workerErr instanceof WorkerCancelledError) return;
          if (!(workerErr instanceof WorkerUnavailableError)) {
            throw workerErr;
          }
          // Fallback to direct execution only when Web Worker cannot start
          result = await this.scrubInProcess(requestId, text, options, originalName);
        }
      } else {
        result = await this.scrubInProcess(requestId, text, options, originalName);
      }

      if (this.workerRequestId !== requestId) return;
      this.progressPercent.set(100);
      this.lastResult.set(result);
      this.lastResultSignature.set(signature);
    } catch (err: unknown) {
      if (this.workerRequestId !== requestId) return;
      if (err instanceof WorkerCancelledError) return;
      this.lastResult.set(null);
      this.lastResultSignature.set(null);
      this.errorMessage.set(err instanceof Error ? err.message : String(err));
    } finally {
      if (this.workerRequestId === requestId) {
        this.isProcessing.set(false);
      }
    }
  }

  private async scrubInProcess(
    requestId: number,
    text: string,
    options: PiiScrubberAnonymizerOptions,
    originalFileName: string
  ): Promise<PiiScrubberAnonymizerResult> {
    return await processPiiScrub(text, options, originalFileName, (percent) => {
      if (this.workerRequestId === requestId) {
        this.progressPercent.set(percent);
      }
    });
  }

  private scrubWithWorker(
    id: number,
    text: string,
    options: PiiScrubberAnonymizerOptions,
    originalFileName: string
  ): Promise<PiiScrubberAnonymizerResult> {
    return new Promise((resolve, reject) => {
      let receivedAnyMessage = false;
      let worker: Worker;

      try {
        this.terminateWorker();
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

      this.activeWorker = worker;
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
        if (this.activeWorker === worker) {
          this.activeWorker = null;
        }
      };

      worker.onmessage = (
        event: MessageEvent<PiiScrubberWorkerResponse>
      ) => {
        const data = event.data;
        if (!data || data.id !== id) return;
        receivedAnyMessage = true;

        if (data.type === 'progress') {
          this.progressPercent.set(data.percent);
          return;
        }

        if (data.type === 'result') {
          cleanup();
          resolve(data.result);
        } else if (data.type === 'error') {
          cleanup();
          reject(new Error(data.error));
        }
      };

      worker.onerror = (err) => {
        cleanup();
        const message =
          err instanceof ErrorEvent
            ? err.message || 'Worker processing error'
            : 'Worker processing error';
        if (!receivedAnyMessage) {
          reject(new WorkerUnavailableError(message));
        } else {
          reject(new Error(message));
        }
      };

      const request: PiiScrubberWorkerRequest = {
        id,
        text,
        options,
        originalFileName,
      };

      try {
        worker.postMessage(request);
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

  private terminateWorker(): void {
    if (this.activeWorker) {
      try {
        this.activeWorker.terminate();
      } catch {
        // ignore
      }
      this.activeWorker = null;
    }
  }

  private clearCopyTimer(): void {
    if (this.copyTimer !== null) {
      clearTimeout(this.copyTimer);
      this.copyTimer = null;
    }
  }

  async copyToClipboard(): Promise<void> {
    const result = this.lastResult();
    if (!result) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(result.sanitizedText);
      }
      this.copySuccess.set(true);
      this.clearCopyTimer();
      this.copyTimer = setTimeout(() => {
        this.copySuccess.set(false);
        this.copyTimer = null;
      }, 2000);
    } catch {
      // Clipboard API unavailable or denied
    }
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
    this.cancelScrub();
    this.clearCopyTimer();
    this.cleanUpUrls();
    this.inputText.set('');
    this.scrubEmails.set(true);
    this.scrubPhoneNumbers.set(true);
    this.scrubIpAddresses.set(true);
    this.scrubCreditCards.set(true);
    this.scrubSsnNationalIds.set(true);
    this.scrubApiTokens.set(true);
    this.redactionMode.set('replacement_tag');
    this.customSalt.set('privknife_salt_2026');
    this.customRegexPatterns.set('');
    this.outputFormat.set('txt');
    this.selectedFile.set(null);
    this.lastResult.set(null);
    this.lastResultSignature.set(null);
    this.copySuccess.set(false);
    this.errorMessage.set(null);
    this.progressPercent.set(0);
    this.isDragOver.set(false);
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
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
