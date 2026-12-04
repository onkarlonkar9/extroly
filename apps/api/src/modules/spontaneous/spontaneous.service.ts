import { Injectable } from '@nestjs/common';
import {
  type CreateSpontaneousInput,
  ERROR_CODES,
  type SpontaneousAvailabilityDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface SpontaneousRow {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  neighborhoodId: string;
  neighborhoodName: string;
  status: SpontaneousAvailabilityDto['status'];
  moodTag: SpontaneousAvailabilityDto['moodTag'];
  durationMinutes: number;
  note: string | null;
  expiresAt: Date | string;
  createdAt: Date | string;
}

function toDto(row: SpontaneousRow): SpontaneousAvailabilityDto {
  return {
    id: row.id,
    userId: row.userId,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    neighborhoodId: row.neighborhoodId,
    neighborhoodName: row.neighborhoodName,
    status: row.status,
    moodTag: row.moodTag,
    durationMinutes: row.durationMinutes,
    note: row.note,
    expiresAt:
      row.expiresAt instanceof Date
        ? row.expiresAt.toISOString()
        : new Date(row.expiresAt).toISOString(),
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : new Date(row.createdAt).toISOString(),
  };
}

@Injectable()
export class SpontaneousService {
  constructor(private readonly database: DatabaseService) {}

  async activate(
    userId: string,
    input: CreateSpontaneousInput,
  ): Promise<SpontaneousAvailabilityDto> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      let neighborhoodId = input.neighborhoodId;
      if (!neighborhoodId) {
        const profile = await client.query<{ neighborhood_id: string | null }>(
          `SELECT neighborhood_id FROM user_profiles WHERE user_id = $1 LIMIT 1`,
          [userId],
        );
        neighborhoodId = profile.rows[0]?.neighborhood_id ?? undefined;
      }
      if (!neighborhoodId) {
        const fallback = await client.query<{ id: string }>(
          `SELECT id FROM neighborhoods WHERE is_active = TRUE ORDER BY sort_order ASC LIMIT 1`,
        );
        neighborhoodId = fallback.rows[0]?.id;
      }
      if (!neighborhoodId) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'No Pune neighborhood is active.');
      }

      await client.query(
        `UPDATE spontaneous_availabilities
         SET status = 'CANCELLED', updated_at = NOW()
         WHERE user_id = $1 AND status = 'ACTIVE'`,
        [userId],
      );

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO spontaneous_availabilities (
           user_id, neighborhood_id, status, mood_tag, duration_minutes, note, expires_at, lat, lng
         )
         VALUES ($1, $2, 'ACTIVE', $3, $4::smallint, $5, NOW() + make_interval(mins => $4::int), $6, $7)
         RETURNING id`,
        [userId, neighborhoodId, input.moodTag, input.durationMinutes, input.note ?? null, input.lat ?? null, input.lng ?? null],
      );
      const id = inserted.rows[0]?.id;
      await client.query('COMMIT');

      const rows = await this.database.pool.query<SpontaneousRow>(
        `SELECT s.id,
                s.user_id AS "userId",
                p.display_name AS "displayName",
                ma.public_url AS "avatarUrl",
                s.neighborhood_id AS "neighborhoodId",
                n.name AS "neighborhoodName",
                s.status,
                s.mood_tag AS "moodTag",
                s.duration_minutes AS "durationMinutes",
                s.note,
                s.expires_at AS "expiresAt",
                s.created_at AS "createdAt"
         FROM spontaneous_availabilities s
         INNER JOIN user_profiles p ON p.user_id = s.user_id
         INNER JOIN neighborhoods n ON n.id = s.neighborhood_id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         WHERE s.id = $1`,
        [id],
      );
      const row = rows.rows[0];
      if (!row) {
        throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not load availability.');
      }
      return toDto(row);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listLive(
    viewerId: string,
    filters: { neighborhoodId?: string; moodTag?: string },
  ): Promise<{ mine: SpontaneousAvailabilityDto | null; items: SpontaneousAvailabilityDto[] }> {
    await this.database.pool.query(
      `UPDATE spontaneous_availabilities
       SET status = 'EXPIRED', updated_at = NOW()
       WHERE status = 'ACTIVE' AND expires_at <= NOW()`,
    );

    const params: unknown[] = [viewerId];
    const clauses = [`s.status = 'ACTIVE'`, `s.expires_at > NOW()`, `u.status = 'ACTIVE'`];
    clauses.push(
      `NOT EXISTS (
         SELECT 1 FROM user_blocks b
         WHERE (b.blocker_id = $1 AND b.blocked_id = s.user_id)
            OR (b.blocker_id = s.user_id AND b.blocked_id = $1)
       )`,
    );

    if (filters.neighborhoodId) {
      params.push(filters.neighborhoodId);
      clauses.push(`s.neighborhood_id = $${params.length}`);
    }
    if (filters.moodTag) {
      params.push(filters.moodTag);
      clauses.push(`s.mood_tag = $${params.length}`);
    }

    const result = await this.database.pool.query<SpontaneousRow>(
      `SELECT s.id,
              s.user_id AS "userId",
              p.display_name AS "displayName",
              ma.public_url AS "avatarUrl",
              s.neighborhood_id AS "neighborhoodId",
              n.name AS "neighborhoodName",
              s.status,
              s.mood_tag AS "moodTag",
              s.duration_minutes AS "durationMinutes",
              s.note,
              s.expires_at AS "expiresAt",
              s.created_at AS "createdAt"
       FROM spontaneous_availabilities s
       INNER JOIN users u ON u.id = s.user_id
       INNER JOIN user_profiles p ON p.user_id = s.user_id
       INNER JOIN neighborhoods n ON n.id = s.neighborhood_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       WHERE ${clauses.join(' AND ')}
       ORDER BY (s.user_id = $1) DESC, s.created_at DESC
       LIMIT 40`,
      params,
    );

    const all = result.rows.map(toDto);
    const mine = all.find((item) => item.userId === viewerId) ?? null;
    const items = all.filter((item) => item.userId !== viewerId);
    return { mine, items };
  }

  async deactivate(userId: string): Promise<{ cancelled: boolean }> {
    const res = await this.database.pool.query(
      `UPDATE spontaneous_availabilities
       SET status = 'CANCELLED', updated_at = NOW()
       WHERE user_id = $1 AND status = 'ACTIVE'`,
      [userId],
    );
    return { cancelled: (res.rowCount ?? 0) > 0 };
  }

  async connect(viewerId: string, availabilityId: string): Promise<{ conversationId: string }> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const sig = await client.query<{ user_id: string }>(
        `SELECT user_id FROM spontaneous_availabilities
         WHERE id = $1 AND status = 'ACTIVE' AND expires_at > NOW() LIMIT 1`,
        [availabilityId],
      );
      const targetUserId = sig.rows[0]?.user_id;
      if (!targetUserId || targetUserId === viewerId) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Spontaneous availability is unavailable.');
      }

      const [userA, userB] =
        viewerId < targetUserId ? [viewerId, targetUserId] : [targetUserId, viewerId];
      const pairKey = `${userA}:${userB}`;

      const existing = await client.query<{ id: string }>(
        `SELECT id FROM conversations WHERE direct_pair_key = $1 AND type = 'DIRECT' LIMIT 1`,
        [pairKey],
      );
      let conversationId = existing.rows[0]?.id;
      if (!conversationId) {
        const created = await client.query<{ id: string }>(
          `INSERT INTO conversations (type, direct_pair_key, status)
           VALUES ('DIRECT', $1, 'ACTIVE')
           RETURNING id`,
          [pairKey],
        );
        conversationId = created.rows[0]?.id;
      }
      if (!conversationId) {
        throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not start chat.');
      }
      await client.query(
        `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
         VALUES ($1, $2, 'MEMBER', 'ACTIVE'), ($1, $3, 'MEMBER', 'ACTIVE')
         ON CONFLICT (conversation_id, user_id) DO UPDATE SET membership_status = 'ACTIVE', left_at = NULL`,
        [conversationId, viewerId, targetUserId],
      );
      await client.query('COMMIT');
      return { conversationId };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
