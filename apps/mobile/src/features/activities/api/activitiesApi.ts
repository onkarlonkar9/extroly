import { apiClient } from '../../../shared/api/client';
import type { ActivitySummary } from '../../../shared/models/activity';
import type {
  ActivityVisibility,
  CostType,
  HostCancellationReason,
  RecurrenceRule,
  RefundPolicy,
  UpdateActivityInput,
} from '@extroly/contracts';

export type MyActivitiesTab = 'upcoming' | 'created' | 'past';

export interface MyActivitySummary extends ActivitySummary {
  pendingRequestCount?: number;
}

export type ActivityViewerStatus = 'HOST' | 'JOINED' | 'PENDING' | 'NONE';

export interface ActivityDetail {
  id: string;
  title: string;
  description: string;
  guidelines: string | null;
  status:
    'DRAFT' | 'PUBLISHED' | 'FULL' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | string;
  joinRule: 'OPEN' | 'APPROVAL_REQUIRED' | string;
  skillLevel: string;
  costType: string;
  costAmountInr: number | null;
  costNote: string | null;
  costLabel: string;
  vibeTags: string[];
  startTime: string;
  endTime: string;
  venueName: string;
  venueAddress: string;
  latitude: number | null;
  longitude: number | null;
  meetingPointInstructions: string | null;
  joinedCount: number;
  maxParticipants: number;
  spotsLeft: number;
  isFull: boolean;
  isPrivate?: boolean;
  visibility?: ActivityVisibility | string;
  waitlistEnabled?: boolean;
  waitlistCount?: number;
  recurrence?: { rule: string; count: number | null; until: string | null };
  viewerWaitlistPosition?: number | null;
  viewerInvitation?: {
    id: string;
    status: string | null;
    message: string | null;
    inviterName: string | null;
  } | null;
  coverUrl: string;
  category: { id: string; slug: string; name: string; iconName: string; colorToken: string };
  neighborhood: { id: string; name: string; zone: string };
  community: { id: string; slug: string; name: string } | null;
  host: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    emailVerified: boolean;
    hostedCompletedCount: number;
    attendedCount: number;
  };
  viewerStatus: ActivityViewerStatus;
  viewerRole: string | null;
  viewerJoinStatus: string | null;
  pendingRequestStatus: string | null;
  pendingRequest: {
    id: string;
    status: string | null;
    introNote: string | null;
    createdAt: string | null;
  } | null;
  conversationId: string | null;
  isSaved: boolean;
}

export interface ActivityParticipant {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'HOST' | 'PARTICIPANT';
  joinedAt: string;
}

export interface ActivityParticipantsResponse {
  items: ActivityParticipant[];
  cursor: string | null;
  hasMore: boolean;
  pendingRequests?: Array<{
    requestId: string;
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    introNote: string | null;
    createdAt: string;
  }>;
}

export interface ParticipantsQueryInput {
  limit?: number;
  offset?: number;
}

export interface JoinActivityInput {
  introNote?: string;
}

export interface CreateActivityRequest {
  status: 'PUBLISHED';
  title: string;
  categoryId: string;
  description: string;
  joinRule: 'OPEN' | 'APPROVAL_REQUIRED';
  startTime: string;
  endTime: string;
  neighborhoodId: string;
  venueName: string;
  venueAddress: string;
  lat: number;
  lng: number;
  meetingPointInstructions?: string;
  isPublicVenueConfirmed: true;
  maxParticipants: number;
  skillLevel: string;
  costType: CostType;
  costAmountInr?: number | null;
  costNote?: string;
  vibeTags: string[];
  guidelines?: string;
  coverAssetId?: string | null;
  communityId?: string | null;
  visibility?: ActivityVisibility;
  waitlistEnabled?: boolean;
  isPaidExperience?: boolean;
  refundPolicy?: RefundPolicy;
  recurrence?: { rule: RecurrenceRule; count?: number | null; until?: string | null };
}

export interface CreateActivityResponse {
  id: string;
  status: 'PUBLISHED';
  joinedCount: 1;
  conversationId: string;
  startTime: string;
}

export interface ActivityWriteResponse {
  id: string;
  status: string;
  joinedCount: number;
  conversationId: string | null;
}

export interface CancelActivityResponse {
  status: 'CANCELLED';
  cancelledAt: string;
}

export interface HostableCommunity {
  id: string;
  slug: string;
  name: string;
  isSeedCurated: boolean;
}

export interface ActivityInvitationItem {
  id: string;
  activityId: string;
  inviterUserId: string;
  inviteeUserId: string;
  inviterName?: string;
  inviterAvatarUrl?: string | null;
  inviteeName?: string;
  inviteeAvatarUrl?: string | null;
  activityTitle?: string;
  activityVenueName?: string;
  activityStartTime?: string;
  activityVisibility?: 'PUBLIC' | 'PRIVATE' | 'CONNECTIONS' | 'COMMUNITY_ONLY' | 'UNLISTED';
  activityCategoryName?: string;
  activityCoverUrl?: string | null;
  activityJoinedCount?: number;
  activityMaxParticipants?: number;
  message: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED' | 'EXPIRED';
  respondedAt: string | null;
  createdAt: string;
}

export interface ActivityInviteLinkItem {
  id: string;
  code: string;
  targetActivityId: string;
  accessMode: 'DIRECT_JOIN' | 'APPROVAL_REQUIRED';
  shareUrl: string;
  qrPayload: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  isRevoked: boolean;
  createdAt: string;
}

export interface ConnectionSuggestion {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  sharedInterestCount: number;
}

export const activitiesApi = {
  hostableCommunities: (signal?: AbortSignal) =>
    apiClient.get<HostableCommunity[]>('/activities/communities/hostable', { signal }),
  create: (input: CreateActivityRequest, idempotencyKey: string) =>
    apiClient.post<CreateActivityResponse>('/activities', input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  update: (activityId: string, input: UpdateActivityInput) =>
    apiClient.patch<ActivityWriteResponse>(`/activities/${activityId}`, input),
  cancel: (activityId: string, input: { reason: HostCancellationReason; note?: string }) =>
    apiClient.post<CancelActivityResponse>(`/activities/${activityId}/cancel`, input),
  detail: (activityId: string, signal?: AbortSignal) =>
    apiClient.get<ActivityDetail>(`/activities/${activityId}`, { signal }),
  participants: (activityId: string, input?: ParticipantsQueryInput, signal?: AbortSignal) =>
    apiClient.get<ActivityParticipantsResponse>(`/activities/${activityId}/participants`, {
      query: { limit: input?.limit ?? 20, offset: input?.offset ?? 0 },
      signal,
    }),
  join: (activityId: string, input: JoinActivityInput = {}) =>
    apiClient.post<{ outcome: 'JOINED' | 'REQUEST_PENDING' }>(
      `/activities/${activityId}/join`,
      input,
    ),
  mine: (tab: MyActivitiesTab, cursor?: string | null, signal?: AbortSignal) =>
    apiClient.getPage<MyActivitySummary>('/activities/me', {
      query: { tab, cursor: cursor ?? undefined, limit: 20 },
      signal,
    }),
  myInvitations: (signal?: AbortSignal) =>
    apiClient.get<ActivityInvitationItem[]>('/activities/invitations/mine', { signal }),
  respondInvitation: (invitationId: string, decision: 'ACCEPTED' | 'DECLINED') =>
    apiClient.post<{
      status: 'ACCEPTED' | 'DECLINED';
      outcome: 'DECLINED' | 'JOINED' | 'REQUEST_PENDING' | 'ACCESS_GRANTED';
      activityId: string;
      conversationId: string | null;
    }>(`/activities/invitations/${invitationId}/respond`, { decision }),
  hostInvitations: (activityId: string, signal?: AbortSignal) =>
    apiClient.get<{
      invitations: ActivityInvitationItem[];
      links: ActivityInviteLinkItem[];
    }>(`/activities/${activityId}/invitations`, { signal }),
  inviteOrAddMembers: (
    activityId: string,
    input: { userIds: string[]; mode: 'INVITE' | 'ADD_DIRECTLY'; message?: string },
  ) =>
    apiClient.post<{
      mode: 'ADD_DIRECTLY' | 'INVITE';
      affectedUserIds: string[];
      joinedCount: number;
      status: string;
    }>(`/activities/${activityId}/invitations`, input),
  createInviteLink: (
    activityId: string,
    input: {
      accessMode: 'DIRECT_JOIN' | 'APPROVAL_REQUIRED';
      maxUses?: number;
      expiresInHours?: number;
    },
  ) => apiClient.post<ActivityInviteLinkItem>(`/activities/${activityId}/invite-links`, input),
  revokeInviteLink: (activityId: string, inviteId: string) =>
    apiClient.delete<{ revoked: boolean }>(`/activities/${activityId}/invite-links/${inviteId}`),
  approveRequest: (activityId: string, requestId: string) =>
    apiClient.post<{ approved: true; joinedCount: number; status: string }>(
      `/activities/${activityId}/requests/${requestId}/approve`,
      {},
    ),
  rejectRequest: (activityId: string, requestId: string) =>
    apiClient.post<{ rejected: true }>(
      `/activities/${activityId}/requests/${requestId}/reject`,
      {},
    ),
  removeParticipant: (
    activityId: string,
    userId: string,
    reason: 'DISRUPTIVE' | 'UNRESPONSIVE' | 'DUPLICATE' | 'OTHER',
  ) =>
    apiClient.request<{ removed: true; joinedCount: number }>(
      `/activities/${activityId}/participants/${userId}`,
      { method: 'DELETE', body: { reason } },
    ),
  complete: (
    activityId: string,
    attendance: Array<{ userId: string; status: 'ATTENDED' | 'NO_SHOW' }> = [],
  ) =>
    apiClient.post<{ status: 'COMPLETED'; completedAt: string }>(
      `/activities/${activityId}/complete`,
      { attendance },
    ),
  withdrawRequest: (activityId: string) =>
    apiClient.delete<{ withdrawn: boolean }>(`/activities/${activityId}/requests/me`),
  leave: (activityId: string) =>
    apiClient.request<{ left: boolean }>(`/activities/${activityId}/leave`, {
      method: 'DELETE',
      body: {},
    }),
  submitFeedback: (
    activityId: string,
    input: {
      didHappen: 'YES' | 'HOST_NO_SHOW' | 'CANCELLED_LATE';
      matchedDescription?: 'YES' | 'SOMEWHAT' | 'NO';
      groupWelcoming?: 'YES' | 'NEUTRAL' | 'UNCOMFORTABLE';
      privateComment?: string;
      safetyFlagged?: boolean;
    },
  ) => apiClient.post(`/activities/${activityId}/feedback`, input),
  connectionSuggestions: (activityId: string) =>
    apiClient.get<ConnectionSuggestion[]>(`/activities/${activityId}/connection-suggestions`),
};
