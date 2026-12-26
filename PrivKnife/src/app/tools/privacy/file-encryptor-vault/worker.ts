/// <reference lib="webworker" />

import { decryptVaultToFile, encryptFileToVault } from './engine';
import {
  FileEncryptorVaultWorkerRequest,
  FileEncryptorVaultWorkerResponse,
  VaultProgressStage,
} from './types';

addEventListener(
  'message',
  async (event: MessageEvent<FileEncryptorVaultWorkerRequest>) => {
    const {
      type,
      id,
      sourceBuffer,
      password,
      options,
      originalFileName,
      originalMimeType,
    } = event.data;

    const emitProgress = (progress: number, stage: VaultProgressStage) => {
      postMessage({
        type: 'progress',
        id,
        progress,
        stage,
      } as FileEncryptorVaultWorkerResponse);
    };

    try {
      emitProgress(10, 'deriving');

      if (type === 'encrypt') {
        const result = await encryptFileToVault(
          sourceBuffer,
          password,
          options,
          originalFileName,
          originalMimeType,
          emitProgress
        );

        postMessage({
          type: 'encrypt',
          id,
          success: true,
          result,
          progress: 100,
        } as FileEncryptorVaultWorkerResponse);
      } else {
        const result = await decryptVaultToFile(
          sourceBuffer,
          password,
          emitProgress
        );

        postMessage({
          type: 'decrypt',
          id,
          success: true,
          result,
          progress: 100,
        } as FileEncryptorVaultWorkerResponse);
      }
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error ? err.message : 'Vault operation failed';
      postMessage({
        type,
        id,
        success: false,
        error: errorMsg,
      } as FileEncryptorVaultWorkerResponse);
    }
  }
);
