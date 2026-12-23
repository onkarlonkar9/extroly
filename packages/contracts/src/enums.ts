/**
 * Canonical domain enumerations and tuple allowlists shared between @extroly/mobile and @extroly/api.
 * Every string literal matches PostgreSQL CHECK constraints in BACKEND_SCHEMA_API.md character-for-character.
 */

export const USER_ROLES = ['MEMBER', 'COMMUNITY_ADMIN', 'MODERATOR', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['UNVERIFIED', 'ACTIVE', 'SUSPENDED', 'BANNED', 'DELETED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const CLIENT_PLATFORMS = ['IOS', 'ANDROID', 'WEB_ADMIN', 'UNKNOWN'] as const;
export type ClientPlatform = (typeof CLIENT_PLATFORMS)[number];

export const PUSH_PLATFORMS = ['IOS', 'ANDROID'] as const;
export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

export const SESSION_REVOKE_REASONS = [
  'ROTATED',
  'LOGOUT',
  'PASSWORD_RESET',
  'TOKEN_REUSE',
  'SUSPENDED',
  'DELETED',
] as const;
export type SessionRevokeReason = (typeof SESSION_REVOKE_REASONS)[number];

export const OTP_PURPOSES = ['VERIFY_EMAIL', 'RESET_PASSWORD'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const PUNE_ZONES = ['EAST', 'WEST', 'CENTRAL', 'NORTH', 'SOUTH'] as const;
export type PuneZone = (typeof PUNE_ZONES)[number];

export const DISCOVERY_RADIUS_OPTIONS = [2, 5, 10, 20] as const;
export type DiscoveryRadiusKm = (typeof DISCOVERY_RADIUS_OPTIONS)[number];

export const PREFERRED_GROUP_SIZES = ['ANY', 'SMALL_2_4', 'MEDIUM_5_10', 'LARGE_10_PLUS'] as const;
export type PreferredGroupSize = (typeof PREFERRED_GROUP_SIZES)[number];

export const COMFORT_TAGS = [
  'beginner_friendly',
  'alcohol_free',
  'pet_friendly',
  'early_morning',
] as const;
export type ComfortTag = (typeof COMFORT_TAGS)[number];

export const ACTIVITY_VIBE_TAGS = [
  'beginner_friendly',
  'alcohol_free',
  'pet_friendly',
  'women_only',
] as const;
export type ActivityVibeTag = (typeof ACTIVITY_VIBE_TAGS)[number];

export const AVAILABILITY_SLOTS = [
  'weekday_mornings',
  'weekday_evenings',
  'weekend_mornings',
  'weekend_evenings',
] as const;
export type AvailabilitySlot = (typeof AVAILABILITY_SLOTS)[number];

export const PROFILE_VISIBILITIES = ['CITY_MEMBERS', 'SHARED_CONTEXT_ONLY'] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export const MEDIA_PURPOSES = [
  'AVATAR',
  'ACTIVITY_COVER',
  'COMMUNITY_COVER',
  'REPORT_EVIDENCE',
  'CHAT_MEDIA',
  'VERIFICATION_DOC',
] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

export const UPLOADABLE_MEDIA_PURPOSES = [
  'AVATAR',
  'ACTIVITY_COVER',
  'COMMUNITY_COVER',
  'REPORT_EVIDENCE',
  'CHAT_MEDIA',
  'VERIFICATION_DOC',
] as const;
export type UploadableMediaPurpose = (typeof UPLOADABLE_MEDIA_PURPOSES)[number];

export const MEDIA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type MediaMimeType = (typeof MEDIA_MIME_TYPES)[number];

export const MEDIA_ASSET_STATUSES = ['PENDING', 'ACTIVE', 'ORPHANED', 'PURGED'] as const;
export type MediaAssetStatus = (typeof MEDIA_ASSET_STATUSES)[number];

export const ACTIVITY_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'FULL',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const CREATABLE_ACTIVITY_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type CreatableActivityStatus = (typeof CREATABLE_ACTIVITY_STATUSES)[number];

export const RECURRENCE_RULES = ['NONE', 'DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY'] as const;
export type RecurrenceRule = (typeof RECURRENCE_RULES)[number];

export const JOIN_RULES = ['OPEN', 'APPROVAL_REQUIRED'] as const;
export type JoinRule = (typeof JOIN_RULES)[number];

export const SKILL_LEVELS = ['ALL_LEVELS', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export const COST_TYPES = ['FREE', 'SHARED_VENUE', 'PAID_EXPERIENCE'] as const;
export type CostType = (typeof COST_TYPES)[number];

export const CANCELLATION_REASONS = [
  'WEATHER',
  'EMERGENCY',
  'VENUE_UNAVAILABLE',
  'LOW_TURNOUT',
  'MODERATION_TAKEDOWN',
  'HOST_ACCOUNT_DELETED',
] as const;
export type CancellationReason = (typeof CANCELLATION_REASONS)[number];

export const HOST_CANCELLATION_REASONS = [
  'WEATHER',
  'EMERGENCY',
  'VENUE_UNAVAILABLE',
  'LOW_TURNOUT',
] as const;
export type HostCancellationReason = (typeof HOST_CANCELLATION_REASONS)[number];

export const PARTICIPANT_ROLES = ['HOST', 'PARTICIPANT'] as const;
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number];

export const PARTICIPANT_STATUSES = ['CONFIRMED', 'WAITLISTED', 'LEFT', 'REMOVED'] as const;
export type ParticipantStatus = (typeof PARTICIPANT_STATUSES)[number];

export const ATTENDANCE_STATUSES = ['UNKNOWN', 'ATTENDED', 'NO_SHOW'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const HOST_ATTENDANCE_MARKS = ['ATTENDED', 'NO_SHOW'] as const;
export type HostAttendanceMark = (typeof HOST_ATTENDANCE_MARKS)[number];

export const PARTICIPANT_REMOVAL_REASONS = [
  'DISRUPTIVE',
  'UNRESPONSIVE',
  'DUPLICATE',
  'OTHER',
] as const;
export type ParticipantRemovalReason = (typeof PARTICIPANT_REMOVAL_REASONS)[number];

export const JOIN_REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'WITHDRAWN',
  'EXPIRED_FULL',
  'EXPIRED_TIME',
] as const;
export type JoinRequestStatus = (typeof JOIN_REQUEST_STATUSES)[number];

export const FEEDBACK_DID_HAPPEN_OPTIONS = ['YES', 'HOST_NO_SHOW', 'CANCELLED_LATE'] as const;
export type FeedbackDidHappen = (typeof FEEDBACK_DID_HAPPEN_OPTIONS)[number];

export const FEEDBACK_MATCH_OPTIONS = ['YES', 'SOMEWHAT', 'NO'] as const;
export type FeedbackMatchedDescription = (typeof FEEDBACK_MATCH_OPTIONS)[number];

export const FEEDBACK_WELCOMING_OPTIONS = ['YES', 'NEUTRAL', 'UNCOMFORTABLE'] as const;
export type FeedbackGroupWelcoming = (typeof FEEDBACK_WELCOMING_OPTIONS)[number];

export const CONNECTION_REQUEST_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'WITHDRAWN',
] as const;
export type ConnectionRequestStatus = (typeof CONNECTION_REQUEST_STATUSES)[number];

export const CONVERSATION_TYPES = ['ACTIVITY_GROUP', 'DIRECT', 'COMMUNITY'] as const;
export type ConversationType = (typeof CONVERSATION_TYPES)[number];

export const CONVERSATION_STATUSES = ['ACTIVE', 'READ_ONLY', 'ARCHIVED', 'LOCKED'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const CONVERSATION_MEMBER_ROLES = ['HOST', 'MEMBER'] as const;
export type ConversationMemberRole = (typeof CONVERSATION_MEMBER_ROLES)[number];

export const CONVERSATION_MEMBERSHIP_STATUSES = ['ACTIVE', 'LEFT', 'REMOVED'] as const;
export type ConversationMembershipStatus = (typeof CONVERSATION_MEMBERSHIP_STATUSES)[number];

export const MESSAGE_KINDS = ['TEXT', 'SYSTEM', 'ANNOUNCEMENT'] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const SYSTEM_EVENT_TYPES = [
  'JOINED',
  'LEFT',
  'REMOVED',
  'SCHEDULE_UPDATED',
  'VENUE_UPDATED',
  'CANCELLED',
  'CONNECTED',
] as const;
export type SystemEventType = (typeof SYSTEM_EVENT_TYPES)[number];

export const MUTE_DURATIONS = ['8H', '1W', 'FOREVER', 'UNMUTE'] as const;
export type MuteDuration = (typeof MUTE_DURATIONS)[number];

export const COMMUNITY_JOIN_POLICIES = ['OPEN', 'APPROVAL_REQUIRED'] as const;
export type CommunityJoinPolicy = (typeof COMMUNITY_JOIN_POLICIES)[number];

export const COMMUNITY_VISIBILITIES = ['PUBLIC', 'PRIVATE', 'CLOSE_FRIENDS'] as const;
export type CommunityVisibility = (typeof COMMUNITY_VISIBILITIES)[number];

export const COMMUNITY_DISCOVERY_SCOPES = [
  'my',
  'public',
  'private',
  'close_friends',
  'activity_groups',
  'invitations',
  'pending_requests',
] as const;
export type CommunityDiscoveryScope = (typeof COMMUNITY_DISCOVERY_SCOPES)[number];

export const COMMUNITY_STATUSES = ['ACTIVE', 'PAUSED', 'ARCHIVED'] as const;
export type CommunityStatus = (typeof COMMUNITY_STATUSES)[number];

export const COMMUNITY_MEMBER_ROLES = ['ADMIN', 'MODERATOR', 'MEMBER'] as const;
export type CommunityMemberRole = (typeof COMMUNITY_MEMBER_ROLES)[number];

export const NOTIFICATION_CATEGORIES = [
  'ACTIVITIES',
  'REQUESTS',
  'SOCIAL',
  'COMMUNITIES',
  'SAFETY',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_TARGET_TYPES = [
  'ACTIVITY',
  'CONVERSATION',
  'PROFILE',
  'COMMUNITY',
  'REPORT',
] as const;
export type NotificationTargetType = (typeof NOTIFICATION_TARGET_TYPES)[number];

export const REPORT_TARGET_TYPES = ['USER', 'ACTIVITY', 'MESSAGE', 'COMMUNITY'] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  'HARASSMENT_FLIRTING',
  'PRIVATE_RESIDENCE',
  'FAKE_SCAM',
  'COMMERCIAL_SPAM',
  'INAPPROPRIATE_MESSAGE',
  'NO_SHOW_MISLEADING',
  'SUSPECTED_UNDERAGE',
  'OFFLINE_INCIDENT',
  'OTHER',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_SEVERITY_TIERS = ['P0', 'P1', 'P2'] as const;
export type ReportSeverityTier = (typeof REPORT_SEVERITY_TIERS)[number];

export const REPORT_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ACTION_TAKEN',
  'CLOSED_NO_VIOLATION',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const MODERATION_ACTION_TYPES = [
  'AUTO_PAUSE_VISIBILITY',
  'WARNING',
  'HIDE_ACTIVITY',
  'CANCEL_ACTIVITY',
  'SUSPEND_USER',
  'BAN_USER',
  'RESTORE',
  'DISMISS',
] as const;
export type ModerationActionType = (typeof MODERATION_ACTION_TYPES)[number];

export const MODERATION_RESOLVE_DECISIONS = [
  'WARNING',
  'HIDE_ACTIVITY',
  'CANCEL_ACTIVITY',
  'SUSPEND_USER',
  'BAN_USER',
  'DISMISS',
] as const;
export type ModerationResolveDecision = (typeof MODERATION_RESOLVE_DECISIONS)[number];

export const EXPLORE_DATE_WINDOWS = [
  'any',
  'today',
  'tonight',
  'tomorrow',
  'weekend',
  'custom',
] as const;
export type ExploreDateWindow = (typeof EXPLORE_DATE_WINDOWS)[number];

export const EXPLORE_COST_FILTERS = ['all', 'free', 'shared'] as const;
export type ExploreCostFilter = (typeof EXPLORE_COST_FILTERS)[number];

export const EXPLORE_JOIN_RULE_FILTERS = ['all', 'open'] as const;
export type ExploreJoinRuleFilter = (typeof EXPLORE_JOIN_RULE_FILTERS)[number];

export const EXPLORE_SORTS = [
  'recommended',
  'soonest',
  'nearest',
  'filling_fast',
  'newest',
  'popular',
] as const;
export type ExploreSort = (typeof EXPLORE_SORTS)[number];

export const MY_ACTIVITIES_TABS = ['upcoming', 'created', 'past'] as const;
export type MyActivitiesTab = (typeof MY_ACTIVITIES_TABS)[number];

export const MAP_RESPONSE_MODES = ['PINS', 'CLUSTERS'] as const;
export type MapResponseMode = (typeof MAP_RESPONSE_MODES)[number];

export const CONNECTION_DIRECTIONS = ['received', 'sent'] as const;
export type ConnectionDirection = (typeof CONNECTION_DIRECTIONS)[number];

export const INBOX_FILTERS = ['all', 'activity_group', 'community', 'direct'] as const;
export type InboxFilter = (typeof INBOX_FILTERS)[number];

export const NOTIFICATION_FILTERS = ['all', 'activities', 'requests', 'communities'] as const;
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

export const ACTIVITY_VISIBILITIES = [
  'PUBLIC',
  'PRIVATE',
  'CONNECTIONS',
  'COMMUNITY_ONLY',
  'UNLISTED',
] as const;
export type ActivityVisibility = (typeof ACTIVITY_VISIBILITIES)[number];

export const ACTIVITY_INVITE_ACCESS_MODES = ['DIRECT_JOIN', 'APPROVAL_REQUIRED'] as const;
export type ActivityInviteAccessMode = (typeof ACTIVITY_INVITE_ACCESS_MODES)[number];

export const SPONTANEOUS_MOOD_TAGS = [
  'coffee',
  'walk',
  'badminton',
  'board_games',
  'coworking',
  'chill',
] as const;
export type SpontaneousMoodTag = (typeof SPONTANEOUS_MOOD_TAGS)[number];

export const SPONTANEOUS_STATUSES = ['ACTIVE', 'EXPIRED', 'MATCHED', 'CANCELLED'] as const;
export type SpontaneousStatus = (typeof SPONTANEOUS_STATUSES)[number];

export const INVITE_TYPES = ['QR_CODE', 'SHARE_LINK', 'ACTIVITY_INVITE'] as const;
export type InviteType = (typeof INVITE_TYPES)[number];

export const CHECK_IN_METHODS = ['CODE', 'QR', 'HOST'] as const;
export type CheckInMethod = (typeof CHECK_IN_METHODS)[number];

export const REFUND_POLICIES = ['FLEXIBLE_24H', 'MODERATE_12H', 'STRICT', 'NONE'] as const;
export type RefundPolicy = (typeof REFUND_POLICIES)[number];

export const VERIFICATION_TYPES = ['IDENTITY_KYC', 'HOST_VERIFICATION'] as const;
export type VerificationType = (typeof VERIFICATION_TYPES)[number];

export const VERIFICATION_STATUSES = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const VERIFICATION_DOC_TYPES = [
  'AADHAAR_MASKED',
  'PAN',
  'PASSPORT',
  'DRIVING_LICENSE',
] as const;
export type VerificationDocType = (typeof VERIFICATION_DOC_TYPES)[number];

export const PAYOUT_METHODS = ['UPI', 'BANK_ACCOUNT'] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

export const BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'FAILED',
  'REFUND_REQUESTED',
  'REFUNDED',
  'CANCELLED',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_REFUND_STATUSES = ['NONE', 'PENDING', 'PROCESSED', 'FAILED', 'UNVERIFIED'] as const;
export type BookingRefundStatus = (typeof BOOKING_REFUND_STATUSES)[number];

export const PAYMENT_METHODS = ['UPI', 'CARD', 'NETBANKING', 'WALLET', 'FREE'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYOUT_STATUSES = ['PENDING', 'PROCESSING', 'SETTLED', 'FAILED'] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const REVIEW_MODERATION_STATUSES = ['VISIBLE', 'FLAGGED', 'REMOVED'] as const;
export type ReviewModerationStatus = (typeof REVIEW_MODERATION_STATUSES)[number];

export const KUDOS_BADGES = [
  'GREAT_HOST',
  'WARM_WELCOME',
  'PUNCTUAL',
  'GREAT_CONVERSATION',
  'SAFE_ORGANIZER',
] as const;
export type KudosBadge = (typeof KUDOS_BADGES)[number];

export const ANNOUNCEMENT_AUDIENCES = [
  'ALL',
  'HOSTS',
  'PUNE_EAST',
  'PUNE_WEST',
  'NEW_USERS',
] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export const SUPPORT_TICKET_CATEGORIES = [
  'ACCOUNT',
  'SAFETY',
  'PAYMENTS',
  'BUG',
  'FEEDBACK',
  'OTHER',
] as const;
export type SupportTicketCategory = (typeof SUPPORT_TICKET_CATEGORIES)[number];

export const SUPPORT_TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export const ACTIVITY_INVITATION_STATUSES = ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED'] as const;
export type ActivityInvitationStatus = (typeof ACTIVITY_INVITATION_STATUSES)[number];

export const COMMUNITY_JOIN_REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
] as const;
export type CommunityJoinRequestStatus = (typeof COMMUNITY_JOIN_REQUEST_STATUSES)[number];

export const COMMUNITY_INVITE_STATUSES = ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'] as const;
export type CommunityInviteStatus = (typeof COMMUNITY_INVITE_STATUSES)[number];

export const EXPERIENCE_SESSION_STATUSES = ['SCHEDULED', 'FULL', 'COMPLETED', 'CANCELLED'] as const;
export type ExperienceSessionStatus = (typeof EXPERIENCE_SESSION_STATUSES)[number];

export const REFERRAL_REWARD_TYPES = ['CREDIT_INR', 'HOST_FEE_WAIVER', 'BADGE'] as const;
export type ReferralRewardType = (typeof REFERRAL_REWARD_TYPES)[number];

export const REFERRAL_REWARD_STATUSES = ['PENDING', 'EARNED', 'REDEEMED'] as const;
export type ReferralRewardStatus = (typeof REFERRAL_REWARD_STATUSES)[number];
