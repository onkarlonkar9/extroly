import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Avatar,
  EmptyState,
  OfflineStatusBanner,
  SearchBar,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { AppIcon } from '../../src/shared/components/AppIcon';
import { useConnectionsQuery } from '../../src/features/connections/hooks/useConnections';
import { useCreateDirectConversationMutation } from '../../src/features/messaging/hooks/useConversations';
import { isApiClientError } from '../../src/shared/api/types';
import type { ConnectionDto } from '../../src/features/connections/api/connectionsApi';
import { useNetworkStore } from '../../src/shared/store/networkStore';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

export default function NewDirectMessageScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const offline = useNetworkStore((state) => state.isConnected === false);
  const [searchText, setSearchText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const connectionsQuery = useConnectionsQuery(searchQuery);
  const createDirect = useCreateDirectConversationMutation();
  const connections = useMemo(() => {
    const items = connectionsQuery.data?.pages.flatMap((page) => page.items) ?? [];
    return [...new Map(items.map((item) => [item.userId, item])).values()];
  }, [connectionsQuery.data]);

  const startConversation = async (connection: ConnectionDto) => {
    if (offline || createDirect.isPending) return;
    try {
      const result = await createDirect.mutateAsync(connection.userId);
      router.replace({ pathname: '/chat/[threadId]', params: { threadId: result.conversationId } });
    } catch (error) {
      if (isApiClientError(error) && error.code === 'NOT_CONNECTED') {
        showToast({ message: 'Connect first to start a direct chat.' });
      } else {
        showToast({ message: 'We couldn’t start this chat. Please try again.' });
      }
    }
  };

  const empty = connectionsQuery.isPending ? (
    <View style={styles.skeletons}>
      <SkeletonLoader variant="card" count={4} accessibilityLabel="Loading connections" />
    </View>
  ) : connectionsQuery.isError && connections.length === 0 ? (
    <EmptyState
      title="Connections didn’t load"
      message={
        offline ? 'Reconnect to load your connections.' : 'Check your connection and try again.'
      }
      iconName="groups"
      primaryActionLabel="Try again"
      onPrimaryAction={() => void connectionsQuery.refetch()}
      carded={false}
      style={styles.empty}
    />
  ) : connections.length === 0 ? (
    <EmptyState
      title={searchQuery ? 'No connections found' : 'Connect through a plan first'}
      message={
        searchQuery
          ? 'Try a different name.'
          : 'Direct messages unlock after connecting through an activity.'
      }
      iconName="groups"
      primaryActionLabel={searchQuery ? undefined : 'Explore Pune plans'}
      onPrimaryAction={searchQuery ? undefined : () => router.navigate('/(tabs)/explore')}
      carded={false}
      style={styles.empty}
      testID="new-dm-empty"
    />
  ) : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-MSG-03">
      <TopAppHeader variant="stickyBar" title="New message" onBackPress={() => router.back()} />
      <OfflineStatusBanner
        visible={offline}
        message="You’re offline — saved connections are shown"
      />
      <View style={styles.intro}>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          Direct messages unlock after connecting through an activity.
        </Text>
      </View>
      <View style={styles.search}>
        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          onDebouncedChange={setSearchQuery}
          onSubmit={setSearchQuery}
          debounceMs={250}
          placeholder="Search connections"
          accessibilityLabel="Search accepted connections"
          testID="new-dm-search"
        />
      </View>
      <FlatList
        data={connections}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={[styles.listContent, connections.length === 0 && styles.emptyList]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <Pressable
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Message ${item.displayName}`}
            accessibilityState={{ disabled: offline || createDirect.isPending }}
            disabled={offline || createDirect.isPending}
            onPress={() => void startConversation(item)}
            style={({ pressed }) => [
              styles.connectionRow,
              {
                backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
                opacity: offline || createDirect.isPending ? 0.6 : 1,
              },
            ]}
          >
            <Avatar name={item.displayName} uri={item.avatarUrl} size={48} />
            <View style={styles.connectionCopy}>
              <Text
                numberOfLines={1}
                style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}
              >
                {item.displayName}
              </Text>
              {item.neighborhood ? (
                <Text
                  numberOfLines={1}
                  style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}
                >
                  {item.neighborhood.name} · {item.neighborhood.zone}
                </Text>
              ) : null}
            </View>
            <AppIcon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
          </Pressable>
        )}
        ListEmptyComponent={empty ?? undefined}
        onEndReached={() => {
          if (connectionsQuery.hasNextPage && !connectionsQuery.isFetchingNextPage) {
            void connectionsQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          connectionsQuery.isFetchingNextPage ? (
            <SkeletonLoader variant="card" count={1} />
          ) : undefined
        }
        testID="new-dm-connections"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  intro: { paddingHorizontal: 16, paddingTop: 18 },
  search: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 96 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  connectionRow: {
    minHeight: 76,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  connectionCopy: { flex: 1, minWidth: 0, gap: 3 },
  separator: { height: 10 },
  empty: { paddingHorizontal: 8 },
  skeletons: { width: '100%', paddingVertical: 8, gap: 10 },
});
