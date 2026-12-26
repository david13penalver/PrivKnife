import { computeMd5 } from './md5';
import {
  ExportFormat,
  ExportOptions,
  HashAlgorithm,
  HashBatchOptions,
  HashResultItem,
  UuidBatchOptions,
  UuidFormatOptions,
} from './types';

const HASH_CHUNK_SIZE = 64;
const textEncoder = new TextEncoder();

/**
 * Format a single UUID string according to user preferences.
 */
export function formatUuid(uuid: string, options: UuidFormatOptions): string {
  let value = uuid;

  if (!options.includeHyphens) {
    value = value.replace(/-/g, '');
  }

  value = options.casing === 'uppercase' ? value.toUpperCase() : value.toLowerCase();

  if (options.prefix) {
    value = `${options.prefix}${value}`;
  }
  if (options.suffix) {
    value = `${value}${options.suffix}`;
  }

  if (options.quotes === 'single') {
    value = `'${value}'`;
  } else if (options.quotes === 'double') {
    value = `"${value}"`;
  }

  return value;
}

/**
 * Generate raw RFC 4122 UUIDv4 strings via native CSPRNG.
 */
export function generateRawUuids(quantity: number): string[] {
  const qty = Math.max(0, Math.floor(quantity));
  const result = new Array<string>(qty);
  for (let i = 0; i < qty; i++) {
    result[i] = crypto.randomUUID();
  }
  return result;
}

/**
 * Generate a formatted batch of RFC 4122 UUIDv4 strings.
 */
export function generateUuidBatch(options: UuidBatchOptions): string[] {
  return generateRawUuids(options.quantity).map((raw) => formatUuid(raw, options));
}

/**
 * Compute cryptographic digest for a given text string.
 */
export async function hashText(text: string, algorithm: HashAlgorithm): Promise<string> {
  if (algorithm === 'MD5') {
    return computeMd5(text);
  }

  const data = textEncoder.encode(text);
  const hashBuffer = await crypto.subtle.digest(algorithm, data);
  const hashArray = new Uint8Array(hashBuffer);
  let hex = '';
  for (let i = 0; i < hashArray.length; i++) {
    hex += hashArray[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Compute cryptographic hashes for an array of input strings in parallel chunks.
 */
export async function hashBatch(
  items: string[],
  options: HashBatchOptions
): Promise<HashResultItem[]> {
  const results = new Array<HashResultItem>(items.length);
  const upper = options.casing === 'uppercase';

  for (let start = 0; start < items.length; start += HASH_CHUNK_SIZE) {
    const end = Math.min(items.length, start + HASH_CHUNK_SIZE);
    const slice = items.slice(start, end);
    const digests = await Promise.all(slice.map((item) => hashText(item, options.algorithm)));
    for (let i = 0; i < slice.length; i++) {
      results[start + i] = {
        input: slice[i],
        hash: upper ? digests[i].toUpperCase() : digests[i].toLowerCase(),
        algorithm: options.algorithm,
      };
    }
  }

  return results;
}

function isHashResultArray(
  data: string[] | HashResultItem[]
): data is HashResultItem[] {
  return data.length > 0 && typeof data[0] === 'object' && data[0] !== null && 'hash' in data[0];
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Serialize batch data (UUIDs or HashResultItems) to Plain Text, CSV, or JSON.
 */
export function exportBatch(
  data: string[] | HashResultItem[],
  format: ExportFormat,
  options?: ExportOptions
): string {
  if (format === 'json') {
    return JSON.stringify(data, null, 2);
  }

  if (isHashResultArray(data)) {
    if (format === 'csv') {
      const header = options?.csvHeader ?? 'input,algorithm,hash';
      const rows = data.map(
        (item) => `"${item.input.replace(/"/g, '""')}","${item.algorithm}","${item.hash}"`
      );
      return [header, ...rows].join('\n');
    }

    const delimiter = options?.delimiter ?? '\n';
    return data.map((item) => `${item.input}: ${item.hash}`).join(delimiter);
  }

  const stringList = data as string[];
  if (format === 'csv') {
    const escaped = stringList.map(escapeCsvCell);
    const header = options?.csvHeader;
    return header ? [header, ...escaped].join('\n') : escaped.join('\n');
  }

  const delimiter = options?.delimiter ?? '\n';
  return stringList.join(delimiter);
}
