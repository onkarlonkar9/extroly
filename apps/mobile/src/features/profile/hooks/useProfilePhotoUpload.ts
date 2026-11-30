import { useState } from 'react';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { profileApi } from '../api/profileApi';
import { useUpdateOwnProfileMutation } from './useProfileQueries';
import { useNetworkStore, selectIsOffline } from '../../../shared/store/networkStore';
import { isApiClientError } from '../../../shared/api/types';

type UploadStage = 'selection' | 'processing' | 'presign' | 'upload' | 'confirm' | 'attach';

/** Shared gallery -> square re-encode -> R2 -> profile attachment flow. */
export function useProfilePhotoUpload() {
  const updateProfile = useUpdateOwnProfileMutation();
  const isOffline = useNetworkStore(selectIsOffline);
  const [isUploading, setIsUploading] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pickAndUploadPhoto = async (): Promise<void> => {
    if (isOffline) {
      setError(
        'Photo changes need an internet connection. Your profile is still available offline.',
      );
      return;
    }

    setError(null);
    let stage: UploadStage = 'selection';
    let uploadStatus: number | null = null;
    try {
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
        selectionLimit: 1,
      });
      if (pickerResult.canceled) return;
      const selected = pickerResult.assets[0];
      if (!selected || selected.width < 1 || selected.height < 1) {
        setError('This photo could not be opened. Choose another image.');
        return;
      }

      setIsUploading(true);
      stage = 'processing';
      const side = Math.min(selected.width, selected.height);
      const processed = await ImageManipulator.manipulateAsync(
        selected.uri,
        [
          {
            crop: {
              originX: Math.floor((selected.width - side) / 2),
              originY: Math.floor((selected.height - side) / 2),
              width: side,
              height: side,
            },
          },
          { resize: { width: 1024, height: 1024 } },
        ],
        { compress: 0.82, format: ImageManipulator.SaveFormat.WEBP },
      );

      let byteSize: number;
      let webPhoto: Blob | null = null;
      if (Platform.OS === 'web') {
        const photoResponse = await fetch(processed.uri);
        if (!photoResponse.ok) throw new Error('Could not prepare this photo.');
        webPhoto = await photoResponse.blob();
        byteSize = webPhoto.size;
      } else {
        const fileSystem = await import('expo-file-system/legacy');
        const fileInfo = await fileSystem.getInfoAsync(processed.uri);
        if (!fileInfo.exists || !('size' in fileInfo) || !fileInfo.size) {
          throw new Error('Could not read the prepared photo.');
        }
        byteSize = fileInfo.size;
      }

      if (byteSize < 1 || byteSize > 5 * 1024 * 1024) {
        throw new Error('This photo is too large. Choose a smaller image and try again.');
      }

      stage = 'presign';
      const upload = await profileApi.presignUpload({
        purpose: 'AVATAR',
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
        const response = await fileSystem.uploadAsync(upload.uploadUrl, processed.uri, {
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
      stage = 'attach';
      await updateProfile.mutateAsync({ avatarAssetId: confirmed.assetId });
      setPhotoUri(confirmed.publicUrl);
    } catch (uploadError) {
      if (stage === 'upload' && Platform.OS === 'web' && uploadStatus === null) {
        setError(
          'The browser could not reach R2. In Cloudflare, allow PUT from http://localhost:8081 in this bucket’s CORS policy, with Content-Type allowed.',
        );
      } else if (stage === 'upload' && uploadStatus !== null) {
        setError(
          `R2 rejected the photo upload (HTTP ${uploadStatus}). Check the API’s R2 credentials and bucket permissions.`,
        );
      } else if (stage === 'presign') {
        if (isApiClientError(uploadError) && uploadError.status === 404) {
          setError('The API is missing its media upload route. Rebuild and restart the API.');
        } else if (isApiClientError(uploadError) && uploadError.status === 429) {
          setError('Too many photo uploads were requested. Wait a while, then try again.');
        } else if (isApiClientError(uploadError) && uploadError.isNetworkError) {
          setError('Could not reach the API to start this upload. Check that the API is running.');
        } else if (isApiClientError(uploadError)) {
          setError(`The API could not start the upload (${uploadError.code}).`);
        } else {
          setError('The API could not start the upload. Check its logs and R2 settings.');
        }
      } else if (stage === 'confirm') {
        setError('R2 received the photo, but the API could not verify it. Check the API logs.');
      } else if (stage === 'attach') {
        setError('The photo uploaded, but could not be attached to your profile. Try again.');
      } else {
        setError('We couldn’t prepare that photo. Try another image or continue without one.');
      }
      if (__DEV__) console.warn('[profile/photo] upload failed at', stage);
    } finally {
      setIsUploading(false);
    }
  };

  return { pickAndUploadPhoto, isUploading, photoUri, error, clearError: () => setError(null) };
}
