import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  type ActivityGroupSummaryDto,
  type CommunityVisibility,
  ERROR_CODES,
} from '@extroly/contracts';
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
  maxMembers: number | null;
  visibility: CommunityVisibility;
  joinPolicy: 'OPEN' | 'APPROVAL_REQUIRED';
  isOpenForJoining: boolean;
  hostName: string | null;
  creatorUserId: string;
  viewerRole: 'ADMIN' | 'MODERATOR' | 'MEMBER' | null;
  viewerRequestStatus: string | null;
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
    const effectiveScope = query.scope ?? (query.mine ? 'my' : 'public');
    const cursor = query.cursor
      ? (decodeCommunityCursor(query.cursor, 'directory') as Extract<
          CommunityCursor,
          { kind: 'directory' }
        >)
      : undefined;
    const isCacheable = effectiveScope === 'public';
    const cacheDigest = createHash('sha256')
      .update(
        JSON.stringify({
          city: 'pune',
          v: 2,
          scope: effectiveScope,
          q: query.q?.trim().toLowerCase() || null,
          categorySlug: query.categorySlug ?? null,
          neighborhoodId: query.neighborhoodId ?? null,
          cursor: query.cursor ?? null,
          limit: query.limit,
        }),
      )
      .digest('hex');

    let rows: CommunityDirectoryRow[] | undefined;
    if (isCacheable) {
      rows = await this.readDirectoryCache(cacheDigest);
    }
    if (!rows) {
      rows = await this.queryDirectory(viewerId, query, effectiveScope, cursor);
      if (isCacheable) await this.writeDirectoryCache(cacheDigest, rows);
    }

    const hasMore = rows.length > query.limit;
    const pageRows = rows.slice(0, query.limit);
    const ids = pageRows.map((row) => row.id);
    const [membershipMap, requestMap] =
      ids.length > 0
        ? await Promise.all([
            this.findViewerRoles(viewerId, ids),
            this.findViewerRequestStatuses(viewerId, ids),
          ])
        : [new Map<string, 'ADMIN' | 'MODERATOR' | 'MEMBER'>(), new Map<string, string>()];

    const items = pageRows.map((row) => {
      const memberCount = Number(row.memberCount);
      const maxMembers = row.maxMembers !== null && row.maxMembers !== undefined ? Number(row.maxMembers) : null;
      const viewerRole = row.viewerRole ?? membershipMap.get(row.id) ?? null;
      const viewerRequestStatus = row.viewerRequestStatus ?? requestMap.get(row.id) ?? null;
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        categorySlug: row.categorySlug,
        categoryName: row.categoryName,
        categoryIconName: row.categoryIconName,
        neighborhoodName: row.neighborhoodName,
        coverUrl: row.coverUrl,
        memberCount,
        maxMembers,
        visibility: row.visibility ?? 'PUBLIC',
        joinPolicy: row.joinPolicy ?? 'OPEN',
        isOpenForJoining: row.isOpenForJoining ?? true,
        isFull: maxMembers !== null && memberCount >= maxMembers,
        creatorUserId: row.creatorUserId,
        hostName: row.hostName,
        isJoined: viewerRole !== null,
        viewerRole,
        viewerRequestStatus,
      };
    });
    const lastRow = pageRows.at(-1);
    const nextCursor =
      hasMore && lastRow ? encodeDirectoryCursor(lastRow.id, lastRow.nameKey) : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async listActivityGroups(viewerId: string): Promise<ActivityGroupSummaryDto[]> {
    const res = await this.database.db.execute<{
      activityId: string;
      conversationId: string;
      title: string;
      coverUrl: string;
      startTime: Date | string;
      venueName: string;
      visibility: ActivityGroupSummaryDto['visibility'];
      status: string;
      joinedCount: number;
      maxParticipants: number;
      hostName: string;
      hostAvatarUrl: string | null;
      viewerRole: 'HOST' | 'PARTICIPANT';
      unreadCount: number;
      lastMessagePreview: string | null;
      lastMessageAt: Date | string | null;
    }>(sql`
      SELECT
        a.id AS "activityId",
        c.id AS "conversationId",
        a.title,
        COALESCE(cov.public_url, cat.default_cover_key) AS "coverUrl",
        a.start_time AS "startTime",
        a.venue_name AS "venueName",
        a.visibility,
        a.status,
        a.joined_count AS "joinedCount",
        a.max_participants AS "maxParticipants",
        hp.display_name AS "hostName",
        hav.public_url AS "hostAvatarUrl",
        CASE WHEN a.host_user_id = ${viewerId}::uuid THEN 'HOST' ELSE 'PARTICIPANT' END AS "viewerRole",
        cm.unread_count AS "unreadCount",
        c.last_message_preview AS "lastMessagePreview",
        c.last_message_at AS "lastMessageAt"
      FROM conversations c
      INNER JOIN conversation_members cm
        ON cm.conversation_id = c.id
       AND cm.user_id = ${viewerId}::uuid
       AND cm.membership_status = 'ACTIVE'
      INNER JOIN activities a ON a.id = c.activity_id AND a.deleted_at IS NULL
      INNER JOIN activity_categories cat ON cat.id = a.category_id
      LEFT JOIN media_assets cov ON cov.id = a.cover_asset_id AND cov.status = 'ACTIVE'
      INNER JOIN user_profiles hp ON hp.user_id = a.host_user_id
      LEFT JOIN media_assets hav ON hav.id = hp.avatar_asset_id AND hav.status = 'ACTIVE'
      WHERE c.type = 'ACTIVITY_GROUP'
        AND a.status IN ('DRAFT', 'PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')
      ORDER BY COALESCE(c.last_message_at, a.start_time) DESC, a.start_time ASC
      LIMIT 40`);

    return res.rows.map((row) => ({
      activityId: row.activityId,
      conversationId: row.conversationId,
      title: row.title,
      coverUrl: row.coverUrl,
      startTime: toIso(row.startTime),
      venueName: row.venueName,
      visibility: row.visibility,
      status: row.status,
      joinedCount: Number(row.joinedCount),
      maxParticipants: Number(row.maxParticipants),
      hostName: row.hostName,
      hostAvatarUrl: row.hostAvatarUrl,
      viewerRole: row.viewerRole,
      unreadCount: Number(row.unreadCount ?? 0),
      lastMessagePreview: row.lastMessagePreview,
      lastMessageAt: row.lastMessageAt ? toIso(row.lastMessageAt) : null,
    }));
  }

  async getCommunityDetail(viewerId: string, communityId: string) {
    const result = await this.database.db.execute<{
      id: string;
      slug: string;
      name: string;
      description: string;
      rulesText: string;
      joinPolicy: string;
      visibility: CommunityVisibility;
      maxMembers: number | null;
      isOpenForJoining: boolean;
      status: string;
      creatorUserId: string;
      hostName: string | null;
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
      hasPendingInvite: boolean;
    }>(sql`
      SELECT
        community.id,
        community.slug,
        community.name,
        community.description,
        community.rules_text AS "rulesText",
        community.join_policy AS "joinPolicy",
        community.visibility,
        community.max_members AS "maxMembers",
        community.is_open_for_joining AS "isOpenForJoining",
        community.status,
        community.creator_user_id AS "creatorUserId",
        creator_profile.display_name AS "hostName",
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
        viewer_membership.notify_new_activities AS "notifyNewActivities",
        EXISTS (
          SELECT 1 FROM community_invites inv
          WHERE inv.community_id = community.id
            AND inv.invitee_user_id = ${viewerId}::uuid
            AND inv.status = 'PENDING'
        ) AS "hasPendingInvite"
      FROM communities AS community
      INNER JOIN activity_categories AS category ON category.id = community.category_id
      LEFT JOIN user_profiles AS creator_profile ON creator_profile.user_id = community.creator_user_id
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

    if (
      community.visibility === 'CLOSE_FRIENDS' &&
      community.viewerRole === null &&
      community.creatorUserId !== viewerId &&
      !community.hasPendingInvite
    ) {
      throw unavailableCommunity();
    }

    const canSeePrivateContent =
      community.visibility === 'PUBLIC' || community.viewerRole !== null;

    const [adminCountResult, adminsResult, viewerRequestResult, pendingRequestsResult] =
      await Promise.all([
        this.database.db.execute<{ count: number }>(sql`
          SELECT COUNT(*)::integer AS count
          FROM community_members
          WHERE community_id = ${communityId}::uuid AND role = 'ADMIN'`),
        canSeePrivateContent
          ? this.database.db.execute<{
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
              LIMIT 3`)
          : Promise.resolve({ rows: [] }),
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

    const memberCount = Number(community.memberCount);
    const maxMembers =
      community.maxMembers !== null && community.maxMembers !== undefined
        ? Number(community.maxMembers)
        : null;

    return {
      id: community.id,
      slug: community.slug,
      name: community.name,
      description: community.description,
      rulesText: community.rulesText,
      joinPolicy: community.joinPolicy,
      visibility: community.visibility ?? 'PUBLIC',
      maxMembers,
      isOpenForJoining: community.isOpenForJoining ?? true,
      isFull: maxMembers !== null && memberCount >= maxMembers,
      creatorUserId: community.creatorUserId,
      hostName: community.hostName,
      memberCount,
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
      hasPendingInvite: community.hasPendingInvite,
      pendingRequestsCount: Number(pendingRequestsResult.rows[0]?.count ?? 0),
      notifyNewActivities: community.notifyNewActivities,
      adminSummary: {
        count: Number(adminCountResult.rows[0]?.count ?? 0),
        members: adminsResult.rows,
      },
    };
  }

  async getCommunityActivities(viewerId: string, communityId: string, query: CommunityPageQuery) {
    await this.assertCanReadCommunityContent(viewerId, communityId);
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
        AND activity.visibility <> 'PRIVATE'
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
    await this.assertCanReadCommunityContent(viewerId, communityId);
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
        visibility: CommunityVisibility;
        maxMembers: number | null;
        isOpenForJoining: boolean;
        memberCount: number;
      }>(sql`
        SELECT id, join_policy AS "joinPolicy", visibility,
               max_members AS "maxMembers",
               is_open_for_joining AS "isOpenForJoining",
               member_count AS "memberCount"
        FROM communities
        WHERE id = ${communityId}::uuid AND status = 'ACTIVE' AND deleted_at IS NULL
        FOR UPDATE`);
      const community = communityResult.rows[0];
      if (!community) throw unavailableCommunity();
      if (community.visibility === 'CLOSE_FRIENDS') {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Close Friends groups are managed directly by the creator.',
        );
      }
      if (!community.isOpenForJoining || community.joinPolicy !== 'OPEN' || community.visibility !== 'PUBLIC') {
        throw new DomainException(
          ERROR_CODES.COMMUNITY_CLOSED,
          'This community requires approval or is currently closed to new members.',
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

      const existingMember = await tx.execute<{ userId: string }>(sql`
        SELECT user_id AS "userId" FROM community_members
        WHERE community_id = ${communityId}::uuid AND user_id = ${viewerId}::uuid
        LIMIT 1`);
      if (existingMember.rows[0]) {
        return { joined: true as const, memberCount: Number(community.memberCount) };
      }

      if (
        community.maxMembers !== null &&
        Number(community.memberCount) >= Number(community.maxMembers)
      ) {
        throw new DomainException(
          ERROR_CODES.COMMUNITY_FULL,
          'This group has reached its maximum capacity.',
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

      await tx.execute(sql`
        INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
        SELECT c.id, ${viewerId}::uuid, 'MEMBER', 'ACTIVE'
        FROM conversations c
        WHERE c.community_id = ${communityId}::uuid AND c.type = 'COMMUNITY'
        ON CONFLICT (conversation_id, user_id) DO UPDATE
        SET membership_status = 'ACTIVE', left_at = NULL`);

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
      await tx.execute(sql`
        UPDATE conversation_members cm
        SET membership_status = 'LEFT', left_at = NOW()
        FROM conversations c
        WHERE cm.conversation_id = c.id
          AND c.community_id = ${communityId}::uuid
          AND c.type = 'COMMUNITY'
          AND cm.user_id = ${viewerId}::uuid`);
      membershipRemoved = true;
      const result = await tx.execute<{ memberCount: number }>(sql`
        UPDATE communities SET member_count = GREATEST(0, member_count - 1)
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
      await tx.execute(sql`
        UPDATE conversation_members cm
        SET membership_status = 'REMOVED', left_at = NOW()
        FROM conversations c
        WHERE cm.conversation_id = c.id
          AND c.community_id = ${communityId}::uuid
          AND c.type = 'COMMUNITY'
          AND cm.user_id = ${targetUserId}::uuid`);
      membershipRemoved = true;
      await tx.execute(sql`
        UPDATE communities SET member_count = GREATEST(0, member_count - 1)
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
    scope:
      | 'my'
      | 'public'
      | 'private'
      | 'close_friends'
      | 'activity_groups'
      | 'invitations'
      | 'pending_requests',
    cursor: Extract<CommunityCursor, { kind: 'directory' }> | undefined,
  ): Promise<CommunityDirectoryRow[]> {
    const filters: SQL[] = [
      sql`community.status = 'ACTIVE'`,
      sql`community.deleted_at IS NULL`,
      sql`(neighborhood.id IS NULL OR neighborhood.city_code = 'pune')`,
    ];
    if (scope === 'my') {
      filters.push(sql`EXISTS (
        SELECT 1 FROM community_members AS mine
        WHERE mine.community_id = community.id AND mine.user_id = ${viewerId}::uuid
      )`);
    } else if (scope === 'private') {
      filters.push(sql`community.visibility = 'PRIVATE'`);
    } else if (scope === 'close_friends') {
      filters.push(sql`community.visibility = 'CLOSE_FRIENDS'`);
      filters.push(sql`(
        community.creator_user_id = ${viewerId}::uuid
        OR EXISTS (
          SELECT 1 FROM community_members AS mine
          WHERE mine.community_id = community.id AND mine.user_id = ${viewerId}::uuid
        )
        OR EXISTS (
          SELECT 1 FROM community_invites AS inv
          WHERE inv.community_id = community.id
            AND inv.invitee_user_id = ${viewerId}::uuid
            AND inv.status = 'PENDING'
        )
      )`);
    } else {
      filters.push(sql`community.visibility = 'PUBLIC'`);
    }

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
        community.visibility,
        community.join_policy AS "joinPolicy",
        community.max_members AS "maxMembers",
        community.is_open_for_joining AS "isOpenForJoining",
        community.creator_user_id AS "creatorUserId",
        creator_profile.display_name AS "hostName",
        category.slug AS "categorySlug",
        category.name AS "categoryName",
        category.icon_name AS "categoryIconName",
        neighborhood.name AS "neighborhoodName",
        COALESCE(cover.public_url, category.default_cover_key) AS "coverUrl",
        community.member_count AS "memberCount"
      FROM communities AS community
      INNER JOIN activity_categories AS category ON category.id = community.category_id
      LEFT JOIN user_profiles AS creator_profile ON creator_profile.user_id = community.creator_user_id
      LEFT JOIN neighborhoods AS neighborhood ON neighborhood.id = community.neighborhood_id
      LEFT JOIN media_assets AS cover ON cover.id = community.cover_asset_id
        AND cover.status = 'ACTIVE' AND cover.purpose = 'COMMUNITY_COVER'
      WHERE ${sql.join(filters, sql` AND `)}
      ORDER BY LOWER(community.name), community.id
      LIMIT ${query.limit + 1}`);
    return result.rows;
  }

  private async assertCanReadCommunityContent(viewerId: string, communityId: string): Promise<void> {
    const result = await this.database.db.execute<{
      id: string;
      visibility: CommunityVisibility;
      viewerRole: string | null;
      viewerGlobalRole: string | null;
    }>(sql`
      SELECT community.id,
             community.visibility,
             membership.role AS "viewerRole",
             account.role AS "viewerGlobalRole"
      FROM communities AS community
      LEFT JOIN community_members AS membership
        ON membership.community_id = community.id AND membership.user_id = ${viewerId}::uuid
      LEFT JOIN users AS account ON account.id = ${viewerId}::uuid
      WHERE community.id = ${communityId}::uuid
        AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
      LIMIT 1`);
    const row = result.rows[0];
    if (!row) throw unavailableCommunity();
    if (
      row.visibility !== 'PUBLIC' &&
      !row.viewerRole &&
      row.viewerGlobalRole !== 'ADMIN' &&
      row.viewerGlobalRole !== 'MODERATOR'
    ) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Only members can view content in this private group.',
      );
    }
  }

  private async findViewerRoles(
    viewerId: string,
    ids: string[],
  ): Promise<Map<string, 'ADMIN' | 'MODERATOR' | 'MEMBER'>> {
    if (ids.length === 0) return new Map();
    const memberships = await this.database.db
      .select({ communityId: communityMembers.communityId, role: communityMembers.role })
      .from(communityMembers)
      .where(
        and(eq(communityMembers.userId, viewerId), inArray(communityMembers.communityId, ids)),
      );
    return new Map(memberships.map((m) => [m.communityId, m.role]));
  }

  private async findViewerRequestStatuses(
    viewerId: string,
    ids: string[],
  ): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const res = await this.database.pool.query<{ communityId: string; status: string }>(
      `SELECT community_id AS "communityId", status
       FROM community_join_requests
       WHERE user_id = $1::uuid AND community_id = ANY($2::uuid[])`,
      [viewerId, ids],
    );
    return new Map(res.rows.map((r) => [r.communityId, r.status]));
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
