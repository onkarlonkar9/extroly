import type {
  ActivityVisibility,
  AnnouncementAudience,
  BookingStatus,
  CheckInMethod,
  ClientPlatform,
  InviteType,
  KudosBadge,
  PaymentMethod,
  PayoutMethod,
  PayoutStatus,
  RefundPolicy,
  ReviewModerationStatus,
  SpontaneousMoodTag,
  SpontaneousStatus,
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

export interface ActivityPhase3Metadata {
  visibility: ActivityVisibility;
  waitlistEnabled: boolean;
  waitlistCount: number;
  isSpontaneous: boolean;
  isPaidExperience: boolean;
  refundPolicy: RefundPolicy;
  ratingAvg: number | null;
  reviewCount: number;
}
