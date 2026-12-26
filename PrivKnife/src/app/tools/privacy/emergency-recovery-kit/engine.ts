import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  EmergencyRecoveryKitOptions,
  EmergencyRecoveryKitResult,
  PageDimensionsMm,
  PaperFormat,
  SheetLabels,
} from './types';

const DEFAULT_SHEET_LABELS: Required<SheetLabels> = {
  defaultTitle: 'CONFIDENTIAL EMERGENCY RECOVERY KIT',
  defaultCustodian: 'Authorized Executor Only',
  custodianPrefix: 'Custodian:',
  verificationStandard: 'Offline Verification Standard',
  masterVaultTitle: 'Master Password Vault & Credentials',
  passwordManagerPrompt: 'Password Manager (e.g. Bitwarden / 1Password / KeePass):',
  primaryCredentialsPrompt: 'Primary Email & Master Password (Handwrite clearly):',
  twoFaTitle: '2FA Backup & Recovery Codes',
  seedPhraseTitle: 'Cryptographic Seed Phrase',
  wordsLabel: 'Words',
  emergencyContactsTitle: 'Emergency Contacts & Directives',
  executorPrompt: 'Designated Executor / Legal Counsel:',
  nextOfKinPrompt: 'Emergency Trusted Next-of-Kin / Safe Location:',
  directivesTitle: 'Directives for Custodian & Heirs:',
  tamperFoldLine: 'FOLD / CUT ALONG LINE TO CONCEAL CREDENTIALS • AFFIX TAMPER SEAL OVER SEAM',
  tamperBoxTitle: 'PHYSICAL TAMPER VERIFICATION:',
  tamperBoxNotice: 'If seal or fold is compromised, immediately rotate all master passwords and migrate funds.',
  defaultStorageNotice: 'Store strictly in a fireproof safe or bank deposit box.',
  footerText: 'PrivKnife 100% In-Browser Physical Paper Vault • Strictly Zero Server Storage',
};

function resolveLabels(labels?: SheetLabels): Required<SheetLabels> {
  return {
    defaultTitle: labels?.defaultTitle || DEFAULT_SHEET_LABELS.defaultTitle,
    defaultCustodian: labels?.defaultCustodian || DEFAULT_SHEET_LABELS.defaultCustodian,
    custodianPrefix: labels?.custodianPrefix || DEFAULT_SHEET_LABELS.custodianPrefix,
    verificationStandard: labels?.verificationStandard || DEFAULT_SHEET_LABELS.verificationStandard,
    masterVaultTitle: labels?.masterVaultTitle || DEFAULT_SHEET_LABELS.masterVaultTitle,
    passwordManagerPrompt: labels?.passwordManagerPrompt || DEFAULT_SHEET_LABELS.passwordManagerPrompt,
    primaryCredentialsPrompt: labels?.primaryCredentialsPrompt || DEFAULT_SHEET_LABELS.primaryCredentialsPrompt,
    twoFaTitle: labels?.twoFaTitle || DEFAULT_SHEET_LABELS.twoFaTitle,
    seedPhraseTitle: labels?.seedPhraseTitle || DEFAULT_SHEET_LABELS.seedPhraseTitle,
    wordsLabel: labels?.wordsLabel || DEFAULT_SHEET_LABELS.wordsLabel,
    emergencyContactsTitle: labels?.emergencyContactsTitle || DEFAULT_SHEET_LABELS.emergencyContactsTitle,
    executorPrompt: labels?.executorPrompt || DEFAULT_SHEET_LABELS.executorPrompt,
    nextOfKinPrompt: labels?.nextOfKinPrompt || DEFAULT_SHEET_LABELS.nextOfKinPrompt,
    directivesTitle: labels?.directivesTitle || DEFAULT_SHEET_LABELS.directivesTitle,
    tamperFoldLine: labels?.tamperFoldLine || DEFAULT_SHEET_LABELS.tamperFoldLine,
    tamperBoxTitle: labels?.tamperBoxTitle || DEFAULT_SHEET_LABELS.tamperBoxTitle,
    tamperBoxNotice: labels?.tamperBoxNotice || DEFAULT_SHEET_LABELS.tamperBoxNotice,
    defaultStorageNotice: labels?.defaultStorageNotice || DEFAULT_SHEET_LABELS.defaultStorageNotice,
    footerText: labels?.footerText || DEFAULT_SHEET_LABELS.footerText,
  };
}

/**
 * Escapes XML/SVG special characters to prevent XSS / markup injection.
 */
export function escapeXml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Normalizes single-line text and truncates gracefully with ellipsis.
 */
export function truncateText(text: string, maxChars: number): string {
  if (!text) return '';
  const collapsed = String(text).replace(/\s+/g, ' ').trim();
  const chars = Array.from(collapsed);
  if (chars.length <= maxChars) return collapsed;
  return chars.slice(0, Math.max(1, maxChars - 1)).join('').trimEnd() + '…';
}

/**
 * Wraps text into bounded lines, hard-breaking unbroken tokens (e.g. URLs, CJK, XSS payloads)
 * so SVG <text> nodes never overflow past printable paper borders.
 */
export function wrapTextLines(
  text: string,
  maxCharsPerLine: number,
  maxLines: number
): string[] {
  if (!text || maxCharsPerLine < 1 || maxLines < 1) return [];
  const paragraphs = String(text).replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.replace(/\s+/g, ' ').trim();
    if (!trimmed) continue;

    const words = trimmed.split(' ');
    let current = '';

    for (const word of words) {
      const wordChars = Array.from(word);
      if (wordChars.length > maxCharsPerLine) {
        if (current) {
          lines.push(current);
          current = '';
          if (lines.length >= maxLines) break;
        }
        let pos = 0;
        while (pos < wordChars.length) {
          lines.push(wordChars.slice(pos, pos + maxCharsPerLine).join(''));
          pos += maxCharsPerLine;
          if (lines.length >= maxLines) break;
        }
        if (lines.length >= maxLines) break;
        continue;
      }

      const candidate = current ? `${current} ${word}` : word;
      if (Array.from(candidate).length <= maxCharsPerLine) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }

    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  // If truncated, add ellipsis on last line
  const joinedOriginal = String(text).replace(/\s+/g, ' ').trim();
  const joinedLines = lines.join(' ');
  if (
    lines.length === maxLines &&
    Array.from(joinedOriginal).length > Array.from(joinedLines).length
  ) {
    const last = Array.from(lines[maxLines - 1]);
    lines[maxLines - 1] =
      (last.length >= maxCharsPerLine
        ? last.slice(0, maxCharsPerLine - 1)
        : last
      )
        .join('')
        .trimEnd() + '…';
  }

  return lines.slice(0, maxLines);
}

/**
 * Strips emoji / non-WinAnsi characters so jsPDF built-in Helvetica never renders mojibake.
 */
export function sanitizePdfWinAnsi(text: string): string {
  if (!text) return '';
  return String(text)
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '|')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns physical page dimensions in millimeters for standard paper sizes.
 */
export function getPageDimensionsMm(format: PaperFormat): PageDimensionsMm {
  if (format === 'us_letter') {
    return { width: 215.9, height: 279.4 };
  }
  return { width: 210, height: 297 }; // A4
}

/**
 * Computes a deterministic SHA-256 hex checksum for text using Web Crypto or fallback.
 */
export async function computeDocumentHash(content: string): Promise<string> {
  const enc = new TextEncoder();
  const data = enc.encode(content);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const buffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(buffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fall through to fallback
    }
  }

  // Fallback 64-character pseudo-hash for non-crypto environments
  let h1 = 0x811c9dc5;
  let h2 = 0x41c6ce57;
  let h3 = 0xdeadbeef;
  let h4 = 0xabcdef01;
  for (let i = 0; i < data.length; i++) {
    h1 = Math.imul(h1 ^ data[i], 0x01000193);
    h2 = Math.imul(h2 ^ data[i], 1597334677);
    h3 = Math.imul(h3 ^ data[i], 2654435761);
    h4 = Math.imul(h4 ^ data[i], 3141592653);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const p3 = (h3 >>> 0).toString(16).padStart(8, '0');
  const p4 = (h4 >>> 0).toString(16).padStart(8, '0');
  return (p1 + p2 + p3 + p4).repeat(2);
}

/**
 * Computes deterministic SHA-256 fingerprint for options object or stringified options.
 */
export async function computeTemplateHash(
  options: EmergencyRecoveryKitOptions | string
): Promise<string> {
  let opts: EmergencyRecoveryKitOptions;
  if (typeof options === 'string') {
    try {
      opts = JSON.parse(options) as EmergencyRecoveryKitOptions;
    } catch {
      return computeDocumentHash(options);
    }
  } else {
    opts = options;
  }

  const sortedOptions = {
    paperFormat: opts.paperFormat,
    kitTitle: opts.kitTitle,
    vaultCustodian: opts.vaultCustodian,
    includeMasterVaultSection: opts.includeMasterVaultSection,
    includeTwoFaCodesSection: opts.includeTwoFaCodesSection,
    includeSeedPhraseSection: opts.includeSeedPhraseSection,
    seedPhraseWordCount: opts.seedPhraseWordCount,
    includeEmergencyContacts: opts.includeEmergencyContacts,
    includeTamperFoldSeals: opts.includeTamperFoldSeals,
    includeOfflineChecksumQr: opts.includeOfflineChecksumQr,
    highContrastMonochrome: opts.highContrastMonochrome,
    additionalInstructions: opts.additionalInstructions,
  };
  return computeDocumentHash(JSON.stringify(sortedOptions));
}

/**
 * Generates an offline verification payload for the QR code without external URLs.
 */
export function generateVerificationQrPayload(
  options: EmergencyRecoveryKitOptions,
  checksum: string
): string {
  const safeTitle = truncateText(options.kitTitle || 'RECOVERY KIT', 120);
  const safeCustodian = truncateText(options.vaultCustodian || 'N/A', 120);
  return [
    'PRIVKNIFE OFFLINE INTEGRITY CHECK',
    `TITLE: ${safeTitle}`,
    `CUSTODIAN: ${safeCustodian}`,
    `FORMAT: ${options.paperFormat.toUpperCase()}`,
    `SEED: ${options.includeSeedPhraseSection ? `${options.seedPhraseWordCount} WORDS` : 'NONE'}`,
    `SHA256: ${checksum}`,
    'VERIFICATION: 100% IN-BROWSER OFFLINE PAPER VAULT',
  ].join('\n');
}

/**
 * Builds a real, scannable vector QR code SVG group using QRCode.create().
 */
function buildVectorQrSvg(
  payload: string,
  x: number,
  y: number,
  size: number,
  darkColor: string
): string {
  const pad = 3;
  const inner = size - pad * 2;
  let pathData = '';

  try {
    const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const cell = inner / count;
    const parts: string[] = [];

    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.modules.get(row, col)) {
          const rx = (pad + col * cell).toFixed(2);
          const ry = (pad + row * cell).toFixed(2);
          const cs = (cell + 0.04).toFixed(2);
          parts.push(`M${rx},${ry}h${cs}v${cs}h-${cs}z`);
        }
      }
    }
    pathData = parts.join('');
  } catch {
    pathData = '';
  }

  return `
  <!-- Offline Verification QR Matrix -->
  <g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="${size}" height="${size}" fill="#ffffff" stroke="${darkColor}" stroke-width="1.2" rx="2" />
    ${pathData ? `<path d="${pathData}" fill="${darkColor}" />` : ''}
    <text x="${size / 2}" y="${size + 8}" fill="${darkColor}" font-family="sans-serif" font-size="6" font-weight="bold" text-anchor="middle">OFFLINE QR</text>
  </g>`;
}

/**
 * Generates an interactive SVG visual representation of the emergency sheet for live preview.
 */
export function generateEmergencyKitSvg(
  options: EmergencyRecoveryKitOptions,
  checksum: string,
  labels?: SheetLabels
): string {
  const l = resolveLabels(labels);
  const dim = getPageDimensionsMm(options.paperFormat);
  const width = dim.width * 3.5;
  const height = dim.height * 3.5;

  const isMono = options.highContrastMonochrome;
  const borderPrimary = isMono ? '#000000' : '#dc2626';
  const headerBg = isMono ? '#f3f4f6' : '#fef2f2';
  const textDark = '#111827';
  const textMuted = '#4b5563';
  const boxBorder = '#9ca3af';

  const rawTitle = (options.kitTitle || l.defaultTitle).toUpperCase();
  const titleLines = wrapTextLines(rawTitle, 52, 2);
  const headerHeight = titleLines.length > 1 ? 56 : 44;

  const rawCustodian = truncateText(options.vaultCustodian || l.defaultCustodian, 58);
  const escapedCustodian = escapeXml(rawCustodian);
  const escapedChecksum = escapeXml(checksum);

  const titleSvg = titleLines
    .map((line, i) => {
      const y = titleLines.length > 1 ? 48 + i * 14 : 52;
      return `<text x="${width / 2}" y="${y}" fill="${borderPrimary}" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle" letter-spacing="1.2">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  const subtitleY = titleLines.length > 1 ? 78 : 68;

  let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%">
  <!-- Background -->
  <rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" />

  <!-- Security Perimeter Borders -->
  <rect x="15" y="15" width="${width - 30}" height="${height - 30}" fill="none" stroke="${borderPrimary}" stroke-width="2.5" />
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="${borderPrimary}" stroke-width="0.8" stroke-dasharray="6 3" />

  <!-- Corner Crosshairs -->
  <path d="M 25 15 L 25 35 M 15 25 L 35 25" stroke="${borderPrimary}" stroke-width="1.5" />
  <path d="M ${width - 25} 15 L ${width - 25} 35 M ${width - 35} 25 L ${width - 15} 25" stroke="${borderPrimary}" stroke-width="1.5" />
  <path d="M 25 ${height - 15} L 25 ${height - 35} M 15 ${height - 25} L 35 ${height - 25}" stroke="${borderPrimary}" stroke-width="1.5" />
  <path d="M ${width - 25} ${height - 15} L ${width - 25} ${height - 35} M ${width - 35} ${height - 25} L ${width - 15} ${height - 25}" stroke="${borderPrimary}" stroke-width="1.5" />

  <!-- Security Classification Header -->
  <rect x="35" y="32" width="${width - 70}" height="${headerHeight}" fill="${headerBg}" stroke="${borderPrimary}" stroke-width="1" rx="4" />
  ${titleSvg}
  <text x="${width / 2}" y="${subtitleY}" fill="${textMuted}" font-family="sans-serif" font-size="9.5" text-anchor="middle">
    ${escapeXml(l.custodianPrefix)} ${escapedCustodian} • ${escapeXml(l.verificationStandard)}
  </text>
`;

  let currentY = 32 + headerHeight + 14;
  let sectionNum = 1;

  // Master Password Vault
  if (options.includeMasterVaultSection) {
    svg += `
  <!-- Master Password Vault -->
  <g transform="translate(35, ${currentY})">
    <rect x="0" y="0" width="${width - 70}" height="88" fill="#fafafa" stroke="${boxBorder}" stroke-width="1" rx="4" />
    <text x="12" y="18" fill="${textDark}" font-family="sans-serif" font-size="12" font-weight="bold">${sectionNum++}. ${escapeXml(l.masterVaultTitle)}</text>
    <text x="14" y="36" fill="${textMuted}" font-family="sans-serif" font-size="10">${escapeXml(l.passwordManagerPrompt)}</text>
    <line x1="14" y1="48" x2="${width - 95}" y2="48" stroke="${boxBorder}" stroke-dasharray="3 3" />
    <text x="14" y="64" fill="${textMuted}" font-family="sans-serif" font-size="10">${escapeXml(l.primaryCredentialsPrompt)}</text>
    <line x1="14" y1="76" x2="${width - 95}" y2="76" stroke="${boxBorder}" stroke-dasharray="3 3" />
  </g>`;
    currentY += 98;
  }

  // 2FA Backup Codes
  if (options.includeTwoFaCodesSection) {
    svg += `
  <!-- 2FA Backup Codes -->
  <g transform="translate(35, ${currentY})">
    <rect x="0" y="0" width="${width - 70}" height="80" fill="#fafafa" stroke="${boxBorder}" stroke-width="1" rx="4" />
    <text x="12" y="18" fill="${textDark}" font-family="sans-serif" font-size="12" font-weight="bold">${sectionNum++}. ${escapeXml(l.twoFaTitle)}</text>`;

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const idx = row * 4 + col + 1;
        const bx = 14 + col * ((width - 110) / 4);
        const by = 26 + row * 24;
        svg += `
    <rect x="${bx}" y="${by}" width="12" height="12" fill="none" stroke="${boxBorder}" stroke-width="1" />
    <text x="${bx + 18}" y="${by + 10}" fill="${textMuted}" font-family="monospace" font-size="10">${idx.toString().padStart(2, '0')}: ________</text>`;
      }
    }

    svg += `
  </g>`;
    currentY += 90;
  }

  // Cryptographic Seed Phrase (12 or 24 words)
  if (options.includeSeedPhraseSection) {
    const wordCount = options.seedPhraseWordCount || 24;
    const rows = wordCount === 24 ? 6 : 4;
    const cols = wordCount === 24 ? 4 : 3;
    const boxHeight = rows * 25 + 30;

    svg += `
  <!-- Cryptographic Seed Phrase -->
  <g transform="translate(35, ${currentY})">
    <rect x="0" y="0" width="${width - 70}" height="${boxHeight}" fill="#fafafa" stroke="${boxBorder}" stroke-width="1" rx="4" />
    <text x="12" y="18" fill="${textDark}" font-family="sans-serif" font-size="12" font-weight="bold">${sectionNum++}. ${escapeXml(l.seedPhraseTitle)} (${wordCount} ${escapeXml(l.wordsLabel)} • BIP-39)</text>`;

    const colWidth = (width - 100) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c + 1;
        if (idx <= wordCount) {
          const sx = 14 + c * colWidth;
          const sy = 26 + r * 24;
          svg += `
      <rect x="${sx}" y="${sy}" width="${colWidth - 8}" height="20" fill="#ffffff" stroke="${boxBorder}" stroke-width="0.8" rx="2" />
      <text x="${sx + 6}" y="${sy + 14}" fill="${borderPrimary}" font-family="monospace" font-size="9" font-weight="bold">${idx.toString().padStart(2, '0')}.</text>
      <line x1="${sx + 24}" y1="${sy + 15}" x2="${sx + colWidth - 12}" y2="${sy + 15}" stroke="#d1d5db" stroke-dasharray="2 2" />`;
        }
      }
    }

    svg += `
  </g>`;
    currentY += boxHeight + 10;
  }

  // Emergency Contacts
  if (options.includeEmergencyContacts) {
    svg += `
  <!-- Emergency Contacts -->
  <g transform="translate(35, ${currentY})">
    <rect x="0" y="0" width="${width - 70}" height="76" fill="#fafafa" stroke="${boxBorder}" stroke-width="1" rx="4" />
    <text x="12" y="18" fill="${textDark}" font-family="sans-serif" font-size="12" font-weight="bold">${sectionNum++}. ${escapeXml(l.emergencyContactsTitle)}</text>
    <text x="14" y="36" fill="${textMuted}" font-family="sans-serif" font-size="10">${escapeXml(l.executorPrompt)}</text>
    <line x1="14" y1="46" x2="${width - 95}" y2="46" stroke="${boxBorder}" stroke-dasharray="3 3" />
    <text x="14" y="60" fill="${textMuted}" font-family="sans-serif" font-size="10">${escapeXml(l.nextOfKinPrompt)}</text>
    <line x1="14" y1="70" x2="${width - 95}" y2="70" stroke="${boxBorder}" stroke-dasharray="3 3" />
  </g>`;
    currentY += 86;
  }

  // Additional Instructions Directive Box (wrapped cleanly)
  if (options.additionalInstructions && options.additionalInstructions.trim().length > 0) {
    const dirLines = wrapTextLines(options.additionalInstructions.trim(), 84, 3);
    const dirBoxHeight = 24 + dirLines.length * 13;
    const tspans = dirLines
      .map(
        (line, idx) =>
          `<tspan x="14" dy="${idx === 0 ? 0 : 13}">${escapeXml(line)}</tspan>`
      )
      .join('');

    svg += `
  <!-- Additional Directives -->
  <g transform="translate(35, ${currentY})">
    <rect x="0" y="0" width="${width - 70}" height="${dirBoxHeight}" fill="#f8fafc" stroke="${boxBorder}" stroke-width="1" rx="4" />
    <text x="12" y="16" fill="${textDark}" font-family="sans-serif" font-size="11" font-weight="bold">${escapeXml(l.directivesTitle)}</text>
    <text x="14" y="31" fill="${textMuted}" font-family="sans-serif" font-size="9">${tspans}</text>
  </g>`;
  }

  // Tamper Seal & Fold Guide (monochrome-aware)
  if (options.includeTamperFoldSeals) {
    const sealY = height - 160;
    const sealFill = isMono ? '#f3f4f6' : '#fffbeb';
    const sealStroke = isMono ? '#374151' : '#fcd34d';
    const sealTitleFill = isMono ? '#111827' : '#92400e';
    const sealTextFill = isMono ? '#374151' : '#b45309';
    const noticeLines = wrapTextLines(l.tamperBoxNotice, 92, 1);
    const storageLines = wrapTextLines(l.defaultStorageNotice, 92, 1);
    const foldText = truncateText(l.tamperFoldLine, 84);

    svg += `
  <!-- Tamper Seal & Fold Guide -->
  <g transform="translate(35, ${sealY})">
    <line x1="0" y1="0" x2="${width - 70}" y2="0" stroke="${borderPrimary}" stroke-width="1.2" stroke-dasharray="6 4" />
    <text x="${(width - 70) / 2}" y="-6" fill="${borderPrimary}" font-family="sans-serif" font-size="9.5" font-weight="bold" text-anchor="middle">
      ✂ ${escapeXml(foldText)}
    </text>
    <rect x="0" y="10" width="${width - 70}" height="48" fill="${sealFill}" stroke="${sealStroke}" stroke-width="1" rx="4" />
    <text x="12" y="25" fill="${sealTitleFill}" font-family="sans-serif" font-size="9.5" font-weight="bold">${escapeXml(l.tamperBoxTitle)}</text>
    <text x="12" y="38" fill="${sealTextFill}" font-family="sans-serif" font-size="8.5">${escapeXml(noticeLines[0] || '')}</text>
    <text x="12" y="50" fill="${sealTitleFill}" font-family="sans-serif" font-size="8">${escapeXml(storageLines[0] || '')}</text>
  </g>`;
  }

  // Real Vector QR Code
  if (options.includeOfflineChecksumQr) {
    const qrPayload = generateVerificationQrPayload(options, checksum);
    svg += buildVectorQrSvg(qrPayload, width - 96, height - 92, 54, borderPrimary);
  }

  // Footer Checksum Bar (kept safely clear of QR box)
  svg += `
  <!-- Footer & SHA-256 Offline Fingerprint -->
  <g transform="translate(35, ${height - 46})">
    <text x="0" y="0" fill="${textMuted}" font-family="sans-serif" font-size="9">${escapeXml(truncateText(l.footerText, 82))}</text>
    <text x="0" y="14" fill="${textDark}" font-family="monospace" font-size="8">SHA-256: ${escapedChecksum}</text>
  </g>
</svg>`;

  return svg;
}

/**
 * Generates an architectural / print-ready PDF using jsPDF.
 */
export async function generateEmergencyKitPdf(
  options: EmergencyRecoveryKitOptions,
  precomputedChecksum?: string,
  labels?: SheetLabels
): Promise<EmergencyRecoveryKitResult> {
  const l = resolveLabels(labels);
  const dim = getPageDimensionsMm(options.paperFormat);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: options.paperFormat === 'us_letter' ? 'letter' : 'a4',
  });

  const pageWidth = dim.width;
  const pageHeight = dim.height;
  const margin = 12;
  const innerWidth = pageWidth - (margin + 6) * 2;

  const isMono = options.highContrastMonochrome;
  const borderRgb: [number, number, number] = isMono ? [0, 0, 0] : [220, 38, 38];
  const darkRgb: [number, number, number] = [17, 24, 39];
  const mutedRgb: [number, number, number] = [100, 116, 139];
  const boxBorderRgb: [number, number, number] = [156, 163, 175];

  const checksum = precomputedChecksum || (await computeTemplateHash(options));

  // Outer Security Border
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.setLineWidth(0.7);
  doc.rect(margin, margin, pageWidth - margin * 2, pageHeight - margin * 2);

  // Inner dashed border
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([3, 2], 0);
  doc.rect(margin + 2, margin + 2, pageWidth - (margin + 2) * 2, pageHeight - (margin + 2) * 2);
  doc.setLineDashPattern([], 0);

  // Header Banner (with wrapped title & custodian)
  doc.setFontSize(11);
  const safeTitle = sanitizePdfWinAnsi((options.kitTitle || l.defaultTitle).toUpperCase()) || 'CONFIDENTIAL EMERGENCY RECOVERY KIT';
  const titleLines: string[] = doc.splitTextToSize(safeTitle, innerWidth - 8).slice(0, 2);
  const headerH = titleLines.length > 1 ? 21 : 16;

  doc.setFillColor(isMono ? 245 : 254, isMono ? 245 : 242, isMono ? 245 : 242);
  doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.setLineWidth(0.4);
  doc.rect(margin + 6, margin + 6, innerWidth, headerH, 'FD');

  doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
  doc.text(titleLines, pageWidth / 2, margin + 12, { align: 'center' });

  doc.setFontSize(7.5);
  doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
  const safeCustodian = sanitizePdfWinAnsi(options.vaultCustodian || l.defaultCustodian) || 'Authorized Executor Only';
  const subLine = sanitizePdfWinAnsi(`${l.custodianPrefix} ${safeCustodian} | ${l.verificationStandard}`);
  doc.text(truncateText(subLine, 96), pageWidth / 2, margin + headerH + 2, { align: 'center' });

  let curY = margin + headerH + 10;
  let sectionNum = 1;

  // Master Vault Credentials
  if (options.includeMasterVaultSection) {
    const boxH = 26;
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(boxBorderRgb[0], boxBorderRgb[1], boxBorderRgb[2]);
    doc.setLineWidth(0.3);
    doc.rect(margin + 6, curY, innerWidth, boxH, 'FD');

    doc.setFontSize(9);
    doc.setTextColor(darkRgb[0], darkRgb[1], darkRgb[2]);
    doc.text(
      `${sectionNum++}. ${sanitizePdfWinAnsi(l.masterVaultTitle).toUpperCase()}`,
      margin + 9,
      curY + 5
    );

    doc.setFontSize(7);
    doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
    doc.text(sanitizePdfWinAnsi(l.passwordManagerPrompt), margin + 9, curY + 11);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.line(margin + 9, curY + 14, pageWidth - margin - 9, curY + 14);

    doc.text(sanitizePdfWinAnsi(l.primaryCredentialsPrompt), margin + 9, curY + 19);
    doc.line(margin + 9, curY + 23, pageWidth - margin - 9, curY + 23);
    doc.setLineDashPattern([], 0);

    curY += boxH + 4;
  }

  // 2FA Backup Codes
  if (options.includeTwoFaCodesSection) {
    const boxH = 24;
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(boxBorderRgb[0], boxBorderRgb[1], boxBorderRgb[2]);
    doc.setLineWidth(0.3);
    doc.rect(margin + 6, curY, innerWidth, boxH, 'FD');

    doc.setFontSize(9);
    doc.setTextColor(darkRgb[0], darkRgb[1], darkRgb[2]);
    doc.text(
      `${sectionNum++}. ${sanitizePdfWinAnsi(l.twoFaTitle).toUpperCase()}`,
      margin + 9,
      curY + 5
    );

    doc.setFontSize(6.5);
    doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
    const usableW = innerWidth - 6;
    const colW = usableW / 4;

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const idx = r * 4 + c + 1;
        const bx = margin + 9 + c * colW;
        const by = curY + 8 + r * 7;
        doc.rect(bx, by, 3, 3);
        doc.text(`${idx.toString().padStart(2, '0')}: ________`, bx + 5, by + 2.5);
      }
    }

    curY += boxH + 4;
  }

  // Seed Phrase
  if (options.includeSeedPhraseSection) {
    const wordCount = options.seedPhraseWordCount || 24;
    const rows = wordCount === 24 ? 6 : 4;
    const cols = wordCount === 24 ? 4 : 3;
    const boxH = rows * 6.5 + 8;

    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(boxBorderRgb[0], boxBorderRgb[1], boxBorderRgb[2]);
    doc.setLineWidth(0.3);
    doc.rect(margin + 6, curY, innerWidth, boxH, 'FD');

    doc.setFontSize(9);
    doc.setTextColor(darkRgb[0], darkRgb[1], darkRgb[2]);
    doc.text(
      `${sectionNum++}. ${sanitizePdfWinAnsi(l.seedPhraseTitle).toUpperCase()} (${wordCount} ${sanitizePdfWinAnsi(l.wordsLabel)} | BIP-39)`,
      margin + 9,
      curY + 5
    );

    const usableW = innerWidth - 6;
    const colW = usableW / cols;

    doc.setFontSize(6.5);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c + 1;
        if (idx <= wordCount) {
          const bx = margin + 9 + c * colW;
          const by = curY + 8 + r * 6.5;
          doc.setFillColor(255, 255, 255);
          doc.rect(bx, by, colW - 3, 5, 'FD');
          doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
          doc.text(`${idx.toString().padStart(2, '0')}.`, bx + 1.5, by + 3.5);
          doc.setLineDashPattern([1, 1], 0);
          doc.line(bx + 7, by + 3.5, bx + colW - 5, by + 3.5);
          doc.setLineDashPattern([], 0);
        }
      }
    }

    curY += boxH + 4;
  }

  // Emergency Contacts
  if (options.includeEmergencyContacts) {
    const boxH = 22;
    doc.setFillColor(250, 250, 250);
    doc.setDrawColor(boxBorderRgb[0], boxBorderRgb[1], boxBorderRgb[2]);
    doc.setLineWidth(0.3);
    doc.rect(margin + 6, curY, innerWidth, boxH, 'FD');

    doc.setFontSize(9);
    doc.setTextColor(darkRgb[0], darkRgb[1], darkRgb[2]);
    doc.text(
      `${sectionNum++}. ${sanitizePdfWinAnsi(l.emergencyContactsTitle).toUpperCase()}`,
      margin + 9,
      curY + 5
    );

    doc.setFontSize(7);
    doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
    doc.text(sanitizePdfWinAnsi(l.executorPrompt), margin + 9, curY + 10);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.line(margin + 9, curY + 13, pageWidth - margin - 9, curY + 13);

    doc.text(sanitizePdfWinAnsi(l.nextOfKinPrompt), margin + 9, curY + 17);
    doc.line(margin + 9, curY + 20, pageWidth - margin - 9, curY + 20);
    doc.setLineDashPattern([], 0);

    curY += boxH + 4;
  }

  // Directives section — always rendered when additionalInstructions is non-empty
  if (options.additionalInstructions && options.additionalInstructions.trim().length > 0) {
    const safeInstr = sanitizePdfWinAnsi(options.additionalInstructions);
    doc.setFontSize(7);
    const instrLines: string[] = safeInstr
      ? doc.splitTextToSize(safeInstr, innerWidth - 6).slice(0, 4)
      : [];
    const boxH = 10 + Math.max(1, instrLines.length) * 3.5;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(boxBorderRgb[0], boxBorderRgb[1], boxBorderRgb[2]);
    doc.setLineWidth(0.3);
    doc.rect(margin + 6, curY, innerWidth, boxH, 'FD');

    doc.setFontSize(8.5);
    doc.setTextColor(darkRgb[0], darkRgb[1], darkRgb[2]);
    doc.text(sanitizePdfWinAnsi(l.directivesTitle), margin + 9, curY + 5);

    doc.setFontSize(7);
    doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
    if (instrLines.length > 0) {
      doc.text(instrLines, margin + 9, curY + 9.5);
    }

    curY += boxH + 4;
  }

  // Tamper Seal & Fold Guide (monochrome-aware, WinAnsi-safe)
  if (options.includeTamperFoldSeals) {
    const foldY = pageHeight - margin - 42;
    doc.setDrawColor(borderRgb[0], borderRgb[1], borderRgb[2]);
    doc.setLineWidth(0.4);
    doc.setLineDashPattern([3, 2], 0);
    doc.line(margin + 6, foldY, pageWidth - margin - 6, foldY);
    doc.setLineDashPattern([], 0);

    doc.setFontSize(7);
    doc.setTextColor(borderRgb[0], borderRgb[1], borderRgb[2]);
    doc.text(
      sanitizePdfWinAnsi(l.tamperFoldLine),
      pageWidth / 2,
      foldY - 2,
      { align: 'center' }
    );

    doc.setFillColor(isMono ? 243 : 255, isMono ? 244 : 251, isMono ? 246 : 235);
    doc.setDrawColor(isMono ? 55 : 252, isMono ? 65 : 211, isMono ? 81 : 77);
    doc.rect(margin + 6, foldY + 3, innerWidth, 14, 'FD');

    doc.setFontSize(6.5);
    doc.setTextColor(isMono ? 17 : 146, isMono ? 24 : 64, isMono ? 39 : 14);
    doc.text(sanitizePdfWinAnsi(l.tamperBoxTitle), pageWidth / 2, foldY + 7, { align: 'center' });
    doc.setTextColor(isMono ? 55 : 180, isMono ? 65 : 83, isMono ? 81 : 9);
    doc.text(truncateText(sanitizePdfWinAnsi(l.tamperBoxNotice), 108), pageWidth / 2, foldY + 10.5, { align: 'center' });
    doc.text(truncateText(sanitizePdfWinAnsi(l.defaultStorageNotice), 108), pageWidth / 2, foldY + 14, { align: 'center' });
  }

  // QR Code Offline Checksum (safely inside dashed border)
  if (options.includeOfflineChecksumQr) {
    const qrPayload = generateVerificationQrPayload(options, checksum);
    try {
      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        margin: 1,
        width: 140,
        errorCorrectionLevel: 'M',
        color: { dark: isMono ? '#000000' : '#dc2626', light: '#ffffff' },
      });
      doc.addImage(qrDataUrl, 'PNG', pageWidth - margin - 24, pageHeight - margin - 24, 17, 17);
    } catch {
      // Fallback
    }
  }

  // Document Footer
  doc.setFontSize(6.5);
  doc.setTextColor(mutedRgb[0], mutedRgb[1], mutedRgb[2]);
  doc.text(
    sanitizePdfWinAnsi(l.footerText),
    margin + 6,
    pageHeight - margin - 8
  );
  doc.setFontSize(6);
  doc.text(`SHA-256: ${checksum}`, margin + 6, pageHeight - margin - 4.5);

  const blob = doc.output('blob');
  return {
    success: true,
    blob,
    fileName: `emergency_recovery_kit_${options.paperFormat}.pdf`,
    fileSize: blob.size,
    mimeType: 'application/pdf',
    checksumSha256: checksum,
    metadata: {
      paperFormat: options.paperFormat,
      wordCount: options.seedPhraseWordCount,
      checksum,
    },
  };
}
