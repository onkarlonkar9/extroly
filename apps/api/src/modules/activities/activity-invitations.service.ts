import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomBytes } from 'node:crypto';
import {
  type ActivityInvitationDto,
  type ActivityInviteLinkDto,
  type ActivityVisibility,
  type AddActivityMembersInput,
  type CreateActivityInviteLinkInput,
  ERROR_CODES,
  type RespondInvitationInput,
} from '@extroly/contracts';
import type { PoolClient } from 'pg';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import type { ActivitySystemChatEvent } from './activity-events';

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

@Injectable()
export class ActivityInvitationsService {
  private readonly logger = new Logger(ActivityInvitationsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly events: EventEmitter2,
  ) {}

  async listMyInvitations(viewerId: string): Promise<ActivityInvitationDto[]> {
    const res = await this.database.pool.query<{
      id: string;
      activityId: string;
      inviterUserId: string;
      inviteeUserId: string;
      inviterName: string;
      inviterAvatarUrl: string | null;
      activityTitle: string;
      activityVenueName: string;
      activityStartTime: Date | string;
      activityVisibility: ActivityVisibility;
      activityCategoryName: string;
      activityCoverUrl: string | null;
      activityJoinedCount: number;
      activityMaxParticipants: number;
      message: string | null;
      status: ActivityInvitationDto['status'];
      respondedAt: Date | string | null;
      createdAt: Date | string;
    }>(
      `SELECT inv.id,
              inv.activity_id AS "activityId",
              inv.inviter_user_id AS "inviterUserId",
              inv.invitee_user_id AS "inviteeUserId",
              inviter_p.display_name AS "inviterName",
              inviter_av.public_url AS "inviterAvatarUrl",
              a.title AS "activityTitle",
              a.venue_name AS "activityVenueName",
              a.start_time AS "activityStartTime",
              a.visibility AS "activityVisibility",
              cat.name AS "activityCategoryName",
              COALESCE(cov.public_url, cat.default_cover_key) AS "activityCoverUrl",
              a.joined_count AS "activityJoinedCount",
              a.max_participants AS "activityMaxParticipants",
              inv.message,
              inv.status,
              inv.responded_at AS "respondedAt",
              inv.created_at AS "createdAt"
       FROM activity_invitations inv
       INNER JOIN activities a ON a.id = inv.activity_id
         AND a.deleted_at IS NULL AND a.moderation_paused = FALSE
         AND a.status IN ('PUBLISHED', 'FULL') AND a.end_time >= NOW()
       INNER JOIN user_profiles inviter_p ON inviter_p.user_id = inv.inviter_user_id
       LEFT JOIN media_assets inviter_av ON inviter_av.id = inviter_p.avatar_asset_id AND inviter_av.status = 'ACTIVE'
       INNER JOIN activity_categories cat ON cat.id = a.category_id
       LEFT JOIN media_assets cov ON cov.id = a.cover_asset_id AND cov.status = 'ACTIVE'
       WHERE inv.invitee_user_id = $1
         AND inv.status = 'PENDING'
         AND NOT EXISTS (
           SELECT 1 FROM user_blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = inv.inviter_user_id)
              OR (b.blocker_id = inv.inviter_user_id AND b.blocked_id = $1)
         )
       ORDER BY inv.created_at DESC
       LIMIT 50`,
      [viewerId],
    );

    return res.rows.map((row) => ({
      id: row.id,
      activityId: row.activityId,
      inviterUserId: row.inviterUserId,
      inviteeUserId: row.inviteeUserId,
      inviterName: row.inviterName,
      inviterAvatarUrl: row.inviterAvatarUrl,
      activityTitle: row.activityTitle,
      activityVenueName: row.activityVenueName,
      activityStartTime: toIso(row.activityStartTime),
      activityVisibility: row.activityVisibility,
      activityCategoryName: row.activityCategoryName,
      activityCoverUrl: row.activityCoverUrl,
      activityJoinedCount: Number(row.activityJoinedCount),
      activityMaxParticipants: Number(row.activityMaxParticipants),
      message: row.message,
      status: row.status,
      respondedAt: row.respondedAt ? toIso(row.respondedAt) : null,
      createdAt: toIso(row.createdAt),
    }));
  }

  async getActivityInvitationsAndLinks(
    hostUserId: string,
    activityId: string,
  ): Promise<{
    invitations: ActivityInvitationDto[];
    links: ActivityInviteLinkDto[];
  }> {
    const owner = await this.database.pool.query<{ host_user_id: string }>(
      `SELECT host_user_id FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [activityId],
    );
    if (!owner.rows[0]) {
      throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
    }
    if (owner.rows[0].host_user_id !== hostUserId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the host can view activity invitations.');
    }

    const [invRes, linkRes] = await Promise.all([
      this.database.pool.query<{
        id: string;
        activityId: string;
        inviterUserId: string;
        inviteeUserId: string;
        inviteeName: string;
        inviteeAvatarUrl: string | null;
        message: string | null;
        status: ActivityInvitationDto['status'];
        respondedAt: Date | string | null;
        createdAt: Date | string;
      }>(
        `SELECT inv.id,
                inv.activity_id AS "activityId",
                inv.inviter_user_id AS "inviterUserId",
                inv.invitee_user_id AS "inviteeUserId",
                p.display_name AS "inviteeName",
                av.public_url AS "inviteeAvatarUrl",
                inv.message,
                inv.status,
                inv.responded_at AS "respondedAt",
                inv.created_at AS "createdAt"
         FROM activity_invitations inv
         INNER JOIN user_profiles p ON p.user_id = inv.invitee_user_id
         LEFT JOIN media_assets av ON av.id = p.avatar_asset_id AND av.status = 'ACTIVE'
         WHERE inv.activity_id = $1
         ORDER BY inv.created_at DESC
         LIMIT 100`,
        [activityId],
      ),
      this.database.pool.query<{
        id: string;
        code: string;
        targetActivityId: string;
        accessMode: ActivityInviteLinkDto['accessMode'];
        maxUses: number;
        usedCount: number;
        expiresAt: Date | string | null;
        revokedAt: Date | string | null;
        createdAt: Date | string;
      }>(
        `SELECT id,
                code,
                target_activity_id AS "targetActivityId",
                access_mode AS "accessMode",
                max_uses AS "maxUses",
                used_count AS "usedCount",
                expires_at AS "expiresAt",
                revoked_at AS "revokedAt",
                created_at AS "createdAt"
         FROM friend_invites
         WHERE target_activity_id = $1 AND revoked_at IS NULL
         ORDER BY created_at DESC
         LIMIT 20`,
        [activityId],
      ),
    ]);

    return {
      invitations: invRes.rows.map((row) => ({
        id: row.id,
        activityId: row.activityId,
        inviterUserId: row.inviterUserId,
        inviteeUserId: row.inviteeUserId,
        inviteeName: row.inviteeName,
        inviteeAvatarUrl: row.inviteeAvatarUrl,
        message: row.message,
        status: row.status,
        respondedAt: row.respondedAt ? toIso(row.respondedAt) : null,
        createdAt: toIso(row.createdAt),
      })),
      links: linkRes.rows.map((row) => ({
        id: row.id,
        code: row.code,
        targetActivityId: row.targetActivityId,
        accessMode: row.accessMode,
        shareUrl: `https://extroly.in/invite/${row.code}`,
        qrPayload: `extroly://invites/${row.code}`,
        maxUses: Number(row.maxUses),
        usedCount: Number(row.usedCount),
        expiresAt: row.expiresAt ? toIso(row.expiresAt) : null,
        isRevoked: row.revokedAt !== null,
        createdAt: toIso(row.createdAt),
      })),
    };
  }

  async addOrInviteMembers(
    hostUserId: string,
    activityId: string,
    input: AddActivityMembersInput,
  ): Promise<{
    mode: 'ADD_DIRECTLY' | 'INVITE';
    affectedUserIds: string[];
    joinedCount: number;
    status: string;
  }> {
    const candidateIds = [...new Set(input.userIds)].filter((id) => id !== hostUserId);
    if (candidateIds.length === 0) {
      throw new DomainException(ERROR_CODES.BAD_REQUEST, 'Select at least one member to invite or add.');
    }

    const client = await this.database.pool.connect();
    const notificationsToEmit: Array<{ name: string; payload: unknown }> = [];
    let systemChat: ActivitySystemChatEvent | undefined;
    try {
      await client.query('BEGIN');
      const actRes = await client.query<{
        id: string;
        host_user_id: string;
        title: string;
        status: string;
        joined_count: number;
        max_participants: number;
        start_time: Date;
      }>(
        `SELECT id, host_user_id, title, status, joined_count, max_participants, start_time
         FROM activities WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [activityId],
      );
      const activity = actRes.rows[0];
      if (!activity) {
        throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
      }
      if (activity.host_user_id !== hostUserId) {
        throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the activity host can invite or add members.');
      }
      if (!['DRAFT', 'PUBLISHED', 'FULL'].includes(activity.status)) {
        throw new DomainException(ERROR_CODES.ALREADY_ENDED, 'This activity is no longer open to new members.');
      }

      const eligibleRes = await client.query<{ id: string }>(
        `SELECT u.id
         FROM users u
         WHERE u.id = ANY($1::uuid[])
           AND u.status = 'ACTIVE'
           AND u.deleted_at IS NULL
           AND u.email_verified_at IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM user_blocks b
             WHERE (b.blocker_id = $2 AND b.blocked_id = u.id)
                OR (b.blocker_id = u.id AND b.blocked_id = $2)
           )`,
        [candidateIds, hostUserId],
      );
      const eligibleIds = eligibleRes.rows.map((r) => r.id);
      if (eligibleIds.length === 0) {
        throw new DomainException(ERROR_CODES.BAD_REQUEST, 'No eligible verified members were found.');
      }

      if (input.mode === 'INVITE') {
        for (const inviteeId of eligibleIds) {
          await client.query(
            `INSERT INTO activity_invitations (activity_id, inviter_user_id, invitee_user_id, message, status)
             VALUES ($1, $2, $3, NULLIF($4, ''), 'PENDING')
             ON CONFLICT (activity_id, inviter_user_id, invitee_user_id) DO UPDATE
             SET message = COALESCE(NULLIF($4, ''), activity_invitations.message),
                 status = CASE WHEN activity_invitations.status = 'ACCEPTED' THEN 'ACCEPTED' ELSE 'PENDING' END`,
            [activityId, hostUserId, inviteeId, input.message?.trim() ?? ''],
          );
          notificationsToEmit.push({
            name: 'activity.invited',
            payload: {
              activityId,
              activityTitle: activity.title,
              hostUserId,
              inviteeUserId: inviteeId,
            },
          });
        }
        await client.query('COMMIT');
        this.flushEvents(notificationsToEmit);
        return {
          mode: 'INVITE',
          affectedUserIds: eligibleIds,
          joinedCount: Number(activity.joined_count),
          status: activity.status,
        };
      }

      // ADD_DIRECTLY: check capacity strictly inside transaction
      const existingParticipants = await client.query<{ user_id: string; status: string }>(
        `SELECT user_id, status FROM activity_participants
         WHERE activity_id = $1 AND user_id = ANY($2::uuid[])`,
        [activityId, eligibleIds],
      );
      const existingMap = new Map(existingParticipants.rows.map((r) => [r.user_id, r.status]));
      const toAddIds = eligibleIds.filter((id) => existingMap.get(id) !== 'CONFIRMED');
      if (toAddIds.length === 0) {
        await client.query('COMMIT');
        return {
          mode: 'ADD_DIRECTLY',
          affectedUserIds: [],
          joinedCount: Number(activity.joined_count),
          status: activity.status,
        };
      }
      if (Number(activity.joined_count) + toAddIds.length > Number(activity.max_participants)) {
        throw new DomainException(
          ERROR_CODES.ACTIVITY_FULL,
          `Only ${Math.max(0, Number(activity.max_participants) - Number(activity.joined_count))} spots left.`,
        );
      }

      const convId = await this.ensureActivityConversation(client, activityId, hostUserId);
      for (const userId of toAddIds) {
        await client.query(
          `INSERT INTO activity_participants (activity_id, user_id, role, status)
           VALUES ($1, $2, 'PARTICIPANT', 'CONFIRMED')
           ON CONFLICT (activity_id, user_id) DO UPDATE
           SET role = 'PARTICIPANT', status = 'CONFIRMED', attendance_status = 'UNKNOWN',
               leave_reason = NULL, removal_reason = NULL, is_late_cancel = FALSE,
               joined_at = NOW(), left_at = NULL`,
          [activityId, userId],
        );
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
           VALUES ($1, $2, 'MEMBER', 'ACTIVE')
           ON CONFLICT (conversation_id, user_id) DO UPDATE
           SET role = 'MEMBER', membership_status = 'ACTIVE', joined_at = NOW(), left_at = NULL`,
          [convId, userId],
        );
        await client.query(
          `UPDATE activity_join_requests SET status = 'APPROVED', reviewed_by_user_id = $3, reviewed_at = NOW()
           WHERE activity_id = $1 AND requester_user_id = $2 AND status = 'PENDING'`,
          [activityId, userId, hostUserId],
        );
        await client.query(
          `UPDATE activity_invitations SET status = 'ACCEPTED', responded_at = NOW()
           WHERE activity_id = $1 AND invitee_user_id = $2 AND status = 'PENDING'`,
          [activityId, userId],
        );
        await client.query(
          `UPDATE user_profiles SET lifetime_joins_count = lifetime_joins_count + 1, updated_at = NOW()
           WHERE user_id = $1`,
          [userId],
        );
        notificationsToEmit.push({
          name: 'activity.participant_added',
          payload: {
            activityId,
            activityTitle: activity.title,
            hostUserId,
            userId,
            conversationId: convId,
          },
        });
      }

      const updatedAct = await client.query<{ joined_count: number; status: string }>(
        `UPDATE activities
         SET joined_count = joined_count + $2,
             status = CASE WHEN joined_count + $2 >= max_participants THEN 'FULL' ELSE status END
         WHERE id = $1
         RETURNING joined_count, status`,
        [activityId, toAddIds.length],
      );
      const nextCount = Number(updatedAct.rows[0]?.joined_count ?? activity.joined_count + toAddIds.length);
      const nextStatus = updatedAct.rows[0]?.status ?? activity.status;

      const sysBody =
        toAddIds.length === 1 ? 'Host added a participant to the group.' : `Host added ${toAddIds.length} participants to the group.`;
      const sysMsg = await client.query<{ id: string; created_at: Date }>(
        `INSERT INTO messages (conversation_id, sender_id, kind, system_event_type, body)
         VALUES ($1, NULL, 'SYSTEM', 'JOINED', $2) RETURNING id, created_at`,
        [convId, sysBody],
      );
      if (sysMsg.rows[0]) {
        await client.query(
          `UPDATE conversations SET last_message_id = $2, last_message_at = $3, last_message_preview = $4 WHERE id = $1`,
          [convId, sysMsg.rows[0].id, sysMsg.rows[0].created_at, sysBody],
        );
        systemChat = {
          activityId,
          activityTitle: activity.title,
          conversationId: convId,
          messageId: sysMsg.rows[0].id,
          eventType: 'JOINED',
          body: sysBody,
          createdAt: sysMsg.rows[0].created_at,
        };
      }

      await client.query('COMMIT');
      this.flushEvents(notificationsToEmit);
      if (systemChat) this.flushEvents([{ name: 'activity.system_chat', payload: systemChat }]);
      return {
        mode: 'ADD_DIRECTLY',
        affectedUserIds: toAddIds,
        joinedCount: nextCount,
        status: nextStatus,
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async respondToInvitation(
    viewerId: string,
    invitationId: string,
    input: RespondInvitationInput,
  ): Promise<{
    status: 'ACCEPTED' | 'DECLINED';
    outcome: 'DECLINED' | 'JOINED' | 'REQUEST_PENDING' | 'ACCESS_GRANTED';
    activityId: string;
    conversationId: string | null;
  }> {
    const client = await this.database.pool.connect();
    const eventsToEmit: Array<{ name: string; payload: unknown }> = [];
    try {
      await client.query('BEGIN');
      const invRes = await client.query<{
        id: string;
        activity_id: string;
        inviter_user_id: string;
        status: string;
      }>(
        `SELECT id, activity_id, inviter_user_id, status
         FROM activity_invitations
         WHERE id = $1 AND invitee_user_id = $2
         FOR UPDATE`,
        [invitationId, viewerId],
      );
      const inv = invRes.rows[0];
      if (!inv || inv.status !== 'PENDING') {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Pending invitation not found.');
      }

      if (input.decision === 'DECLINED') {
        await client.query(
          `UPDATE activity_invitations SET status = 'DECLINED', responded_at = NOW() WHERE id = $1`,
          [invitationId],
        );
        await client.query('COMMIT');
        return {
          status: 'DECLINED',
          outcome: 'DECLINED',
          activityId: inv.activity_id,
          conversationId: null,
        };
      }

      const actRes = await client.query<{
        id: string;
        host_user_id: string;
        title: string;
        join_rule: 'OPEN' | 'APPROVAL_REQUIRED';
        status: string;
        joined_count: number;
        max_participants: number;
        start_time: Date;
      }>(
        `SELECT id, host_user_id, title, join_rule, status, joined_count, max_participants, start_time
         FROM activities WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [inv.activity_id],
      );
      const activity = actRes.rows[0];
      if (!activity) {
        throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
      }

      await client.query(
        `UPDATE activity_invitations SET status = 'ACCEPTED', responded_at = NOW() WHERE id = $1`,
        [invitationId],
      );

      let outcome: 'JOINED' | 'REQUEST_PENDING' | 'ACCESS_GRANTED' = 'ACCESS_GRANTED';
      let conversationId: string | null = null;

      const existingPart = await client.query<{ status: string }>(
        `SELECT status FROM activity_participants WHERE activity_id = $1 AND user_id = $2 LIMIT 1`,
        [activity.id, viewerId],
      );
      const alreadyRemoved = existingPart.rows[0]?.status === 'REMOVED';
      const alreadyConfirmed = existingPart.rows[0]?.status === 'CONFIRMED';

      if (alreadyConfirmed) {
        conversationId = await this.ensureActivityConversation(client, activity.id, activity.host_user_id);
        outcome = 'JOINED';
      } else if (
        !alreadyRemoved &&
        activity.status === 'PUBLISHED' &&
        Number(activity.joined_count) < Number(activity.max_participants) &&
        new Date(activity.start_time).getTime() > Date.now()
      ) {
        if (activity.join_rule === 'OPEN') {
          conversationId = await this.ensureActivityConversation(client, activity.id, activity.host_user_id);
          await client.query(
            `INSERT INTO activity_participants (activity_id, user_id, role, status)
             VALUES ($1, $2, 'PARTICIPANT', 'CONFIRMED')
             ON CONFLICT (activity_id, user_id) DO UPDATE
             SET role = 'PARTICIPANT', status = 'CONFIRMED', joined_at = NOW(), left_at = NULL, removal_reason = NULL`,
            [activity.id, viewerId],
          );
          await client.query(
            `UPDATE activities
             SET joined_count = joined_count + 1,
                 status = CASE WHEN joined_count + 1 >= max_participants THEN 'FULL' ELSE 'PUBLISHED' END
             WHERE id = $1`,
            [activity.id],
          );
          await client.query(
            `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
             VALUES ($1, $2, 'MEMBER', 'ACTIVE')
             ON CONFLICT (conversation_id, user_id) DO UPDATE
             SET role = 'MEMBER', membership_status = 'ACTIVE', joined_at = NOW(), left_at = NULL`,
            [conversationId, viewerId],
          );
          await client.query(
            `UPDATE user_profiles SET lifetime_joins_count = lifetime_joins_count + 1, updated_at = NOW() WHERE user_id = $1`,
            [viewerId],
          );
          eventsToEmit.push({
            name: 'activity.joined',
            payload: {
              activityId: activity.id,
              activityTitle: activity.title,
              hostUserId: activity.host_user_id,
              userId: viewerId,
              conversationId,
              joinedCount: Number(activity.joined_count) + 1,
            },
          });
          outcome = 'JOINED';
        } else {
          await client.query(
            `INSERT INTO activity_join_requests (activity_id, requester_user_id, intro_note, status)
             VALUES ($1, $2, 'Accepted invitation', 'PENDING')
             ON CONFLICT DO NOTHING`,
            [activity.id, viewerId],
          );
          outcome = 'REQUEST_PENDING';
        }
      }

      await client.query('COMMIT');
      this.flushEvents(eventsToEmit);
      return {
        status: 'ACCEPTED',
        outcome,
        activityId: activity.id,
        conversationId,
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async createInviteLink(
    hostUserId: string,
    activityId: string,
    input: CreateActivityInviteLinkInput,
  ): Promise<ActivityInviteLinkDto> {
    const owner = await this.database.pool.query<{ host_user_id: string }>(
      `SELECT host_user_id FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [activityId],
    );
    if (!owner.rows[0]) {
      throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
    }
    if (owner.rows[0].host_user_id !== hostUserId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the activity host can create invite links.');
    }

    const code = `EXTP${randomBytes(4).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000);
    const res = await this.database.pool.query<{
      id: string;
      code: string;
      targetActivityId: string;
      accessMode: ActivityInviteLinkDto['accessMode'];
      maxUses: number;
      usedCount: number;
      expiresAt: Date;
      createdAt: Date;
    }>(
      `INSERT INTO friend_invites (
         inviter_user_id, code, invite_type, target_activity_id, access_mode, max_uses, expires_at
       )
       VALUES ($1, $2, 'ACTIVITY_INVITE', $3, $4, $5, $6)
       RETURNING id, code, target_activity_id AS "targetActivityId",
                 access_mode AS "accessMode", max_uses AS "maxUses",
                 used_count AS "usedCount", expires_at AS "expiresAt", created_at AS "createdAt"`,
      [hostUserId, code, activityId, input.accessMode, input.maxUses, expiresAt],
    );
    const row = res.rows[0];
    if (!row) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not generate invite code.');
    return {
      id: row.id,
      code: row.code,
      targetActivityId: row.targetActivityId,
      accessMode: row.accessMode,
      shareUrl: `https://extroly.in/invite/${row.code}`,
      qrPayload: `extroly://invites/${row.code}`,
      maxUses: Number(row.maxUses),
      usedCount: Number(row.usedCount),
      expiresAt: toIso(row.expiresAt),
      isRevoked: false,
      createdAt: toIso(row.createdAt),
    };
  }

  async revokeInviteLink(hostUserId: string, activityId: string, inviteId: string) {
    const res = await this.database.pool.query(
      `UPDATE friend_invites
       SET revoked_at = NOW()
       WHERE id = $1 AND target_activity_id = $2 AND inviter_user_id = $3 AND revoked_at IS NULL`,
      [inviteId, activityId, hostUserId],
    );
    if ((res.rowCount ?? 0) === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Invite link not found.');
    }
    return { revoked: true as const };
  }

  private async ensureActivityConversation(
    client: PoolClient,
    activityId: string,
    hostUserId: string,
  ): Promise<string> {
    const res = await client.query<{ id: string }>(
      `INSERT INTO conversations (type, activity_id, status)
       VALUES ('ACTIVITY_GROUP', $1, 'ACTIVE')
       ON CONFLICT (activity_id) WHERE activity_id IS NOT NULL DO UPDATE SET updated_at = NOW()
       RETURNING id`,
      [activityId],
    );
    const conversationId = res.rows[0]?.id;
    if (!conversationId) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create conversation.');
    await client.query(
      `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
       VALUES ($1, $2, 'HOST', 'ACTIVE')
       ON CONFLICT (conversation_id, user_id) DO NOTHING`,
      [conversationId, hostUserId],
    );
    return conversationId;
  }

  private flushEvents(events: Array<{ name: string; payload: unknown }>): void {
    for (const evt of events) {
      try {
        this.events.emit(evt.name, evt.payload);
      } catch (error) {
        this.logger.warn({ err: error, event: evt.name }, 'Activity invitation event subscriber failed');
      }
    }
  }
}
