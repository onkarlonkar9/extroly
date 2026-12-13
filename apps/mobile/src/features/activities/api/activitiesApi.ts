import { apiClient } from '../../../shared/api/client';
import type { ActivitySummary } from '../../../shared/models/activity';
import type {
  ActivityVisibility,
  CostType,
  HostCancellationReason,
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
  visibility?: ActivityVisibility | string;
  waitlistEnabled?: boolean;
  waitlistCount?: number;
  viewerWaitlistPosition?: number | null;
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
  confirmed: ActivityParticipant[];
  pendingRequests?: Array<{
    requestId: string;
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    introNote: string | null;
    createdAt: string;
  }>;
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
  participants: (activityId: string, signal?: AbortSignal) =>
    apiClient.get<ActivityParticipantsResponse>(`/activities/${activityId}/participants`, {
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
};
