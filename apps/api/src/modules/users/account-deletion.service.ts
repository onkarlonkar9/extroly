import { Injectable, Logger } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { verifyPassword } from '../../common/auth/password-hasher';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { MessagingGateway } from '../messaging/messaging.gateway';
import type { DeleteAccountInput } from './dto/delete-account.dto';

interface HostedActivity {
  id: string;
  title: string;
  participantUserIds: string[];
}

@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
    private readonly messaging: MessagingGateway,
  ) {}

  async deleteAccount(user: AuthenticatedUser, input: DeleteAccountInput) {
    const client = await this.database.pool.connect();
    let scheduledPurgeAt: Date | undefined;
    let hostedActivities: HostedActivity[] = [];
    try {
      await client.query('BEGIN');
      const account = await client.query<{
        password_hash: string | null;
        status: string;
        email_verified_at: Date | null;
        deleted_at: Date | null;
      }>(
        `SELECT password_hash, status, email_verified_at, deleted_at
         FROM users WHERE id = $1`,
        [user.id],
      );
      const row = account.rows[0];
      if (!row || row.deleted_at || row.status === 'DELETED') {
        throw new DomainException(
          ERROR_CODES.ACCOUNT_DELETED,
          'This account has already been deleted.',
        );
      }
      if (row.status === 'BANNED') {
        throw new DomainException(
          ERROR_CODES.ACCOUNT_BANNED,
          'Banned accounts must contact support.',
        );
      }
      if (!row.email_verified_at) {
        throw new DomainException(
          ERROR_CODES.EMAIL_UNVERIFIED,
          'Verify your email before deleting this account.',
        );
      }
      if (row.password_hash) {
        if (!(await verifyPassword(row.password_hash, input.password))) {
          throw new DomainException(
            ERROR_CODES.WRONG_PASSWORD,
            'The password you entered is incorrect.',
          );
        }
      } else if (input.password.trim().length === 0) {
        throw new DomainException(
          ERROR_CODES.WRONG_PASSWORD,
          'Confirmation is required to delete this account.',
        );
      }

      // Lock every affected activity before touching its seats; participation flows take the
      // same activity-row lock, so deletion cannot race a join or a host cancellation.
      await client.query(
        `SELECT activity.id FROM activities activity
         WHERE (activity.host_user_id = $1
                AND activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS')
                AND activity.end_time > NOW())
            OR (activity.status IN ('PUBLISHED', 'FULL') AND activity.start_time > NOW()
                AND EXISTS (SELECT 1 FROM activity_participants participant
                            WHERE participant.activity_id = activity.id
                              AND participant.user_id = $1 AND participant.role = 'PARTICIPANT'
                              AND participant.status = 'CONFIRMED'))
         ORDER BY activity.id FOR UPDATE OF activity`,
        [user.id],
      );

      // Match participation flows' activity -> account lock order to avoid deadlocks. The
      // first account read was only a password preflight; recheck the latest standing now.
      const lockedAccount = await client.query<{
        password_hash: string | null;
        status: string;
        email_verified_at: Date | null;
        deleted_at: Date | null;
      }>(
        `SELECT password_hash, status, email_verified_at, deleted_at
         FROM users WHERE id = $1 FOR UPDATE`,
        [user.id],
      );
      const lockedRow = lockedAccount.rows[0];
      if (!lockedRow || lockedRow.deleted_at || lockedRow.status === 'DELETED') {
        throw new DomainException(
          ERROR_CODES.ACCOUNT_DELETED,
          'This account has already been deleted.',
        );
      }
      if (lockedRow.status === 'BANNED') {
        throw new DomainException(
          ERROR_CODES.ACCOUNT_BANNED,
          'Banned accounts must contact support.',
        );
      }
      if (!lockedRow.email_verified_at) {
        throw new DomainException(
          ERROR_CODES.EMAIL_UNVERIFIED,
          'Verify your email before deleting this account.',
        );
      }
      if (
        lockedRow.password_hash &&
        lockedRow.password_hash !== row.password_hash &&
        !(await verifyPassword(lockedRow.password_hash, input.password))
      ) {
        throw new DomainException(
          ERROR_CODES.WRONG_PASSWORD,
          'The password you entered is incorrect.',
        );
      }

      const hosted = await client.query<{ id: string; title: string }>(
        `SELECT id, title FROM activities
         WHERE host_user_id = $1 AND status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS')
           AND end_time > NOW() AND deleted_at IS NULL
         ORDER BY id`,
        [user.id],
      );
      const hostedIds = hosted.rows.map((activity) => activity.id);
      if (hostedIds.length) {
        const participants = await client.query<{ activity_id: string; user_id: string }>(
          `SELECT activity_id, user_id FROM activity_participants
           WHERE activity_id = ANY($1::uuid[]) AND role = 'PARTICIPANT' AND status = 'CONFIRMED'`,
          [hostedIds],
        );
        const participantIds = new Map<string, string[]>();
        for (const participant of participants.rows) {
          const ids = participantIds.get(participant.activity_id) ?? [];
          ids.push(participant.user_id);
          participantIds.set(participant.activity_id, ids);
        }
        hostedActivities = hosted.rows.map((activity) => ({
          ...activity,
          participantUserIds: participantIds.get(activity.id) ?? [],
        }));
        await client.query(
          `UPDATE activities SET status = 'CANCELLED', cancellation_reason = 'HOST_ACCOUNT_DELETED',
             cancellation_note = NULL, cancelled_at = NOW(), archived_at = NOW() + INTERVAL '24 hours',
             updated_at = NOW()
           WHERE id = ANY($1::uuid[])`,
          [hostedIds],
        );
        await client.query(
          `UPDATE activity_join_requests SET status = 'EXPIRED_TIME', reviewed_at = NOW(),
             intro_note = NULL, updated_at = NOW()
           WHERE activity_id = ANY($1::uuid[]) AND status = 'PENDING'`,
          [hostedIds],
        );
        await client.query(
          `UPDATE conversations SET status = 'READ_ONLY', updated_at = NOW()
           WHERE type = 'ACTIVITY_GROUP' AND activity_id = ANY($1::uuid[])`,
          [hostedIds],
        );
        await client.query(
          `UPDATE conversation_members AS member SET membership_status = 'LEFT', left_at = NOW()
           FROM conversations AS conversation
           WHERE member.conversation_id = conversation.id AND conversation.type = 'ACTIVITY_GROUP'
             AND conversation.activity_id = ANY($1::uuid[]) AND member.user_id = $2
             AND member.membership_status = 'ACTIVE'`,
          [hostedIds, user.id],
        );
      }

      const leftActivities = await client.query<{ activity_id: string }>(
        `UPDATE activity_participants AS participant
         SET status = 'LEFT', left_at = NOW(), leave_reason = 'Account deleted', is_late_cancel = FALSE
         FROM activities AS activity
         WHERE participant.activity_id = activity.id AND participant.user_id = $1
           AND participant.role = 'PARTICIPANT' AND participant.status = 'CONFIRMED'
           AND activity.status IN ('PUBLISHED', 'FULL') AND activity.start_time > NOW()
         RETURNING participant.activity_id`,
        [user.id],
      );
      const leftIds = leftActivities.rows.map((activity) => activity.activity_id);
      if (leftIds.length) {
        await client.query(
          `UPDATE activities SET joined_count = GREATEST(joined_count - 1, 1),
             status = CASE WHEN status = 'FULL' AND joined_count - 1 < max_participants
               THEN 'PUBLISHED' ELSE status END,
             updated_at = NOW()
           WHERE id = ANY($1::uuid[])`,
          [leftIds],
        );
        await client.query(
          `DELETE FROM conversation_members AS member USING conversations AS conversation
           WHERE member.conversation_id = conversation.id AND conversation.type = 'ACTIVITY_GROUP'
             AND conversation.activity_id = ANY($1::uuid[]) AND member.user_id = $2`,
          [leftIds, user.id],
        );
      }

      await client.query(
        `UPDATE activity_join_requests SET status = 'WITHDRAWN', intro_note = NULL, updated_at = NOW()
         WHERE requester_user_id = $1 AND status = 'PENDING'`,
        [user.id],
      );
      await client.query(
        'UPDATE activity_join_requests SET intro_note = NULL WHERE requester_user_id = $1',
        [user.id],
      );
      await client.query(
        `UPDATE connection_requests SET status = 'WITHDRAWN', responded_at = NOW(), intro_note = NULL
         WHERE status = 'PENDING' AND (requester_id = $1 OR recipient_id = $1)`,
        [user.id],
      );
      await client.query(
        'UPDATE connection_requests SET intro_note = NULL WHERE requester_id = $1',
        [user.id],
      );
      await client.query('DELETE FROM user_connections WHERE user_a_id = $1 OR user_b_id = $1', [
        user.id,
      ]);
      await client.query(
        `UPDATE conversations SET status = 'LOCKED', updated_at = NOW()
         WHERE type = 'DIRECT' AND (split_part(direct_pair_key, ':', 1) = $1
           OR split_part(direct_pair_key, ':', 2) = $1)`,
        [user.id],
      );
      await client.query('DELETE FROM user_blocks WHERE blocker_id = $1 OR blocked_id = $1', [
        user.id,
      ]);

      const memberships = await client.query<{ community_id: string }>(
        `DELETE FROM community_members WHERE user_id = $1 RETURNING community_id`,
        [user.id],
      );
      const communityIds = memberships.rows.map((membership) => membership.community_id);
      if (communityIds.length) {
        await client.query(
          `UPDATE communities AS community SET member_count = GREATEST(community.member_count - counts.members, 0),
             updated_at = NOW()
           FROM (SELECT departed.community_id, COUNT(*)::integer AS members
                 FROM unnest($1::uuid[]) AS departed(community_id)
                 GROUP BY departed.community_id) AS counts
           WHERE community.id = counts.community_id`,
          [communityIds],
        );
      }

      await client.query('DELETE FROM saved_activities WHERE user_id = $1', [user.id]);
      await client.query('DELETE FROM user_interests WHERE user_id = $1', [user.id]);
      await client.query('DELETE FROM activity_feedback WHERE user_id = $1', [user.id]);
      await client.query('DELETE FROM notification_preferences WHERE user_id = $1', [user.id]);
      await client.query('DELETE FROM push_tokens WHERE user_id = $1', [user.id]);
      await client.query('DELETE FROM notifications WHERE recipient_user_id = $1', [user.id]);
      await client.query(
        `UPDATE media_assets SET status = 'ORPHANED'
         WHERE owner_user_id = $1 AND status IN ('PENDING', 'ACTIVE')`,
        [user.id],
      );
      await client.query(
        `UPDATE user_profiles SET display_name = 'Deleted User', bio = NULL, avatar_asset_id = NULL,
           neighborhood_id = NULL, discovery_radius_km = 5, preferred_group_size = 'ANY',
           comfort_tags = '{}', availability_slots = '{}', profile_visibility = 'CITY_MEMBERS',
           onboarding_completed_at = NULL,
           updated_at = NOW()
         WHERE user_id = $1`,
        [user.id],
      );

      const deletion = await client.query<{ hard_purge_at: Date }>(
        `UPDATE users SET status = 'DELETED', deleted_at = NOW(),
           hard_purge_at = NOW() + INTERVAL '14 days', status_reason = NULL, suspended_until = NULL,
           updated_at = NOW()
         WHERE id = $1 RETURNING hard_purge_at`,
        [user.id],
      );
      scheduledPurgeAt = deletion.rows[0]?.hard_purge_at;
      if (!scheduledPurgeAt)
        throw new DomainException(
          ERROR_CODES.INTERNAL_ERROR,
          'The deletion schedule could not be saved.',
        );
      await client.query(
        `UPDATE user_sessions SET revoked_at = NOW(), revoke_reason = 'DELETED'
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [user.id],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }

    if (!scheduledPurgeAt) {
      throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'The account could not be deleted.');
    }
    const accessTokenTtl = Math.ceil((user.tokenExpiresAt.getTime() - Date.now()) / 1000);
    if (accessTokenTtl > 0) {
      try {
        await this.redis.client.set(RedisKeys.revokedJti(user.jti), '1', 'EX', accessTokenTtl);
      } catch (error) {
        this.logger.warn(
          { err: error, userId: user.id },
          'Could not add deletion token JTI to Redis; database session revocation remains active',
        );
      }
    }
    try {
      this.messaging.disconnectUser(user.id);
    } catch (error) {
      this.logger.warn(
        { err: error, userId: user.id },
        'Could not disconnect deleted account sockets',
      );
    }
    for (const activity of hostedActivities) {
      try {
        this.events.emit('activity.cancelled', {
          activityId: activity.id,
          activityTitle: activity.title,
          hostUserId: user.id,
          participantUserIds: activity.participantUserIds,
          note: 'The host deleted their account.',
          criticalEmail: false,
        });
      } catch (error) {
        this.logger.warn(
          { err: error, activityId: activity.id },
          'Could not emit account-deletion cancellation event',
        );
      }
    }

    return { scheduledPurgeAt, cancelledHostedCount: hostedActivities.length };
  }
}
