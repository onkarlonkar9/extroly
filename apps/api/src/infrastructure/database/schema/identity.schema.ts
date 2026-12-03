import type {
  AvailabilitySlot,
  ClientPlatform,
  ComfortTag,
  DiscoveryRadiusKm,
  MediaAssetStatus,
  MediaMimeType,
  MediaPurpose,
  PreferredGroupSize,
  ProfileVisibility,
  SessionRevokeReason,
  UserRole,
  UserStatus,
} from '@extroly/contracts';
import {
  boolean,
  char,
  date,
  integer,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { interests, neighborhoods } from './reference.schema';

/** Batch 02 tables. DDL source of truth: migrations/0002_identity_media.sql. */

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull(),
  passwordHash: text('password_hash'),
  dobDate: date('dob_date', { mode: 'string' }),
  role: varchar('role', { length: 24 }).$type<UserRole>().notNull().default('MEMBER'),
  status: varchar('status', { length: 24 }).$type<UserStatus>().notNull().default('UNVERIFIED'),
  suspendedUntil: timestamptz('suspended_until'),
  statusReason: varchar('status_reason', { length: 240 }),
  emailVerifiedAt: timestamptz('email_verified_at'),
  tosAcceptedAt: timestamptz('tos_accepted_at').notNull(),
  privacyAcceptedAt: timestamptz('privacy_accepted_at').notNull(),
  passwordChangedAt: timestamptz('password_changed_at'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
  deletedAt: timestamptz('deleted_at'),
  hardPurgeAt: timestamptz('hard_purge_at'),
});

export const userSessions = pgTable('user_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  tokenFamilyId: uuid('token_family_id').notNull(),
  refreshTokenHash: char('refresh_token_hash', { length: 64 }).notNull(),
  deviceName: varchar('device_name', { length: 80 }),
  platform: varchar('platform', { length: 16 })
    .$type<ClientPlatform>()
    .notNull()
    .default('UNKNOWN'),
  ipPrefix: varchar('ip_prefix', { length: 45 }),
  expiresAt: timestamptz('expires_at').notNull(),
  lastActiveAt: timestamptz('last_active_at').notNull().defaultNow(),
  revokedAt: timestamptz('revoked_at'),
  revokeReason: varchar('revoke_reason', { length: 32 }).$type<SessionRevokeReason>(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

export const mediaAssets = pgTable('media_assets', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerUserId: uuid('owner_user_id')
    .notNull()
    .references(() => users.id),
  purpose: varchar('purpose', { length: 24 }).$type<MediaPurpose>().notNull(),
  objectKey: varchar('object_key', { length: 255 }).notNull(),
  publicUrl: varchar('public_url', { length: 512 }).notNull(),
  mimeType: varchar('mime_type', { length: 32 }).$type<MediaMimeType>().notNull(),
  byteSize: integer('byte_size').notNull(),
  width: smallint('width'),
  height: smallint('height'),
  exifStripped: boolean('exif_stripped').notNull().default(false),
  status: varchar('status', { length: 16 }).$type<MediaAssetStatus>().notNull().default('PENDING'),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  confirmedAt: timestamptz('confirmed_at'),
});

export const userProfiles = pgTable('user_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  displayName: varchar('display_name', { length: 40 }).notNull(),
  bio: varchar('bio', { length: 180 }),
  avatarAssetId: uuid('avatar_asset_id').references(() => mediaAssets.id),
  neighborhoodId: uuid('neighborhood_id').references(() => neighborhoods.id),
  discoveryRadiusKm: smallint('discovery_radius_km')
    .$type<DiscoveryRadiusKm>()
    .notNull()
    .default(5),
  preferredGroupSize: varchar('preferred_group_size', { length: 20 })
    .$type<PreferredGroupSize>()
    .notNull()
    .default('ANY'),
  comfortTags: text('comfort_tags').array().$type<ComfortTag[]>().notNull().default([]),
  availabilitySlots: text('availability_slots')
    .array()
    .$type<AvailabilitySlot[]>()
    .notNull()
    .default([]),
  profileVisibility: varchar('profile_visibility', { length: 24 })
    .$type<ProfileVisibility>()
    .notNull()
    .default('CITY_MEMBERS'),
  lifetimeJoinsCount: integer('lifetime_joins_count').notNull().default(0),
  hostedCompletedCount: integer('hosted_completed_count').notNull().default(0),
  attendedCount: integer('attended_count').notNull().default(0),
  lateCancelCount30d: smallint('late_cancel_count_30d').notNull().default(0),
  hostingRestrictedUntil: timestamptz('hosting_restricted_until'),
  onboardingCompletedAt: timestamptz('onboarding_completed_at'),
  isVerifiedIdentity: boolean('is_verified_identity').notNull().default(false),
  verifiedHostBadge: boolean('verified_host_badge').notNull().default(false),
  ratingAvg: numeric('rating_avg', { precision: 3, scale: 2 }),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
});

export const userInterests = pgTable(
  'user_interests',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    interestId: uuid('interest_id')
      .notNull()
      .references(() => interests.id),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.interestId] })],
);
