import { Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { apiPage } from '../../common/pagination/api-page';
import type { ParticipantsQuery } from './dto/participants-query.dto';

interface ActivityDetailRow extends Record<string, unknown> {
  id: string;
  hostUserId: string;
  hostDisplayName: string;
  hostAvatarUrl: string | null;
  hostEmailVerified: boolean;
  hostHostedCompletedCount: number;
  hostAttendedCount: number;
  title: string;
  description: string;
  guidelines: string | null;
  status: string;
  visibility: string;
  joinRule: string;
  skillLevel: string;
  costType: string;
  costAmountInr: number | null;
  costNote: string | null;
  vibeTags: string[];
  startTime: Date | string;
  endTime: Date | string;
  venueName: string;
  venueAddress: string;
  venueLatitude: number;
  venueLongitude: number;
  meetingPointInstructions: string | null;
  maxParticipants: number;
  joinedCount: number;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  categoryIconName: string;
  categoryColorToken: string;
  defaultCoverKey: string;
  coverUrl: string;
  neighborhoodId: string;
  neighborhoodName: string;
  neighborhoodZone: string;
  communityId: string | null;
  communitySlug: string | null;
  communityName: string | null;
  viewerParticipantRole: string | null;
  viewerParticipantStatus: string | null;
  viewerWaitlistPosition: number | null;
  waitlistEnabled: boolean;
  waitlistCount: number;
  recurrenceRule: string;
  recurrenceCount: number | null;
  recurrenceUntil: Date | string | null;
  viewerRequestId: string | null;
  viewerRequestStatus: string | null;
  viewerRequestIntroNote: string | null;
  viewerRequestCreatedAt: Date | string | null;
  viewerInvitationId: string | null;
  viewerInvitationStatus: string | null;
  viewerInvitationMessage: string | null;
  viewerInvitationInviterName: string | null;
  viewerIsConnection: boolean;
  viewerInCommunity: boolean;
  viewerHasLinkAccess: boolean;
  conversationId: string | null;
  isSaved: boolean;
}

const privateDenied = () =>
  new DomainException(
    ERROR_CODES.PRIVATE_ACTIVITY_ACCESS_DENIED,
    'This activity is private. Only invited members can view its details.',
  );

function canViewerAccessRestrictedActivity(row: {
  visibility: string;
  hostUserId: string;
  viewerParticipantStatus: string | null;
  viewerRequestStatus: string | null;
  viewerInvitationStatus: string | null;
  viewerHasLinkAccess: boolean;
  viewerIsConnection: boolean;
  viewerInCommunity: boolean;
  communityId: string | null;
}, viewerId: string): boolean {
  if (row.visibility === 'PUBLIC' || row.visibility === 'UNLISTED') return true;
  if (row.hostUserId === viewerId) return true;
  if (row.viewerParticipantStatus === 'CONFIRMED' || row.viewerParticipantStatus === 'WAITLISTED') {
    return true;
  }
  if (row.viewerInvitationStatus === 'PENDING' || row.viewerInvitationStatus === 'ACCEPTED') {
    return true;
  }
  if (row.viewerHasLinkAccess) return true;
  if (row.viewerRequestStatus === 'PENDING') return true;
  if (row.visibility === 'CONNECTIONS') return Boolean(row.viewerIsConnection);
  if (row.visibility === 'COMMUNITY_ONLY') return Boolean(row.communityId && row.viewerInCommunity);
  return false;
}

interface ParticipantRow extends Record<string, unknown> {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'HOST' | 'PARTICIPANT';
  joinedAt: Date | string;
}

interface JoinRequestRow extends Record<string, unknown> {
  requestId: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  introNote: string | null;
  createdAt: Date | string;
}

const unavailableActivity = () =>
  new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function costLabel(row: Pick<ActivityDetailRow, 'costType' | 'costAmountInr'>): string {
  if (row.costType === 'FREE') return 'Free';
  return row.costAmountInr === null ? 'Shared cost' : `Est. ₹${row.costAmountInr} split`;
}

@Injectable()
export class ParticipationReadService {
  constructor(private readonly database: DatabaseService) {}

  async getActivityDetail(viewerId: string, activityId: string) {
    const result = await this.database.db.execute<ActivityDetailRow>(sql`
      SELECT
        a.id AS "id",
        a.host_user_id AS "hostUserId",
        host_profile.display_name AS "hostDisplayName",
        host_avatar.public_url AS "hostAvatarUrl",
        (host.email_verified_at IS NOT NULL) AS "hostEmailVerified",
        host_profile.hosted_completed_count AS "hostHostedCompletedCount",
        host_profile.attended_count AS "hostAttendedCount",
        a.title AS "title",
        a.description AS "description",
        a.guidelines AS "guidelines",
        a.status AS "status",
        a.visibility AS "visibility",
        a.join_rule AS "joinRule",
        a.skill_level AS "skillLevel",
        a.cost_type AS "costType",
        a.cost_amount_inr AS "costAmountInr",
        a.cost_note AS "costNote",
        a.vibe_tags AS "vibeTags",
        a.start_time AS "startTime",
        a.end_time AS "endTime",
        a.venue_name AS "venueName",
        a.venue_address AS "venueAddress",
        ST_Y(a.venue_location::geometry) AS "venueLatitude",
        ST_X(a.venue_location::geometry) AS "venueLongitude",
        a.meeting_point_instructions AS "meetingPointInstructions",
        a.max_participants AS "maxParticipants",
        a.joined_count AS "joinedCount",
        a.waitlist_enabled AS "waitlistEnabled",
        a.waitlist_count AS "waitlistCount",
        a.recurrence_rule AS "recurrenceRule",
        a.recurrence_count AS "recurrenceCount",
        a.recurrence_until AS "recurrenceUntil",
        category.id AS "categoryId",
        category.slug AS "categorySlug",
        category.name AS "categoryName",
        category.icon_name AS "categoryIconName",
        category.color_token AS "categoryColorToken",
        category.default_cover_key AS "defaultCoverKey",
        COALESCE(cover_asset.public_url, category.default_cover_key) AS "coverUrl",
        neighborhood.id AS "neighborhoodId",
        neighborhood.name AS "neighborhoodName",
        neighborhood.zone AS "neighborhoodZone",
        community.id AS "communityId",
        community.slug AS "communitySlug",
        community.name AS "communityName",
        viewer_participant.role AS "viewerParticipantRole",
        viewer_participant.status AS "viewerParticipantStatus",
        viewer_participant.waitlist_position AS "viewerWaitlistPosition",
        viewer_request.id AS "viewerRequestId",
        viewer_request.status AS "viewerRequestStatus",
        viewer_request.intro_note AS "viewerRequestIntroNote",
        viewer_request.created_at AS "viewerRequestCreatedAt",
        viewer_invite.id AS "viewerInvitationId",
        viewer_invite.status AS "viewerInvitationStatus",
        viewer_invite.message AS "viewerInvitationMessage",
        viewer_inviter_profile.display_name AS "viewerInvitationInviterName",
        EXISTS (
          SELECT 1 FROM user_connections AS uc
          WHERE uc.user_a_id = LEAST(${viewerId}::uuid, a.host_user_id)
            AND uc.user_b_id = GREATEST(${viewerId}::uuid, a.host_user_id)
        ) AS "viewerIsConnection",
        CASE WHEN a.community_id IS NULL THEN FALSE ELSE EXISTS (
          SELECT 1 FROM community_members AS cm
          WHERE cm.community_id = a.community_id AND cm.user_id = ${viewerId}::uuid
        ) END AS "viewerInCommunity",
        EXISTS (
          SELECT 1 FROM friend_invite_redemptions AS fir
          INNER JOIN friend_invites AS fi ON fi.id = fir.invite_id
          WHERE fi.target_activity_id = a.id
            AND fi.revoked_at IS NULL
            AND fir.redeemed_by_user_id = ${viewerId}::uuid
        ) AS "viewerHasLinkAccess",
        CASE WHEN a.host_user_id = ${viewerId}::uuid OR viewer_participant.status = 'CONFIRMED'
          THEN activity_conversation.id ELSE NULL END AS "conversationId",
        EXISTS (
          SELECT 1 FROM saved_activities AS saved
          WHERE saved.user_id = ${viewerId}::uuid AND saved.activity_id = a.id
        ) AS "isSaved"
      FROM activities AS a
      INNER JOIN users AS host ON host.id = a.host_user_id
        AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
      INNER JOIN user_profiles AS host_profile ON host_profile.user_id = host.id
      LEFT JOIN media_assets AS host_avatar ON host_avatar.id = host_profile.avatar_asset_id
        AND host_avatar.status = 'ACTIVE' AND host_avatar.purpose = 'AVATAR'
      INNER JOIN activity_categories AS category ON category.id = a.category_id
      INNER JOIN neighborhoods AS neighborhood ON neighborhood.id = a.neighborhood_id
      LEFT JOIN communities AS community ON community.id = a.community_id
        AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
      LEFT JOIN media_assets AS cover_asset ON cover_asset.id = a.cover_asset_id
        AND cover_asset.status = 'ACTIVE' AND cover_asset.purpose = 'ACTIVITY_COVER'
      LEFT JOIN LATERAL (
        SELECT participant.role, participant.status, participant.waitlist_position
        FROM activity_participants AS participant
        WHERE participant.activity_id = a.id AND participant.user_id = ${viewerId}::uuid
        LIMIT 1
      ) AS viewer_participant ON TRUE
      LEFT JOIN LATERAL (
        SELECT request.id, request.status, request.intro_note, request.created_at
        FROM activity_join_requests AS request
        WHERE request.activity_id = a.id AND request.requester_user_id = ${viewerId}::uuid
          AND request.status = 'PENDING'
        ORDER BY request.created_at DESC
        LIMIT 1
      ) AS viewer_request ON TRUE
      LEFT JOIN LATERAL (
        SELECT inv.id, inv.status, inv.message, inv.inviter_user_id
        FROM activity_invitations AS inv
        WHERE inv.activity_id = a.id AND inv.invitee_user_id = ${viewerId}::uuid
        ORDER BY inv.created_at DESC
        LIMIT 1
      ) AS viewer_invite ON TRUE
      LEFT JOIN user_profiles AS viewer_inviter_profile ON viewer_inviter_profile.user_id = viewer_invite.inviter_user_id
      LEFT JOIN conversations AS activity_conversation ON activity_conversation.activity_id = a.id
        AND activity_conversation.type = 'ACTIVITY_GROUP'
      WHERE a.id = ${activityId}::uuid
        AND a.deleted_at IS NULL
        AND a.moderation_paused = FALSE
        AND (a.status <> 'DRAFT' OR a.host_user_id = ${viewerId}::uuid)
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = a.host_user_id)
             OR (block.blocker_id = a.host_user_id AND block.blocked_id = ${viewerId}::uuid)
        )
      LIMIT 1`);
    const row = result.rows[0];
    if (!row) throw unavailableActivity();
    if (!canViewerAccessRestrictedActivity(row, viewerId)) {
      throw privateDenied();
    }

    const isHost = row.hostUserId === viewerId;
    const isConfirmed = isHost || row.viewerParticipantStatus === 'CONFIRMED';
    const viewerStatus = isHost
      ? 'HOST'
      : row.viewerParticipantStatus === 'CONFIRMED'
        ? 'JOINED'
        : row.viewerRequestStatus === 'PENDING'
          ? 'PENDING'
          : 'NONE';

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      guidelines: row.guidelines,
      status: row.status,
      visibility: row.visibility,
      isPrivate: row.visibility !== 'PUBLIC',
      joinRule: row.joinRule,
      skillLevel: row.skillLevel,
      costType: row.costType,
      costAmountInr: row.costAmountInr,
      costNote: row.costNote,
      costLabel: costLabel(row),
      vibeTags: row.vibeTags,
      startTime: iso(row.startTime),
      endTime: iso(row.endTime),
      venueName: row.venueName,
      venueAddress: row.venueAddress,
      latitude: isConfirmed ? row.venueLatitude : null,
      longitude: isConfirmed ? row.venueLongitude : null,
      meetingPointInstructions: isConfirmed ? row.meetingPointInstructions : null,
      joinedCount: row.joinedCount,
      maxParticipants: row.maxParticipants,
      spotsLeft: Math.max(row.maxParticipants - row.joinedCount, 0),
      isFull: row.status === 'FULL' || row.joinedCount >= row.maxParticipants,
      waitlistEnabled: row.waitlistEnabled,
      waitlistCount: row.waitlistCount,
      recurrence: {
        rule: row.recurrenceRule ?? 'NONE',
        count: row.recurrenceCount ?? null,
        until: row.recurrenceUntil ? iso(row.recurrenceUntil) : null,
      },
      viewerWaitlistPosition:
        row.viewerParticipantStatus === 'WAITLISTED' ? row.viewerWaitlistPosition : null,
      coverUrl: row.coverUrl || row.defaultCoverKey,
      category: {
        id: row.categoryId,
        slug: row.categorySlug,
        name: row.categoryName,
        iconName: row.categoryIconName,
        colorToken: row.categoryColorToken,
      },
      neighborhood: {
        id: row.neighborhoodId,
        name: row.neighborhoodName,
        zone: row.neighborhoodZone,
      },
      community:
        row.communityId && row.communitySlug && row.communityName
          ? { id: row.communityId, slug: row.communitySlug, name: row.communityName }
          : null,
      host: {
        id: row.hostUserId,
        displayName: row.hostDisplayName,
        avatarUrl: row.hostAvatarUrl,
        emailVerified: row.hostEmailVerified,
        hostedCompletedCount: row.hostHostedCompletedCount,
        attendedCount: row.hostAttendedCount,
      },
      viewerStatus,
      viewerRole: isHost ? 'HOST' : row.viewerParticipantRole,
      viewerJoinStatus: isHost ? 'CONFIRMED' : row.viewerParticipantStatus,
      pendingRequestStatus: row.viewerRequestStatus,
      pendingRequest: row.viewerRequestId
        ? {
            id: row.viewerRequestId,
            status: row.viewerRequestStatus,
            introNote: row.viewerRequestIntroNote,
            createdAt: row.viewerRequestCreatedAt ? iso(row.viewerRequestCreatedAt) : null,
          }
        : null,
      viewerInvitation: row.viewerInvitationId
        ? {
            id: row.viewerInvitationId,
            status: row.viewerInvitationStatus,
            message: row.viewerInvitationMessage,
            inviterName: row.viewerInvitationInviterName,
          }
        : null,
      conversationId: isConfirmed ? row.conversationId : null,
      isSaved: row.isSaved,
    };
  }

  async getParticipants(viewerId: string, activityId: string, query: ParticipantsQuery) {
    const activityResult = await this.database.db.execute<{
      hostUserId: string;
      visibility: string;
      communityId: string | null;
      viewerParticipantStatus: string | null;
      viewerRequestStatus: string | null;
      viewerInvitationStatus: string | null;
      viewerIsConnection: boolean;
      viewerInCommunity: boolean;
      viewerHasLinkAccess: boolean;
    }>(sql`
      SELECT
        a.host_user_id AS "hostUserId",
        a.visibility AS "visibility",
        a.community_id AS "communityId",
        (
          SELECT p.status FROM activity_participants p
          WHERE p.activity_id = a.id AND p.user_id = ${viewerId}::uuid LIMIT 1
        ) AS "viewerParticipantStatus",
        (
          SELECT r.status FROM activity_join_requests r
          WHERE r.activity_id = a.id AND r.requester_user_id = ${viewerId}::uuid AND r.status = 'PENDING'
          LIMIT 1
        ) AS "viewerRequestStatus",
        (
          SELECT i.status FROM activity_invitations i
          WHERE i.activity_id = a.id AND i.invitee_user_id = ${viewerId}::uuid
          ORDER BY i.created_at DESC LIMIT 1
        ) AS "viewerInvitationStatus",
        EXISTS (
          SELECT 1 FROM user_connections uc
          WHERE uc.user_a_id = LEAST(${viewerId}::uuid, a.host_user_id)
            AND uc.user_b_id = GREATEST(${viewerId}::uuid, a.host_user_id)
        ) AS "viewerIsConnection",
        CASE WHEN a.community_id IS NULL THEN FALSE ELSE EXISTS (
          SELECT 1 FROM community_members cm
          WHERE cm.community_id = a.community_id AND cm.user_id = ${viewerId}::uuid
        ) END AS "viewerInCommunity",
        EXISTS (
          SELECT 1 FROM friend_invite_redemptions fir
          INNER JOIN friend_invites fi ON fi.id = fir.invite_id
          WHERE fi.target_activity_id = a.id
            AND fi.revoked_at IS NULL
            AND fir.redeemed_by_user_id = ${viewerId}::uuid
        ) AS "viewerHasLinkAccess"
      FROM activities AS a
      INNER JOIN users AS host ON host.id = a.host_user_id
        AND host.status = 'ACTIVE' AND host.deleted_at IS NULL
      WHERE a.id = ${activityId}::uuid AND a.deleted_at IS NULL AND a.moderation_paused = FALSE
        AND (a.status <> 'DRAFT' OR a.host_user_id = ${viewerId}::uuid)
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = a.host_user_id)
             OR (block.blocker_id = a.host_user_id AND block.blocked_id = ${viewerId}::uuid)
        )
      LIMIT 1`);
    const activity = activityResult.rows[0];
    if (!activity) throw unavailableActivity();
    if (!canViewerAccessRestrictedActivity(activity, viewerId)) {
      throw privateDenied();
    }

    const participantsResult = await this.database.db.execute<ParticipantRow>(sql`
      SELECT
        participant.user_id AS "userId",
        profile.display_name AS "displayName",
        avatar.public_url AS "avatarUrl",
        participant.role AS "role",
        participant.joined_at AS "joinedAt"
      FROM activity_participants AS participant
      INNER JOIN users AS member ON member.id = participant.user_id
        AND member.status = 'ACTIVE' AND member.deleted_at IS NULL
      INNER JOIN user_profiles AS profile ON profile.user_id = member.id
      LEFT JOIN media_assets AS avatar ON avatar.id = profile.avatar_asset_id
        AND avatar.status = 'ACTIVE' AND avatar.purpose = 'AVATAR'
      WHERE participant.activity_id = ${activityId}::uuid
        AND participant.status = 'CONFIRMED'
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = participant.user_id)
             OR (block.blocker_id = participant.user_id AND block.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY CASE WHEN participant.role = 'HOST' THEN 0 ELSE 1 END, participant.joined_at ASC
      LIMIT ${query.limit + 1} OFFSET ${query.offset}`);

    const hasMore = participantsResult.rows.length > query.limit;
    const rows = hasMore ? participantsResult.rows.slice(0, query.limit) : participantsResult.rows;

    const confirmed = rows.map((participant) => ({
      userId: participant.userId,
      displayName: participant.displayName,
      avatarUrl: participant.avatarUrl,
      role: participant.role,
      joinedAt: iso(participant.joinedAt),
    }));

    if (activity.hostUserId !== viewerId) return apiPage(confirmed, null, hasMore);

    const requestsResult = await this.database.db.execute<JoinRequestRow>(sql`
      SELECT
        request.id AS "requestId",
        request.requester_user_id AS "userId",
        profile.display_name AS "displayName",
        avatar.public_url AS "avatarUrl",
        request.intro_note AS "introNote",
        request.created_at AS "createdAt"
      FROM activity_join_requests AS request
      INNER JOIN users AS requester ON requester.id = request.requester_user_id
        AND requester.status = 'ACTIVE' AND requester.deleted_at IS NULL
      INNER JOIN user_profiles AS profile ON profile.user_id = requester.id
      LEFT JOIN media_assets AS avatar ON avatar.id = profile.avatar_asset_id
        AND avatar.status = 'ACTIVE' AND avatar.purpose = 'AVATAR'
      WHERE request.activity_id = ${activityId}::uuid AND request.status = 'PENDING'
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = request.requester_user_id)
             OR (block.blocker_id = request.requester_user_id AND block.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY request.created_at ASC, request.id ASC`);

    return {
      ...apiPage(confirmed, null, hasMore),
      pendingRequests: requestsResult.rows.map((request) => ({
        requestId: request.requestId,
        userId: request.userId,
        displayName: request.displayName,
        avatarUrl: request.avatarUrl,
        introNote: request.introNote,
        createdAt: iso(request.createdAt),
      })),
    };
  }

  async getMutualActivityCount(viewerId: string, targetId: string): Promise<number> {
    const result = await this.database.db.execute<{ count: number }>(sql`
      SELECT COUNT(DISTINCT activity.id)::integer AS "count"
      FROM activity_participants AS viewer_participant
      INNER JOIN activity_participants AS target_participant
        ON target_participant.activity_id = viewer_participant.activity_id
        AND target_participant.user_id = ${targetId}::uuid
        AND target_participant.status = 'CONFIRMED'
      INNER JOIN activities AS activity ON activity.id = viewer_participant.activity_id
        AND activity.deleted_at IS NULL AND activity.moderation_paused = FALSE
        AND activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')
      WHERE viewer_participant.user_id = ${viewerId}::uuid
        AND viewer_participant.status = 'CONFIRMED'
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = ${targetId}::uuid)
             OR (block.blocker_id = ${targetId}::uuid AND block.blocked_id = ${viewerId}::uuid)
        )`);
    return Number(result.rows[0]?.count ?? 0);
  }

  async getMutualActivities(viewerId: string, targetId: string) {
    const result = await this.database.db.execute<{
      id: string;
      title: string;
      startTime: Date | string;
      neighborhoodName: string;
    }>(sql`
      SELECT activity.id AS id,
        activity.title AS title,
        activity.start_time AS "startTime",
        neighborhood.name AS "neighborhoodName"
      FROM activity_participants AS viewer_participant
      INNER JOIN activity_participants AS target_participant
        ON target_participant.activity_id = viewer_participant.activity_id
        AND target_participant.user_id = ${targetId}::uuid
        AND target_participant.status = 'CONFIRMED'
      INNER JOIN activities AS activity ON activity.id = viewer_participant.activity_id
        AND activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')
        AND activity.deleted_at IS NULL
        AND activity.moderation_paused = FALSE
      INNER JOIN neighborhoods AS neighborhood ON neighborhood.id = activity.neighborhood_id
      WHERE viewer_participant.user_id = ${viewerId}::uuid
        AND viewer_participant.status = 'CONFIRMED'
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = ${targetId}::uuid)
             OR (block.blocker_id = ${targetId}::uuid AND block.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY activity.start_time DESC, activity.id DESC
      LIMIT 5
    `);
    return result.rows.map((row) => ({
      id: row.id,
      title: row.title,
      startTime: iso(row.startTime),
      neighborhoodName: row.neighborhoodName,
    }));
  }
}
