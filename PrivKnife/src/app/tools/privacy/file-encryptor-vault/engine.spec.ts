import { describe, it, expect } from 'vitest';
import {
  validateVaultOptions,
  encryptFileToVault,
  decryptVaultToFile,
  isPrivKnifeVaultContainer,
  inspectVaultHeader,
  sanitizeFileName,
  evaluatePassphraseStrength,
  generateStrongPassphrase,
  VAULT_MAGIC_BYTES,
  VAULT_FORMAT_VERSION,
} from './engine';
import {
  DEFAULT_ENCRYPT_OPTIONS,
  FAST_TEST_ENCRYPT_OPTIONS,
  TEST_VAULT_PASSWORD,
  WRONG_VAULT_PASSWORD,
  createSyntheticPlaintextFile,
  createSyntheticCorruptedVaultFile,
} from './test-fixtures';

function craftRawVault(
  iterations: number,
  saltLen: number,
  ivLen: number,
  metaLen: number,
  extraPayloadBytes: number
): ArrayBuffer {
  const safeSalt = Math.min(saltLen, 32);
  const safeIv = Math.min(ivLen, 16);
  const headerLen = 4 + 1 + 4 + 1 + safeSalt + 1 + safeIv + 2 + extraPayloadBytes;
  const buf = new ArrayBuffer(Math.max(headerLen, 32));
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);
  bytes.set(VAULT_MAGIC_BYTES, 0);
  bytes[4] = VAULT_FORMAT_VERSION;
  view.setUint32(5, iterations, false);
  bytes[9] = saltLen;
  let off = 10 + safeSalt;
  if (off < bytes.length) bytes[off] = ivLen;
  off += 1 + safeIv;
  if (off + 2 <= bytes.length) view.setUint16(off, metaLen, false);
  return buf;
}

describe('Zero-Knowledge File Encryptor & Vault Engine (Seam 1)', () => {
  describe('Parameter Validation & Guardrails', () => {
    it('should validate default options and strong password', () => {
      const res = validateVaultOptions(DEFAULT_ENCRYPT_OPTIONS, TEST_VAULT_PASSWORD);
      expect(res.valid).toBe(true);
      expect(res.error).toBeUndefined();
    });

    it('should reject missing or empty password', () => {
      const res = validateVaultOptions(DEFAULT_ENCRYPT_OPTIONS, '');
      expect(res.valid).toBe(false);
      expect(res.error).toContain('password');
    });

    it('should reject short passwords (< 6 characters)', () => {
      const res = validateVaultOptions(DEFAULT_ENCRYPT_OPTIONS, '12345');
      expect(res.valid).toBe(false);
      expect(res.error).toContain('at least 6 characters');
    });

    it('should reject invalid PBKDF2 iterations', () => {
      const invalid = { ...DEFAULT_ENCRYPT_OPTIONS, pbkdf2Iterations: 50 };
      const res = validateVaultOptions(invalid, TEST_VAULT_PASSWORD);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('iterations');
    });

    it('should reject non-integer or NaN PBKDF2 iterations', () => {
      expect(
        validateVaultOptions({ ...DEFAULT_ENCRYPT_OPTIONS, pbkdf2Iterations: Number.NaN }, TEST_VAULT_PASSWORD).valid
      ).toBe(false);
      expect(
        validateVaultOptions({ ...DEFAULT_ENCRYPT_OPTIONS, pbkdf2Iterations: 10000.5 }, TEST_VAULT_PASSWORD).valid
      ).toBe(false);
    });
  });

  describe('Utilities (Filename Sanitization & Passphrase Helpers)', () => {
    it('should strip path traversal, control chars, and leading dots', () => {
      expect(sanitizeFileName('../../evil.exe')).toBe('evil.exe');
      expect(sanitizeFileName('C:\\Windows\\System32\\cmd.exe')).toBe('cmd.exe');
      expect(sanitizeFileName('...hidden\x00file.txt')).toBe('hiddenfile.txt');
      expect(sanitizeFileName('   ')).toBe('decrypted-file');
    });

    it('should evaluate passphrase strength levels accurately', () => {
      expect(evaluatePassphraseStrength('')).toEqual({ score: 0, level: 'empty' });
      expect(evaluatePassphraseStrength('abc')).toEqual({ score: 1, level: 'weak' });
      expect(evaluatePassphraseStrength('abcdefgh')).toEqual({ score: 1, level: 'weak' });
      expect(evaluatePassphraseStrength('abcdef12')).toEqual({ score: 2, level: 'fair' });
      expect(evaluatePassphraseStrength('Abcdef123456')).toEqual({ score: 3, level: 'strong' });
      expect(evaluatePassphraseStrength('Abcdef1234567890!')).toEqual({ score: 4, level: 'very-strong' });
    });

    it('should generate a strong passphrase with all character classes', () => {
      const pwd = generateStrongPassphrase(24);
      expect(pwd.length).toBe(24);
      expect(/[a-z]/.test(pwd)).toBe(true);
      expect(/[A-Z]/.test(pwd)).toBe(true);
      expect(/[0-9]/.test(pwd)).toBe(true);
      expect(/[-_!@#$%*]/.test(pwd)).toBe(true);
      expect(evaluatePassphraseStrength(pwd).level).toBe('very-strong');
    });
  });

  describe('Container Header Detection & Inspection', () => {
    it('should identify valid vault container header bytes', async () => {
      const file = createSyntheticPlaintextFile('secret.txt', 512);
      const encrypted = await encryptFileToVault(
        file,
        TEST_VAULT_PASSWORD,
        FAST_TEST_ENCRYPT_OPTIONS,
        'secret.txt'
      );

      const isVault = await isPrivKnifeVaultContainer(encrypted.blob);
      expect(isVault).toBe(true);

      const inspection = await inspectVaultHeader(encrypted.blob);
      expect(inspection.valid).toBe(true);
      expect(inspection.version).toBe(1);
      expect(inspection.iterations).toBe(1000);
      expect(inspection.originalName).toBe('secret.txt');
      expect(inspection.ciphertextBytes).toBe(512 + 16);
    });

    it('should inspect redacted header and reject corrupted or truncated containers', async () => {
      const file = createSyntheticPlaintextFile('private.pdf', 128);
      const redacted = await encryptFileToVault(
        file,
        TEST_VAULT_PASSWORD,
        { ...FAST_TEST_ENCRYPT_OPTIONS, embedOriginalFilename: false },
        'private.pdf'
      );
      const info = await inspectVaultHeader(redacted.blob);
      expect(info.valid).toBe(true);
      expect(info.originalName).toBe('redacted.bin');

      const bad = await inspectVaultHeader(createSyntheticCorruptedVaultFile());
      expect(bad.valid).toBe(false);
      expect(bad.error).toMatch(/invalid header|truncated/i);
    });

    it('should return false for arbitrary non-vault files', async () => {
      const plainFile = createSyntheticPlaintextFile('regular.txt', 256);
      const isVault = await isPrivKnifeVaultContainer(plainFile);
      expect(isVault).toBe(false);
    });
  });

  describe('Parser Bounds & DoS Protections', () => {
    it('should reject out-of-range iterations (0 and 4,000,000,000)', async () => {
      const zeroIter = craftRawVault(0, 16, 12, 0, 20);
      await expect(decryptVaultToFile(zeroIter, TEST_VAULT_PASSWORD)).rejects.toThrow(/iteration/i);

      const hugeIter = craftRawVault(4_000_000_000, 16, 12, 0, 20);
      await expect(decryptVaultToFile(hugeIter, TEST_VAULT_PASSWORD)).rejects.toThrow(/iteration/i);
    });

    it('should reject invalid salt length (0 and 255)', async () => {
      const zeroSalt = craftRawVault(1000, 0, 12, 0, 20);
      await expect(decryptVaultToFile(zeroSalt, TEST_VAULT_PASSWORD)).rejects.toThrow(/salt/i);

      const hugeSalt = craftRawVault(1000, 255, 12, 0, 20);
      await expect(decryptVaultToFile(hugeSalt, TEST_VAULT_PASSWORD)).rejects.toThrow(/salt/i);
    });

    it('should reject invalid IV length, truncated metadata, and incomplete ciphertext', async () => {
      const badIv = craftRawVault(1000, 16, 8, 0, 20);
      await expect(decryptVaultToFile(badIv, TEST_VAULT_PASSWORD)).rejects.toThrow(/iv/i);

      const badMeta = craftRawVault(1000, 16, 12, 5000, 20);
      await expect(decryptVaultToFile(badMeta, TEST_VAULT_PASSWORD)).rejects.toThrow(/metadata/i);

      const shortCipher = craftRawVault(1000, 16, 12, 0, 5);
      await expect(decryptVaultToFile(shortCipher, TEST_VAULT_PASSWORD)).rejects.toThrow(/incomplete ciphertext/i);
    });
  });

  describe('End-to-End Encryption and Decryption Roundtrip', () => {
    it('should encrypt a file into an authenticated .priv container', async () => {
      const original = createSyntheticPlaintextFile('financial-records.pdf', 1024);
      const encrypted = await encryptFileToVault(
        original,
        TEST_VAULT_PASSWORD,
        FAST_TEST_ENCRYPT_OPTIONS,
        'financial-records.pdf'
      );

      expect(encrypted.success).toBe(true);
      expect(encrypted.fileName).toBe('financial-records.pdf.priv');
      expect(encrypted.mimeType).toBe('application/octet-stream');
      expect(encrypted.fileSize).toBeGreaterThan(1024);
      expect(encrypted.metadata?.algorithm).toBe('AES-GCM-256');
    });

    it('should roundtrip a 0-byte file and preserve MIME type when given ArrayBuffer', async () => {
      const emptyBuf = new ArrayBuffer(0);
      const encrypted = await encryptFileToVault(
        emptyBuf,
        TEST_VAULT_PASSWORD,
        FAST_TEST_ENCRYPT_OPTIONS,
        'empty.txt',
        'text/plain'
      );

      const decrypted = await decryptVaultToFile(encrypted.blob, TEST_VAULT_PASSWORD);
      expect(decrypted.fileName).toBe('empty.txt');
      expect(decrypted.fileSize).toBe(0);
      expect(decrypted.mimeType).toBe('text/plain');
    });

    it('should sanitize path traversal filenames during decryption', async () => {
      const payload = new Uint8Array([1, 2, 3, 4]).buffer;
      const encrypted = await encryptFileToVault(
        payload,
        TEST_VAULT_PASSWORD,
        FAST_TEST_ENCRYPT_OPTIONS,
        '../../evil.exe',
        'application/octet-stream'
      );

      const decrypted = await decryptVaultToFile(encrypted.blob, TEST_VAULT_PASSWORD);
      expect(decrypted.fileName).toBe('evil.exe');
    });

    it('should decrypt a vault container back to the exact original plaintext bytes', async () => {
      const original = createSyntheticPlaintextFile('contract.pdf', 2048);
      const originalBytes = new Uint8Array(await original.arrayBuffer());

      const encrypted = await encryptFileToVault(
        original,
        TEST_VAULT_PASSWORD,
        FAST_TEST_ENCRYPT_OPTIONS,
        'contract.pdf'
      );

      const decrypted = await decryptVaultToFile(
        encrypted.blob,
        TEST_VAULT_PASSWORD
      );

      expect(decrypted.success).toBe(true);
      expect(decrypted.fileName).toBe('contract.pdf');
      expect(decrypted.mimeType).toBe('application/pdf');
      expect(decrypted.fileSize).toBe(2048);

      const decryptedBytes = new Uint8Array(await decrypted.blob.arrayBuffer());
      expect(decryptedBytes.length).toBe(originalBytes.length);
      for (let i = 0; i < 20; i++) {
        expect(decryptedBytes[i]).toBe(originalBytes[i]);
      }
    });

    it('should reject decryption when given the wrong password', async () => {
      const original = createSyntheticPlaintextFile('secret.txt', 512);
      const encrypted = await encryptFileToVault(
        original,
        TEST_VAULT_PASSWORD,
        FAST_TEST_ENCRYPT_OPTIONS,
        'secret.txt'
      );

      await expect(
        decryptVaultToFile(encrypted.blob, WRONG_VAULT_PASSWORD)
      ).rejects.toThrow(/password|authentication|failed/i);
    });

    it('should reject corrupted or truncated vault container', async () => {
      const corrupted = createSyntheticCorruptedVaultFile();
      await expect(
        decryptVaultToFile(corrupted, TEST_VAULT_PASSWORD)
      ).rejects.toThrow(/corrupt|invalid|header/i);
    });

    it('should reject decryption if container metadata header is tampered with (AAD binding)', async () => {
      const original = createSyntheticPlaintextFile('tamper-test.pdf', 1024);
      const encrypted = await encryptFileToVault(
        original,
        TEST_VAULT_PASSWORD,
        FAST_TEST_ENCRYPT_OPTIONS,
        'tamper-test.pdf'
      );

      const containerBytes = new Uint8Array(await encrypted.blob.arrayBuffer());
      const metaOffset = 4 + 1 + 4 + 1 + 16 + 1 + 12 + 2;
      containerBytes[metaOffset + 5] ^= 0xff;

      const tamperedBlob = new Blob([containerBytes], { type: 'application/octet-stream' });
      await expect(
        decryptVaultToFile(tamperedBlob, TEST_VAULT_PASSWORD)
      ).rejects.toThrow(/decryption failed|authentication/i);
    });

    it('should redact original filename to redacted.bin when embedOriginalFilename is false', async () => {
      const original = createSyntheticPlaintextFile('top-secret-tax-file.pdf', 512);
      const encrypted = await encryptFileToVault(
        original,
        TEST_VAULT_PASSWORD,
        { ...FAST_TEST_ENCRYPT_OPTIONS, embedOriginalFilename: false },
        'top-secret-tax-file.pdf'
      );

      const containerBytes = new Uint8Array(await encrypted.blob.arrayBuffer());
      const containerText = new TextDecoder('utf-8', { fatal: false }).decode(containerBytes);
      expect(containerText).not.toContain('top-secret-tax-file.pdf');
      expect(containerText).toContain('redacted.bin');

      const decrypted = await decryptVaultToFile(encrypted.blob, TEST_VAULT_PASSWORD);
      expect(decrypted.fileName).toBe('redacted.bin');
    });
  });
});
