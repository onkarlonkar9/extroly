import type {
  ActivityCheckInPassDto,
  ActivityReviewDto,
  CheckInActivityInput,
  CommunityInviteDto,
  CommunityJoinRequestDto,
  CommunityMemberRole,
  CommunityPostCommentDto,
  CommunityPostDto,
  CreateActivityReviewInput,
  CreateCommunityCommentInput,
  CreateCommunityInput,
  CreateCommunityInviteInput,
  CreateCommunityPostInput,
  CreateExperienceBookingInput,
  CreateExperienceSessionInput,
  CreateFriendInviteInput,
  CreateGroupKudosInput,
  CreateSavedCollectionInput,
  CreateSpontaneousInput,
  ExperienceBookingDto,
  ExperienceSessionDto,
  FriendInviteDto,
  HostDashboardDto,
  HostGuestItemDto,
  HostPayoutAccountDto,
  KudosSummaryDto,
  PeopleDirectoryItemDto,
  PuneZone,
  ReferralRewardDto,
  RequestBookingRefundInput,
  SavedCollectionDto,
  SpontaneousAvailabilityDto,
  SubmitVerificationInput,
  UpdateActivityVisibilityInput,
  UpdateCommunityInput,
  UpsertPayoutAccountInput,
  UserVerificationDto,
} from '@extroly/contracts';
import { apiClient } from '../../../shared/api/client';
import type { ActivitySummary } from '../../../shared/models/activity';

export interface PaidExperienceItem extends ActivitySummary {
  hostUserId: string;
  isPaidExperience: boolean;
  refundPolicy: string;
  ratingAvg: number | null;
  reviewCount: number;
}

export interface HostPublicProfileResponse {
  host: {
    userId: string;
    displayName: string;
    bio: string | null;
    avatarUrl: string | null;
    neighborhoodName: string | null;
    isVerifiedIdentity: boolean;
    verifiedHostBadge: boolean;
    hostedCompletedCount: number;
    ratingAvg: number | null;
    reviewCount: number;
  };
  experiences: PaidExperienceItem[];
  reviews: Array<{
    id: string;
    activityTitle: string;
    reviewerName: string;
    rating: number;
    comment: string | null;
    createdAt: string;
  }>;
}

export interface ExperienceDetailResponse {
  experience: PaidExperienceItem | null;
  sessions: ExperienceSessionDto[];
  reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    reviewerName: string;
    createdAt: string;
  }>;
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
    zone?: PuneZone;
    verifiedOnly?: boolean;
    mutualOnly?: boolean;
    minSharedInterests?: number;
    mode?: 'directory' | 'suggested' | 'nearby';
  }) =>
    apiClient.get<{ items: PeopleDirectoryItemDto[] }>('/discovery/people', {
      query: {
        q: params?.q || undefined,
        neighborhoodId: params?.neighborhoodId,
        zone: params?.zone,
        verifiedOnly: params?.verifiedOnly !== undefined ? String(params.verifiedOnly) : undefined,
        mutualOnly: params?.mutualOnly ? 'true' : undefined,
        minSharedInterests: params?.minSharedInterests,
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
  getReferralRewards: () =>
    apiClient.get<{
      totalReferred: number;
      totalEarnedInr: number;
      rewards: ReferralRewardDto[];
      milestones: Array<{ target: number; title: string; unlocked: boolean }>;
    }>('/invites/rewards'),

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
  updateCommunity: (communityId: string, input: UpdateCommunityInput) =>
    apiClient.patch<{ id: string }>(`/communities/${communityId}`, input),
  updateCommunityMemberRole: (
    communityId: string,
    input: { userId: string; role: CommunityMemberRole },
  ) =>
    apiClient.patch<{ userId: string; role: CommunityMemberRole }>(
      `/communities/${communityId}/admins`,
      input,
    ),
  submitCommunityJoinRequest: (communityId: string, introNote?: string) =>
    apiClient.post<{ outcome: 'JOINED' | 'PENDING'; status: string }>(
      `/communities/${communityId}/requests`,
      introNote?.trim() ? { introNote: introNote.trim() } : {},
    ),
  listCommunityJoinRequests: (communityId: string) =>
    apiClient.get<CommunityJoinRequestDto[]>(`/communities/${communityId}/requests`),
  reviewCommunityJoinRequest: (
    communityId: string,
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) =>
    apiClient.patch<{ id: string; status: 'APPROVED' | 'REJECTED' }>(
      `/communities/${communityId}/requests/${requestId}`,
      { decision },
    ),
  createCommunityInvite: (communityId: string, input: CreateCommunityInviteInput = {}) =>
    apiClient.post<CommunityInviteDto>(`/communities/${communityId}/invites`, input),

  // Paid Experiences & Bookings & Host Dashboard
  listExperiences: () => apiClient.get<PaidExperienceItem[]>('/experiences'),
  getExperienceDetail: (activityId: string) =>
    apiClient.get<ExperienceDetailResponse>(`/experiences/${activityId}`),
  listExperienceSessions: (activityId: string) =>
    apiClient.get<ExperienceSessionDto[]>(`/experiences/${activityId}/sessions`),
  createExperienceSession: (activityId: string, input: CreateExperienceSessionInput) =>
    apiClient.post<ExperienceSessionDto>(`/experiences/${activityId}/sessions`, input),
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
  confirmBooking: (
    bookingId: string,
    input: {
      providerOrderId?: string;
      providerPaymentId?: string;
      providerSignature?: string;
      simulateFailure?: boolean;
    },
  ) => apiClient.post<ExperienceBookingDto>(`/bookings/${bookingId}/confirm`, input),
  listMyBookings: () => apiClient.get<ExperienceBookingDto[]>('/bookings/me'),
  getBooking: (bookingId: string) => apiClient.get<ExperienceBookingDto>(`/bookings/${bookingId}`),
  requestRefund: (bookingId: string, input: RequestBookingRefundInput) =>
    apiClient.post<ExperienceBookingDto>(`/bookings/${bookingId}/refund`, input),
  getHostDashboard: () => apiClient.get<HostDashboardDto>('/host/dashboard'),
  getHostPublicProfile: (hostId: string) =>
    apiClient.get<HostPublicProfileResponse>(`/host/profile/${hostId}`),
  listHostGuests: (activityId: string) =>
    apiClient.get<HostGuestItemDto[]>(`/host/guests/${activityId}`),
  checkInHostGuest: (activityId: string, guestUserId: string) =>
    apiClient.post<{ checkedIn: boolean; guestUserId: string }>(
      `/host/guests/${activityId}/check-in`,
      { guestUserId },
    ),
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
  getMyReviews: () =>
    apiClient.get<{
      reviewsGiven: ActivityReviewDto[];
      reviewsReceived: ActivityReviewDto[];
      kudosReceived: KudosSummaryDto[];
    }>('/reviews/me'),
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
