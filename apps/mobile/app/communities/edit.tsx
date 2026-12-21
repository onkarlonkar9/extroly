import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CommunityVisibility } from '@extroly/contracts';
import {
  useCommunityDetailQuery,
  useCommunityMembersQuery,
} from '../../src/features/communities/hooks/useCommunities';
import {
  useAddCommunityMembersMutation,
  useArchiveOrDeleteCommunityMutation,
  useTransferCommunityOwnershipMutation,
} from '../../src/features/communities/hooks/useCommunityManagement';
import {
  usePeopleDirectoryQuery,
  useUpdateCommunityMutation,
} from '../../src/features/social/hooks/usePhase23';
import {
  AppIcon,
  Avatar,
  BottomSheet,
  Button,
  ConfirmDialog,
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

const CAPACITY_PRESETS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: 'Unlimited', value: null },
  { label: '5', value: 5 },
  { label: '10', value: 10 },
  { label: '15', value: 15 },
  { label: '20', value: 20 },
  { label: '30', value: 30 },
];

export default function EditCommunityScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const communityId = firstParam(params.id);

  const detailQuery = useCommunityDetailQuery(communityId);
  const membersQuery = useCommunityMembersQuery(communityId, Boolean(communityId));
  const updateMutation = useUpdateCommunityMutation(communityId);
  const addMembersMutation = useAddCommunityMembersMutation(communityId);
  const transferMutation = useTransferCommunityOwnershipMutation(communityId);
  const removeGroupMutation = useArchiveOrDeleteCommunityMutation(communityId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rulesText, setRulesText] = useState('');
  const [joinPolicy, setJoinPolicy] = useState<'OPEN' | 'APPROVAL_REQUIRED'>('OPEN');
  const [visibility, setVisibility] = useState<CommunityVisibility>('PUBLIC');
  const [capacityMode, setCapacityMode] = useState<'PRESET' | 'CUSTOM'>('PRESET');
  const [presetCapacity, setPresetCapacity] = useState<number | null>(null);
  const [customCapacityText, setCustomCapacityText] = useState('');
  const [isOpenForJoining, setIsOpenForJoining] = useState(true);
  const [coverAssetId, setCoverAssetId] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [cropCandidate, setCropCandidate] = useState<PickedImageAsset | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [errorText, setErrorText] = useState('');

  const [memberSearch, setMemberSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [transferSheetVisible, setTransferSheetVisible] = useState(false);
  const [transferTarget, setTransferTarget] = useState<{
    userId: string;
    displayName: string;
  } | null>(null);
  const [dangerAction, setDangerAction] = useState<'archive' | 'delete' | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(memberSearch.trim()), 250);
    return () => clearTimeout(timer);
  }, [memberSearch]);

  const peopleQuery = usePeopleDirectoryQuery({
    q: debouncedSearch || undefined,
    mode: debouncedSearch ? 'directory' : 'suggested',
  });

  useEffect(() => {
    const detail = detailQuery.data;
    if (!detail) return;
    setName(detail.name);
    setDescription(detail.description);
    setRulesText(detail.rulesText);
    setJoinPolicy(detail.joinPolicy);
    setVisibility(detail.visibility ?? 'PUBLIC');
    setIsOpenForJoining(detail.isOpenForJoining !== false);
    setCoverPreviewUrl(detail.coverUrl);

    if (detail.maxMembers === null || detail.maxMembers === undefined) {
      setCapacityMode('PRESET');
      setPresetCapacity(null);
      setCustomCapacityText('');
    } else if ([5, 10, 15, 20, 30].includes(detail.maxMembers)) {
      setCapacityMode('PRESET');
      setPresetCapacity(detail.maxMembers);
      setCustomCapacityText(String(detail.maxMembers));
    } else {
      setCapacityMode('CUSTOM');
      setPresetCapacity(detail.maxMembers);
      setCustomCapacityText(String(detail.maxMembers));
    }
  }, [detailQuery.data]);

  const detail = detailQuery.data;
  const members = useMemo(
    () => membersQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [membersQuery.data],
  );
  const existingMemberIds = useMemo(
    () => new Set(members.map((member) => member.userId)),
    [members],
  );
  const candidatePeople = useMemo(
    () =>
      (peopleQuery.data?.items ?? [])
        .filter((person) => !existingMemberIds.has(person.userId))
        .slice(0, 6),
    [existingMemberIds, peopleQuery.data?.items],
  );
  const transferCandidates = useMemo(
    () => members.filter((member) => !member.isViewer),
    [members],
  );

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

    let parsedMax: number | null = presetCapacity;
    if (capacityMode === 'CUSTOM') {
      const n = Number.parseInt(customCapacityText.trim(), 10);
      if (!Number.isInteger(n) || n < 2 || n > 500) {
        setErrorText('Custom member capacity must be between 2 and 500.');
        return;
      }
      parsedMax = n;
    }

    if (detail && parsedMax !== null && parsedMax < detail.memberCount) {
      setErrorText(
        `Capacity (${parsedMax}) cannot be lower than current member count (${detail.memberCount}).`,
      );
      return;
    }

    try {
      await updateMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        rulesText: rulesText.trim(),
        joinPolicy: visibility === 'PUBLIC' ? joinPolicy : 'APPROVAL_REQUIRED',
        visibility,
        maxMembers: parsedMax,
        isOpenForJoining,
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

  const handleAddMember = async (userId: string, displayName: string) => {
    try {
      await addMembersMutation.mutateAsync({ userIds: [userId], role: 'MEMBER' });
      showToast({ message: `Added ${displayName} to this group.` });
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not add this member (group may be full).',
      });
    }
  };

  const confirmTransfer = async () => {
    if (!transferTarget) return;
    try {
      await transferMutation.mutateAsync({ newAdminUserId: transferTarget.userId });
      showToast({ message: `Transferred ownership to ${transferTarget.displayName}.` });
      setTransferTarget(null);
      setTransferSheetVisible(false);
    } catch (error) {
      showToast({
        message: isApiClientError(error) ? error.message : 'Could not transfer admin ownership.',
      });
    }
  };

  const confirmArchiveOrDelete = async () => {
    if (!dangerAction) return;
    try {
      await removeGroupMutation.mutateAsync(dangerAction);
      showToast({
        message: dangerAction === 'archive' ? 'Community archived.' : 'Community deleted.',
      });
      setDangerAction(null);
      router.replace('/(tabs)/groups' as Href);
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not update community status right now.',
      });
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
                  style={[styles.coverPreview, { borderRadius: radii.full }]}
                  contentFit="cover"
                />
              ) : null}
              <Button
                label="Upload & crop profile photo"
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
                Group visibility
              </Text>
              <View style={styles.policyChips}>
                {(
                  [
                    ['PUBLIC', 'Public', 'public'],
                    ['PRIVATE', 'Private', 'lock'],
                    ['CLOSE_FRIENDS', 'Close Friends', 'favorite'],
                  ] as const
                ).map(([value, label, icon]) => (
                  <FilterChip
                    key={value}
                    label={label}
                    iconName={icon}
                    selected={visibility === value}
                    onPress={() => {
                      setVisibility(value);
                      if (value !== 'PUBLIC') setJoinPolicy('APPROVAL_REQUIRED');
                    }}
                    testID={`community-edit-visibility-${value}`}
                  />
                ))}
              </View>
            </View>

            <View style={styles.policySection}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Membership access
              </Text>
              <View style={styles.policyChips}>
                <FilterChip
                  label="Accepting members"
                  selected={isOpenForJoining}
                  onPress={() => setIsOpenForJoining(true)}
                  testID="community-edit-joining-open"
                />
                <FilterChip
                  label="Membership closed"
                  selected={!isOpenForJoining}
                  onPress={() => setIsOpenForJoining(false)}
                  testID="community-edit-joining-closed"
                />
              </View>
            </View>

            {visibility === 'PUBLIC' && isOpenForJoining ? (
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
            ) : null}

            <View style={styles.policySection}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Maximum member limit
              </Text>
              <View style={styles.policyChips}>
                {CAPACITY_PRESETS.map((preset) => (
                  <FilterChip
                    key={preset.label}
                    label={preset.label}
                    selected={capacityMode === 'PRESET' && presetCapacity === preset.value}
                    onPress={() => {
                      setCapacityMode('PRESET');
                      setPresetCapacity(preset.value);
                    }}
                  />
                ))}
                <FilterChip
                  label="Custom"
                  selected={capacityMode === 'CUSTOM'}
                  onPress={() => setCapacityMode('CUSTOM')}
                  testID="community-edit-capacity-custom"
                />
              </View>
              {capacityMode === 'CUSTOM' ? (
                <TextInputField
                  label="Custom capacity (2–500)"
                  value={customCapacityText}
                  onChangeText={setCustomCapacityText}
                  keyboardType="number-pad"
                  maxLength={3}
                  testID="community-edit-capacity-input"
                />
              ) : null}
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

            <View
              style={[
                styles.adminSection,
                {
                  borderColor: colors.outlineVariant,
                  backgroundColor: colors.surfaceContainerLow,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Add members directly
              </Text>
              <View
                style={[
                  styles.searchField,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <AppIcon name="search" size={18} color={colors.onSurfaceVariant} />
                <TextInput
                  value={memberSearch}
                  onChangeText={setMemberSearch}
                  placeholder="Search people to add..."
                  placeholderTextColor={colors.onSurfaceVariant}
                  style={[
                    getTextStyle('body-md', fontsLoaded),
                    styles.searchInput,
                    { color: colors.onSurface },
                  ]}
                  testID="community-edit-member-search"
                />
              </View>
              {peopleQuery.isLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : candidatePeople.length === 0 ? (
                <Text
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  No additional verified users found.
                </Text>
              ) : (
                candidatePeople.map((person) => (
                  <View
                    key={person.userId}
                    style={[styles.personRow, { borderBottomColor: colors.outlineVariant }]}
                  >
                    <Avatar name={person.displayName} uri={person.avatarUrl} size={36} />
                    <View style={styles.personCopy}>
                      <Text
                        numberOfLines={1}
                        style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                      >
                        {person.displayName}
                      </Text>
                      {person.neighborhoodName ? (
                        <Text
                          numberOfLines={1}
                          style={[
                            getTextStyle('body-sm', fontsLoaded),
                            { color: colors.onSurfaceVariant },
                          ]}
                        >
                          {person.neighborhoodName}
                        </Text>
                      ) : null}
                    </View>
                    <Button
                      label="Add"
                      compact
                      variant="secondary"
                      loading={addMembersMutation.isPending}
                      onPress={() => void handleAddMember(person.userId, person.displayName)}
                      testID={`community-edit-add-${person.userId}`}
                    />
                  </View>
                ))
              )}
            </View>

            <View
              style={[
                styles.adminSection,
                {
                  borderColor: colors.outlineVariant,
                  backgroundColor: colors.surfaceContainerLow,
                  borderRadius: radii.xl,
                },
              ]}
            >
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                Ownership & group lifecycle
              </Text>
              <Button
                label="Transfer admin ownership"
                variant="secondary"
                iconName="admin_panel_settings"
                fullWidth
                disabled={transferCandidates.length === 0}
                onPress={() => setTransferSheetVisible(true)}
                testID="community-edit-transfer-btn"
              />
              <Button
                label="Archive community"
                variant="secondary"
                iconName="lock"
                fullWidth
                onPress={() => setDangerAction('archive')}
                testID="community-edit-archive-btn"
              />
              <Button
                label="Delete community"
                variant="tertiary"
                iconName="delete"
                fullWidth
                onPress={() => setDangerAction('delete')}
                testID="community-edit-delete-btn"
              />
            </View>
          </>
        )}
      </ScrollView>

      <BottomSheet
        visible={transferSheetVisible}
        title="Transfer admin ownership"
        onClose={() => setTransferSheetVisible(false)}
      >
        <View style={styles.sheetStack}>
          {transferCandidates.map((member) => (
            <Pressable
              key={member.userId}
              onPress={() => setTransferTarget({ userId: member.userId, displayName: member.displayName })}
              style={[styles.personRow, { borderBottomColor: colors.outlineVariant }]}
            >
              <Avatar name={member.displayName} uri={member.avatarUrl} size={36} />
              <View style={styles.personCopy}>
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  {member.displayName}
                </Text>
                <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
                  Current role: {member.role.toLowerCase()}
                </Text>
              </View>
              <Button
                label="Select"
                compact
                variant="secondary"
                onPress={() =>
                  setTransferTarget({ userId: member.userId, displayName: member.displayName })
                }
              />
            </Pressable>
          ))}
        </View>
      </BottomSheet>

      <ConfirmDialog
        visible={transferTarget !== null}
        title={`Transfer ownership to ${transferTarget?.displayName ?? 'member'}?`}
        message="They will become the primary admin and owner of this community."
        confirmLabel="Transfer ownership"
        loading={transferMutation.isPending}
        onCancel={() => setTransferTarget(null)}
        onConfirm={() => void confirmTransfer()}
      />

      <ConfirmDialog
        visible={dangerAction !== null}
        title={dangerAction === 'archive' ? 'Archive community?' : 'Delete community?'}
        message={
          dangerAction === 'archive'
            ? 'New members can no longer join, and this community moves out of public discovery.'
            : 'This permanently closes this community and removes it from discovery.'
        }
        confirmLabel={dangerAction === 'archive' ? 'Archive' : 'Delete'}
        destructive
        loading={removeGroupMutation.isPending}
        onCancel={() => setDangerAction(null)}
        onConfirm={() => void confirmArchiveOrDelete()}
      />

      <ImageCropModal
        visible={cropCandidate !== null}
        sourceUri={cropCandidate?.uri ?? null}
        sourceWidth={cropCandidate?.width}
        sourceHeight={cropCandidate?.height}
        defaultAspect="1:1"
        circularPreview
        title="Crop group picture"
        onCancel={() => setCropCandidate(null)}
        onConfirm={async (cropped) => {
          setCropCandidate(null);
          setUploadingCover(true);
          try {
            const uploaded = await uploadWebpUri(cropped.uri, 'COMMUNITY_COVER');
            setCoverAssetId(uploaded.assetId);
            setCoverPreviewUrl(uploaded.localUri || uploaded.publicUrl);
            showToast({ message: 'Profile photo updated. Save changes to apply.' });
          } catch (error) {
            setErrorText(
              error instanceof Error ? error.message : 'Could not upload community picture.',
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
  coverCard: { borderWidth: 1, padding: 14, gap: 12, alignItems: 'center' },
  coverPreview: { width: 96, height: 96 },
  policySection: { gap: 8 },
  policyChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  adminSection: { borderWidth: 1, padding: 14, gap: 10 },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 42,
    borderWidth: 1,
  },
  searchInput: { flex: 1, paddingVertical: 8 },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  personCopy: { flex: 1 },
  sheetStack: { gap: 8, paddingBottom: 16 },
});
