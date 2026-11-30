import { sql, type SQL } from 'drizzle-orm';
import { bidirectionalBlockExclusion } from './shared/filter-predicate.helper';

export interface ActivityLocationQuery {
  neighborhoodId?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  withinProfileRadius?: boolean;
  viewport?: { north: number; south: number; east: number; west: number };
}

/**
 * Shared, parameterized source for feed and Explore cards. Personal coordinates exist only in
 * this statement's parameters; they are never selected, persisted, cached, or logged.
 */
export function activityFeedCtes(viewerId: string, location: ActivityLocationQuery = {}): SQL {
  const selectedNeighborhood = location.neighborhoodId ?? null;
  const origin =
    location.lat !== undefined && location.lng !== undefined
      ? sql`ST_SetSRID(ST_MakePoint(${location.lng}::double precision, ${location.lat}::double precision), 4326)::geography`
      : sql`(
          SELECT selected_neighborhood.centroid
          FROM neighborhoods AS selected_neighborhood
          WHERE selected_neighborhood.id = COALESCE(${selectedNeighborhood}::uuid, viewer_profile.neighborhood_id)
            AND selected_neighborhood.city_code = 'pune'
            AND selected_neighborhood.is_active = TRUE
          LIMIT 1
        )`;
  const radiusPredicate = location.withinProfileRadius
    ? sql`AND viewer.origin IS NOT NULL
        AND ST_DWithin(a.venue_location, viewer.origin, viewer.discovery_radius_km * 1000)`
    : location.radiusKm !== undefined
      ? sql`AND viewer.origin IS NOT NULL
          AND ST_DWithin(a.venue_location, viewer.origin, ${location.radiusKm * 1000})`
      : sql``;
  const viewportPredicate = location.viewport
    ? sql`AND a.venue_location::geometry && ST_MakeEnvelope(
        ${location.viewport.west}, ${location.viewport.south},
        ${location.viewport.east}, ${location.viewport.north}, 4326
      )`
    : sql``;

  return sql`WITH viewer AS (
      SELECT
        ${viewerId}::uuid AS viewer_id,
        COALESCE(${selectedNeighborhood}::uuid, viewer_profile.neighborhood_id) AS location_neighborhood_id,
        viewer_profile.discovery_radius_km,
        ${origin} AS origin
      FROM user_profiles AS viewer_profile
      WHERE viewer_profile.user_id = ${viewerId}::uuid
    ), activity_rows AS (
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
        a.category_id AS "categoryId",
        category.slug AS "categorySlug",
        category.name AS "categoryName",
        category.icon_name AS "categoryIconName",
        category.color_token AS "categoryColorToken",
        category.default_cover_key AS "defaultCoverKey",
        COALESCE(cover_asset.public_url, category.default_cover_key) AS "coverUrl",
        a.neighborhood_id AS "neighborhoodId",
        neighborhood.name AS "neighborhoodName",
        a.venue_name AS "venueName",
        a.venue_location::geometry AS "venueGeometry",
        ST_Y(a.venue_location::geometry) AS "venueLat",
        ST_X(a.venue_location::geometry) AS "venueLng",
        SPLIT_PART(host_profile.display_name, ' ', 1) AS "hostFirstName",
        (a.status = 'FULL' OR a.joined_count >= a.max_participants) AS "isFull",
        GREATEST(a.max_participants - a.joined_count, 0)::integer AS "spotsLeft",
        CASE
          WHEN viewer.origin IS NULL THEN NULL
          ELSE GREATEST(0.5, ROUND(ST_Distance(a.venue_location, viewer.origin) / 500.0) * 0.5)::double precision
        END AS "roundedDistanceKm",
        CASE
          WHEN viewer.origin IS NULL THEN NULL
          ELSE ST_Distance(a.venue_location, viewer.origin)::double precision
        END AS "distanceMeters",
        CASE
          WHEN viewer.origin IS NULL THEN FALSE
          ELSE ST_DWithin(a.venue_location, viewer.origin, viewer.discovery_radius_km * 1000)
        END AS "withinProfileRadius",
        viewer.discovery_radius_km AS "viewerRadiusKm",
        viewer.location_neighborhood_id AS "viewerNeighborhoodId",
        (
          SELECT COUNT(*)::integer
          FROM user_interests AS selected_interest
          INNER JOIN interests AS interest ON interest.id = selected_interest.interest_id
          WHERE selected_interest.user_id = viewer.viewer_id
            AND interest.activity_category_id = a.category_id
            AND interest.is_active = TRUE
        ) AS "sharedInterestMatches",
        CASE
          WHEN a.neighborhood_id = viewer.location_neighborhood_id THEN 5
          WHEN viewer.origin IS NULL THEN 0
          WHEN ST_Distance(a.venue_location, viewer.origin) <= 3000 THEN 5
          WHEN ST_Distance(a.venue_location, viewer.origin) <= 8000 THEN 3
          WHEN ST_Distance(a.venue_location, viewer.origin) <= 15000 THEN 1
          ELSE 0
        END::integer AS "proximityScore",
        CASE
          WHEN a.start_time <= NOW() + INTERVAL '24 hours' THEN 4
          WHEN a.start_time <= NOW() + INTERVAL '3 days' THEN 3
          WHEN a.start_time <= NOW() + INTERVAL '14 days' THEN 1
          ELSE 0
        END::integer AS "timeUrgencyScore",
        CASE
          WHEN a.status = 'FULL' OR a.joined_count >= a.max_participants THEN -5
          WHEN a.joined_count >= 2 THEN 2
          ELSE 0
        END::integer AS "availabilityBonus",
        (
          CASE WHEN host_profile.late_cancel_count_30d > 0 THEN -10 ELSE 0 END
          + CASE
              WHEN host_profile.hosted_completed_count >= 1 AND NOT EXISTS (
                SELECT 1
                FROM moderation_actions AS host_action
                WHERE host_action.target_type = 'USER'
                  AND host_action.target_id = a.host_user_id
                  AND host_action.action_type IN ('WARNING', 'SUSPEND_USER', 'BAN_USER')
                  AND host_action.created_at >= NOW() - INTERVAL '90 days'
              ) THEN 2
              ELSE 0
            END
        )::integer AS "hostTrustBonus",
        EXISTS (
          SELECT 1 FROM saved_activities AS saved
          WHERE saved.user_id = viewer.viewer_id AND saved.activity_id = a.id
        ) AS "isSaved",
        CASE
          WHEN a.host_user_id = viewer.viewer_id THEN 'HOST'
          WHEN EXISTS (
            SELECT 1 FROM activity_participants AS participant
            WHERE participant.activity_id = a.id
              AND participant.user_id = viewer.viewer_id
              AND participant.status = 'CONFIRMED'
          ) THEN 'JOINED'
          WHEN EXISTS (
            SELECT 1 FROM activity_join_requests AS join_request
            WHERE join_request.activity_id = a.id
              AND join_request.requester_user_id = viewer.viewer_id
              AND join_request.status = 'PENDING'
          ) THEN 'PENDING'
          ELSE 'NONE'
        END AS "viewerStatus"
      FROM activities AS a
      INNER JOIN users AS host ON host.id = a.host_user_id
        AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
      INNER JOIN user_profiles AS host_profile ON host_profile.user_id = host.id
      INNER JOIN activity_categories AS category ON category.id = a.category_id
        AND category.is_active = TRUE
      INNER JOIN neighborhoods AS neighborhood ON neighborhood.id = a.neighborhood_id
        AND neighborhood.city_code = 'pune' AND neighborhood.is_active = TRUE
      CROSS JOIN viewer
      LEFT JOIN media_assets AS cover_asset ON cover_asset.id = a.cover_asset_id
        AND cover_asset.status = 'ACTIVE'
      LEFT JOIN media_assets AS host_avatar ON host_avatar.id = host_profile.avatar_asset_id
        AND host_avatar.status = 'ACTIVE'
      WHERE a.deleted_at IS NULL
        AND a.moderation_paused = FALSE
        AND a.status IN ('PUBLISHED', 'FULL')
        AND a.start_time > NOW() - INTERVAL '30 minutes'
        AND NOT EXISTS (
          SELECT 1 FROM reports AS viewer_report
          WHERE viewer_report.reporter_user_id = viewer.viewer_id
            AND viewer_report.target_type = 'ACTIVITY'
            AND viewer_report.target_id = a.id
        )
        ${radiusPredicate}
        ${viewportPredicate}
        AND ${bidirectionalBlockExclusion(sql`viewer.viewer_id`, sql`a.host_user_id`)}
    ), scored AS (
      SELECT
        activity_rows.*,
        (
          3 * activity_rows."sharedInterestMatches"
          + activity_rows."proximityScore"
          + activity_rows."timeUrgencyScore"
          + activity_rows."availabilityBonus"
          + activity_rows."hostTrustBonus"
        )::integer AS "recommendationScore"
      FROM activity_rows
    ), feed_meta AS (
      SELECT EXISTS (
        SELECT 1 FROM scored AS candidate
        WHERE candidate."sharedInterestMatches" > 0
          AND (
            candidate."neighborhoodId" = candidate."viewerNeighborhoodId"
            OR candidate."distanceMeters" <= candidate."viewerRadiusKm" * 1000
          )
      ) AS "hasPersonalizedMatch"
    )`;
}
