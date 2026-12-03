import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  type CreateFriendInviteInput,
  ERROR_CODES,
  type FriendInviteDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface InviteRow {
  id: string;
  code: string;
  inviteType: FriendInviteDto['inviteType'];
  targetActivityId: string | null;
  maxUses: number;
  usedCount: number;
  expiresAt: Date | string | null;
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
              fi.max_uses AS "maxUses",
              fi.used_count AS "usedCount",
              fi.expires_at AS "expiresAt",
              fi.created_at AS "createdAt",
              fi.inviter_user_id AS "inviterUserId",
              p.display_name AS "inviterName",
              ma.public_url AS "inviterAvatarUrl",
              a.title AS "activityTitle"
       FROM friend_invites fi
       INNER JOIN user_profiles p ON p.user_id = fi.inviter_user_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       LEFT JOIN activities a ON a.id = fi.target_activity_id
       WHERE UPPER(fi.code) = UPPER($1)
       LIMIT 1`,
      [code],
    );
    const row = res.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Invite link was not found.');
    }
    return {
      ...mapInvite(row),
      inviter: {
        userId: row.inviterUserId,
        displayName: row.inviterName,
        avatarUrl: row.inviterAvatarUrl,
      },
      activityTitle: row.activityTitle,
    };
  }

  async redeem(viewerId: string, code: string): Promise<{ connectedUserId: string; activityId: string | null }> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const res = await client.query<{
        id: string;
        inviter_user_id: string;
        target_activity_id: string | null;
        max_uses: number;
        used_count: number;
        expires_at: Date | null;
      }>(
        `SELECT id, inviter_user_id, target_activity_id, max_uses, used_count, expires_at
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
        (invite.expires_at && invite.expires_at <= new Date()) ||
        invite.used_count >= invite.max_uses
      ) {
        throw new DomainException(ERROR_CODES.INVITE_EXPIRED, 'This invite has expired or reached its limit.');
      }

      const redemption = await client.query(
        `INSERT INTO friend_invite_redemptions (invite_id, redeemed_by_user_id)
         VALUES ($1, $2)
         ON CONFLICT (invite_id, redeemed_by_user_id) DO NOTHING
         RETURNING id`,
        [invite.id, viewerId],
      );
      if (redemption.rows.length > 0) {
        await client.query(
          `UPDATE friend_invites SET used_count = used_count + 1 WHERE id = $1`,
          [invite.id],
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

      await client.query('COMMIT');
      return {
        connectedUserId: invite.inviter_user_id,
        activityId: invite.target_activity_id,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
