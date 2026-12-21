import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERROR_CODES, type SharedMediaItemDto } from '@extroly/contracts';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { apiPage } from '../../common/pagination/api-page';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  conversationMembers,
  conversations,
  mediaAssets,
  messages,
  userConnections,
  userProfiles,
} from '../../infrastructure/database/schema';
import { ConversationAuthService } from './conversation-auth.service';
import {
  decodeConversationCursor,
  decodeMessagesCursor,
  encodeConversationCursor,
  encodeMessagesCursor,
} from './messaging-cursor';
import type { ConversationsQuery } from './dto/conversations-query.dto';
import type { MessagesQuery } from './dto/messages-query.dto';
import type { ReadConversationInput } from './dto/read-conversation.dto';
import type {
  MessageBroadcastRecipient,
  MessagePersistedEvent,
  PersistedMessageView,
} from './messaging-events';

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function canonicalPair(first: string, second: string): [string, string] {
  return first.toLowerCase() < second.toLowerCase() ? [first, second] : [second, first];
}

function notFound(): DomainException {
  return new DomainException(ERROR_CODES.NOT_FOUND, 'This conversation is unavailable.');
}

function notMember(): DomainException {
  return new DomainException(
    ERROR_CODES.NOT_MEMBER,
    'You are not an active member of this conversation.',
  );
}

function blocked(): DomainException {
  return new DomainException(ERROR_CODES.BLOCKED_USER, 'This conversation is unavailable.');
}

function chatArchived(): DomainException {
  return new DomainException(ERROR_CODES.CHAT_ARCHIVED, 'This conversation is read-only.');
}

function plainText(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .split('')
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join('')
    .trim();
}

function previewText(value: string): string {
  return [...value].slice(0, 120).join('');
}

interface MessageDbRow {
  [key: string]: unknown;
  id: string;
  kind: 'TEXT' | 'SYSTEM' | 'ANNOUNCEMENT';
  systemEventType: string | null;
  body: string | null;
  attachmentAssetId: string | null;
  attachmentUrl: string | null;
  attachmentMime: string | null;
  createdAt: Date | string;
  senderUserId: string | null;
  senderDisplayName: string | null;
  senderAvatarUrl: string | null;
  isHiddenBlockedUser: boolean;
  cursorCreatedAt: string;
}

@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly authorization: ConversationAuthService,
    private readonly events: EventEmitter2,
  ) {}

  assertRoomAccess(userId: string, conversationId: string) {
    return this.authorization.assertCanReadMessages(userId, conversationId);
  }

  async assertCanSend(userId: string, conversationId: string) {
    return this.authorization.assertCanWrite(userId, conversationId);
  }

  async getMessageBroadcastRecipients(
    conversationId: string,
    senderId: string,
  ): Promise<MessageBroadcastRecipient[]> {
    const result = await this.database.db.execute<MessageBroadcastRecipient>(sql`
      SELECT
        member.user_id AS "userId",
        CASE WHEN member.user_id <> ${senderId}::uuid AND EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = member.user_id AND block.blocked_id = ${senderId}::uuid)
             OR (block.blocker_id = ${senderId}::uuid AND block.blocked_id = member.user_id)
        ) THEN TRUE ELSE FALSE END AS "isHiddenBlockedUser"
      FROM conversation_members AS member
      WHERE member.conversation_id = ${conversationId}::uuid
        AND member.membership_status = 'ACTIVE'
    `);
    return result.rows;
  }

  async getMemberDisplayName(userId: string): Promise<string> {
    const [profile] = await this.database.db
      .select({ displayName: userProfiles.displayName })
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);
    return profile?.displayName ?? 'Member';
  }

  async createDirect(viewerId: string, targetUserId: string) {
    if (viewerId === targetUserId) {
      throw new DomainException(ERROR_CODES.BAD_REQUEST, 'You cannot message your own account.');
    }
    const [userAId, userBId] = canonicalPair(viewerId, targetUserId);
    const directPairKey = `${userAId}:${userBId}`;

    return this.database.db.transaction(async (tx) => {
      const blockResult = await tx.execute<{ blocked: boolean }>(sql`
        SELECT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = ${targetUserId}::uuid)
             OR (block.blocker_id = ${targetUserId}::uuid AND block.blocked_id = ${viewerId}::uuid)
        ) AS blocked
      `);
      if (blockResult.rows[0]?.blocked) throw blocked();

      const [connection] = await tx
        .select({ userAId: userConnections.userAId })
        .from(userConnections)
        .where(and(eq(userConnections.userAId, userAId), eq(userConnections.userBId, userBId)))
        .limit(1);
      if (!connection) {
        throw new DomainException(
          ERROR_CODES.NOT_CONNECTED,
          'A direct chat requires an accepted connection.',
        );
      }

      const [inserted] = await tx
        .insert(conversations)
        .values({ type: 'DIRECT', directPairKey, status: 'ACTIVE' })
        .onConflictDoNothing()
        .returning({ id: conversations.id });
      const [conversation] = inserted
        ? await tx
            .select({ id: conversations.id })
            .from(conversations)
            .where(eq(conversations.id, inserted.id))
            .limit(1)
        : await tx
            .select({ id: conversations.id })
            .from(conversations)
            .where(eq(conversations.directPairKey, directPairKey))
            .for('update')
            .limit(1);
      if (!conversation) throw new Error('Direct conversation insert returned no row.');

      await tx
        .update(conversations)
        .set({ status: 'ACTIVE', updatedAt: new Date() })
        .where(eq(conversations.id, conversation.id));
      await tx
        .insert(conversationMembers)
        .values([
          {
            conversationId: conversation.id,
            userId: userAId,
            role: 'MEMBER',
            membershipStatus: 'ACTIVE',
          },
          {
            conversationId: conversation.id,
            userId: userBId,
            role: 'MEMBER',
            membershipStatus: 'ACTIVE',
          },
        ])
        .onConflictDoUpdate({
          target: [conversationMembers.conversationId, conversationMembers.userId],
          set: { membershipStatus: 'ACTIVE', leftAt: null },
        });

      return {
        conversationId: conversation.id,
        type: 'DIRECT' as const,
        status: 'ACTIVE' as const,
      };
    });
  }

  async getConversations(viewerId: string, query: ConversationsQuery, conversationId?: string) {
    const cursor = query.cursor ? decodeConversationCursor(query.cursor) : undefined;
    const filter =
      query.filter === 'activity_group'
        ? sql`AND conversation.type = 'ACTIVITY_GROUP'`
        : query.filter === 'community'
          ? sql`AND conversation.type = 'COMMUNITY'`
          : query.filter === 'direct'
            ? sql`AND conversation.type = 'DIRECT'`
            : sql``;
    const search = query.q
      ? sql`AND (
          (conversation.type = 'DIRECT' AND POSITION(LOWER(${query.q}) IN LOWER(peer_profile.display_name)) > 0)
          OR (conversation.type = 'ACTIVITY_GROUP' AND POSITION(LOWER(${query.q}) IN LOWER(activity.title)) > 0)
          OR (conversation.type = 'COMMUNITY' AND POSITION(LOWER(${query.q}) IN LOWER(community.name)) > 0)
        )`
      : sql``;
    const cursorFilter = cursor
      ? sql`AND (COALESCE(conversation.last_message_at, conversation.created_at), conversation.id)
          < (${cursor.sortAt}::timestamptz, ${cursor.id}::uuid)`
      : sql``;
    const idFilter = conversationId ? sql`AND conversation.id = ${conversationId}::uuid` : sql``;

    const result = await this.database.db.execute<{
      conversationId: string;
      type: 'ACTIVITY_GROUP' | 'DIRECT' | 'COMMUNITY';
      status: 'ACTIVE' | 'READ_ONLY' | 'ARCHIVED' | 'LOCKED';
      sortAtCursor: string;
      unreadCount: number;
      mutedUntil: Date | string | null;
      lastMessageId: string | null;
      lastMessageKind: 'TEXT' | 'SYSTEM' | 'ANNOUNCEMENT' | null;
      lastMessageSystemEventType: string | null;
      lastMessageBody: string | null;
      lastMessageCreatedAt: Date | string | null;
      lastMessageSenderId: string | null;
      lastMessageSenderName: string | null;
      lastMessageSenderAvatar: string | null;
      lastMessageHidden: boolean;
      activityId: string | null;
      activityTitle: string | null;
      activityDescription: string | null;
      activityVisibility: string | null;
      activityHostUserId: string | null;
      activityJoinedCount: number | null;
      activityMaxParticipants: number | null;
      activityStartTime: Date | string | null;
      activityVenueName: string | null;
      activityStatus: string | null;
      communityId: string | null;
      communitySlug: string | null;
      communityName: string | null;
      communityDescription: string | null;
      communityVisibility: string | null;
      communityMemberCount: number | null;
      communityMaxMembers: number | null;
      communityIsOpenForJoining: boolean | null;
      communityCoverUrl: string | null;
      peerUserId: string | null;
      peerDisplayName: string | null;
      peerAvatarUrl: string | null;
      peerNeighborhoodId: string | null;
      peerNeighborhoodName: string | null;
      peerNeighborhoodZone: string | null;
    }>(sql`
      SELECT
        conversation.id AS "conversationId",
        conversation.type AS "type",
        conversation.status AS "status",
        to_char(
          COALESCE(conversation.last_message_at, conversation.created_at) AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
        ) AS "sortAtCursor",
        member.unread_count AS "unreadCount",
        member.muted_until AS "mutedUntil",
        last_message.id AS "lastMessageId",
        last_message.kind AS "lastMessageKind",
        last_message.system_event_type AS "lastMessageSystemEventType",
        CASE WHEN (
          conversation.type = 'ACTIVITY_GROUP'
          AND last_message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = last_message.sender_id)
               OR (block.blocker_id = last_message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE last_message.body END AS "lastMessageBody",
        last_message.created_at AS "lastMessageCreatedAt",
        CASE WHEN (
          conversation.type = 'ACTIVITY_GROUP'
          AND last_message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = last_message.sender_id)
               OR (block.blocker_id = last_message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE last_message.sender_id END AS "lastMessageSenderId",
        CASE WHEN (
          conversation.type = 'ACTIVITY_GROUP'
          AND last_message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = last_message.sender_id)
               OR (block.blocker_id = last_message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE last_sender_profile.display_name END AS "lastMessageSenderName",
        CASE WHEN (
          conversation.type = 'ACTIVITY_GROUP'
          AND last_message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = last_message.sender_id)
               OR (block.blocker_id = last_message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE last_sender_avatar.public_url END AS "lastMessageSenderAvatar",
        CASE WHEN (
          conversation.type = 'ACTIVITY_GROUP'
          AND last_message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = last_message.sender_id)
               OR (block.blocker_id = last_message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN TRUE ELSE FALSE END AS "lastMessageHidden",
        activity.id AS "activityId",
        activity.title AS "activityTitle",
        activity.description AS "activityDescription",
        activity.visibility AS "activityVisibility",
        activity.host_user_id AS "activityHostUserId",
        activity.joined_count AS "activityJoinedCount",
        activity.max_participants AS "activityMaxParticipants",
        activity.start_time AS "activityStartTime",
        activity.venue_name AS "activityVenueName",
        activity.status AS "activityStatus",
        community.id AS "communityId",
        community.slug AS "communitySlug",
        community.name AS "communityName",
        community.description AS "communityDescription",
        community.visibility AS "communityVisibility",
        community.member_count AS "communityMemberCount",
        community.max_members AS "communityMaxMembers",
        community.is_open_for_joining AS "communityIsOpenForJoining",
        community_cover.public_url AS "communityCoverUrl",
        peer_member.user_id AS "peerUserId",
        peer_profile.display_name AS "peerDisplayName",
        peer_avatar.public_url AS "peerAvatarUrl",
        peer_neighborhood.id AS "peerNeighborhoodId",
        peer_neighborhood.name AS "peerNeighborhoodName",
        peer_neighborhood.zone AS "peerNeighborhoodZone"
      FROM conversations AS conversation
      INNER JOIN conversation_members AS member ON member.conversation_id = conversation.id
        AND member.user_id = ${viewerId}::uuid AND member.membership_status = 'ACTIVE'
      LEFT JOIN activities AS activity ON activity.id = conversation.activity_id
      LEFT JOIN communities AS community ON community.id = conversation.community_id
      LEFT JOIN media_assets AS community_cover ON community_cover.id = community.cover_asset_id
        AND community_cover.status = 'ACTIVE' AND community_cover.purpose = 'COMMUNITY_COVER'
      LEFT JOIN messages AS last_message ON last_message.id = conversation.last_message_id
        AND last_message.deleted_at IS NULL
      LEFT JOIN user_profiles AS last_sender_profile ON last_sender_profile.user_id = last_message.sender_id
      LEFT JOIN media_assets AS last_sender_avatar ON last_sender_avatar.id = last_sender_profile.avatar_asset_id
        AND last_sender_avatar.status = 'ACTIVE' AND last_sender_avatar.purpose = 'AVATAR'
      LEFT JOIN LATERAL (
        SELECT peer.user_id
        FROM conversation_members AS peer
        WHERE peer.conversation_id = conversation.id
          AND peer.user_id <> ${viewerId}::uuid
          AND peer.membership_status = 'ACTIVE'
        LIMIT 1
      ) AS peer_member ON conversation.type = 'DIRECT'
      LEFT JOIN user_profiles AS peer_profile ON peer_profile.user_id = peer_member.user_id
      LEFT JOIN media_assets AS peer_avatar ON peer_avatar.id = peer_profile.avatar_asset_id
        AND peer_avatar.status = 'ACTIVE' AND peer_avatar.purpose = 'AVATAR'
      LEFT JOIN neighborhoods AS peer_neighborhood ON peer_neighborhood.id = peer_profile.neighborhood_id
      WHERE TRUE
        ${filter}
        ${search}
        ${cursorFilter}
        ${idFilter}
        AND (
          conversation.type <> 'DIRECT'
          OR NOT EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = peer_member.user_id)
               OR (block.blocker_id = peer_member.user_id AND block.blocked_id = ${viewerId}::uuid)
          )
        )
      ORDER BY COALESCE(conversation.last_message_at, conversation.created_at) DESC, conversation.id DESC
      LIMIT ${query.limit + 1}
    `);

    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const items = rows.map((row) => ({
      conversationId: row.conversationId,
      type: row.type,
      status: row.status,
      unreadCount: Number(row.unreadCount),
      isMuted: row.mutedUntil !== null && new Date(row.mutedUntil).getTime() > Date.now(),
      mutedUntil: row.mutedUntil ? iso(row.mutedUntil) : null,
      lastMessage: row.lastMessageId
        ? {
            id: row.lastMessageId,
            kind: row.lastMessageKind,
            systemEventType: row.lastMessageSystemEventType,
            body: row.lastMessageBody,
            createdAt: row.lastMessageCreatedAt ? iso(row.lastMessageCreatedAt) : null,
            sender: row.lastMessageSenderId
              ? {
                  userId: row.lastMessageSenderId,
                  displayName: row.lastMessageSenderName,
                  avatarUrl: row.lastMessageSenderAvatar,
                }
              : null,
            isHiddenBlockedUser: row.lastMessageHidden,
          }
        : null,
      activityMeta:
        row.type === 'ACTIVITY_GROUP' && row.activityId
          ? {
              activityId: row.activityId,
              title: row.activityTitle,
              description: row.activityDescription,
              visibility: row.activityVisibility ?? 'PUBLIC',
              hostUserId: row.activityHostUserId,
              joinedCount: row.activityJoinedCount !== null ? Number(row.activityJoinedCount) : 0,
              maxParticipants:
                row.activityMaxParticipants !== null ? Number(row.activityMaxParticipants) : 0,
              startTime: row.activityStartTime ? iso(row.activityStartTime) : null,
              venueName: row.activityVenueName,
              status: row.activityStatus,
            }
          : null,
      communityMeta:
        row.type === 'COMMUNITY' && row.communityId
          ? {
              communityId: row.communityId,
              slug: row.communitySlug,
              name: row.communityName,
              description: row.communityDescription,
              visibility: row.communityVisibility ?? 'PUBLIC',
              memberCount:
                row.communityMemberCount !== null ? Number(row.communityMemberCount) : 0,
              maxMembers: row.communityMaxMembers !== null ? Number(row.communityMaxMembers) : null,
              isOpenForJoining: row.communityIsOpenForJoining ?? true,
              coverUrl: row.communityCoverUrl,
            }
          : null,
      peerUser:
        row.type === 'DIRECT' && row.peerUserId
          ? {
              userId: row.peerUserId,
              displayName: row.peerDisplayName,
              avatarUrl: row.peerAvatarUrl,
              neighborhood:
                row.peerNeighborhoodId && row.peerNeighborhoodName && row.peerNeighborhoodZone
                  ? {
                      id: row.peerNeighborhoodId,
                      name: row.peerNeighborhoodName,
                      zone: row.peerNeighborhoodZone,
                    }
                  : null,
            }
          : null,
    }));
    const lastRow = rows.at(-1);
    const nextCursor =
      hasMore && lastRow
        ? encodeConversationCursor({
            v: 1,
            kind: 'conversations',
            id: lastRow.conversationId,
            sortAt: lastRow.sortAtCursor,
          })
        : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async getConversation(viewerId: string, conversationId: string) {
    const result = await this.getConversations(
      viewerId,
      { filter: 'all', limit: 1 },
      conversationId,
    );
    const conversation = result.items[0];
    if (!conversation) throw notFound();
    return conversation;
  }

  async getMessages(viewerId: string, conversationId: string, query: MessagesQuery) {
    await this.authorization.assertCanReadMessages(viewerId, conversationId);
    const cursor = query.cursor ? decodeMessagesCursor(query.cursor) : undefined;
    const direction = cursor?.direction ?? (query.afterMessageId ? 'after' : 'before');
    let boundary: { id: string; createdAt: string } | undefined;

    if (query.afterMessageId) {
      const [message] = await this.database.db
        .select({
          id: messages.id,
          createdAt: sql<string>`to_char(${messages.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        })
        .from(messages)
        .where(
          and(
            eq(messages.id, query.afterMessageId),
            eq(messages.conversationId, conversationId),
            sql`${messages.deletedAt} IS NULL`,
          ),
        )
        .limit(1);
      if (!message) throw notFound();
      boundary = message;
    } else if (cursor) {
      boundary = { id: cursor.id, createdAt: cursor.createdAt };
    }

    const boundaryFilter = boundary
      ? direction === 'after'
        ? sql`AND (message.created_at, message.id) > (${boundary.createdAt}::timestamptz, ${boundary.id}::uuid)`
        : sql`AND (message.created_at, message.id) < (${boundary.createdAt}::timestamptz, ${boundary.id}::uuid)`
      : sql``;
    const order = direction === 'after' ? sql`ASC` : sql`DESC`;
    const result = await this.database.db.execute<MessageDbRow>(sql`
      SELECT
        message.id AS id,
        message.kind AS kind,
        message.system_event_type AS "systemEventType",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.body END AS body,
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.attachment_asset_id END AS "attachmentAssetId",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.attachment_url END AS "attachmentUrl",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.attachment_mime END AS "attachmentMime",
        message.created_at AS "createdAt",
        to_char(message.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "cursorCreatedAt",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.sender_id END AS "senderUserId",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE sender_profile.display_name END AS "senderDisplayName",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE sender_avatar.public_url END AS "senderAvatarUrl",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN TRUE ELSE FALSE END AS "isHiddenBlockedUser"
      FROM messages AS message
      LEFT JOIN user_profiles AS sender_profile ON sender_profile.user_id = message.sender_id
      LEFT JOIN media_assets AS sender_avatar ON sender_avatar.id = sender_profile.avatar_asset_id
        AND sender_avatar.status = 'ACTIVE' AND sender_avatar.purpose = 'AVATAR'
      WHERE message.conversation_id = ${conversationId}::uuid
        AND message.deleted_at IS NULL
        ${boundaryFilter}
      ORDER BY message.created_at ${order}, message.id ${order}
      LIMIT ${query.limit + 1}
    `);

    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const orderedRows = direction === 'before' ? rows.reverse() : rows;
    const items = orderedRows.map((row) => this.mapMessage(row));
    const lastInQueryOrder = rows.at(-1);
    const nextCursor =
      hasMore && lastInQueryOrder
        ? encodeMessagesCursor({
            v: 1,
            kind: 'messages',
            direction,
            id: lastInQueryOrder.id,
            createdAt: lastInQueryOrder.cursorCreatedAt,
          })
        : null;
    return apiPage(items, nextCursor, hasMore);
  }

  async persistAnnouncement(conversationId: string, senderId: string, rawBody: string) {
    const body = plainText(rawBody);
    if (body.length < 2 || [...body].length > 600) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Announcement must contain 2–600 characters.',
      );
    }

    const persisted = await this.database.db.transaction(async (tx) => {
      const convRes = await tx.execute<{
        id: string;
        type: 'ACTIVITY_GROUP' | 'DIRECT' | 'COMMUNITY';
        status: string;
        activityHostUserId: string | null;
        communityRole: string | null;
        convRole: string | null;
        membershipStatus: string | null;
      }>(sql`
        SELECT c.id,
               c.type,
               c.status,
               a.host_user_id AS "activityHostUserId",
               cm_comm.role AS "communityRole",
               cm.role AS "convRole",
               cm.membership_status AS "membershipStatus"
        FROM conversations c
        INNER JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ${senderId}::uuid
        LEFT JOIN activities a ON a.id = c.activity_id
        LEFT JOIN community_members cm_comm ON cm_comm.community_id = c.community_id AND cm_comm.user_id = ${senderId}::uuid
        WHERE c.id = ${conversationId}::uuid
        FOR UPDATE OF c
      `);
      const conv = convRes.rows[0];
      if (!conv) throw notFound();
      if (conv.membershipStatus !== 'ACTIVE') throw notMember();
      if (conv.status !== 'ACTIVE') throw chatArchived();

      const isAdmin =
        conv.type === 'ACTIVITY_GROUP'
          ? conv.convRole === 'HOST' || conv.activityHostUserId === senderId
          : conv.type === 'COMMUNITY'
            ? conv.convRole === 'HOST' ||
              conv.communityRole === 'ADMIN' ||
              conv.communityRole === 'MODERATOR'
            : false;
      if (!isAdmin) {
        throw new DomainException(
          ERROR_CODES.FORBIDDEN,
          'Only group admins can post announcements.',
        );
      }

      const [inserted] = await tx
        .insert(messages)
        .values({
          conversationId,
          senderId,
          body,
          kind: 'ANNOUNCEMENT',
        })
        .returning({ id: messages.id, createdAt: messages.createdAt });
      if (!inserted) {
        throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not post announcement.');
      }
      const preview = previewText(`Announcement: ${body}`);
      await tx
        .update(conversations)
        .set({
          lastMessageId: inserted.id,
          lastMessageAt: inserted.createdAt,
          lastMessagePreview: preview,
          updatedAt: new Date(),
        })
        .where(eq(conversations.id, conversationId));
      await tx.execute(sql`
        UPDATE conversation_members
        SET unread_count = unread_count + 1
        WHERE conversation_id = ${conversationId}::uuid
          AND user_id <> ${senderId}::uuid
          AND membership_status = 'ACTIVE'
      `);
      await tx
        .update(conversationMembers)
        .set({ unreadCount: 0, lastReadMessageId: inserted.id, lastReadAt: inserted.createdAt })
        .where(
          and(
            eq(conversationMembers.conversationId, conversationId),
            eq(conversationMembers.userId, senderId),
          ),
        );
      return { messageId: inserted.id };
    });

    const message = await this.getMessageById(senderId, conversationId, persisted.messageId);
    try {
      const event: MessagePersistedEvent = { conversationId, clientMessageId: message.id, message };
      this.events.emit('message.persisted', event);
    } catch (error) {
      this.logger.warn({ err: error, conversationId }, 'Announcement event emit failed');
    }
    return message;
  }

  async persistTextMessage(
    conversationId: string,
    senderId: string,
    rawBody: string,
    clientMessageId: string,
    attachmentAssetId?: string,
  ) {
    const body = plainText(rawBody);
    if (body.length === 0 || [...body].length > 1000) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Message text must contain 1–1000 characters.',
      );
    }

    const persisted = await this.database.db.transaction(async (tx) => {
      const [conversation] = await tx
        .select({
          type: conversations.type,
          status: conversations.status,
          directPairKey: conversations.directPairKey,
        })
        .from(conversations)
        .where(eq(conversations.id, conversationId))
        .for('update')
        .limit(1);
      if (!conversation) throw notFound();
      const [member] = await tx
        .select({ membershipStatus: conversationMembers.membershipStatus })
        .from(conversationMembers)
        .where(
          and(
            eq(conversationMembers.conversationId, conversationId),
            eq(conversationMembers.userId, senderId),
          ),
        )
        .limit(1);
      if (member?.membershipStatus !== 'ACTIVE') throw notMember();
      if (conversation.status !== 'ACTIVE') throw chatArchived();

      if (conversation.type === 'DIRECT') {
        const peerId = this.peerIdFromPair(senderId, conversation.directPairKey);
        if (!peerId) throw blocked();
        const blockResult = await tx.execute<{ blocked: boolean }>(sql`
          SELECT EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${senderId}::uuid AND block.blocked_id = ${peerId}::uuid)
               OR (block.blocker_id = ${peerId}::uuid AND block.blocked_id = ${senderId}::uuid)
          ) AS blocked
        `);
        if (blockResult.rows[0]?.blocked) throw blocked();
        const [userAId, userBId] = canonicalPair(senderId, peerId);
        const [connection] = await tx
          .select({ userAId: userConnections.userAId })
          .from(userConnections)
          .where(and(eq(userConnections.userAId, userAId), eq(userConnections.userBId, userBId)))
          .limit(1);
        if (!connection) {
          throw new DomainException(
            ERROR_CODES.NOT_CONNECTED,
            'A direct chat requires an accepted connection.',
          );
        }
      }

      let resolvedAttachment: { id: string; publicUrl: string; mimeType: string } | null = null;
      if (attachmentAssetId) {
        const [asset] = await tx
          .select({
            id: mediaAssets.id,
            publicUrl: mediaAssets.publicUrl,
            mimeType: mediaAssets.mimeType,
          })
          .from(mediaAssets)
          .where(
            and(
              eq(mediaAssets.id, attachmentAssetId),
              eq(mediaAssets.ownerUserId, senderId),
              eq(mediaAssets.status, 'ACTIVE'),
              eq(mediaAssets.purpose, 'CHAT_MEDIA'),
            ),
          )
          .limit(1);
        if (!asset) {
          throw new DomainException(
            ERROR_CODES.VALIDATION_ERROR,
            'Image attachment must be an uploaded chat photo.',
          );
        }
        resolvedAttachment = asset;
      }

      const [inserted] = await tx
        .insert(messages)
        .values({
          conversationId,
          senderId,
          body,
          clientMessageId,
          kind: 'TEXT',
          attachmentAssetId: resolvedAttachment?.id ?? null,
          attachmentUrl: resolvedAttachment?.publicUrl ?? null,
          attachmentMime: resolvedAttachment?.mimeType ?? null,
        })
        .onConflictDoNothing()
        .returning({ id: messages.id, createdAt: messages.createdAt });
      if (!inserted) {
        const [existing] = await tx
          .select({ id: messages.id })
          .from(messages)
          .where(
            and(
              eq(messages.conversationId, conversationId),
              eq(messages.senderId, senderId),
              eq(messages.clientMessageId, clientMessageId),
            ),
          )
          .limit(1);
        if (!existing)
          throw new Error('Idempotent message retry could not find the stored message.');
        return { messageId: existing.id, inserted: false };
      }

      await tx
        .update(conversations)
        .set({
          lastMessageId: inserted.id,
          lastMessageAt: inserted.createdAt,
          lastMessagePreview: previewText(body),
          updatedAt: new Date(),
        })
        .where(eq(conversations.id, conversationId));
      await tx.execute(sql`
        UPDATE conversation_members
        SET unread_count = unread_count + 1
        WHERE conversation_id = ${conversationId}::uuid
          AND user_id <> ${senderId}::uuid
          AND membership_status = 'ACTIVE'
      `);
      await tx
        .update(conversationMembers)
        .set({ unreadCount: 0, lastReadMessageId: inserted.id, lastReadAt: inserted.createdAt })
        .where(
          and(
            eq(conversationMembers.conversationId, conversationId),
            eq(conversationMembers.userId, senderId),
          ),
        );
      return { messageId: inserted.id, inserted: true };
    });

    const message = await this.getMessageById(senderId, conversationId, persisted.messageId);
    if (persisted.inserted) {
      try {
        const event: MessagePersistedEvent = { conversationId, clientMessageId, message };
        this.events.emit('message.persisted', event);
      } catch (error) {
        this.logger.warn(
          { err: error, conversationId, messageId: persisted.messageId },
          'Message persisted event listener failed',
        );
      }
    }
    return { ...message, idempotent: !persisted.inserted };
  }

  async markRead(viewerId: string, conversationId: string, input: ReadConversationInput) {
    await this.authorization.assertCanUpdateMemberState(viewerId, conversationId);
    return this.database.db.transaction(async (tx) => {
      const [message] = await tx
        .select({ id: messages.id, createdAt: messages.createdAt })
        .from(messages)
        .where(
          and(
            eq(messages.id, input.lastReadMessageId),
            eq(messages.conversationId, conversationId),
            sql`${messages.deletedAt} IS NULL`,
          ),
        )
        .limit(1);
      if (!message) throw notFound();
      const readAt = new Date();
      const [member] = await tx
        .update(conversationMembers)
        .set({ unreadCount: 0, lastReadMessageId: message.id, lastReadAt: readAt })
        .where(
          and(
            eq(conversationMembers.conversationId, conversationId),
            eq(conversationMembers.userId, viewerId),
            eq(conversationMembers.membershipStatus, 'ACTIVE'),
          ),
        )
        .returning({ unreadCount: conversationMembers.unreadCount });
      if (!member) throw notMember();
      return { unreadCount: 0 as const, lastReadAt: readAt.toISOString() };
    });
  }

  async getMembers(viewerId: string, conversationId: string) {
    await this.authorization.assertCanReadMessages(viewerId, conversationId);
    const result = await this.database.db.execute<{
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      role: string;
      joinedAt: Date | string;
    }>(sql`
      SELECT
        member.user_id AS "userId",
        profile.display_name AS "displayName",
        avatar.public_url AS "avatarUrl",
        member.role AS role,
        member.joined_at AS "joinedAt"
      FROM conversation_members AS member
      INNER JOIN user_profiles AS profile ON profile.user_id = member.user_id
      LEFT JOIN media_assets AS avatar ON avatar.id = profile.avatar_asset_id
        AND avatar.status = 'ACTIVE' AND avatar.purpose = 'AVATAR'
      WHERE member.conversation_id = ${conversationId}::uuid
        AND member.membership_status = 'ACTIVE'
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks AS block
          WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = member.user_id)
             OR (block.blocker_id = member.user_id AND block.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY CASE WHEN member.role = 'HOST' THEN 0 ELSE 1 END, profile.display_name ASC
    `);
    return {
      items: result.rows.map((row) => ({
        userId: row.userId,
        displayName: row.displayName,
        avatarUrl: row.avatarUrl,
        role: row.role,
        joinedAt: iso(row.joinedAt),
      })),
    };
  }

  async getSharedMedia(viewerId: string, conversationId: string): Promise<{
    photos: SharedMediaItemDto[];
    links: Array<{
      messageId: string;
      url: string;
      body: string;
      senderName: string | null;
      createdAt: string;
    }>;
  }> {
    await this.authorization.assertCanReadMessages(viewerId, conversationId);
    const mediaResult = await this.database.db.execute<{
      messageId: string;
      attachmentAssetId: string;
      attachmentUrl: string;
      attachmentMime: string | null;
      senderId: string | null;
      senderName: string | null;
      createdAt: Date | string;
    }>(sql`
      SELECT
        message.id AS "messageId",
        message.attachment_asset_id AS "attachmentAssetId",
        message.attachment_url AS "attachmentUrl",
        message.attachment_mime AS "attachmentMime",
        message.sender_id AS "senderId",
        profile.display_name AS "senderName",
        message.created_at AS "createdAt"
      FROM messages AS message
      LEFT JOIN user_profiles AS profile ON profile.user_id = message.sender_id
      WHERE message.conversation_id = ${conversationId}::uuid
        AND message.deleted_at IS NULL
        AND message.attachment_asset_id IS NOT NULL
        AND message.attachment_url IS NOT NULL
        AND (
          message.sender_id IS NULL
          OR NOT EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        )
      ORDER BY message.created_at DESC
      LIMIT 60
    `);

    const linkResult = await this.database.db.execute<{
      messageId: string;
      body: string;
      senderName: string | null;
      createdAt: Date | string;
    }>(sql`
      SELECT
        message.id AS "messageId",
        message.body AS body,
        profile.display_name AS "senderName",
        message.created_at AS "createdAt"
      FROM messages AS message
      LEFT JOIN user_profiles AS profile ON profile.user_id = message.sender_id
      WHERE message.conversation_id = ${conversationId}::uuid
        AND message.deleted_at IS NULL
        AND message.body ~* 'https?://'
        AND (
          message.sender_id IS NULL
          OR NOT EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        )
      ORDER BY message.created_at DESC
      LIMIT 40
    `);

    const links: Array<{
      messageId: string;
      url: string;
      body: string;
      senderName: string | null;
      createdAt: string;
    }> = [];
    for (const row of linkResult.rows) {
      const match = /https?:\/\/[^\s]+/i.exec(row.body);
      if (match?.[0]) {
        links.push({
          messageId: row.messageId,
          url: match[0],
          body: row.body,
          senderName: row.senderName,
          createdAt: iso(row.createdAt),
        });
      }
    }

    return {
      photos: mediaResult.rows.map((row) => ({
        messageId: row.messageId,
        attachmentAssetId: row.attachmentAssetId,
        attachmentUrl: row.attachmentUrl,
        attachmentMime: row.attachmentMime,
        senderId: row.senderId,
        senderName: row.senderName,
        createdAt: iso(row.createdAt),
      })),
      links,
    };
  }

  async mute(
    viewerId: string,
    conversationId: string,
    duration: '8H' | '1W' | 'FOREVER' | 'UNMUTE',
  ) {
    const mutedUntil =
      duration === '8H'
        ? sql`NOW() + INTERVAL '8 hours'`
        : duration === '1W'
          ? sql`NOW() + INTERVAL '1 week'`
          : duration === 'FOREVER'
            ? sql`TIMESTAMPTZ '9999-12-31 23:59:59+00'`
            : null;
    const result = await this.database.db.execute<{ mutedUntil: Date | string | null }>(sql`
      UPDATE conversation_members
      SET muted_until = ${mutedUntil}
      WHERE conversation_id = ${conversationId}::uuid
        AND user_id = ${viewerId}::uuid
        AND membership_status = 'ACTIVE'
      RETURNING muted_until AS "mutedUntil"
    `);
    const row = result.rows[0];
    if (!row) throw notMember();
    return { mutedUntil: row.mutedUntil ? iso(row.mutedUntil) : null };
  }

  private async getMessageById(viewerId: string, conversationId: string, messageId: string) {
    const result = await this.database.db.execute<MessageDbRow>(sql`
      SELECT
        message.id AS id,
        message.kind AS kind,
        message.system_event_type AS "systemEventType",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.body END AS body,
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.attachment_asset_id END AS "attachmentAssetId",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.attachment_url END AS "attachmentUrl",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.attachment_mime END AS "attachmentMime",
        message.created_at AS "createdAt",
        to_char(message.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "cursorCreatedAt",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE message.sender_id END AS "senderUserId",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE sender_profile.display_name END AS "senderDisplayName",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
                OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN NULL ELSE sender_avatar.public_url END AS "senderAvatarUrl",
        CASE WHEN (
          message.sender_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = ${viewerId}::uuid AND block.blocked_id = message.sender_id)
               OR (block.blocker_id = message.sender_id AND block.blocked_id = ${viewerId}::uuid)
          )
        ) THEN TRUE ELSE FALSE END AS "isHiddenBlockedUser"
      FROM messages AS message
      LEFT JOIN user_profiles AS sender_profile ON sender_profile.user_id = message.sender_id
      LEFT JOIN media_assets AS sender_avatar ON sender_avatar.id = sender_profile.avatar_asset_id
        AND sender_avatar.status = 'ACTIVE' AND sender_avatar.purpose = 'AVATAR'
      WHERE message.id = ${messageId}::uuid
        AND message.conversation_id = ${conversationId}::uuid
        AND message.deleted_at IS NULL
      LIMIT 1
    `);
    const row = result.rows[0];
    if (!row) throw notFound();
    return this.mapMessage(row);
  }

  private mapMessage(row: MessageDbRow): PersistedMessageView {
    return {
      id: row.id,
      kind: row.kind,
      systemEventType: row.systemEventType,
      body: row.body,
      attachmentAssetId: row.attachmentAssetId ?? null,
      attachmentUrl: row.attachmentUrl ?? null,
      attachmentMime: row.attachmentMime ?? null,
      createdAt: iso(row.createdAt),
      sender: row.senderUserId
        ? {
            userId: row.senderUserId,
            displayName: row.senderDisplayName,
            avatarUrl: row.senderAvatarUrl,
          }
        : null,
      isHiddenBlockedUser: row.isHiddenBlockedUser,
    };
  }

  private peerIdFromPair(userId: string, directPairKey: string | null): string | null {
    if (!directPairKey) return null;
    const [userAId, userBId] = directPairKey.split(':');
    if (userAId === userId) return userBId ?? null;
    if (userBId === userId) return userAId ?? null;
    return null;
  }
}
