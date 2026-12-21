import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { useCommunityMembersQuery } from '../hooks/useCommunities';
import { useAddCommunityMembersMutation } from '../hooks/useCommunityManagement';
import { usePeopleDirectoryQuery } from '../../social/hooks/usePhase23';
import { AppIcon, Avatar, BottomSheet, Button } from '../../../shared/components';
import { isApiClientError } from '../../../shared/api/types';
import { useToastStore } from '../../../shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface CommunityAddMembersSheetProps {
  visible: boolean;
  communityId: string;
  communityName: string;
  isFull?: boolean;
  onClose: () => void;
}

export function CommunityAddMembersSheet({
  visible,
  communityId,
  communityName,
  isFull = false,
  onClose,
}: CommunityAddMembersSheetProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [addingUserId, setAddingUserId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const membersQuery = useCommunityMembersQuery(communityId, visible);
  const peopleQuery = usePeopleDirectoryQuery({
    q: debounced || undefined,
    mode: debounced ? 'directory' : 'suggested',
  });
  const addMutation = useAddCommunityMembersMutation(communityId);

  const existingIds = useMemo(() => {
    const items = membersQuery.data?.pages.flatMap((page) => page.items) ?? [];
    return new Set(items.map((member) => member.userId));
  }, [membersQuery.data]);

  const candidates = useMemo(
    () =>
      (peopleQuery.data?.items ?? [])
        .filter((person) => !existingIds.has(person.userId))
        .slice(0, 10),
    [existingIds, peopleQuery.data?.items],
  );

  const handleAdd = async (userId: string, displayName: string) => {
    setAddingUserId(userId);
    try {
      await addMutation.mutateAsync({ userIds: [userId], role: 'MEMBER' });
      showToast({ message: `Added ${displayName} to ${communityName}.` });
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not add this member (group may be full).',
      });
    } finally {
      setAddingUserId(null);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      title={`Add members to ${communityName}`}
      onClose={onClose}
      testID="community-add-members-sheet"
    >
      <View style={styles.stack}>
        {isFull ? (
          <View
            style={[
              styles.fullBanner,
              { backgroundColor: colors.warningContainer, borderRadius: radii.lg },
            ]}
          >
            <AppIcon name="group" size={18} color={colors.onWarningContainer} />
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onWarningContainer, flex: 1 }]}>
              This group is full. Remove a member or increase max capacity in Settings first.
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              borderRadius: radii.lg,
            },
          ]}
        >
          <AppIcon name="search" size={18} color={colors.onSurfaceVariant} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search verified members..."
            placeholderTextColor={colors.onSurfaceVariant}
            style={[getTextStyle('body-md', fontsLoaded), styles.searchInput, { color: colors.onSurface }]}
            testID="community-add-members-search"
          />
        </View>

        {peopleQuery.isLoading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : candidates.length === 0 ? (
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            No additional verified members match your search.
          </Text>
        ) : (
          candidates.map((person) => (
            <View
              key={person.userId}
              style={[styles.row, { borderBottomColor: colors.outlineVariant }]}
            >
              <Avatar name={person.displayName} uri={person.avatarUrl} size={36} />
              <View style={styles.copy}>
                <Text
                  numberOfLines={1}
                  style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}
                >
                  {person.displayName}
                </Text>
                {person.neighborhoodName ? (
                  <Text
                    numberOfLines={1}
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {person.neighborhoodName}
                  </Text>
                ) : null}
              </View>
              <Button
                label="Add"
                compact
                variant="secondary"
                disabled={isFull || addMutation.isPending}
                loading={addingUserId === person.userId && addMutation.isPending}
                onPress={() => void handleAdd(person.userId, person.displayName)}
                testID={`community-add-member-${person.userId}`}
              />
            </View>
          ))
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12, paddingBottom: 16 },
  fullBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 42,
    borderWidth: 1,
  },
  searchInput: { flex: 1, paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  copy: { flex: 1 },
});
