import { useState } from 'react';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { isApiClientError } from '../../../shared/api/types';
import { selectIsOffline, useNetworkStore } from '../../../shared/store/networkStore';
import { profileApi } from '../../profile/api/profileApi';

export function useActivityCoverUpload() {
  const isOffline = useNetworkStore(selectIsOffline);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickAndUploadCover = async () => {
    setError(null);
    if (isOffline) {
      setError('You can keep creating with the bundled cover while offline.');
      return null;
    }

    let stage: 'selection' | 'processing' | 'presign' | 'upload' | 'confirm' = 'selection';
    let uploadStatus: number | null = null;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 1,
        selectionLimit: 1,
      });
      if (result.canceled) return null;
      const image = result.assets[0];
      if (!image || image.width < 1 || image.height < 1) {
        throw new Error('This image could not be opened. Choose another image.');
      }

      setIsUploading(true);
      stage = 'processing';
      const processed = await ImageManipulator.manipulateAsync(
        image.uri,
        [{ resize: { width: 1600 } }],
        { compress: 0.82, format: ImageManipulator.SaveFormat.WEBP },
      );

      let byteSize: number;
      let webFile: Blob | null = null;
      if (Platform.OS === 'web') {
        const response = await fetch(processed.uri);
        if (!response.ok) throw new Error('Could not prepare this image.');
        webFile = await response.blob();
        byteSize = webFile.size;
      } else {
        const fileSystem = await import('expo-file-system/legacy');
        const info = await fileSystem.getInfoAsync(processed.uri);
        if (!info.exists || !('size' in info) || !info.size) {
          throw new Error('Could not read the prepared image.');
        }
        byteSize = info.size;
      }
      if (byteSize < 1 || byteSize > 5 * 1024 * 1024) {
        throw new Error('Choose a cover image smaller than 5 MB.');
      }

      stage = 'presign';
      const upload = await profileApi.presignUpload({
        purpose: 'ACTIVITY_COVER',
        mimeType: 'image/webp',
        byteSize,
      });

      stage = 'upload';
      if (Platform.OS === 'web') {
        if (!webFile) throw new Error('Could not prepare this image.');
        const response = await fetch(upload.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'image/webp' },
          body: webFile,
        });
        uploadStatus = response.status;
        if (!response.ok) throw new Error('The cover upload did not finish.');
      } else {
        const fileSystem = await import('expo-file-system/legacy');
        const response = await fileSystem.uploadAsync(upload.uploadUrl, processed.uri, {
          httpMethod: 'PUT',
          uploadType: fileSystem.FileSystemUploadType.BINARY_CONTENT,
          headers: { 'Content-Type': 'image/webp' },
        });
        uploadStatus = response.status;
        if (response.status < 200 || response.status >= 300) {
          throw new Error('The cover upload did not finish.');
        }
      }

      stage = 'confirm';
      const confirmed = await profileApi.confirmUpload(upload.assetId);
      return { assetId: confirmed.assetId, publicUrl: confirmed.publicUrl };
    } catch (uploadError) {
      if (stage === 'upload' && Platform.OS === 'web' && uploadStatus === null) {
        setError('The browser could not reach R2. Check this bucket’s CORS settings.');
      } else if (stage === 'upload' && uploadStatus !== null) {
        setError(`R2 rejected the cover upload (HTTP ${uploadStatus}).`);
      } else if (
        stage === 'presign' &&
        isApiClientError(uploadError) &&
        uploadError.status === 404
      ) {
        setError('The API is missing its media upload route. Rebuild and restart the API.');
      } else if (stage === 'presign' && isApiClientError(uploadError)) {
        setError(`The API could not start the cover upload (${uploadError.code}).`);
      } else if (stage === 'confirm') {
        setError('The cover uploaded, but the API could not verify it.');
      } else if (uploadError instanceof Error) {
        setError(uploadError.message);
      } else {
        setError('The cover could not be uploaded. Try another image.');
      }
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  return { pickAndUploadCover, isUploading, error, clearError: () => setError(null) };
}
