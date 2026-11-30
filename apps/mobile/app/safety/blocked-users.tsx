import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Text, View, StyleSheet } from 'react-native';
import { Avatar } from '../../src/shared/components/Avatar';
import { Button } from '../../src/shared/components/Button';
import { ConfirmDialog } from '../../src/shared/components/ConfirmDialog';
import { EmptyState } from '../../src/shared/components/EmptyState';
import {
  SafetyCard,
  SafetyScreenFrame,
} from '../../src/features/safety/components/SafetyScreenFrame';
import { useBlockedUsersQuery } from '../../src/features/safety/hooks/useSafetyQueries';
import { useUnblockUserMutation } from '../../src/features/safety/hooks/useSafetyMutations';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import type { BlockedUserItem } from '../../src/features/safety/api/safetyApi';

export default function BlockedUsersScreen(): React.JSX.Element {
  const query = useBlockedUsersQuery();
  const unblock = useUnblockUserMutation();
  const { colors, fontsLoaded } = useTheme();
  const [selected, setSelected] = useState<BlockedUserItem | null>(null);
  const people = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const confirmUnblock = async () => {
    if (!selected) return;
    try {
      await unblock.mutateAsync(selected.userId);
      setSelected(null);
    } catch {
      // Keep the confirmation target selected so the person can retry.
    }
  };

  return (
    <SafetyScreenFrame title="Blocked users">
      {query.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading blocked users" color={colors.primary} />
      ) : null}
      {query.isError && people.length === 0 ? (
        <EmptyState
          title="Couldn’t load blocked users"
          message="Check your connection and try again."
          iconName="wifi_off"
          primaryActionLabel="Retry"
          onPrimaryAction={() => void query.refetch()}
        />
      ) : null}
      {!query.isPending && !query.isError && people.length === 0 ? (
        <EmptyState
          title="No blocked users"
          message="People you block will appear here."
          iconName="block"
        />
      ) : null}
      {people.map((person) => (
        <SafetyCard key={person.userId}>
          <View style={styles.personRow}>
            <Avatar name={person.displayName || person.avatarInitials || 'Member'} size={48} />
            <View style={styles.personCopy}>
              <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                {person.displayName || 'Member'}
              </Text>
              <Text
                style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
              >
                Blocked {new Date(person.blockedAt).toLocaleDateString()}
              </Text>
            </View>
            <Button
              label="Unblock"
              variant="secondary"
              compact
              onPress={() => setSelected(person)}
            />
          </View>
        </SafetyCard>
      ))}
      {query.hasNextPage ? (
        <Button
          label="Load more"
          variant="secondary"
          loading={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
        />
      ) : null}
      {unblock.isError ? (
        <Text
          accessibilityRole="alert"
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
        >
          We couldn’t unblock this person. Please try again.
        </Text>
      ) : null}
      <ConfirmDialog
        visible={selected !== null}
        title={`Unblock ${selected?.displayName ?? 'this person'}?`}
        message="Unblocking does not restore a connection that was removed when you blocked them. You can send a new connection request later."
        confirmLabel="Unblock"
        onConfirm={() => void confirmUnblock()}
        onCancel={() => setSelected(null)}
        loading={unblock.isPending}
      />
    </SafetyScreenFrame>
  );
}

const styles = StyleSheet.create({
  personRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  personCopy: { flex: 1, gap: 2 },
});
