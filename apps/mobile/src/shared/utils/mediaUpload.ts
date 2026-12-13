import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import type { UploadableMediaPurpose } from '@extroly/contracts';
import { profileApi } from '../../features/profile/api/profileApi';
import { isApiClientError } from '../api/types';

export interface UploadedImageResult {
  assetId: string;
  publicUrl: string;
  localUri: string;
}

export interface PickedImageAsset {
  uri: string;
  width: number;
  height: number;
}

export interface PickAndUploadOptions {
  purpose: UploadableMediaPurpose;
  allowsEditing?: boolean;
  aspect?: [number, number];
  maxDimension?: number;
}

/** Pick an image from the device photo library for cropping or direct upload. */
export async function pickImageForCrop(): Promise<PickedImageAsset | null> {
  const pickerResult = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
    selectionLimit: 1,
  });
  if (pickerResult.canceled) return null;

  const selected = pickerResult.assets[0];
  if (!selected || selected.width < 1 || selected.height < 1) {
    throw new Error('This photo could not be opened. Choose another image.');
  }
  return { uri: selected.uri, width: selected.width, height: selected.height };
}

/** Presign, PUT, and confirm an already-processed WebP image URI. */
export async function uploadWebpUri(
  localUri: string,
  purpose: UploadableMediaPurpose,
): Promise<UploadedImageResult> {
  let byteSize: number;
  let webBlob: Blob | null = null;
  if (Platform.OS === 'web') {
    const response = await fetch(localUri);
    if (!response.ok) throw new Error('Could not prepare this photo.');
    webBlob = await response.blob();
    byteSize = webBlob.size;
  } else {
    const fileSystem = await import('expo-file-system/legacy');
    const info = await fileSystem.getInfoAsync(localUri);
    if (!info.exists || !('size' in info) || !info.size) {
      throw new Error('Could not read the prepared photo.');
    }
    byteSize = info.size;
  }

  if (byteSize < 1 || byteSize > 5 * 1024 * 1024) {
    throw new Error('This photo is larger than 5 MB. Choose a smaller photo and try again.');
  }

  try {
    const upload = await profileApi.presignUpload({
      purpose,
      mimeType: 'image/webp',
      byteSize,
    });

    if (Platform.OS === 'web') {
      if (!webBlob) throw new Error('Could not prepare this photo.');
      const response = await fetch(upload.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/webp' },
        body: webBlob,
      });
      if (!response.ok) throw new Error('Upload failed.');
    } else {
      const fileSystem = await import('expo-file-system/legacy');
      const response = await fileSystem.uploadAsync(upload.uploadUrl, localUri, {
        httpMethod: 'PUT',
        uploadType: fileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: { 'Content-Type': 'image/webp' },
      });
      if (response.status < 200 || response.status >= 300) {
        throw new Error('Upload failed.');
      }
    }

    const confirmed = await profileApi.confirmUpload(upload.assetId);
    return {
      assetId: confirmed.assetId,
      publicUrl: confirmed.publicUrl,
      localUri,
    };
  } catch (error) {
    if (isApiClientError(error)) {
      throw new Error(error.message, { cause: error });
    }
    throw error;
  }
}

/**
 * Shared gallery -> resize/WebP re-encode -> presign -> PUT upload -> confirm pipeline.
 * Reused across chat photos, safety evidence attachments, community covers, and KYC uploads.
 */
export async function pickAndUploadImage(
  options: PickAndUploadOptions,
): Promise<UploadedImageResult | null> {
  const pickerResult = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: options.allowsEditing ?? false,
    aspect: options.aspect,
    quality: 1,
    selectionLimit: 1,
  });
  if (pickerResult.canceled) return null;

  const selected = pickerResult.assets[0];
  if (!selected || selected.width < 1 || selected.height < 1) {
    throw new Error('This photo could not be opened. Choose another image.');
  }

  const maxDimension = options.maxDimension ?? 1280;
  const actions: ImageManipulator.Action[] = [];
  if (selected.width > maxDimension || selected.height > maxDimension) {
    if (selected.width >= selected.height) {
      actions.push({ resize: { width: maxDimension } });
    } else {
      actions.push({ resize: { height: maxDimension } });
    }
  }

  const processed = await ImageManipulator.manipulateAsync(selected.uri, actions, {
    compress: 0.82,
    format: ImageManipulator.SaveFormat.WEBP,
  });

  return uploadWebpUri(processed.uri, options.purpose);
}
