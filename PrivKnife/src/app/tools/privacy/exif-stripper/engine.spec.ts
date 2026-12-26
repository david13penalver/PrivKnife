import { describe, expect, it } from 'vitest';
import { createSamplePhotoWithExif, parseMetadata, stripMetadata } from './engine';
import {
  createMockCorruptedFile,
  createMockJpegClean,
  createMockJpegWithExif,
  createMockPngClean,
  createMockPngWithMetadata,
} from './test-fixtures';

describe('ExifEngine (Seam 1: Pure Binary Processing)', () => {
  describe('JPEG Metadata Processing', () => {
    it('should parse metadata from a JPEG containing APP1 EXIF segment', () => {
      const mockJpeg = createMockJpegWithExif();
      const metadata = parseMetadata(mockJpeg, 'sample.jpg');

      expect(metadata.format).toBe('jpeg');
      expect(metadata.hasMetadata).toBe(true);
      expect(metadata.tagCount).toBeGreaterThanOrEqual(3);

      const makeTag = metadata.tags.find((t) => t.name === 'Make');
      expect(makeTag).toBeDefined();
      expect(makeTag?.value).toBe('PrivKnife');

      const modelTag = metadata.tags.find((t) => t.name === 'Model');
      expect(modelTag).toBeDefined();
      expect(modelTag?.value).toBe('PK-100');

      const dateTag = metadata.tags.find((t) => t.name === 'DateTime');
      expect(dateTag).toBeDefined();
      expect(dateTag?.value).toBe('2026:10:10 12:00:00');
      expect(dateTag?.isSensitive).toBe(true);
    });

    it('should return hasMetadata: false when parsing a clean JPEG', () => {
      const cleanJpeg = createMockJpegClean();
      const metadata = parseMetadata(cleanJpeg, 'clean.jpg');

      expect(metadata.format).toBe('jpeg');
      expect(metadata.hasMetadata).toBe(false);
      expect(metadata.tagCount).toBe(0);
      expect(metadata.tags).toHaveLength(0);
    });

    it('should strip APP1 EXIF segment from JPEG and produce a clean valid JPEG', () => {
      const mockJpeg = createMockJpegWithExif();
      const result = stripMetadata(mockJpeg, 'sample.jpg');

      expect(result.originalSize).toBe(mockJpeg.length);
      expect(result.cleanedSize).toBeLessThan(result.originalSize);
      expect(result.tagsRemovedCount).toBeGreaterThanOrEqual(3);

      // Verify JPEG framing signatures
      expect(result.cleanedBuffer[0]).toBe(0xff);
      expect(result.cleanedBuffer[1]).toBe(0xd8); // SOI
      const len = result.cleanedBuffer.length;
      expect(result.cleanedBuffer[len - 2]).toBe(0xff);
      expect(result.cleanedBuffer[len - 1]).toBe(0xd9); // EOI

      // Verify that inspecting the stripped buffer returns 0 metadata tags
      const verification = parseMetadata(result.cleanedBuffer, 'sample.jpg');
      expect(verification.hasMetadata).toBe(false);
      expect(verification.tagCount).toBe(0);
      expect(verification.tags).toHaveLength(0);
    });
  });

  describe('PNG Metadata Processing', () => {
    it('should parse metadata from a PNG containing tEXt chunks', () => {
      const mockPng = createMockPngWithMetadata();
      const metadata = parseMetadata(mockPng, 'sample.png');

      expect(metadata.format).toBe('png');
      expect(metadata.hasMetadata).toBe(true);
      expect(metadata.tagCount).toBe(2);

      const authorTag = metadata.tags.find((t) => t.name === 'Author');
      expect(authorTag).toBeDefined();
      expect(authorTag?.value).toBe('PrivKnife User');
    });

    it('should return hasMetadata: false when parsing a clean PNG', () => {
      const cleanPng = createMockPngClean();
      const metadata = parseMetadata(cleanPng, 'clean.png');

      expect(metadata.format).toBe('png');
      expect(metadata.hasMetadata).toBe(false);
      expect(metadata.tagCount).toBe(0);
    });

    it('should strip metadata chunks from PNG while preserving valid PNG structure', () => {
      const mockPng = createMockPngWithMetadata();
      const result = stripMetadata(mockPng, 'sample.png');

      expect(result.cleanedSize).toBeLessThan(result.originalSize);
      expect(result.tagsRemovedCount).toBe(2);

      // Verify PNG signature: 89 50 4E 47 0D 0A 1A 0A
      expect(result.cleanedBuffer.slice(0, 8)).toEqual(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      );

      // Verify cleaned PNG has 0 metadata tags
      const verification = parseMetadata(result.cleanedBuffer, 'sample.png');
      expect(verification.hasMetadata).toBe(false);
      expect(verification.tagCount).toBe(0);
    });
  });

  describe('Validation & Edge Cases', () => {
    it('should throw an error for corrupted or unrecognized file buffers', () => {
      const corrupt = createMockCorruptedFile();
      expect(() => parseMetadata(corrupt, 'corrupt.bin')).toThrowError();
      expect(() => stripMetadata(corrupt, 'corrupt.bin')).toThrowError();
    });

    it('should throw an error for empty buffers', () => {
      const empty = new Uint8Array(0);
      expect(() => parseMetadata(empty, 'empty.jpg')).toThrowError();
      expect(() => stripMetadata(empty, 'empty.jpg')).toThrowError();
    });

    it('should decode Big-Endian EXIF Orientation=6 and GPS DMS coordinates accurately', async () => {
      const sample = createSamplePhotoWithExif();
      const buf = new Uint8Array(await sample.arrayBuffer());
      const meta = parseMetadata(buf, sample.name);

      expect(meta.orientation).toBe(6);
      const orientTag = meta.tags.find((t) => t.name === 'Orientation');
      expect(orientTag?.value).toBe('6 (Rotate 90° CW)');
      expect(meta.gpsCoordinates).toBeDefined();
      expect(meta.gpsCoordinates!.latitude).toBeCloseTo(37.7749, 3);
      expect(meta.gpsCoordinates!.longitude).toBeCloseTo(-122.4194, 3);

      const stripped = stripMetadata(buf, sample.name);
      expect(stripped.verifiedRemainingTags).toBe(0);
    });

    it('should handle cyclic IFD pointers without stack overflow', () => {
      const tiff = new Uint8Array(32);
      const v = new DataView(tiff.buffer);
      tiff[0] = 0x49;
      tiff[1] = 0x49;
      v.setUint16(2, 42, true);
      v.setUint32(4, 8, true);
      v.setUint16(8, 1, true);
      v.setUint16(10, 0x8769, true); // ExifIFD points back to 8
      v.setUint16(12, 4, true);
      v.setUint32(14, 1, true);
      v.setUint32(18, 8, true);

      const exifHdr = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]);
      const app1Len = 2 + exifHdr.length + tiff.length;
      const jpg = new Uint8Array(2 + 2 + app1Len + 2);
      jpg.set([0xff, 0xd8, 0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff], 0);
      jpg.set(exifHdr, 6);
      jpg.set(tiff, 6 + exifHdr.length);
      jpg.set([0xff, 0xd9], jpg.length - 2);

      expect(() => parseMetadata(jpg, 'cyclic.jpg')).not.toThrow();
    });

    it('should stop safely on malformed JPEG segment length < 2', () => {
      const bad = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x00, 0xff, 0xd9]);
      expect(() => parseMetadata(bad, 'bad-len.jpg')).not.toThrow();
      expect(() => stripMetadata(bad, 'bad-len.jpg')).not.toThrow();
    });

    it('should parse and strip PNG tIME timestamp chunk', () => {
      const base = createMockPngClean();
      const timeData = new Uint8Array([0x07, 0xea, 12, 25, 14, 30, 0]);
      const timeChunk = new Uint8Array(12 + timeData.length);
      const tv = new DataView(timeChunk.buffer);
      tv.setUint32(0, timeData.length, false);
      timeChunk.set([0x74, 0x49, 0x4d, 0x45], 4); // tIME
      timeChunk.set(timeData, 8);
      // Insert right after IHDR (8 + 25 = 33 bytes)
      const withTime = new Uint8Array(base.length + timeChunk.length);
      withTime.set(base.slice(0, 33), 0);
      withTime.set(timeChunk, 33);
      withTime.set(base.slice(33), 33 + timeChunk.length);

      const meta = parseMetadata(withTime, 'time.png');
      const timeTag = meta.tags.find((t) => t.name.includes('tIME'));
      expect(timeTag?.value).toBe('2026-12-25 14:30:00 UTC');

      const result = stripMetadata(withTime, 'time.png');
      expect(result.verifiedRemainingTags).toBe(0);
    });

    it('should parse and strip WebP EXIF and XMP chunks while clearing VP8X flags', () => {
      const makeChunk = (name: string, payload: Uint8Array) => {
        const pad = payload.length % 2;
        const c = new Uint8Array(8 + payload.length + pad);
        for (let i = 0; i < 4; i++) c[i] = name.charCodeAt(i);
        new DataView(c.buffer).setUint32(4, payload.length, true);
        c.set(payload, 8);
        return c;
      };
      const vp8xPayload = new Uint8Array(10);
      vp8xPayload[0] = 0x08 | 0x04; // EXIF + XMP flags set
      const vp8x = makeChunk('VP8X', vp8xPayload);
      const xmp = makeChunk('XMP ', new TextEncoder().encode('<x:xmpmeta/>'));
      const exif = makeChunk('EXIF', new TextEncoder().encode('Exif\0\0bad'));
      const total = 4 + vp8x.length + xmp.length + exif.length;
      const webp = new Uint8Array(8 + total);
      webp.set([0x52, 0x49, 0x46, 0x46], 0);
      new DataView(webp.buffer).setUint32(4, total, true);
      webp.set([0x57, 0x45, 0x42, 0x50], 8);
      let pos = 12;
      webp.set(vp8x, pos); pos += vp8x.length;
      webp.set(xmp, pos); pos += xmp.length;
      webp.set(exif, pos);

      const meta = parseMetadata(webp, 'photo.webp');
      expect(meta.format).toBe('webp');
      expect(meta.tagCount).toBe(2);

      const stripped = stripMetadata(webp, 'photo.webp');
      expect(stripped.mimeType).toBe('image/webp');
      expect(stripped.verifiedRemainingTags).toBe(0);
      // VP8X EXIF (0x08) and XMP (0x04) bits must be cleared
      expect(stripped.cleanedBuffer[20] & (0x08 | 0x04)).toBe(0);
    });
  });
});
