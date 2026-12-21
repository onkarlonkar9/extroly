import { Injectable } from '@nestjs/common';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { activityCategories, notifications } from '../../infrastructure/database/schema';
import { activityFeedCtes } from './activity-query';
import type { HomeQuery } from './dto/home-query.dto';
import { dateBoundsForWindow } from './date-window';
import { mapActivitySummary, type ActivitySummaryRow } from './mappers/activity-summary.mapper';

interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  iconName: string;
  colorToken: string;
}

interface SeedCommunityRow extends Record<string, unknown> {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  categoryIconName: string;
  neighborhoodName: string | null;
  coverUrl: string;
  memberCount: number;
  maxMembers: number | null;
  visibility: string;
  joinPolicy: string;
  isOpenForJoining: boolean;
  isFull: boolean;
  hostName: string | null;
  isJoined: boolean;
  viewerRequestStatus: string | null;
}

@Injectable()
export class HomeFeedService {
  constructor(private readonly database: DatabaseService) {}

  async getHome(viewerId: string, query: HomeQuery) {
    const location = { neighborhoodId: query.neighborhoodId, lat: query.lat, lng: query.lng };
    const bounds = dateBoundsForWindow('today');
    const ctes = activityFeedCtes(viewerId, location);

    const [
      categories,
      todayRows,
      recommendedRows,
      nearbyRows,
      trendingRows,
      seedCommunities,
      unread,
    ] = await Promise.all([
      this.database.db
        .select({
          id: activityCategories.id,
          slug: activityCategories.slug,
          name: activityCategories.name,
          iconName: activityCategories.iconName,
          colorToken: activityCategories.colorToken,
        })
        .from(activityCategories)
        .where(eq(activityCategories.isActive, true))
        .orderBy(asc(activityCategories.sortOrder), asc(activityCategories.name)),
      this.database.db.execute<ActivitySummaryRow>(sql`${ctes}
          SELECT scored.* FROM scored
          WHERE scored."startTime" >= ${bounds.from}
            AND scored."startTime" < ${bounds.to}
          ORDER BY scored."startTime" ASC, scored.id ASC
          LIMIT 8`),
      this.database.db.execute<ActivitySummaryRow>(sql`${ctes}
          SELECT scored.* FROM scored CROSS JOIN feed_meta
          ORDER BY
            CASE WHEN feed_meta."hasPersonalizedMatch" THEN 0 ELSE 1 END ASC,
            CASE WHEN feed_meta."hasPersonalizedMatch" THEN scored."recommendationScore" END DESC NULLS LAST,
            CASE WHEN NOT feed_meta."hasPersonalizedMatch" THEN scored."startTime" END ASC NULLS LAST,
            CASE WHEN NOT feed_meta."hasPersonalizedMatch" THEN scored."joinedCount" END DESC NULLS LAST,
            scored.id ASC
          LIMIT 10`),
      this.database.db.execute<ActivitySummaryRow>(sql`${activityFeedCtes(viewerId, {
        ...location,
        withinProfileRadius: true,
      })}
          SELECT scored.* FROM scored
          WHERE scored."withinProfileRadius" = TRUE
          ORDER BY scored."distanceMeters" ASC, scored."startTime" ASC, scored.id ASC
          LIMIT 10`),
      this.database.db.execute<ActivitySummaryRow>(sql`${ctes}
          SELECT scored.* FROM scored
          WHERE scored.status = 'PUBLISHED'
            AND NOT scored."isFull"
            AND scored."joinedCount"::numeric / scored."maxParticipants"::numeric BETWEEN 0.60 AND 0.90
          ORDER BY scored."joinedCount"::numeric / scored."maxParticipants"::numeric DESC,
            scored."startTime" ASC, scored.id ASC
          LIMIT 10`),
      this.listSeedCommunities(viewerId),
      this.database.db
        .select({ value: sql<number>`COUNT(*)::integer` })
        .from(notifications)
        .where(and(eq(notifications.recipientUserId, viewerId), isNull(notifications.readAt)))
        .then((rows) => rows[0]?.value ?? 0),
    ]);

    return {
      categories: categories satisfies CategoryDto[],
      todayPlans: todayRows.rows.map(mapActivitySummary),
      recommendedPlans: recommendedRows.rows.map(mapActivitySummary),
      nearbyPlans: nearbyRows.rows.map(mapActivitySummary),
      trendingPlans: trendingRows.rows.map(mapActivitySummary),
      seedCommunities,
      unreadNotificationsCount: unread,
    };
  }

  private async listSeedCommunities(viewerId: string): Promise<SeedCommunityRow[]> {
    const result = await this.database.db.execute<SeedCommunityRow>(sql`
      SELECT
        community.id AS "id",
        community.slug AS "slug",
        community.name AS "name",
        community.description AS "description",
        category.slug AS "categorySlug",
        category.name AS "categoryName",
        category.icon_name AS "categoryIconName",
        neighborhood.name AS "neighborhoodName",
        COALESCE(cover_asset.public_url, category.default_cover_key) AS "coverUrl",
        community.member_count AS "memberCount",
        community.max_members AS "maxMembers",
        community.visibility AS "visibility",
        community.join_policy AS "joinPolicy",
        community.is_open_for_joining AS "isOpenForJoining",
        (community.max_members IS NOT NULL AND community.member_count >= community.max_members) AS "isFull",
        host_profile.display_name AS "hostName",
        EXISTS (
          SELECT 1 FROM community_members AS membership
          WHERE membership.community_id = community.id AND membership.user_id = ${viewerId}::uuid
        ) AS "isJoined",
        (
          SELECT req.status FROM community_join_requests AS req
          WHERE req.community_id = community.id AND req.user_id = ${viewerId}::uuid
          LIMIT 1
        ) AS "viewerRequestStatus"
      FROM communities AS community
      INNER JOIN activity_categories AS category ON category.id = community.category_id
        AND category.is_active = TRUE
      LEFT JOIN user_profiles AS host_profile ON host_profile.user_id = community.creator_user_id
      LEFT JOIN neighborhoods AS neighborhood ON neighborhood.id = community.neighborhood_id
      LEFT JOIN media_assets AS cover_asset ON cover_asset.id = community.cover_asset_id
        AND cover_asset.status = 'ACTIVE'
      WHERE community.is_seed_curated = TRUE
        AND community.visibility = 'PUBLIC'
        AND community.status = 'ACTIVE'
        AND community.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS blocked
          WHERE (blocked.blocker_id = ${viewerId}::uuid AND blocked.blocked_id = community.creator_user_id)
             OR (blocked.blocker_id = community.creator_user_id AND blocked.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY
        CASE WHEN EXISTS (
          SELECT 1
          FROM user_interests AS selected_interest
          INNER JOIN interests AS interest ON interest.id = selected_interest.interest_id
          WHERE selected_interest.user_id = ${viewerId}::uuid
            AND interest.activity_category_id = community.category_id
            AND interest.is_active = TRUE
        ) THEN 0 ELSE 1 END ASC,
        community.member_count DESC,
        community.id ASC
      LIMIT 8`);

    return result.rows;
  }
}
