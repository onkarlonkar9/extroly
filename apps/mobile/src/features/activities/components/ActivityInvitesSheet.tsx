import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  useCreateActivityInviteLinkMutation,
  useHostActivityInvitationsQuery,
  useInviteOrAddActivityMembersMutation,
  useRevokeActivityInviteLinkMutation,
} from '../hooks/useActivityInvitations';
import { usePeopleDirectoryQuery } from '../../social/hooks/usePhase23';
import {
  AppIcon,
  Avatar,
  BottomSheet,
  Button,
  FilterChip,
  IconButton,
  PillBadge,
  TextInputField,
} from '../../../shared/components';
import { isApiClientError } from '../../../shared/api/types';
import { useToastStore } from '../../../shared/store/toastStore';
import { getTextStyle, useTheme } from '../../../shared/theme';

export interface ActivityInvitesSheetProps {
  visible: boolean;
  activityId: string;
  activityTitle: string;
  existingMemberIds?: string[];
  onClose: () => void;
}

export function ActivityInvitesSheet({
  visible,
  activityId,
  activityTitle,
  existingMemberIds = [],
  onClose,
}: ActivityInvitesSheetProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);

  const [tab, setTab] = useState<'members' | 'links'>('members');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inviteNote, setInviteNote] = useState('');
  const [linkAccessMode, setLinkAccessMode] = useState<'DIRECT_JOIN' | 'APPROVAL_REQUIRED'>(
    'DIRECT_JOIN',
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const peopleQuery = usePeopleDirectoryQuery({
    q: debounced || undefined,
    mode: debounced ? 'directory' : 'suggested',
  });
  const hostInvitationsQuery = useHostActivityInvitationsQuery(activityId, visible);
  const inviteOrAddMutation = useInviteOrAddActivityMembersMutation(activityId);
  const createLinkMutation = useCreateActivityInviteLinkMutation(activityId);
  const revokeLinkMutation = useRevokeActivityInviteLinkMutation(activityId);

  const memberSet = useMemo(() => new Set(existingMemberIds), [existingMemberIds]);
  const candidates = useMemo(
    () =>
      (peopleQuery.data?.items ?? [])
        .filter((person) => !memberSet.has(person.userId))
        .slice(0, 8),
    [memberSet, peopleQuery.data?.items],
  );

  const toggleUser = (userId: string) => {
    setSelectedIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  };

  const runMemberAction = async (mode: 'INVITE' | 'ADD_DIRECTLY') => {
    if (selectedIds.length === 0) {
      showToast({ message: 'Select at least one person first.' });
      return;
    }
    try {
      const res = await inviteOrAddMutation.mutateAsync({
        userIds: selectedIds,
        mode,
        ...(inviteNote.trim() ? { message: inviteNote.trim() } : {}),
      });
      setSelectedIds([]);
      setInviteNote('');
      showToast({
        message:
          res.mode === 'ADD_DIRECTLY'
            ? `Added ${res.affectedUserIds.length} member${res.affectedUserIds.length === 1 ? '' : 's'} to plan & group chat.`
            : `Sent ${res.affectedUserIds.length} invitation${res.affectedUserIds.length === 1 ? '' : 's'}.`,
      });
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not update activity invitations right now.',
      });
    }
  };

  const handleCreateLink = async () => {
    try {
      const link = await createLinkMutation.mutateAsync({
        accessMode: linkAccessMode,
        maxUses: 10,
        expiresInHours: 168,
      });
      await Share.share({
        message: `You’re invited to "${activityTitle}" on Extroly! Use code ${link.code} or link ${link.shareUrl}`,
      });
    } catch (error) {
      showToast({
        message: isApiClientError(error)
          ? error.message
          : 'Could not create invite link right now.',
      });
    }
  };

  const invitations = hostInvitationsQuery.data?.invitations ?? [];
  const links = hostInvitationsQuery.data?.links ?? [];

  return (
    <BottomSheet
      visible={visible}
      title="Invite & add members"
      onClose={onClose}
      testID="activity-invites-sheet"
    >
      <View style={styles.stack}>
        <View style={styles.tabRow}>
          <FilterChip
            label="People & Add"
            iconName="person_add"
            selected={tab === 'members'}
            onPress={() => setTab('members')}
          />
          <FilterChip
            label={`Invite Links (${links.length})`}
            iconName="link"
            selected={tab === 'links'}
            onPress={() => setTab('links')}
          />
        </View>

        {tab === 'members' ? (
          <>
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
                value={search}
                onChangeText={setSearch}
                placeholder="Search verified friends or Pune members..."
                placeholderTextColor={colors.onSurfaceVariant}
                style={[
                  getTextStyle('body-md', fontsLoaded),
                  styles.searchInput,
                  { color: colors.onSurface },
                ]}
                testID="activity-invites-search"
              />
            </View>

            {peopleQuery.isLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : candidates.length === 0 ? (
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                No eligible members found for this search.
              </Text>
            ) : (
              candidates.map((person) => {
                const selected = selectedIds.includes(person.userId);
                return (
                  <Pressable
                    key={person.userId}
                    onPress={() => toggleUser(person.userId)}
                    style={[styles.personRow, { borderBottomColor: colors.outlineVariant }]}
                    testID={`activity-invite-candidate-${person.userId}`}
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
                    <FilterChip
                      label={selected ? 'Selected' : 'Select'}
                      selected={selected}
                      onPress={() => toggleUser(person.userId)}
                    />
                  </Pressable>
                );
              })
            )}

            <TextInputField
              label="Optional invite note"
              placeholder="Join us for this session!"
              value={inviteNote}
              onChangeText={setInviteNote}
              maxLength={240}
            />

            <View style={styles.actionRow}>
              <Button
                label={`Send invite (${selectedIds.length})`}
                variant="secondary"
                compact
                disabled={selectedIds.length === 0 || inviteOrAddMutation.isPending}
                loading={inviteOrAddMutation.isPending}
                onPress={() => void runMemberAction('INVITE')}
                style={styles.flexOne}
                testID="activity-invite-send-btn"
              />
              <Button
                label={`Add directly (${selectedIds.length})`}
                compact
                disabled={selectedIds.length === 0 || inviteOrAddMutation.isPending}
                loading={inviteOrAddMutation.isPending}
                onPress={() => void runMemberAction('ADD_DIRECTLY')}
                style={styles.flexOne}
                testID="activity-add-directly-btn"
              />
            </View>

            {invitations.length > 0 ? (
              <View style={styles.sentBox}>
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  Sent invitations ({invitations.length})
                </Text>
                {invitations.slice(0, 6).map((inv) => (
                  <View key={inv.id} style={styles.sentRow}>
                    <Text
                      numberOfLines={1}
                      style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurface, flex: 1 }]}
                    >
                      {inv.inviteeName ?? 'Invited user'}
                    </Text>
                    <PillBadge
                      label={inv.status}
                      tone={
                        inv.status === 'ACCEPTED'
                          ? 'success'
                          : inv.status === 'DECLINED'
                            ? 'neutral'
                            : 'warning'
                      }
                    />
                  </View>
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
              Configure invite link access
            </Text>
            <View style={styles.tabRow}>
              <FilterChip
                label="Direct join with link"
                selected={linkAccessMode === 'DIRECT_JOIN'}
                onPress={() => setLinkAccessMode('DIRECT_JOIN')}
              />
              <FilterChip
                label="Requires host approval"
                selected={linkAccessMode === 'APPROVAL_REQUIRED'}
                onPress={() => setLinkAccessMode('APPROVAL_REQUIRED')}
              />
            </View>
            <Button
              label="Create & share invite link"
              iconName="share"
              fullWidth
              loading={createLinkMutation.isPending}
              onPress={() => void handleCreateLink()}
              testID="activity-create-link-btn"
            />
            {links.map((link) => (
              <View
                key={link.id}
                style={[
                  styles.linkCard,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <View style={styles.personCopy}>
                  <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                    Code: {link.code}
                  </Text>
                  <Text
                    style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                  >
                    {link.accessMode === 'DIRECT_JOIN' ? 'Direct join' : 'Host approval required'} ·{' '}
                    {link.usedCount}/{link.maxUses} used
                  </Text>
                </View>
                <IconButton
                  iconName="share"
                  accessibilityLabel="Share invite link"
                  size="compact"
                  surface="neutral"
                  onPress={() =>
                    void Share.share({
                      message: `Join "${activityTitle}" on Extroly: ${link.shareUrl}`,
                    })
                  }
                />
                <IconButton
                  iconName="delete"
                  accessibilityLabel="Revoke invite link"
                  size="compact"
                  surface="neutral"
                  onPress={() => void revokeLinkMutation.mutateAsync(link.id)}
                />
              </View>
            ))}
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12, paddingBottom: 16 },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  actionRow: { flexDirection: 'row', gap: 8 },
  flexOne: { flex: 1 },
  sentBox: { gap: 6, paddingTop: 4 },
  sentRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
  },
});
