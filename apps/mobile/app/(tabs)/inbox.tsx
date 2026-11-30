import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ListRenderItem,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  EmptyState,
  IconButton,
  OfflineStatusBanner,
  SearchBar,
  SegmentedTabPills,
  SkeletonLoader,
  TopAppHeader,
} from '../../src/shared/components';
import { ThreadRow } from '../../src/features/messaging/components/ThreadRow';
import type { ConversationSummary } from '../../src/features/messaging/api/messagingApi';
import { useConversationsQuery } from '../../src/features/messaging/hooks/useConversations';
import { useInboxTabPressStore } from '../../src/features/messaging/store/inboxTabPress.store';
import { useNetworkStore } from '../../src/shared/store/networkStore';
import { getTextStyle, useTheme } from '../../src/shared/theme';

type InboxFilter = 'all' | 'activity_group' | 'direct';

export default function InboxTabScreen(): React.JSX.Element {
  const router = useRouter();
  const { colors, fontsLoaded } = useTheme();
  const offline = useNetworkStore((state) => state.isConnected === false);
  const pressCount = useInboxTabPressStore((state) => state.pressCount);
  const listRef = useRef<FlatList<ConversationSummary>>(null);
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const conversationsQuery = useConversationsQuery(searchQuery);

  const conversations = useMemo(() => {
    const items = conversationsQuery.data?.pages.flatMap((page) => page.items) ?? [];
    const unique = [...new Map(items.map((item) => [item.conversationId, item])).values()];
    return filter === 'all'
      ? unique
      : unique.filter((item) => item.type === (filter === 'direct' ? 'DIRECT' : 'ACTIVITY_GROUP'));
  }, [conversationsQuery.data, filter]);

  const allCount = conversationsQuery.data?.pages.flatMap((page) => page.items).length ?? 0;
  const hasMore = conversationsQuery.hasNextPage;
  const filters = [
    { key: 'all', label: `All (${allCount}${hasMore ? '+' : ''})` },
    { key: 'activity_group', label: 'Plan Groups' },
    { key: 'direct', label: 'Direct' },
  ] as const;

  useEffect(() => {
    if (pressCount > 0) listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [pressCount]);

  const openConversation = (conversation: ConversationSummary) => {
    router.push({
      pathname: '/chat/[threadId]',
      params: { threadId: conversation.conversationId },
    });
  };

  const renderItem: ListRenderItem<ConversationSummary> = ({ item }) => (
    <ThreadRow conversation={item} onPress={() => openConversation(item)} />
  );

  const emptyContent = conversationsQuery.isPending ? (
    <View style={styles.skeletons}>
      <SkeletonLoader variant="card" count={4} accessibilityLabel="Loading conversations" />
    </View>
  ) : conversationsQuery.isError && conversations.length === 0 ? (
    <EmptyState
      title="Inbox didn’t load"
      message={
        offline
          ? 'Reconnect to refresh your conversations.'
          : 'Check your connection and try again.'
      }
      iconName="chat_bubble"
      primaryActionLabel="Try again"
      onPrimaryAction={() => void conversationsQuery.refetch()}
      carded={false}
      style={styles.empty}
    />
  ) : searchQuery ? (
    <EmptyState
      title="No matches"
      message="Try another name or plan title. Your selected filter will stay in place."
      iconName="search"
      carded={false}
      style={styles.empty}
    />
  ) : conversationsQuery.data?.pages.flatMap((page) => page.items).length ? (
    <EmptyState
      title={filter === 'direct' ? 'No direct chats yet' : 'No plan group chats yet'}
      message={
        filter === 'direct'
          ? 'Message one of your connections.'
          : 'Join a plan to meet its group here.'
      }
      iconName={filter === 'direct' ? 'chat_bubble' : 'groups'}
      primaryActionLabel={filter === 'direct' ? 'New message' : undefined}
      onPrimaryAction={filter === 'direct' ? () => router.push('/chat/new') : undefined}
      carded={false}
      style={styles.empty}
    />
  ) : (
    <EmptyState
      title="Your plans and friends appear here"
      message="Join a Pune plan or connect with people to start a conversation."
      iconName="chat_bubble"
      primaryActionLabel="Explore Pune plans"
      onPrimaryAction={() => router.navigate('/(tabs)/explore')}
      carded={false}
      style={styles.empty}
      testID="inbox-empty"
    />
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-MSG-01">
      <TopAppHeader
        variant="stickyBar"
        title="Inbox"
        rightSlot={
          <IconButton
            iconName="edit"
            accessibilityLabel="Compose direct message"
            surface="neutral"
            onPress={() => router.push('/chat/new')}
            testID="inbox-compose"
          />
        }
      />
      <OfflineStatusBanner
        visible={offline}
        message="You’re offline — showing saved conversations"
      />
      <View style={styles.controls}>
        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          onDebouncedChange={setSearchQuery}
          onSubmit={setSearchQuery}
          debounceMs={250}
          placeholder="Search conversations"
          accessibilityLabel="Search conversations"
          testID="inbox-search"
        />
        <SegmentedTabPills
          items={filters}
          selectedKey={filter}
          onSelect={setFilter}
          testID="inbox-filters"
        />
      </View>

      {conversationsQuery.isError && conversations.length > 0 ? (
        <Text
          accessibilityRole="alert"
          style={[
            getTextStyle('label-sm', fontsLoaded),
            styles.staleMessage,
            { color: colors.onSurfaceVariant },
          ]}
        >
          Showing saved conversations. Refresh when you’re back online.
        </Text>
      ) : null}

      <FlatList
        ref={listRef}
        data={conversations}
        renderItem={renderItem}
        keyExtractor={(item) => item.conversationId}
        contentContainerStyle={[
          styles.listContent,
          conversations.length === 0 && styles.listContentEmpty,
        ]}
        ItemSeparatorComponent={ConversationSeparator}
        ListEmptyComponent={emptyContent ?? undefined}
        onEndReached={() => {
          if (conversationsQuery.hasNextPage && !conversationsQuery.isFetchingNextPage) {
            void conversationsQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={conversationsQuery.isRefetching && !conversationsQuery.isFetchingNextPage}
            onRefresh={() => void conversationsQuery.refetch()}
            tintColor={colors.primary}
          />
        }
        ListFooterComponent={
          conversationsQuery.isFetchingNextPage ? (
            <SkeletonLoader variant="card" count={1} />
          ) : undefined
        }
        testID="inbox-thread-list"
      />
    </View>
  );
}

function ConversationSeparator(): React.JSX.Element {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  controls: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 12 },
  listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 96 },
  listContentEmpty: { flexGrow: 1, justifyContent: 'center' },
  separator: { height: 10 },
  empty: { paddingHorizontal: 8 },
  skeletons: { width: '100%', paddingVertical: 8, gap: 10 },
  staleMessage: { paddingHorizontal: 16, paddingBottom: 4 },
});
