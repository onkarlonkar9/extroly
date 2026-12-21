import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CommunityVisibility } from '@extroly/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useHomeFeed } from '../../home/hooks/useHomeFeed';
import { useNeighborhoodsQuery } from '../../auth/hooks/useAuthMutations';
import { useCreateCommunityMutation, usePeopleDirectoryQuery } from '../../social/hooks/usePhase23';
import { communityManagementApi } from '../api/communityManagementApi';
import { communityQueryKeys } from '../hooks/useCommunities';
import {
  AppIcon,
  type AppIconName,
  Avatar,
  Button,
  FilterChip,
  IconButton,
  ImageCropModal,
  type ImageCropResult,
  TextInputField,
} from '../../../shared/components';
import { resolveCategoryIconName } from '../../../shared/models/categories';
import { useToastStore } from '../../../shared/store/toastStore';
import { pickImageForCrop, type PickedImageAsset } from '../../../shared/utils/mediaUpload';
import { uploadCroppedWebpImage } from '../../../shared/utils/uploadCroppedWebpImage';
import { getTextStyle, useTheme } from '../../../shared/theme';

interface SelectedMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  makeAdmin: boolean;
}

export interface CommunityCreateDrawerProps {
  visible: boolean;
  onClose: () => void;
  onCreated?: (communityId: string) => void;
}

const VISIBILITY_OPTIONS: ReadonlyArray<{
  value: CommunityVisibility;
  label: string;
  icon: AppIconName;
  subtitle: string;
}> = [
  {
    value: 'PUBLIC',
    label: 'Public',
    icon: 'public',
    subtitle: 'Discoverable in Communities and open to eligible users.',
  },
  {
    value: 'PRIVATE',
    label: 'Private',
    icon: 'lock',
    subtitle: 'Hidden member list & feed; invite or host approval only.',
  },
  {
    value: 'CLOSE_FRIENDS',
    label: 'Close Friends',
    icon: 'favorite',
    subtitle: 'Private inner circle controlled exclusively by admins.',
  },
];

const CAPACITY_PRESETS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: 'Unlimited', value: null },
  { label: '5', value: 5 },
  { label: '10', value: 10 },
  { label: '15', value: 15 },
  { label: '20', value: 20 },
  { label: '30', value: 30 },
];

export function CommunityCreateDrawer({
  visible,
  onClose,
  onCreated,
}: CommunityCreateDrawerProps): React.JSX.Element | null {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, elevation, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const queryClient = useQueryClient();

  const panelWidth = windowWidth;
  const [rendered, setRendered] = useState(visible);
  const slideProgress = useRef(new Animated.Value(visible ? 1 : 0)).current;

  const homeQuery = useHomeFeed(undefined, undefined, visible);
  const neighborhoodsQuery = useNeighborhoodsQuery();
  const createMutation = useCreateCommunityMutation();

  const categories = homeQuery.data?.categories ?? [];
  const neighborhoods = neighborhoodsQuery.data ?? [];

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<CommunityVisibility>('PUBLIC');
  const [joinPolicy, setJoinPolicy] = useState<'OPEN' | 'APPROVAL_REQUIRED'>('OPEN');
  const [categoryId, setCategoryId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState<string | null>(null);

  const [capacityMode, setCapacityMode] = useState<'PRESET' | 'CUSTOM'>('PRESET');
  const [maxMembers, setMaxMembers] = useState<number | null>(null);
  const [customCapacityText, setCustomCapacityText] = useState('25');

  const [memberSearch, setMemberSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<SelectedMember[]>([]);

  const [cropCandidate, setCropCandidate] = useState<PickedImageAsset | null>(null);
  const [coverAssetId, setCoverAssetId] = useState<string | null>(null);
  const [coverPreviewUri, setCoverPreviewUri] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(memberSearch.trim()), 250);
    return () => clearTimeout(timer);
  }, [memberSearch]);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.timing(slideProgress, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (rendered) {
      Animated.timing(slideProgress, {
        toValue: 0,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [rendered, slideProgress, visible]);

  const peopleQuery = usePeopleDirectoryQuery({
    q: debouncedSearch || undefined,
    mode: debouncedSearch ? 'directory' : 'suggested',
  });

  const resolvedCategoryId = categoryId || categories[0]?.id || '';
  const searchResults = useMemo(
    () => (peopleQuery.data?.items ?? []).slice(0, 8),
    [peopleQuery.data?.items],
  );
  const selectedIds = useMemo(
    () => new Set(selectedMembers.map((member) => member.userId)),
    [selectedMembers],
  );

  const resetForm = () => {
    setName('');
    setDescription('');
    setVisibility('PUBLIC');
    setJoinPolicy('OPEN');
    setCategoryId('');
    setNeighborhoodId(null);
    setCapacityMode('PRESET');
    setMaxMembers(null);
    setCustomCapacityText('25');
    setMemberSearch('');
    setDebouncedSearch('');
    setSelectedMembers([]);
    setCropCandidate(null);
    setCoverAssetId(null);
    setCoverPreviewUri(null);
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose();
  };

  const handleVisibilityChange = (next: CommunityVisibility) => {
    setVisibility(next);
    if (next === 'PUBLIC') {
      setJoinPolicy('OPEN');
    } else {
      setJoinPolicy('APPROVAL_REQUIRED');
    }
  };

  const handlePickPhoto = async () => {
    try {
      const picked = await pickImageForCrop();
      if (picked) {
        setCropCandidate(picked);
      }
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : 'Could not open this image.',
      });
    }
  };

  const handleCropConfirm = async (result: ImageCropResult) => {
    setCropCandidate(null);
    setUploadingCover(true);
    try {
      const uploaded = await uploadCroppedWebpImage(result.uri, 'COMMUNITY_COVER');
      setCoverAssetId(uploaded.assetId);
      setCoverPreviewUri(uploaded.localUri);
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : 'Could not upload community picture.',
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const toggleMember = (person: {
    userId: string;
    displayName: string;
    avatarUrl: string | null;
  }) => {
    setSelectedMembers((current) => {
      if (current.some((item) => item.userId === person.userId)) {
        return current.filter((item) => item.userId !== person.userId);
      }
      return [
        ...current,
        {
          userId: person.userId,
          displayName: person.displayName,
          avatarUrl: person.avatarUrl,
          makeAdmin: false,
        },
      ];
    });
  };

  const toggleAdminRole = (userId: string) => {
    setSelectedMembers((current) =>
      current.map((item) =>
        item.userId === userId ? { ...item, makeAdmin: !item.makeAdmin } : item,
      ),
    );
  };

  const parsedCustomCapacity = Number.parseInt(customCapacityText.trim(), 10);
  const resolvedMaxMembers =
    capacityMode === 'CUSTOM'
      ? Number.isFinite(parsedCustomCapacity)
        ? parsedCustomCapacity
        : null
      : maxMembers;

  const submit = async () => {
    if (name.trim().length < 3 || description.trim().length < 10 || !resolvedCategoryId) {
      showToast({ message: 'Add a group name (3+ chars) and description (10+ chars).' });
      return;
    }
    if (
      capacityMode === 'CUSTOM' &&
      (!Number.isInteger(parsedCustomCapacity) ||
        parsedCustomCapacity < 2 ||
        parsedCustomCapacity > 500)
    ) {
      showToast({ message: 'Custom member capacity must be between 2 and 500.' });
      return;
    }
    if (
      resolvedMaxMembers !== null &&
      selectedMembers.length + 1 > resolvedMaxMembers
    ) {
      showToast({
        message: `You selected ${selectedMembers.length} members, which exceeds the ${resolvedMaxMembers}-member limit.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        rulesText:
          visibility === 'CLOSE_FRIENDS'
            ? 'Private Close Friends circle. Respect everyone’s privacy and meetup boundaries.'
            : 'Meet at public Pune venues only. Keep discussions respectful and friendly.',
        categoryId: resolvedCategoryId,
        neighborhoodId,
        joinPolicy: visibility === 'PUBLIC' ? joinPolicy : 'APPROVAL_REQUIRED',
        visibility,
        maxMembers: resolvedMaxMembers,
        ...(coverAssetId ? { coverAssetId } : {}),
      });

      const regularIds = selectedMembers
        .filter((member) => !member.makeAdmin)
        .map((member) => member.userId);
      const adminIds = selectedMembers
        .filter((member) => member.makeAdmin)
        .map((member) => member.userId);

      if (regularIds.length > 0) {
        await communityManagementApi.addMembers(created.id, {
          userIds: regularIds,
          role: 'MEMBER',
        });
      }
      if (adminIds.length > 0) {
        await communityManagementApi.addMembers(created.id, {
          userIds: adminIds,
          role: 'ADMIN',
        });
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: communityQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: ['communities'] }),
        queryClient.invalidateQueries({ queryKey: ['inbox'] }),
      ]);

      showToast({ message: `${created.name} created!` });
      resetForm();
      onClose();
      onCreated?.(created.id);
    } catch (error) {
      showToast({
        message:
          error instanceof Error
            ? error.message
            : 'Check your email verification and group details before creating.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!rendered && cropCandidate === null) {
    return null;
  }

  if (!rendered) {
    return (
      <ImageCropModal
        visible={cropCandidate !== null}
        sourceUri={cropCandidate?.uri ?? null}
        sourceWidth={cropCandidate?.width}
        sourceHeight={cropCandidate?.height}
        defaultAspect="1:1"
        circularPreview
        title="Crop group picture"
        onCancel={() => setCropCandidate(null)}
        onConfirm={(res) => {
          void handleCropConfirm(res);
        }}
      />
    );
  }

  const translateX = slideProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [panelWidth, 0],
  });

  return (
    <>
      <Modal
        visible={rendered}
        transparent
        animationType="none"
        onRequestClose={handleClose}
      >
        <View style={styles.overlayRoot} testID="community-create-drawer">
          <Animated.View
            style={[
              styles.backdrop,
              { backgroundColor: colors.scrimModal, opacity: slideProgress },
            ]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              accessibilityLabel="Close community creation panel"
              onPress={handleClose}
              testID="community-drawer-backdrop"
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.panel,
              elevation.level3,
              {
                width: panelWidth,
                backgroundColor: colors.surface,
                transform: [{ translateX }],
                paddingTop: Platform.OS === 'ios' ? Math.max(insets.top, 12) : 14,
              },
            ]}
            testID="community-create-panel"
          >
            <KeyboardAvoidingView
              style={styles.flexOne}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View
                style={[
                  styles.header,
                  styles.centeredContent,
                  { borderBottomColor: colors.outlineVariant },
                ]}
              >
                <View style={styles.headerCopy}>
                  <Text style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onSurface }]}>
                    New Community
                  </Text>
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    Compose your Pune circle
                  </Text>
                </View>
                <IconButton
                  iconName="close"
                  accessibilityLabel="Close panel"
                  surface="neutral"
                  onPress={handleClose}
                  testID="community-drawer-close"
                />
              </View>

              <ScrollView
                style={styles.flexOne}
                contentContainerStyle={[styles.scrollBody, styles.centeredContent]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <View
                  style={[
                    styles.avatarRow,
                    {
                      backgroundColor: colors.surfaceContainerLow,
                      borderRadius: radii.xl,
                      borderColor: colors.outlineVariant,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.avatarCircle,
                      {
                        backgroundColor: colors.primaryContainer,
                        borderColor: colors.outlineVariant,
                      },
                    ]}
                  >
                    {uploadingCover ? (
                      <ActivityIndicator color={colors.onPrimary} />
                    ) : coverPreviewUri ? (
                      <Image source={{ uri: coverPreviewUri }} style={styles.avatarImage} />
                    ) : (
                      <AppIcon name="groups" size={28} color={colors.onPrimary} />
                    )}
                  </View>
                  <View style={styles.avatarCopy}>
                    <Text
                      style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                    >
                      Group profile picture
                    </Text>
                    <View style={styles.avatarButtons}>
                      <Button
                        label={coverPreviewUri ? 'Change photo' : 'Upload photo'}
                        variant="secondary"
                        compact
                        loading={uploadingCover}
                        onPress={() => void handlePickPhoto()}
                        testID="community-drawer-pick-photo"
                      />
                      {coverPreviewUri ? (
                        <Button
                          label="Remove"
                          variant="tertiary"
                          compact
                          onPress={() => {
                            setCoverAssetId(null);
                            setCoverPreviewUri(null);
                          }}
                        />
                      ) : null}
                    </View>
                  </View>
                </View>

                <TextInputField
                  label="Group name"
                  placeholder="Kothrud Acoustic Circle"
                  value={name}
                  onChangeText={setName}
                  maxLength={80}
                  testID="community-drawer-name"
                />

                <TextInputField
                  label="Group description"
                  placeholder="Share what brings members together and how meetups work."
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  maxLength={600}
                  testID="community-drawer-description"
                />

                <View style={styles.section}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                    Visibility
                  </Text>
                  <View style={styles.visibilityStack}>
                    {VISIBILITY_OPTIONS.map((opt) => {
                      const active = visibility === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          accessible
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          onPress={() => handleVisibilityChange(opt.value)}
                          style={[
                            styles.visibilityCard,
                            {
                              borderRadius: radii.lg,
                              borderColor: active ? colors.primary : colors.outlineVariant,
                              backgroundColor: active
                                ? colors.secondaryContainer
                                : colors.surfaceContainerLow,
                            },
                          ]}
                          testID={`community-drawer-visibility-${opt.value}`}
                        >
                          <AppIcon
                            name={opt.icon}
                            size={20}
                            color={active ? colors.primary : colors.onSurfaceVariant}
                          />
                          <View style={styles.visibilityCopy}>
                            <Text
                              style={[
                                getTextStyle('label-md', fontsLoaded),
                                { color: colors.onSurface },
                              ]}
                            >
                              {opt.label}
                            </Text>
                            <Text
                              style={[
                                getTextStyle('body-sm', fontsLoaded),
                                { color: colors.onSurfaceVariant },
                              ]}
                            >
                              {opt.subtitle}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {visibility === 'PUBLIC' ? (
                  <View style={styles.section}>
                    <Text
                      style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                    >
                      Joining rule
                    </Text>
                    <View style={styles.wrapRow}>
                      <FilterChip
                        label="Open to join"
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

                <View style={styles.section}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                    Maximum member capacity
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalRow}
                  >
                    {CAPACITY_PRESETS.map((preset) => (
                      <FilterChip
                        key={preset.label}
                        label={preset.label}
                        selected={capacityMode === 'PRESET' && maxMembers === preset.value}
                        onPress={() => {
                          setCapacityMode('PRESET');
                          setMaxMembers(preset.value);
                        }}
                      />
                    ))}
                    <FilterChip
                      label="Custom"
                      selected={capacityMode === 'CUSTOM'}
                      onPress={() => setCapacityMode('CUSTOM')}
                      testID="community-drawer-capacity-custom"
                    />
                  </ScrollView>
                  {capacityMode === 'CUSTOM' ? (
                    <TextInputField
                      label="Custom member limit (2–500)"
                      value={customCapacityText}
                      onChangeText={setCustomCapacityText}
                      keyboardType="number-pad"
                      maxLength={3}
                      testID="community-drawer-capacity-input"
                    />
                  ) : null}
                </View>

                {categories.length > 0 ? (
                  <View style={styles.section}>
                    <Text
                      style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                    >
                      Category
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.horizontalRow}
                    >
                      {categories.map((cat) => (
                        <FilterChip
                          key={cat.id}
                          label={cat.name}
                          iconName={resolveCategoryIconName(cat.slug, cat.iconName)}
                          selected={resolvedCategoryId === cat.id}
                          onPress={() => setCategoryId(cat.id)}
                        />
                      ))}
                    </ScrollView>
                  </View>
                ) : null}

                {neighborhoods.length > 0 ? (
                  <View style={styles.section}>
                    <Text
                      style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                    >
                      Pune neighborhood (optional)
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.horizontalRow}
                    >
                      <FilterChip
                        label="All Pune"
                        iconName="public"
                        selected={neighborhoodId === null}
                        onPress={() => setNeighborhoodId(null)}
                      />
                      {neighborhoods.map((hood) => (
                        <FilterChip
                          key={hood.id}
                          label={hood.name}
                          selected={neighborhoodId === hood.id}
                          onPress={() => setNeighborhoodId(hood.id)}
                        />
                      ))}
                    </ScrollView>
                  </View>
                ) : null}

                <View style={styles.section}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                    Add members & admin permissions
                  </Text>
                  <View
                    style={[
                      styles.searchField,
                      {
                        backgroundColor: colors.surfaceContainerLow,
                        borderColor: colors.outlineVariant,
                        borderRadius: radii.lg,
                      },
                    ]}
                  >
                    <AppIcon name="search" size={18} color={colors.onSurfaceVariant} />
                    <TextInput
                      value={memberSearch}
                      onChangeText={setMemberSearch}
                      placeholder="Search Pune members by name..."
                      placeholderTextColor={colors.onSurfaceVariant}
                      style={[
                        getTextStyle('body-md', fontsLoaded),
                        styles.searchInput,
                        { color: colors.onSurface },
                      ]}
                      testID="community-drawer-member-search"
                    />
                  </View>

                  {selectedMembers.length > 0 ? (
                    <View
                      style={[
                        styles.selectedBox,
                        {
                          backgroundColor: colors.surfaceContainerLow,
                          borderRadius: radii.lg,
                          borderColor: colors.outlineVariant,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          getTextStyle('label-sm', fontsLoaded),
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        Selected ({selectedMembers.length}) · tap role to grant admin access
                      </Text>
                      {selectedMembers.map((member) => (
                        <View key={member.userId} style={styles.memberRow}>
                          <Avatar name={member.displayName} uri={member.avatarUrl} size={36} />
                          <Text
                            numberOfLines={1}
                            style={[
                              getTextStyle('body-md', fontsLoaded),
                              styles.memberName,
                              { color: colors.onSurface },
                            ]}
                          >
                            {member.displayName}
                          </Text>
                          <FilterChip
                            label={member.makeAdmin ? 'Admin' : 'Member'}
                            selected={member.makeAdmin}
                            onPress={() => toggleAdminRole(member.userId)}
                          />
                          <IconButton
                            iconName="close"
                            size="compact"
                            accessibilityLabel={`Remove ${member.displayName}`}
                            surface="neutral"
                            onPress={() => toggleMember(member)}
                          />
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <View style={styles.peopleList}>
                    {peopleQuery.isLoading ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : searchResults.length === 0 ? (
                      <Text
                        style={[
                          getTextStyle('body-sm', fontsLoaded),
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        No matching verified members found.
                      </Text>
                    ) : (
                      searchResults.map((person) => {
                        const added = selectedIds.has(person.userId);
                        return (
                          <Pressable
                            key={person.userId}
                            onPress={() =>
                              toggleMember({
                                userId: person.userId,
                                displayName: person.displayName,
                                avatarUrl: person.avatarUrl,
                              })
                            }
                            style={[
                              styles.personResult,
                              {
                                borderBottomColor: colors.outlineVariant,
                              },
                            ]}
                            testID={`community-drawer-person-${person.userId}`}
                          >
                            <Avatar name={person.displayName} uri={person.avatarUrl} size={36} />
                            <View style={styles.personCopy}>
                              <Text
                                numberOfLines={1}
                                style={[
                                  getTextStyle('label-md', fontsLoaded),
                                  { color: colors.onSurface },
                                ]}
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
                            <FilterChip
                              label={added ? 'Added' : 'Add'}
                              selected={added}
                              onPress={() =>
                                toggleMember({
                                  userId: person.userId,
                                  displayName: person.displayName,
                                  avatarUrl: person.avatarUrl,
                                })
                              }
                            />
                          </Pressable>
                        );
                      })
                    )}
                  </View>
                </View>
              </ScrollView>

              <View
                style={[
                  styles.footerOuter,
                  {
                    borderTopColor: colors.outlineVariant,
                    backgroundColor: colors.surfaceContainerLowest,
                    paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 12) : 14,
                  },
                ]}
              >
                <View style={[styles.footer, styles.centeredContent]}>
                  <Button
                    label="Cancel"
                    variant="secondary"
                    compact
                    onPress={handleClose}
                    disabled={submitting}
                    style={styles.cancelBtn}
                    testID="community-drawer-cancel"
                  />
                  <Button
                    label="Create Group"
                    variant="primary"
                    compact
                    loading={submitting}
                    disabled={submitting || uploadingCover}
                    onPress={() => void submit()}
                    style={styles.submitBtn}
                    testID="community-drawer-submit"
                  />
                </View>
              </View>
            </KeyboardAvoidingView>
          </Animated.View>
        </View>
      </Modal>

      <ImageCropModal
        visible={cropCandidate !== null}
        sourceUri={cropCandidate?.uri ?? null}
        sourceWidth={cropCandidate?.width}
        sourceHeight={cropCandidate?.height}
        defaultAspect="1:1"
        circularPreview
        title="Crop group picture"
        onCancel={() => setCropCandidate(null)}
        onConfirm={(res) => {
          void handleCropConfirm(res);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  overlayRoot: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  panel: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  centeredContent: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  scrollBody: {
    padding: 16,
    gap: 16,
    paddingBottom: 24,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 60,
    height: 60,
  },
  avatarCopy: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  avatarButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  section: {
    gap: 8,
  },
  visibilityStack: {
    gap: 8,
  },
  visibilityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  visibilityCopy: {
    flex: 1,
    gap: 2,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  horizontalRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 12,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
  },
  selectedBox: {
    padding: 10,
    borderWidth: 1,
    gap: 8,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberName: {
    flex: 1,
    minWidth: 0,
  },
  peopleList: {
    gap: 2,
  },
  personResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  personCopy: {
    flex: 1,
    minWidth: 0,
  },
  footerOuter: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  cancelBtn: {
    flex: 0.85,
    minHeight: 48,
  },
  submitBtn: {
    flex: 1.25,
    minHeight: 48,
  },
});
