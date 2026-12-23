import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  type CreateFriendInviteInput,
  ERROR_CODES,
  type FriendInviteDto,
  type ReferralRewardDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface InviteRow {
  id: string;
  code: string;
  inviteType: FriendInviteDto['inviteType'];
  targetActivityId: string | null;
  accessMode?: 'DIRECT_JOIN' | 'APPROVAL_REQUIRED';
  maxUses: number;
  usedCount: number;
  expiresAt: Date | string | null;
  revokedAt?: Date | string | null;
  createdAt: Date | string;
}

function mapInvite(row: InviteRow): FriendInviteDto {
  return {
    id: row.id,
    code: row.code,
    inviteType: row.inviteType,
    targetActivityId: row.targetActivityId,
    shareUrl: `https://extroly.in/invite/${row.code}`,
    qrPayload: `extroly://invites/${row.code}`,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    expiresAt: row.expiresAt
      ? row.expiresAt instanceof Date
        ? row.expiresAt.toISOString()
        : new Date(row.expiresAt).toISOString()
      : null,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : new Date(row.createdAt).toISOString(),
  };
}

@Injectable()
export class InvitesService {
  constructor(private readonly database: DatabaseService) {}

  async createInvite(userId: string, input: CreateFriendInviteInput): Promise<FriendInviteDto> {
    if (input.targetActivityId) {
      const activityRes = await this.database.pool.query<{
        hostUserId: string;
        visibility: string;
      }>(
        `SELECT host_user_id AS "hostUserId", visibility
         FROM activities
         WHERE id = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [input.targetActivityId],
      );
      const activity = activityRes.rows[0];
      if (!activity) {
        throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
      }
      if (
        activity.hostUserId !== userId &&
        activity.visibility !== 'PUBLIC' &&
        activity.visibility !== 'UNLISTED'
      ) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Only the activity host can share an invite to this restricted activity.',
        );
      }
    }

    const code = `EXT${randomBytes(4).toString('hex').toUpperCase()}`;
    const res = await this.database.pool.query<InviteRow>(
      `INSERT INTO friend_invites (
         inviter_user_id, code, invite_type, target_activity_id, max_uses, expires_at
       )
       VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days')
       RETURNING id,
                 code,
                 invite_type AS "inviteType",
                 target_activity_id AS "targetActivityId",
                 max_uses AS "maxUses",
                 used_count AS "usedCount",
                 expires_at AS "expiresAt",
                 created_at AS "createdAt"`,
      [userId, code, input.inviteType, input.targetActivityId ?? null, input.maxUses],
    );
    const row = res.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create invite.');
    }
    return mapInvite(row);
  }

  async listMine(userId: string): Promise<{
    invites: FriendInviteDto[];
    totalRedemptions: number;
  }> {
    const res = await this.database.pool.query<InviteRow>(
      `SELECT id,
              code,
              invite_type AS "inviteType",
              target_activity_id AS "targetActivityId",
              max_uses AS "maxUses",
              used_count AS "usedCount",
              expires_at AS "expiresAt",
              created_at AS "createdAt"
       FROM friend_invites
       WHERE inviter_user_id = $1
       ORDER BY created_at DESC
       LIMIT 20`,
      [userId],
    );
    const invites = res.rows.map(mapInvite);
    const totalRedemptions = invites.reduce((acc, item) => acc + item.usedCount, 0);
    return { invites, totalRedemptions };
  }

  async getByCode(code: string) {
    const res = await this.database.pool.query<
      InviteRow & {
        inviterUserId: string;
        inviterName: string;
        inviterAvatarUrl: string | null;
        activityTitle: string | null;
      }
    >(
      `SELECT fi.id,
              fi.code,
              fi.invite_type AS "inviteType",
              fi.target_activity_id AS "targetActivityId",
              fi.access_mode AS "accessMode",
              fi.max_uses AS "maxUses",
              fi.used_count AS "usedCount",
              fi.expires_at AS "expiresAt",
              fi.revoked_at AS "revokedAt",
              fi.created_at AS "createdAt",
              fi.inviter_user_id AS "inviterUserId",
              p.display_name AS "inviterName",
              ma.public_url AS "inviterAvatarUrl",
              a.title AS "activityTitle"
       FROM friend_invites fi
       INNER JOIN user_profiles p ON p.user_id = fi.inviter_user_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       LEFT JOIN activities a ON a.id = fi.target_activity_id
       WHERE UPPER(fi.code) = UPPER($1) AND fi.revoked_at IS NULL
       LIMIT 1`,
      [code],
    );
    const row = res.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Invite link was not found.');
    }
    return {
      ...mapInvite(row),
      accessMode: row.accessMode ?? 'APPROVAL_REQUIRED',
      inviter: {
        userId: row.inviterUserId,
        displayName: row.inviterName,
        avatarUrl: row.inviterAvatarUrl,
      },
      activityTitle: row.activityTitle,
    };
  }

  async redeem(
    viewerId: string,
    code: string,
  ): Promise<{
    connectedUserId: string;
    activityId: string | null;
    accessMode?: 'DIRECT_JOIN' | 'APPROVAL_REQUIRED';
    joined?: boolean;
  }> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const res = await client.query<{
        id: string;
        inviter_user_id: string;
        target_activity_id: string | null;
        access_mode: 'DIRECT_JOIN' | 'APPROVAL_REQUIRED';
        max_uses: number;
        used_count: number;
        expires_at: Date | null;
        revoked_at: Date | null;
      }>(
        `SELECT id, inviter_user_id, target_activity_id, access_mode, max_uses, used_count, expires_at, revoked_at
         FROM friend_invites
         WHERE UPPER(code) = UPPER($1)
         FOR UPDATE`,
        [code],
      );
      const invite = res.rows[0];
      if (!invite) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Invite code not found.');
      }
      if (invite.inviter_user_id === viewerId) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'You cannot redeem your own invite.');
      }
      if (
        invite.revoked_at !== null ||
        (invite.expires_at && invite.expires_at <= new Date()) ||
        invite.used_count >= invite.max_uses
      ) {
        throw new DomainException(ERROR_CODES.INVITE_EXPIRED, 'This invite has expired or reached its limit.');
      }

      // Keep activity -> redemption lock order consistent with normal joins, which hold the
      // activity row while attaching a confirmed join to its invite redemption.
      if (invite.target_activity_id) {
        await client.query(
          `SELECT id FROM activities WHERE id = $1 FOR UPDATE`,
          [invite.target_activity_id],
        );
      }

      const redemption = await client.query<{ id: string }>(
        `INSERT INTO friend_invite_redemptions (invite_id, redeemed_by_user_id)
         VALUES ($1, $2)
         ON CONFLICT (invite_id, redeemed_by_user_id) DO NOTHING
         RETURNING id`,
        [invite.id, viewerId],
      );
      if (redemption.rows[0]?.id) {
        await client.query(
          `UPDATE friend_invites SET used_count = used_count + 1 WHERE id = $1`,
          [invite.id],
        );
        await client.query(
          `INSERT INTO referral_rewards (
             user_id, invite_redemption_id, reward_title, reward_type, amount_inr, status
           )
           VALUES ($1, $2, 'Friend joined EXTROLY Pune', 'CREDIT_INR', 100, 'EARNED')`,
          [invite.inviter_user_id, redemption.rows[0].id],
        );
      }

      const [userA, userB] =
        viewerId < invite.inviter_user_id
          ? [viewerId, invite.inviter_user_id]
          : [invite.inviter_user_id, viewerId];

      await client.query(
        `INSERT INTO user_connections (user_a_id, user_b_id, source_activity_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_a_id, user_b_id) DO NOTHING`,
        [userA, userB, invite.target_activity_id],
      );

      let joined = false;
      if (invite.target_activity_id) {
        await client.query(
          `INSERT INTO activity_invitations (activity_id, inviter_user_id, invitee_user_id, status, responded_at)
           VALUES ($1, $2, $3, 'ACCEPTED', NOW())
           ON CONFLICT (activity_id, inviter_user_id, invitee_user_id) DO UPDATE
           SET status = 'ACCEPTED', responded_at = NOW()`,
          [invite.target_activity_id, invite.inviter_user_id, viewerId],
        );

        if (invite.access_mode === 'DIRECT_JOIN') {
          const actRes = await client.query<{
            id: string;
            status: string;
            joined_count: number;
            max_participants: number;
            start_time: Date;
          }>(
            `SELECT id, status, joined_count, max_participants, start_time
             FROM activities WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
            [invite.target_activity_id],
          );
          const act = actRes.rows[0];
          const userVerified = await client.query<{ ok: boolean }>(
            `SELECT (email_verified_at IS NOT NULL) AS ok FROM users WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL`,
            [viewerId],
          );
          const existingPart = await client.query<{ status: string }>(
            `SELECT status FROM activity_participants WHERE activity_id = $1 AND user_id = $2 LIMIT 1`,
            [invite.target_activity_id, viewerId],
          );
          const prevStatus = existingPart.rows[0]?.status;
          if (
            act &&
            userVerified.rows[0]?.ok &&
            prevStatus !== 'CONFIRMED' &&
            prevStatus !== 'REMOVED' &&
            act.status === 'PUBLISHED' &&
            Number(act.joined_count) < Number(act.max_participants) &&
            new Date(act.start_time).getTime() > Date.now()
          ) {
            await client.query(
              `INSERT INTO activity_participants (activity_id, user_id, role, status)
               VALUES ($1, $2, 'PARTICIPANT', 'CONFIRMED')
               ON CONFLICT (activity_id, user_id) DO UPDATE
               SET status = 'CONFIRMED', joined_at = NOW(), left_at = NULL`,
              [invite.target_activity_id, viewerId],
            );
            await client.query(
              `UPDATE activities
               SET joined_count = joined_count + 1,
                   status = CASE WHEN joined_count + 1 >= max_participants THEN 'FULL' ELSE 'PUBLISHED' END
               WHERE id = $1`,
              [invite.target_activity_id],
            );
            const convRes = await client.query<{ id: string }>(
              `SELECT id FROM conversations WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP' LIMIT 1`,
              [invite.target_activity_id],
            );
            if (convRes.rows[0]?.id) {
              await client.query(
                `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
                 VALUES ($1, $2, 'MEMBER', 'ACTIVE')
                 ON CONFLICT (conversation_id, user_id) DO UPDATE
                 SET membership_status = 'ACTIVE', joined_at = NOW(), left_at = NULL`,
                [convRes.rows[0].id, viewerId],
              );
            }
            await client.query(
              `UPDATE friend_invite_redemptions
               SET activity_joined_at = NOW()
               WHERE invite_id = $1 AND redeemed_by_user_id = $2 AND activity_joined_at IS NULL`,
              [invite.id, viewerId],
            );
            joined = true;
          }
        }
      }

      await client.query('COMMIT');
      return {
        connectedUserId: invite.inviter_user_id,
        activityId: invite.target_activity_id,
        accessMode: invite.access_mode,
        joined,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getRewards(userId: string): Promise<{
    totalReferred: number;
    totalEarnedInr: number;
    rewards: ReferralRewardDto[];
    milestones: Array<{ target: number; title: string; unlocked: boolean }>;
  }> {
    const [countRes, rewardsRes] = await Promise.all([
      this.database.pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM friend_invite_redemptions r
         INNER JOIN friend_invites fi ON fi.id = r.invite_id
         WHERE fi.inviter_user_id = $1`,
        [userId],
      ),
      this.database.pool.query<{
        id: string;
        userId: string;
        inviteRedemptionId: string | null;
        rewardTitle: string;
        rewardType: ReferralRewardDto['rewardType'];
        amountInr: number;
        status: ReferralRewardDto['status'];
        earnedAt: Date | string;
        redeemedAt: Date | string | null;
      }>(
        `SELECT id,
                user_id AS "userId",
                invite_redemption_id AS "inviteRedemptionId",
                reward_title AS "rewardTitle",
                reward_type AS "rewardType",
                amount_inr AS "amountInr",
                status,
                earned_at AS "earnedAt",
                redeemed_at AS "redeemedAt"
         FROM referral_rewards
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [userId],
      ),
    ]);
    const totalReferred = Number(countRes.rows[0]?.total ?? 0);
    const rewards: ReferralRewardDto[] = rewardsRes.rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      inviteRedemptionId: row.inviteRedemptionId,
      rewardTitle: row.rewardTitle,
      rewardType: row.rewardType,
      amountInr: Number(row.amountInr ?? 0),
      status: row.status,
      earnedAt:
        row.earnedAt instanceof Date ? row.earnedAt.toISOString() : new Date(row.earnedAt).toISOString(),
      redeemedAt: row.redeemedAt
        ? row.redeemedAt instanceof Date
          ? row.redeemedAt.toISOString()
          : new Date(row.redeemedAt).toISOString()
        : null,
    }));
    const totalEarnedInr = rewards.reduce((sum, item) => sum + item.amountInr, 0);
    return {
      totalReferred,
      totalEarnedInr,
      rewards,
      milestones: [
        { target: 1, title: 'First friend joined · ₹100 credit', unlocked: totalReferred >= 1 },
        { target: 3, title: 'Pune Connector · Zero booking fee pass', unlocked: totalReferred >= 3 },
        { target: 5, title: 'Circle Ambassador Badge', unlocked: totalReferred >= 5 },
      ],
    };
  }
}
