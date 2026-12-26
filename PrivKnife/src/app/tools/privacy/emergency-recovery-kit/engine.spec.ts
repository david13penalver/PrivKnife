import { describe, it, expect } from 'vitest';
import {
  getPageDimensionsMm,
  computeDocumentHash,
  computeTemplateHash,
  generateVerificationQrPayload,
  generateEmergencyKitSvg,
  generateEmergencyKitPdf,
  escapeXml,
  wrapTextLines,
  sanitizePdfWinAnsi,
} from './engine';
import {
  DEFAULT_EMERGENCY_KIT_OPTIONS,
  SAMPLE_CRYPTO_VAULT_OPTIONS,
} from './test-fixtures';

describe('EmergencyRecoveryKit Engine', () => {
  it('should return physical dimensions for A4 and US Letter formats', () => {
    const a4 = getPageDimensionsMm('a4');
    expect(a4.width).toBe(210);
    expect(a4.height).toBe(297);

    const letter = getPageDimensionsMm('us_letter');
    expect(letter.width).toBeCloseTo(215.9, 1);
    expect(letter.height).toBeCloseTo(279.4, 1);
  });

  describe('escapeXml & XSS Protection (DEFECT-59-01)', () => {
    it('should escape XML entities correctly', () => {
      expect(escapeXml('<script>alert(1)</script>')).toBe(
        '&lt;script&gt;alert(1)&lt;/script&gt;'
      );
      expect(escapeXml("Alice & Bob's")).toBe('Alice &amp; Bob&apos;s');
      expect(escapeXml('')).toBe('');
    });

    it('should escape malicious text in kitTitle, vaultCustodian, and additionalInstructions in SVG', () => {
      const maliciousOptions = {
        ...DEFAULT_EMERGENCY_KIT_OPTIONS,
        kitTitle: 'Evil</text><img src=x onerror=alert(1)><text>',
        vaultCustodian: 'Jane<script>window.__xss=true</script>',
        additionalInstructions: 'Directives<svg onload=1>',
      };

      const svg = generateEmergencyKitSvg(maliciousOptions, 'mock-hash');
      expect(svg).not.toContain('<img src=x');
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain('<svg onload=1>');
      expect(svg.toLowerCase()).toContain('&lt;img src=x');
      expect(svg).toContain('&lt;script&gt;');
    });
  });

  describe('Text Wrapping & PDF WinAnsi Sanitization', () => {
    it('should wrap long Unicode/CJK/unbroken strings into bounded lines', () => {
      const lines = wrapTextLines(
        'José García — café 🔐 日本語テスト مرحبا بالعالم ' + 'A'.repeat(120),
        40,
        3
      );
      expect(lines.length).toBe(3);
      for (const line of lines) {
        expect(Array.from(line).length).toBeLessThanOrEqual(41);
      }
    });

    it('should strip unsupported emoji and normalize typography for jsPDF WinAnsi', () => {
      expect(sanitizePdfWinAnsi('✂️ FOLD • SEAL — café …')).toBe('FOLD | SEAL - café ...');
    });
  });

  it('should compute cryptographic SHA-256 hash string', async () => {
    const hash = await computeDocumentHash('PrivKnife Emergency Vault Document');
    expect(hash).toBeDefined();
    expect(hash.length).toBe(64);
    expect(/^[0-9a-f]{64}$/.test(hash)).toBe(true);
  });

  describe('computeTemplateHash & Consistency (DEFECT-59-03)', () => {
    it('should compute a deterministic 64-character SHA-256 hash matching PDF', async () => {
      const hash1 = await computeTemplateHash(DEFAULT_EMERGENCY_KIT_OPTIONS);
      const hash2 = await computeTemplateHash(DEFAULT_EMERGENCY_KIT_OPTIONS);

      expect(hash1).toBe(hash2);
      expect(hash1.length).toBe(64);
      expect(/^[0-9a-f]{64}$/.test(hash1)).toBe(true);

      const pdfResult = await generateEmergencyKitPdf(DEFAULT_EMERGENCY_KIT_OPTIONS, hash1);
      expect(pdfResult.checksumSha256).toBe(hash1);
    });
  });

  it('should generate offline verification QR payload without external URLs', () => {
    const payload = generateVerificationQrPayload(
      DEFAULT_EMERGENCY_KIT_OPTIONS,
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
    expect(payload).toContain('OFFLINE INTEGRITY CHECK');
    expect(payload).toContain('SHA256:');
    expect(payload).not.toContain('http://');
    expect(payload).not.toContain('https://');
  });

  it('should generate vector SVG preview with directives and real vector QR modules', () => {
    const svg = generateEmergencyKitSvg(
      DEFAULT_EMERGENCY_KIT_OPTIONS,
      'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0'
    );
    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox=');
    expect(svg).toContain('width="100%"');
    expect(svg).toContain('CONFIDENTIAL EMERGENCY');
    expect(svg).toContain('Master Password Vault');
    expect(svg).toContain('2FA Backup');
    expect(svg).toContain('Cryptographic Seed Phrase (24 Words');
    expect(svg).toContain('Emergency Contacts');
    expect(svg).toContain('Directives for Custodian');
    expect(svg).toContain('OFFLINE QR');
    expect(svg).toContain('<path d="M');
    expect(svg).toContain('Tamper Seal & Fold Guide');
    expect(svg).toContain('SHA-256:');
    expect(svg).toContain('</svg>');

    const noQr = generateEmergencyKitSvg(
      { ...DEFAULT_EMERGENCY_KIT_OPTIONS, includeOfflineChecksumQr: false },
      'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0'
    );
    expect(noQr).not.toContain('OFFLINE QR');
  });

  it('should wrap long directives into <tspan> lines in SVG', () => {
    const longText = 'Keep this sealed physical envelope in a fireproof safe at the primary bank branch and deliver only upon verified legal request with two witnesses present.';
    const svg = generateEmergencyKitSvg(
      { ...DEFAULT_EMERGENCY_KIT_OPTIONS, additionalInstructions: longText },
      '1234567890123456789012345678901234567890123456789012345678901234'
    );
    expect(svg).toContain('<tspan');
  });

  it('should renumber enabled sections sequentially and apply monochrome tamper box styling', () => {
    const svg = generateEmergencyKitSvg(
      SAMPLE_CRYPTO_VAULT_OPTIONS,
      '1234567890123456789012345678901234567890123456789012345678901234'
    );
    expect(svg).toContain('1. Cryptographic Seed Phrase (12 Words');
    expect(svg).toContain('2. Emergency Contacts');
    expect(svg).not.toContain('Master Password Vault');
    expect(svg).not.toContain('#fffbeb');
  });

  it('should generate vector PDF blob with jsPDF even without tamper seals and with Unicode/emoji', async () => {
    const result = await generateEmergencyKitPdf(DEFAULT_EMERGENCY_KIT_OPTIONS);
    expect(result.success).toBe(true);
    expect(result.blob).toBeDefined();
    expect(result.blob.size).toBeGreaterThan(1000);
    expect(result.mimeType).toBe('application/pdf');
    expect(result.fileName).toContain('emergency_recovery_kit');
    expect(result.checksumSha256.length).toBe(64);

    const noSeal = await generateEmergencyKitPdf({
      ...DEFAULT_EMERGENCY_KIT_OPTIONS,
      kitTitle: 'José García — café 🔐',
      additionalInstructions: 'Deliver to executor ✂️ immediately.',
      includeTamperFoldSeals: false,
    });
    expect(noSeal.success).toBe(true);
    expect(noSeal.blob.size).toBeGreaterThan(1000);
  });
});
