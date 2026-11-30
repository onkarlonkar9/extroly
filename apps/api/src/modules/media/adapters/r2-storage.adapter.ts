import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Inject, Injectable } from '@nestjs/common';
import type { MediaMimeType } from '@extroly/contracts';
import { APP_CONFIG } from '../../../config/app-config.module';
import type { AppConfig } from '../../../config/env.config';
import type { StorageAdapter } from './storage-adapter';

function isObjectMissing(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { name?: unknown; $metadata?: { httpStatusCode?: unknown } };
  return (
    candidate.name === 'NoSuchKey' ||
    candidate.name === 'NotFound' ||
    candidate.$metadata?.httpStatusCode === 404
  );
}

@Injectable()
export class R2StorageAdapter implements StorageAdapter {
  private readonly client: S3Client;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.R2_ACCESS_KEY_ID,
        secretAccessKey: config.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  presignPut(input: {
    key: string;
    mimeType: MediaMimeType;
    expiresInSeconds: number;
  }): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.config.R2_BUCKET_NAME,
        Key: input.key,
        ContentType: input.mimeType,
      }),
      {
        expiresIn: input.expiresInSeconds,
        signableHeaders: new Set(['content-type']),
      },
    );
  }

  async head(key: string) {
    try {
      const result = await this.client.send(
        new HeadObjectCommand({ Bucket: this.config.R2_BUCKET_NAME, Key: key }),
      );
      return { contentLength: result.ContentLength, contentType: result.ContentType };
    } catch (error) {
      if (isObjectMissing(error)) return null;
      throw error;
    }
  }

  async get(key: string): Promise<Uint8Array | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({ Bucket: this.config.R2_BUCKET_NAME, Key: key }),
      );
      if (!result.Body) return null;
      return await result.Body.transformToByteArray();
    } catch (error) {
      if (isObjectMissing(error)) return null;
      throw error;
    }
  }

  async put(key: string, body: Uint8Array, mimeType: MediaMimeType): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.R2_BUCKET_NAME,
        Key: key,
        Body: body,
        ContentType: mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.config.R2_BUCKET_NAME, Key: key }),
    );
  }
}
