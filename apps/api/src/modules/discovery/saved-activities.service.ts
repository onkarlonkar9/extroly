import { Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { apiPage } from '../../common/pagination/api-page';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { blockExclusion } from '../safety/block-predicate';
import type { SavedActivitiesQuery } from './dto/saved-query.dto';

type SavedViewerStatus = 'HOST' | 'JOINED' | 'PENDING' | 'NONE';

interface SavedActivitiesCursor {
  v: 1;
  bucket: 0 | 1;
  at: string;
  id: string;
}

interface SavedActivityRow extends Record<string, unknown> {
  id: string;
  title: string;
  description: string;
  startTime: Date | string;
  endTime: Date | string;
  savedAt: Date | string;
  status: string;
  joinRule: string;
  costType: string;
  costAmountInr: number | null;
  costNote: string | null;
  vibeTags: string[];
  joinedCount: number;
  maxParticipants: number;
  hostUserId: string;
  hostDisplayName: string;
  hostAvatarUrl: string | null;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  categoryIconName: string;
  categoryColorToken: string;
  defaultCoverKey: string;
  coverUrl: string;
  neighborhoodId: string;
  neighborhoodName: string;
  venueName: string;
  isFull: boolean;
  spotsLeft: number;
  viewerStatus: SavedViewerStatus;
  isFeedbackEligible: boolean;
  sortBucket: 0 | 1;
}

function unavailableActivity(): DomainException {
  return new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
}

function invalidCursor(): DomainException {
  return new DomainException(ERROR_CODES.INVALID_CURSOR, 'This saved plans cursor is invalid.');
}

function decodeCursor(value: string): SavedActivitiesCursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw invalidCursor();
    const bytes = Buffer.from(value, 'base64url');
    if (bytes.length > 192 || bytes.toString('base64url') !== value) throw invalidCursor();
    const parsed: unknown = JSON.parse(bytes.toString('utf8'));
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed) ||
      !('v' in parsed) ||
      parsed.v !== 1 ||
      !('bucket' in parsed) ||
      (parsed.bucket !== 0 && parsed.bucket !== 1) ||
      !('at' in parsed) ||
      typeof parsed.at !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(parsed.at) ||
      Number.isNaN(Date.parse(parsed.at)) ||
      new Date(parsed.at).toISOString() !== parsed.at ||
      !('id' in parsed) ||
      typeof parsed.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(parsed.id)
    ) {
      throw invalidCursor();
    }
    return parsed as SavedActivitiesCursor;
  } catch {
    throw invalidCursor();
  }
}

function encodeCursor(row: SavedActivityRow): string {
  const at = row.sortBucket === 0 ? row.startTime : row.endTime;
  const value: SavedActivitiesCursor = {
    v: 1,
    bucket: row.sortBucket,
    at: at instanceof Date ? at.toISOString() : new Date(at).toISOString(),
    id: row.id,
  };
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function costLabel(row: SavedActivityRow): string {
  if (row.costType === 'FREE') return 'Free';
  return row.costAmountInr === null ? 'Shared cost' : `Est. ₹${row.costAmountInr} split`;
}

@Injectable()
export class SavedActivitiesService {
  constructor(private readonly database: DatabaseService) {}

  async save(viewerId: string, activityId: string) {
    const eligible = sql`EXISTS (
      SELECT 1 FROM activities AS activity
      INNER JOIN users AS host ON host.id = activity.host_user_id
        AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
      WHERE activity.id = ${activityId}::uuid
        AND activity.deleted_at IS NULL
        AND activity.moderation_paused = FALSE
        AND activity.status <> 'DRAFT'
        AND ${blockExclusion(sql`${viewerId}::uuid`, sql`activity.host_user_id`)}
    )`;
    const inserted = await this.database.db.execute(sql`
      INSERT INTO saved_activities (user_id, activity_id)
      SELECT ${viewerId}::uuid, activity.id
      FROM activities AS activity
      WHERE activity.id = ${activityId}::uuid
        AND activity.deleted_at IS NULL
        AND activity.moderation_paused = FALSE
        AND activity.status <> 'DRAFT'
        AND EXISTS (
          SELECT 1 FROM users AS host
          WHERE host.id = activity.host_user_id AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
        )
        AND ${blockExclusion(sql`${viewerId}::uuid`, sql`activity.host_user_id`)}
      ON CONFLICT (user_id, activity_id) DO NOTHING
      RETURNING activity_id
    `);

    if (inserted.rows.length > 0) return { saved: true as const };
    const existingOrUnavailable = await this.database.db.execute<{ eligible: boolean }>(sql`
      SELECT ${eligible} AS eligible
    `);
    if (!existingOrUnavailable.rows[0]?.eligible) throw unavailableActivity();
    return { saved: true as const };
  }

  async unsave(viewerId: string, activityId: string) {
    await this.database.db.execute(sql`
      DELETE FROM saved_activities
      WHERE user_id = ${viewerId}::uuid AND activity_id = ${activityId}::uuid
    `);
    return { saved: false as const };
  }

  async list(viewerId: string, query: SavedActivitiesQuery) {
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;
    const cursorPredicate = !cursor
      ? sql`TRUE`
      : cursor.bucket === 0
        ? sql`(
            saved."sortBucket" > 0 OR
            (saved."sortBucket" = 0 AND (
              saved."startTime" > ${cursor.at}::timestamptz OR
              (saved."startTime" = ${cursor.at}::timestamptz AND saved.id > ${cursor.id}::uuid)
            ))
          )`
        : sql`(
            saved."sortBucket" > 1 OR
            (saved."sortBucket" = 1 AND (
              saved."endTime" < ${cursor.at}::timestamptz OR
              (saved."endTime" = ${cursor.at}::timestamptz AND saved.id > ${cursor.id}::uuid)
            ))
          )`;
    const result = await this.database.db.execute<SavedActivityRow>(sql`
      WITH saved AS (
        SELECT
          activity.id AS "id",
          activity.title AS "title",
          activity.description AS "description",
          activity.start_time AS "startTime",
          activity.end_time AS "endTime",
          bookmark.created_at AS "savedAt",
          activity.status AS "status",
          activity.join_rule AS "joinRule",
          activity.cost_type AS "costType",
          activity.cost_amount_inr AS "costAmountInr",
          activity.cost_note AS "costNote",
          activity.vibe_tags AS "vibeTags",
          activity.joined_count AS "joinedCount",
          activity.max_participants AS "maxParticipants",
          activity.host_user_id AS "hostUserId",
          host_profile.display_name AS "hostDisplayName",
          host_avatar.public_url AS "hostAvatarUrl",
          category.id AS "categoryId",
          category.slug AS "categorySlug",
          category.name AS "categoryName",
          category.icon_name AS "categoryIconName",
          category.color_token AS "categoryColorToken",
          category.default_cover_key AS "defaultCoverKey",
          COALESCE(cover_asset.public_url, category.default_cover_key) AS "coverUrl",
          activity.neighborhood_id AS "neighborhoodId",
          neighborhood.name AS "neighborhoodName",
          activity.venue_name AS "venueName",
          (activity.status = 'FULL' OR activity.joined_count >= activity.max_participants) AS "isFull",
          GREATEST(activity.max_participants - activity.joined_count, 0)::integer AS "spotsLeft",
          CASE
            WHEN activity.host_user_id = ${viewerId}::uuid THEN 'HOST'
            WHEN viewer_participant.status = 'CONFIRMED' THEN 'JOINED'
            WHEN viewer_request.status = 'PENDING' THEN 'PENDING'
            ELSE 'NONE'
          END AS "viewerStatus",
          (
            activity.status = 'COMPLETED'
            AND viewer_participant.status = 'CONFIRMED'
            AND NOT EXISTS (
              SELECT 1 FROM activity_feedback AS feedback
              WHERE feedback.activity_id = activity.id AND feedback.user_id = ${viewerId}::uuid
            )
          ) AS "isFeedbackEligible",
          EXISTS (
            SELECT 1 FROM saved_activities AS viewer_save
            WHERE viewer_save.user_id = ${viewerId}::uuid AND viewer_save.activity_id = activity.id
          ) AS "isSaved",
          CASE
            WHEN activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS') AND activity.end_time >= NOW()
              THEN 0 ELSE 1
          END::integer AS "sortBucket"
        FROM saved_activities AS bookmark
        INNER JOIN activities AS activity ON activity.id = bookmark.activity_id
        INNER JOIN users AS host ON host.id = activity.host_user_id
          AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
        INNER JOIN user_profiles AS host_profile ON host_profile.user_id = host.id
        INNER JOIN activity_categories AS category ON category.id = activity.category_id
        INNER JOIN neighborhoods AS neighborhood ON neighborhood.id = activity.neighborhood_id
          AND neighborhood.city_code = 'pune'
        LEFT JOIN media_assets AS host_avatar ON host_avatar.id = host_profile.avatar_asset_id
          AND host_avatar.status = 'ACTIVE' AND host_avatar.purpose = 'AVATAR'
        LEFT JOIN media_assets AS cover_asset ON cover_asset.id = activity.cover_asset_id
          AND cover_asset.status = 'ACTIVE' AND cover_asset.purpose = 'ACTIVITY_COVER'
        LEFT JOIN LATERAL (
          SELECT participant.status
          FROM activity_participants AS participant
          WHERE participant.activity_id = activity.id AND participant.user_id = ${viewerId}::uuid
          LIMIT 1
        ) AS viewer_participant ON TRUE
        LEFT JOIN LATERAL (
          SELECT request.status
          FROM activity_join_requests AS request
          WHERE request.activity_id = activity.id
            AND request.requester_user_id = ${viewerId}::uuid
            AND request.status = 'PENDING'
          LIMIT 1
        ) AS viewer_request ON TRUE
        WHERE bookmark.user_id = ${viewerId}::uuid
          AND activity.deleted_at IS NULL
          AND activity.moderation_paused = FALSE
          AND activity.status <> 'DRAFT'
          AND ${blockExclusion(sql`${viewerId}::uuid`, sql`activity.host_user_id`)}
      )
      SELECT saved.*
      FROM saved
      WHERE ${cursorPredicate}
      ORDER BY
        saved."sortBucket" ASC,
        CASE WHEN saved."sortBucket" = 0 THEN saved."startTime" END ASC,
        CASE WHEN saved."sortBucket" = 1 THEN saved."endTime" END DESC,
        saved.id ASC
      LIMIT ${query.limit + 1}
    `);

    const hasMore = result.rows.length > query.limit;
    const rows = result.rows.slice(0, query.limit);
    const items = rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      category: {
        id: row.categoryId,
        slug: row.categorySlug,
        name: row.categoryName,
        iconName: row.categoryIconName,
        colorToken: row.categoryColorToken,
      },
      neighborhood: { id: row.neighborhoodId, name: row.neighborhoodName },
      venueName: row.venueName,
      startTime: iso(row.startTime),
      endTime: iso(row.endTime),
      status: row.status,
      joinRule: row.joinRule,
      costType: row.costType,
      costAmountInr: row.costAmountInr,
      costNote: row.costNote,
      costLabel: costLabel(row),
      vibeTags: row.vibeTags,
      joinedCount: Number(row.joinedCount),
      maxParticipants: Number(row.maxParticipants),
      spotsLeft: Number(row.spotsLeft),
      isFull: row.isFull,
      coverUrl: row.coverUrl || row.defaultCoverKey,
      host: { displayName: row.hostDisplayName, avatarUrl: row.hostAvatarUrl },
      viewerStatus: row.viewerStatus,
      isSaved: true as const,
      roundedDistanceKm: null,
      sharedInterestMatches: 0,
      recommendationScore: 0,
      isFeedbackEligible: row.isFeedbackEligible,
      savedAt: iso(row.savedAt),
    }));
    const last = rows.at(-1);
    return apiPage(items, hasMore && last ? encodeCursor(last) : null, hasMore);
  }
}
