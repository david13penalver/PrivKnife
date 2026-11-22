import { signal } from '@angular/core';

type ExportResult = { success: boolean; error?: string; errorCode?: string };
type WorkerResponse<T> = { type: 'progress'; percent: number; stage: string } |
  { type: 'done'; result: T };

export class PdfExportJob<T extends ExportResult> {
  readonly busy = signal(false);
  readonly percent = signal(0);
  readonly stage = signal('');
  readonly error = signal<string | null>(null);
  readonly result = signal<T | null>(null);

  private stop?: () => void;

  run<Request extends { pdfBytes: Uint8Array }>(
    createWorker: () => Worker,
    request: Request,
    startingStage: string,
    workerError: string,
  ): Promise<void> {
    this.clear();
    this.busy.set(true);
    this.percent.set(5);
    this.stage.set(startingStage);

    return new Promise((resolve) => {
      let worker: Worker | undefined;
      const finish = (result?: T, error?: string) => {
        if (this.stop !== cancel) return;
        this.stop = undefined;
        worker?.terminate();
        this.busy.set(false);
        this.result.set(result ?? null);
        this.error.set(error ?? null);
        resolve();
      };
      const cancel = () => finish();
      this.stop = cancel;

      try {
        worker = createWorker();
        worker.onmessage = ({ data }: MessageEvent<WorkerResponse<T>>) => {
          if (this.stop !== cancel) return;
          if (data?.type === 'progress') {
            this.percent.set(data.percent);
            this.stage.set(data.stage);
          } else if (data?.type === 'done' && data.result?.success) {
            finish(data.result);
          } else {
            const result = data?.type === 'done' ? data.result : undefined;
            finish(undefined, result?.errorCode === 'WORKER_ERROR' ? workerError : result?.error ?? workerError);
          }
        };
        worker.onerror = (event) => {
          event.preventDefault();
          finish(undefined, workerError);
        };
        worker.onmessageerror = () => finish(undefined, workerError);
        const pdfBytes = Uint8Array.from(request.pdfBytes);
        worker.postMessage({ ...request, pdfBytes }, [pdfBytes.buffer]);
      } catch {
        finish(undefined, workerError);
      }
    });
  }

  clear(): void {
    this.stop?.();
    this.result.set(null);
    this.error.set(null);
    this.percent.set(0);
    this.stage.set('');
  }
}
