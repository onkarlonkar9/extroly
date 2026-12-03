import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Avatar,
  Button,
  EmptyState,
  SegmentedTabPills,
  SearchBar,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { BottomSheet } from '../../src/shared/components/BottomSheet';
import { ConfirmDialog } from '../../src/shared/components/ConfirmDialog';
import { IconButton } from '../../src/shared/components/IconButton';
import {
  connectionsApi,
  type ConnectionPersonSummary,
  type ConnectionRequestDto,
} from '../../src/features/connections/api/connectionsApi';
import {
  useAcceptConnectionRequestMutation,
  useConnectionRequestsQuery,
  useConnectionsQuery,
  useDeclineConnectionRequestMutation,
  useRemoveConnectionMutation,
  useWithdrawConnectionRequestMutation,
} from '../../src/features/connections/hooks/useConnections';
import { isApiClientError } from '../../src/shared/api/types';
import { useNetworkStore } from '../../src/shared/store/networkStore';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type ConnectionsTab = 'connections' | 'received' | 'sent';

export default function ConnectionsScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const offline = useNetworkStore((state) => state.isConnected === false);
  const [tab, setTab] = useState<ConnectionsTab>('connections');
  const [searchText, setSearchText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConnection, setSelectedConnection] = useState<ConnectionPersonSummary | null>(
    null,
  );
  const [removeConfirmVisible, setRemoveConfirmVisible] = useState(false);
  const connectionsQuery = useConnectionsQuery(searchQuery);
  const receivedQuery = useConnectionRequestsQuery('received');
  const sentQuery = useConnectionRequestsQuery('sent');
  const acceptMutation = useAcceptConnectionRequestMutation();
  const declineMutation = useDeclineConnectionRequestMutation();
  const withdrawMutation = useWithdrawConnectionRequestMutation();
  const removeMutation = useRemoveConnectionMutation();

  const connectionItems = useMemo(
    () => connectionsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [connectionsQuery.data],
  );
  const receivedItems = useMemo(
    () => receivedQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [receivedQuery.data],
  );
  const sentItems = useMemo(
    () => sentQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [sentQuery.data],
  );
  const receivedCountLabel = `${receivedItems.length}${receivedQuery.hasNextPage ? '+' : ''}`;
  const tabs = [
    { key: 'connections', label: 'Connections' },
    {
      key: 'received',
      label: `Received (${receivedCountLabel})`,
      accessibilityLabel: `Received, ${receivedCountLabel} pending requests`,
    },
    { key: 'sent', label: 'Sent' },
  ] as const;

  const openProfile = (
    person: ConnectionPersonSummary,
    source?: Pick<ConnectionRequestDto, 'sourceActivityId' | 'sourceCommunityId'>,
  ) => {
    router.push({
      pathname: '/people/[userId]',
      params: {
        userId: person.userId,
        ...(source?.sourceActivityId ? { sourceActivityId: source.sourceActivityId } : {}),
        ...(source?.sourceCommunityId ? { sourceCommunityId: source.sourceCommunityId } : {}),
      },
    });
  };

  const respond = async (request: ConnectionRequestDto, action: 'accept' | 'decline') => {
    try {
      if (action === 'accept') await acceptMutation.mutateAsync(request.requestId);
      else await declineMutation.mutateAsync(request.requestId);
      if (action === 'accept')
        showToast({ message: `You’re connected with ${request.requester.displayName}.` });
    } catch {
      showToast({ message: 'We couldn’t update this request. Please try again.' });
    }
  };

  const withdraw = async (request: ConnectionRequestDto) => {
    try {
      await withdrawMutation.mutateAsync(request.requestId);
      showToast({
        message: 'Request withdrawn.',
        actionLabel: 'Undo',
        onActionPress: () => {
          const source = request.sourceActivityId
            ? { sourceActivityId: request.sourceActivityId }
            : request.sourceCommunityId
              ? { sourceCommunityId: request.sourceCommunityId }
              : null;
          if (!source) return;
          void connectionsApi
            .createRequest({ recipientUserId: request.recipient.userId, ...source })
            .then(() => showToast({ message: 'Request sent again.' }))
            .catch((error: unknown) => {
              const message =
                isApiClientError(error) && error.code === 'NO_SHARED_CONTEXT'
                  ? 'You can reconnect after sharing a plan or community.'
                  : 'We couldn’t undo that yet. Please try again.';
              showToast({ message });
            });
        },
      });
    } catch {
      showToast({ message: 'We couldn’t withdraw this request. Please try again.' });
    }
  };

  const removeConnection = async () => {
    if (!selectedConnection) return;
    try {
      await removeMutation.mutateAsync(selectedConnection.userId);
      setRemoveConfirmVisible(false);
      setSelectedConnection(null);
      showToast({ message: 'Connection removed. Direct chat is now locked.' });
    } catch {
      showToast({ message: 'We couldn’t remove this connection. Please try again.' });
    }
  };

  const canLoadMore =
    tab === 'connections'
      ? connectionsQuery.hasNextPage
      : tab === 'received'
        ? receivedQuery.hasNextPage
        : sentQuery.hasNextPage;
  const loadingMore =
    tab === 'connections'
      ? connectionsQuery.isFetchingNextPage
      : tab === 'received'
        ? receivedQuery.isFetchingNextPage
        : sentQuery.isFetchingNextPage;
  const loadMore = () => {
    if (tab === 'connections') void connectionsQuery.fetchNextPage();
    else if (tab === 'received') void receivedQuery.fetchNextPage();
    else void sentQuery.fetchNextPage();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-PPL-02">
      <TopAppHeader variant="stickyBar" title="Connections" onBackPress={() => router.back()} />
      <View style={styles.headerContent}>
        <SegmentedTabPills
          items={tabs}
          selectedKey={tab}
          onSelect={setTab}
          testID="connections-tabs"
        />
        {tab === 'connections' ? (
          <SearchBar
            value={searchText}
            onChangeText={setSearchText}
            onDebouncedChange={setSearchQuery}
            debounceMs={250}
            placeholder="Search your connections"
            accessibilityLabel="Search your connections"
            testID="connections-search"
          />
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {tab === 'connections' ? (
          connectionsQuery.isPending && connectionItems.length === 0 ? (
            <SkeletonRows />
          ) : connectionsQuery.isError && connectionItems.length === 0 ? (
            <EmptyState
              title="Connections didn’t load"
              message="Check your connection and try again."
              iconName="groups"
              primaryActionLabel="Try again"
              onPrimaryAction={() => void connectionsQuery.refetch()}
              carded={false}
            />
          ) : connectionItems.length === 0 ? (
            <EmptyState
              title={searchQuery ? 'No matching connections' : 'Your circle starts with a plan'}
              message={
                searchQuery
                  ? 'Try another name.'
                  : 'Join a Pune activity to meet people who share your hobbies.'
              }
              iconName="groups"
              primaryActionLabel={searchQuery ? undefined : 'Explore plans'}
              onPrimaryAction={searchQuery ? undefined : () => router.push('/(tabs)/explore')}
              carded={false}
              testID="connections-empty"
            />
          ) : (
            <View style={styles.rows}>
              {connectionItems.map((person) => (
                <View
                  key={person.userId}
                  style={[
                    styles.personCard,
                    { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.xl },
                  ]}
                >
                  <Pressable
                    accessible
                    accessibilityRole="button"
                    accessibilityLabel={`View ${person.displayName} profile`}
                    onPress={() => openProfile(person)}
                    style={styles.personMain}
                  >
                    <Avatar name={person.displayName} uri={person.avatarUrl} size={48} />
                    <View style={styles.personCopy}>
                      <Text
                        style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
                        numberOfLines={1}
                      >
                        {person.displayName}
                      </Text>
                      <Text
                        style={[
                          getTextStyle('body-sm', fontsLoaded),
                          { color: colors.onSurfaceVariant },
                        ]}
                      >
                        {person.neighborhood?.name ? `${person.neighborhood.name} · ` : ''}Pune
                      </Text>
                      <Text
                        style={[getTextStyle('label-sm', fontsLoaded), { color: colors.secondary }]}
                      >
                        {person.mutualPlansCount} mutual{' '}
                        {person.mutualPlansCount === 1 ? 'plan' : 'plans'}
                        {person.latestSharedPlanTitle
                          ? ` · Met at ${person.latestSharedPlanTitle}`
                          : ''}
                      </Text>
                    </View>
                  </Pressable>
                  <View style={styles.personActions}>
                    <Button
                      label="Message"
                      iconName="chat_bubble"
                      compact
                      variant="secondary"
                      onPress={() =>
                        showToast({ message: 'Direct messaging is being connected next.' })
                      }
                      testID={`message-${person.userId}`}
                    />
                    <IconButton
                      iconName="more_vert"
                      accessibilityLabel={`Options for ${person.displayName}`}
                      surface="neutral"
                      onPress={() => setSelectedConnection(person)}
                    />
                  </View>
                </View>
              ))}
            </View>
          )
        ) : null}

        {tab === 'received' ? (
          receivedQuery.isPending && receivedItems.length === 0 ? (
            <SkeletonRows />
          ) : receivedQuery.isError && receivedItems.length === 0 ? (
            <EmptyState
              title="Requests didn’t load"
              message="Check your connection and try again."
              iconName="groups"
              primaryActionLabel="Try again"
              onPrimaryAction={() => void receivedQuery.refetch()}
              carded={false}
            />
          ) : receivedItems.length === 0 ? (
            <EmptyState
              title="No requests yet"
              message="Connection requests from people you’ve met will show up here."
              iconName="groups"
              carded={false}
              testID="received-empty"
            />
          ) : (
            <View style={styles.rows}>
              {receivedItems.map((request) => (
                <RequestCard
                  key={request.requestId}
                  request={request}
                  peer={request.requester}
                  fontsLoaded={fontsLoaded}
                  colors={colors}
                  radii={radii}
                  onPress={() => openProfile(request.requester, request)}
                  onAccept={() => void respond(request, 'accept')}
                  onDecline={() => void respond(request, 'decline')}
                  busy={acceptMutation.isPending || declineMutation.isPending || offline}
                  acceptLoading={acceptMutation.isPending}
                />
              ))}
            </View>
          )
        ) : null}

        {tab === 'sent' ? (
          sentQuery.isPending && sentItems.length === 0 ? (
            <SkeletonRows />
          ) : sentQuery.isError && sentItems.length === 0 ? (
            <EmptyState
              title="Requests didn’t load"
              message="Check your connection and try again."
              iconName="groups"
              primaryActionLabel="Try again"
              onPrimaryAction={() => void sentQuery.refetch()}
              carded={false}
            />
          ) : sentItems.length === 0 ? (
            <EmptyState
              title="No sent requests"
              message="When you connect with someone you’ve met, your pending requests will appear here."
              iconName="groups"
              carded={false}
              testID="sent-empty"
            />
          ) : (
            <View style={styles.rows}>
              {sentItems.map((request) => (
                <RequestCard
                  key={request.requestId}
                  request={request}
                  peer={request.recipient}
                  fontsLoaded={fontsLoaded}
                  colors={colors}
                  radii={radii}
                  onPress={() => openProfile(request.recipient, request)}
                  busy={withdrawMutation.isPending || offline}
                  actionLabel="Withdraw"
                  onAction={() => void withdraw(request)}
                />
              ))}
            </View>
          )
        ) : null}

        {canLoadMore ? (
          <Button
            label={loadingMore ? 'Loading…' : 'Load more'}
            variant="secondary"
            disabled={loadingMore}
            onPress={loadMore}
            fullWidth
            testID="connections-load-more"
          />
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={selectedConnection !== null}
        onClose={() => setSelectedConnection(null)}
        title="Connection options"
        testID="connection-options-sheet"
      >
        <Button
          label="Remove connection"
          variant="destructiveOutline"
          fullWidth
          onPress={() => setRemoveConfirmVisible(true)}
        />
      </BottomSheet>
      <ConfirmDialog
        visible={removeConfirmVisible}
        title="Remove connection?"
        message="This removes the connection for both people and locks your direct chat. Existing messages may remain visible."
        confirmLabel="Remove connection"
        destructive
        loading={removeMutation.isPending}
        onCancel={() => setRemoveConfirmVisible(false)}
        onConfirm={() => void removeConnection()}
        testID="remove-connection-dialog"
      />
    </View>
  );
}

function RequestCard({
  request,
  peer,
  fontsLoaded,
  colors,
  radii,
  onPress,
  onAccept,
  onDecline,
  onAction,
  busy = false,
  acceptLoading = false,
  actionLabel,
}: {
  request: ConnectionRequestDto;
  peer: ConnectionPersonSummary;
  fontsLoaded: boolean;
  colors: ReturnType<typeof useTheme>['colors'];
  radii: ReturnType<typeof useTheme>['radii'];
  onPress: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onAction?: () => void;
  busy?: boolean;
  acceptLoading?: boolean;
  actionLabel?: string;
}): React.JSX.Element {
  return (
    <View
      style={[
        styles.requestCard,
        { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.xl },
      ]}
    >
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={`View ${peer.displayName} profile`}
        onPress={onPress}
        style={styles.personMain}
      >
        <Avatar name={peer.displayName} uri={peer.avatarUrl} size={48} />
        <View style={styles.personCopy}>
          <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
            {peer.displayName}
          </Text>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {peer.neighborhood?.name ? `${peer.neighborhood.name} · ` : ''}Pune
          </Text>
        </View>
      </Pressable>
      {request.contextCaption ? (
        <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.secondary }]}>
          {request.contextCaption}
        </Text>
      ) : null}
      {request.introNote ? (
        <Text
          style={[
            styles.note,
            getTextStyle('body-sm', fontsLoaded),
            {
              color: colors.onSurfaceVariant,
              backgroundColor: colors.surfaceContainerLow,
              borderRadius: radii.lg,
            },
          ]}
        >
          “{request.introNote}”
        </Text>
      ) : null}
      {onAccept && onDecline ? (
        <View style={styles.requestActions}>
          <Button
            label="Decline"
            variant="secondary"
            disabled={busy}
            onPress={onDecline}
            style={styles.actionButton}
          />
          <Button
            label="Accept"
            loading={acceptLoading}
            disabled={busy}
            onPress={onAccept}
            style={styles.actionButton}
          />
        </View>
      ) : actionLabel && onAction ? (
        <Button label={actionLabel} variant="tertiary" compact disabled={busy} onPress={onAction} />
      ) : null}
    </View>
  );
}

function SkeletonRows(): React.JSX.Element {
  return <SkeletonLoader variant="listRow" count={3} accessibilityLabel="Loading connections" />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerContent: { paddingHorizontal: 16, paddingTop: 10, gap: 12 },
  listContent: { padding: 16, gap: 12 },
  rows: { gap: 10 },
  personCard: { padding: 12, gap: 10 },
  requestCard: { padding: 14, gap: 10 },
  personMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  personCopy: { flex: 1, gap: 3 },
  personActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  requestActions: { flexDirection: 'row', gap: 10 },
  actionButton: { flex: 1 },
  note: { padding: 10 },
});
