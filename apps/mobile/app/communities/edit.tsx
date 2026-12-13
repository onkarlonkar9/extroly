import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCommunityDetailQuery } from '../../src/features/communities/hooks/useCommunities';
import { useUpdateCommunityMutation } from '../../src/features/social/hooks/usePhase23';
import {
  Button,
  FilterChip,
  ImageCropModal,
  SkeletonLoader,
  TextInputField,
  TopAppHeader,
} from '../../src/shared/components';
import { isApiClientError } from '../../src/shared/api/types';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import {
  pickImageForCrop,
  uploadWebpUri,
  type PickedImageAsset,
} from '../../src/shared/utils/mediaUpload';

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export default function EditCommunityScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const communityId = firstParam(params.id);

  const detailQuery = useCommunityDetailQuery(communityId);
  const updateMutation = useUpdateCommunityMutation(communityId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [joinPolicy, setJoinPolicy] = useState<'OPEN' | 'APPROVAL_REQUIRED'>('OPEN');
  const [coverAssetId, setCoverAssetId] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [cropCandidate, setCropCandidate] = useState<PickedImageAsset | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    const detail = detailQuery.data;
    if (!detail) return;
    setName(detail.name);
    setDescription(detail.description);
    setRulesText(detail.rulesText);
    setJoinPolicy(detail.joinPolicy);
    setCoverPreviewUrl(detail.coverUrl);
  }, [detailQuery.data]);

  const handlePickCover = async () => {
    setErrorText('');
    try {
      const picked = await pickImageForCrop();
      if (picked) setCropCandidate(picked);
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : 'Could not open this photo.');
    }
  };

  const handleSave = async () => {
    setErrorText('');
    if (name.trim().length < 3) {
      setErrorText('Community name must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setErrorText('Description must be at least 10 characters.');
      return;
    }
    if (rulesText.trim().length < 10) {
      setErrorText('Community rules must be at least 10 characters.');
      return;
    }
    try {
      await updateMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        rulesText: rulesText.trim(),
        joinPolicy,
        ...(coverAssetId ? { coverAssetId } : {}),
      });
      showToast({ message: 'Community settings updated.' });
      router.back();
    } catch (error) {
      setErrorText(
        isApiClientError(error) ? error.message : 'Could not save community changes right now.',
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="screen-community-edit"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Community settings"
        onBackPress={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        {detailQuery.isLoading ? (
          <SkeletonLoader variant="card" count={3} />
        ) : (
          <>
            <View
              style={[
                styles.coverCard,
                {
                  backgroundColor: colors.surfaceContainerLow,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.xl,
                },
              ]}
            >
              {coverPreviewUrl && /^https?:|^file:|^content:|^blob:/i.test(coverPreviewUrl) ? (
                <Image
                  source={{ uri: coverPreviewUrl }}
                  style={[styles.coverPreview, { borderRadius: radii.lg }]}
                  contentFit="cover"
                />
              ) : null}
              <Button
                label="Upload & crop cover photo"
                iconName="add_a_photo"
                variant="secondary"
                loading={uploadingCover}
                onPress={() => void handlePickCover()}
                testID="community-edit-cover-btn"
              />
            </View>

            <TextInputField
              label="Community name"
              value={name}
              onChangeText={setName}
              maxLength={80}
              testID="community-edit-name"
            />
            <TextInputField
              label="Description"
              value={description}
              onChangeText={setDescription}
              multiline
              maxLength={600}
              showCharCount
              testID="community-edit-description"
            />
            <TextInputField
              label="Community guidelines"
              value={rulesText}
              onChangeText={setRulesText}
              multiline
              maxLength={1000}
              showCharCount
              testID="community-edit-rules"
            />

            <View style={styles.policySection}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Membership policy
              </Text>
              <View style={styles.policyChips}>
                <FilterChip
                  label="Open · Instant join"
                  selected={joinPolicy === 'OPEN'}
                  onPress={() => setJoinPolicy('OPEN')}
                />
                <FilterChip
                  label="Approval required"
                  selected={joinPolicy === 'APPROVAL_REQUIRED'}
                  onPress={() => setJoinPolicy('APPROVAL_REQUIRED')}
                />
              </View>
            </View>

            {errorText ? (
              <Text
                accessibilityRole="alert"
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
              >
                {errorText}
              </Text>
            ) : null}

            <Button
              label="Save changes"
              fullWidth
              loading={updateMutation.isPending}
              disabled={uploadingCover || updateMutation.isPending}
              onPress={() => void handleSave()}
              testID="community-edit-save"
            />
          </>
        )}
      </ScrollView>

      <ImageCropModal
        visible={cropCandidate !== null}
        sourceUri={cropCandidate?.uri ?? null}
        sourceWidth={cropCandidate?.width}
        sourceHeight={cropCandidate?.height}
        defaultAspect="16:9"
        onCancel={() => setCropCandidate(null)}
        onConfirm={async (cropped) => {
          setCropCandidate(null);
          setUploadingCover(true);
          try {
            const uploaded = await uploadWebpUri(cropped.uri, 'COMMUNITY_COVER');
            setCoverAssetId(uploaded.assetId);
            setCoverPreviewUrl(uploaded.localUri || uploaded.publicUrl);
            showToast({ message: 'Cover photo uploaded.' });
          } catch (error) {
            setErrorText(
              error instanceof Error ? error.message : 'Could not upload community cover.',
            );
          } finally {
            setUploadingCover(false);
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  coverCard: { borderWidth: 1, padding: 14, gap: 10 },
  coverPreview: { width: '100%', height: 150 },
  policySection: { gap: 8 },
  policyChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
