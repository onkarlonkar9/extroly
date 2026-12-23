import type { MediaMimeType } from '@extroly/contracts';
import sharp from 'sharp';
import { MAX_MEDIA_UPLOAD_BYTES } from '../dto/presign-upload.dto';

export class InvalidImageError extends Error {
  constructor() {
    super('The uploaded file is not a supported image.');
    this.name = 'InvalidImageError';
  }
}

export interface SanitizedImage {
  bytes: Buffer;
  mimeType: MediaMimeType;
  width: number;
  height: number;
}

/** Long-edge cap applied at confirm time; keeps the original format for client compatibility. */
export const MAX_STORED_EDGE_PX = 2048;

const FORMAT_BY_MIME: Record<MediaMimeType, 'jpeg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function hasMatchingMagicBytes(bytes: Uint8Array, mimeType: MediaMimeType): boolean {
  if (mimeType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  return (
    bytes.length >= 12 &&
    Buffer.from(bytes.subarray(0, 4)).toString('ascii') === 'RIFF' &&
    Buffer.from(bytes.subarray(8, 12)).toString('ascii') === 'WEBP'
  );
}

/** Decode and re-encode an allowed raster image; sharp omits input EXIF/XMP/IPTC metadata. */
export async function sanitizeImage(
  input: Uint8Array,
  mimeType: MediaMimeType,
): Promise<SanitizedImage> {
  if (input.byteLength === 0 || input.byteLength > MAX_MEDIA_UPLOAD_BYTES) {
    throw new InvalidImageError();
  }
  if (!hasMatchingMagicBytes(input, mimeType)) throw new InvalidImageError();

  const format = FORMAT_BY_MIME[mimeType];
  try {
    const image = sharp(Buffer.from(input), {
      failOn: 'error',
      limitInputPixels: 25_000_000,
      sequentialRead: true,
    });
    const sourceMetadata = await image.metadata();
    if (
      sourceMetadata.format !== format ||
      !sourceMetadata.width ||
      !sourceMetadata.height ||
      sourceMetadata.width > 32_767 ||
      sourceMetadata.height > 32_767
    ) {
      throw new InvalidImageError();
    }

    let pipeline = image.rotate().toFormat(format);
    // Downscale oversized edges to cap stored bandwidth (L-016); no-op for already-small images.
    const longestEdge = Math.max(sourceMetadata.width, sourceMetadata.height);
    if (longestEdge > MAX_STORED_EDGE_PX) {
      pipeline = pipeline.resize({
        width: Math.min(sourceMetadata.width, MAX_STORED_EDGE_PX),
        height: Math.min(sourceMetadata.height, MAX_STORED_EDGE_PX),
        fit: 'inside',
        withoutEnlargement: true,
      });
    }
    const { data, info } = await pipeline
      .toBuffer({ resolveWithObject: true });
    if (data.byteLength === 0 || data.byteLength > MAX_MEDIA_UPLOAD_BYTES) {
      throw new InvalidImageError();
    }

    const cleanedMetadata = await sharp(data, { failOn: 'error' }).metadata();
    if (cleanedMetadata.exif || cleanedMetadata.xmp || cleanedMetadata.iptc) {
      throw new InvalidImageError();
    }
    return { bytes: data, mimeType, width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof InvalidImageError) throw error;
    throw new InvalidImageError();
  }
}
