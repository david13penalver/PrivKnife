export type VaultOperationMode = 'encrypt' | 'decrypt';
export type VaultEncryptionAlgorithm = 'AES-GCM-256';
export type ContainerFormat = 'priv' | 'enc';
export type VaultProgressStage = 'deriving' | 'cipher' | 'packaging';

export interface FileEncryptorVaultOptions {
  operationMode: VaultOperationMode;
  encryptionAlgorithm: VaultEncryptionAlgorithm;
  pbkdf2Iterations: number; // 1,000 to 1,000,000, default 100,000
  saltLengthBytes: number; // 16 or 32, default 16
  ivLengthBytes: number; // 12 (standard GCM)
  embedOriginalFilename: boolean;
  containerFormat?: ContainerFormat;
}

export interface ContainerMetadata {
  originalName: string;
  originalSize: number;
  mimeType: string;
  encryptedAt: number;
}

export interface VaultHeaderInspection {
  valid: boolean;
  version?: number;
  iterations?: number;
  saltLength?: number;
  ivLength?: number;
  originalName?: string;
  originalSize?: number;
  mimeType?: string;
  encryptedAt?: number;
  ciphertextBytes?: number;
  error?: string;
}

export interface PassphraseStrength {
  score: 0 | 1 | 2 | 3 | 4;
  level: 'empty' | 'weak' | 'fair' | 'strong' | 'very-strong';
}

export interface FileEncryptorVaultResult {
  success: boolean;
  blob: Blob;
  fileName: string;
  fileSize: number;
  mimeType: string;
  operation: VaultOperationMode;
  metadata?: {
    originalFileName?: string;
    algorithm?: string;
    iterations?: number;
    saltHex?: string;
    ivHex?: string;
    authTagVerified?: boolean;
  };
}

export interface FileEncryptorVaultWorkerRequest {
  type: 'encrypt' | 'decrypt';
  id?: string;
  sourceBuffer: ArrayBuffer;
  password: string;
  options: FileEncryptorVaultOptions;
  originalFileName: string;
  originalMimeType?: string;
}

export interface FileEncryptorVaultWorkerResponse {
  type: 'encrypt' | 'decrypt' | 'progress';
  id?: string;
  progress?: number;
  stage?: VaultProgressStage;
  result?: FileEncryptorVaultResult;
  success?: boolean;
  error?: string;
}
