import type {
  ActivityCheckInPassDto,
  ActivityReviewDto,
  CheckInActivityInput,
  CommunityPostCommentDto,
  CommunityPostDto,
  CreateActivityReviewInput,
  CreateCommunityCommentInput,
  CreateCommunityInput,
  CreateCommunityPostInput,
  CreateExperienceBookingInput,
  CreateFriendInviteInput,
  CreateGroupKudosInput,
  CreateSavedCollectionInput,
  CreateSpontaneousInput,
  ExperienceBookingDto,
  FriendInviteDto,
  HostDashboardDto,
  HostPayoutAccountDto,
  KudosSummaryDto,
  PeopleDirectoryItemDto,
  RequestBookingRefundInput,
  SavedCollectionDto,
  SpontaneousAvailabilityDto,
  SubmitVerificationInput,
  UpdateActivityVisibilityInput,
  UpsertPayoutAccountInput,
  UserVerificationDto,
} from '@extroly/contracts';
import { apiClient } from '../../../shared/api/client';
import type { ActivitySummary } from '../../../shared/models/activity';

export interface PaidExperienceItem extends ActivitySummary {
  isPaidExperience: boolean;
  refundPolicy: string;
  ratingAvg: number | null;
  reviewCount: number;
}

export const phase23Api = {
  // Spontaneous Mode
  listSpontaneous: (params?: { neighborhoodId?: string; moodTag?: string }) =>
    apiClient.get<{ mine: SpontaneousAvailabilityDto | null; items: SpontaneousAvailabilityDto[] }>(
      '/spontaneous',
      { query: params },
    ),
  activateSpontaneous: (input: CreateSpontaneousInput) =>
    apiClient.post<SpontaneousAvailabilityDto>('/spontaneous', input),
  deactivateSpontaneous: () => apiClient.delete<{ cancelled: boolean }>('/spontaneous'),
  connectSpontaneous: (availabilityId: string) =>
    apiClient.post<{ conversationId: string }>(`/spontaneous/${availabilityId}/connect`, {}),

  // People Discovery
  searchPeople: (params?: {
    q?: string;
    neighborhoodId?: string;
    verifiedOnly?: boolean;
    mode?: 'directory' | 'suggested' | 'nearby';
  }) =>
    apiClient.get<{ items: PeopleDirectoryItemDto[] }>('/discovery/people', {
      query: {
        q: params?.q || undefined,
        neighborhoodId: params?.neighborhoodId,
        verifiedOnly: params?.verifiedOnly !== undefined ? String(params.verifiedOnly) : undefined,
        mode: params?.mode,
      },
    }),

  // QR Invites & Referrals
  createInvite: (input: CreateFriendInviteInput) =>
    apiClient.post<FriendInviteDto>('/invites', input),
  listMyInvites: () =>
    apiClient.get<{ invites: FriendInviteDto[]; totalRedemptions: number }>('/invites/mine'),
  getInviteByCode: (code: string) =>
    apiClient.get<
      FriendInviteDto & {
        inviter: { userId: string; displayName: string; avatarUrl: string | null };
        activityTitle: string | null;
      }
    >(`/invites/${code}`, { auth: false }),
  redeemInvite: (code: string) =>
    apiClient.post<{ connectedUserId: string; activityId: string | null }>(
      `/invites/${code}/redeem`,
      {},
    ),

  // Check-in Pass & Waitlist & Visibility
  joinWaitlist: (activityId: string) =>
    apiClient.post<{ outcome: 'WAITLISTED'; waitlistPosition: number }>(
      `/activities/${activityId}/waitlist`,
      {},
    ),
  leaveWaitlist: (activityId: string) =>
    apiClient.delete<{ leftWaitlist: boolean }>(`/activities/${activityId}/waitlist`),
  getCheckInPass: (activityId: string) =>
    apiClient.get<ActivityCheckInPassDto>(`/activities/${activityId}/check-in`),
  checkInActivity: (activityId: string, input: CheckInActivityInput) =>
    apiClient.post<ActivityCheckInPassDto>(`/activities/${activityId}/check-in`, input),
  updateVisibility: (activityId: string, input: UpdateActivityVisibilityInput) =>
    apiClient.patch<{ id: string; visibility: string; waitlistEnabled: boolean }>(
      `/activities/${activityId}/visibility`,
      input,
    ),

  // Saved Collections
  listCollections: () => apiClient.get<SavedCollectionDto[]>('/collections'),
  createCollection: (input: CreateSavedCollectionInput) =>
    apiClient.post<SavedCollectionDto>('/collections', input),
  deleteCollection: (id: string) => apiClient.delete<{ deleted: boolean }>(`/collections/${id}`),
  listCollectionItems: (id: string) => apiClient.get<ActivitySummary[]>(`/collections/${id}/activities`),
  addCollectionItem: (id: string, activityId: string) =>
    apiClient.post<{ added: boolean }>(`/collections/${id}/activities/${activityId}`, {}),
  removeCollectionItem: (id: string, activityId: string) =>
    apiClient.delete<{ removed: boolean }>(`/collections/${id}/activities/${activityId}`),

  // Community Social (Create, Posts, Comments, Chat)
  createCommunity: (input: CreateCommunityInput) =>
    apiClient.post<{ id: string; slug: string; name: string }>('/communities', input),
  listCommunityPosts: (communityId: string) =>
    apiClient.get<CommunityPostDto[]>(`/communities/${communityId}/posts`),
  createCommunityPost: (communityId: string, input: CreateCommunityPostInput) =>
    apiClient.post<CommunityPostDto>(`/communities/${communityId}/posts`, input),
  toggleCommunityPostLike: (communityId: string, postId: string) =>
    apiClient.post<{ liked: boolean; likesCount: number }>(
      `/communities/${communityId}/posts/${postId}/like`,
      {},
    ),
  listPostComments: (communityId: string, postId: string) =>
    apiClient.get<CommunityPostCommentDto[]>(
      `/communities/${communityId}/posts/${postId}/comments`,
    ),
  addPostComment: (communityId: string, postId: string, input: CreateCommunityCommentInput) =>
    apiClient.post<CommunityPostCommentDto>(
      `/communities/${communityId}/posts/${postId}/comments`,
      input,
    ),
  openCommunityChat: (communityId: string) =>
    apiClient.post<{ conversationId: string }>(`/communities/${communityId}/chat`, {}),

  // Paid Experiences & Bookings & Host Dashboard
  listExperiences: () => apiClient.get<PaidExperienceItem[]>('/experiences'),
  createBookingOrder: (input: CreateExperienceBookingInput) =>
    apiClient.post<{
      booking: ExperienceBookingDto;
      razorpayOrder: {
        orderId: string | null;
        amountPaise: number;
        currency: string;
        keyId: string;
        mode: string;
      };
    }>('/bookings', input),
  confirmBooking: (bookingId: string, input: { providerPaymentId?: string; simulateFailure?: boolean }) =>
    apiClient.post<ExperienceBookingDto>(`/bookings/${bookingId}/confirm`, input),
  listMyBookings: () => apiClient.get<ExperienceBookingDto[]>('/bookings/me'),
  getBooking: (bookingId: string) => apiClient.get<ExperienceBookingDto>(`/bookings/${bookingId}`),
  requestRefund: (bookingId: string, input: RequestBookingRefundInput) =>
    apiClient.post<ExperienceBookingDto>(`/bookings/${bookingId}/refund`, input),
  getHostDashboard: () => apiClient.get<HostDashboardDto>('/host/dashboard'),
  upsertPayoutAccount: (input: UpsertPayoutAccountInput) =>
    apiClient.put<HostPayoutAccountDto>('/host/payout-account', input),
  requestPayout: () =>
    apiClient.post<{ payoutId: string; amountInr: number; status: string }>(
      '/host/payouts/request',
      {},
    ),

  // Reviews & Group Kudos
  listActivityReviews: (activityId: string) =>
    apiClient.get<{ ratingAvg: number | null; reviewCount: number; items: ActivityReviewDto[] }>(
      `/activities/${activityId}/reviews`,
    ),
  submitActivityReview: (activityId: string, input: CreateActivityReviewInput) =>
    apiClient.post<ActivityReviewDto>(`/activities/${activityId}/reviews`, input),
  listHostReviews: (hostUserId: string) =>
    apiClient.get<{
      ratingAvg: number | null;
      reviewCount: number;
      kudosSummary: KudosSummaryDto[];
      items: ActivityReviewDto[];
    }>(`/reviews/host/${hostUserId}`),
  giveKudos: (activityId: string, input: CreateGroupKudosInput) =>
    apiClient.post<{ sent: boolean; id: string | null }>(`/activities/${activityId}/kudos`, input),

  // Identity / Host KYC Verification
  getMyVerification: () =>
    apiClient.get<{
      isVerifiedIdentity: boolean;
      verifiedHostBadge: boolean;
      requests: UserVerificationDto[];
    }>('/verification/me'),
  submitVerification: (input: SubmitVerificationInput) =>
    apiClient.post<UserVerificationDto>('/verification', input),
};
