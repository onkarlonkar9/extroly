import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';

export type ConnectionState = 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'CONNECTED';
export interface ConnectionDetails {
  state: ConnectionState;
  requestId: string | null;
}

@Injectable()
export class ConnectionsReadService {
  constructor(private readonly database: DatabaseService) {}

  async getConnectionState(viewerId: string, targetId: string): Promise<ConnectionState> {
    return (await this.getConnectionDetails(viewerId, targetId)).state;
  }

  async getConnectionDetails(viewerId: string, targetId: string): Promise<ConnectionDetails> {
    const result = await this.database.db.execute<{
      connected: boolean;
      pendingDirection: string | null;
      pendingRequestId: string | null;
    }>(
      sql`
        SELECT EXISTS (
          SELECT 1 FROM user_connections AS connection
          WHERE (connection.user_a_id = ${viewerId}::uuid AND connection.user_b_id = ${targetId}::uuid)
             OR (connection.user_a_id = ${targetId}::uuid AND connection.user_b_id = ${viewerId}::uuid)
        ) AS connected,
        (
          SELECT CASE WHEN request.requester_id = ${viewerId}::uuid THEN 'PENDING_SENT'
                      ELSE 'PENDING_RECEIVED' END
          FROM connection_requests AS request
          WHERE request.status = 'PENDING'
            AND ((request.requester_id = ${viewerId}::uuid AND request.recipient_id = ${targetId}::uuid)
              OR (request.requester_id = ${targetId}::uuid AND request.recipient_id = ${viewerId}::uuid))
          LIMIT 1
        ) AS "pendingDirection",
        (
          SELECT request.id
          FROM connection_requests AS request
          WHERE request.status = 'PENDING'
            AND ((request.requester_id = ${viewerId}::uuid AND request.recipient_id = ${targetId}::uuid)
              OR (request.requester_id = ${targetId}::uuid AND request.recipient_id = ${viewerId}::uuid))
          LIMIT 1
        ) AS "pendingRequestId"
      `,
    );
    const row = result.rows[0];
    if (row?.connected) return { state: 'CONNECTED', requestId: null };
    if (row?.pendingDirection === 'PENDING_SENT' || row?.pendingDirection === 'PENDING_RECEIVED') {
      return { state: row.pendingDirection, requestId: row.pendingRequestId };
    }
    return { state: 'NONE', requestId: null };
  }

  async hasSharedActivity(
    viewerId: string,
    targetId: string,
    activityId?: string,
  ): Promise<boolean> {
    const activityConstraint = activityId ? sql`AND activity.id = ${activityId}::uuid` : sql``;
    const result = await this.database.db.execute<{ shared: boolean }>(sql`
      SELECT EXISTS (
        SELECT 1
        FROM activity_participants AS viewer_participant
        INNER JOIN activity_participants AS target_participant
          ON target_participant.activity_id = viewer_participant.activity_id
          AND target_participant.user_id = ${targetId}::uuid
          AND target_participant.status = 'CONFIRMED'
        INNER JOIN activities AS activity ON activity.id = viewer_participant.activity_id
          AND activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')
          AND activity.deleted_at IS NULL
          AND activity.moderation_paused = FALSE
        WHERE viewer_participant.user_id = ${viewerId}::uuid
          AND viewer_participant.status = 'CONFIRMED'
          ${activityConstraint}
      ) AS shared
    `);
    return Boolean(result.rows[0]?.shared);
  }

  async hasSharedCommunity(
    viewerId: string,
    targetId: string,
    communityId?: string,
  ): Promise<boolean> {
    const communityConstraint = communityId ? sql`AND community.id = ${communityId}::uuid` : sql``;
    const result = await this.database.db.execute<{ shared: boolean }>(sql`
      SELECT EXISTS (
        SELECT 1
        FROM community_members AS viewer_membership
        INNER JOIN community_members AS target_membership
          ON target_membership.community_id = viewer_membership.community_id
          AND target_membership.user_id = ${targetId}::uuid
        INNER JOIN communities AS community ON community.id = viewer_membership.community_id
          AND community.status = 'ACTIVE'
          AND community.deleted_at IS NULL
        WHERE viewer_membership.user_id = ${viewerId}::uuid
          ${communityConstraint}
      ) AS shared
    `);
    return Boolean(result.rows[0]?.shared);
  }

  async getSharedCommunities(viewerId: string, targetId: string) {
    const result = await this.database.db.execute<{
      id: string;
      slug: string;
      name: string;
    }>(sql`
      SELECT community.id AS id, community.slug AS slug, community.name AS name
      FROM community_members AS viewer_membership
      INNER JOIN community_members AS target_membership
        ON target_membership.community_id = viewer_membership.community_id
        AND target_membership.user_id = ${targetId}::uuid
      INNER JOIN communities AS community ON community.id = viewer_membership.community_id
        AND community.status = 'ACTIVE'
        AND community.deleted_at IS NULL
      WHERE viewer_membership.user_id = ${viewerId}::uuid
      ORDER BY community.name, community.id
      LIMIT 10
    `);
    return result.rows;
  }
}
