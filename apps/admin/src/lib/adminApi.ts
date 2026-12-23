import type {
  AdminAnalyticsActivitiesDto,
  AdminAnalyticsBookingsDto,
  AdminAnalyticsGrowthDto,
  AdminAnalyticsOverviewDto,
  AdminAnalyticsRevenueDto,
  AdminAnnouncementDto,
  AdminAnnouncementInput,
  AdminAuditLogDto,
  AdminDashboardSummaryDto,
  AdminPayoutItemDto,
  AdminReportDetailDto,
  AdminReportListItemDto,
  AdminReviewModerationInput,
  AdminSupportTicketDto,
  AdminUpdateSettingInput,
  AdminUserActionInput,
  AdminUserListItemDto,
  AuthMe,
  AuthSessionResponse,
  ModerationCaseNoteDto,
  ModerationResolveDecision,
  PlatformSystemSettingDto,
  ReviewVerificationDecisionInput,
  SupportTicketStatus,
  UserVerificationDto,
} from '@extroly/contracts';
import { apiRequest, downloadAdminCsv } from './api';

export interface AdminActivityItem {
  id: string;
  title: string;
  status: string;
  costType: string;
  costAmountInr: number | null;
  moderationPaused: boolean;
  joinedCount: number;
  maxParticipants: number;
  startTime: string;
  venueName: string;
  neighborhoodName: string;
  categoryName: string;
  hostName: string;
  hostUserId: string;
  createdAt: string;
}

export interface AdminCommunityItem {
  id: string;
  slug: string;
  name: string;
  status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
  joinPolicy: string;
  isSeedCurated: boolean;
  memberCount: number;
  categoryName: string;
  neighborhoodName: string | null;
  createdAt: string;
}

export interface AdminReviewItem {
  id: string;
  activityId: string;
  activityTitle: string;
  rating: number;
  comment: string | null;
  moderationStatus: 'VISIBLE' | 'FLAGGED' | 'REMOVED';
  createdAt: string;
  reviewerName: string;
  hostName: string;
}

export interface AdminBookingItem {
  id: string;
  bookingCode: string;
  status: string;
  seats: number;
  totalAmountInr: number;
  platformFeeInr: number;
  paymentMethod: string;
  createdAt: string;
  activityTitle: string;
  guestEmail: string;
  guestName: string;
  hostName: string;
}

export interface AdminUserInspectionResponse {
  user: AdminUserListItemDto;
  hostedActivities: Array<{
    id: string;
    title: string;
    status: string;
    startTime: string;
    joinedCount: number;
    maxParticipants: number;
  }>;
  verifications: Array<{
    id: string;
    verificationType: string;
    status: string;
    documentType: string;
    documentLast4: string;
    submittedAt: string;
    reviewedAt: string | null;
  }>;
  reportStats: { filed: number; received: number };
  moderationActions?: Array<{
    id: string;
    actionType: string;
    reason: string;
    expiresAt: string | null;
    createdAt: string;
    actorName: string | null;
  }>;
}

export const adminApi = {
  login: (email: string, password: string) =>
    apiRequest<AuthSessionResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password, platform: 'WEB_ADMIN', deviceName: 'EXTROLY Admin Console' },
    }),

  me: () => apiRequest<AuthMe>('/auth/me'),

  logout: (refreshToken: string) =>
    apiRequest<{ loggedOut: true }>('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    }),

  getDashboard: () => apiRequest<AdminDashboardSummaryDto>('/admin/dashboard'),

  // Users
  listUsers: (params?: { q?: string; status?: string; role?: string; onlyHosts?: boolean }) =>
    apiRequest<AdminUserListItemDto[]>('/admin/users', { query: params }),

  exportUsersCsv: (params?: { q?: string; status?: string; role?: string; onlyHosts?: boolean }) =>
    downloadAdminCsv('/admin/users/export.csv', 'extroly-pune-users.csv', params),

  inspectUser: (userId: string) =>
    apiRequest<AdminUserInspectionResponse>(`/admin/users/${userId}`),

  actOnUser: (userId: string, input: AdminUserActionInput) =>
    apiRequest<{ updated: true }>(`/admin/users/${userId}/action`, {
      method: 'PATCH',
      body: input,
    }),

  // Verifications
  listVerifications: (params?: { status?: string; type?: string }) =>
    apiRequest<UserVerificationDto[]>('/admin/verifications', { query: params }),

  decideVerification: (id: string, input: ReviewVerificationDecisionInput) =>
    apiRequest<{ decided: boolean; status: string }>(`/admin/verifications/${id}/decision`, {
      method: 'POST',
      body: input,
    }),

  // Reports & Safety Incidents
  listReports: (params?: { status?: string; tier?: string; targetType?: string }) =>
    apiRequest<AdminReportListItemDto[]>('/admin/reports', { query: params }),

  getReportDetail: (reportId: string) =>
    apiRequest<AdminReportDetailDto>(`/admin/reports/${reportId}`),

  addReportNote: (reportId: string, note: string) =>
    apiRequest<ModerationCaseNoteDto>(`/admin/reports/${reportId}/notes`, {
      method: 'POST',
      body: { note },
    }),

  resolveReport: (
    reportId: string,
    input: {
      decision: ModerationResolveDecision;
      reason: string;
      resolutionNoteForReporter: string;
      suspensionHours?: number;
    },
  ) =>
    apiRequest<{ reportStatus: string; actionId: string }>(`/moderation/reports/${reportId}/resolve`, {
      method: 'POST',
      body: input,
    }),

  bulkRefundIncident: (reportId: string, input: { reason: string; activityId?: string }) =>
    apiRequest<{
      reportId: string;
      activityId: string | null;
      refundProcessedCount: number;
      refundPendingCount: number;
      refundFailedCount: number;
      refundAmountInr: number;
    }>(`/admin/safety-incidents/${reportId}/bulk-refund`, {
      method: 'POST',
      body: input,
    }),

  // Activities
  listActivities: (params?: { q?: string; status?: string; paidOnly?: boolean }) =>
    apiRequest<AdminActivityItem[]>('/admin/activities', { query: params }),

  moderateActivity: (
    activityId: string,
    input: { action: 'PAUSE' | 'RESTORE' | 'CANCEL'; reason: string },
  ) =>
    apiRequest<{ updated: boolean }>(`/admin/activities/${activityId}/moderate`, {
      method: 'POST',
      body: input,
    }),

  // Communities
  listCommunities: () => apiRequest<AdminCommunityItem[]>('/admin/communities'),

  updateCommunityStatus: (communityId: string, status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED') =>
    apiRequest<{ updated: boolean; status: string }>(`/admin/communities/${communityId}/status`, {
      method: 'PATCH',
      body: { status },
    }),

  createSeedCommunity: (input: {
    slug: string;
    name: string;
    description: string;
    rulesText: string;
    categoryId: string;
    neighborhoodId?: string;
    adminUserId: string;
  }) =>
    apiRequest<{ id: string }>('/admin/communities', {
      method: 'POST',
      body: input,
    }),

  // Reviews
  listReviews: () => apiRequest<AdminReviewItem[]>('/admin/reviews'),

  moderateReview: (reviewId: string, input: AdminReviewModerationInput) =>
    apiRequest<{ updated: boolean }>(`/admin/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      body: input,
    }),

  // Bookings & Payouts
  listBookings: () => apiRequest<AdminBookingItem[]>('/admin/bookings'),

  listPayouts: (status?: string) =>
    apiRequest<AdminPayoutItemDto[]>('/admin/payouts', { query: { status } }),

  settlePayout: (payoutId: string, referenceUtr: string) =>
    apiRequest<{ id: string; status: string; referenceUtr: string; settledAt: string }>(
      `/admin/payouts/${payoutId}/settle`,
      { method: 'POST', body: { referenceUtr } },
    ),
  verifyPayoutAccount: (payoutAccountId: string) =>
    apiRequest<{ payoutAccountId: string; isVerified: boolean }>(
      `/admin/payout-accounts/${payoutAccountId}/verify`,
      { method: 'POST' },
    ),

  // Announcements & Support
  listAnnouncements: () => apiRequest<AdminAnnouncementDto[]>('/admin/announcements'),

  broadcastAnnouncement: (input: AdminAnnouncementInput) =>
    apiRequest<AdminAnnouncementDto>('/admin/announcements', {
      method: 'POST',
      body: input,
    }),

  listSupportTickets: (status?: string) =>
    apiRequest<AdminSupportTicketDto[]>('/admin/support-tickets', { query: { status } }),

  updateSupportTicket: (
    ticketId: string,
    input: { status: SupportTicketStatus; resolutionNote?: string },
  ) =>
    apiRequest<{ updated: boolean; status: string }>(`/admin/support-tickets/${ticketId}`, {
      method: 'PATCH',
      body: input,
    }),

  // Audit logs & Settings
  listAuditLogs: (q?: string) => apiRequest<AdminAuditLogDto[]>('/admin/audit-logs', { query: { q } }),

  listSettings: () => apiRequest<PlatformSystemSettingDto[]>('/admin/settings'),

  updateSetting: (input: AdminUpdateSettingInput) =>
    apiRequest<PlatformSystemSettingDto>('/admin/settings', {
      method: 'PATCH',
      body: input,
    }),

  // Analytics
  getAnalyticsOverview: () => apiRequest<AdminAnalyticsOverviewDto>('/admin/analytics/overview'),
  getAnalyticsActivities: () =>
    apiRequest<AdminAnalyticsActivitiesDto>('/admin/analytics/activities'),
  getAnalyticsGrowth: () => apiRequest<AdminAnalyticsGrowthDto>('/admin/analytics/growth'),
  getAnalyticsBookings: () => apiRequest<AdminAnalyticsBookingsDto>('/admin/analytics/bookings'),
  getAnalyticsRevenue: () => apiRequest<AdminAnalyticsRevenueDto>('/admin/analytics/revenue'),

  // Reference helpers
  listNeighborhoods: () =>
    apiRequest<Array<{ id: string; name: string; zone: string }>>('/locations/neighborhoods', {
      query: { city: 'pune' },
    }),

  listCategories: async () => {
    const home = await apiRequest<{ categories?: Array<{ id: string; name: string; slug: string }> }>(
      '/discovery/home',
    );
    return home.categories ?? [];
  },
};
