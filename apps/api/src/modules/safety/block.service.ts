import { Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { DomainException } from '../../common/exceptions/domain.exception';
import { apiPage } from '../../common/pagination/api-page';
import { decodeSafetyCursor, encodeSafetyCursor } from './safety-cursor';
import type { SafetyBlocksQuery } from './dto/safety.dto';

@Injectable()
export class BlockService {
  constructor(private readonly database: DatabaseService) {}

  async assertNotBlocked(userA: string, userB: string): Promise<void> {
    const result = await this.database.pool.query(
      `SELECT 1 FROM user_blocks WHERE (blocker_id = $1 AND blocked_id = $2)
        OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1`,
      [userA, userB],
    );
    if (result.rowCount)
      throw new DomainException(ERROR_CODES.BLOCKED_USER, 'This action is unavailable.');
  }

  async block(blockerId: string, blockedId: string) {
    blockerId = blockerId.toLowerCase();
    blockedId = blockedId.toLowerCase();
    if (blockerId === blockedId)
      throw new DomainException(ERROR_CODES.SELF_BLOCK, 'You cannot block yourself.');
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const target = await client.query(
        `SELECT id FROM users WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL`,
        [blockedId],
      );
      if (!target.rowCount)
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This person is unavailable.');
      const inserted = await client.query(
        `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2)
         ON CONFLICT (blocker_id, blocked_id) DO NOTHING RETURNING created_at`,
        [blockerId, blockedId],
      );
      const existing =
        inserted.rows[0] ??
        (
          await client.query(
            `SELECT created_at FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2`,
            [blockerId, blockedId],
          )
        ).rows[0];
      const left = blockerId < blockedId ? blockerId : blockedId;
      const right = blockerId < blockedId ? blockedId : blockerId;
      await client.query('DELETE FROM user_connections WHERE user_a_id = $1 AND user_b_id = $2', [
        left,
        right,
      ]);
      await client.query(
        `UPDATE connection_requests SET status = 'DECLINED', responded_at = NOW()
         WHERE status = 'PENDING' AND ((requester_id = $1 AND recipient_id = $2) OR (requester_id = $2 AND recipient_id = $1))`,
        [blockerId, blockedId],
      );
      await client.query(
        `UPDATE conversations SET status = 'LOCKED', updated_at = NOW()
         WHERE type = 'DIRECT' AND direct_pair_key = $1 || ':' || $2`,
        [left, right],
      );
      await client.query(
        `UPDATE activity_join_requests AS request SET status = 'WITHDRAWN', updated_at = NOW()
         FROM activities AS activity
         WHERE request.activity_id = activity.id AND request.status = 'PENDING'
           AND ((activity.host_user_id = $1 AND request.requester_user_id = $2)
             OR (activity.host_user_id = $2 AND request.requester_user_id = $1))`,
        [blockerId, blockedId],
      );
      await client.query('COMMIT');
      return { blocked: true, blockedUserId: blockedId, createdAt: existing?.created_at ?? null };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async blockWithin(client: PoolClient, blockerId: string, blockedId: string): Promise<boolean> {
    blockerId = blockerId.toLowerCase();
    blockedId = blockedId.toLowerCase();
    if (blockerId === blockedId)
      throw new DomainException(ERROR_CODES.SELF_BLOCK, 'You cannot block yourself.');
    await client.query(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2)
       ON CONFLICT (blocker_id, blocked_id) DO NOTHING RETURNING blocker_id`,
      [blockerId, blockedId],
    );
    await this.cleanupWithin(client, blockerId, blockedId);
    return true;
  }

  private async cleanupWithin(
    client: PoolClient,
    blockerId: string,
    blockedId: string,
  ): Promise<void> {
    const left = blockerId < blockedId ? blockerId : blockedId;
    const right = blockerId < blockedId ? blockedId : blockerId;
    await client.query('DELETE FROM user_connections WHERE user_a_id = $1 AND user_b_id = $2', [
      left,
      right,
    ]);
    await client.query(
      `UPDATE connection_requests SET status = 'DECLINED', responded_at = NOW()
       WHERE status = 'PENDING' AND ((requester_id = $1 AND recipient_id = $2) OR (requester_id = $2 AND recipient_id = $1))`,
      [blockerId, blockedId],
    );
    await client.query(
      `UPDATE conversations SET status = 'LOCKED', updated_at = NOW()
       WHERE type = 'DIRECT' AND direct_pair_key = $1 || ':' || $2`,
      [left, right],
    );
    await client.query(
      `UPDATE activity_join_requests AS request SET status = 'WITHDRAWN', updated_at = NOW()
       FROM activities AS activity WHERE request.activity_id = activity.id AND request.status = 'PENDING'
       AND ((activity.host_user_id = $1 AND request.requester_user_id = $2)
         OR (activity.host_user_id = $2 AND request.requester_user_id = $1))`,
      [blockerId, blockedId],
    );
  }

  async unblock(blockerId: string, blockedId: string) {
    blockerId = blockerId.toLowerCase();
    blockedId = blockedId.toLowerCase();
    const removed = await this.database.pool.query(
      'DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2',
      [blockerId, blockedId],
    );
    if (!removed.rowCount)
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This block was not found.');
    return { unblocked: true, userId: blockedId };
  }

  async list(blockerId: string, query: SafetyBlocksQuery) {
    const cursor = query.cursor ? decodeSafetyCursor(query.cursor) : undefined;
    const result = await this.database.pool.query<{
      userId: string;
      displayName: string;
      blockedAt: Date;
    }>(
      `SELECT block.blocked_id AS "userId", profile.display_name AS "displayName",
        block.created_at AS "blockedAt"
       FROM user_blocks AS block JOIN user_profiles AS profile ON profile.user_id = block.blocked_id
       WHERE block.blocker_id = $1
         AND ($2::timestamptz IS NULL OR (block.created_at, block.blocked_id) < ($2::timestamptz, $3::uuid))
       ORDER BY block.created_at DESC, block.blocked_id DESC LIMIT $4`,
      [blockerId, cursor?.createdAt ?? null, cursor?.id ?? null, query.limit + 1],
    );
    const hasMore = result.rows.length > query.limit;
    const rows = result.rows.slice(0, query.limit);
    const last = rows.at(-1);
    const items = rows.map((row) => ({
      userId: row.userId,
      displayName: row.displayName,
      avatarInitials: row.displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join(''),
      blockedAt: row.blockedAt,
    }));
    const nextCursor =
      hasMore && last
        ? encodeSafetyCursor({ createdAt: last.blockedAt.toISOString(), id: last.userId })
        : null;
    return apiPage(items, nextCursor, hasMore);
  }
}
