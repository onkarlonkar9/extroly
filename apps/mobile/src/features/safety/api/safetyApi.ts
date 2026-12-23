import type {
  ReportReason,
  ReportStatus,
  ReportTargetType,
  SafetyCheckInResponse,
} from '@extroly/contracts';
import { apiClient } from '../../../shared/api/client';
import type { ApiPage } from '../../../shared/api/types';

export interface SafetyReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
  alsoBlockUser: boolean;
  attachmentAssetIds?: string[];
  priorityOverride?: 'P0';
  /** Used only by the app to evict the reported profile from cached screens. */
  reportedUserId?: string;
}

export interface SafetyReportResult {
  reportId: string;
  status: 'SUBMITTED';
  severityTier: 'P0' | 'P1' | 'P2';
  autoBlocked: boolean;
  autoHiddenForReporter: boolean;
  autoPaused: boolean;
  message: string;
}

export interface SafetyReportStatusItem {
  reportId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  status: ReportStatus;
  reporterResolutionNote: string | null;
  createdAt: string;
}

export interface BlockedUserItem {
  userId: string;
  displayName: string;
  avatarInitials: string;
  blockedAt: string;
}

export interface CreateSafetyCheckInInput {
  activityId: string;
  deadlineMinutes?: number;
}

export const safetyApi = {
  reports: (
    cursor?: string | null,
    signal?: AbortSignal,
  ): Promise<ApiPage<SafetyReportStatusItem>> =>
    apiClient.getPage('/safety/reports/me', {
      query: { cursor: cursor ?? undefined, limit: 20 },
      signal,
    }),
  createReport: ({ reportedUserId: _reportedUserId, ...input }: SafetyReportInput) =>
    apiClient.post<SafetyReportResult>('/safety/reports', input),
  blocks: (cursor?: string | null, signal?: AbortSignal): Promise<ApiPage<BlockedUserItem>> =>
    apiClient.getPage('/safety/blocks', {
      query: { cursor: cursor ?? undefined, limit: 20 },
      signal,
    }),
  block: (blockedUserId: string) =>
    apiClient.post<{ blocked: true; blockedUserId: string; createdAt: string | null }>(
      '/safety/blocks',
      { blockedUserId },
    ),
  unblock: (userId: string) =>
    apiClient.delete<{ unblocked: true; userId: string }>(`/safety/blocks/${userId}`),
  createSafetyCheckIn: (input: CreateSafetyCheckInInput) =>
    apiClient.post<SafetyCheckInResponse>('/safety/check-ins', input),
  getPendingSafetyCheckIn: (activityId: string) =>
    apiClient.get<SafetyCheckInResponse | null>(
      `/safety/check-ins/pending/${activityId}`,
    ),
  confirmSafetyCheckIn: (checkInId: string) =>
    apiClient.post<SafetyCheckInResponse>(`/safety/check-ins/${checkInId}/confirm`),
};
