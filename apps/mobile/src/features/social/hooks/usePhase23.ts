import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CheckInActivityInput,
  CommunityMemberRole,
  CreateActivityReviewInput,
  CreateCommunityCommentInput,
  CreateCommunityInput,
  CreateCommunityPostInput,
  CreateExperienceBookingInput,
  CreateExperienceSessionInput,
  CreateFriendInviteInput,
  CreateGroupKudosInput,
  CreateSavedCollectionInput,
  CreateSpontaneousInput,
  PuneZone,
  RequestBookingRefundInput,
  SubmitVerificationInput,
  UpdateCommunityInput,
  UpsertPayoutAccountInput,
} from '@extroly/contracts';
import { phase23Api } from '../api/phase23Api';

export function useSpontaneousFeedQuery(filters?: { neighborhoodId?: string; moodTag?: string }) {
  return useQuery({
    queryKey: ['spontaneous', 'live', filters],
    queryFn: () => phase23Api.listSpontaneous(filters),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

export function useActivateSpontaneousMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSpontaneousInput) => phase23Api.activateSpontaneous(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['spontaneous'] });
      void qc.invalidateQueries({ queryKey: ['discovery', 'map-spontaneous'] });
    },
  });
}

export function useDeactivateSpontaneousMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => phase23Api.deactivateSpontaneous(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['spontaneous'] });
      void qc.invalidateQueries({ queryKey: ['discovery', 'map-spontaneous'] });
    },
  });
}

export function useConnectSpontaneousMutation() {
  return useMutation({
    mutationFn: (availabilityId: string) => phase23Api.connectSpontaneous(availabilityId),
  });
}

export function usePeopleDirectoryQuery(params: {
  q?: string;
  neighborhoodId?: string;
  zone?: PuneZone;
  verifiedOnly?: boolean;
  mutualOnly?: boolean;
  minSharedInterests?: number;
  mode?: 'directory' | 'suggested' | 'nearby';
}) {
  return useQuery({
    queryKey: ['discovery', 'people', params],
    queryFn: () => phase23Api.searchPeople(params),
    staleTime: 30_000,
  });
}

export function useMyInvitesQuery() {
  return useQuery({
    queryKey: ['invites', 'mine'],
    queryFn: () => phase23Api.listMyInvites(),
    staleTime: 30_000,
  });
}

export function useCreateInviteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFriendInviteInput) => phase23Api.createInvite(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invites'] }),
  });
}

export function useInviteDetailQuery(code: string) {
  return useQuery({
    queryKey: ['invites', 'detail', code],
    queryFn: () => phase23Api.getInviteByCode(code),
    enabled: code.trim().length > 0,
  });
}

export function useRedeemInviteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => phase23Api.redeemInvite(code),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['connections'] }),
  });
}

export function useCheckInPassQuery(activityId: string) {
  return useQuery({
    queryKey: ['activities', activityId, 'check-in'],
    queryFn: () => phase23Api.getCheckInPass(activityId),
    enabled: Boolean(activityId),
  });
}

export function useCheckInMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckInActivityInput) => phase23Api.checkInActivity(activityId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['activities', activityId] }),
  });
}

export function useCollectionsQuery() {
  return useQuery({
    queryKey: ['collections'],
    queryFn: () => phase23Api.listCollections(),
  });
}

export function useCreateCollectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSavedCollectionInput) => phase23Api.createCollection(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collections'] }),
  });
}

export function useCollectionActivitiesQuery(collectionId: string | null) {
  return useQuery({
    queryKey: ['collections', collectionId, 'activities'],
    queryFn: () => phase23Api.listCollectionItems(collectionId ?? ''),
    enabled: Boolean(collectionId),
  });
}

export function useDeleteCollectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => phase23Api.deleteCollection(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collections'] }),
  });
}

export function useRemoveCollectionItemMutation(collectionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (activityId: string) => phase23Api.removeCollectionItem(collectionId, activityId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['collections'] });
      void qc.invalidateQueries({ queryKey: ['collections', collectionId, 'activities'] });
    },
  });
}

export function useCommunityPostsQuery(communityId: string, enabled = true) {
  return useQuery({
    queryKey: ['communities', communityId, 'posts'],
    queryFn: () => phase23Api.listCommunityPosts(communityId),
    enabled: Boolean(communityId) && enabled,
  });
}

export function useCreateCommunityPostMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCommunityPostInput) =>
      phase23Api.createCommunityPost(communityId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['communities', communityId, 'posts'] }),
  });
}

export function useTogglePostLikeMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => phase23Api.toggleCommunityPostLike(communityId, postId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['communities', communityId, 'posts'] }),
  });
}

export function useCreateCommunityMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCommunityInput) => phase23Api.createCommunity(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['communities'] }),
  });
}

export function usePostCommentsQuery(communityId: string, postId: string | null) {
  return useQuery({
    queryKey: ['communities', communityId, 'posts', postId, 'comments'],
    queryFn: () => phase23Api.listPostComments(communityId, postId ?? ''),
    enabled: Boolean(communityId && postId),
  });
}

export function useAddPostCommentMutation(communityId: string, postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCommunityCommentInput) =>
      phase23Api.addPostComment(communityId, postId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['communities', communityId, 'posts'] });
      void qc.invalidateQueries({
        queryKey: ['communities', communityId, 'posts', postId, 'comments'],
      });
    },
  });
}

export function useOpenCommunityChatMutation() {
  return useMutation({
    mutationFn: (communityId: string) => phase23Api.openCommunityChat(communityId),
  });
}

export function useUpdateCommunityMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCommunityInput) => phase23Api.updateCommunity(communityId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['communities'] });
      void qc.invalidateQueries({ queryKey: ['communities', 'detail', communityId] });
    },
  });
}

export function useUpdateCommunityMemberRoleMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: string; role: CommunityMemberRole }) =>
      phase23Api.updateCommunityMemberRole(communityId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['communities', 'members', communityId] });
      void qc.invalidateQueries({ queryKey: ['communities', 'detail', communityId] });
    },
  });
}

export function useSubmitCommunityJoinRequestMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (introNote?: string) =>
      phase23Api.submitCommunityJoinRequest(communityId, introNote),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['communities', 'detail', communityId] });
      void qc.invalidateQueries({ queryKey: ['communities'] });
    },
  });
}

export function useCommunityJoinRequestsQuery(communityId: string, enabled = false) {
  return useQuery({
    queryKey: ['communities', communityId, 'requests'],
    queryFn: () => phase23Api.listCommunityJoinRequests(communityId),
    enabled: Boolean(communityId) && enabled,
  });
}

export function useReviewCommunityJoinRequestMutation(communityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      decision,
    }: {
      requestId: string;
      decision: 'APPROVED' | 'REJECTED';
    }) => phase23Api.reviewCommunityJoinRequest(communityId, requestId, decision),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['communities', communityId, 'requests'] });
      void qc.invalidateQueries({ queryKey: ['communities', 'members', communityId] });
      void qc.invalidateQueries({ queryKey: ['communities', 'detail', communityId] });
      void qc.invalidateQueries({ queryKey: ['communities'] });
    },
  });
}

export function useCreateCommunityInviteMutation(communityId: string) {
  return useMutation({
    mutationFn: () => phase23Api.createCommunityInvite(communityId, {}),
  });
}

export function useExperiencesQuery() {
  return useQuery({
    queryKey: ['experiences'],
    queryFn: () => phase23Api.listExperiences(),
  });
}

export function useMyBookingsQuery() {
  return useQuery({
    queryKey: ['bookings', 'mine'],
    queryFn: () => phase23Api.listMyBookings(),
  });
}

export function useBookingQuery(bookingId: string) {
  return useQuery({
    queryKey: ['bookings', bookingId],
    queryFn: () => phase23Api.getBooking(bookingId),
    enabled: Boolean(bookingId),
  });
}

export function useCreateBookingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExperienceBookingInput) => phase23Api.createBookingOrder(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bookings'] }),
  });
}

export function useConfirmBookingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      providerOrderId,
      providerPaymentId,
      providerSignature,
      simulateFailure,
    }: {
      bookingId: string;
      providerOrderId?: string;
      providerPaymentId?: string;
      providerSignature?: string;
      simulateFailure?: boolean;
    }) =>
      phase23Api.confirmBooking(bookingId, {
        providerOrderId,
        providerPaymentId,
        providerSignature,
        simulateFailure,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      void qc.invalidateQueries({ queryKey: ['activities'] });
      void qc.invalidateQueries({ queryKey: ['experiences'] });
    },
  });
}

export function useExperienceDetailQuery(activityId: string) {
  return useQuery({
    queryKey: ['experiences', 'detail', activityId],
    queryFn: () => phase23Api.getExperienceDetail(activityId),
    enabled: Boolean(activityId),
  });
}

export function useExperienceSessionsQuery(activityId: string) {
  return useQuery({
    queryKey: ['experiences', 'sessions', activityId],
    queryFn: () => phase23Api.listExperienceSessions(activityId),
    enabled: Boolean(activityId),
  });
}

export function useCreateExperienceSessionMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExperienceSessionInput) =>
      phase23Api.createExperienceSession(activityId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['experiences', 'sessions', activityId] });
      void qc.invalidateQueries({ queryKey: ['experiences', 'detail', activityId] });
    },
  });
}

export function useHostPublicProfileQuery(hostId: string) {
  return useQuery({
    queryKey: ['host', 'profile', hostId],
    queryFn: () => phase23Api.getHostPublicProfile(hostId),
    enabled: Boolean(hostId),
  });
}

export function useHostGuestsQuery(activityId: string) {
  return useQuery({
    queryKey: ['host', 'guests', activityId],
    queryFn: () => phase23Api.listHostGuests(activityId),
    enabled: Boolean(activityId),
  });
}

export function useCheckInHostGuestMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (guestUserId: string) => phase23Api.checkInHostGuest(activityId, guestUserId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['host', 'guests', activityId] });
      void qc.invalidateQueries({ queryKey: ['activities', activityId] });
    },
  });
}

export function useMyReviewsQuery() {
  return useQuery({
    queryKey: ['reviews', 'me'],
    queryFn: () => phase23Api.getMyReviews(),
  });
}

export function useGiveKudosMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateGroupKudosInput) => phase23Api.giveKudos(activityId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reviews'] });
      void qc.invalidateQueries({ queryKey: ['activities', activityId] });
    },
  });
}

export function useReferralRewardsQuery() {
  return useQuery({
    queryKey: ['invites', 'rewards'],
    queryFn: () => phase23Api.getReferralRewards(),
  });
}

export function useRequestRefundMutation(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RequestBookingRefundInput) => phase23Api.requestRefund(bookingId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bookings'] }),
  });
}

export function useHostDashboardQuery() {
  return useQuery({
    queryKey: ['host', 'dashboard'],
    queryFn: () => phase23Api.getHostDashboard(),
  });
}

export function useUpsertPayoutAccountMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpsertPayoutAccountInput) => phase23Api.upsertPayoutAccount(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['host', 'dashboard'] }),
  });
}

export function useRequestPayoutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => phase23Api.requestPayout(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['host', 'dashboard'] }),
  });
}

export function useActivityReviewsQuery(activityId: string) {
  return useQuery({
    queryKey: ['activities', activityId, 'reviews'],
    queryFn: () => phase23Api.listActivityReviews(activityId),
    enabled: Boolean(activityId),
  });
}

export function useSubmitReviewMutation(activityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateActivityReviewInput) =>
      phase23Api.submitActivityReview(activityId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['activities', activityId] });
      void qc.invalidateQueries({ queryKey: ['host', 'dashboard'] });
    },
  });
}

export function useMyVerificationQuery() {
  return useQuery({
    queryKey: ['verification', 'me'],
    queryFn: () => phase23Api.getMyVerification(),
  });
}

export function useSubmitVerificationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitVerificationInput) => phase23Api.submitVerification(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['verification', 'me'] }),
  });
}
