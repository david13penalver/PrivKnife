import {
  ContainerMetadata,
  FileEncryptorVaultOptions,
  FileEncryptorVaultResult,
  PassphraseStrength,
  VaultHeaderInspection,
  VaultProgressStage,
} from './types';

export const VAULT_MAGIC_BYTES = new Uint8Array([0x50, 0x52, 0x49, 0x56]); // 'PRIV'
export const VAULT_FORMAT_VERSION = 1;
export const MIN_VAULT_ITERATIONS = 1_000;
export const MAX_VAULT_ITERATIONS = 1_000_000;
export const LARGE_FILE_WARNING_BYTES = 100 * 1024 * 1024;
export const MAX_METADATA_BYTES = 65_535;
const MIN_SALT_BYTES = 8;
const MAX_SALT_BYTES = 64;
const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;
const MIN_HEADER_BYTES = 28;
const HEADER_INSPECT_PREFIX_BYTES = 65_600;

const LOWER_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const UPPER_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGIT_CHARS = '0123456789';
const SYMBOL_CHARS = '-_!@#$%*';
const ALL_CHARS = LOWER_CHARS + UPPER_CHARS + DIGIT_CHARS + SYMBOL_CHARS;

// -------------------------------------------------------------
// 1. Validation & Utility Helpers
// -------------------------------------------------------------
export function validateVaultOptions(
  options: FileEncryptorVaultOptions,
  password?: string
): { valid: boolean; error?: string } {
  if (!options) {
    return { valid: false, error: 'Vault options are required' };
  }

  if (!password || typeof password !== 'string') {
    return { valid: false, error: 'A password is required for vault operations' };
  }

  if (password.length < 6) {
    return {
      valid: false,
      error: 'Vault password must be at least 6 characters long',
    };
  }

  if (
    typeof options.pbkdf2Iterations !== 'number' ||
    !Number.isFinite(options.pbkdf2Iterations) ||
    !Number.isInteger(options.pbkdf2Iterations) ||
    options.pbkdf2Iterations < MIN_VAULT_ITERATIONS ||
    options.pbkdf2Iterations > MAX_VAULT_ITERATIONS
  ) {
    return {
      valid: false,
      error: 'PBKDF2 iterations must be between 1,000 and 1,000,000',
    };
  }

  if (options.saltLengthBytes !== 16 && options.saltLengthBytes !== 32) {
    return {
      valid: false,
      error: 'Salt length must be 16 or 32 bytes',
    };
  }

  if (options.ivLengthBytes !== GCM_IV_BYTES) {
    return {
      valid: false,
      error: 'AES-GCM IV length must be 12 bytes',
    };
  }

  return { valid: true };
}

export function sanitizeFileName(name: string): string {
  if (typeof name !== 'string') return 'decrypted-file';
  // Strip any directory segments (POSIX & Windows separators)
  const segments = name.split(/[/\\]/);
  let base = segments[segments.length - 1] ?? '';
  // Remove ASCII control characters
  base = base.replace(/[\x00-\x1f\x7f]/g, '');
  // Strip leading dots and trim whitespace
  base = base.trim().replace(/^\.+/, '').trim();
  if (base.length > 200) {
    base = base.slice(0, 200).trim();
  }
  return base || 'decrypted-file';
}

export function evaluatePassphraseStrength(password: string): PassphraseStrength {
  if (!password || password.length === 0) {
    return { score: 0, level: 'empty' };
  }
  if (password.length < 6) {
    return { score: 1, level: 'weak' };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (password.length >= 16) points += 1;

  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[0-9]/.test(password)) classes += 1;
  if (/[^a-zA-Z0-9]/.test(password)) classes += 1;

  if (classes >= 2) points += 1;
  if (classes >= 3) points += 1;
  if (classes >= 4) points += 1;

  if (points <= 1) return { score: 1, level: 'weak' };
  if (points <= 3) return { score: 2, level: 'fair' };
  if (points <= 4) return { score: 3, level: 'strong' };
  return { score: 4, level: 'very-strong' };
}

function secureRandomIndex(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % maxExclusive;
    }
  }
}

export function generateStrongPassphrase(length: number = 24): string {
  const targetLen = Math.max(12, Math.min(128, Math.floor(length)));
  const chars: string[] = [
    LOWER_CHARS[secureRandomIndex(LOWER_CHARS.length)],
    UPPER_CHARS[secureRandomIndex(UPPER_CHARS.length)],
    DIGIT_CHARS[secureRandomIndex(DIGIT_CHARS.length)],
    SYMBOL_CHARS[secureRandomIndex(SYMBOL_CHARS.length)],
  ];

  while (chars.length < targetLen) {
    chars.push(ALL_CHARS[secureRandomIndex(ALL_CHARS.length)]);
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

// -------------------------------------------------------------
// 2. Container Header Detection & Strict Inspection
// -------------------------------------------------------------
function parseMetadataSafe(metaBytes: Uint8Array): ContainerMetadata | null {
  try {
    const metaJson = new TextDecoder('utf-8', { fatal: false }).decode(metaBytes);
    const parsed: unknown = JSON.parse(metaJson);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ContainerMetadata;
    }
    return null;
  } catch {
    return null;
  }
}

export async function isPrivKnifeVaultContainer(
  source: File | Blob | ArrayBuffer
): Promise<boolean> {
  try {
    let headerBytes: Uint8Array;
    if (source instanceof ArrayBuffer) {
      headerBytes = new Uint8Array(source.slice(0, 5));
    } else {
      const slice = source.slice(0, 5);
      headerBytes = new Uint8Array(await slice.arrayBuffer());
    }

    if (headerBytes.length < 5) return false;

    return (
      headerBytes[0] === VAULT_MAGIC_BYTES[0] &&
      headerBytes[1] === VAULT_MAGIC_BYTES[1] &&
      headerBytes[2] === VAULT_MAGIC_BYTES[2] &&
      headerBytes[3] === VAULT_MAGIC_BYTES[3] &&
      headerBytes[4] === VAULT_FORMAT_VERSION
    );
  } catch {
    return false;
  }
}

function validateParsedHeader(
  bytes: Uint8Array,
  view: DataView,
  totalSize: number
):
  | {
      valid: true;
      version: number;
      iterations: number;
      saltLength: number;
      salt: Uint8Array;
      ivLength: number;
      iv: Uint8Array;
      metaBytes: Uint8Array;
      metadata: ContainerMetadata | null;
      payloadOffset: number;
      ciphertextBytes: number;
    }
  | { valid: false; error: string } {
  if (totalSize < MIN_HEADER_BYTES || bytes.length < MIN_HEADER_BYTES) {
    return {
      valid: false,
      error: 'Corrupted or truncated vault file: Invalid header',
    };
  }

  if (
    bytes[0] !== VAULT_MAGIC_BYTES[0] ||
    bytes[1] !== VAULT_MAGIC_BYTES[1] ||
    bytes[2] !== VAULT_MAGIC_BYTES[2] ||
    bytes[3] !== VAULT_MAGIC_BYTES[3]
  ) {
    return {
      valid: false,
      error: 'Invalid vault container format: Header magic mismatch',
    };
  }

  const version = bytes[4];
  if (version !== VAULT_FORMAT_VERSION) {
    return {
      valid: false,
      error: `Unsupported vault container version: ${version}`,
    };
  }

  let offset = 5;

  // Iterations (Uint32BE)
  const iterations = view.getUint32(offset, false);
  offset += 4;
  if (iterations < MIN_VAULT_ITERATIONS || iterations > MAX_VAULT_ITERATIONS) {
    return {
      valid: false,
      error: 'Corrupted vault container: Invalid PBKDF2 iteration count',
    };
  }

  // Salt length + Salt
  const saltLen = bytes[offset];
  offset += 1;
  if (
    saltLen < MIN_SALT_BYTES ||
    saltLen > MAX_SALT_BYTES ||
    offset + saltLen + 1 > bytes.length
  ) {
    return {
      valid: false,
      error: 'Corrupted vault container: Invalid salt length',
    };
  }
  const salt = bytes.slice(offset, offset + saltLen);
  offset += saltLen;

  // IV length + IV
  const ivLen = bytes[offset];
  offset += 1;
  if (ivLen !== GCM_IV_BYTES || offset + ivLen + 2 > bytes.length) {
    return {
      valid: false,
      error: 'Corrupted vault container: Invalid IV length',
    };
  }
  const iv = bytes.slice(offset, offset + ivLen);
  offset += ivLen;

  // Metadata length (Uint16BE) + Metadata UTF-8
  const metaLen = view.getUint16(offset, false);
  offset += 2;
  if (offset + metaLen > totalSize || offset + metaLen > bytes.length) {
    return {
      valid: false,
      error: 'Corrupted vault container: Invalid metadata length',
    };
  }
  const metaBytes = bytes.slice(offset, offset + metaLen);
  offset += metaLen;

  const ciphertextBytes = totalSize - offset;
  if (ciphertextBytes < GCM_TAG_BYTES) {
    return {
      valid: false,
      error: 'Corrupted or truncated vault file: Incomplete ciphertext',
    };
  }

  const metadata = parseMetadataSafe(metaBytes);
  return {
    valid: true,
    version,
    iterations,
    saltLength: saltLen,
    salt,
    ivLength: ivLen,
    iv,
    metaBytes,
    metadata,
    payloadOffset: offset,
    ciphertextBytes,
  };
}

export async function inspectVaultHeader(
  source: File | Blob | ArrayBuffer
): Promise<VaultHeaderInspection> {
  try {
    const totalSize =
      source instanceof ArrayBuffer ? source.byteLength : source.size;
    const prefixBuffer =
      source instanceof ArrayBuffer
        ? source.slice(0, HEADER_INSPECT_PREFIX_BYTES)
        : await source.slice(0, HEADER_INSPECT_PREFIX_BYTES).arrayBuffer();

    const bytes = new Uint8Array(prefixBuffer);
    const view = new DataView(prefixBuffer);
    const parsed = validateParsedHeader(bytes, view, totalSize);

    if (!parsed.valid) {
      return { valid: false, error: parsed.error };
    }

    return {
      valid: true,
      version: parsed.version,
      iterations: parsed.iterations,
      saltLength: parsed.saltLength,
      ivLength: parsed.ivLength,
      originalName: parsed.metadata?.originalName,
      originalSize: parsed.metadata?.originalSize,
      mimeType: parsed.metadata?.mimeType,
      encryptedAt: parsed.metadata?.encryptedAt,
      ciphertextBytes: parsed.ciphertextBytes,
    };
  } catch (err: unknown) {
    return {
      valid: false,
      error:
        err instanceof Error
          ? err.message
          : 'Corrupted or truncated vault file: Invalid header',
    };
  }
}

// -------------------------------------------------------------
// 3. Web Crypto Key Derivation Helpers
// -------------------------------------------------------------
async function deriveAesGcmKey(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password) as unknown as BufferSource,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    passwordKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export function bufferToHex(buffer: Uint8Array): string {
  return Array.from(buffer)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function createSampleConfidentialFile(): File {
  const content = `CONFIDENTIAL CLIENT FINANCIAL DISCLOSURE #2026-048
Prepared for: ACME Privacy & Wealth Advisory
Date: 2026-10-28

PORTFOLIO SUMMARY:
1. Swiss Franc Liquid Reserve:       CHF 2,450,000.00
2. Sovereign Bond Holdings (AAA):    EUR 5,800,000.00
3. Cold-Storage Cryptographic Keys:  BTC 124.50000000

SECURITY CLASSIFICATION: TOP SECRET // ZERO KNOWLEDGE`;

  return new File([content], 'secret-financials.json', {
    type: 'application/json',
  });
}

// -------------------------------------------------------------
// 4. File Encryption Pipeline (.priv / .enc)
// -------------------------------------------------------------
export async function encryptFileToVault(
  source: File | Blob | ArrayBuffer,
  password: string,
  options: FileEncryptorVaultOptions,
  originalFileName: string = 'document.bin',
  originalMimeType?: string,
  onProgress?: (percent: number, stage: VaultProgressStage) => void
): Promise<FileEncryptorVaultResult> {
  const validation = validateVaultOptions(options, password);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid encryption options');
  }

  // Read plaintext
  let plaintextBuffer: ArrayBuffer;
  let originalMime =
    originalMimeType && originalMimeType.trim()
      ? originalMimeType
      : 'application/octet-stream';
  let originalSize = 0;

  if (source instanceof ArrayBuffer) {
    plaintextBuffer = source;
    originalSize = source.byteLength;
  } else {
    plaintextBuffer = await source.arrayBuffer();
    originalSize = source.size;
    if (!originalMimeType && 'type' in source && source.type) {
      originalMime = source.type;
    }
  }

  // Generate cryptographic Salt & IV
  const salt = new Uint8Array(options.saltLengthBytes);
  crypto.getRandomValues(salt);

  const iv = new Uint8Array(options.ivLengthBytes);
  crypto.getRandomValues(iv);

  // Prepare metadata payload
  const metadata: ContainerMetadata = {
    originalName: options.embedOriginalFilename ? originalFileName : 'redacted.bin',
    originalSize,
    mimeType: originalMime,
    encryptedAt: Date.now(),
  };

  const metaJson = JSON.stringify(metadata);
  const metaBytes = new TextEncoder().encode(metaJson);
  if (metaBytes.length > MAX_METADATA_BYTES) {
    throw new Error('Vault metadata exceeds maximum supported length');
  }

  // Derive AES-256-GCM key via PBKDF2
  onProgress?.(20, 'deriving');
  const key = await deriveAesGcmKey(password, salt, options.pbkdf2Iterations);

  // Encrypt payload with Additional Authenticated Data (AAD)
  onProgress?.(60, 'cipher');
  const ciphertextBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as unknown as BufferSource,
      additionalData: metaBytes as unknown as BufferSource,
      tagLength: 128,
    },
    key,
    plaintextBuffer as unknown as BufferSource
  );

  // Construct binary container:
  // [4 bytes Magic "PRIV"]
  // [1 byte Version = 1]
  // [4 bytes Iterations (Uint32BE)]
  // [1 byte Salt Length]
  // [N bytes Salt]
  // [1 byte IV Length]
  // [M bytes IV]
  // [2 bytes Metadata Length (Uint16BE)]
  // [K bytes Metadata UTF-8]
  // [Remaining bytes: Ciphertext + 16-byte Auth Tag]
  onProgress?.(90, 'packaging');

  const headerSize =
    4 + 1 + 4 + 1 + salt.length + 1 + iv.length + 2 + metaBytes.length;
  const totalContainerSize = headerSize + ciphertextBuffer.byteLength;

  const containerArray = new Uint8Array(totalContainerSize);
  const view = new DataView(containerArray.buffer);

  let offset = 0;

  // Magic
  containerArray.set(VAULT_MAGIC_BYTES, offset);
  offset += 4;

  // Version
  containerArray[offset] = VAULT_FORMAT_VERSION;
  offset += 1;

  // Iterations
  view.setUint32(offset, options.pbkdf2Iterations, false);
  offset += 4;

  // Salt
  containerArray[offset] = salt.length;
  offset += 1;
  containerArray.set(salt, offset);
  offset += salt.length;

  // IV
  containerArray[offset] = iv.length;
  offset += 1;
  containerArray.set(iv, offset);
  offset += iv.length;

  // Meta length + Meta
  view.setUint16(offset, metaBytes.length, false);
  offset += 2;
  containerArray.set(metaBytes, offset);
  offset += metaBytes.length;

  // Ciphertext
  containerArray.set(new Uint8Array(ciphertextBuffer), offset);

  const containerBlob = new Blob([containerArray], {
    type: 'application/octet-stream',
  });

  const ext = options.containerFormat === 'enc' ? 'enc' : 'priv';
  const outFileName = `${originalFileName}.${ext}`;

  return {
    success: true,
    blob: containerBlob,
    fileName: outFileName,
    fileSize: containerBlob.size,
    mimeType: 'application/octet-stream',
    operation: 'encrypt',
    metadata: {
      originalFileName,
      algorithm: 'AES-GCM-256',
      iterations: options.pbkdf2Iterations,
      saltHex: bufferToHex(salt),
      ivHex: bufferToHex(iv),
      authTagVerified: true,
    },
  };
}

// -------------------------------------------------------------
// 5. Vault Decryption Pipeline
// -------------------------------------------------------------
export async function decryptVaultToFile(
  containerData: File | Blob | ArrayBuffer,
  password: string,
  onProgress?: (percent: number, stage: VaultProgressStage) => void
): Promise<FileEncryptorVaultResult> {
  if (!password) {
    throw new Error('Password is required for decryption');
  }

  let containerBuffer: ArrayBuffer;
  if (containerData instanceof ArrayBuffer) {
    containerBuffer = containerData;
  } else {
    containerBuffer = await containerData.arrayBuffer();
  }

  const containerBytes = new Uint8Array(containerBuffer);
  const view = new DataView(containerBuffer);

  const parsed = validateParsedHeader(
    containerBytes,
    view,
    containerBytes.length
  );
  if (!parsed.valid) {
    throw new Error(parsed.error);
  }

  const { iterations, salt, iv, metaBytes, metadata, payloadOffset } = parsed;
  const ciphertext = containerBytes.slice(payloadOffset);

  // Derive key and decrypt
  onProgress?.(25, 'deriving');
  const key = await deriveAesGcmKey(password, salt, iterations);

  onProgress?.(65, 'cipher');
  let plaintextBuffer: ArrayBuffer;
  try {
    plaintextBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as unknown as BufferSource,
        additionalData: metaBytes as unknown as BufferSource,
        tagLength: 128,
      },
      key,
      ciphertext as unknown as BufferSource
    );
  } catch {
    throw new Error(
      'Decryption failed: Incorrect password or corrupted vault container.'
    );
  }

  onProgress?.(95, 'packaging');
  const originalMime = metadata?.mimeType || 'application/octet-stream';
  const outFileName = metadata?.originalName
    ? sanitizeFileName(metadata.originalName)
    : 'decrypted-file';
  const decryptedBlob = new Blob([plaintextBuffer], { type: originalMime });

  return {
    success: true,
    blob: decryptedBlob,
    fileName: outFileName,
    fileSize: decryptedBlob.size,
    mimeType: originalMime,
    operation: 'decrypt',
    metadata: {
      originalFileName: outFileName,
      algorithm: 'AES-GCM-256',
      iterations,
      saltHex: bufferToHex(salt),
      ivHex: bufferToHex(iv),
      authTagVerified: true,
    },
  };
}
