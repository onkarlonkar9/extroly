import { Platform } from 'react-native';
import type { UploadableMediaPurpose } from '@extroly/contracts';
import { profileApi } from '../../features/profile/api/profileApi';
import { isApiClientError } from '../api/types';

export interface UploadedCroppedAsset {
  assetId: string;
  publicUrl: string;
  localUri: string;
}

export class CroppedUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CroppedUploadError';
  }
}

export async function uploadCroppedWebpImage(
  croppedUri: string,
  purpose: UploadableMediaPurpose,
): Promise<UploadedCroppedAsset> {
  let stage: 'presign' | 'upload' | 'confirm' = 'presign';
  let uploadStatus: number | null = null;
  try {
    let byteSize: number;
    let webPhoto: Blob | null = null;
    if (Platform.OS === 'web') {
      const photoResponse = await fetch(croppedUri);
      if (!photoResponse.ok) throw new Error('Could not prepare this photo.');
      webPhoto = await photoResponse.blob();
      byteSize = webPhoto.size;
    } else {
      const fileSystem = await import('expo-file-system/legacy');
      const fileInfo = await fileSystem.getInfoAsync(croppedUri);
      if (!fileInfo.exists || !('size' in fileInfo) || !fileInfo.size) {
        throw new Error('Could not read the prepared photo.');
      }
      byteSize = fileInfo.size;
    }

    if (byteSize < 1 || byteSize > 5 * 1024 * 1024) {
      throw new CroppedUploadError('This photo is too large. Choose a smaller image and try again.');
    }

    stage = 'presign';
    const upload = await profileApi.presignUpload({
      purpose,
      mimeType: 'image/webp',
      byteSize,
    });

    stage = 'upload';
    if (Platform.OS === 'web') {
      if (!webPhoto) throw new Error('Could not prepare this photo.');
      const response = await fetch(upload.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/webp' },
        body: webPhoto,
      });
      uploadStatus = response.status;
      if (!response.ok) throw new Error('The photo upload did not finish.');
    } else {
      const fileSystem = await import('expo-file-system/legacy');
      const response = await fileSystem.uploadAsync(upload.uploadUrl, croppedUri, {
        httpMethod: 'PUT',
        uploadType: fileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: { 'Content-Type': 'image/webp' },
      });
      uploadStatus = response.status;
      if (response.status < 200 || response.status >= 300) {
        throw new Error('The photo upload did not finish.');
      }
    }

    stage = 'confirm';
    const confirmed = await profileApi.confirmUpload(upload.assetId);
    return {
      assetId: confirmed.assetId,
      publicUrl: confirmed.publicUrl,
      localUri: croppedUri || confirmed.publicUrl,
    };
  } catch (error) {
    if (error instanceof CroppedUploadError) {
      throw error;
    }
    if (stage === 'upload' && Platform.OS === 'web' && uploadStatus === null) {
      throw new CroppedUploadError(
        'The browser could not reach R2. Allow PUT from this origin with Content-Type enabled.',
      );
    }
    if (stage === 'upload' && uploadStatus !== null) {
      throw new CroppedUploadError(`Photo storage rejected the upload (HTTP ${uploadStatus}).`);
    }
    if (stage === 'presign') {
      if (isApiClientError(error) && error.status === 429) {
        throw new CroppedUploadError('Too many photo uploads were requested. Wait a while and retry.');
      }
      if (isApiClientError(error) && error.isNetworkError) {
        throw new CroppedUploadError('Could not reach the API to start this upload.');
      }
      if (isApiClientError(error)) {
        throw new CroppedUploadError(`The API could not start the upload (${error.code}).`);
      }
      throw new CroppedUploadError('Could not start photo upload.');
    }
    if (stage === 'confirm') {
      throw new CroppedUploadError('Photo uploaded, but verification failed. Please retry.');
    }
    throw new CroppedUploadError('We could not prepare that photo. Choose another image.');
  }
}
