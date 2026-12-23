import { Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { activityFeedCtes, type ActivityLocationQuery } from './activity-query';
import { parseMapBoundsDto, type MapPreviewQuery } from './dto/map-bounds.dto';
import { andSql, buildActivityFilterPredicates } from './shared/filter-predicate.helper';

const MAX_MAP_ITEMS = 200;
const PIN_ZOOM_THRESHOLD = 13;

interface MapPinRow extends Record<string, unknown> {
  activityId: string;
  title: string;
  categorySlug: string;
  categoryIcon: string;
  neighborhoodName: string;
  venueName: string;
  venueLat: number | string;
  venueLng: number | string;
  startTime: Date | string;
  joinRule: 'OPEN' | 'APPROVAL_REQUIRED' | string;
  isPaidExperience: boolean;
  costType: string;
  costAmountInr: number | null;
  joinedCount: number;
  maxParticipants: number;
  spotsLeft: number;
  status: string;
  viewerStatus: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
}

interface CountRow extends Record<string, unknown> {
  count: number | string;
}

interface ClusterRow extends Record<string, unknown> {
  clusterId: string;
  centerLat: number | string;
  centerLng: number | string;
  count: number | string;
  west: number | string;
  south: number | string;
  east: number | string;
  north: number | string;
  categoryMix: string[] | null;
}

interface MapPreviewRow extends Record<string, unknown> {
  id: string;
  title: string;
  categorySlug: string;
  categoryName: string;
  categoryIcon: string;
  venueName: string;
  neighborhoodName: string;
  startTime: Date | string;
  joinRule: 'OPEN' | 'APPROVAL_REQUIRED' | string;
  isPaidExperience: boolean;
  costType: string;
  costAmountInr: number | null;
  costNote: string | null;
  joinedCount: number;
  maxParticipants: number;
  spotsLeft: number;
  hostFirstName: string;
  roundedDistanceKm: number | string | null;
  coverUrl: string;
  viewerStatus: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
  isSaved: boolean;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function costLabel(costType: string, costAmountInr: number | null): string {
  if (costType === 'FREE') return 'Free';
  return costAmountInr === null ? 'Shared cost' : `Est. ₹${costAmountInr} split`;
}

function neighborhoodShortName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.length > 1 ? words.map((word) => word[0]?.toUpperCase()).join('') : name;
}

function isTodayInPune(value: Date | string): boolean {
  const date = value instanceof Date ? value : new Date(value);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date) === formatter.format(new Date());
}

function viewportLocation(bounds: {
  north: number;
  south: number;
  east: number;
  west: number;
}): ActivityLocationQuery {
  return { viewport: bounds };
}

@Injectable()
export class MapDiscoveryService {
  constructor(private readonly database: DatabaseService) {}

  async search(viewerId: string, rawQuery: unknown) {
    const query = parseMapBoundsDto(rawQuery);
    const location = viewportLocation(query);
    const ctes = activityFeedCtes(viewerId, location);
    const filters = buildActivityFilterPredicates(query);
    const where = andSql(filters);
    const countResult = await this.database.db.execute<CountRow>(sql`${ctes}
      SELECT COUNT(*)::integer AS count FROM scored WHERE ${where}`);
    const totalInBounds = Number(countResult.rows[0]?.count ?? 0);

    if (totalInBounds <= MAX_MAP_ITEMS || query.zoom >= PIN_ZOOM_THRESHOLD) {
      const pins = await this.database.db.execute<MapPinRow>(sql`${ctes}
        SELECT
          scored.id AS "activityId",
          scored.title AS "title",
          scored."categorySlug" AS "categorySlug",
          scored."categoryIconName" AS "categoryIcon",
          scored."neighborhoodName" AS "neighborhoodName",
          scored."venueName" AS "venueName",
          scored."venueLat" AS "venueLat",
          scored."venueLng" AS "venueLng",
          scored."startTime" AS "startTime",
          scored."joinRule" AS "joinRule",
          scored."isPaidExperience" AS "isPaidExperience",
          scored."costType" AS "costType",
          scored."costAmountInr" AS "costAmountInr",
          scored."joinedCount" AS "joinedCount",
          scored."maxParticipants" AS "maxParticipants",
          scored."spotsLeft" AS "spotsLeft",
          scored.status AS "status",
          scored."viewerStatus" AS "viewerStatus"
        FROM scored
        WHERE ${where}
        ORDER BY scored."startTime" ASC, scored.id ASC
        LIMIT ${MAX_MAP_ITEMS}`);

      return {
        mode: 'PINS' as const,
        totalInBounds,
        items: pins.rows.map((row) => {
          const label = costLabel(row.costType, row.costAmountInr);
          const badgeCost =
            row.costType === 'FREE'
              ? 'Free'
              : row.costAmountInr === null
                ? 'Shared'
                : `₹${row.costAmountInr}`;
          const today = isTodayInPune(row.startTime);
          return {
            activityId: row.activityId,
            title: row.title,
            categorySlug: row.categorySlug,
            categoryIcon: row.categoryIcon,
            neighborhoodName: row.neighborhoodName,
            venueName: row.venueName,
            venueLat: Number(row.venueLat),
            venueLng: Number(row.venueLng),
            startTime: iso(row.startTime),
            joinRule: row.joinRule,
            isPaidExperience: Boolean(row.isPaidExperience),
            costType: row.costType,
            costAmountInr: row.costAmountInr === null ? null : Number(row.costAmountInr),
            costLabel: label,
            joinedCount: Number(row.joinedCount),
            maxParticipants: Number(row.maxParticipants),
            spotsLeft: Number(row.spotsLeft),
            status: row.status,
            viewerStatus: row.viewerStatus,
            pinBadge: `${badgeCost} · ${neighborhoodShortName(row.neighborhoodName)}`,
            isUrgent: Number(row.spotsLeft) <= 2 || today,
          };
        }),
      };
    }

    const gridSize = Math.min(0.2, 0.0025 * 2 ** (12 - query.zoom));
    const clusterResult = await this.database.db.execute<ClusterRow>(sql`${ctes},
      filtered AS (
        SELECT scored."venueGeometry" AS geometry, scored."categorySlug" AS "categorySlug"
        FROM scored
        WHERE ${where}
      ), snapped AS (
        SELECT ST_SnapToGrid(filtered.geometry, ${gridSize}) AS cell, filtered.geometry, filtered."categorySlug"
        FROM filtered
      ), cluster_categories AS (
        SELECT
          MD5(ST_AsText(cell)) AS "clusterId",
          "categorySlug",
          COUNT(*)::integer AS cat_count
        FROM snapped
        GROUP BY cell, "categorySlug"
      ), cluster_agg AS (
        SELECT
          MD5(ST_AsText(cell)) AS "clusterId",
          ST_Y(cell)::double precision AS "centerLat",
          ST_X(cell)::double precision AS "centerLng",
          COUNT(*)::integer AS count,
          MIN(ST_X(geometry))::double precision AS west,
          MIN(ST_Y(geometry))::double precision AS south,
          MAX(ST_X(geometry))::double precision AS east,
          MAX(ST_Y(geometry))::double precision AS north
        FROM snapped
        GROUP BY cell
      )
      SELECT
        ca."clusterId",
        ca."centerLat",
        ca."centerLng",
        ca.count,
        ca.west,
        ca.south,
        ca.east,
        ca.north,
        COALESCE(
          (
            SELECT ARRAY(
              SELECT cc."categorySlug"
              FROM cluster_categories cc
              WHERE cc."clusterId" = ca."clusterId"
              ORDER BY cc.cat_count DESC, cc."categorySlug" ASC
              LIMIT 3
            )
          ),
          ARRAY[]::text[]
        ) AS "categoryMix"
      FROM cluster_agg ca
      ORDER BY ca.count DESC, ca."clusterId" ASC
      LIMIT ${MAX_MAP_ITEMS}`);

    return {
      mode: 'CLUSTERS' as const,
      totalInBounds,
      items: clusterResult.rows.map((cluster) => ({
        clusterId: cluster.clusterId,
        centerLat: Number(cluster.centerLat),
        centerLng: Number(cluster.centerLng),
        count: Number(cluster.count),
        categoryMix: Array.isArray(cluster.categoryMix) ? cluster.categoryMix : [],
        expansionBounds: {
          west: Number(cluster.west),
          south: Number(cluster.south),
          east: Number(cluster.east),
          north: Number(cluster.north),
        },
      })),
    };
  }

  async searchSpontaneous(viewerId: string, rawQuery: unknown) {
    const query = parseMapBoundsDto(rawQuery);
    const result = await this.database.pool.query<{
      id: string;
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      neighborhoodId: string;
      neighborhoodName: string;
      lat: number | string;
      lng: number | string;
      status: string;
      moodTag: string;
      durationMinutes: number;
      note: string | null;
      expiresAt: Date | string;
    }>(
      `SELECT s.id,
              s.user_id AS "userId",
              p.display_name AS "displayName",
              ma.public_url AS "avatarUrl",
              s.neighborhood_id AS "neighborhoodId",
              n.name AS "neighborhoodName",
COALESCE(s.lat, ST_Y(n.centroid::geometry)) AS "lat",
               COALESCE(s.lng, ST_X(n.centroid::geometry)) AS "lng",
              s.status,
              s.mood_tag AS "moodTag",
              s.duration_minutes AS "durationMinutes",
              s.note,
              s.expires_at AS "expiresAt"
       FROM spontaneous_availabilities s
       INNER JOIN users u ON u.id = s.user_id
       INNER JOIN user_profiles p ON p.user_id = s.user_id
       INNER JOIN neighborhoods n ON n.id = s.neighborhood_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       WHERE s.status = 'ACTIVE'
         AND s.expires_at > NOW()
         AND u.status = 'ACTIVE'
         AND s.user_id != $1
AND COALESCE(s.lat, ST_Y(n.centroid::geometry)) BETWEEN $2 AND $3
          AND COALESCE(s.lng, ST_X(n.centroid::geometry)) BETWEEN $4 AND $5
         AND NOT EXISTS (
           SELECT 1 FROM user_blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = s.user_id)
              OR (b.blocker_id = s.user_id AND b.blocked_id = $1)
         )
       ORDER BY s.created_at DESC
       LIMIT 50`,
      [viewerId, query.south, query.north, query.west, query.east],
    );

    return {
      items: result.rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        displayName: row.displayName,
        avatarUrl: row.avatarUrl,
        neighborhoodId: row.neighborhoodId,
        neighborhoodName: row.neighborhoodName,
        lat: Number(row.lat),
        lng: Number(row.lng),
        status: row.status,
        moodTag: row.moodTag,
        durationMinutes: Number(row.durationMinutes),
        note: row.note,
        expiresAt: row.expiresAt instanceof Date ? row.expiresAt.toISOString() : new Date(row.expiresAt).toISOString(),
      })),
    };
  }

  async preview(viewerId: string, activityId: string, query: MapPreviewQuery) {
    const location: ActivityLocationQuery = {
      ...(query.lat !== undefined && query.lng !== undefined
        ? { lat: query.lat, lng: query.lng }
        : {}),
    };
    const ctes = activityFeedCtes(viewerId, location);
    const result = await this.database.db.execute<MapPreviewRow>(sql`${ctes}
      SELECT
        scored.id AS "id",
        scored.title AS "title",
        scored."categorySlug" AS "categorySlug",
        scored."categoryName" AS "categoryName",
        scored."categoryIconName" AS "categoryIcon",
        scored."venueName" AS "venueName",
        scored."neighborhoodName" AS "neighborhoodName",
        scored."startTime" AS "startTime",
        scored."joinRule" AS "joinRule",
        scored."isPaidExperience" AS "isPaidExperience",
        scored."costType" AS "costType",
        scored."costAmountInr" AS "costAmountInr",
        scored."costNote" AS "costNote",
        scored."joinedCount" AS "joinedCount",
        scored."maxParticipants" AS "maxParticipants",
        scored."spotsLeft" AS "spotsLeft",
        scored."hostFirstName" AS "hostFirstName",
        scored."roundedDistanceKm" AS "roundedDistanceKm",
        scored."coverUrl" AS "coverUrl",
        scored."viewerStatus" AS "viewerStatus",
        scored."isSaved" AS "isSaved"
      FROM scored
      WHERE scored.id = ${activityId}::uuid
      LIMIT 1`);
    const row = result.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
    }

    const canAccessChat = row.viewerStatus === 'HOST' || row.viewerStatus === 'JOINED';
    const [participantsResult, conversationResult] = await Promise.all([
      this.database.pool.query<{
        userId: string;
        displayName: string;
        photoUrl: string | null;
      }>(
        `SELECT
          ap.user_id AS "userId",
          SPLIT_PART(up.display_name, ' ', 1) AS "displayName",
          ma.public_url AS "photoUrl"
        FROM activity_participants ap
        INNER JOIN users u ON u.id = ap.user_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
        INNER JOIN user_profiles up ON up.user_id = ap.user_id
        LEFT JOIN media_assets ma ON ma.id = up.avatar_asset_id AND ma.status = 'ACTIVE'
        WHERE ap.activity_id = $1
          AND ap.status = 'CONFIRMED'
        ORDER BY CASE WHEN ap.role = 'HOST' THEN 0 ELSE 1 END, ap.joined_at ASC
        LIMIT 4`,
        [activityId],
      ),
      canAccessChat
        ? this.database.pool.query<{ id: string }>(
            `SELECT id
             FROM conversations
             WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP' AND status = 'ACTIVE'
             LIMIT 1`,
            [activityId],
          )
        : Promise.resolve({ rows: [] as Array<{ id: string }> }),
    ]);

    return {
      id: row.id,
      title: row.title,
      category: { slug: row.categorySlug, name: row.categoryName, iconName: row.categoryIcon },
      venueName: row.venueName,
      neighborhoodName: row.neighborhoodName,
      startTime: iso(row.startTime),
      joinRule: row.joinRule,
      isPaidExperience: Boolean(row.isPaidExperience),
      costAmountInr: row.costAmountInr === null ? null : Number(row.costAmountInr),
      costLabel: costLabel(row.costType, row.costAmountInr),
      joinedCount: Number(row.joinedCount),
      maxParticipants: Number(row.maxParticipants),
      spotsLeft: Number(row.spotsLeft),
      hostFirstName: row.hostFirstName,
      roundedDistanceKm: row.roundedDistanceKm === null ? null : Number(row.roundedDistanceKm),
      coverUrl: row.coverUrl,
      viewerStatus: row.viewerStatus,
      isSaved: row.isSaved,
      conversationId: conversationResult.rows[0]?.id ?? null,
      participantPreviews: participantsResult.rows,
    };
  }
}
