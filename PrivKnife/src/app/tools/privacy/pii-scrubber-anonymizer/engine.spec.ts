import { describe, it, expect } from 'vitest';
import {
  validateScrubberOptions,
  luhnCheck,
  scrubPiiText,
  processPiiScrub,
} from './engine';
import {
  DEFAULT_SCRUBBER_OPTIONS,
  MASK_SCRUBBER_OPTIONS,
  PSEUDONYM_SCRUBBER_OPTIONS,
  SAMPLE_SERVER_LOG,
  SAMPLE_CSV_DATA,
  createSyntheticLogFile,
  createSyntheticCsvFile,
} from './test-fixtures';
import { PiiScrubberAnonymizerOptions } from './types';

describe('PII Log & CSV Scrubber Engine (Seam 1)', () => {
  describe('Parameter Validation & Guardrails', () => {
    it('should validate default options successfully', () => {
      const res = validateScrubberOptions(DEFAULT_SCRUBBER_OPTIONS);
      expect(res.valid).toBe(true);
      expect(res.error).toBeUndefined();
    });

    it('should reject null or undefined options', () => {
      const res = validateScrubberOptions(
        null as unknown as PiiScrubberAnonymizerOptions
      );
      expect(res.valid).toBe(false);
      expect(res.error).toContain('required');
    });

    it('should reject invalid redaction modes', () => {
      const invalid = { ...DEFAULT_SCRUBBER_OPTIONS, redactionMode: 'magic' as any };
      const res = validateScrubberOptions(invalid);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('redaction mode');
    });

    it('should require customSalt when salted_hash_pseudonym mode is selected', () => {
      const invalid = {
        ...DEFAULT_SCRUBBER_OPTIONS,
        redactionMode: 'salted_hash_pseudonym' as const,
        customSalt: '',
      };
      const res = validateScrubberOptions(invalid);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('salt');
    });

    it('should reject invalid custom regex pattern syntax', () => {
      const invalid = {
        ...DEFAULT_SCRUBBER_OPTIONS,
        customRegexPatterns: '[unclosed-bracket',
      };
      const res = validateScrubberOptions(invalid);
      expect(res.valid).toBe(false);
      expect(res.error).toMatch(/invalid.*regex/i);
    });
  });

  describe('Luhn Credit Card Verification Checksum', () => {
    it('should accept valid credit card numbers', () => {
      expect(luhnCheck('4111111111111111')).toBe(true);
      expect(luhnCheck('4532123456789014')).toBe(true);
    });

    it('should reject invalid and all-zero credit card numbers', () => {
      expect(luhnCheck('4532123456789011')).toBe(false);
      expect(luhnCheck('1234567890123456')).toBe(false);
      expect(luhnCheck('0000000000000000')).toBe(false);
    });
  });

  describe('PII Redaction Modes & Edge Cases', () => {
    it('should scrub PII using replacement_tag mode', async () => {
      const { sanitized, stats } = await scrubPiiText(
        SAMPLE_SERVER_LOG,
        DEFAULT_SCRUBBER_OPTIONS
      );

      expect(sanitized).toContain('[EMAIL_REDACTED]');
      expect(sanitized).toContain('[IP_REDACTED]');
      expect(sanitized).toContain('[PHONE_REDACTED]');
      expect(sanitized).toContain('[SSN_REDACTED]');
      expect(sanitized).toContain('[API_KEY_REDACTED]');
      expect(sanitized).not.toContain('alice@acme.corp');
      expect(sanitized).not.toContain('192.168.1.45');
      expect(sanitized).not.toContain('123-45-6789');

      expect(stats.emailsRedacted).toBe(2);
      expect(stats.ipsRedacted).toBe(2);
      expect(stats.phonesRedacted).toBe(1);
      expect(stats.ssnsRedacted).toBe(1);
      expect(stats.apiTokensRedacted).toBe(1);
      expect(stats.totalRedactions).toBeGreaterThanOrEqual(7);
    });

    it('should scrub PII using mask_characters mode', async () => {
      const { sanitized } = await scrubPiiText(
        SAMPLE_SERVER_LOG,
        MASK_SCRUBBER_OPTIONS
      );

      expect(sanitized).toContain('***-**-6789');
      expect(sanitized).not.toContain('alice@acme.corp');
      expect(sanitized).not.toContain('123-45-6789');
    });

    it('should scrub PII using salted_hash_pseudonym mode consistently', async () => {
      const { sanitized } = await scrubPiiText(
        SAMPLE_SERVER_LOG,
        PSEUDONYM_SCRUBBER_OPTIONS
      );

      expect(sanitized).not.toContain('alice@acme.corp');
      expect(sanitized).not.toContain('192.168.1.45');
      expect(sanitized).toMatch(/USER_[0-9a-f]{12}/);
      expect(sanitized).toMatch(/IP_[0-9a-f]{12}/);
    });

    it('should scrub full, compressed, and loopback IPv6 addresses while ignoring version numbers', async () => {
      const ipv6Log = 'Connections from 2001:0db8:85a3:0000:0000:8a2e:0370:7334, fe80::1ff:fe23:4567:890a, and ::1 (v2.4.18.0, version 2.4.18.0, 1.2.3.4.5).';

      const tagResult = await scrubPiiText(ipv6Log, DEFAULT_SCRUBBER_OPTIONS);
      expect(tagResult.sanitized).not.toContain('2001:0db8:85a3:0000:0000:8a2e:0370:7334');
      expect(tagResult.sanitized).not.toContain('fe80::1ff:fe23:4567:890a');
      expect(tagResult.sanitized).not.toContain('::1');
      expect(tagResult.sanitized).toContain('v2.4.18.0');
      expect(tagResult.sanitized).toContain('version 2.4.18.0');
      expect(tagResult.sanitized).toContain('1.2.3.4.5');
      expect(tagResult.stats.ipsRedacted).toBe(3);

      const maskResult = await scrubPiiText(ipv6Log, MASK_SCRUBBER_OPTIONS);
      expect(maskResult.stats.ipsRedacted).toBe(3);

      const pseudoResult = await scrubPiiText(ipv6Log, PSEUDONYM_SCRUBBER_OPTIONS);
      expect(pseudoResult.stats.ipsRedacted).toBe(3);
      expect(pseudoResult.sanitized).toMatch(/IP_[0-9a-f]{12}/);
    });

    it('should redact apostrophe & Unicode emails in full', async () => {
      const text = "Contact alice.o'connor+test@sub.example.co.uk or test@café.example today.";
      const res = await scrubPiiText(text, DEFAULT_SCRUBBER_OPTIONS);
      expect(res.sanitized).not.toContain("alice.o'");
      expect(res.sanitized).not.toContain('café.example');
      expect(res.sanitized).toBe('Contact [EMAIL_REDACTED] or [EMAIL_REDACTED] today.');
      expect(res.stats.emailsRedacted).toBe(2);
    });

    it('should reject order-ID SSNs and invalid SSA area numbers while matching valid SSNs', async () => {
      const text = 'Order ORD-123-45-6789 invalid 000-12-3456 666-12-3456 900-12-3456 valid 123-45-6789.';
      const res = await scrubPiiText(text, DEFAULT_SCRUBBER_OPTIONS);
      expect(res.sanitized).toContain('ORD-123-45-6789');
      expect(res.sanitized).toContain('000-12-3456');
      expect(res.sanitized).toContain('666-12-3456');
      expect(res.sanitized).toContain('900-12-3456');
      expect(res.sanitized).toContain('valid [SSN_REDACTED].');
      expect(res.stats.ssnsRedacted).toBe(1);
    });

    it('should redact international phones while ignoring Unix timestamps', async () => {
      const text = 'Call +34 612 345 678 or +44 20 7946 0958 at ts=1735241751.';
      const res = await scrubPiiText(text, DEFAULT_SCRUBBER_OPTIONS);
      expect(res.sanitized).toBe('Call [PHONE_REDACTED] or [PHONE_REDACTED] at ts=1735241751.');
      expect(res.stats.phonesRedacted).toBe(2);
    });

    it('should redact AWS access keys as API tokens', async () => {
      const text = 'aws_access_key_id=AKIAIOSFODNN7EXAMPLE';
      const res = await scrubPiiText(text, DEFAULT_SCRUBBER_OPTIONS);
      expect(res.sanitized).toBe('aws_access_key_id=[API_KEY_REDACTED]');
      expect(res.stats.apiTokensRedacted).toBe(1);
    });

    it('should never infinite-loop on zero-length custom regex patterns', async () => {
      const text = 'Employee EMP-1024 checked in.';
      const options: PiiScrubberAnonymizerOptions = {
        ...DEFAULT_SCRUBBER_OPTIONS,
        customRegexPatterns: 'EMP-\\d{4}|',
      };
      const res = await scrubPiiText(text, options);
      expect(res.sanitized).toBe('Employee [CUSTOM_REDACTED] checked in.');
      expect(res.stats.customMatchesRedacted).toBe(1);

      const starRes = await scrubPiiText('abc', {
        ...DEFAULT_SCRUBBER_OPTIONS,
        customRegexPatterns: 'a*',
      });
      expect(starRes.sanitized).toBe('[CUSTOM_REDACTED]bc');
      expect(starRes.stats.customMatchesRedacted).toBe(1);
    });

    it('should redact custom regex matches and record customMatchesRedacted stat', async () => {
      const customLog = 'Employee EMP-1024 accessed file DOC-9871.';
      const options: PiiScrubberAnonymizerOptions = {
        ...DEFAULT_SCRUBBER_OPTIONS,
        customRegexPatterns: 'EMP-\\d{4}|DOC-\\d{4}',
      };

      const result = await scrubPiiText(customLog, options);
      expect(result.sanitized).toBe('Employee [CUSTOM_REDACTED] accessed file [CUSTOM_REDACTED].');
      expect(result.stats.customMatchesRedacted).toBe(2);
      expect(result.stats.totalRedactions).toBe(2);
    });
  });

  describe('Deliverable Export Serialization (processPiiScrub)', () => {
    it('should scrub log file and produce deliverable text result', async () => {
      const file = createSyntheticLogFile();
      const result = await processPiiScrub(
        file,
        DEFAULT_SCRUBBER_OPTIONS,
        'access.log'
      );

      expect(result.success).toBe(true);
      expect(result.fileName).toBe('access-sanitized.txt');
      expect(result.mimeType).toBe('text/plain');
      expect(result.blob.size).toBeGreaterThan(0);
      expect(result.auditStats.totalRedactions).toBeGreaterThan(0);
    });

    it('should scrub CSV file and produce deliverable CSV result', async () => {
      const file = createSyntheticCsvFile();
      const result = await processPiiScrub(
        file,
        { ...DEFAULT_SCRUBBER_OPTIONS, outputFormat: 'csv' },
        'customers.csv'
      );

      expect(result.success).toBe(true);
      expect(result.fileName).toBe('customers-sanitized.csv');
      expect(result.mimeType).toBe('text/csv');
      expect(result.sanitizedText).toContain('id,name,email,ip,phone');
      expect(result.sanitizedText).not.toContain('alice@acme.corp');
    });

    it('should support JSON output format with audit report', async () => {
      const file = createSyntheticLogFile();
      const result = await processPiiScrub(
        file,
        { ...DEFAULT_SCRUBBER_OPTIONS, outputFormat: 'json' },
        'app.log'
      );

      expect(result.success).toBe(true);
      expect(result.fileName).toBe('app-sanitized.json');
      expect(result.mimeType).toBe('application/json');

      const json = JSON.parse(result.sanitizedText);
      expect(json.sanitizedContent).toBeDefined();
      expect(json.auditStats).toBeDefined();
    });
  });
});
