import { Injectable, Logger } from '@nestjs/common';
import {
  containsResidentialKeywords,
  ERROR_CODES,
  type ValidationDetail,
} from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { createHash, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { DomainException } from '../../common/exceptions/domain.exception';
import { apiPage } from '../../common/pagination/api-page';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { MediaService } from '../media/media.service';
import type { ActivitiesMeQuery } from './dto/activities-me-query.dto';
import type { CreateActivityInput } from './dto/create-activity.dto';
import type { UpdateActivityInput } from './dto/update-activity.dto';
import type { CancelActivityInput } from './dto/cancel-activity.dto';
import type { ActivitySystemChatEvent } from './activity-events';
import {
  mapActivitySummary,
  type ActivitySummaryDto,
  type ActivitySummaryRow,
} from '../discovery/mappers/activity-summary.mapper';

interface MineActivityRow extends ActivitySummaryRow {
  pendingRequestCount: number;
}

interface ActivitiesCursor {
  v: 1;
  tab: ActivitiesMeQuery['tab'];
  id: string;
  startsAt: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MIN_START_LEAD_MS = 30 * 60 * 1000;
const MAX_START_HORIZON_MS = 60 * 24 * 60 * 60 * 1000;
const MAX_ACTIVITY_DURATION_MS = 12 * 60 * 60 * 1000;
const IDEMPOTENCY_TTL_SECONDS = 5 * 60;

interface CreatedActivity {
  id: string;
  status: string;
  joinedCount: number;
  conversationId: string | null;
  startTime: Date;
}

interface SystemMessageReference {
  messageId: string;
  eventType: ActivitySystemChatEvent['eventType'];
  body: string;
  createdAt: Date;
}

interface IdempotencyRecord {
  payloadHash: string;
  state: 'IN_PROGRESS' | 'COMPLETE';
  ownerToken?: string;
  response?: Record<string, unknown>;
}

interface IdempotencyReservation {
  key: string;
  payloadHash: string;
  ownerToken: string;
  cachedResponse?: Record<string, unknown>;
}

interface LockedActivityForWrite {
  id: string;
  hostUserId: string;
  title: string;
  status: string;
  joinedCount: number;
  maxParticipants: number;
  startTime: Date;
  endTime: Date;
  venueName: string;
  venueAddress: string;
  lat: number;
  lng: number;
  meetingPointInstructions: string | null;
  isPublicVenueConfirmed: boolean;
  categoryId: string;
  neighborhoodId: string;
  coverAssetId: string | null;
  communityId: string | null;
  costType: string;
  costAmountInr: number | null;
  costNote: string | null;
}

function validationFailure(field: string, message: string): DomainException {
  const detail: ValidationDetail = { field, message };
  return new DomainException(ERROR_CODES.VALIDATION_ERROR, 'Validation failed.', [detail]);
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${canonicalJson(child)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function invalidCursor(): DomainException {
  return new DomainException(
    ERROR_CODES.INVALID_CURSOR,
    'This activities cursor is invalid. Refresh the list.',
  );
}

function decodeCursor(value: string, tab: ActivitiesMeQuery['tab']): ActivitiesCursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw invalidCursor();
    const buffer = Buffer.from(value, 'base64url');
    if (buffer.length > 192 || buffer.toString('base64url') !== value) throw invalidCursor();
    const parsed: unknown = JSON.parse(buffer.toString('utf8'));
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed) ||
      !('v' in parsed) ||
      parsed.v !== 1 ||
      !('tab' in parsed) ||
      parsed.tab !== tab ||
      !('id' in parsed) ||
      typeof parsed.id !== 'string' ||
      !UUID_PATTERN.test(parsed.id) ||
      !('startsAt' in parsed) ||
      typeof parsed.startsAt !== 'string' ||
      !ISO_PATTERN.test(parsed.startsAt) ||
      Number.isNaN(Date.parse(parsed.startsAt)) ||
      new Date(parsed.startsAt).toISOString() !== parsed.startsAt
    ) {
      throw invalidCursor();
    }
    return { v: 1, tab, id: parsed.id, startsAt: parsed.startsAt };
  } catch {
    throw invalidCursor();
  }
}

function encodeCursor(tab: ActivitiesMeQuery['tab'], row: MineActivityRow): string {
  const startsAt =
    row.startTime instanceof Date
      ? row.startTime.toISOString()
      : new Date(row.startTime).toISOString();
  return Buffer.from(
    JSON.stringify({ v: 1, tab, id: row.id, startsAt } satisfies ActivitiesCursor),
  ).toString('base64url');
}

function viewerFilter(tab: ActivitiesMeQuery['tab'], viewerId: string) {
  switch (tab) {
    case 'created':
      return sql`a.host_user_id = ${viewerId}::uuid`;
    case 'upcoming':
      return sql`a.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS')
        AND a.end_time >= NOW()
        AND (
          a.host_user_id = ${viewerId}::uuid
          OR viewer_participant.status = 'CONFIRMED'
          OR viewer_request.status = 'PENDING'
        )`;
    case 'past':
      return sql`a.status <> 'DRAFT'
        AND (a.host_user_id = ${viewerId}::uuid OR viewer_participant.status IN ('CONFIRMED', 'LEFT'))
        AND (a.end_time < NOW() OR a.status IN ('COMPLETED', 'CANCELLED', 'EXPIRED'))`;
  }
}

@Injectable()
export class ActivitiesService {
  private readonly logger = new Logger(ActivitiesService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly media: MediaService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
  ) {}

  async getHostableCommunities(viewerId: string) {
    const result = await this.database.db.execute<{
      id: string;
      slug: string;
      name: string;
      isSeedCurated: boolean;
    }>(sql`
      SELECT community.id, community.slug, community.name,
             community.is_seed_curated AS "isSeedCurated"
      FROM communities AS community
      LEFT JOIN community_members AS membership
        ON membership.community_id = community.id
        AND membership.user_id = ${viewerId}::uuid
      INNER JOIN users AS caller ON caller.id = ${viewerId}::uuid
      WHERE community.status = 'ACTIVE' AND community.deleted_at IS NULL
        AND (membership.role = 'ADMIN' OR caller.role = 'ADMIN')
      ORDER BY community.name ASC`);
    return result.rows;
  }

  async create(viewerId: string, input: CreateActivityInput, idempotencyKey?: string) {
    const idempotency = idempotencyKey
      ? await this.reserveIdempotency(viewerId, idempotencyKey, input)
      : undefined;
    if (idempotency?.cachedResponse) return idempotency.cachedResponse;
    try {
      if (input.coverAssetId) {
        await this.media.assertOwnedActiveAsset(input.coverAssetId, viewerId, 'ACTIVITY_COVER');
      }

      const { response, event } = await this.inTransaction(async (client) => {
        const profileResult = await client.query<{
          emailVerifiedAt: Date | null;
          createdAt: Date;
          attendedCount: number;
          hostingRestrictedUntil: Date | null;
          role: string;
        }>(
          `SELECT users.email_verified_at AS "emailVerifiedAt",
                  users.created_at AS "createdAt",
                  users.role,
                  profile.attended_count AS "attendedCount",
                  profile.hosting_restricted_until AS "hostingRestrictedUntil"
           FROM users
           INNER JOIN user_profiles AS profile ON profile.user_id = users.id
           WHERE users.id = $1 AND users.status = 'ACTIVE' AND users.deleted_at IS NULL
           FOR UPDATE OF users, profile`,
          [viewerId],
        );
        const account = profileResult.rows[0];
        if (!account)
          throw new DomainException(ERROR_CODES.PROFILE_UNAVAILABLE, 'Profile unavailable.');
        if (!account.emailVerifiedAt) {
          throw new DomainException(
            ERROR_CODES.EMAIL_UNVERIFIED,
            'Verify your email before creating an activity.',
          );
        }
        if (
          account.hostingRestrictedUntil &&
          account.hostingRestrictedUntil.getTime() > Date.now()
        ) {
          throw new DomainException(
            ERROR_CODES.HOSTING_LIMIT_EXCEEDED,
            'Hosting is temporarily paused after recent late cancellations.',
          );
        }

        const isPublishing = input.status === 'PUBLISHED';
        const community = input.communityId
          ? await this.authorizeCommunity(client, viewerId, input.communityId)
          : undefined;
        if (input.maxParticipants > 30 && !community?.canHost50) {
          throw new DomainException(
            ERROR_CODES.CAPACITY_LIMIT_EXCEEDED,
            'Capacities above 30 are reserved for admins of curated communities.',
            [
              {
                field: 'maxParticipants',
                message: 'Maximum capacity is 30 for peer-hosted plans.',
              },
            ],
          );
        }

        this.assertSafeVenue(input.venueName, input.venueAddress, input.meetingPointInstructions);
        this.assertCreateSchedule(input.startTime, input.endTime);
        this.assertCostRules(input.costType, input.costAmountInr, input.costNote);
        await this.assertReferenceRows(client, input.categoryId, input.neighborhoodId);
        if (input.coverAssetId) {
          const asset = await client.query(
            `SELECT 1 FROM media_assets
             WHERE id = $1 AND owner_user_id = $2 AND purpose = 'ACTIVITY_COVER'
               AND status = 'ACTIVE' AND exif_stripped = TRUE
             FOR SHARE`,
            [input.coverAssetId, viewerId],
          );
          if (!asset.rowCount) {
            throw new DomainException(
              ERROR_CODES.ASSET_NOT_OWNED,
              'Choose a confirmed activity cover.',
            );
          }
        }

        if (
          isPublishing &&
          new Date(account.createdAt).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000 &&
          Number(account.attendedCount) === 0
        ) {
          const activePlans = await client.query<{ count: number }>(
            `SELECT COUNT(*)::integer AS count FROM activities
             WHERE host_user_id = $1 AND status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS')
               AND end_time >= NOW() AND deleted_at IS NULL`,
            [viewerId],
          );
          if (Number(activePlans.rows[0]?.count ?? 0) >= 1) {
            throw new DomainException(
              ERROR_CODES.HOSTING_LIMIT_EXCEEDED,
              'New hosts can publish one upcoming plan until they have attended an activity.',
            );
          }
        }

        const startTime = new Date(input.startTime);
        const endTime = input.endTime
          ? new Date(input.endTime)
          : new Date(startTime.getTime() + 2 * 60 * 60 * 1000);
        const inserted = await client.query<CreatedActivity>(
          `INSERT INTO activities (
             host_user_id, category_id, community_id, neighborhood_id, cover_asset_id,
             title, description, guidelines, join_rule, skill_level, cost_type,
             cost_amount_inr, cost_note, vibe_tags, start_time, end_time,
             venue_name, venue_address, venue_location, meeting_point_instructions,
             is_public_venue_confirmed, max_participants, joined_count, status,
             visibility, waitlist_enabled, is_paid_experience, refund_policy,
             recurrence_rule, recurrence_count, recurrence_until
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, NULLIF($8, ''), $9, $10, $11,
             $12, NULLIF($13, ''), $14::text[], $15, $16, $17, $18,
             ST_SetSRID(ST_MakePoint($19, $20), 4326)::geography, NULLIF($21, ''),
             TRUE, $22, 1, $23,
             $24, $25, $26, $27, $28, $29, $30
           )
           RETURNING id, status, joined_count AS "joinedCount", start_time AS "startTime"`,
          [
            viewerId,
            input.categoryId,
            input.communityId ?? null,
            input.neighborhoodId,
            input.coverAssetId ?? null,
            input.title,
            input.description,
            input.guidelines ?? '',
            input.joinRule,
            input.skillLevel,
            input.costType,
            input.costAmountInr ?? null,
            input.costNote ?? '',
            input.vibeTags ?? [],
            startTime,
            endTime,
            input.venueName,
            input.venueAddress,
            input.lng,
            input.lat,
            input.meetingPointInstructions ?? '',
            input.maxParticipants,
            input.status,
            input.visibility ?? 'PUBLIC',
            input.waitlistEnabled ?? true,
            input.isPaidExperience ?? input.costType === 'PAID_EXPERIENCE',
            input.refundPolicy ?? 'FLEXIBLE_24H',
            input.recurrence?.rule ?? 'NONE',
            input.recurrence?.count ?? null,
            input.recurrence?.until ?? null,
          ],
        );
        const activity = inserted.rows[0];
        if (!activity) {
          throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create the activity.');
        }

        if (input.status === 'PUBLISHED') {
          await client.query(
            `INSERT INTO activity_participants (activity_id, user_id, role, status)
             VALUES ($1, $2, 'HOST', 'CONFIRMED')
             ON CONFLICT (activity_id, user_id) DO NOTHING`,
            [activity.id, viewerId],
          );
        }
        const conversation = await client.query<{ id: string }>(
          `INSERT INTO conversations (type, activity_id, status)
           VALUES ('ACTIVITY_GROUP', $1, 'ACTIVE')
           ON CONFLICT (activity_id) WHERE activity_id IS NOT NULL DO UPDATE SET updated_at = NOW()
           RETURNING id`,
          [activity.id],
        );
        const conversationId = conversation.rows[0]?.id ?? null;
        if (!conversationId) {
          throw new DomainException(
            ERROR_CODES.INTERNAL_ERROR,
            'Could not create the activity chat.',
          );
        }
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
           VALUES ($1, $2, 'HOST', 'ACTIVE')
           ON CONFLICT (conversation_id, user_id) DO UPDATE
           SET role = 'HOST', membership_status = 'ACTIVE', left_at = NULL`,
          [conversationId, viewerId],
        );

        return {
          response: {
            id: activity.id,
            status: activity.status,
            joinedCount: Number(activity.joinedCount),
            conversationId,
            startTime: activity.startTime,
          },
          event:
            input.status === 'PUBLISHED'
              ? {
                  name: 'activity.published',
                  payload: {
                    activityId: activity.id,
                    activityTitle: input.title,
                    hostUserId: viewerId,
                    communityId: input.communityId ?? null,
                    conversationId,
                  },
                }
              : undefined,
        };
      });

      if (idempotency) await this.completeIdempotency(idempotency, response);
      if (event) this.emitAfterCommit(event.name, event.payload);
      return response;
    } catch (error) {
      if (idempotency) await this.releaseIdempotency(idempotency);
      throw error;
    }
  }

  async update(viewerId: string, activityId: string, input: UpdateActivityInput) {
    if (input.coverAssetId) {
      await this.media.assertOwnedActiveAsset(input.coverAssetId, viewerId, 'ACTIVITY_COVER');
    }
    const result = await this.inTransaction(async (client) => {
      const activity = await this.lockActivityForWrite(client, activityId);
      this.assertHostWriteAccess(activity, viewerId);
      if (!['DRAFT', 'PUBLISHED', 'FULL'].includes(activity.status)) {
        throw new DomainException(
          ERROR_CODES.ALREADY_ENDED,
          'This activity can no longer be edited.',
        );
      }
      if (activity.status !== 'DRAFT' && activity.startTime.getTime() <= Date.now()) {
        throw new DomainException(
          ERROR_CODES.ALREADY_STARTED,
          'An activity cannot be edited after it starts.',
        );
      }

      const nextVenueName = input.venueName ?? activity.venueName;
      const nextVenueAddress = input.venueAddress ?? activity.venueAddress;
      const nextInstructions =
        input.meetingPointInstructions === undefined
          ? activity.meetingPointInstructions
          : input.meetingPointInstructions;
      this.assertSafeVenue(nextVenueName, nextVenueAddress, nextInstructions);

      const nextStart = input.startTime ? new Date(input.startTime) : new Date(activity.startTime);
      const nextEnd = input.endTime ? new Date(input.endTime) : new Date(activity.endTime);
      this.assertUpdatedSchedule(nextStart, nextEnd, input.startTime !== undefined);
      const nextCapacity = input.maxParticipants ?? Number(activity.maxParticipants);
      if (nextCapacity < Number(activity.joinedCount)) {
        throw new DomainException(
          ERROR_CODES.CAPACITY_TOO_LOW,
          'Capacity cannot be lower than the number of confirmed participants.',
          [{ field: 'maxParticipants', message: `Minimum capacity is ${activity.joinedCount}.` }],
        );
      }

      const nextCostType = input.costType ?? activity.costType;
      const nextCostAmount =
        input.costAmountInr === undefined ? activity.costAmountInr : input.costAmountInr;
      const nextCostNote = input.costNote === undefined ? activity.costNote : input.costNote;
      this.assertCostRules(nextCostType, nextCostAmount, nextCostNote ?? undefined);

      const nextCommunityId =
        input.communityId === undefined ? activity.communityId : input.communityId;
      const community = nextCommunityId
        ? await this.authorizeCommunity(client, viewerId, nextCommunityId)
        : undefined;
      if (nextCapacity > 30 && !community?.canHost50) {
        throw new DomainException(
          ERROR_CODES.CAPACITY_LIMIT_EXCEEDED,
          'Capacities above 30 are reserved for admins of curated communities.',
          [{ field: 'maxParticipants', message: 'Maximum capacity is 30 for peer-hosted plans.' }],
        );
      }

      const venueChanged =
        (input.venueName !== undefined && input.venueName !== activity.venueName) ||
        (input.venueAddress !== undefined && input.venueAddress !== activity.venueAddress) ||
        (input.lat !== undefined && input.lat !== Number(activity.lat)) ||
        (input.lng !== undefined && input.lng !== Number(activity.lng)) ||
        (input.meetingPointInstructions !== undefined &&
          input.meetingPointInstructions !== activity.meetingPointInstructions);
      const scheduleChanged =
        (input.startTime !== undefined &&
          new Date(input.startTime).getTime() !== activity.startTime.getTime()) ||
        (input.endTime !== undefined &&
          new Date(input.endTime).getTime() !== activity.endTime.getTime());
      const notifiableChange = venueChanged || scheduleChanged;
      if (
        notifiableChange &&
        Number(activity.joinedCount) > 1 &&
        input.confirmNotifyParticipants !== true
      ) {
        throw new DomainException(
          ERROR_CODES.CONFIRM_IMPACT_REQUIRED,
          'Confirm that participants should be notified about this time or venue change.',
          [
            {
              field: 'confirmNotifyParticipants',
              message: 'Confirmation is required when participants have joined.',
            },
          ],
        );
      }

      await this.assertReferenceRows(
        client,
        input.categoryId ?? activity.categoryId,
        input.neighborhoodId ?? activity.neighborhoodId,
      );
      if (input.coverAssetId) {
        const asset = await client.query(
          `SELECT 1 FROM media_assets
           WHERE id = $1 AND owner_user_id = $2 AND purpose = 'ACTIVITY_COVER'
             AND status = 'ACTIVE' AND exif_stripped = TRUE FOR SHARE`,
          [input.coverAssetId, viewerId],
        );
        if (!asset.rowCount) {
          throw new DomainException(
            ERROR_CODES.ASSET_NOT_OWNED,
            'Choose a confirmed activity cover.',
          );
        }
      }

      const assignments: string[] = [];
      const values: unknown[] = [];
      const bind = (value: unknown) => {
        values.push(value);
        return `$${values.length}`;
      };
      const fields: Array<[keyof UpdateActivityInput, string]> = [
        ['title', 'title'],
        ['categoryId', 'category_id'],
        ['description', 'description'],
        ['guidelines', 'guidelines'],
        ['joinRule', 'join_rule'],
        ['startTime', 'start_time'],
        ['endTime', 'end_time'],
        ['neighborhoodId', 'neighborhood_id'],
        ['venueName', 'venue_name'],
        ['venueAddress', 'venue_address'],
        ['meetingPointInstructions', 'meeting_point_instructions'],
        ['isPublicVenueConfirmed', 'is_public_venue_confirmed'],
        ['maxParticipants', 'max_participants'],
        ['skillLevel', 'skill_level'],
        ['costType', 'cost_type'],
        ['costAmountInr', 'cost_amount_inr'],
        ['costNote', 'cost_note'],
        ['coverAssetId', 'cover_asset_id'],
        ['communityId', 'community_id'],
        ['visibility', 'visibility'],
        ['waitlistEnabled', 'waitlist_enabled'],
      ];
      for (const [field, column] of fields) {
        const value = input[field];
        if (value !== undefined) assignments.push(`${column} = ${bind(value)}`);
      }
      if (input.recurrence !== undefined) {
        const rule = input.recurrence.rule ?? 'NONE';
        assignments.push(`recurrence_rule = ${bind(rule)}`);
        assignments.push(`recurrence_count = ${bind(input.recurrence.count ?? null)}`);
        assignments.push(`recurrence_until = ${bind(input.recurrence.until ?? null)}`);
      }
      if (input.vibeTags !== undefined)
        assignments.push(`vibe_tags = ${bind(input.vibeTags)}::text[]`);
      if (input.lat !== undefined && input.lng !== undefined) {
        const lng = bind(input.lng);
        const lat = bind(input.lat);
        assignments.push(
          `venue_location = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`,
        );
      }
      assignments.push(`status = CASE
        WHEN joined_count >= ${bind(nextCapacity)} THEN 'FULL'
        WHEN status = 'FULL' THEN 'PUBLISHED'
        ELSE status END`);
      assignments.push('updated_at = NOW()');

      const updated = await client.query<{ status: string; joinedCount: number }>(
        `UPDATE activities SET ${assignments.join(', ')}
         WHERE id = ${bind(activityId)} AND host_user_id = ${bind(viewerId)}
           AND deleted_at IS NULL
         RETURNING status, joined_count AS "joinedCount"`,
        values,
      );
      if (!updated.rowCount) {
        throw new DomainException(
          ERROR_CODES.ACTIVITY_UNAVAILABLE,
          'This activity is unavailable.',
        );
      }

      let conversationId: string | null = null;
      let systemMessage: SystemMessageReference | undefined;
      let participantUserIds: string[] = [];
      if (activity.status !== 'DRAFT') {
        const members = await client.query<{ id: string; userId: string }>(
          `SELECT conversation.id, participant.user_id AS "userId"
           FROM conversations AS conversation
           LEFT JOIN activity_participants AS participant
             ON participant.activity_id = conversation.activity_id
             AND participant.status = 'CONFIRMED'
           WHERE conversation.activity_id = $1 AND conversation.type = 'ACTIVITY_GROUP'`,
          [activityId],
        );
        conversationId = members.rows[0]?.id ?? null;
        participantUserIds = [
          ...new Set(members.rows.flatMap((row) => (row.userId ? [row.userId] : []))),
        ];
        if (Number(activity.joinedCount) > 1 && !conversationId) {
          throw new DomainException(
            ERROR_CODES.INTERNAL_ERROR,
            'The activity chat is unavailable, so participants cannot be notified.',
          );
        }
        if (notifiableChange && Number(activity.joinedCount) > 1 && conversationId) {
          systemMessage = await this.writeActivitySystemMessage(
            client,
            conversationId,
            scheduleChanged ? 'SCHEDULE_UPDATED' : 'VENUE_UPDATED',
            'The host updated the activity time or venue. Please review the latest plan.',
            viewerId,
          );
        }
      }

      const changedFields = Object.keys(input).filter((key) => key !== 'confirmNotifyParticipants');
      return {
        response: {
          id: activityId,
          status: updated.rows[0]?.status,
          joinedCount: Number(updated.rows[0]?.joinedCount ?? activity.joinedCount),
          conversationId,
        },
        event: {
          activityId,
          activityTitle: activity.title,
          hostUserId: viewerId,
          participantUserIds,
          changedFields,
          conversationId,
        },
        ...(systemMessage && conversationId
          ? {
              systemChat: {
                activityId,
                activityTitle: activity.title,
                conversationId,
                activityUpdatedFields: changedFields,
                ...systemMessage,
              } satisfies ActivitySystemChatEvent,
            }
          : {}),
      };
    });
    this.emitAfterCommit('activity.updated', result.event);
    if (result.systemChat) this.emitActivitySystemChat(result.systemChat);
    return result.response;
  }

  async cancel(viewerId: string, activityId: string, input: CancelActivityInput) {
    const result = await this.inTransaction(async (client) => {
      const activity = await this.lockActivityForWrite(client, activityId);
      this.assertHostWriteAccess(activity, viewerId);
      if (
        !['PUBLISHED', 'FULL', 'IN_PROGRESS'].includes(activity.status) ||
        activity.endTime.getTime() <= Date.now()
      ) {
        throw new DomainException(
          ERROR_CODES.ALREADY_ENDED,
          'This activity can no longer be cancelled.',
        );
      }

      const participants = await client.query<{ userId: string }>(
        `SELECT user_id AS "userId" FROM activity_participants
         WHERE activity_id = $1 AND role = 'PARTICIPANT' AND status = 'CONFIRMED'`,
        [activityId],
      );
      const cancelled = await client.query<{ cancelledAt: Date }>(
        `UPDATE activities
         SET status = 'CANCELLED', cancellation_reason = $2,
             cancellation_note = NULLIF($3, ''), cancelled_at = NOW(),
             archived_at = NOW() + INTERVAL '24 hours', updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING cancelled_at AS "cancelledAt"`,
        [activityId, input.reason, input.note ?? ''],
      );
      const cancelledAt = cancelled.rows[0]?.cancelledAt;
      if (!cancelledAt)
        throw new DomainException(
          ERROR_CODES.ACTIVITY_UNAVAILABLE,
          'This activity is unavailable.',
        );

      await client.query(
        `UPDATE activity_join_requests
         SET status = 'EXPIRED_TIME', reviewed_at = NOW(), updated_at = NOW()
         WHERE activity_id = $1 AND status = 'PENDING'`,
        [activityId],
      );
      const chat = await client.query<{ id: string }>(
        `UPDATE conversations SET status = 'READ_ONLY', updated_at = NOW()
         WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP' RETURNING id`,
        [activityId],
      );
      const conversationId = chat.rows[0]?.id ?? null;
      const systemMessage = conversationId
        ? await this.writeActivitySystemMessage(
            client,
            conversationId,
            'CANCELLED',
            'The host cancelled this activity.',
            viewerId,
          )
        : undefined;

      const lateCancellation =
        activity.startTime.getTime() > Date.now() &&
        activity.startTime.getTime() - Date.now() < 4 * 60 * 60 * 1000 &&
        Number(activity.joinedCount) >= 3;
      let lateCancelCount30d = 0;
      if (lateCancellation) {
        await client.query(
          `INSERT INTO activity_host_cancellations (activity_id, host_user_id)
           VALUES ($1, $2) ON CONFLICT (activity_id) DO NOTHING`,
          [activityId, viewerId],
        );
        const count = await client.query<{ count: number }>(
          `SELECT COUNT(*)::integer AS count FROM activity_host_cancellations
           WHERE host_user_id = $1 AND created_at >= NOW() - INTERVAL '30 days'`,
          [viewerId],
        );
        lateCancelCount30d = Number(count.rows[0]?.count ?? 0);
        await client.query(
          `UPDATE user_profiles
           SET late_cancel_count_30d = $2,
               hosting_restricted_until = CASE WHEN $2 >= 3
                 THEN NOW() + INTERVAL '14 days' ELSE hosting_restricted_until END,
               updated_at = NOW()
           WHERE user_id = $1`,
          [viewerId, lateCancelCount30d],
        );
      }

      return {
        response: { status: 'CANCELLED' as const, cancelledAt },
        event: {
          activityId,
          activityTitle: activity.title,
          hostUserId: viewerId,
          participantUserIds: participants.rows.map((row) => row.userId),
          conversationId,
          cancelledAt,
          reason: input.reason,
          note: input.note ?? null,
          lateCancellation,
          lateCancelCount30d,
          criticalEmail:
            activity.startTime.getTime() > Date.now() &&
            activity.startTime.getTime() - Date.now() < 4 * 60 * 60 * 1000,
        },
        ...(systemMessage && conversationId
          ? {
              systemChat: {
                activityId,
                activityTitle: activity.title,
                conversationId,
                ...systemMessage,
              } satisfies ActivitySystemChatEvent,
            }
          : {}),
      };
    });
    this.emitAfterCommit('activity.cancelled', result.event);
    if (result.systemChat) this.emitActivitySystemChat(result.systemChat);
    return result.response;
  }

  async deleteDraft(viewerId: string, activityId: string) {
    return this.inTransaction(async (client) => {
      const activity = await this.lockActivityForWrite(client, activityId);
      this.assertHostWriteAccess(activity, viewerId);
      if (activity.status !== 'DRAFT') {
        throw new DomainException(
          ERROR_CODES.MUST_CANCEL_PUBLISHED,
          'Published activities must be cancelled instead of deleted.',
        );
      }
      await client.query(
        `UPDATE activities SET deleted_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND status = 'DRAFT' AND deleted_at IS NULL`,
        [activityId],
      );
      return { deleted: true as const };
    });
  }

  private async inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const value = await work(client);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async reserveIdempotency(
    viewerId: string,
    rawKey: string,
    input: CreateActivityInput,
  ): Promise<IdempotencyReservation> {
    const keyValue = rawKey.trim();
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(keyValue)) {
      throw validationFailure(
        'Idempotency-Key',
        'Use 1 to 128 letters, numbers, dots, underscores, colons, or hyphens.',
      );
    }
    const keyHash = createHash('sha256').update(`${viewerId}:${keyValue}`).digest('hex');
    const key = `activities:create:idempotency:${keyHash}`;
    const payloadHash = createHash('sha256').update(canonicalJson(input)).digest('hex');
    const ownerToken = randomUUID();
    const readExisting = async (): Promise<IdempotencyReservation | undefined> => {
      const raw = await this.redis.client.get(key);
      if (!raw) return undefined;
      let record: IdempotencyRecord;
      try {
        record = JSON.parse(raw) as IdempotencyRecord;
      } catch {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          'This idempotency key is already being processed.',
        );
      }
      if (record.payloadHash !== payloadHash) {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          'This idempotency key was already used with different activity details.',
        );
      }
      if (record.state === 'COMPLETE' && record.response) {
        return { key, payloadHash, ownerToken, cachedResponse: record.response };
      }
      throw new DomainException(
        ERROR_CODES.CONFLICT,
        'This activity request is still being processed. Retry shortly.',
      );
    };

    try {
      const existing = await readExisting();
      if (existing) return existing;
      const record: IdempotencyRecord = { payloadHash, state: 'IN_PROGRESS', ownerToken };
      const reserved = await this.redis.client.set(
        key,
        JSON.stringify(record),
        'EX',
        IDEMPOTENCY_TTL_SECONDS,
        'NX',
      );
      if (reserved === 'OK') return { key, payloadHash, ownerToken };
      const raced = await readExisting();
      if (raced) return raced;
      throw new DomainException(
        ERROR_CODES.CONFLICT,
        'This activity request could not be reserved. Retry shortly.',
      );
    } catch (error) {
      if (error instanceof DomainException) throw error;
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Activity publishing is temporarily unavailable. Please try again shortly.',
        [],
        { cause: error },
      );
    }
  }

  private async completeIdempotency(
    reservation: IdempotencyReservation,
    response: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.redis.client.set(
        reservation.key,
        JSON.stringify({
          payloadHash: reservation.payloadHash,
          state: 'COMPLETE',
          response,
        } satisfies IdempotencyRecord),
        'EX',
        IDEMPOTENCY_TTL_SECONDS,
      );
    } catch (error) {
      this.logger.error(
        'Activity committed but its idempotency response could not be cached.',
        error,
      );
    }
  }

  private async releaseIdempotency(reservation: IdempotencyReservation): Promise<void> {
    try {
      await this.redis.client.eval(
        `if redis.call('GET', KEYS[1]) then
           local value = cjson.decode(redis.call('GET', KEYS[1]))
           if value.ownerToken == ARGV[1] then return redis.call('DEL', KEYS[1]) end
         end
         return 0`,
        1,
        reservation.key,
        reservation.ownerToken,
      );
    } catch {
      // The lock has a five-minute TTL; a Redis outage must not hide the original failure.
    }
  }

  private async authorizeCommunity(client: PoolClient, userId: string, communityId: string) {
    const result = await client.query<{
      isSeedCurated: boolean;
      membershipRole: string | null;
      userRole: string;
    }>(
      `SELECT community.is_seed_curated AS "isSeedCurated",
              membership.role AS "membershipRole",
              caller.role AS "userRole"
       FROM communities AS community
       INNER JOIN users AS caller ON caller.id = $2 AND caller.status = 'ACTIVE'
       LEFT JOIN community_members AS membership
         ON membership.community_id = community.id AND membership.user_id = caller.id
       WHERE community.id = $1 AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
       FOR SHARE OF community`,
      [communityId, userId],
    );
    const community = result.rows[0];
    if (!community) {
      throw new DomainException(
        ERROR_CODES.COMMUNITY_CLOSED,
        'This community is not available for new plans.',
      );
    }
    const canManage = community.membershipRole === 'ADMIN' || community.userRole === 'ADMIN';
    if (!canManage) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Only a designated community admin or Ops admin can publish its plans.',
      );
    }
    return {
      canHost50:
        community.isSeedCurated &&
        (community.membershipRole === 'ADMIN' || community.userRole === 'ADMIN'),
    };
  }

  private async assertReferenceRows(
    client: PoolClient,
    categoryId: string,
    neighborhoodId: string,
  ) {
    const result = await client.query<{ categoryExists: boolean; neighborhoodExists: boolean }>(
      `SELECT EXISTS (
                SELECT 1 FROM activity_categories WHERE id = $1 AND is_active = TRUE
              ) AS "categoryExists",
              EXISTS (
                SELECT 1 FROM neighborhoods WHERE id = $2 AND is_active = TRUE
              ) AS "neighborhoodExists"`,
      [categoryId, neighborhoodId],
    );
    const refs = result.rows[0];
    if (!refs?.categoryExists)
      throw validationFailure('categoryId', 'Choose an available activity category.');
    if (!refs.neighborhoodExists)
      throw validationFailure('neighborhoodId', 'Choose a Pune neighborhood.');
  }

  private async lockActivityForWrite(
    client: PoolClient,
    activityId: string,
  ): Promise<LockedActivityForWrite> {
    const result = await client.query<LockedActivityForWrite>(
      `SELECT activity.id, activity.host_user_id AS "hostUserId", activity.title,
              activity.status, activity.joined_count AS "joinedCount",
              activity.max_participants AS "maxParticipants",
              activity.start_time AS "startTime", activity.end_time AS "endTime",
              activity.venue_name AS "venueName", activity.venue_address AS "venueAddress",
              ST_Y(activity.venue_location::geometry) AS lat,
              ST_X(activity.venue_location::geometry) AS lng,
              activity.meeting_point_instructions AS "meetingPointInstructions",
              activity.is_public_venue_confirmed AS "isPublicVenueConfirmed",
              activity.category_id AS "categoryId", activity.neighborhood_id AS "neighborhoodId",
              activity.cover_asset_id AS "coverAssetId", activity.community_id AS "communityId",
              activity.cost_type AS "costType", activity.cost_amount_inr AS "costAmountInr",
              activity.cost_note AS "costNote"
       FROM activities AS activity
       WHERE activity.id = $1 AND activity.deleted_at IS NULL
       FOR UPDATE OF activity`,
      [activityId],
    );
    const activity = result.rows[0];
    if (!activity)
      throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
    activity.startTime = new Date(activity.startTime);
    activity.endTime = new Date(activity.endTime);
    return activity;
  }

  private assertHostWriteAccess(activity: LockedActivityForWrite, viewerId: string): void {
    if (activity.hostUserId !== viewerId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the activity host can do that.');
    }
  }

  private assertSafeVenue(
    venueName: string,
    venueAddress: string,
    instructions: string | null | undefined,
  ): void {
    if (containsResidentialKeywords(`${venueName} ${venueAddress} ${instructions ?? ''}`)) {
      throw new DomainException(
        ERROR_CODES.RESIDENTIAL_VENUE_DETECTED,
        'Private homes, flats, PGs, and hostel rooms are not permitted. Choose a public venue.',
        [
          {
            field: 'venueName',
            message: 'Choose a public cafe, park, or venue instead of a residence.',
          },
        ],
      );
    }
  }

  private assertCreateSchedule(startIso: string, endIso?: string): void {
    const start = new Date(startIso);
    const end = endIso ? new Date(endIso) : new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const now = Date.now();
    if (start.getTime() < now + MIN_START_LEAD_MS) {
      throw new DomainException(
        ERROR_CODES.PAST_START_TIME,
        'Activity start time must be at least 30 minutes in the future.',
        [{ field: 'startTime', message: 'Choose a start time at least 30 minutes from now.' }],
      );
    }
    if (start.getTime() > now + MAX_START_HORIZON_MS) {
      throw new DomainException(
        ERROR_CODES.INVALID_TIME_WINDOW,
        'Activities can only be scheduled up to 60 days ahead.',
        [{ field: 'startTime', message: 'Choose a date within the next 60 days.' }],
      );
    }
    if (
      end.getTime() <= start.getTime() ||
      end.getTime() - start.getTime() > MAX_ACTIVITY_DURATION_MS
    ) {
      throw new DomainException(
        ERROR_CODES.INVALID_TIME_WINDOW,
        'Activity end time must be after start time and within 12 hours.',
        [
          {
            field: 'endTime',
            message: 'End time must be after start time and no more than 12 hours later.',
          },
        ],
      );
    }
  }

  private assertUpdatedSchedule(start: Date, end: Date, startWasChanged: boolean): void {
    const now = Date.now();
    if (startWasChanged && start.getTime() < now + MIN_START_LEAD_MS) {
      throw new DomainException(
        ERROR_CODES.PAST_START_TIME,
        'Activity start time must be at least 30 minutes in the future.',
        [{ field: 'startTime', message: 'Choose a start time at least 30 minutes from now.' }],
      );
    }
    if (startWasChanged && start.getTime() > now + MAX_START_HORIZON_MS) {
      throw new DomainException(
        ERROR_CODES.INVALID_TIME_WINDOW,
        'Activities can only be scheduled up to 60 days ahead.',
        [{ field: 'startTime', message: 'Choose a date within the next 60 days.' }],
      );
    }
    if (
      end.getTime() <= start.getTime() ||
      end.getTime() - start.getTime() > MAX_ACTIVITY_DURATION_MS
    ) {
      throw new DomainException(
        ERROR_CODES.INVALID_TIME_WINDOW,
        'Activity end time must be after start time and within 12 hours.',
        [
          {
            field: 'endTime',
            message: 'End time must be after start time and no more than 12 hours later.',
          },
        ],
      );
    }
  }

  private assertCostRules(
    costType: string,
    costAmountInr: number | null | undefined,
    costNote: string | null | undefined,
  ): void {
    if (costType === 'SHARED_VENUE' && costAmountInr == null && !costNote?.trim()) {
      throw validationFailure(
        'costNote',
        'Shared venue plans need an estimated amount or cost note.',
      );
    }
    if (costType === 'PAID_EXPERIENCE' && (costAmountInr == null || costAmountInr < 1)) {
      throw validationFailure(
        'costAmountInr',
        'Paid experiences require a ticket price of at least ₹1.',
      );
    }
    if (costType === 'FREE' && costAmountInr != null) {
      throw validationFailure(
        'costAmountInr',
        'Free activities cannot include a shared cost amount.',
      );
    }
  }

  private async writeActivitySystemMessage(
    client: PoolClient,
    conversationId: string,
    eventType: 'SCHEDULE_UPDATED' | 'VENUE_UPDATED' | 'CANCELLED',
    body: string,
    actorId: string,
  ): Promise<SystemMessageReference> {
    const message = await client.query<{ id: string; created_at: Date }>(
      `INSERT INTO messages (conversation_id, sender_id, kind, system_event_type, body)
       VALUES ($1, NULL, 'SYSTEM', $2, $3) RETURNING id, created_at`,
      [conversationId, eventType, body],
    );
    const row = message.rows[0];
    if (!row)
      throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not update the activity chat.');
    await client.query(
      `UPDATE conversations
       SET last_message_id = $2, last_message_at = $3, last_message_preview = $4, updated_at = NOW()
       WHERE id = $1`,
      [conversationId, row.id, row.created_at, body],
    );
    await client.query(
      `UPDATE conversation_members SET unread_count = unread_count + 1
       WHERE conversation_id = $1 AND membership_status = 'ACTIVE' AND user_id <> $2`,
      [conversationId, actorId],
    );
    return { messageId: row.id, eventType, body, createdAt: row.created_at };
  }

  private emitActivitySystemChat(event: ActivitySystemChatEvent): void {
    try {
      this.events.emit('activity.system_chat', event);
    } catch (error) {
      this.logger.error(
        { err: error, activityId: event.activityId, messageId: event.messageId },
        'Activity chat event subscriber failed',
      );
    }
  }

  private emitAfterCommit(eventName: string, payload: unknown): void {
    try {
      this.events.emit(eventName, payload);
    } catch (error) {
      this.logger.error(
        `Committed activity change; '${eventName}' subscribers failed: ${String(error)}`,
      );
    }
  }

  async getMine(viewerId: string, query: ActivitiesMeQuery) {
    const cursor = query.cursor ? decodeCursor(query.cursor, query.tab) : undefined;
    const cursorFilter = cursor
      ? query.tab === 'past'
        ? sql`(a.start_time, a.id) < (${new Date(cursor.startsAt)}, ${cursor.id}::uuid)`
        : sql`(a.start_time, a.id) > (${new Date(cursor.startsAt)}, ${cursor.id}::uuid)`
      : sql`TRUE`;
    const order =
      query.tab === 'past' ? sql`a.start_time DESC, a.id DESC` : sql`a.start_time ASC, a.id ASC`;
    const result = await this.database.db.execute<MineActivityRow>(sql`
      SELECT
        a.id AS "id",
        a.title AS "title",
        a.description AS "description",
        a.start_time AS "startTime",
        a.end_time AS "endTime",
        a.status AS "status",
        a.join_rule AS "joinRule",
        a.cost_type AS "costType",
        a.cost_amount_inr AS "costAmountInr",
        a.cost_note AS "costNote",
        a.vibe_tags AS "vibeTags",
        a.joined_count AS "joinedCount",
        a.max_participants AS "maxParticipants",
        a.host_user_id AS "hostUserId",
        host_profile.display_name AS "hostDisplayName",
        host_avatar.public_url AS "hostAvatarUrl",
        host_profile.hosted_completed_count AS "hostedCompletedCount",
        host_profile.late_cancel_count_30d AS "lateCancelCount30d",
        category.id AS "categoryId",
        category.slug AS "categorySlug",
        category.name AS "categoryName",
        category.icon_name AS "categoryIconName",
        category.color_token AS "categoryColorToken",
        category.default_cover_key AS "defaultCoverKey",
        COALESCE(cover_asset.public_url, category.default_cover_key) AS "coverUrl",
        neighborhood.id AS "neighborhoodId",
        neighborhood.name AS "neighborhoodName",
        a.venue_name AS "venueName",
        (a.status = 'FULL' OR a.joined_count >= a.max_participants) AS "isFull",
        GREATEST(a.max_participants - a.joined_count, 0)::integer AS "spotsLeft",
        NULL::double precision AS "roundedDistanceKm",
        NULL::double precision AS "distanceMeters",
        FALSE AS "withinProfileRadius",
        5::integer AS "viewerRadiusKm",
        NULL::uuid AS "viewerNeighborhoodId",
        0::integer AS "sharedInterestMatches",
        0::integer AS "proximityScore",
        0::integer AS "timeUrgencyScore",
        0::integer AS "availabilityBonus",
        0::integer AS "hostTrustBonus",
        EXISTS (
          SELECT 1 FROM saved_activities AS saved
          WHERE saved.user_id = ${viewerId}::uuid AND saved.activity_id = a.id
        ) AS "isSaved",
        CASE
          WHEN a.host_user_id = ${viewerId}::uuid THEN 'HOST'
          WHEN viewer_participant.status = 'CONFIRMED' THEN 'JOINED'
          WHEN viewer_request.status = 'PENDING' THEN 'PENDING'
          ELSE 'NONE'
        END AS "viewerStatus",
        0::integer AS "recommendationScore",
        CASE WHEN a.host_user_id = ${viewerId}::uuid THEN (
          SELECT COUNT(*)::integer FROM activity_join_requests AS pending
          WHERE pending.activity_id = a.id AND pending.status = 'PENDING'
        ) ELSE 0 END AS "pendingRequestCount"
      FROM activities AS a
      INNER JOIN users AS host ON host.id = a.host_user_id AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
      INNER JOIN user_profiles AS host_profile ON host_profile.user_id = host.id
      LEFT JOIN media_assets AS host_avatar ON host_avatar.id = host_profile.avatar_asset_id
        AND host_avatar.status = 'ACTIVE' AND host_avatar.purpose = 'AVATAR'
      INNER JOIN activity_categories AS category ON category.id = a.category_id
      INNER JOIN neighborhoods AS neighborhood ON neighborhood.id = a.neighborhood_id
      LEFT JOIN media_assets AS cover_asset ON cover_asset.id = a.cover_asset_id
        AND cover_asset.status = 'ACTIVE' AND cover_asset.purpose = 'ACTIVITY_COVER'
      LEFT JOIN LATERAL (
        SELECT participant.status
        FROM activity_participants AS participant
        WHERE participant.activity_id = a.id AND participant.user_id = ${viewerId}::uuid
        LIMIT 1
      ) AS viewer_participant ON TRUE
      LEFT JOIN LATERAL (
        SELECT request.status
        FROM activity_join_requests AS request
        WHERE request.activity_id = a.id AND request.requester_user_id = ${viewerId}::uuid
          AND request.status = 'PENDING'
        LIMIT 1
      ) AS viewer_request ON TRUE
      WHERE a.deleted_at IS NULL
        AND a.moderation_paused = FALSE
        AND ${viewerFilter(query.tab, viewerId)}
        AND ${cursorFilter}
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = a.host_user_id)
             OR (block.blocker_id = a.host_user_id AND block.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY ${order}
      LIMIT ${query.limit + 1}`);

    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const items: (ActivitySummaryDto & { pendingRequestCount?: number })[] = rows.map((row) => {
      const item = mapActivitySummary(row);
      return row.hostUserId === viewerId
        ? { ...item, pendingRequestCount: Number(row.pendingRequestCount) }
        : item;
    });
    const lastRow = rows.at(-1);
    const nextCursor = hasMore && lastRow ? encodeCursor(query.tab, lastRow) : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async getConnectionSuggestions(viewerId: string, activityId: string): Promise<{ userId: string; displayName: string; avatarUrl: string | null; sharedInterestCount: number }[]> {
    const result = await this.database.db.execute<{
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      sharedInterestCount: number;
    }>(sql`
      SELECT p.user_id AS "userId",
             prof.display_name AS "displayName",
             ma.public_url AS "avatarUrl",
             (SELECT COUNT(*)::int FROM user_interests ui1
              INNER JOIN user_interests ui2 ON ui1.interest_id = ui2.interest_id
              WHERE ui1.user_id = ${viewerId}::uuid AND ui2.user_id = p.user_id) AS "sharedInterestCount"
      FROM activity_participants p
      INNER JOIN user_profiles prof ON prof.user_id = p.user_id
      LEFT JOIN media_assets ma ON ma.id = prof.avatar_asset_id AND ma.status = 'ACTIVE'
      WHERE p.activity_id = ${activityId}::uuid
        AND p.status = 'CONFIRMED'
        AND p.user_id <> ${viewerId}::uuid
        AND NOT EXISTS (
          SELECT 1 FROM user_connections uc
          WHERE (uc.user_a_id = ${viewerId}::uuid AND uc.user_b_id = p.user_id)
             OR (uc.user_a_id = p.user_id AND uc.user_b_id = ${viewerId}::uuid)
        )
        AND NOT EXISTS (
          SELECT 1 FROM connection_requests cr
          WHERE cr.status = 'PENDING'
            AND ((cr.requester_id = ${viewerId}::uuid AND cr.recipient_id = p.user_id)
              OR (cr.requester_id = p.user_id AND cr.recipient_id = ${viewerId}::uuid))
        )
      ORDER BY "sharedInterestCount" DESC, prof.display_name ASC
      LIMIT 20`);
    return result.rows;
  }
}
