import { Injectable } from '@nestjs/common';
import type { PeopleDirectoryItemDto, PuneZone } from '@extroly/contracts';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface PeopleRow {
  userId: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  neighborhoodName: string | null;
  isVerifiedIdentity: boolean;
  verifiedHostBadge: boolean;
  ratingAvg: string | number | null;
  hostedCount: number;
  sharedInterestsCount: number;
  mutualActivitiesCount: number;
  sharedInterestNames: string[] | null;
  isConnected: boolean;
  pendingDirection: 'SENT' | 'RECEIVED' | null;
}

@Injectable()
export class PeopleDiscoveryService {
  constructor(private readonly database: DatabaseService) {}

  async searchPeople(
    viewerId: string,
    query: {
      q?: string;
      neighborhoodId?: string;
      zone?: PuneZone;
      verifiedOnly?: boolean;
      mutualOnly?: boolean;
      minSharedInterests?: number;
      mode?: 'directory' | 'suggested' | 'nearby';
      limit?: number;
    },
  ): Promise<{ items: PeopleDirectoryItemDto[] }> {
    const limit = Math.min(50, Math.max(1, query.limit ?? 24));
    const params: unknown[] = [viewerId];
    const clauses = [
      `u.id <> $1`,
      `u.status = 'ACTIVE'`,
      `u.deleted_at IS NULL`,
      `p.onboarding_completed_at IS NOT NULL`,
      `NOT EXISTS (
         SELECT 1 FROM user_blocks b
         WHERE (b.blocker_id = $1 AND b.blocked_id = u.id)
            OR (b.blocker_id = u.id AND b.blocked_id = $1)
       )`,
    ];

    if (query.q && query.q.trim().length > 0) {
      params.push(`%${query.q.trim().toLowerCase()}%`);
      clauses.push(
        `(LOWER(p.display_name) LIKE $${params.length} OR LOWER(COALESCE(p.bio, '')) LIKE $${params.length})`,
      );
    }
    if (query.neighborhoodId) {
      params.push(query.neighborhoodId);
      clauses.push(`p.neighborhood_id = $${params.length}`);
    }
    if (query.zone) {
      params.push(query.zone);
      clauses.push(`n.zone = $${params.length}`);
    }
    if (query.verifiedOnly) {
      clauses.push(`(p.is_verified_identity = TRUE OR p.verified_host_badge = TRUE)`);
    }
    if (query.mutualOnly) {
      clauses.push(`COALESCE(ma_cnt.mutual_count, 0) > 0`);
    }
    if (query.minSharedInterests) {
      params.push(query.minSharedInterests);
      clauses.push(`COALESCE(si.shared_count, 0) >= $${params.length}`);
    }
    if (query.mode === 'suggested') {
      clauses.push(`(COALESCE(si.shared_count, 0) > 0 OR COALESCE(ma_cnt.mutual_count, 0) > 0)`);
    }

    params.push(limit);

    const res = await this.database.pool.query<PeopleRow>(
      `SELECT u.id AS "userId",
              p.display_name AS "displayName",
              p.bio,
              ma.public_url AS "avatarUrl",
              n.name AS "neighborhoodName",
              p.is_verified_identity AS "isVerifiedIdentity",
              p.verified_host_badge AS "verifiedHostBadge",
              p.rating_avg AS "ratingAvg",
              p.hosted_completed_count AS "hostedCount",
              COALESCE(si.shared_count, 0)::int AS "sharedInterestsCount",
              COALESCE(si.shared_names, ARRAY[]::text[]) AS "sharedInterestNames",
              COALESCE(ma_cnt.mutual_count, 0)::int AS "mutualActivitiesCount",
              EXISTS (
                SELECT 1 FROM user_connections uc
                WHERE uc.user_a_id = LEAST($1, u.id) AND uc.user_b_id = GREATEST($1, u.id)
              ) AS "isConnected",
              (
                SELECT CASE WHEN cr.requester_id = $1 THEN 'SENT' ELSE 'RECEIVED' END
                FROM connection_requests cr
                WHERE cr.status = 'PENDING'
                  AND ((cr.requester_id = $1 AND cr.recipient_id = u.id)
                    OR (cr.requester_id = u.id AND cr.recipient_id = $1))
                LIMIT 1
              ) AS "pendingDirection"
       FROM users u
       INNER JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS shared_count,
                ARRAY_AGG(i.name ORDER BY i.sort_order ASC) AS shared_names
         FROM user_interests ui_target
         INNER JOIN user_interests ui_viewer
           ON ui_viewer.interest_id = ui_target.interest_id AND ui_viewer.user_id = $1
         INNER JOIN interests i ON i.id = ui_target.interest_id
         WHERE ui_target.user_id = u.id
       ) si ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(DISTINCT ap1.activity_id)::int AS mutual_count
         FROM activity_participants ap1
         INNER JOIN activity_participants ap2
           ON ap2.activity_id = ap1.activity_id
          AND ap2.user_id = $1
          AND ap2.status = 'CONFIRMED'
         WHERE ap1.user_id = u.id AND ap1.status = 'CONFIRMED'
       ) ma_cnt ON TRUE
       WHERE ${clauses.join(' AND ')}
         AND (
           p.profile_visibility = 'CITY_MEMBERS'
           OR COALESCE(ma_cnt.mutual_count, 0) > 0
           OR EXISTS (
             SELECT 1 FROM user_connections uc
             WHERE uc.user_a_id = LEAST($1, u.id) AND uc.user_b_id = GREATEST($1, u.id)
           )
         )
       ORDER BY ${
         query.mode === 'nearby'
           ? `(CASE WHEN p.neighborhood_id = (SELECT neighborhood_id FROM user_profiles WHERE user_id = $1) THEN 0 ELSE 1 END), `
           : ''
       }COALESCE(si.shared_count, 0) DESC,
                COALESCE(ma_cnt.mutual_count, 0) DESC,
                p.verified_host_badge DESC,
                p.hosted_completed_count DESC,
                p.display_name ASC
       LIMIT $${params.length}`,
      params,
    );

    return {
      items: res.rows.map((row) => ({
        userId: row.userId,
        displayName: row.displayName,
        bio: row.bio,
        avatarUrl: row.avatarUrl,
        neighborhoodName: row.neighborhoodName,
        isVerifiedIdentity: Boolean(row.isVerifiedIdentity),
        verifiedHostBadge: Boolean(row.verifiedHostBadge),
        ratingAvg: row.ratingAvg !== null ? Number(row.ratingAvg) : null,
        hostedCount: Number(row.hostedCount ?? 0),
        sharedInterestsCount: Number(row.sharedInterestsCount ?? 0),
        mutualActivitiesCount: Number(row.mutualActivitiesCount ?? 0),
        sharedInterestNames: row.sharedInterestNames ?? [],
        connectionStatus: row.isConnected
          ? 'CONNECTED'
          : row.pendingDirection === 'SENT'
            ? 'PENDING_SENT'
            : row.pendingDirection === 'RECEIVED'
              ? 'PENDING_RECEIVED'
              : 'NONE',
      })),
    };
  }
}
