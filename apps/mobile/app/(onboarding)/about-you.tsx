import React, { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar, Button, ImageCropModal, TextInputField } from '../../src/shared/components';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { OnboardingStepShell } from '../../src/features/profile/components/OnboardingStepShell';
import { useOnboardingDraftHydration } from '../../src/features/profile/hooks/useOnboardingDraftHydration';
import { useUpdateOwnProfileMutation } from '../../src/features/profile/hooks/useProfileQueries';
import { useProfilePhotoUpload } from '../../src/features/profile/hooks/useProfilePhotoUpload';
import { useOnboardingStore } from '../../src/features/profile/store/onboardingStore';

export default function OnboardingAboutYouScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const profileQuery = useOnboardingDraftHydration();
  const updateProfile = useUpdateOwnProfileMutation();
  const displayName = useOnboardingStore((state) => state.displayName);
  const bio = useOnboardingStore((state) => state.bio);
  const setDisplayName = useOnboardingStore((state) => state.setDisplayName);
  const setBio = useOnboardingStore((state) => state.setBio);
  const [error, setError] = useState<string | null>(null);
  const {
    pickAndUploadPhoto,
    isUploading: photoBusy,
    photoUri,
    error: photoError,
    cropModalProps,
  } = useProfilePhotoUpload();
  const cleanName = displayName.trim();
  const validName = cleanName.length >= 2 && cleanName.length <= 40;

  const continueToInterests = async () => {
    if (!validName) {
      setError('Enter a name between 2 and 40 characters.');
      return;
    }
    setError(null);
    try {
      await updateProfile.mutateAsync({
        displayName: cleanName,
        bio: bio.trim() || null,
      });
      router.push('/(onboarding)/interests');
    } catch {
      setError('We couldn’t save your details. Check your connection and try again.');
    }
  };

  return (
    <OnboardingStepShell
      step={1}
      title="About you"
      subtitle="Let people know what to call you."
      continueLabel="Choose interests"
      onContinue={continueToInterests}
      canContinue={validName && !profileQuery.isLoading && !photoBusy}
      loading={updateProfile.isPending || photoBusy}
      errorMessage={
        error ??
        photoError ??
        (profileQuery.isError ? 'Your profile could not be loaded. Try again shortly.' : null)
      }
      testID="onboarding-step-1"
    >
      <View
        style={[
          styles.photoCard,
          { backgroundColor: colors.surfaceContainerLow, borderRadius: radii.xl },
        ]}
      >
        <Avatar
          name={cleanName || 'New member'}
          uri={photoUri ?? profileQuery.data?.avatarUrl}
          size={96}
          editable={!photoBusy}
          onEditPress={() => {
            void pickAndUploadPhoto();
          }}
          testID="onboarding-avatar"
        />
        <View style={styles.photoCopy}>
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            {photoBusy ? 'Uploading photo…' : 'Add a profile photo'}
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Optional. Your photo is cropped and cleaned before it’s saved.
          </Text>
          <Button
            label={
              photoBusy
                ? 'Uploading…'
                : photoUri || profileQuery.data?.avatarUrl
                  ? 'Change photo'
                  : 'Choose photo'
            }
            variant="secondary"
            compact
            loading={photoBusy}
            onPress={() => {
              void pickAndUploadPhoto();
            }}
            testID="onboarding-choose-photo"
          />
        </View>
      </View>

      <TextInputField
        label="Display name"
        value={displayName}
        onChangeText={(value) => {
          setDisplayName(value);
          setError(null);
        }}
        placeholder="What should we call you?"
        maxLength={40}
        autoCapitalize="words"
        autoCorrect={false}
        helperText="Use 2–40 characters. Your email and date of birth stay private."
        testID="onboarding-display-name"
      />

      <TextInputField
        label="A little about you (optional)"
        value={bio}
        onChangeText={setBio}
        placeholder="What do you enjoy doing around Pune?"
        multiline
        maxLength={180}
        showCharCount
        helperText="Keep it friendly and skip personal contact details."
        testID="onboarding-bio"
      />
      <ImageCropModal {...cropModalProps} />
    </OnboardingStepShell>
  );
}

const styles = StyleSheet.create({
  photoCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  photoCopy: { flex: 1, gap: 6 },
});
