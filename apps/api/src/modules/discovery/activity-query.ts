import { sql, type SQL } from 'drizzle-orm';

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
  const hasExplicitCoords = location.lat !== undefined && location.lng !== undefined;
  const viewerCte = hasExplicitCoords
    ? sql`viewer AS MATERIALIZED (
        SELECT
          ${viewerId}::uuid AS viewer_id,
          COALESCE(${selectedNeighborhood}::uuid, viewer_profile.neighborhood_id) AS location_neighborhood_id,
          viewer_profile.discovery_radius_km,
          ST_SetSRID(ST_MakePoint(${location.lng}::double precision, ${location.lat}::double precision), 4326)::geography AS origin
        FROM user_profiles AS viewer_profile
        WHERE viewer_profile.user_id = ${viewerId}::uuid
      )`
    : sql`viewer AS MATERIALIZED (
        SELECT
          ${viewerId}::uuid AS viewer_id,
          COALESCE(${selectedNeighborhood}::uuid, viewer_profile.neighborhood_id) AS location_neighborhood_id,
          viewer_profile.discovery_radius_km,
          selected_neighborhood.centroid AS origin
        FROM user_profiles AS viewer_profile
        LEFT JOIN neighborhoods AS selected_neighborhood
          ON selected_neighborhood.id = COALESCE(${selectedNeighborhood}::uuid, viewer_profile.neighborhood_id)
          AND selected_neighborhood.city_code = 'pune'
          AND selected_neighborhood.is_active = TRUE
        WHERE viewer_profile.user_id = ${viewerId}::uuid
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

  return sql`WITH ${viewerCte}, viewer_interest_counts AS MATERIALIZED (
      SELECT
        interest.activity_category_id AS category_id,
        COUNT(*)::integer AS match_count
      FROM user_interests AS selected_interest
      INNER JOIN interests AS interest ON interest.id = selected_interest.interest_id
      WHERE selected_interest.user_id = ${viewerId}::uuid
        AND interest.is_active = TRUE
      GROUP BY interest.activity_category_id
    ), viewer_blocked_hosts AS MATERIALIZED (
      SELECT blocked_id AS host_id FROM user_blocks WHERE blocker_id = ${viewerId}::uuid
      UNION
      SELECT blocker_id AS host_id FROM user_blocks WHERE blocked_id = ${viewerId}::uuid
    ), viewer_reported_activities AS MATERIALIZED (
      SELECT target_id AS activity_id
      FROM reports
      WHERE reporter_user_id = ${viewerId}::uuid
        AND target_type = 'ACTIVITY'
    ), viewer_activity_flags AS MATERIALIZED (
      SELECT
        activity_id,
        BOOL_OR(flag = 'saved') AS is_saved,
        BOOL_OR(flag = 'joined') AS is_joined,
        BOOL_OR(flag = 'pending') AS is_pending
      FROM (
        SELECT activity_id, 'saved'::text AS flag
        FROM saved_activities
        WHERE user_id = ${viewerId}::uuid
        UNION ALL
        SELECT activity_id, 'joined'::text AS flag
        FROM activity_participants
        WHERE user_id = ${viewerId}::uuid
          AND status = 'CONFIRMED'
        UNION ALL
        SELECT activity_id, 'pending'::text AS flag
        FROM activity_join_requests
        WHERE requester_user_id = ${viewerId}::uuid
          AND status = 'PENDING'
      ) AS viewer_flags
      GROUP BY activity_id
    ), penalized_hosts AS MATERIALIZED (
      SELECT target_id AS user_id
      FROM moderation_actions
      WHERE target_type = 'USER'
        AND action_type IN ('WARNING', 'SUSPEND_USER', 'BAN_USER')
        AND created_at >= NOW() - INTERVAL '90 days'
      GROUP BY target_id
    ), activity_rows AS (
      SELECT
        a.id AS "id",
        a.title AS "title",
        a.description AS "description",
        a.created_at AS "createdAt",
        (a.joined_count * 2 + COALESCE(a.waitlist_count, 0))::integer AS "popularityScore",
        a.start_time AS "startTime",
        a.end_time AS "endTime",
        a.status AS "status",
        a.join_rule AS "joinRule",
        a.is_paid_experience AS "isPaidExperience",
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
        SPLIT_PART(host_profile.display_name, ' ', 1) AS "hostFirstName",
        (a.status = 'FULL' OR a.joined_count >= a.max_participants) AS "isFull",
        GREATEST(a.max_participants - a.joined_count, 0)::integer AS "spotsLeft",
        CASE
          WHEN viewer.origin IS NULL THEN NULL
          ELSE ST_Distance(a.venue_location, viewer.origin, false)::double precision
        END AS "distanceMeters",
        viewer.discovery_radius_km AS "viewerRadiusKm",
        viewer.location_neighborhood_id AS "viewerNeighborhoodId",
        COALESCE(vic.match_count, 0)::integer AS "sharedInterestMatches",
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
              WHEN host_profile.hosted_completed_count >= 1 AND penalized_host.user_id IS NULL THEN 2
              ELSE 0
            END
        )::integer AS "hostTrustBonus",
        COALESCE(vaf.is_saved, FALSE) AS "isSaved",
        CASE
          WHEN a.host_user_id = viewer.viewer_id THEN 'HOST'
          WHEN COALESCE(vaf.is_joined, FALSE) THEN 'JOINED'
          WHEN COALESCE(vaf.is_pending, FALSE) THEN 'PENDING'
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
      LEFT JOIN viewer_interest_counts AS vic ON vic.category_id = a.category_id
      LEFT JOIN viewer_blocked_hosts AS vbh ON vbh.host_id = a.host_user_id
      LEFT JOIN viewer_reported_activities AS vra ON vra.activity_id = a.id
      LEFT JOIN penalized_hosts AS penalized_host ON penalized_host.user_id = a.host_user_id
      LEFT JOIN viewer_activity_flags AS vaf ON vaf.activity_id = a.id
      LEFT JOIN media_assets AS cover_asset ON cover_asset.id = a.cover_asset_id
        AND cover_asset.status = 'ACTIVE'
      LEFT JOIN media_assets AS host_avatar ON host_avatar.id = host_profile.avatar_asset_id
        AND host_avatar.status = 'ACTIVE'
      WHERE a.deleted_at IS NULL
        AND a.moderation_paused = FALSE
        AND a.status IN ('PUBLISHED', 'FULL')
        AND a.visibility = 'PUBLIC'
        AND a.start_time > NOW() - INTERVAL '30 minutes'
        AND vbh.host_id IS NULL
        AND vra.activity_id IS NULL
        ${radiusPredicate}
        ${viewportPredicate}
    ), activity_metrics AS (
      SELECT
        activity_rows.*,
        ST_Y(activity_rows."venueGeometry") AS "venueLat",
        ST_X(activity_rows."venueGeometry") AS "venueLng",
        CASE
          WHEN activity_rows."distanceMeters" IS NULL THEN NULL
          ELSE GREATEST(0.5, ROUND(activity_rows."distanceMeters" / 500.0) * 0.5)::double precision
        END AS "roundedDistanceKm",
        ${
          location.withinProfileRadius
            ? sql`TRUE`
            : sql`CASE
          WHEN activity_rows."distanceMeters" IS NULL THEN FALSE
          ELSE activity_rows."distanceMeters" <= activity_rows."viewerRadiusKm" * 1000
        END`
        } AS "withinProfileRadius",
        CASE
          WHEN activity_rows."neighborhoodId" = activity_rows."viewerNeighborhoodId" THEN 5
          WHEN activity_rows."distanceMeters" IS NULL THEN 0
          WHEN activity_rows."distanceMeters" <= 3000 THEN 5
          WHEN activity_rows."distanceMeters" <= 8000 THEN 3
          WHEN activity_rows."distanceMeters" <= 15000 THEN 1
          ELSE 0
        END::integer AS "proximityScore"
      FROM activity_rows
    ), scored AS (
      SELECT
        activity_metrics.*,
        (
          3 * activity_metrics."sharedInterestMatches"
          + activity_metrics."proximityScore"
          + activity_metrics."timeUrgencyScore"
          + activity_metrics."availabilityBonus"
          + activity_metrics."hostTrustBonus"
        )::integer AS "recommendationScore"
      FROM activity_metrics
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
