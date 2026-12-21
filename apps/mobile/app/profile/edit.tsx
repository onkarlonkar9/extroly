import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import {
  AVAILABILITY_SLOTS,
  COMFORT_TAGS,
  DISCOVERY_RADIUS_OPTIONS,
  type AvailabilitySlot,
  type ComfortTag,
  type DiscoveryRadiusKm,
  type PreferredGroupSize,
} from '@extroly/contracts';
import type { NeighborhoodDto } from '../../src/features/auth/api/authApi';
import { useNeighborhoodsQuery } from '../../src/features/auth/hooks/useAuthMutations';
import {
  Avatar,
  Button,
  ConfirmDialog,
  FilterChip,
  ImageCropModal,
  OfflineStatusBanner,
  PickerField,
  SearchBar,
  TextInputField,
  ToastBanner,
  TopAppHeader,
} from '../../src/shared/components';
import { AppIcon } from '../../src/shared/components/AppIcon';
import { useKeyboardAndSafeArea } from '../../src/shared/hooks/useKeyboardAndSafeArea';
import { selectIsOffline, useNetworkStore } from '../../src/shared/store/networkStore';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import { PublicPreviewModal } from '../../src/features/profile/components/PublicPreviewModal';
import {
  pickImageForCrop,
  uploadWebpUri,
  type PickedImageAsset,
} from '../../src/shared/utils/mediaUpload';
import {
  useInterestsQuery,
  useOwnProfileQuery,
  useReplaceProfileInterestsMutation,
  useUpdateOwnProfileMutation,
  useUpdateProfilePreferencesMutation,
} from '../../src/features/profile/hooks/useProfileQueries';
import type { OwnProfileDto } from '../../src/features/profile/api/profileApi';

interface ProfileEditForm {
  displayName: string;
  bio: string;
  interestIds: string[];
  neighborhoodId: string | null;
  discoveryRadiusKm: DiscoveryRadiusKm;
  preferredGroupSize: PreferredGroupSize;
  comfortTags: ComfortTag[];
  availabilitySlots: AvailabilitySlot[];
}

const GROUP_SIZE_OPTIONS: { value: PreferredGroupSize; label: string }[] = [
  { value: 'ANY', label: 'Any size' },
  { value: 'SMALL_2_4', label: '2–4 people' },
  { value: 'MEDIUM_5_10', label: '5–10 people' },
  { value: 'LARGE_10_PLUS', label: '10+ people' },
];

const COMFORT_LABELS: Record<ComfortTag, string> = {
  beginner_friendly: 'Beginner friendly',
  alcohol_free: 'Alcohol free',
  pet_friendly: 'Pet friendly',
  early_morning: 'Early mornings',
};

const AVAILABILITY_LABELS: Record<AvailabilitySlot, string> = {
  weekday_mornings: 'Weekday mornings',
  weekday_evenings: 'Weekday evenings',
  weekend_mornings: 'Weekend mornings',
  weekend_evenings: 'Weekend evenings',
};

function formFromProfile(profile: OwnProfileDto): ProfileEditForm {
  return {
    displayName: profile.displayName,
    bio: profile.bio ?? '',
    interestIds: profile.interests.map((interest) => interest.id),
    neighborhoodId: profile.neighborhood?.id ?? null,
    discoveryRadiusKm: profile.discoveryRadiusKm,
    preferredGroupSize: profile.preferences.preferredGroupSize,
    comfortTags: [...profile.preferences.comfortTags],
    availabilitySlots: [...profile.preferences.availabilitySlots],
  };
}

function sameForm(left: ProfileEditForm | null, right: ProfileEditForm | null): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function NeighborhoodPicker({
  visible,
  selectedId,
  neighborhoods,
  loading,
  onClose,
  onSelect,
}: {
  visible: boolean;
  selectedId: string | null;
  neighborhoods: NeighborhoodDto[];
  loading: boolean;
  onClose: () => void;
  onSelect: (item: NeighborhoodDto) => void;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [search, setSearch] = useState('');
  const matches = neighborhoods.filter((item) =>
    item.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.pickerRoot, { backgroundColor: colors.background }]}>
        <TopAppHeader variant="stickyBar" title="Home neighborhood" onBackPress={onClose} />
        <View style={styles.pickerSearch}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search Pune neighborhoods"
            accessibilityLabel="Search Pune neighborhoods"
          />
        </View>
        {loading ? (
          <ActivityIndicator style={styles.pickerLoading} color={colors.primary} />
        ) : (
          <ScrollView contentContainerStyle={styles.pickerList}>
            {matches.map((item) => {
              const selected = item.id === selectedId;
              return (
                <Pressable
                  key={item.id}
                  accessible
                  accessibilityRole="radio"
                  accessibilityLabel={`${item.name}, Pune`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => onSelect(item)}
                  style={({ pressed }) => [
                    styles.neighborhoodRow,
                    {
                      borderRadius: radii.lg,
                      borderColor: selected ? colors.primary : colors.outlineVariant,
                      backgroundColor: selected
                        ? colors.primaryContainer
                        : pressed
                          ? colors.surfaceVariant
                          : colors.surfaceContainerLowest,
                    },
                  ]}
                >
                  <View style={styles.neighborhoodCopy}>
                    <Text
                      style={[
                        getTextStyle('title-sm', fontsLoaded),
                        { color: selected ? colors.onPrimary : colors.onSurface },
                      ]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={[
                        getTextStyle('label-sm', fontsLoaded),
                        { color: selected ? colors.onPrimary : colors.onSurfaceVariant },
                      ]}
                    >
                      {item.zone.charAt(0) + item.zone.slice(1).toLowerCase()} Pune
                    </Text>
                  </View>
                  {selected ? (
                    <AppIcon name="check_circle" size={20} color={colors.onPrimary} />
                  ) : null}
                </Pressable>
              );
            })}
            {!loading && matches.length === 0 ? (
              <Text
                style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                No Pune neighborhoods match that search.
              </Text>
            ) : null}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

export default function EditProfileScreen(): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const { insets, keyboardAvoidingBehavior, stickyScrollPaddingBottom } = useKeyboardAndSafeArea();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const profileQuery = useOwnProfileQuery();
  const interestsQuery = useInterestsQuery();
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const updateProfile = useUpdateOwnProfileMutation();
  const updatePreferences = useUpdateProfilePreferencesMutation();
  const replaceInterests = useReplaceProfileInterestsMutation();
  const isOffline = useNetworkStore(selectIsOffline);
  const showToast = useToastStore((state) => state.showToast);
  const [cropCandidate, setCropCandidate] = useState<PickedImageAsset | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [uploadedPhotoUri, setUploadedPhotoUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const openPhotoCrop = async () => {
    setPhotoError(null);
    try {
      const picked = await pickImageForCrop();
      if (picked) setCropCandidate(picked);
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Could not prepare this photo.');
    }
  };

  const [form, setForm] = useState<ProfileEditForm | null>(null);
  const [baseline, setBaseline] = useState<ProfileEditForm | null>(null);
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [neighborhoodPickerVisible, setNeighborhoodPickerVisible] = useState(false);
  const [interestSearch, setInterestSearch] = useState('');
  const [discardVisible, setDiscardVisible] = useState(false);
  const [saveToastVisible, setSaveToastVisible] = useState(false);
  const [preferenceY, setPreferenceY] = useState(0);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const repeatNavigationRef = useRef<(() => void) | null>(null);
  const didScrollToPreferences = useRef(false);

  useEffect(() => {
    if (profileQuery.data && !form) {
      const initial = formFromProfile(profileQuery.data);
      setForm(initial);
      setBaseline(initial);
    }
  }, [form, profileQuery.data]);

  const isDirty = Boolean(form && baseline && !sameForm(form, baseline));
  const isSaving =
    updateProfile.isPending || updatePreferences.isPending || replaceInterests.isPending;
  const preventRemove = isDirty || isSaving || photoUploading;

  usePreventRemove(preventRemove, ({ repeat }) => {
    repeatNavigationRef.current = repeat;
    setDiscardVisible(true);
  });

  useEffect(() => {
    if (!form || section !== 'preferences' || didScrollToPreferences.current) return;
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: preferenceY, animated: true });
      didScrollToPreferences.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [form, preferenceY, section]);

  const updateField = useCallback((patch: Partial<ProfileEditForm>) => {
    setForm((current) => (current ? { ...current, ...patch } : current));
    setFormError(null);
    setValidationAttempted(false);
  }, []);

  const isNameValid = Boolean(
    form && form.displayName.trim().length >= 2 && form.displayName.trim().length <= 40,
  );
  const isInterestsValid = Boolean(
    form && form.interestIds.length >= 3 && form.interestIds.length <= 10,
  );
  const isNeighborhoodValid = Boolean(form?.neighborhoodId);
  const isFormValid = isNameValid && isInterestsValid && isNeighborhoodValid;
  const selectedNeighborhood = useMemo(
    () => neighborhoodsQuery.data?.find((item) => item.id === form?.neighborhoodId),
    [form?.neighborhoodId, neighborhoodsQuery.data],
  );
  const selectedInterests = useMemo(() => {
    const available = interestsQuery.data ?? profileQuery.data?.interests ?? [];
    const chosen = new Set(form?.interestIds ?? []);
    return available.filter((interest) => chosen.has(interest.id));
  }, [form?.interestIds, interestsQuery.data, profileQuery.data?.interests]);
  const filteredInterests = useMemo(
    () =>
      (interestsQuery.data ?? profileQuery.data?.interests ?? []).filter((interest) =>
        interest.name.toLowerCase().includes(interestSearch.trim().toLowerCase()),
      ),
    [interestSearch, interestsQuery.data, profileQuery.data?.interests],
  );

  const saveProfile = useCallback(async () => {
    if (!form || isSaving || isOffline) return;
    setValidationAttempted(true);
    setFormError(null);
    if (!isNameValid) {
      setFormError('Use a display name between 2 and 40 characters.');
      return;
    }
    if (!isInterestsValid) {
      setFormError('Choose at least 3 interests before saving.');
      return;
    }
    if (!isNeighborhoodValid || !form.neighborhoodId) {
      setFormError('Choose a Pune neighborhood before saving.');
      return;
    }

    try {
      await updateProfile.mutateAsync({
        displayName: form.displayName.trim(),
        bio: form.bio.trim() || null,
        neighborhoodId: form.neighborhoodId,
        discoveryRadiusKm: form.discoveryRadiusKm,
      });
      await replaceInterests.mutateAsync(form.interestIds);
      await updatePreferences.mutateAsync({
        preferredGroupSize: form.preferredGroupSize,
        comfortTags: form.comfortTags,
        availabilitySlots: form.availabilitySlots,
      });
      setBaseline(form);
      showToast({ message: 'Your profile changes are saved.' });
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/profile');
    } catch {
      setSaveToastVisible(true);
    }
  }, [
    form,
    isInterestsValid,
    isNameValid,
    isNeighborhoodValid,
    isOffline,
    isSaving,
    replaceInterests,
    showToast,
    updatePreferences,
    updateProfile,
  ]);

  const toggleInterest = (interestId: string) => {
    if (!form) return;
    const selected = form.interestIds.includes(interestId);
    if (selected) {
      updateField({ interestIds: form.interestIds.filter((id) => id !== interestId) });
    } else if (form.interestIds.length < 10) {
      updateField({ interestIds: [...form.interestIds, interestId] });
    }
  };

  const toggleComfortTag = (tag: ComfortTag) => {
    if (!form) return;
    const selected = form.comfortTags.includes(tag);
    updateField({
      comfortTags: selected
        ? form.comfortTags.filter((value) => value !== tag)
        : [...form.comfortTags, tag],
    });
  };

  const toggleAvailability = (slot: AvailabilitySlot) => {
    if (!form) return;
    const selected = form.availabilitySlots.includes(slot);
    updateField({
      availabilitySlots: selected
        ? form.availabilitySlots.filter((value) => value !== slot)
        : [...form.availabilitySlots, slot],
    });
  };

  const confirmDiscard = () => {
    if (isSaving || photoUploading) return;
    setDiscardVisible(false);
    setForm(baseline);
    const repeat = repeatNavigationRef.current;
    repeatNavigationRef.current = null;
    repeat?.();
  };

  if (!form && profileQuery.isLoading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading profile" />
      </View>
    );
  }

  if (!form) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Your profile could not be loaded. Go back and try again.
        </Text>
        <Button
          label="Retry"
          variant="secondary"
          compact
          onPress={() => void profileQuery.refetch()}
        />
      </View>
    );
  }

  const canSave = Boolean(isDirty && isFormValid && !isOffline && !isSaving && !photoUploading);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={keyboardAvoidingBehavior}
      keyboardVerticalOffset={insets.top}
      testID="screen-SCR-PRO-03"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Edit profile"
        onBackPress={() => router.back()}
        rightSlot={
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel="Preview public profile"
            hitSlop={4}
            onPress={() => setPreviewVisible(true)}
            style={styles.previewButton}
          >
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.primary }]}>
              Preview
            </Text>
          </Pressable>
        }
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.formContent, { paddingBottom: stickyScrollPaddingBottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <OfflineStatusBanner
          visible={isOffline}
          message="You’re offline — profile details are read-only"
          style={styles.offlineBanner}
        />
        {profileQuery.isError ? (
          <View
            style={[
              styles.inlineNotice,
              { backgroundColor: colors.errorContainer, borderRadius: radii.lg },
            ]}
          >
            <Text
              style={[
                getTextStyle('body-sm', fontsLoaded),
                { color: colors.onErrorContainer, flex: 1 },
              ]}
            >
              Couldn’t refresh your profile. You can review saved details while offline.
            </Text>
            <Button
              label="Retry"
              variant="tertiary"
              compact
              onPress={() => void profileQuery.refetch()}
            />
          </View>
        ) : null}

        <View style={styles.photoSection}>
          <Avatar
            name={form.displayName || 'EXTROLY member'}
            uri={uploadedPhotoUri ?? profileQuery.data?.avatarUrl}
            size={96}
            editable={!isOffline && !photoUploading}
            onEditPress={() => void openPhotoCrop()}
            accessibilityLabel="Profile photo"
            testID="edit-profile-avatar"
          />
          <View style={styles.photoCopy}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              Profile photo
            </Text>
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Cropped square and cleaned before it’s saved.
            </Text>
            <Button
              label={photoUploading ? 'Uploading…' : 'Change photo'}
              variant="secondary"
              compact
              loading={photoUploading}
              disabled={isOffline}
              onPress={() => void openPhotoCrop()}
              testID="edit-profile-change-photo"
            />
          </View>
        </View>
        {photoError ? (
          <Text
            accessibilityRole="alert"
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
          >
            {photoError}
          </Text>
        ) : null}

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            About you
          </Text>
          <TextInputField
            label="Display name"
            value={form.displayName}
            onChangeText={(displayName) => updateField({ displayName })}
            placeholder="What should we call you?"
            maxLength={40}
            autoCapitalize="words"
            autoCorrect={false}
            editable={!isOffline}
            helperText="Use 2–40 characters. Your email and date of birth stay private."
            errorMessage={validationAttempted && !isNameValid ? 'Enter 2–40 characters.' : null}
            testID="edit-profile-display-name"
          />
          <TextInputField
            label="Bio (optional)"
            value={form.bio}
            onChangeText={(bio) => updateField({ bio })}
            placeholder="A little about what you enjoy"
            multiline
            maxLength={180}
            showCharCount
            editable={!isOffline}
            helperText="Keep it friendly and skip personal contact details."
            testID="edit-profile-bio"
          />
        </View>

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <View style={styles.sectionHeading}>
            <View style={styles.sectionCopy}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Interests
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Choose 3–10. Selected {form.interestIds.length}.
              </Text>
            </View>
            {interestsQuery.isLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : null}
          </View>
          <SearchBar
            value={interestSearch}
            onChangeText={setInterestSearch}
            placeholder="Search interests"
            accessibilityLabel="Search interests"
          />
          <View style={styles.chips}>
            {filteredInterests.map((interest) => {
              const selected = form.interestIds.includes(interest.id);
              return (
                <FilterChip
                  key={interest.id}
                  label={interest.name}
                  selected={selected}
                  disabled={isOffline || (!selected && form.interestIds.length >= 10)}
                  onPress={() => toggleInterest(interest.id)}
                  testID={`edit-interest-${interest.slug}`}
                />
              );
            })}
          </View>
          {validationAttempted && !isInterestsValid ? (
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.error }]}>
              Select at least 3 interests before saving.
            </Text>
          ) : null}
          {interestsQuery.isError ? (
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Interest choices could not be refreshed. Your saved selections remain visible.
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
        >
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
            Your Pune area
          </Text>
          <PickerField
            label="Home neighborhood"
            value={selectedNeighborhood?.name ?? profileQuery.data?.neighborhood?.name}
            placeholder="Choose a Pune neighborhood"
            onPress={() => setNeighborhoodPickerVisible(true)}
            disabled={isOffline}
            testID="edit-profile-neighborhood"
          />
          {!form.neighborhoodId ? (
            <Text
              style={[
                getTextStyle('label-sm', fontsLoaded),
                { color: validationAttempted ? colors.error : colors.onSurfaceVariant },
              ]}
            >
              Choose a neighborhood to save your profile.
            </Text>
          ) : null}
          <View style={styles.fieldGroup}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Discovery radius
            </Text>
            <View style={styles.chips}>
              {DISCOVERY_RADIUS_OPTIONS.map((radius) => (
                <FilterChip
                  key={radius}
                  label={`${radius} km`}
                  selected={form.discoveryRadiusKm === radius}
                  disabled={isOffline}
                  onPress={() => updateField({ discoveryRadiusKm: radius })}
                  testID={`edit-profile-radius-${radius}`}
                />
              ))}
            </View>
            <Text
              style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
            >
              Your precise location is never shown on your profile.
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
            },
          ]}
          onLayout={(event) => setPreferenceY(event.nativeEvent.layout.y)}
        >
          <View style={styles.sectionHeading}>
            <View style={styles.sectionCopy}>
              <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onSurface }]}>
                Activity preferences
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Optional details help people plan a comfortable group.
              </Text>
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Group size
            </Text>
            <View style={styles.chips}>
              {GROUP_SIZE_OPTIONS.map((option) => (
                <FilterChip
                  key={option.value}
                  label={option.label}
                  selected={form.preferredGroupSize === option.value}
                  disabled={isOffline}
                  onPress={() => updateField({ preferredGroupSize: option.value })}
                  testID={`edit-profile-group-${option.value}`}
                />
              ))}
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Comfort tags
            </Text>
            <View style={styles.chips}>
              {COMFORT_TAGS.map((tag) => (
                <FilterChip
                  key={tag}
                  label={COMFORT_LABELS[tag]}
                  selected={form.comfortTags.includes(tag)}
                  disabled={isOffline}
                  onPress={() => toggleComfortTag(tag)}
                  testID={`edit-profile-comfort-${tag}`}
                />
              ))}
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              When are you usually free?
            </Text>
            <View style={styles.chips}>
              {AVAILABILITY_SLOTS.map((slot) => (
                <FilterChip
                  key={slot}
                  label={AVAILABILITY_LABELS[slot]}
                  selected={form.availabilitySlots.includes(slot)}
                  disabled={isOffline}
                  onPress={() => toggleAvailability(slot)}
                  testID={`edit-profile-availability-${slot}`}
                />
              ))}
            </View>
          </View>
        </View>
        {formError ? (
          <Text
            accessibilityRole="alert"
            style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
          >
            {formError}
          </Text>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderTopColor: colors.outlineVariant,
            paddingBottom: Math.max(insets.bottom, 12) + 12,
          },
        ]}
      >
        {isOffline ? (
          <Text
            style={[
              getTextStyle('body-sm', fontsLoaded),
              { color: colors.onSurfaceVariant, textAlign: 'center' },
            ]}
          >
            Connect to the internet to save profile changes.
          </Text>
        ) : null}
        {validationAttempted && form.interestIds.length < 3 ? (
          <Text
            style={[
              getTextStyle('label-sm', fontsLoaded),
              { color: colors.error, textAlign: 'center' },
            ]}
          >
            Choose at least 3 interests to enable Save.
          </Text>
        ) : null}
        <Button
          label={isSaving ? 'Saving changes…' : 'Save changes'}
          loading={isSaving}
          disabled={!canSave}
          fullWidth
          onPress={() => void saveProfile()}
          testID="edit-profile-save"
        />
      </View>

      <ToastBanner
        visible={saveToastVisible}
        message="Couldn’t save changes. Your edits are still here."
        actionLabel="Retry"
        onActionPress={() => void saveProfile()}
        onDismiss={() => setSaveToastVisible(false)}
        bottomOffset={Math.max(insets.bottom, 12) + 88}
        testID="edit-profile-save-error"
      />

      <ConfirmDialog
        visible={discardVisible}
        title="Discard profile changes?"
        message="Your unsaved edits will be discarded."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
        loading={isSaving || photoUploading}
        onCancel={() => {
          setDiscardVisible(false);
          repeatNavigationRef.current = null;
        }}
        onConfirm={confirmDiscard}
        testID="edit-profile-discard-dialog"
      />

      <NeighborhoodPicker
        visible={neighborhoodPickerVisible}
        selectedId={form.neighborhoodId}
        neighborhoods={neighborhoodsQuery.data ?? []}
        loading={neighborhoodsQuery.isLoading}
        onClose={() => setNeighborhoodPickerVisible(false)}
        onSelect={(item) => {
          updateField({ neighborhoodId: item.id });
          setNeighborhoodPickerVisible(false);
        }}
      />

      <PublicPreviewModal
        visible={previewVisible}
        onClose={() => setPreviewVisible(false)}
        displayName={form.displayName}
        bio={form.bio}
        avatarUrl={uploadedPhotoUri ?? profileQuery.data?.avatarUrl ?? null}
        neighborhoodName={
          selectedNeighborhood?.name ?? profileQuery.data?.neighborhood?.name ?? null
        }
        discoveryRadiusKm={form.discoveryRadiusKm}
        interests={selectedInterests}
        preferredGroupSize={form.preferredGroupSize}
        comfortTags={form.comfortTags}
        availabilitySlots={form.availabilitySlots}
      />

      <ImageCropModal
        visible={cropCandidate !== null}
        sourceUri={cropCandidate?.uri ?? null}
        sourceWidth={cropCandidate?.width}
        sourceHeight={cropCandidate?.height}
        defaultAspect="1:1"
        circularPreview
        onCancel={() => setCropCandidate(null)}
        onConfirm={async (cropped) => {
          setCropCandidate(null);
          setPhotoUploading(true);
          setPhotoError(null);
          try {
            const uploaded = await uploadWebpUri(cropped.uri, 'AVATAR');
            await updateProfile.mutateAsync({ avatarAssetId: uploaded.assetId });
            setUploadedPhotoUri(uploaded.localUri || uploaded.publicUrl);
            showToast({ message: 'Profile photo updated.' });
          } catch (error) {
            setPhotoError(
              error instanceof Error ? error.message : 'Could not update your profile photo.',
            );
          } finally {
            setPhotoUploading(false);
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  formContent: { padding: 16, gap: 16 },
  offlineBanner: { marginHorizontal: -16, marginTop: -16 },
  photoSection: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  photoCopy: { flex: 1, alignItems: 'flex-start', gap: 7 },
  sectionCard: { padding: 16, borderWidth: 1, gap: 16 },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionCopy: { flex: 1, gap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldGroup: { gap: 8 },
  inlineNotice: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 4 },
  footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, gap: 8 },
  pickerRoot: { flex: 1 },
  pickerSearch: { padding: 16 },
  pickerLoading: { marginTop: 24 },
  pickerList: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  neighborhoodRow: {
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  neighborhoodCopy: { gap: 3 },
});
