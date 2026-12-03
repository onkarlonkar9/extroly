import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERROR_CODES } from '@extroly/contracts';
import { and, eq, or, sql } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { apiPage } from '../../common/pagination/api-page';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { translatePgError } from '../../infrastructure/database/pg-errors';
import {
  connectionRequests,
  conversations,
  userBlocks,
  userConnections,
  users,
} from '../../infrastructure/database/schema';
import type { ConnectionAcceptedEvent, ConnectionRequestedEvent } from './connection-events';
import { decodeConnectionCursor, encodeConnectionCursor } from './connections-cursor';
import { ConnectionsReadService } from './connections-read.service';
import type { CreateConnectionRequestInput } from './dto/create-connection-request.dto';
import type { ConnectionRequestsQuery } from './dto/connection-requests-query.dto';
import type { ConnectionsQuery } from './dto/connections-query.dto';

const unavailableProfile = () =>
  new DomainException(ERROR_CODES.PROFILE_UNAVAILABLE, 'This profile is unavailable.');

const blockedUser = () =>
  new DomainException(ERROR_CODES.BLOCKED_USER, 'This action is unavailable for this account.');

const requestNotFound = () =>
  new DomainException(ERROR_CODES.NOT_FOUND, 'This connection request is unavailable.');

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function canonicalPair(firstId: string, secondId: string): [string, string] {
  return firstId.toLowerCase() < secondId.toLowerCase() ? [firstId, secondId] : [secondId, firstId];
}

@Injectable()
export class ConnectionsService {
  private readonly logger = new Logger(ConnectionsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly connectionsRead: ConnectionsReadService,
    private readonly events: EventEmitter2,
  ) {}

  async createRequest(viewerId: string, input: CreateConnectionRequestInput) {
    if (viewerId === input.recipientUserId) {
      throw new DomainException(
        ERROR_CODES.BAD_REQUEST,
        'You cannot connect with your own account.',
      );
    }

    const [actor] = await this.database.db
      .select({ emailVerifiedAt: users.emailVerifiedAt, status: users.status })
      .from(users)
      .where(and(eq(users.id, viewerId), eq(users.status, 'ACTIVE')))
      .limit(1);
    if (!actor || !actor.emailVerifiedAt) {
      throw new DomainException(
        ERROR_CODES.EMAIL_UNVERIFIED,
        'Verify your email before connecting.',
      );
    }

    const [recipient] = await this.database.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.recipientUserId),
          eq(users.status, 'ACTIVE'),
          sql`${users.deletedAt} IS NULL`,
        ),
      )
      .limit(1);
    if (!recipient) throw unavailableProfile();

    if (await this.isBlocked(viewerId, input.recipientUserId)) throw blockedUser();

    const state = await this.connectionsRead.getConnectionState(viewerId, input.recipientUserId);
    if (state === 'CONNECTED' || state === 'PENDING_SENT' || state === 'PENDING_RECEIVED') {
      throw new DomainException(
        ERROR_CODES.ALREADY_EXISTS,
        'A connection or request already exists.',
      );
    }

    const cooldown = await this.database.db.execute<{ active: boolean }>(sql`
      SELECT EXISTS (
        SELECT 1 FROM connection_requests AS request
        WHERE request.requester_id = ${viewerId}::uuid
          AND request.recipient_id = ${input.recipientUserId}::uuid
          AND request.status = 'DECLINED'
          AND request.cooldown_until > NOW()
      ) AS active
    `);
    if (cooldown.rows[0]?.active) {
      throw new DomainException(
        ERROR_CODES.CONNECTION_COOLDOWN_ACTIVE,
        'Request cannot be sent right now.',
      );
    }

    const hasSharedContext = input.sourceActivityId
      ? await this.connectionsRead.hasSharedActivity(
          viewerId,
          input.recipientUserId,
          input.sourceActivityId,
        )
      : input.sourceCommunityId
        ? await this.connectionsRead.hasSharedCommunity(
            viewerId,
            input.recipientUserId,
            input.sourceCommunityId,
          )
        : false;
    if (!hasSharedContext) {
      throw new DomainException(
        ERROR_CODES.NO_SHARED_CONTEXT,
        'Connection requests require a shared activity or community.',
      );
    }

    try {
      const [request] = await this.database.db
        .insert(connectionRequests)
        .values({
          requesterId: viewerId,
          recipientId: input.recipientUserId,
          sourceActivityId: input.sourceActivityId ?? null,
          sourceCommunityId: input.sourceCommunityId ?? null,
          introNote: input.introNote || null,
        })
        .returning({ id: connectionRequests.id, status: connectionRequests.status });
      if (!request) throw new Error('Connection request insert returned no row.');
      const event: ConnectionRequestedEvent = {
        requestId: request.id,
        requesterUserId: viewerId,
        recipientUserId: input.recipientUserId,
      };
      try {
        this.events.emit('connection.requested', event);
      } catch (error) {
        this.logger.warn(
          { err: error, requestId: request.id },
          'Connection request event listener failed',
        );
      }
      return { requestId: request.id, status: request.status };
    } catch (error) {
      throw translatePgError(error, {
        unique: {
          uq_connection_requests_pending_pair: () =>
            new DomainException(
              ERROR_CODES.ALREADY_EXISTS,
              'A connection request already exists.',
              [],
              {
                cause: error,
              },
            ),
        },
      });
    }
  }

  async getRequests(viewerId: string, query: ConnectionRequestsQuery) {
    const cursor = query.cursor ? decodeConnectionCursor(query.cursor, 'requests') : undefined;
    const directionFilter =
      query.direction === 'received'
        ? sql`request.recipient_id = ${viewerId}::uuid`
        : sql`request.requester_id = ${viewerId}::uuid`;
    const cursorFilter =
      cursor?.kind === 'requests'
        ? sql`AND (request.created_at, request.id) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`
        : sql``;

    const result = await this.database.db.execute<{
      id: string;
      requesterUserId: string;
      requesterDisplayName: string;
      requesterAvatarUrl: string | null;
      requesterNeighborhoodId: string | null;
      requesterNeighborhoodName: string | null;
      requesterNeighborhoodZone: string | null;
      recipientUserId: string;
      recipientDisplayName: string;
      recipientAvatarUrl: string | null;
      recipientNeighborhoodId: string | null;
      recipientNeighborhoodName: string | null;
      recipientNeighborhoodZone: string | null;
      introNote: string | null;
      sourceActivityId: string | null;
      sourceCommunityId: string | null;
      sourceActivityTitle: string | null;
      sourceCommunityName: string | null;
      createdAt: Date | string;
    }>(sql`
      SELECT
        request.id AS id,
        requester.id AS "requesterUserId",
        requester_profile.display_name AS "requesterDisplayName",
        requester_avatar.public_url AS "requesterAvatarUrl",
        requester_neighborhood.id AS "requesterNeighborhoodId",
        requester_neighborhood.name AS "requesterNeighborhoodName",
        requester_neighborhood.zone AS "requesterNeighborhoodZone",
        recipient.id AS "recipientUserId",
        recipient_profile.display_name AS "recipientDisplayName",
        recipient_avatar.public_url AS "recipientAvatarUrl",
        recipient_neighborhood.id AS "recipientNeighborhoodId",
        recipient_neighborhood.name AS "recipientNeighborhoodName",
        recipient_neighborhood.zone AS "recipientNeighborhoodZone",
        request.intro_note AS "introNote",
        request.source_activity_id AS "sourceActivityId",
        request.source_community_id AS "sourceCommunityId",
        CASE WHEN source_activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')
          AND source_activity.deleted_at IS NULL AND source_activity.moderation_paused = FALSE
          THEN source_activity.title ELSE NULL END AS "sourceActivityTitle",
        source_community.name AS "sourceCommunityName",
        request.created_at AS "createdAt"
      FROM connection_requests AS request
      INNER JOIN users AS requester ON requester.id = request.requester_id
        AND requester.status = 'ACTIVE' AND requester.deleted_at IS NULL
      INNER JOIN user_profiles AS requester_profile ON requester_profile.user_id = requester.id
      LEFT JOIN media_assets AS requester_avatar ON requester_avatar.id = requester_profile.avatar_asset_id
        AND requester_avatar.status = 'ACTIVE' AND requester_avatar.purpose = 'AVATAR'
      LEFT JOIN neighborhoods AS requester_neighborhood ON requester_neighborhood.id = requester_profile.neighborhood_id
      INNER JOIN users AS recipient ON recipient.id = request.recipient_id
        AND recipient.status = 'ACTIVE' AND recipient.deleted_at IS NULL
      INNER JOIN user_profiles AS recipient_profile ON recipient_profile.user_id = recipient.id
      LEFT JOIN media_assets AS recipient_avatar ON recipient_avatar.id = recipient_profile.avatar_asset_id
        AND recipient_avatar.status = 'ACTIVE' AND recipient_avatar.purpose = 'AVATAR'
      LEFT JOIN neighborhoods AS recipient_neighborhood ON recipient_neighborhood.id = recipient_profile.neighborhood_id
      LEFT JOIN activities AS source_activity ON source_activity.id = request.source_activity_id
      LEFT JOIN communities AS source_community ON source_community.id = request.source_community_id
        AND source_community.status = 'ACTIVE' AND source_community.deleted_at IS NULL
      WHERE request.status = 'PENDING'
        AND ${directionFilter}
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = request.requester_id AND block.blocked_id = request.recipient_id)
             OR (block.blocker_id = request.recipient_id AND block.blocked_id = request.requester_id)
        )
        ${cursorFilter}
      ORDER BY request.created_at DESC, request.id DESC
      LIMIT ${query.limit + 1}
    `);

    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const items = rows.map((row) => ({
      requestId: row.id,
      requester: this.profileSummary(
        row.requesterUserId,
        row.requesterDisplayName,
        row.requesterAvatarUrl,
        row.requesterNeighborhoodId,
        row.requesterNeighborhoodName,
        row.requesterNeighborhoodZone,
      ),
      recipient: this.profileSummary(
        row.recipientUserId,
        row.recipientDisplayName,
        row.recipientAvatarUrl,
        row.recipientNeighborhoodId,
        row.recipientNeighborhoodName,
        row.recipientNeighborhoodZone,
      ),
      introNote: row.introNote,
      sourceActivityId: row.sourceActivityId,
      sourceCommunityId: row.sourceCommunityId,
      contextCaption: row.sourceActivityTitle
        ? `Met at ${row.sourceActivityTitle}`
        : row.sourceCommunityName
          ? `Met in ${row.sourceCommunityName}`
          : null,
      createdAt: iso(row.createdAt),
    }));
    const lastRow = rows.at(-1);
    const nextCursor =
      hasMore && lastRow
        ? encodeConnectionCursor({
            v: 1,
            kind: 'requests',
            id: lastRow.id,
            createdAt: iso(lastRow.createdAt),
          })
        : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async withdrawRequest(viewerId: string, requestId: string) {
    return this.database.db.transaction(async (tx) => {
      const [request] = await tx
        .select({ requesterId: connectionRequests.requesterId, status: connectionRequests.status })
        .from(connectionRequests)
        .where(eq(connectionRequests.id, requestId))
        .for('update')
        .limit(1);
      if (!request) throw requestNotFound();
      if (request.requesterId !== viewerId) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Only the requester can withdraw this request.',
        );
      }
      if (request.status !== 'PENDING') {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          'This connection request is no longer pending.',
        );
      }
      await tx
        .update(connectionRequests)
        .set({ status: 'WITHDRAWN', respondedAt: new Date() })
        .where(eq(connectionRequests.id, requestId));
      return { withdrawn: true as const };
    });
  }

  async acceptRequest(viewerId: string, requestId: string) {
    const accepted = await this.database.db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(connectionRequests)
        .where(eq(connectionRequests.id, requestId))
        .for('update')
        .limit(1);
      if (!request) throw requestNotFound();
      if (request.recipientId !== viewerId) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Only the recipient can accept this request.',
        );
      }
      if (request.status !== 'PENDING') {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          'This connection request is no longer pending.',
        );
      }
      const blockResult = await tx.execute<{ blocked: boolean }>(sql`
        SELECT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = ${request.requesterId}::uuid)
             OR (block.blocker_id = ${request.requesterId}::uuid AND block.blocked_id = ${viewerId}::uuid)
        ) AS blocked
      `);
      if (blockResult.rows[0]?.blocked) throw blockedUser();

      const [userAId, userBId] = canonicalPair(request.requesterId, request.recipientId);
      await tx
        .insert(userConnections)
        .values({ userAId, userBId, sourceActivityId: request.sourceActivityId })
        .onConflictDoNothing();
      await tx
        .update(connectionRequests)
        .set({ status: 'ACCEPTED', respondedAt: new Date() })
        .where(and(eq(connectionRequests.id, requestId), eq(connectionRequests.status, 'PENDING')));

      return { requestId, userAId, userBId, acceptedByUserId: viewerId };
    });

    const event: ConnectionAcceptedEvent = accepted;
    try {
      this.events.emit('connection.accepted', event);
    } catch (error) {
      this.logger.warn({ err: error, requestId }, 'Connection accepted event listener failed');
    }
    return { connected: true as const, userAId: accepted.userAId, userBId: accepted.userBId };
  }

  async declineRequest(viewerId: string, requestId: string) {
    return this.database.db.transaction(async (tx) => {
      const [request] = await tx
        .select({ recipientId: connectionRequests.recipientId, status: connectionRequests.status })
        .from(connectionRequests)
        .where(eq(connectionRequests.id, requestId))
        .for('update')
        .limit(1);
      if (!request) throw requestNotFound();
      if (request.recipientId !== viewerId) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Only the recipient can respond to this request.',
        );
      }
      if (request.status !== 'PENDING') {
        throw new DomainException(
          ERROR_CODES.CONFLICT,
          'This connection request is no longer pending.',
        );
      }
      await tx
        .update(connectionRequests)
        .set({
          status: 'DECLINED',
          cooldownUntil: sql`NOW() + INTERVAL '30 days'`,
          respondedAt: sql`NOW()`,
        })
        .where(eq(connectionRequests.id, requestId));
      // A decline is intentionally silent: no event or notification is emitted to the requester.
      return { declined: true as const };
    });
  }

  async getConnections(viewerId: string, query: ConnectionsQuery) {
    const cursor = query.cursor ? decodeConnectionCursor(query.cursor, 'connections') : undefined;
    const nameFilter = query.q
      ? sql`AND POSITION(LOWER(${query.q}) IN LOWER(profile.display_name)) > 0`
      : sql``;
    const cursorFilter =
      cursor?.kind === 'connections'
        ? sql`AND (LOWER(profile.display_name), peer.user_id) > (${cursor.displayName.toLowerCase()}, ${cursor.id}::uuid)`
        : sql``;

    const result = await this.database.db.execute<{
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      neighborhoodId: string | null;
      neighborhoodName: string | null;
      neighborhoodZone: string | null;
      mutualPlansCount: number;
      latestSharedPlanTitle: string | null;
    }>(sql`
      SELECT
        peer.user_id AS "userId",
        profile.display_name AS "displayName",
        avatar.public_url AS "avatarUrl",
        neighborhood.id AS "neighborhoodId",
        neighborhood.name AS "neighborhoodName",
        neighborhood.zone AS "neighborhoodZone",
        COALESCE(shared.mutual_count, 0)::integer AS "mutualPlansCount",
        shared.latest_title AS "latestSharedPlanTitle"
      FROM (
        SELECT CASE WHEN connection.user_a_id = ${viewerId}::uuid
          THEN connection.user_b_id ELSE connection.user_a_id END AS user_id
        FROM user_connections AS connection
        WHERE connection.user_a_id = ${viewerId}::uuid OR connection.user_b_id = ${viewerId}::uuid
      ) AS peer
      INNER JOIN users AS account ON account.id = peer.user_id
        AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
      INNER JOIN user_profiles AS profile ON profile.user_id = account.id
      LEFT JOIN media_assets AS avatar ON avatar.id = profile.avatar_asset_id
        AND avatar.status = 'ACTIVE' AND avatar.purpose = 'AVATAR'
      LEFT JOIN neighborhoods AS neighborhood ON neighborhood.id = profile.neighborhood_id
      LEFT JOIN LATERAL (
        SELECT
          COUNT(DISTINCT activity.id)::integer AS mutual_count,
          (ARRAY_AGG(activity.title ORDER BY activity.start_time DESC, activity.id DESC))[1] AS latest_title
        FROM activities AS activity
        INNER JOIN activity_participants AS viewer_participant
          ON viewer_participant.activity_id = activity.id
          AND viewer_participant.user_id = ${viewerId}::uuid
          AND viewer_participant.status = 'CONFIRMED'
        INNER JOIN activity_participants AS peer_participant
          ON peer_participant.activity_id = activity.id
          AND peer_participant.user_id = peer.user_id
          AND peer_participant.status = 'CONFIRMED'
        WHERE activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')
          AND activity.deleted_at IS NULL
          AND activity.moderation_paused = FALSE
      ) AS shared ON TRUE
      WHERE NOT EXISTS (
        SELECT 1 FROM user_blocks AS block
        WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = peer.user_id)
           OR (block.blocker_id = peer.user_id AND block.blocked_id = ${viewerId}::uuid)
      )
        ${nameFilter}
        ${cursorFilter}
      ORDER BY LOWER(profile.display_name), peer.user_id
      LIMIT ${query.limit + 1}
    `);

    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const items = rows.map((row) => ({
      ...this.profileSummary(
        row.userId,
        row.displayName,
        row.avatarUrl,
        row.neighborhoodId,
        row.neighborhoodName,
        row.neighborhoodZone,
      ),
      mutualPlansCount: Number(row.mutualPlansCount),
      latestSharedPlanTitle: row.latestSharedPlanTitle,
    }));
    const lastRow = rows.at(-1);
    const nextCursor =
      hasMore && lastRow
        ? encodeConnectionCursor({
            v: 1,
            kind: 'connections',
            id: lastRow.userId,
            displayName: lastRow.displayName.toLowerCase(),
          })
        : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async removeConnection(viewerId: string, connectionUserId: string) {
    if (viewerId === connectionUserId) {
      throw new DomainException(
        ERROR_CODES.BAD_REQUEST,
        'You cannot remove a connection to yourself.',
      );
    }
    const [userAId, userBId] = canonicalPair(viewerId, connectionUserId);
    const directPairKey = `${userAId}:${userBId}`;

    return this.database.db.transaction(async (tx) => {
      const [connection] = await tx
        .delete(userConnections)
        .where(and(eq(userConnections.userAId, userAId), eq(userConnections.userBId, userBId)))
        .returning({ userAId: userConnections.userAId });
      if (!connection) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This connection is unavailable.');
      }
      await tx
        .update(conversations)
        .set({ status: 'LOCKED', updatedAt: new Date() })
        .where(
          and(eq(conversations.type, 'DIRECT'), eq(conversations.directPairKey, directPairKey)),
        );
      return { removed: true as const };
    });
  }

  private async isBlocked(viewerId: string, targetId: string): Promise<boolean> {
    const [block] = await this.database.db
      .select({ blockerId: userBlocks.blockerId })
      .from(userBlocks)
      .where(
        or(
          and(eq(userBlocks.blockerId, viewerId), eq(userBlocks.blockedId, targetId)),
          and(eq(userBlocks.blockerId, targetId), eq(userBlocks.blockedId, viewerId)),
        ),
      )
      .limit(1);
    return Boolean(block);
  }

  private profileSummary(
    userId: string,
    displayName: string,
    avatarUrl: string | null,
    neighborhoodId: string | null,
    neighborhoodName: string | null,
    neighborhoodZone: string | null,
  ) {
    return {
      userId,
      displayName,
      avatarUrl,
      neighborhood:
        neighborhoodId && neighborhoodName && neighborhoodZone
          ? { id: neighborhoodId, name: neighborhoodName, zone: neighborhoodZone }
          : null,
    };
  }
}
