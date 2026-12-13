import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { apiPage } from '../../common/pagination/api-page';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  communities,
  communityMembers,
} from '../../infrastructure/database/schema/activities.schema';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';
import type { CommunitiesQuery, CommunityPageQuery } from './dto/communities-query.dto';
import {
  decodeCommunityCursor,
  encodeActivitiesCursor,
  encodeDirectoryCursor,
  encodeMembersCursor,
  type CommunityCursor,
} from './communities-cursor';

const DIRECTORY_CACHE_TTL_SECONDS = 120;
const DIRECTORY_CACHE_INDEX_TTL_SECONDS = 130;

interface CommunityDirectoryRow extends Record<string, unknown> {
  id: string;
  slug: string;
  name: string;
  nameKey: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  categoryIconName: string;
  neighborhoodName: string | null;
  coverUrl: string;
  memberCount: number;
}

interface CommunityActivityRow extends Record<string, unknown> {
  id: string;
  title: string;
  description: string;
  startTime: Date | string;
  endTime: Date | string;
  cursorStartTime: string;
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
  viewerParticipantStatus: string | null;
  viewerRequestStatus: string | null;
  isSaved: boolean;
}

interface CommunityMemberRow extends Record<string, unknown> {
  userId: string;
  displayName: string;
  nameKey: string;
  avatarUrl: string | null;
  neighborhoodId: string | null;
  neighborhoodName: string | null;
  neighborhoodZone: string | null;
  role: 'ADMIN' | 'MODERATOR' | 'MEMBER';
  roleRank: number;
  joinedAt: Date | string;
}

const unavailableCommunity = () =>
  new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function costLabel(costType: string, costAmountInr: number | null): string {
  if (costType === 'FREE') return 'Free';
  return costAmountInr === null ? 'Shared cost' : `Est. ₹${costAmountInr} split`;
}

function roleRank(role: string): number {
  return role === 'ADMIN' ? 0 : role === 'MODERATOR' ? 1 : 2;
}

@Injectable()
export class CommunitiesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  async listCommunities(viewerId: string, query: CommunitiesQuery) {
    const cursor = query.cursor
      ? (decodeCommunityCursor(query.cursor, 'directory') as Extract<
          CommunityCursor,
          { kind: 'directory' }
        >)
      : undefined;
    const cacheDigest = createHash('sha256')
      .update(
        JSON.stringify({
          city: 'pune',
          q: query.q?.trim().toLowerCase() || null,
          categorySlug: query.categorySlug ?? null,
          neighborhoodId: query.neighborhoodId ?? null,
          cursor: query.cursor ?? null,
          limit: query.limit,
        }),
      )
      .digest('hex');

    let rows: CommunityDirectoryRow[] | undefined;
    if (!query.mine) {
      rows = await this.readDirectoryCache(cacheDigest);
    }
    if (!rows) {
      rows = await this.queryDirectory(viewerId, query, cursor);
      if (!query.mine) await this.writeDirectoryCache(cacheDigest, rows);
    }

    const hasMore = rows.length > query.limit;
    const pageRows = rows.slice(0, query.limit);
    const joinedCommunityIds = query.mine
      ? new Set(pageRows.map((row) => row.id))
      : await this.findJoinedCommunityIds(
          viewerId,
          pageRows.map((row) => row.id),
        );
    const items = pageRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      categorySlug: row.categorySlug,
      categoryName: row.categoryName,
      categoryIconName: row.categoryIconName,
      neighborhoodName: row.neighborhoodName,
      coverUrl: row.coverUrl,
      memberCount: Number(row.memberCount),
      isJoined: joinedCommunityIds.has(row.id),
    }));
    const lastRow = pageRows.at(-1);
    const nextCursor =
      hasMore && lastRow ? encodeDirectoryCursor(lastRow.id, lastRow.nameKey) : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async getCommunityDetail(viewerId: string, communityId: string) {
    const result = await this.database.db.execute<{
      id: string;
      slug: string;
      name: string;
      description: string;
      rulesText: string;
      joinPolicy: string;
      memberCount: number;
      coverUrl: string;
      categoryId: string;
      categorySlug: string;
      categoryName: string;
      categoryIconName: string;
      categoryColorToken: string;
      neighborhoodId: string | null;
      neighborhoodName: string | null;
      viewerRole: 'ADMIN' | 'MODERATOR' | 'MEMBER' | null;
      notifyNewActivities: boolean | null;
    }>(sql`
      SELECT
        community.id,
        community.slug,
        community.name,
        community.description,
        community.rules_text AS "rulesText",
        community.join_policy AS "joinPolicy",
        community.member_count AS "memberCount",
        COALESCE(cover.public_url, category.default_cover_key) AS "coverUrl",
        category.id AS "categoryId",
        category.slug AS "categorySlug",
        category.name AS "categoryName",
        category.icon_name AS "categoryIconName",
        category.color_token AS "categoryColorToken",
        neighborhood.id AS "neighborhoodId",
        neighborhood.name AS "neighborhoodName",
        viewer_membership.role AS "viewerRole",
        viewer_membership.notify_new_activities AS "notifyNewActivities"
      FROM communities AS community
      INNER JOIN activity_categories AS category ON category.id = community.category_id
      LEFT JOIN neighborhoods AS neighborhood ON neighborhood.id = community.neighborhood_id
      LEFT JOIN media_assets AS cover ON cover.id = community.cover_asset_id
        AND cover.status = 'ACTIVE' AND cover.purpose = 'COMMUNITY_COVER'
      LEFT JOIN community_members AS viewer_membership
        ON viewer_membership.community_id = community.id
        AND viewer_membership.user_id = ${viewerId}::uuid
      WHERE community.id = ${communityId}::uuid
        AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
        AND (neighborhood.id IS NULL OR neighborhood.city_code = 'pune')
      LIMIT 1`);
    const community = result.rows[0];
    if (!community) throw unavailableCommunity();

    const [adminCountResult, adminsResult, viewerRequestResult, pendingRequestsResult] =
      await Promise.all([
        this.database.db.execute<{ count: number }>(sql`
          SELECT COUNT(*)::integer AS count
          FROM community_members
          WHERE community_id = ${communityId}::uuid AND role = 'ADMIN'`),
        this.database.db.execute<{
          userId: string;
          displayName: string;
          avatarUrl: string | null;
        }>(sql`
          SELECT member.user_id AS "userId",
                 profile.display_name AS "displayName",
                 avatar.public_url AS "avatarUrl"
          FROM community_members AS member
          INNER JOIN users AS account ON account.id = member.user_id
            AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
          INNER JOIN user_profiles AS profile ON profile.user_id = account.id
          LEFT JOIN media_assets AS avatar ON avatar.id = profile.avatar_asset_id
            AND avatar.status = 'ACTIVE' AND avatar.purpose = 'AVATAR'
          WHERE member.community_id = ${communityId}::uuid AND member.role = 'ADMIN'
            AND NOT EXISTS (
              SELECT 1 FROM user_blocks AS block
              WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = account.id)
                 OR (block.blocker_id = account.id AND block.blocked_id = ${viewerId}::uuid)
            )
          ORDER BY LOWER(profile.display_name), account.id
          LIMIT 3`),
        this.database.db.execute<{ status: string }>(sql`
          SELECT status FROM community_join_requests
          WHERE community_id = ${communityId}::uuid AND user_id = ${viewerId}::uuid
          LIMIT 1`),
        community.viewerRole === 'ADMIN'
          ? this.database.db.execute<{ count: number }>(sql`
              SELECT COUNT(*)::integer AS count
              FROM community_join_requests
              WHERE community_id = ${communityId}::uuid AND status = 'PENDING'`)
          : Promise.resolve({ rows: [{ count: 0 }] }),
      ]);

    return {
      id: community.id,
      slug: community.slug,
      name: community.name,
      description: community.description,
      rulesText: community.rulesText,
      joinPolicy: community.joinPolicy,
      memberCount: Number(community.memberCount),
      coverUrl: community.coverUrl,
      category: {
        id: community.categoryId,
        slug: community.categorySlug,
        name: community.categoryName,
        iconName: community.categoryIconName,
        colorToken: community.categoryColorToken,
      },
      neighborhood:
        community.neighborhoodId && community.neighborhoodName
          ? { id: community.neighborhoodId, name: community.neighborhoodName }
          : null,
      isJoined: community.viewerRole !== null,
      viewerRole: community.viewerRole,
      viewerRequestStatus: viewerRequestResult.rows[0]?.status ?? null,
      pendingRequestsCount: Number(pendingRequestsResult.rows[0]?.count ?? 0),
      notifyNewActivities: community.notifyNewActivities,
      adminSummary: {
        count: Number(adminCountResult.rows[0]?.count ?? 0),
        members: adminsResult.rows,
      },
    };
  }

  async getCommunityActivities(viewerId: string, communityId: string, query: CommunityPageQuery) {
    await this.assertActiveCommunity(communityId);
    const cursor = query.cursor
      ? (decodeCommunityCursor(query.cursor, 'activities') as Extract<
          CommunityCursor,
          { kind: 'activities' }
        >)
      : undefined;
    const cursorFilter = cursor
      ? sql`AND (activity.start_time, activity.id) > (${cursor.startsAt}::timestamptz, ${cursor.id}::uuid)`
      : sql``;

    const result = await this.database.db.execute<CommunityActivityRow>(sql`
      SELECT
        activity.id,
        activity.title,
        activity.description,
        activity.start_time AS "startTime",
        activity.end_time AS "endTime",
        TO_CHAR(activity.start_time AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "cursorStartTime",
        activity.status,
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
        COALESCE(cover.public_url, category.default_cover_key) AS "coverUrl",
        neighborhood.id AS "neighborhoodId",
        neighborhood.name AS "neighborhoodName",
        activity.venue_name AS "venueName",
        viewer_participant.status AS "viewerParticipantStatus",
        viewer_request.status AS "viewerRequestStatus",
        EXISTS (
          SELECT 1 FROM saved_activities AS saved
          WHERE saved.user_id = ${viewerId}::uuid AND saved.activity_id = activity.id
        ) AS "isSaved"
      FROM activities AS activity
      INNER JOIN communities AS community ON community.id = activity.community_id
        AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
      INNER JOIN users AS host ON host.id = activity.host_user_id
        AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
      INNER JOIN user_profiles AS host_profile ON host_profile.user_id = host.id
      LEFT JOIN media_assets AS host_avatar ON host_avatar.id = host_profile.avatar_asset_id
        AND host_avatar.status = 'ACTIVE' AND host_avatar.purpose = 'AVATAR'
      INNER JOIN activity_categories AS category ON category.id = activity.category_id
      INNER JOIN neighborhoods AS neighborhood ON neighborhood.id = activity.neighborhood_id
      LEFT JOIN media_assets AS cover ON cover.id = activity.cover_asset_id
        AND cover.status = 'ACTIVE' AND cover.purpose = 'ACTIVITY_COVER'
      LEFT JOIN LATERAL (
        SELECT participant.status FROM activity_participants AS participant
        WHERE participant.activity_id = activity.id AND participant.user_id = ${viewerId}::uuid
        LIMIT 1
      ) AS viewer_participant ON TRUE
      LEFT JOIN LATERAL (
        SELECT request.status FROM activity_join_requests AS request
        WHERE request.activity_id = activity.id AND request.requester_user_id = ${viewerId}::uuid
          AND request.status = 'PENDING'
        ORDER BY request.created_at DESC LIMIT 1
      ) AS viewer_request ON TRUE
      WHERE activity.community_id = ${communityId}::uuid
        AND activity.status IN ('PUBLISHED', 'FULL')
        AND activity.start_time >= NOW()
        AND activity.deleted_at IS NULL AND activity.moderation_paused = FALSE
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = host.id)
             OR (block.blocker_id = host.id AND block.blocked_id = ${viewerId}::uuid)
        )
        ${cursorFilter}
      ORDER BY activity.start_time, activity.id
      LIMIT ${query.limit + 1}`);

    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const items = rows.map((row) => {
      const isHost = row.hostUserId === viewerId;
      const viewerStatus = isHost
        ? 'HOST'
        : row.viewerParticipantStatus === 'CONFIRMED'
          ? 'JOINED'
          : row.viewerRequestStatus === 'PENDING'
            ? 'PENDING'
            : 'NONE';
      const costAmountInr = row.costAmountInr === null ? null : Number(row.costAmountInr);
      const joinedCount = Number(row.joinedCount);
      const maxParticipants = Number(row.maxParticipants);
      return {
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
        startTime: toIso(row.startTime),
        endTime: toIso(row.endTime),
        status: row.status,
        joinRule: row.joinRule,
        costType: row.costType,
        costAmountInr,
        costNote: row.costNote,
        costLabel: costLabel(row.costType, costAmountInr),
        vibeTags: row.vibeTags,
        joinedCount,
        maxParticipants,
        spotsLeft: Math.max(maxParticipants - joinedCount, 0),
        isFull: row.status === 'FULL' || joinedCount >= maxParticipants,
        coverUrl: row.coverUrl || row.defaultCoverKey,
        host: { displayName: row.hostDisplayName, avatarUrl: row.hostAvatarUrl },
        viewerStatus,
        isSaved: row.isSaved,
        roundedDistanceKm: null,
        sharedInterestMatches: 0,
        recommendationScore: 0,
      };
    });
    const lastRow = rows.at(-1);
    const nextCursor =
      hasMore && lastRow ? encodeActivitiesCursor(lastRow.id, lastRow.cursorStartTime) : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async getCommunityMembers(viewerId: string, communityId: string, query: CommunityPageQuery) {
    await this.assertActiveCommunity(communityId);
    const cursor = query.cursor
      ? (decodeCommunityCursor(query.cursor, 'members') as Extract<
          CommunityCursor,
          { kind: 'members' }
        >)
      : undefined;
    const cursorFilter = cursor
      ? sql`AND (CASE member.role WHEN 'ADMIN' THEN 0 WHEN 'MODERATOR' THEN 1 ELSE 2 END,
          LOWER(profile.display_name), member.user_id) > (${cursor.roleRank}, ${cursor.displayName}, ${cursor.id}::uuid)`
      : sql``;
    const result = await this.database.db.execute<CommunityMemberRow>(sql`
      SELECT
        member.user_id AS "userId",
        profile.display_name AS "displayName",
        LOWER(profile.display_name) AS "nameKey",
        avatar.public_url AS "avatarUrl",
        neighborhood.id AS "neighborhoodId",
        neighborhood.name AS "neighborhoodName",
        neighborhood.zone AS "neighborhoodZone",
        member.role,
        CASE member.role WHEN 'ADMIN' THEN 0 WHEN 'MODERATOR' THEN 1 ELSE 2 END AS "roleRank",
        member.joined_at AS "joinedAt"
      FROM community_members AS member
      INNER JOIN communities AS community ON community.id = member.community_id
        AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
      INNER JOIN users AS account ON account.id = member.user_id
        AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
      INNER JOIN user_profiles AS profile ON profile.user_id = account.id
      LEFT JOIN neighborhoods AS neighborhood ON neighborhood.id = profile.neighborhood_id
      LEFT JOIN media_assets AS avatar ON avatar.id = profile.avatar_asset_id
        AND avatar.status = 'ACTIVE' AND avatar.purpose = 'AVATAR'
      WHERE member.community_id = ${communityId}::uuid
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = account.id)
             OR (block.blocker_id = account.id AND block.blocked_id = ${viewerId}::uuid)
        )
        ${cursorFilter}
      ORDER BY "roleRank", LOWER(profile.display_name), member.user_id
      LIMIT ${query.limit + 1}`);

    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const items = rows.map((row) => ({
      userId: row.userId,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      neighborhood:
        row.neighborhoodId && row.neighborhoodName && row.neighborhoodZone
          ? { id: row.neighborhoodId, name: row.neighborhoodName, zone: row.neighborhoodZone }
          : null,
      role: row.role,
      joinedAt: toIso(row.joinedAt),
      isViewer: row.userId === viewerId,
    }));
    const lastRow = rows.at(-1);
    const nextCursor =
      hasMore && lastRow
        ? encodeMembersCursor(lastRow.userId, roleRank(lastRow.role), lastRow.nameKey)
        : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async joinCommunity(viewerId: string, communityId: string) {
    let membershipCreated = false;
    const response = await this.database.db.transaction(async (tx) => {
      const communityResult = await tx.execute<{
        id: string;
        joinPolicy: string;
        memberCount: number;
      }>(sql`
        SELECT id, join_policy AS "joinPolicy", member_count AS "memberCount"
        FROM communities
        WHERE id = ${communityId}::uuid AND status = 'ACTIVE' AND deleted_at IS NULL
        FOR UPDATE`);
      const community = communityResult.rows[0];
      if (!community) throw unavailableCommunity();
      if (community.joinPolicy !== 'OPEN') {
        throw new DomainException(
          ERROR_CODES.COMMUNITY_CLOSED,
          'This community is not open to new members.',
        );
      }

      const userResult = await tx.execute<{ verified: boolean }>(sql`
        SELECT email_verified_at IS NOT NULL AS verified
        FROM users WHERE id = ${viewerId}::uuid AND status = 'ACTIVE' AND deleted_at IS NULL
        LIMIT 1`);
      if (userResult.rows[0]?.verified !== true) {
        throw new DomainException(
          ERROR_CODES.EMAIL_UNVERIFIED,
          'Verify your email before joining a community.',
        );
      }

      const [inserted] = await tx
        .insert(communityMembers)
        .values({ communityId, userId: viewerId, role: 'MEMBER' })
        .onConflictDoNothing()
        .returning({ userId: communityMembers.userId });
      if (!inserted) return { joined: true as const, memberCount: Number(community.memberCount) };
      membershipCreated = true;

      const [updated] = await tx
        .update(communities)
        .set({ memberCount: sql`${communities.memberCount} + 1` })
        .where(eq(communities.id, communityId))
        .returning({ memberCount: communities.memberCount });
      return {
        joined: true as const,
        memberCount: Number(updated?.memberCount ?? community.memberCount + 1),
      };
    });
    if (membershipCreated) await this.clearCommunityDirectoryCache();
    return response;
  }

  async leaveCommunity(viewerId: string, communityId: string) {
    let membershipRemoved = false;
    const response = await this.database.db.transaction(async (tx) => {
      const communityResult = await tx.execute<{ id: string; memberCount: number }>(sql`
        SELECT id, member_count AS "memberCount"
        FROM communities
        WHERE id = ${communityId}::uuid AND status = 'ACTIVE' AND deleted_at IS NULL
        FOR UPDATE`);
      const community = communityResult.rows[0];
      if (!community) throw unavailableCommunity();

      const membershipResult = await tx.execute<{ role: string }>(sql`
        SELECT role FROM community_members
        WHERE community_id = ${communityId}::uuid AND user_id = ${viewerId}::uuid
        FOR UPDATE`);
      const membership = membershipResult.rows[0];
      if (!membership)
        return { joined: false as const, memberCount: Number(community.memberCount) };

      if (membership.role === 'ADMIN') {
        const admins = await tx.execute<{ count: number }>(sql`
          SELECT COUNT(*)::integer AS count FROM community_members
          WHERE community_id = ${communityId}::uuid AND role = 'ADMIN'`);
        if (Number(admins.rows[0]?.count ?? 0) <= 1) {
          throw new DomainException(
            ERROR_CODES.SOLE_ADMIN,
            'Assign another community admin before leaving.',
          );
        }
      }

      await tx
        .delete(communityMembers)
        .where(
          and(eq(communityMembers.communityId, communityId), eq(communityMembers.userId, viewerId)),
        );
      membershipRemoved = true;
      const result = await tx.execute<{ memberCount: number }>(sql`
        UPDATE communities SET member_count = member_count - 1
        WHERE id = ${communityId}::uuid RETURNING member_count AS "memberCount"`);
      return { joined: false as const, memberCount: Number(result.rows[0]?.memberCount ?? 0) };
    });
    if (membershipRemoved) await this.clearCommunityDirectoryCache();
    return response;
  }

  async removeMember(actorId: string, communityId: string, targetUserId: string) {
    if (actorId === targetUserId) {
      throw new DomainException(
        ERROR_CODES.BAD_REQUEST,
        'You cannot remove yourself from the community.',
      );
    }
    let membershipRemoved = false;
    const response = await this.database.db.transaction(async (tx) => {
      const communityResult = await tx.execute<{ id: string }>(sql`
        SELECT id FROM communities
        WHERE id = ${communityId}::uuid AND status = 'ACTIVE' AND deleted_at IS NULL
        FOR UPDATE`);
      if (!communityResult.rows[0]) throw unavailableCommunity();

      const actorResult = await tx.execute<{
        globalRole: string;
        communityRole: string | null;
      }>(sql`
        SELECT account.role AS "globalRole", membership.role AS "communityRole"
        FROM users AS account
        LEFT JOIN community_members AS membership
          ON membership.community_id = ${communityId}::uuid AND membership.user_id = account.id
        WHERE account.id = ${actorId}::uuid AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
        LIMIT 1`);
      const actor = actorResult.rows[0];
      const canRemove =
        actor?.globalRole === 'ADMIN' ||
        actor?.globalRole === 'MODERATOR' ||
        actor?.communityRole === 'ADMIN';
      if (!canRemove) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Only a community admin or moderator can remove members.',
        );
      }

      const targetResult = await tx.execute<{ role: string }>(sql`
        SELECT role FROM community_members
        WHERE community_id = ${communityId}::uuid AND user_id = ${targetUserId}::uuid
        FOR UPDATE`);
      const target = targetResult.rows[0];
      if (!target) {
        throw new DomainException(
          ERROR_CODES.NOT_FOUND,
          'This user is not a member of the community.',
        );
      }
      if (target.role === 'ADMIN') {
        const admins = await tx.execute<{ count: number }>(sql`
          SELECT COUNT(*)::integer AS count FROM community_members
          WHERE community_id = ${communityId}::uuid AND role = 'ADMIN'`);
        if (Number(admins.rows[0]?.count ?? 0) <= 1) {
          throw new DomainException(
            ERROR_CODES.SOLE_ADMIN,
            'A community must keep at least one admin.',
          );
        }
      }

      await tx
        .delete(communityMembers)
        .where(
          and(
            eq(communityMembers.communityId, communityId),
            eq(communityMembers.userId, targetUserId),
          ),
        );
      membershipRemoved = true;
      await tx.execute(sql`
        UPDATE communities SET member_count = member_count - 1
        WHERE id = ${communityId}::uuid`);
      return { removed: true as const };
    });
    if (membershipRemoved) await this.clearCommunityDirectoryCache();
    return response;
  }

  async clearCommunityDirectoryCache(): Promise<void> {
    const indexKey = RedisKeys.communityDirectoryIndex();
    try {
      const digests = await this.redis.client.smembers(indexKey);
      const pageKeys = digests.map((digest) => RedisKeys.communityDirectoryPage(digest));
      await this.redis.client.del(indexKey, ...pageKeys);
    } catch {
      // Directory entries have a 120-second TTL; cache failure must never fail a DB mutation.
    }
  }

  private async queryDirectory(
    viewerId: string,
    query: CommunitiesQuery,
    cursor: Extract<CommunityCursor, { kind: 'directory' }> | undefined,
  ): Promise<CommunityDirectoryRow[]> {
    const filters: SQL[] = [
      sql`community.status = 'ACTIVE'`,
      sql`community.deleted_at IS NULL`,
      sql`community.is_seed_curated = TRUE`,
      sql`(neighborhood.id IS NULL OR neighborhood.city_code = 'pune')`,
    ];
    const q = query.q?.trim();
    if (q) {
      const pattern = `%${q}%`;
      filters.push(
        sql`(community.name ILIKE ${pattern} OR community.description ILIKE ${pattern} OR category.name ILIKE ${pattern})`,
      );
    }
    if (query.categorySlug) filters.push(sql`category.slug = ${query.categorySlug}`);
    if (query.neighborhoodId)
      filters.push(sql`community.neighborhood_id = ${query.neighborhoodId}::uuid`);
    if (query.mine) {
      // Mine pages are always uncached and append the viewer predicate below.
      filters.push(sql`EXISTS (
        SELECT 1 FROM community_members AS mine
        WHERE mine.community_id = community.id AND mine.user_id = ${viewerId}::uuid
      )`);
    }
    if (cursor) {
      filters.push(
        sql`(LOWER(community.name), community.id) > (${cursor.nameKey}, ${cursor.id}::uuid)`,
      );
    }

    const result = await this.database.db.execute<CommunityDirectoryRow>(sql`
      SELECT
        community.id,
        community.slug,
        community.name,
        LOWER(community.name) AS "nameKey",
        community.description,
        category.slug AS "categorySlug",
        category.name AS "categoryName",
        category.icon_name AS "categoryIconName",
        neighborhood.name AS "neighborhoodName",
        COALESCE(cover.public_url, category.default_cover_key) AS "coverUrl",
        community.member_count AS "memberCount"
      FROM communities AS community
      INNER JOIN activity_categories AS category ON category.id = community.category_id
      LEFT JOIN neighborhoods AS neighborhood ON neighborhood.id = community.neighborhood_id
      LEFT JOIN media_assets AS cover ON cover.id = community.cover_asset_id
        AND cover.status = 'ACTIVE' AND cover.purpose = 'COMMUNITY_COVER'
      WHERE ${sql.join(filters, sql` AND `)}
      ORDER BY LOWER(community.name), community.id
      LIMIT ${query.limit + 1}`);
    return result.rows;
  }

  private async assertActiveCommunity(communityId: string): Promise<void> {
    const result = await this.database.db.execute<{ id: string }>(sql`
      SELECT id FROM communities
      WHERE id = ${communityId}::uuid AND status = 'ACTIVE' AND deleted_at IS NULL
      LIMIT 1`);
    if (!result.rows[0]) throw unavailableCommunity();
  }

  private async findJoinedCommunityIds(viewerId: string, ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const memberships = await this.database.db
      .select({ communityId: communityMembers.communityId })
      .from(communityMembers)
      .where(
        and(eq(communityMembers.userId, viewerId), inArray(communityMembers.communityId, ids)),
      );
    return new Set(memberships.map((membership) => membership.communityId));
  }

  private async readDirectoryCache(digest: string): Promise<CommunityDirectoryRow[] | undefined> {
    try {
      const value = await this.redis.client.get(RedisKeys.communityDirectoryPage(digest));
      if (!value) return undefined;
      const rows: unknown = JSON.parse(value);
      return Array.isArray(rows) ? (rows as CommunityDirectoryRow[]) : undefined;
    } catch {
      return undefined;
    }
  }

  private async writeDirectoryCache(digest: string, rows: CommunityDirectoryRow[]): Promise<void> {
    try {
      await this.redis.client.set(
        RedisKeys.communityDirectoryPage(digest),
        JSON.stringify(rows),
        'EX',
        DIRECTORY_CACHE_TTL_SECONDS,
      );
      const indexKey = RedisKeys.communityDirectoryIndex();
      await this.redis.client.sadd(indexKey, digest);
      await this.redis.client.expire(indexKey, DIRECTORY_CACHE_INDEX_TTL_SECONDS);
    } catch {
      // PostgreSQL remains the source of truth when Redis is unavailable.
    }
  }
}
