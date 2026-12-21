import { useCallback, useState } from 'react';
import { useUpdateOwnProfileMutation } from './useProfileQueries';
import { useNetworkStore, selectIsOffline } from '../../../shared/store/networkStore';
import { pickImageForCrop, type PickedImageAsset } from '../../../shared/utils/mediaUpload';
import {
  CroppedUploadError,
  uploadCroppedWebpImage,
} from '../../../shared/utils/uploadCroppedWebpImage';
import type { ImageCropResult } from '../../../shared/components/ImageCropModal';

/**
 * Shared gallery -> interactive circular ImageCropModal -> R2 WebP -> profile attachment flow.
 * Never auto-saves before user explicitly taps "Set".
 */
export function useProfilePhotoUpload() {
  const updateProfile = useUpdateOwnProfileMutation();
  const isOffline = useNetworkStore(selectIsOffline);
  const [isUploading, setIsUploading] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cropCandidate, setCropCandidate] = useState<PickedImageAsset | null>(null);

  const pickAndUploadPhoto = useCallback(async (): Promise<void> => {
    if (isOffline) {
      setError(
        'Photo changes need an internet connection. Your profile is still available offline.',
      );
      return;
    }

    setError(null);
    try {
      const picked = await pickImageForCrop();
      if (picked) {
        setCropCandidate(picked);
      }
    } catch (pickError) {
      setError(
        pickError instanceof Error
          ? pickError.message
          : 'This photo could not be opened. Choose another image.',
      );
    }
  }, [isOffline]);

  const handleCropCancel = useCallback(() => {
    setCropCandidate(null);
  }, []);

  const handleCropConfirm = useCallback(
    async (cropped: ImageCropResult): Promise<void> => {
      setCropCandidate(null);
      if (isOffline) {
        setError(
          'Photo changes need an internet connection. Your profile is still available offline.',
        );
        return;
      }

      setIsUploading(true);
      setError(null);
      try {
        const uploaded = await uploadCroppedWebpImage(cropped.uri, 'AVATAR');
        try {
          await updateProfile.mutateAsync({ avatarAssetId: uploaded.assetId });
          setPhotoUri(uploaded.localUri);
        } catch {
          setError('The photo uploaded, but could not be attached to your profile. Try again.');
        }
      } catch (uploadError) {
        setError(
          uploadError instanceof CroppedUploadError
            ? uploadError.message
            : 'We couldn’t prepare that photo. Try another image or continue without one.',
        );
        if (__DEV__) console.warn('[profile/photo] upload failed');
      } finally {
        setIsUploading(false);
      }
    },
    [isOffline, updateProfile],
  );

  return {
    pickAndUploadPhoto,
    isUploading,
    photoUri,
    error,
    clearError: () => setError(null),
    cropModalProps: {
      visible: cropCandidate !== null,
      sourceUri: cropCandidate?.uri ?? null,
      sourceWidth: cropCandidate?.width,
      sourceHeight: cropCandidate?.height,
      defaultAspect: '1:1' as const,
      circularPreview: true,
      onCancel: handleCropCancel,
      onConfirm: (result: ImageCropResult) => {
        void handleCropConfirm(result);
      },
    },
  };
}
