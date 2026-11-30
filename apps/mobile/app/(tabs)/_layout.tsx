import React from 'react';
import { Tabs, useRouter, type Href } from 'expo-router';
import { BottomTabBar, type CanonicalTabKey } from '../../src/shared/components/BottomTabBar';
import { useHomeTabPressStore } from '../../src/features/home/store/homeTabPress.store';
import { useInboxTabPressStore } from '../../src/features/messaging/store/inboxTabPress.store';
import {
  useConversationsQuery,
  sumUnreadConversations,
} from '../../src/features/messaging/hooks/useConversations';

const VALID_TAB_KEYS = new Set<CanonicalTabKey>([
  'index',
  'explore',
  'create-trigger',
  'inbox',
  'profile',
]);

const TAB_ROUTES: Record<Exclude<CanonicalTabKey, 'create-trigger'>, Href> = {
  index: '/(tabs)',
  explore: '/(tabs)/explore',
  inbox: '/(tabs)/inbox',
  profile: '/(tabs)/profile',
};

export default function TabsLayout(): React.JSX.Element {
  const router = useRouter();
  const conversationsQuery = useConversationsQuery('');
  const inboxUnreadCount = sumUnreadConversations(conversationsQuery.data?.pages);

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(tabBarProps) => {
        const currentRouteName = tabBarProps.state.routes[tabBarProps.state.index]?.name;
        const activeTab: CanonicalTabKey =
          currentRouteName && VALID_TAB_KEYS.has(currentRouteName as CanonicalTabKey)
            ? (currentRouteName as CanonicalTabKey)
            : 'index';

        return (
          <BottomTabBar
            activeTab={activeTab}
            inboxUnreadCount={inboxUnreadCount}
            onSelectTab={(key) => {
              if (key === 'index' && activeTab === 'index') {
                useHomeTabPressStore.getState().signalRetap();
                return;
              }
              if (key === 'inbox' && activeTab === 'inbox') {
                useInboxTabPressStore.getState().signalRetap();
                return;
              }
              if (key === 'create-trigger') {
                router.push('/activities/create/step-1');
                return;
              }
              router.navigate(TAB_ROUTES[key]);
            }}
          />
        );
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="create-trigger" options={{ title: 'Create' }} />
      <Tabs.Screen name="inbox" options={{ title: 'Inbox' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
