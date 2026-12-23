import type {
  ActivityInvitationStatus,
  ActivityInviteAccessMode,
  ActivityVisibility,
  AnnouncementAudience,
  BookingRefundStatus,
  BookingStatus,
  CheckInMethod,
  ClientPlatform,
  CommunityInviteStatus,
  CommunityJoinRequestStatus,
  CommunityMemberRole,
  CommunityVisibility,
  ExperienceSessionStatus,
  InviteType,
  KudosBadge,
  PaymentMethod,
  PayoutMethod,
  PayoutStatus,
  RecurrenceRule,
  ReferralRewardStatus,
  ReferralRewardType,
  RefundPolicy,
  ReportSeverityTier,
  ReportStatus,
  ReportTargetType,
  ReviewModerationStatus,
  SpontaneousMoodTag,
  SpontaneousStatus,
  SupportTicketCategory,
  SupportTicketStatus,
  UserRole,
  UserStatus,
  VerificationDocType,
  VerificationStatus,
  VerificationType,
} from './enums.js';

export interface ActiveSessionDto {
  id: string;
  platform: ClientPlatform;
  deviceName: string | null;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface SpontaneousAvailabilityDto {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  neighborhoodId: string;
  neighborhoodName: string;
  status: SpontaneousStatus;
  moodTag: SpontaneousMoodTag;
  durationMinutes: number;
  note: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface FriendInviteDto {
  id: string;
  code: string;
  inviteType: InviteType;
  targetActivityId: string | null;
  shareUrl: string;
  qrPayload: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface PeopleDirectoryItemDto {
  userId: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  neighborhoodName: string | null;
  isVerifiedIdentity: boolean;
  verifiedHostBadge: boolean;
  ratingAvg: number | null;
  hostedCount: number;
  sharedInterestsCount: number;
  mutualActivitiesCount: number;
  sharedInterestNames: string[];
  connectionStatus: 'CONNECTED' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'NONE';
}

export interface ActivityCheckInPassDto {
  activityId: string;
  title: string;
  startTime: string;
  venueName: string;
  status: 'CONFIRMED' | 'WAITLISTED' | 'LEFT' | 'REMOVED';
  waitlistPosition: number | null;
  checkinCode: string;
  qrPayload: string;
  checkedInAt: string | null;
  checkInMethod: CheckInMethod | null;
}

export interface SavedCollectionDto {
  id: string;
  name: string;
  description: string | null;
  coverIcon: string;
  itemsCount: number;
  createdAt: string;
}

export interface CommunityPostDto {
  id: string;
  communityId: string;
  authorUserId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  title: string | null;
  body: string;
  isPinned: boolean;
  likesCount: number;
  commentsCount: number;
  viewerHasLiked: boolean;
  createdAt: string;
}

export interface CommunityPostCommentDto {
  id: string;
  postId: string;
  authorUserId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  body: string;
  createdAt: string;
}

export interface ExperienceBookingDto {
  id: string;
  activityId: string;
  activityTitle: string;
  venueName: string;
  startTime: string;
  seats: number;
  unitAmountInr: number;
  subtotalInr: number;
  platformFeeInr: number;
  totalAmountInr: number;
  currency: string;
  paymentProvider: string;
  paymentMethod: PaymentMethod;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  status: BookingStatus;
  bookingCode: string;
  refundPolicy: RefundPolicy;
  refundReason: string | null;
  refundAmountInr: number | null;
  providerRefundStatus: BookingRefundStatus;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
}

export interface HostPayoutAccountDto {
  id: string;
  method: PayoutMethod;
  upiId: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  accountHolderName: string;
  isVerified: boolean;
  isDefault: boolean;
  createdAt: string;
}

export interface HostDashboardDto {
  totalHostedPlans: number;
  upcomingPlans: number;
  totalAttendees: number;
  grossEarningsInr: number;
  platformFeesInr: number;
  netEarningsInr: number;
  pendingPayoutInr: number;
  settledPayoutInr: number;
  ratingAvg: number | null;
  reviewCount: number;
  verifiedHostBadge: boolean;
  payoutAccount: HostPayoutAccountDto | null;
  recentPayouts: Array<{
    id: string;
    grossAmountInr: number;
    platformFeeInr: number;
    netAmountInr: number;
    status: PayoutStatus;
    referenceUtr: string | null;
    settledAt: string | null;
    createdAt: string;
  }>;
  recentBookings: ExperienceBookingDto[];
}

export interface ActivityReviewDto {
  id: string;
  activityId: string;
  activityTitle?: string;
  reviewerUserId: string;
  reviewerName: string;
  reviewerAvatarUrl: string | null;
  hostUserId: string;
  rating: number;
  comment: string | null;
  kudosTags: string[];
  moderationStatus: ReviewModerationStatus;
  createdAt: string;
}

export interface KudosSummaryDto {
  badge: KudosBadge;
  count: number;
}

export interface UserVerificationDto {
  id: string;
  userId: string;
  userDisplayName?: string;
  userEmail?: string;
  verificationType: VerificationType;
  status: VerificationStatus;
  documentType: VerificationDocType;
  documentLast4: string;
  documentUrl?: string | null;
  selfieUrl?: string | null;
  notes: string | null;
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface AdminDashboardSummaryDto {
  metrics: {
    totalUsers: number;
    activeUsers30d: number;
    verifiedHosts: number;
    totalActivities: number;
    liveActivities: number;
    totalCommunities: number;
    openReports: number;
    p0Reports: number;
    pendingVerifications: number;
    totalBookings: number;
    grossBookingVolumeInr: number;
    platformRevenueInr: number;
    suspendedUsers: number;
    bannedUsers: number;
  };
  trends: {
    dailySignups: Array<{ date: string; count: number }>;
    dailyActivities: Array<{ date: string; count: number }>;
    dailyRevenueInr: Array<{ date: string; amountInr: number }>;
    topNeighborhoods: Array<{ name: string; count: number }>;
  };
}

export interface AdminUserListItemDto {
  id: string;
  email: string;
  displayName: string;
  neighborhoodName: string | null;
  role: UserRole;
  status: UserStatus;
  suspendedUntil: string | null;
  statusReason: string | null;
  emailVerified: boolean;
  isVerifiedIdentity: boolean;
  verifiedHostBadge: boolean;
  hostedCompletedCount: number;
  attendedCount: number;
  ratingAvg: number | null;
  createdAt: string;
}

export interface AdminAnnouncementDto {
  id: string;
  title: string;
  body: string;
  targetAudience: AnnouncementAudience;
  deepLinkPath: string | null;
  recipientsCount: number;
  sentAt: string;
}

export interface AdminAuditLogDto {
  id: string;
  adminUserId: string;
  adminName: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformSystemSettingDto {
  key: string;
  valueJson: unknown;
  description: string | null;
  updatedAt: string;
}

export interface RecurrenceRuleDto {
  rule: RecurrenceRule;
  count: number | null;
  until: string | null;
}

export interface ActivityPhase3Metadata {
  visibility: ActivityVisibility;
  waitlistEnabled: boolean;
  waitlistCount: number;
  isSpontaneous: boolean;
  isPaidExperience: boolean;
  refundPolicy: RefundPolicy;
  ratingAvg: number | null;
  reviewCount: number;
  recurrence: RecurrenceRuleDto;
}

export interface LegalConsentDto {
  id: string;
  userId: string;
  tosVersion: string;
  privacyVersion: string;
  safetyGuidelinesAccepted: boolean;
  weeklyDigestOptIn: boolean;
  sourceScreen: string;
  acceptedAt: string;
}

export interface SupportTicketDto {
  id: string;
  userId: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  contactEmail: string | null;
  status: SupportTicketStatus;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface ActivityInvitationDto {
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
  activityVisibility?: ActivityVisibility;
  activityCategoryName?: string;
  activityCoverUrl?: string | null;
  activityJoinedCount?: number;
  activityMaxParticipants?: number;
  message: string | null;
  status: ActivityInvitationStatus;
  respondedAt: string | null;
  createdAt: string;
}

export interface ActivityInviteLinkDto {
  id: string;
  code: string;
  targetActivityId: string;
  accessMode: ActivityInviteAccessMode;
  shareUrl: string;
  qrPayload: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  isRevoked: boolean;
  createdAt: string;
}

export interface ActivityGroupSummaryDto {
  activityId: string;
  conversationId: string;
  title: string;
  coverUrl: string;
  startTime: string;
  venueName: string;
  visibility: ActivityVisibility;
  status: string;
  joinedCount: number;
  maxParticipants: number;
  hostName: string;
  hostAvatarUrl: string | null;
  viewerRole: 'HOST' | 'PARTICIPANT';
  unreadCount: number;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
}

export interface CommunityJoinRequestDto {
  id: string;
  communityId: string;
  communityName?: string;
  userId: string;
  displayName?: string;
  avatarUrl?: string | null;
  introNote: string | null;
  status: CommunityJoinRequestStatus;
  reviewedAt: string | null;
  createdAt: string;
}

export interface CommunityInviteDto {
  id: string;
  communityId: string;
  communityName?: string;
  communityDescription?: string;
  communityVisibility?: CommunityVisibility;
  communityCoverUrl?: string | null;
  communityMemberCount?: number;
  communityMaxMembers?: number | null;
  hostName?: string | null;
  inviterUserId: string;
  inviterName?: string | null;
  inviterAvatarUrl?: string | null;
  inviteeUserId: string | null;
  code: string;
  status: CommunityInviteStatus;
  expiresAt: string | null;
  createdAt: string;
}

export interface ModerationCaseNoteDto {
  id: string;
  reportId: string;
  authorModeratorId: string;
  authorName?: string;
  note: string;
  createdAt: string;
}

export interface SharedMediaItemDto {
  messageId: string;
  attachmentAssetId: string;
  attachmentUrl: string;
  attachmentMime: string | null;
  senderId: string | null;
  senderName: string | null;
  createdAt: string;
}

export interface UpgradedCommunityCardFields {
  visibility: CommunityVisibility;
  maxMembers: number | null;
  isOpenForJoining: boolean;
  isFull: boolean;
  creatorUserId?: string;
  hostName: string | null;
  viewerRole: CommunityMemberRole | null;
  viewerRequestStatus: CommunityJoinRequestStatus | null;
}

export interface ExperienceSessionDto {
  id: string;
  activityId: string;
  title: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  priceInr: number;
  status: ExperienceSessionStatus;
  createdAt: string;
}

export interface ReferralRewardDto {
  id: string;
  userId: string;
  inviteRedemptionId: string | null;
  rewardTitle: string;
  rewardType: ReferralRewardType;
  amountInr: number;
  status: ReferralRewardStatus;
  earnedAt: string;
  redeemedAt: string | null;
}

export interface HostGuestItemDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  participantStatus: string;
  checkedInAt: string | null;
  checkinCode: string;
  bookingId: string | null;
  bookingCode: string | null;
  bookingStatus: BookingStatus | null;
  seats: number;
  totalAmountInr: number;
}

export interface AdminReportListItemDto {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reportedUserId: string | null;
  reportedUserName: string | null;
  reporterUserId: string | null;
  reporterName: string | null;
  reason: string;
  details: string | null;
  severityTier: ReportSeverityTier;
  status: ReportStatus;
  attachmentsCount: number;
  notesCount: number;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdminReportDetailDto extends AdminReportListItemDto {
  evidenceSnapshot: Record<string, unknown>;
  reporterResolutionNote: string | null;
  assignedModeratorId: string | null;
  attachments: Array<{
    id: string;
    mediaAssetId: string;
    url: string;
    mimeType: string;
  }>;
  actions: Array<{
    id: string;
    actionType: string;
    reason: string;
    actorName: string | null;
    expiresAt: string | null;
    createdAt: string;
  }>;
  notes: ModerationCaseNoteDto[];
}

export interface AdminPayoutItemDto {
  id: string;
  hostUserId: string;
  hostName: string;
  hostEmail: string;
  payoutAccountId: string | null;
  method: PayoutMethod | null;
  upiId: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  payoutAccountVerified: boolean;
  grossAmountInr: number;
  platformFeeInr: number;
  netAmountInr: number;
  status: PayoutStatus;
  referenceUtr: string | null;
  settledAt: string | null;
  createdAt: string;
}

export interface AdminSupportTicketDto extends SupportTicketDto {
  userDisplayName: string;
  userEmail: string;
}

export interface AdminAnalyticsOverviewDto {
  metrics: {
    weeklyActiveMeetups: number;
    avgRsvpFillPct: number;
    connections30d: number;
    activeCities: number;
  };
  zoneBreakdown: Array<{ zone: string; activitiesCount: number; joinedTotal: number }>;
  dailyMeetups: Array<{ date: string; count: number }>;
}

export interface AdminAnalyticsActivitiesDto {
  summary: {
    totalActivities: number;
    completedActivities: number;
    cancelledActivities: number;
    avgFillRatePct: number;
  };
  categoryBreakdown: Array<{
    categoryName: string;
    totalPlans: number;
    avgFillPct: number;
    cancelledCount: number;
  }>;
  cancellationReasons: Array<{ reason: string; count: number }>;
}

export interface AdminAnalyticsGrowthDto {
  funnel: {
    totalUsers: number;
    emailVerifiedUsers: number;
    onboardingCompletedUsers: number;
    membersJoinedMeetupCount: number;
    verifiedHosts: number;
  };
  dailySignups: Array<{ date: string; count: number }>;
  activeSessionsCount: number;
  attendance: {
    completedPlans30d: number;
    trackedParticipantSlots30d: number;
    participantSlots30d: number;
    attendanceCoveragePct30d: number;
    attendedMembers30d: number;
    repeatAttendees30d: number;
    repeatAttendanceRatePct30d: number;
  };
  activityInvites: {
    codesCreated30d: number;
    codesRedeemedAtLeastOnce30d: number;
    codeRedemptionRatePct30d: number | null;
    redemptions30d: number;
    uniqueRedeemers30d: number;
    confirmedJoinRedeemers30d: number;
    redemptionToJoinRatePct30d: number | null;
    referralCreditsAwardedInr30d: number;
  };
}

export interface AdminAnalyticsBookingsDto {
  summary: {
    totalBookings: number;
    confirmedBookings: number;
    refundedBookings: number;
    failedBookings: number;
    refundRatePct: number;
    checkInRatePct: number;
  };
  refundPolicyMix: Array<{ policy: string; count: number }>;
  topExperiences: Array<{
    activityId: string;
    title: string;
    bookingsCount: number;
    revenueInr: number;
  }>;
}

export interface AdminAnalyticsRevenueDto {
  summary: {
    grossVolumeInr: number;
    platformFeeRevenueInr: number;
    netHostEarningsInr: number;
    pendingPayoutsInr: number;
    settledPayoutsInr: number;
  };
  dailyRevenue: Array<{ date: string; grossInr: number; platformFeeInr: number }>;
  topHosts: Array<{
    hostUserId: string;
    hostName: string;
    bookingsCount: number;
    grossInr: number;
  }>;
}
