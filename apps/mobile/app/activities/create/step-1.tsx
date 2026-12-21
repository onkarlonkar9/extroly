import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ACTIVITY_VIBE_TAGS } from '@extroly/contracts';
import { ActivityWizardFrame } from '../../../src/features/activities/components/ActivityWizardFrame';
import { useActivityCoverUpload } from '../../../src/features/activities/hooks/useActivityCoverUpload';
import { useCreateActivityDraftStore } from '../../../src/features/activities/store/createDraftStore';
import { useHomeFeed } from '../../../src/features/home/hooks/useHomeFeed';
import { useOwnProfileQuery } from '../../../src/features/profile/hooks/useProfileQueries';
import {
  Button,
  ConfirmDialog,
  EditorialIllustration,
  FilterChip,
  IconButton,
  TextInputField,
} from '../../../src/shared/components';
import { resolveCategoryCoverIllustration } from '../../../src/shared/assets/illustrations';
import { resolveCategoryIconName, resolveVibeIconName } from '../../../src/shared/models/categories';
import { getTextStyle, useTheme } from '../../../src/shared/theme';

const VIBE_TAGS = ACTIVITY_VIBE_TAGS.filter((tag) => tag !== 'women_only');

export default function CreateActivityStepOneScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{
    title?: string;
    query?: string;
    category?: string;
    categorySlug?: string;
    lat?: string;
    lng?: string;
  }>();
  const { colors, fontsLoaded, radii } = useTheme();
  const profile = useOwnProfileQuery();
  const home = useHomeFeed(profile.data?.neighborhood?.id, profile.data?.discoveryRadiusKm);
  const draft = useCreateActivityDraftStore((state) => state.draft);
  const ensureDraft = useCreateActivityDraftStore((state) => state.ensureDraft);
  const update = useCreateActivityDraftStore((state) => state.update);
  const resetDraft = useCreateActivityDraftStore((state) => state.resetDraft);
  const upload = useActivityCoverUpload();
  const [attempted, setAttempted] = useState(false);
  const [discardVisible, setDiscardVisible] = useState(false);

  const queryTitle = Array.isArray(params.title) ? params.title[0] : params.title;
  const query = Array.isArray(params.query) ? params.query[0] : params.query;
  const categorySlug =
    (Array.isArray(params.category) ? params.category[0] : params.category) ||
    (Array.isArray(params.categorySlug) ? params.categorySlug[0] : params.categorySlug);
  const rawLat = Array.isArray(params.lat) ? params.lat[0] : params.lat;
  const rawLng = Array.isArray(params.lng) ? params.lng[0] : params.lng;
  const parsedLat = rawLat ? Number(rawLat) : NaN;
  const parsedLng = rawLng ? Number(rawLng) : NaN;

  useEffect(() => {
    if (profile.data?.id) {
      ensureDraft(profile.data.id, {
        title: queryTitle || query,
        categorySlug,
        lat: Number.isFinite(parsedLat) ? parsedLat : undefined,
        lng: Number.isFinite(parsedLng) ? parsedLng : undefined,
      });
    }
  }, [profile.data?.id, ensureDraft, queryTitle, query, categorySlug, parsedLat, parsedLng]);

  useEffect(() => {
    if (!draft?.categoryId && draft?.categorySlug && home.data?.categories) {
      const category = home.data.categories.find((item) => item.slug === draft.categorySlug);
      if (category) update('categoryId', category.id);
    }
  }, [draft?.categoryId, draft?.categorySlug, home.data?.categories, update]);

  const categories = home.data?.categories ?? [];
  const selectedCategory = useMemo(
    () => categories.find((item) => item.id === draft?.categoryId) ?? null,
    [categories, draft?.categoryId],
  );
  const isValid = Boolean(
    draft &&
    draft.title.trim().length >= 5 &&
    draft.title.trim().length <= 70 &&
    draft.categoryId &&
    draft.description.trim().length >= 20 &&
    draft.description.trim().length <= 800,
  );
  const isDirty = Boolean(
    draft && (draft.title || draft.description || draft.categoryId || draft.coverAssetId),
  );

  if (!draft || profile.isLoading) {
    return (
      <View
        style={[styles.loadingRoot, { backgroundColor: colors.surface }]}
        testID="screen-SCR-CRT-01"
      >
        <View style={styles.loadingHeader}>
          <IconButton
            iconName="close"
            accessibilityLabel="Close activity creation"
            onPress={() => router.back()}
            surface="neutral"
          />
        </View>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primaryContainer} />
          <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            Opening your saved plan draft…
          </Text>
        </View>
      </View>
    );
  }

  const defaultCover = resolveCategoryCoverIllustration(
    selectedCategory?.slug ?? draft.categorySlug,
  );
  const continueToSchedule = () => {
    setAttempted(true);
    if (!isValid) return;
    router.push('/activities/create/step-2');
  };

  const setVibe = (tag: (typeof VIBE_TAGS)[number]) => {
    const next = draft.vibeTags.includes(tag)
      ? draft.vibeTags.filter((item) => item !== tag)
      : [...draft.vibeTags, tag];
    update('vibeTags', next);
  };

  return (
    <>
      <ActivityWizardFrame
        step={1}
        title="Create a plan"
        onClose={() => (isDirty ? setDiscardVisible(true) : router.back())}
        onContinue={continueToSchedule}
        continueLabel="Next: Schedule & venue"
        testID="screen-SCR-CRT-01"
      >
        <Button
          label="Start from a Pune template"
          variant="tertiary"
          compact
          iconName="auto_awesome"
          onPress={() => router.push('/activities/create')}
          testID="create-open-templates"
        />
        <View
          style={[
            styles.coverCard,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: draft.coverUrl ? colors.outlineVariant : colors.primaryContainer,
              borderStyle: draft.coverUrl ? 'solid' : 'dashed',
              borderRadius: radii.xl,
            },
          ]}
        >
          {draft.coverUrl ? (
            <Image source={{ uri: draft.coverUrl }} resizeMode="cover" style={styles.coverImage} />
          ) : (
            <EditorialIllustration name={defaultCover.key} height={164} borderRadius={radii.xl} />
          )}
          <View style={styles.coverActions}>
            <Button
              label={upload.isUploading ? 'Preparing cover…' : 'Upload cover photo'}
              iconName="photo_camera"
              variant="secondary"
              compact
              loading={upload.isUploading}
              disabled={upload.isUploading}
              onPress={async () => {
                const uploaded = await upload.pickAndUploadCover();
                if (uploaded) {
                  update('coverAssetId', uploaded.assetId);
                  update('coverUrl', uploaded.publicUrl);
                }
              }}
            />
            {draft.coverAssetId ? (
              <Button
                label="Use category art"
                variant="tertiary"
                compact
                onPress={() => {
                  update('coverAssetId', null);
                  update('coverUrl', null);
                }}
              />
            ) : null}
          </View>
        </View>
        {upload.error ? (
          <Text
            accessibilityRole="alert"
            style={[getTextStyle('label-sm', fontsLoaded), { color: colors.error }]}
          >
            {upload.error}
          </Text>
        ) : null}

        <TextInputField
          label="Plan title"
          value={draft.title}
          onChangeText={(value) => update('title', value)}
          placeholder="What would you like to do together?"
          maxLength={70}
          showCharCount
          errorMessage={
            attempted && draft.title.trim().length < 5 ? 'Use at least 5 characters.' : null
          }
          testID="activity-title"
        />

        <View style={styles.fieldGroup}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Choose a category
          </Text>
          {home.isLoading && categories.length === 0 ? (
            <ActivityIndicator color={colors.primaryContainer} />
          ) : home.isError && categories.length === 0 ? (
            <View
              style={[
                styles.infoCard,
                { backgroundColor: colors.errorContainer, borderRadius: radii.lg },
              ]}
            >
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onErrorContainer }]}
              >
                Categories couldn’t load. Your other draft fields are saved; reconnect and try
                again.
              </Text>
              <Button
                label="Retry"
                compact
                variant="secondary"
                onPress={() => void home.refetch()}
              />
            </View>
          ) : (
            <View style={styles.chips}>
              {categories.map((category) => (
                <FilterChip
                  key={category.id}
                  label={category.name}
                  iconName={resolveCategoryIconName(category.slug, category.iconName)}
                  selected={draft.categoryId === category.id}
                  onPress={() => {
                    update('categoryId', category.id);
                    update('categorySlug', category.slug);
                    if (!draft.coverAssetId) update('coverUrl', null);
                  }}
                />
              ))}
            </View>
          )}
          {attempted && !draft.categoryId ? (
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.error }]}>
              Choose one category.
            </Text>
          ) : null}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Who can join?
          </Text>
          {(
            [
              ['OPEN', 'Open to all', 'People can claim an available spot right away.'],
              [
                'APPROVAL_REQUIRED',
                'Approval required',
                'Review each request before confirming a spot.',
              ],
            ] as const
          ).map(([rule, label, description]) => {
            const selected = draft.joinRule === rule;
            return (
              <Pressable
                key={rule}
                accessible
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${label}: ${description}`}
                onPress={() => update('joinRule', rule)}
                style={[
                  styles.ruleCard,
                  {
                    borderColor: selected ? colors.primaryContainer : colors.outlineVariant,
                    backgroundColor: selected
                      ? colors.surfaceContainer
                      : colors.surfaceContainerLow,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <View style={styles.ruleText}>
                  <Text
                    style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
                  >
                    {label}
                  </Text>
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    {description}
                  </Text>
                </View>
                <View
                  style={[
                    styles.radio,
                    { borderColor: selected ? colors.primaryContainer : colors.outlineVariant },
                  ]}
                >
                  {selected ? (
                    <View
                      style={[styles.radioFill, { backgroundColor: colors.primaryContainer }]}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <TextInputField
          label="A little more about the plan"
          value={draft.description}
          onChangeText={(value) => update('description', value)}
          placeholder="Share what you’ll do and what people should expect."
          multiline
          maxLength={800}
          showCharCount
          errorMessage={
            attempted && draft.description.trim().length < 20 ? 'Add at least 20 characters.' : null
          }
          testID="activity-description"
        />

        <View style={styles.fieldGroup}>
          <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
            Vibe tags (optional)
          </Text>
          <View style={styles.chips}>
            {VIBE_TAGS.map((tag) => (
              <FilterChip
                key={tag}
                label={tag.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())}
                iconName={resolveVibeIconName(tag)}
                selected={draft.vibeTags.includes(tag)}
                onPress={() => setVibe(tag)}
              />
            ))}
          </View>
        </View>
      </ActivityWizardFrame>

      <ConfirmDialog
        visible={discardVisible}
        title="Discard or keep draft?"
        message="Your plan details are saved on this device. You can keep editing now or discard this draft."
        confirmLabel="Discard draft"
        cancelLabel="Keep draft"
        destructive
        onCancel={() => setDiscardVisible(false)}
        onConfirm={() => {
          resetDraft();
          setDiscardVisible(false);
          router.back();
        }}
        testID="create-discard-draft"
      />
    </>
  );
}

const styles = StyleSheet.create({
  loadingRoot: { flex: 1 },
  loadingHeader: { paddingHorizontal: 16, paddingTop: 12, alignItems: 'flex-start' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  coverCard: { borderWidth: 1, overflow: 'hidden' },
  coverImage: { width: '100%', height: 164 },
  coverActions: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldGroup: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ruleCard: {
    minHeight: 72,
    borderWidth: 2,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ruleText: { flex: 1, gap: 3 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioFill: { width: 12, height: 12, borderRadius: 6 },
  infoCard: { gap: 10, padding: 14 },
});
