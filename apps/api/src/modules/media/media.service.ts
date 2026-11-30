import { type MediaMimeType, type MediaPurpose, ERROR_CODES } from '@extroly/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { and, asc, eq, inArray, lte } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { AppConfig } from '../../config/env.config';
import { APP_CONFIG } from '../../config/app-config.module';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { mediaAssets } from '../../infrastructure/database/schema';
import { RateLimiterService } from '../../infrastructure/redis/rate-limiter.service';
import {
  MAX_MEDIA_UPLOAD_BYTES,
  MEDIA_UPLOAD_TTL_SECONDS,
  type PresignUploadInput,
} from './dto/presign-upload.dto';
import { InvalidImageError, sanitizeImage } from './utils/exif-sanitizer';
import { STORAGE_ADAPTER, type StorageAdapter } from './adapters/storage-adapter';

const UPLOADS_PER_USER_PER_HOUR = 20;
const PENDING_TTL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_BATCH_SIZE = 100;
const MIME_EXTENSION: Record<MediaMimeType, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface PresignedUploadResponse {
  assetId: string;
  uploadUrl: string;
  publicUrl: string;
  expiresAt: string;
}

export interface ConfirmedUploadResponse {
  assetId: string;
  publicUrl: string;
  status: 'ACTIVE';
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly rateLimiter: RateLimiterService,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async presignUpload(userId: string, input: PresignUploadInput): Promise<PresignedUploadResponse> {
    let decision: Awaited<ReturnType<RateLimiterService['consume']>>;
    try {
      decision = await this.rateLimiter.consume(
        'media-upload',
        userId,
        UPLOADS_PER_USER_PER_HOUR,
        60 * 60 * 1000,
      );
    } catch {
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Uploads are temporarily unavailable. Please try again shortly.',
      );
    }
    if (!decision.allowed) {
      throw new DomainException(
        ERROR_CODES.RATE_LIMITED,
        'You have requested too many uploads. Please try again later.',
        [],
        { retryAfterSec: Math.max(1, Math.ceil(decision.retryAfterMs / 1000)) },
      );
    }

    const extension = MIME_EXTENSION[input.mimeType];
    const uploadKey = `uploads/${input.purpose.toLowerCase()}/${userId}/${randomUUID()}.${extension}`;
    const publicKey = this.toPublicKey(uploadKey);
    let uploadUrl: string;
    try {
      uploadUrl = await this.storage.presignPut({
        key: uploadKey,
        mimeType: input.mimeType,
        expiresInSeconds: MEDIA_UPLOAD_TTL_SECONDS,
      });
    } catch {
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Uploads are temporarily unavailable. Please try again shortly.',
      );
    }

    const [asset] = await this.database.db
      .insert(mediaAssets)
      .values({
        ownerUserId: userId,
        purpose: input.purpose,
        objectKey: uploadKey,
        publicUrl: this.publicUrl(publicKey),
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        status: 'PENDING',
      })
      .returning({ id: mediaAssets.id });

    if (!asset) {
      throw new DomainException(ERROR_CODES.SERVICE_UNAVAILABLE, 'Could not start this upload.');
    }

    return {
      assetId: asset.id,
      uploadUrl,
      publicUrl: this.publicUrl(publicKey),
      expiresAt: new Date(Date.now() + MEDIA_UPLOAD_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async confirmUpload(userId: string, assetId: string): Promise<ConfirmedUploadResponse> {
    const [asset] = await this.database.db
      .select({
        id: mediaAssets.id,
        ownerUserId: mediaAssets.ownerUserId,
        purpose: mediaAssets.purpose,
        objectKey: mediaAssets.objectKey,
        publicUrl: mediaAssets.publicUrl,
        mimeType: mediaAssets.mimeType,
        byteSize: mediaAssets.byteSize,
        exifStripped: mediaAssets.exifStripped,
        status: mediaAssets.status,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    if (!asset) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This upload was not found.');
    }
    if (asset.ownerUserId !== userId) {
      throw new DomainException(ERROR_CODES.ASSET_NOT_OWNED, 'This upload does not belong to you.');
    }
    if (asset.status === 'ACTIVE' && asset.exifStripped) {
      return { assetId: asset.id, publicUrl: asset.publicUrl, status: 'ACTIVE' };
    }
    if (asset.status !== 'PENDING') {
      throw new DomainException(
        ERROR_CODES.INVALID_IMAGE,
        'This upload can no longer be confirmed.',
      );
    }

    let metadata: { contentLength?: number; contentType?: string };
    let sourceBytes: Uint8Array | null;
    try {
      const objectMetadata = await this.storage.head(asset.objectKey);
      if (!objectMetadata) {
        throw new DomainException(
          ERROR_CODES.NOT_FOUND,
          'The uploaded image was not found in storage.',
        );
      }
      metadata = objectMetadata;
      if (
        metadata.contentLength !== asset.byteSize ||
        metadata.contentLength === undefined ||
        metadata.contentLength > MAX_MEDIA_UPLOAD_BYTES ||
        metadata.contentType !== asset.mimeType
      ) {
        throw new InvalidImageError();
      }
      sourceBytes = await this.storage.get(asset.objectKey);
    } catch (error) {
      if (error instanceof DomainException || error instanceof InvalidImageError) throw error;
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'We could not verify the upload. Please try again shortly.',
      );
    }
    if (!sourceBytes) {
      throw new DomainException(
        ERROR_CODES.NOT_FOUND,
        'The uploaded image was not found in storage.',
      );
    }
    if (sourceBytes.byteLength !== metadata.contentLength) {
      throw new DomainException(
        ERROR_CODES.INVALID_IMAGE,
        'The uploaded image size does not match.',
      );
    }

    let sanitized;
    try {
      sanitized = await sanitizeImage(sourceBytes, asset.mimeType as MediaMimeType);
    } catch (error) {
      if (error instanceof InvalidImageError) {
        throw new DomainException(ERROR_CODES.INVALID_IMAGE, error.message);
      }
      throw error;
    }

    // Keep the presigned source key separate. It can still be overwritten until its URL
    // expires, while this immutable public key only ever receives server-reencoded bytes.
    const publicKey = this.toPublicKey(asset.objectKey);
    const publicUrl = this.publicUrl(publicKey);
    try {
      await this.storage.put(publicKey, sanitized.bytes, sanitized.mimeType);
    } catch {
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'We could not finish processing the image. Please try again shortly.',
      );
    }

    let updated: { id: string } | undefined;
    try {
      [updated] = await this.database.db
        .update(mediaAssets)
        .set({
          objectKey: publicKey,
          publicUrl,
          mimeType: sanitized.mimeType,
          byteSize: sanitized.bytes.byteLength,
          width: sanitized.width,
          height: sanitized.height,
          exifStripped: true,
          status: 'ACTIVE',
          confirmedAt: new Date(),
        })
        .where(
          and(
            eq(mediaAssets.id, assetId),
            eq(mediaAssets.ownerUserId, userId),
            eq(mediaAssets.status, 'PENDING'),
          ),
        )
        .returning({ id: mediaAssets.id });
    } catch {
      await this.deleteObjectQuietly(publicKey);
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'We could not finish processing the image. Please try again shortly.',
      );
    }

    if (!updated) {
      const [current] = await this.database.db
        .select({
          id: mediaAssets.id,
          ownerUserId: mediaAssets.ownerUserId,
          publicUrl: mediaAssets.publicUrl,
          status: mediaAssets.status,
          exifStripped: mediaAssets.exifStripped,
        })
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .limit(1);
      if (current?.ownerUserId === userId && current.status === 'ACTIVE' && current.exifStripped) {
        return { assetId: current.id, publicUrl: current.publicUrl, status: 'ACTIVE' };
      }
      await this.deleteObjectQuietly(publicKey);
      throw new DomainException(ERROR_CODES.INVALID_IMAGE, 'This upload could not be confirmed.');
    }

    // A leftover source is not referenced by any public profile. Delete it after the
    // database points at the clean object; cleanup failures do not expose it as an asset.
    await this.deleteObjectQuietly(asset.objectKey);
    return { assetId: asset.id, publicUrl, status: 'ACTIVE' };
  }

  /** Shared ownership gate for attaching avatars or activity covers to domain records. */
  async assertOwnedActiveAsset(
    assetId: string,
    userId: string,
    purpose: MediaPurpose,
  ): Promise<void> {
    const [asset] = await this.database.db
      .select({
        ownerUserId: mediaAssets.ownerUserId,
        purpose: mediaAssets.purpose,
        status: mediaAssets.status,
        exifStripped: mediaAssets.exifStripped,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    if (
      !asset ||
      asset.ownerUserId !== userId ||
      asset.purpose !== purpose ||
      asset.status !== 'ACTIVE' ||
      !asset.exifStripped
    ) {
      throw new DomainException(
        ERROR_CODES.ASSET_NOT_OWNED,
        'Choose a confirmed image that belongs to your account.',
      );
    }
  }

  @Cron('0 3 * * *')
  async purgeExpiredPendingUploads(): Promise<void> {
    const olderThan = new Date(Date.now() - PENDING_TTL_MS);
    const expired = await this.database.db
      .select({ id: mediaAssets.id, objectKey: mediaAssets.objectKey })
      .from(mediaAssets)
      .where(
        and(
          lte(mediaAssets.createdAt, olderThan),
          inArray(mediaAssets.status, ['PENDING', 'ORPHANED']),
        ),
      )
      .orderBy(asc(mediaAssets.createdAt))
      .limit(CLEANUP_BATCH_SIZE);

    let purged = 0;
    for (const asset of expired) {
      try {
        await this.storage.delete(asset.objectKey);
        await this.database.db
          .update(mediaAssets)
          .set({ status: 'PURGED' })
          .where(
            and(eq(mediaAssets.id, asset.id), inArray(mediaAssets.status, ['PENDING', 'ORPHANED'])),
          );
        purged += 1;
      } catch {
        await this.database.db
          .update(mediaAssets)
          .set({ status: 'ORPHANED' })
          .where(and(eq(mediaAssets.id, asset.id), eq(mediaAssets.status, 'PENDING')))
          .catch(() => undefined);
      }
    }

    if (expired.length > 0) {
      this.logger.log(
        `Expired media cleanup processed ${expired.length} records; purged ${purged}.`,
      );
    }
  }

  /** Delete an already-orphaned object during the account erasure retention job. */
  deleteStoredObject(key: string): Promise<void> {
    return this.storage.delete(key);
  }

  private toPublicKey(uploadKey: string): string {
    if (!uploadKey.startsWith('uploads/')) {
      throw new DomainException(ERROR_CODES.INVALID_IMAGE, 'The upload key is invalid.');
    }
    return `media/${uploadKey.slice('uploads/'.length)}`;
  }

  private publicUrl(key: string): string {
    const base = this.config.R2_PUBLIC_BASE_URL.replace(/\/+$/, '');
    const encodedKey = key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    return `${base}/${encodedKey}`;
  }

  private async deleteObjectQuietly(key: string): Promise<void> {
    try {
      await this.storage.delete(key);
    } catch {
      this.logger.warn('Could not remove a temporary uploaded object from R2.');
    }
  }
}
