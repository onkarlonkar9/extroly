import React from 'react';
import { Dimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../../shared/theme';
import { CommunityCard } from '../../../shared/components/CommunityCard';
import { CommunityCreateDrawer } from '../components/CommunityCreateDrawer';
import { CommunitiesDirectoryView } from '../components/CommunitiesDirectoryView';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
    navigate: mockNavigate,
  }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('../../home/hooks/useHomeFeed', () => ({
  useHomeFeed: () => ({
    data: {
      categories: [
        { id: 'cat-1', slug: 'cafes', name: 'Cafes & Food', iconName: 'local_cafe' },
      ],
    },
  }),
}));

jest.mock('../../auth/hooks/useAuthMutations', () => ({
  useNeighborhoodsQuery: () => ({
    data: [{ id: 'hood-1', name: 'Kothrud', zone: 'WEST' }],
  }),
}));

const mockCreateCommunity = jest.fn(async (_input?: unknown) => ({
  id: 'com-created-1',
  name: 'Sunday Sketchbook',
}));

const mockAddMembers = jest.fn(async (_communityId?: string, _input?: unknown) => ({
  addedUserIds: ['user-2'],
  memberCount: 2,
}));

jest.mock('../../social/hooks/usePhase23', () => ({
  useCreateCommunityMutation: () => ({
    mutateAsync: mockCreateCommunity,
    isPending: false,
  }),
  usePeopleDirectoryQuery: () => ({
    isLoading: false,
    data: {
      items: [
        { userId: 'user-2', displayName: 'Aarav Kulkarni', avatarUrl: null, neighborhoodName: 'Baner' },
      ],
    },
  }),
}));

jest.mock('../api/communityManagementApi', () => ({
  communityManagementApi: {
    addMembers: (communityId: string, input: unknown) => mockAddMembers(communityId, input),
    activityGroups: jest.fn(async () => []),
    myInvitations: jest.fn(async () => []),
    myRequests: jest.fn(async () => ({ outgoing: [], incoming: [] })),
  },
}));

jest.mock('../hooks/useCommunities', () => ({
  communityQueryKeys: { root: ['communities'] },
  useCommunitiesQuery: () => ({
    isLoading: false,
    isError: false,
    isRefetching: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    refetch: jest.fn(),
    fetchNextPage: jest.fn(),
    data: {
      pages: [
        {
          items: [
            {
              id: 'c-1',
              slug: 'pune-runs',
              name: 'Pune Dawn Runners',
              description: 'Morning joggers around Baner',
              categorySlug: 'sports',
              categoryName: 'Sports',
              categoryIconName: 'directions_run',
              neighborhoodName: 'Baner',
              coverUrl: 'cover_sports',
              memberCount: 10,
              maxMembers: 10,
              isFull: true,
              visibility: 'PUBLIC',
              hostName: 'Meera',
              isJoined: false,
            },
          ],
        },
      ],
    },
  }),
  useToggleCommunityMembershipMutation: () => ({
    isPending: false,
    variables: undefined,
    mutate: jest.fn(),
  }),
}));

jest.mock('../hooks/useCommunityManagement', () => ({
  communityManagementQueryKeys: {
    activityGroups: ['communities', 'activity-groups'],
    myInvitations: ['communities', 'invitations', 'mine'],
    myRequests: ['communities', 'requests', 'mine'],
  },
  useActivityGroupsQuery: () => ({ isLoading: false, isError: false, data: [], refetch: jest.fn() }),
  useMyCommunityInvitesQuery: () => ({ isLoading: false, isError: false, data: [], refetch: jest.fn() }),
  useMyCommunityRequestsQuery: () => ({
    isLoading: false,
    isError: false,
    data: { outgoing: [], incoming: [] },
    refetch: jest.fn(),
  }),
  useRespondCommunityInviteMutation: () => ({ isPending: false, mutateAsync: jest.fn() }),
}));

jest.mock('../../activities/hooks/useActivityInvitations', () => ({
  useMyActivityInvitationsQuery: () => ({ isLoading: false, data: [], refetch: jest.fn() }),
  useRespondActivityInvitationMutation: () => ({ isPending: false, mutateAsync: jest.fn() }),
}));

function TestHost({ children }: { children: React.ReactNode }): React.JSX.Element {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return (
    <QueryClientProvider client={client}>
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 44, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeProvider fontsLoaded>{children}</ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

describe('Community management & discovery UI', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('displays Group Full state and privacy indicator on full CommunityCard', async () => {
    const onJoinPress = jest.fn();
    await render(
      <TestHost>
        <CommunityCard
          community={{
            id: 'c-full',
            slug: 'close-circle',
            name: 'Close Circle',
            description: 'Small curated circle',
            categorySlug: 'cafes',
            categoryName: 'Cafes',
            categoryIconName: 'local_cafe',
            neighborhoodName: 'Koregaon Park',
            coverUrl: 'cover_cafes',
            memberCount: 5,
            maxMembers: 5,
            isFull: true,
            visibility: 'CLOSE_FRIENDS',
            hostName: 'Ananya',
            isJoined: false,
          }}
          onPress={jest.fn()}
          onJoinPress={onJoinPress}
          testID="card-full"
        />
      </TestHost>,
    );

    expect(screen.getByText('Close Friends')).toBeTruthy();
    expect(screen.getByText('5/5 members · Host: Ananya')).toBeTruthy();
    expect(screen.getAllByText('Group Full').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('card-full')).toHaveStyle({ width: 344 });

    await fireEvent.press(screen.getByTestId('card-full-join'));
    expect(onJoinPress).not.toHaveBeenCalled();
  });

  it('creates a Close Friends group with selected members and admin permission from the full-screen drawer', async () => {
    jest.useFakeTimers();
    const onCreated = jest.fn();
    const onClose = jest.fn();

    await render(
      <TestHost>
        <CommunityCreateDrawer visible onClose={onClose} onCreated={onCreated} />
      </TestHost>,
    );

    expect(screen.getByTestId('community-create-panel')).toHaveStyle({
      width: Dimensions.get('window').width,
    });

    await fireEvent.changeText(screen.getByTestId('community-drawer-name'), 'Sunday Sketchbook');
    await fireEvent.changeText(
      screen.getByTestId('community-drawer-description'),
      'Weekly cafe sketching sessions in Pune for close friends.',
    );
    await fireEvent.press(screen.getByTestId('community-drawer-visibility-CLOSE_FRIENDS'));
    await fireEvent.press(screen.getByTestId('community-drawer-person-user-2'));
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    await fireEvent.press(screen.getByTestId('community-drawer-submit'));

    await waitFor(() => expect(mockCreateCommunity).toHaveBeenCalledTimes(1));
    expect(mockCreateCommunity).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Sunday Sketchbook',
        visibility: 'CLOSE_FRIENDS',
        joinPolicy: 'APPROVAL_REQUIRED',
      }),
    );
    expect(mockAddMembers).toHaveBeenCalledWith('com-created-1', {
      userIds: ['user-2'],
      role: 'MEMBER',
    });
    expect(onCreated).toHaveBeenCalledWith('com-created-1');
  });

  it('renders discovery scopes and floating + button opening the right-side creation drawer', async () => {
    await render(
      <TestHost>
        <CommunitiesDirectoryView asTab />
      </TestHost>,
    );

    expect(screen.getByTestId('communities-scope-my')).toBeTruthy();
    expect(screen.getByTestId('communities-scope-public')).toBeTruthy();
    expect(screen.getByTestId('communities-scope-private')).toBeTruthy();
    expect(screen.getByTestId('communities-scope-close_friends')).toBeTruthy();
    expect(screen.getByTestId('communities-scope-activity_groups')).toBeTruthy();
    expect(screen.getByTestId('communities-scope-invitations')).toBeTruthy();
    expect(screen.getByTestId('communities-scope-pending_requests')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('communities-create-button'));
    expect(screen.getByTestId('community-create-drawer')).toBeTruthy();
  });
});
