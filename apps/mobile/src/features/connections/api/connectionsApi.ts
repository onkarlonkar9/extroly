import { apiClient } from '../../../shared/api/client';

export type ConnectionDirection = 'received' | 'sent';

export interface ConnectionPersonSummary {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  neighborhood: { id: string; name: string; zone: string } | null;
}

export interface ConnectionRequestDto {
  requestId: string;
  requester: ConnectionPersonSummary;
  recipient: ConnectionPersonSummary;
  introNote: string | null;
  sourceActivityId: string | null;
  sourceCommunityId: string | null;
  contextCaption: string | null;
  createdAt: string;
}

export interface ConnectionDto extends ConnectionPersonSummary {
  mutualPlansCount: number;
  latestSharedPlanTitle: string | null;
}

export interface CreateConnectionRequestInput {
  recipientUserId: string;
  sourceActivityId?: string;
  sourceCommunityId?: string;
  introNote?: string;
}

export const connectionsApi = {
  connections: (query?: string, cursor?: string | null, signal?: AbortSignal) =>
    apiClient.getPage<ConnectionDto>('/connections', {
      query: { q: query || undefined, cursor: cursor ?? undefined, limit: 20 },
      signal,
    }),
  requests: (direction: ConnectionDirection, cursor?: string | null, signal?: AbortSignal) =>
    apiClient.getPage<ConnectionRequestDto>('/connections/requests', {
      query: { direction, cursor: cursor ?? undefined, limit: 20 },
      signal,
    }),
  createRequest: (input: CreateConnectionRequestInput) =>
    apiClient.post<{ requestId: string; status: 'PENDING' }>('/connections/requests', input),
  accept: (requestId: string) =>
    apiClient.post<{ connected: true; userAId: string; userBId: string }>(
      `/connections/requests/${requestId}/accept`,
      {},
    ),
  decline: (requestId: string) =>
    apiClient.post<{ declined: true }>(`/connections/requests/${requestId}/decline`, {}),
  withdraw: (requestId: string) =>
    apiClient.delete<{ withdrawn: true }>(`/connections/requests/${requestId}`),
  remove: (userId: string) => apiClient.delete<{ removed: true }>(`/connections/${userId}`),
};
