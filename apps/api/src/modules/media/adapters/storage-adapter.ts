import type { MediaMimeType } from '@extroly/contracts';

export const STORAGE_ADAPTER = Symbol('STORAGE_ADAPTER');

export interface StorageObjectMetadata {
  contentLength?: number;
  contentType?: string;
}

/** Minimal object-storage surface used by MediaService and replaceable in unit/integration tests. */
export interface StorageAdapter {
  presignPut(input: {
    key: string;
    mimeType: MediaMimeType;
    expiresInSeconds: number;
  }): Promise<string>;
  head(key: string): Promise<StorageObjectMetadata | null>;
  get(key: string): Promise<Uint8Array | null>;
  put(key: string, body: Uint8Array, mimeType: MediaMimeType): Promise<void>;
  delete(key: string): Promise<void>;
}
