/// <reference lib="webworker" />

import { sanitizePdf } from './engine';
import type { RedactionWorkerRequest, RedactionWorkerResponse } from './types';

addEventListener('message', async ({ data }: MessageEvent<RedactionWorkerRequest>) => {
  try {
    const bytes = Uint8Array.from(
      await sanitizePdf(data.buffer, data.redactions, undefined, (progress) => {
        postMessage({
          type: 'progress',
          currentPage: progress.currentPage,
          totalPages: progress.totalPages,
          percent: progress.percent,
        } satisfies RedactionWorkerResponse);
      })
    );
    postMessage({ type: 'complete', bytes } satisfies RedactionWorkerResponse, {
      transfer: [bytes.buffer],
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'PDF rendering failed. No redacted PDF was created.';
    postMessage({ type: 'error', error: message } satisfies RedactionWorkerResponse);
  }
});
