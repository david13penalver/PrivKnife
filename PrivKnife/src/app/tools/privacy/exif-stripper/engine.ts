import { ExifCategory, ExifTag, GpsCoordinates, ParsedMetadata, StrippedResult } from './types';

// Known EXIF Tag IDs & Names
const EXIF_TAG_NAMES: Record<number, { name: string; category: ExifCategory; sensitive: boolean }> = {
  0x010e: { name: 'ImageDescription', category: 'Other', sensitive: false },
  0x010f: { name: 'Make', category: 'Device', sensitive: false },
  0x0110: { name: 'Model', category: 'Device', sensitive: false },
  0x0112: { name: 'Orientation', category: 'Technical', sensitive: false },
  0x011a: { name: 'XResolution', category: 'Technical', sensitive: false },
  0x011b: { name: 'YResolution', category: 'Technical', sensitive: false },
  0x0128: { name: 'ResolutionUnit', category: 'Technical', sensitive: false },
  0x0131: { name: 'Software', category: 'Device', sensitive: false },
  0x0132: { name: 'DateTime', category: 'Timestamp', sensitive: true },
  0x013b: { name: 'Artist', category: 'Other', sensitive: true },
  0x013e: { name: 'WhitePoint', category: 'Technical', sensitive: false },
  0x0211: { name: 'YCbCrCoefficients', category: 'Technical', sensitive: false },
  0x0213: { name: 'YCbCrPositioning', category: 'Technical', sensitive: false },
  0x8298: { name: 'Copyright', category: 'Other', sensitive: true },
  0x829a: { name: 'ExposureTime', category: 'Technical', sensitive: false },
  0x829d: { name: 'FNumber', category: 'Technical', sensitive: false },
  0x8827: { name: 'ISOSpeedRatings', category: 'Technical', sensitive: false },
  0x9003: { name: 'DateTimeOriginal', category: 'Timestamp', sensitive: true },
  0x9004: { name: 'DateTimeDigitized', category: 'Timestamp', sensitive: true },
  0x920a: { name: 'FocalLength', category: 'Technical', sensitive: false },
  0xa420: { name: 'ImageUniqueID', category: 'Device', sensitive: true },
  0xa431: { name: 'SerialNumber', category: 'Device', sensitive: true },
  0xa432: { name: 'LensInfo', category: 'Technical', sensitive: false },
  0xa433: { name: 'LensMake', category: 'Device', sensitive: false },
  0xa434: { name: 'LensModel', category: 'Device', sensitive: false },
};

// Known GPS Tag IDs
const GPS_TAG_NAMES: Record<number, { name: string; category: ExifCategory; sensitive: boolean }> = {
  0x0000: { name: 'GPSVersionID', category: 'Technical', sensitive: false },
  0x0001: { name: 'GPSLatitudeRef', category: 'Location', sensitive: true },
  0x0002: { name: 'GPSLatitude', category: 'Location', sensitive: true },
  0x0003: { name: 'GPSLongitudeRef', category: 'Location', sensitive: true },
  0x0004: { name: 'GPSLongitude', category: 'Location', sensitive: true },
  0x0005: { name: 'GPSAltitudeRef', category: 'Location', sensitive: true },
  0x0006: { name: 'GPSAltitude', category: 'Location', sensitive: true },
  0x0007: { name: 'GPSTimeStamp', category: 'Timestamp', sensitive: true },
  0x001d: { name: 'GPSDateStamp', category: 'Timestamp', sensitive: true },
};

const ORIENTATION_LABELS: Record<number, string> = {
  1: '1 (Normal)',
  2: '2 (Flip Horizontal)',
  3: '3 (Rotate 180°)',
  4: '4 (Flip Vertical)',
  5: '5 (Transpose)',
  6: '6 (Rotate 90° CW)',
  7: '7 (Transverse)',
  8: '8 (Rotate 270° CW)',
};

const MAX_IFD_DEPTH = 8;
const PNG_METADATA_CHUNKS = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME', 'dSIG']);
const WEBP_METADATA_CHUNKS = new Set(['EXIF', 'XMP ']);

interface TiffParseState {
  tags: ExifTag[];
  visitedOffsets: Set<number>;
  orientation?: number;
  gpsLatRef?: string;
  gpsLonRef?: string;
  gpsLatDms?: [number, number, number];
  gpsLonDms?: [number, number, number];
}

function finalizeMetadata(
  format: ParsedMetadata['format'],
  fileName: string,
  fileSize: number,
  state: TiffParseState
): ParsedMetadata {
  let gpsCoordinates: GpsCoordinates | undefined;
  if (state.gpsLatDms && state.gpsLonDms) {
    const [laD, laM, laS] = state.gpsLatDms;
    const [loD, loM, loS] = state.gpsLonDms;
    const latAbs = laD + laM / 60 + laS / 3600;
    const lonAbs = loD + loM / 60 + loS / 3600;
    const latRef = (state.gpsLatRef || 'N').toUpperCase().startsWith('S') ? 'S' : 'N';
    const lonRef = (state.gpsLonRef || 'E').toUpperCase().startsWith('W') ? 'W' : 'E';
    const latitude = latRef === 'S' ? -latAbs : latAbs;
    const longitude = lonRef === 'W' ? -lonAbs : lonAbs;
    if (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    ) {
      gpsCoordinates = {
        latitude: +latitude.toFixed(6),
        longitude: +longitude.toFixed(6),
        formatted: `${latAbs.toFixed(4)}° ${latRef}, ${lonAbs.toFixed(4)}° ${lonRef}`,
      };
    }
  }

  return {
    hasMetadata: state.tags.length > 0,
    format,
    tagCount: state.tags.length,
    sensitiveTagCount: state.tags.filter((t) => t.isSensitive).length,
    tags: state.tags,
    gpsCoordinates,
    orientation: state.orientation,
    fileSize,
    fileName,
  };
}

/**
 * Detects image format from magic bytes (JPEG, PNG, WebP).
 */
export function detectFormat(buffer: Uint8Array): 'jpeg' | 'png' | 'webp' | 'unknown' {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    return 'jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 && // R
    buffer[1] === 0x49 && // I
    buffer[2] === 0x46 && // F
    buffer[3] === 0x46 && // F
    buffer[8] === 0x57 && // W
    buffer[9] === 0x45 && // E
    buffer[10] === 0x42 && // B
    buffer[11] === 0x50 // P
  ) {
    return 'webp';
  }
  return 'unknown';
}

/**
 * Parses metadata from JPEG, PNG, or WebP buffers.
 */
export function parseMetadata(buffer: Uint8Array, fileName = 'image'): ParsedMetadata {
  if (!buffer || buffer.length === 0) {
    throw new Error('Image buffer is empty.');
  }

  const format = detectFormat(buffer);
  if (format === 'unknown') {
    throw new Error('Unsupported image format. Only JPEG, PNG, and WebP files are supported.');
  }

  if (format === 'jpeg') {
    return parseJpegMetadata(buffer, fileName);
  }
  if (format === 'png') {
    return parsePngMetadata(buffer, fileName);
  }
  return parseWebpMetadata(buffer, fileName);
}

/**
 * Strips all metadata losslessly from JPEG, PNG, or WebP buffers and verifies remaining tags.
 */
export function stripMetadata(buffer: Uint8Array, fileName = 'image'): StrippedResult {
  if (!buffer || buffer.length === 0) {
    throw new Error('Image buffer is empty.');
  }

  const format = detectFormat(buffer);
  if (format === 'unknown') {
    throw new Error('Unsupported image format. Only JPEG, PNG, and WebP files are supported.');
  }

  const initialMetadata = parseMetadata(buffer, fileName);

  let cleaned: Uint8Array;
  let mimeType: string;
  if (format === 'jpeg') {
    cleaned = stripJpegMetadata(buffer);
    mimeType = 'image/jpeg';
  } else if (format === 'png') {
    cleaned = stripPngMetadata(buffer);
    mimeType = 'image/png';
  } else {
    cleaned = stripWebpMetadata(buffer);
    mimeType = 'image/webp';
  }

  let verifiedRemainingTags = 0;
  try {
    verifiedRemainingTags = parseMetadata(cleaned, fileName).tagCount;
  } catch {
    verifiedRemainingTags = 0;
  }

  return {
    cleanedBuffer: cleaned,
    originalSize: buffer.length,
    cleanedSize: cleaned.length,
    tagsRemovedCount: initialMetadata.tagCount,
    verifiedRemainingTags,
    mimeType,
  };
}

/* ==========================================================================
   JPEG BINARY PARSING & STRIPPING
   ========================================================================== */

function parseJpegMetadata(buffer: Uint8Array, fileName: string): ParsedMetadata {
  const state: TiffParseState = { tags: [], visitedOffsets: new Set() };
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let offset = 2; // Skip SOI (0xFF, 0xD8)

  while (offset < buffer.length - 1) {
    if (buffer[offset] !== 0xff) {
      offset++;
      continue;
    }

    while (offset < buffer.length - 1 && buffer[offset + 1] === 0xff) {
      offset++;
    }
    if (offset >= buffer.length - 1) break;

    const marker = buffer[offset + 1];

    // EOI or SOS
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }

    // Standalone markers without length
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      offset += 2;
      continue;
    }

    if (offset + 4 > buffer.length) break;
    const length = view.getUint16(offset + 2, false);
    if (length < 2) break;
    const segmentStart = offset + 4;
    const segmentEnd = offset + 2 + length;
    if (segmentEnd > buffer.length) break;

    // APP1 (EXIF or XMP)
    if (marker === 0xe1 && length >= 8) {
      const isExif =
        buffer[segmentStart] === 0x45 &&
        buffer[segmentStart + 1] === 0x78 &&
        buffer[segmentStart + 2] === 0x69 &&
        buffer[segmentStart + 3] === 0x66 &&
        buffer[segmentStart + 4] === 0x00 &&
        buffer[segmentStart + 5] === 0x00;

      if (isExif) {
        parseTiffHeader(buffer, segmentStart + 6, segmentEnd, state);
      } else {
        state.tags.push({
          name: 'XMP Metadata',
          category: 'Other',
          value: 'Embedded XMP Packet',
          isSensitive: true,
        });
      }
    } else if (marker === 0xfe) {
      // COM (Comment)
      const commentBytes = buffer.slice(segmentStart, segmentEnd);
      const text = new TextDecoder().decode(commentBytes).replace(/\0/g, '').trim();
      state.tags.push({
        name: 'Comment',
        category: 'Other',
        value: text || 'JPEG Comment',
        isSensitive: true,
      });
    } else if (marker === 0xed) {
      // APP13 (Photoshop / IPTC)
      state.tags.push({
        name: 'IPTC / Photoshop',
        category: 'Other',
        value: 'Photoshop IRB / IPTC metadata',
        isSensitive: true,
      });
    }

    offset = segmentEnd;
  }

  return finalizeMetadata('jpeg', fileName, buffer.length, state);
}

function parseTiffHeader(
  buffer: Uint8Array,
  tiffStart: number,
  segmentEnd: number,
  state: TiffParseState
): void {
  if (tiffStart + 8 > segmentEnd) return;
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  const endianBytes = String.fromCharCode(buffer[tiffStart], buffer[tiffStart + 1]);
  const isLittle = endianBytes === 'II';
  if (!isLittle && endianBytes !== 'MM') return;

  const magic = view.getUint16(tiffStart + 2, isLittle);
  if (magic !== 42) return;

  const ifd0Offset = view.getUint32(tiffStart + 4, isLittle);
  if (ifd0Offset < 8 || tiffStart + ifd0Offset >= segmentEnd) return;

  state.visitedOffsets.clear();
  parseIfd(
    buffer,
    tiffStart,
    tiffStart + ifd0Offset,
    segmentEnd,
    isLittle,
    state,
    EXIF_TAG_NAMES,
    0
  );
}

function formatDms(dms: [number, number, number], ref?: string): string {
  const [deg, min, sec] = dms;
  const dir = ref ? ` ${ref.toUpperCase()}` : '';
  return `${Math.round(deg)}° ${Math.round(min)}' ${sec.toFixed(1)}"${dir}`;
}

function readRationals(
  view: DataView,
  offset: number,
  count: number,
  segmentEnd: number,
  isLittle: boolean,
  signed: boolean
): number[] | null {
  if (count === 0 || offset < 0 || offset + count * 8 > segmentEnd) return null;
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    const pos = offset + i * 8;
    const num = signed ? view.getInt32(pos, isLittle) : view.getUint32(pos, isLittle);
    const den = signed ? view.getInt32(pos + 4, isLittle) : view.getUint32(pos + 4, isLittle);
    if (den === 0) return null;
    values.push(num / den);
  }
  return values;
}

function parseIfd(
  buffer: Uint8Array,
  tiffStart: number,
  ifdOffset: number,
  segmentEnd: number,
  isLittle: boolean,
  state: TiffParseState,
  dictionary: Record<number, { name: string; category: ExifCategory; sensitive: boolean }>,
  depth: number
): void {
  if (depth > MAX_IFD_DEPTH) return;
  if (ifdOffset < tiffStart || ifdOffset + 2 > segmentEnd) return;
  if (state.visitedOffsets.has(ifdOffset)) return;
  state.visitedOffsets.add(ifdOffset);

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const entryCount = view.getUint16(ifdOffset, isLittle);
  let p = ifdOffset + 2;

  let gpsPointer: number | null = null;
  let exifPointer: number | null = null;
  const isGpsDict = dictionary === GPS_TAG_NAMES;

  for (let i = 0; i < entryCount; i++) {
    if (p + 12 > segmentEnd) break;
    const tagId = view.getUint16(p, isLittle);
    const type = view.getUint16(p + 2, isLittle);
    const count = view.getUint32(p + 4, isLittle);
    const valueOrOffset = view.getUint32(p + 8, isLittle);

    if (!isGpsDict && tagId === 0x8825) {
      gpsPointer = valueOrOffset;
    } else if (!isGpsDict && tagId === 0x8769) {
      exifPointer = valueOrOffset;
    } else {
      const known = dictionary[tagId];
      const tagName = known ? known.name : `Tag 0x${tagId.toString(16).toUpperCase()}`;
      const category = known ? known.category : 'Other';
      const sensitive = known ? known.sensitive : false;

      let valueStr = '';

      if (type === 2) {
        // ASCII String
        const stringOffset = count <= 4 ? p + 8 : tiffStart + valueOrOffset;
        if (count > 0 && stringOffset >= tiffStart && stringOffset + count <= segmentEnd) {
          const raw = buffer.slice(stringOffset, stringOffset + count);
          valueStr = new TextDecoder().decode(raw).replace(/\0/g, '').trim();
        }
        if (isGpsDict && tagId === 0x0001 && valueStr) state.gpsLatRef = valueStr;
        if (isGpsDict && tagId === 0x0003 && valueStr) state.gpsLonRef = valueStr;
      } else if (type === 1) {
        // BYTE
        if (count === 1) {
          valueStr = String(buffer[p + 8]);
        } else {
          const start = count <= 4 ? p + 8 : tiffStart + valueOrOffset;
          if (start >= tiffStart && start + count <= segmentEnd) {
            valueStr = Array.from(buffer.slice(start, Math.min(start + count, start + 4))).join('.');
          }
        }
      } else if (type === 3) {
        // SHORT (16-bit unsigned, endian-aware!)
        if (count === 1) {
          const shortVal = view.getUint16(p + 8, isLittle);
          if (!isGpsDict && tagId === 0x0112) {
            state.orientation = shortVal;
            valueStr = ORIENTATION_LABELS[shortVal] || String(shortVal);
          } else {
            valueStr = String(shortVal);
          }
        } else if (count === 2) {
          valueStr = `${view.getUint16(p + 8, isLittle)}, ${view.getUint16(p + 10, isLittle)}`;
        } else {
          valueStr = String(view.getUint16(p + 8, isLittle));
        }
      } else if (type === 4) {
        // LONG (32-bit unsigned)
        valueStr = String(view.getUint32(p + 8, isLittle));
      } else if (type === 9) {
        // SLONG (32-bit signed)
        valueStr = String(view.getInt32(p + 8, isLittle));
      } else if (type === 5 || type === 10) {
        // RATIONAL / SRATIONAL
        const vals = readRationals(
          view,
          tiffStart + valueOrOffset,
          Math.min(count, 4),
          segmentEnd,
          isLittle,
          type === 10
        );
        if (vals && vals.length > 0) {
          if (isGpsDict && (tagId === 0x0002 || tagId === 0x0004) && vals.length >= 3) {
            const dms: [number, number, number] = [vals[0], vals[1], vals[2]];
            if (tagId === 0x0002) {
              state.gpsLatDms = dms;
              valueStr = formatDms(dms, state.gpsLatRef);
            } else {
              state.gpsLonDms = dms;
              valueStr = formatDms(dms, state.gpsLonRef);
            }
          } else if (!isGpsDict && tagId === 0x829a) {
            const v = vals[0];
            valueStr = v > 0 && v < 1 ? `1/${Math.round(1 / v)} s` : `${+v.toFixed(2)} s`;
          } else if (!isGpsDict && tagId === 0x829d) {
            valueStr = `f/${+vals[0].toFixed(1)}`;
          } else if (!isGpsDict && tagId === 0x920a) {
            valueStr = `${+vals[0].toFixed(1)} mm`;
          } else if (isGpsDict && tagId === 0x0006) {
            valueStr = `${+vals[0].toFixed(1)} m`;
          } else {
            valueStr = vals.map((v) => +v.toFixed(4)).join(', ');
          }
        }
      } else if (type === 7) {
        // UNDEFINED (e.g., UserComment / ExifVersion)
        const start = count <= 4 ? p + 8 : tiffStart + valueOrOffset;
        if (count > 0 && start >= tiffStart && start + Math.min(count, 64) <= segmentEnd) {
          const slice = buffer.slice(start, start + Math.min(count, 64));
          const decoded = new TextDecoder().decode(slice).replace(/[^\x20-\x7e]+/g, '').trim();
          valueStr = decoded || `${count} bytes`;
        }
      }

      if (valueStr) {
        state.tags.push({
          id: tagId,
          name: tagName,
          category,
          value: valueStr,
          isSensitive: sensitive,
        });
      }
    }
    p += 12;
  }

  if (gpsPointer && tiffStart + gpsPointer < segmentEnd) {
    parseIfd(
      buffer,
      tiffStart,
      tiffStart + gpsPointer,
      segmentEnd,
      isLittle,
      state,
      GPS_TAG_NAMES,
      depth + 1
    );
  }

  if (exifPointer && tiffStart + exifPointer < segmentEnd) {
    parseIfd(
      buffer,
      tiffStart,
      tiffStart + exifPointer,
      segmentEnd,
      isLittle,
      state,
      EXIF_TAG_NAMES,
      depth + 1
    );
  }
}

function stripJpegMetadata(buffer: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [];
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  parts.push(new Uint8Array([0xff, 0xd8]));
  let offset = 2;

  while (offset < buffer.length - 1) {
    if (buffer[offset] !== 0xff) {
      offset++;
      continue;
    }

    while (offset < buffer.length - 1 && buffer[offset + 1] === 0xff) {
      offset++;
    }
    if (offset >= buffer.length - 1) break;

    const marker = buffer[offset + 1];

    if (marker === 0xda) {
      parts.push(buffer.slice(offset));
      break;
    }

    if (marker === 0xd9) {
      parts.push(new Uint8Array([0xff, 0xd9]));
      break;
    }

    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      parts.push(buffer.slice(offset, offset + 2));
      offset += 2;
      continue;
    }

    if (offset + 4 > buffer.length) break;
    const length = view.getUint16(offset + 2, false);
    if (length < 2) break;
    const segmentEnd = offset + 2 + length;
    if (segmentEnd > buffer.length) break;

    // Strip APP1-APP15 (EXIF, XMP, ICC, IPTC) and COM (Comment)
    const isAppMetadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isAppMetadata) {
      parts.push(buffer.slice(offset, segmentEnd));
    }

    offset = segmentEnd;
  }

  return concatChunks(parts);
}

/* ==========================================================================
   PNG BINARY PARSING & STRIPPING
   ========================================================================== */

function parsePngMetadata(buffer: Uint8Array, fileName: string): ParsedMetadata {
  const state: TiffParseState = { tags: [], visitedOffsets: new Set() };
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let offset = 8;

  while (offset + 8 <= buffer.length) {
    const length = view.getUint32(offset, false);
    if (length > 0x7fffffff) break;
    const type = String.fromCharCode(
      buffer[offset + 4],
      buffer[offset + 5],
      buffer[offset + 6],
      buffer[offset + 7]
    );
    const chunkDataOffset = offset + 8;
    const chunkTotalLength = 12 + length;
    if (chunkDataOffset + length > buffer.length) break;

    if (type === 'tEXt') {
      const data = buffer.slice(chunkDataOffset, chunkDataOffset + length);
      const nullIdx = data.indexOf(0);
      if (nullIdx !== -1) {
        const keyword = new TextDecoder().decode(data.slice(0, nullIdx));
        const text = new TextDecoder().decode(data.slice(nullIdx + 1));
        const isSensitive = /author|date|time|software|comment|location|gps|creator/i.test(keyword);
        state.tags.push({
          name: keyword,
          category: /date|time/i.test(keyword) ? 'Timestamp' : isSensitive ? 'Device' : 'Other',
          value: text,
          isSensitive,
        });
      }
    } else if (type === 'zTXt' || type === 'iTXt') {
      const data = buffer.slice(chunkDataOffset, chunkDataOffset + length);
      const nullIdx = data.indexOf(0);
      const keyword = nullIdx !== -1 ? new TextDecoder().decode(data.slice(0, nullIdx)) : type;
      state.tags.push({
        name: keyword,
        category: 'Other',
        value: `Compressed metadata (${type})`,
        isSensitive: true,
      });
    } else if (type === 'tIME' && length === 7) {
      const year = view.getUint16(chunkDataOffset, false);
      const month = String(buffer[chunkDataOffset + 2]).padStart(2, '0');
      const day = String(buffer[chunkDataOffset + 3]).padStart(2, '0');
      const hour = String(buffer[chunkDataOffset + 4]).padStart(2, '0');
      const min = String(buffer[chunkDataOffset + 5]).padStart(2, '0');
      const sec = String(buffer[chunkDataOffset + 6]).padStart(2, '0');
      state.tags.push({
        name: 'tIME (Last Modified)',
        category: 'Timestamp',
        value: `${year}-${month}-${day} ${hour}:${min}:${sec} UTC`,
        isSensitive: true,
      });
    } else if (type === 'eXIf') {
      const beforeCount = state.tags.length;
      parseTiffHeader(buffer, chunkDataOffset, chunkDataOffset + length, state);
      if (state.tags.length === beforeCount) {
        state.tags.push({
          name: 'eXIf',
          category: 'Other',
          value: 'Embedded EXIF data block',
          isSensitive: true,
        });
      }
    } else if (type === 'dSIG') {
      state.tags.push({
        name: 'dSIG (Digital Signature)',
        category: 'Other',
        value: 'Embedded signature block',
        isSensitive: true,
      });
    }

    offset += chunkTotalLength;
  }

  return finalizeMetadata('png', fileName, buffer.length, state);
}

function stripPngMetadata(buffer: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [buffer.slice(0, 8)];
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let offset = 8;

  while (offset + 8 <= buffer.length) {
    const length = view.getUint32(offset, false);
    if (length > 0x7fffffff) break;
    const type = String.fromCharCode(
      buffer[offset + 4],
      buffer[offset + 5],
      buffer[offset + 6],
      buffer[offset + 7]
    );
    const chunkTotalLength = 12 + length;
    if (offset + chunkTotalLength > buffer.length) break;

    if (!PNG_METADATA_CHUNKS.has(type)) {
      parts.push(buffer.slice(offset, offset + chunkTotalLength));
    }

    offset += chunkTotalLength;
  }

  return concatChunks(parts);
}

/* ==========================================================================
   WEBP (RIFF) BINARY PARSING & STRIPPING
   ========================================================================== */

function parseWebpMetadata(buffer: Uint8Array, fileName: string): ParsedMetadata {
  const state: TiffParseState = { tags: [], visitedOffsets: new Set() };
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let offset = 12; // Skip "RIFF" + size + "WEBP"

  while (offset + 8 <= buffer.length) {
    const type = String.fromCharCode(
      buffer[offset],
      buffer[offset + 1],
      buffer[offset + 2],
      buffer[offset + 3]
    );
    const length = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd > buffer.length) break;

    if (type === 'EXIF') {
      const beforeCount = state.tags.length;
      const hasExifHeader =
        length >= 6 &&
        buffer[dataStart] === 0x45 &&
        buffer[dataStart + 1] === 0x78 &&
        buffer[dataStart + 2] === 0x69 &&
        buffer[dataStart + 3] === 0x66;
      const tiffStart = hasExifHeader ? dataStart + 6 : dataStart;
      parseTiffHeader(buffer, tiffStart, dataEnd, state);
      if (state.tags.length === beforeCount) {
        state.tags.push({
          name: 'EXIF',
          category: 'Other',
          value: 'Embedded WebP EXIF chunk',
          isSensitive: true,
        });
      }
    } else if (type === 'XMP ') {
      state.tags.push({
        name: 'XMP Metadata',
        category: 'Other',
        value: 'Embedded XMP Packet',
        isSensitive: true,
      });
    }

    // RIFF chunks are padded to even byte boundaries
    offset = dataEnd + (length % 2);
  }

  return finalizeMetadata('webp', fileName, buffer.length, state);
}

function stripWebpMetadata(buffer: Uint8Array): Uint8Array {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const chunks: Uint8Array[] = [];
  let offset = 12;

  while (offset + 8 <= buffer.length) {
    const type = String.fromCharCode(
      buffer[offset],
      buffer[offset + 1],
      buffer[offset + 2],
      buffer[offset + 3]
    );
    const length = view.getUint32(offset + 4, true);
    const chunkTotal = 8 + length + (length % 2);
    if (offset + 8 + length > buffer.length) break;

    if (!WEBP_METADATA_CHUNKS.has(type)) {
      const chunkEnd = Math.min(buffer.length, offset + chunkTotal);
      const copy = buffer.slice(offset, chunkEnd);
      // Clear EXIF (0x08) and XMP (0x04) feature flags in VP8X extended header
      if (type === 'VP8X' && copy.length >= 12) {
        copy[8] = copy[8] & ~(0x08 | 0x04);
      }
      chunks.push(copy);
    }

    offset += chunkTotal;
  }

  const payloadLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const header = new Uint8Array(12);
  header.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  new DataView(header.buffer).setUint32(4, 4 + payloadLen, true);
  header.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  return concatChunks([header, ...chunks]);
}

function concatChunks(parts: Uint8Array[]): Uint8Array {
  const totalLength = parts.reduce((sum, p) => sum + p.length, 0);
  const result = new Uint8Array(totalLength);
  let pos = 0;
  for (const part of parts) {
    result.set(part, pos);
    pos += part.length;
  }
  return result;
}

/* ==========================================================================
   SAMPLE PHOTO GENERATOR (Local In-Memory JPEG with GPS & EXIF)
   ========================================================================== */

export function createSamplePhotoWithExif(): File {
  const make = new TextEncoder().encode('Apple\0');
  const model = new TextEncoder().encode('iPhone 16 Pro\0');
  const dt = new TextEncoder().encode('2026:12:25 14:30:00\0');
  const ifd0Start = 8;
  const ifd0Entries = 5;
  const afterIfd0 = ifd0Start + 2 + ifd0Entries * 12 + 4;
  const makeOff = afterIfd0;
  const modelOff = makeOff + make.length;
  const dtOff = modelOff + model.length;
  const gpsIfdOff = dtOff + dt.length;
  const gpsEntries = 4;
  const afterGps = gpsIfdOff + 2 + gpsEntries * 12 + 4;
  const latOff = afterGps;
  const lonOff = latOff + 24;
  const total = lonOff + 24;

  const tiff = new Uint8Array(total);
  const view = new DataView(tiff.buffer);
  tiff[0] = 0x4d;
  tiff[1] = 0x4d; // Big-endian MM
  view.setUint16(2, 42, false);
  view.setUint32(4, ifd0Start, false);

  let p = ifd0Start;
  view.setUint16(p, ifd0Entries, false);
  p += 2;
  // Make
  view.setUint16(p, 0x010f, false); view.setUint16(p + 2, 2, false); view.setUint32(p + 4, make.length, false); view.setUint32(p + 8, makeOff, false); p += 12;
  // Model
  view.setUint16(p, 0x0110, false); view.setUint16(p + 2, 2, false); view.setUint32(p + 4, model.length, false); view.setUint32(p + 8, modelOff, false); p += 12;
  // Orientation = 6
  view.setUint16(p, 0x0112, false); view.setUint16(p + 2, 3, false); view.setUint32(p + 4, 1, false); view.setUint16(p + 8, 6, false); p += 12;
  // DateTime
  view.setUint16(p, 0x0132, false); view.setUint16(p + 2, 2, false); view.setUint32(p + 4, dt.length, false); view.setUint32(p + 8, dtOff, false); p += 12;
  // GPS pointer
  view.setUint16(p, 0x8825, false); view.setUint16(p + 2, 4, false); view.setUint32(p + 4, 1, false); view.setUint32(p + 8, gpsIfdOff, false); p += 12;
  view.setUint32(p, 0, false);

  tiff.set(make, makeOff);
  tiff.set(model, modelOff);
  tiff.set(dt, dtOff);

  p = gpsIfdOff;
  view.setUint16(p, gpsEntries, false);
  p += 2;
  view.setUint16(p, 0x0001, false); view.setUint16(p + 2, 2, false); view.setUint32(p + 4, 2, false); tiff[p + 8] = 0x4e; p += 12; // N
  view.setUint16(p, 0x0002, false); view.setUint16(p + 2, 5, false); view.setUint32(p + 4, 3, false); view.setUint32(p + 8, latOff, false); p += 12;
  view.setUint16(p, 0x0003, false); view.setUint16(p + 2, 2, false); view.setUint32(p + 4, 2, false); tiff[p + 8] = 0x57; p += 12; // W
  view.setUint16(p, 0x0004, false); view.setUint16(p + 2, 5, false); view.setUint32(p + 4, 3, false); view.setUint32(p + 8, lonOff, false); p += 12;
  view.setUint32(p, 0, false);

  // 37° 46' 29.64" N
  view.setUint32(latOff, 37, false); view.setUint32(latOff + 4, 1, false);
  view.setUint32(latOff + 8, 46, false); view.setUint32(latOff + 12, 1, false);
  view.setUint32(latOff + 16, 2964, false); view.setUint32(latOff + 20, 100, false);
  // 122° 25' 9.84" W
  view.setUint32(lonOff, 122, false); view.setUint32(lonOff + 4, 1, false);
  view.setUint32(lonOff + 8, 25, false); view.setUint32(lonOff + 12, 1, false);
  view.setUint32(lonOff + 16, 984, false); view.setUint32(lonOff + 20, 100, false);

  const exifHeader = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]);
  const app1Len = 2 + exifHeader.length + tiff.length;
  const app1 = new Uint8Array(2 + app1Len);
  app1[0] = 0xff; app1[1] = 0xe1;
  app1[2] = (app1Len >> 8) & 0xff; app1[3] = app1Len & 0xff;
  app1.set(exifHeader, 4);
  app1.set(tiff, 4 + exifHeader.length);

  const commentText = new TextEncoder().encode('Sample GPS Photo — Home Address Example');
  const comLen = 2 + commentText.length;
  const com = new Uint8Array(2 + comLen);
  com[0] = 0xff; com[1] = 0xfe;
  com[2] = (comLen >> 8) & 0xff; com[3] = comLen & 0xff;
  com.set(commentText, 4);

  const jpegBody = new Uint8Array([
    0xff,0xdb,0x00,0x43,0x00,
    16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,
    18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99,
    0xff,0xc0,0x00,0x0b,0x08,0x00,0x01,0x00,0x01,0x01,0x01,0x11,0x00,
    0xff,0xc4,0x00,0x14,0x00,0x01,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x08,
    0xff,0xc4,0x00,0x14,0x10,0x01,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,
    0xff,0xda,0x00,0x08,0x01,0x01,0x00,0x00,0x3f,0x00,0xbf,0x00,0xff,0xd9,
  ]);

  const bytes = concatChunks([new Uint8Array([0xff, 0xd8]), app1, com, jpegBody]);
  return new File([bytes as BlobPart], 'sample-gps-photo.jpg', { type: 'image/jpeg' });
}
