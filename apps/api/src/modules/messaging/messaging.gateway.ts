import { Logger, UseGuards } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { OnEvent } from '@nestjs/event-emitter';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { RateLimiterService } from '../../infrastructure/redis/rate-limiter.service';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';
import type { ActivitySystemChatEvent } from '../activities/activity-events';
import {
  ConversationReadEventSchema,
  ConversationRoomSchema,
  SocketSendMessageSchema,
} from './dto/messaging-socket.dto';
import type { MessagePersistedEvent } from './messaging-events';
import { MessagingService } from './messaging.service';
import { WsJwtGuard } from './guards/ws-jwt.guard';
import type { Namespace, Socket } from 'socket.io';

const PRESENCE_TTL_SECONDS = 180;
const PRESENCE_REFRESH_MS = 60_000;

@WebSocketGateway({
  namespace: '/realtime',
  transports: ['websocket', 'polling'],
  pingInterval: 25_000,
  pingTimeout: 20_000,
})
@UseGuards(WsJwtGuard)
export class MessagingGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(MessagingGateway.name);

  @WebSocketServer()
  server!: Namespace;

  constructor(
    private readonly guard: WsJwtGuard,
    private readonly messaging: MessagingService,
    private readonly redis: RedisService,
    private readonly rateLimiter: RateLimiterService,
    private readonly events: EventEmitter2,
  ) {}

  afterInit(server: Namespace): void {
    server.use((socket, next) => {
      void this.guard
        .authenticate(socket)
        .then(() => next())
        .catch((error: unknown) => {
          const reason = error instanceof WsException ? 'Unauthorized' : 'Service unavailable';
          next(new Error(reason));
        });
    });
  }

  async handleConnection(client: Socket): Promise<void> {
    const userId = this.userId(client);
    if (!userId) {
      client.disconnect(true);
      return;
    }
    try {
      await client.join(this.userRoom(userId));
      await this.touchPresence(client, userId);
      const timer = setInterval(() => {
        void this.guard
          .authenticate(client)
          .then(() => this.touchPresence(client, userId))
          .catch((error: unknown) => {
            this.logger.warn(
              { err: error, userId },
              'Socket authentication or presence refresh failed',
            );
            client.disconnect(true);
          });
      }, PRESENCE_REFRESH_MS);
      timer.unref?.();
      (client.data as { presenceTimer?: NodeJS.Timeout }).presenceTimer = timer;
    } catch (error) {
      this.logger.warn({ err: error, userId }, 'Socket presence could not be initialized');
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const data = client.data as { userId?: string; presenceTimer?: NodeJS.Timeout };
    if (data.presenceTimer) clearInterval(data.presenceTimer);
    if (!data.userId) return;
    try {
      await this.redis.client.eval(
        `redis.call('SREM', KEYS[1], ARGV[1]);
         if redis.call('SCARD', KEYS[1]) == 0 then redis.call('DEL', KEYS[1]); end;
         return 1`,
        1,
        RedisKeys.wsUserSockets(data.userId),
        client.id,
      );
    } catch (error) {
      this.logger.warn({ err: error, userId: data.userId }, 'Socket presence cleanup failed');
    }
  }

  /** Disconnect every socket for an account across instances after suspension or a ban. */
  disconnectUser(userId: string): void {
    this.server.in(this.userRoom(userId)).disconnectSockets(true);
  }

  @SubscribeMessage('conversation:join')
  async joinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<{ event: string; data: unknown } | undefined> {
    const parsed = ConversationRoomSchema.safeParse(payload);
    if (!parsed.success) {
      client.emit('conversation:error', {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'A valid conversation ID is required.',
      });
      return;
    }
    const { conversationId } = parsed.data;
    try {
      const access = await this.messaging.assertRoomAccess(
        this.userIdOrThrow(client),
        conversationId,
      );
      await client.join(this.conversationRoom(conversationId));
      return {
        event: 'conversation:join:ack',
        data: { joined: true, conversationId, roomStatus: access.status },
      };
    } catch {
      client.emit('conversation:error', {
        code: 'FORBIDDEN_ROOM',
        conversationId,
        message: 'This conversation is unavailable.',
      });
    }
  }

  @SubscribeMessage('conversation:leave')
  async leaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<{ event: string; data: unknown } | undefined> {
    const parsed = ConversationRoomSchema.safeParse(payload);
    if (!parsed.success) {
      client.emit('conversation:error', {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'A valid conversation ID is required.',
      });
      return;
    }
    await client.leave(this.conversationRoom(parsed.data.conversationId));
    return {
      event: 'conversation:leave:ack',
      data: { left: true, conversationId: parsed.data.conversationId },
    };
  }

  @SubscribeMessage('message:send')
  async sendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    const parsed = SocketSendMessageSchema.safeParse(payload);
    const clientMessageId =
      typeof payload === 'object' &&
      payload !== null &&
      'clientMessageId' in payload &&
      typeof payload.clientMessageId === 'string'
        ? payload.clientMessageId
        : null;
    if (!parsed.success) {
      this.emitMessageError(
        client,
        clientMessageId,
        ERROR_CODES.VALIDATION_ERROR,
        'Message is invalid.',
      );
      return;
    }

    const { conversationId, body, clientMessageId: messageId, attachmentAssetId } = parsed.data;
    if (!client.rooms.has(this.conversationRoom(conversationId))) {
      this.emitMessageError(
        client,
        messageId,
        'FORBIDDEN_ROOM',
        'Join this conversation before sending.',
      );
      return;
    }
    const userId = this.userIdOrThrow(client);
    try {
      const decision = await this.rateLimiter.consume('ws_msg', userId, 15, 10_000);
      if (!decision.allowed) {
        this.emitMessageError(
          client,
          messageId,
          ERROR_CODES.RATE_LIMITED,
          'You are sending messages too quickly.',
        );
        return;
      }
      const message = await this.messaging.persistTextMessage(
        conversationId,
        userId,
        body,
        messageId,
        attachmentAssetId,
      );
      client.emit('message:ack', {
        clientMessageId: messageId,
        messageId: message.id,
        status: 'SENT',
        createdAt: message.createdAt,
        idempotent: message.idempotent,
      });
    } catch (error) {
      this.emitDomainMessageError(client, messageId, error);
    }
  }

  @SubscribeMessage('conversation:read')
  async markRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    const parsed = ConversationReadEventSchema.safeParse(payload);
    if (!parsed.success) {
      client.emit('conversation:error', {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'The read marker is invalid.',
      });
      return;
    }
    const { conversationId, lastReadMessageId } = parsed.data;
    try {
      const result = await this.messaging.markRead(this.userIdOrThrow(client), conversationId, {
        lastReadMessageId,
      });
      this.server.to(this.userRoom(this.userIdOrThrow(client))).emit('conversation:read', {
        conversationId,
        unreadCount: result.unreadCount,
        lastReadMessageId,
        lastReadAt: result.lastReadAt,
      });
    } catch {
      client.emit('conversation:error', {
        code: 'FORBIDDEN_ROOM',
        conversationId,
        message: 'This conversation is unavailable.',
      });
    }
  }

  @SubscribeMessage('typing:start')
  async typingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    await this.emitTyping(client, payload, true);
  }

  @SubscribeMessage('typing:stop')
  async typingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    await this.emitTyping(client, payload, false);
  }

  @OnEvent('message.persisted')
  async broadcastPersistedMessage(event: MessagePersistedEvent): Promise<void> {
    try {
      const senderId = event.message.sender?.userId;
      if (!senderId) return;
      const recipients = await this.messaging.getMessageBroadcastRecipients(
        event.conversationId,
        senderId,
      );
      for (const recipient of recipients) {
        const hidden = recipient.isHiddenBlockedUser;
        this.server.to(this.userRoom(recipient.userId)).emit('message:new', {
          id: event.message.id,
          conversationId: event.conversationId,
          kind: event.message.kind,
          sender: hidden
            ? null
            : event.message.sender
              ? {
                  id: event.message.sender.userId,
                  displayName: event.message.sender.displayName,
                  avatarUrl: event.message.sender.avatarUrl,
                }
              : null,
          body: hidden ? null : event.message.body,
          attachmentAssetId: hidden ? null : event.message.attachmentAssetId,
          attachmentUrl: hidden ? null : event.message.attachmentUrl,
          attachmentMime: hidden ? null : event.message.attachmentMime,
          clientMessageId: event.clientMessageId,
          createdAt: event.message.createdAt,
          isHiddenBlockedUser: hidden,
        });
      }
      const eligibleOfflineTargets = recipients.filter(
        (recipient) => recipient.userId !== senderId && !recipient.isHiddenBlockedUser,
      );
      const presence = await Promise.all(
        eligibleOfflineTargets.map(async ({ userId }) => {
          try {
            return {
              userId,
              socketCount: await this.redis.client.scard(RedisKeys.wsUserSockets(userId)),
            };
          } catch (error) {
            this.logger.warn(
              { err: error, userId },
              'Could not check socket presence for push routing',
            );
            return undefined;
          }
        }),
      );
      const offlineRecipientUserIds = presence
        .filter((result): result is { userId: string; socketCount: number } => result !== undefined)
        .filter((result) => result.socketCount === 0)
        .map((result) => result.userId);
      if (offlineRecipientUserIds.length) {
        this.events.emit('message.sent_for_offline_push', {
          conversationId: event.conversationId,
          messageId: event.message.id,
          senderId,
          recipientUserIds: offlineRecipientUserIds,
        });
      }
    } catch (error) {
      this.logger.error(
        { err: error, conversationId: event.conversationId, messageId: event.message.id },
        'Persisted chat message could not be broadcast',
      );
    }
  }

  @OnEvent('activity.system_chat')
  async broadcastActivitySystemMessage(event: ActivitySystemChatEvent): Promise<void> {
    try {
      if (event.eventType === 'LEFT' || event.eventType === 'REMOVED') {
        const affectedUserId = 'affectedUserId' in event ? event.affectedUserId : undefined;
        if (affectedUserId) {
          await this.server
            .in(this.userRoom(affectedUserId))
            .socketsLeave(this.conversationRoom(event.conversationId));
        }
      }
      this.server
        .to(this.conversationRoom(event.conversationId))
        .emit('conversation:system_event', {
          messageId: event.messageId,
          conversationId: event.conversationId,
          eventType: event.eventType,
          body: event.body,
          activityUpdatedFields:
            'activityUpdatedFields' in event ? event.activityUpdatedFields : undefined,
          createdAt:
            event.createdAt instanceof Date ? event.createdAt.toISOString() : event.createdAt,
        });
    } catch (error) {
      this.logger.error(
        { err: error, activityId: event.activityId, messageId: event.messageId },
        'Activity system message could not be broadcast',
      );
    }
  }

  private async emitTyping(client: Socket, payload: unknown, isTyping: boolean): Promise<void> {
    const parsed = ConversationRoomSchema.safeParse(payload);
    if (!parsed.success) return;
    const { conversationId } = parsed.data;
    const room = this.conversationRoom(conversationId);
    if (!client.rooms.has(room)) return;
    const userId = this.userId(client);
    if (!userId) return;
    try {
      await this.messaging.assertCanSend(userId, conversationId);
      const decision = await this.rateLimiter.consume('ws_typing', userId, 1, 2_000);
      if (!decision.allowed) return;
      const displayName = await this.messaging.getMemberDisplayName(userId);
      const recipients = await this.messaging.getMessageBroadcastRecipients(conversationId, userId);
      for (const recipient of recipients) {
        if (recipient.userId === userId || recipient.isHiddenBlockedUser) continue;
        this.server
          .to(this.userRoom(recipient.userId))
          .volatile.emit(isTyping ? 'typing:start' : 'typing:stop', {
            conversationId,
            userId,
            displayName,
            isTyping,
          });
      }
    } catch {
      // Typing is best-effort; neither Redis congestion nor an archived chat disrupts messaging.
    }
  }

  private emitDomainMessageError(client: Socket, clientMessageId: string, error: unknown): void {
    if (error instanceof DomainException) {
      this.emitMessageError(client, clientMessageId, error.code, error.message);
      return;
    }
    if (error instanceof WsException) {
      this.emitMessageError(
        client,
        clientMessageId,
        ERROR_CODES.VALIDATION_ERROR,
        'Message is invalid.',
      );
      return;
    }
    this.logger.error({ err: error }, 'Socket message send failed');
    this.emitMessageError(
      client,
      clientMessageId,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      'Messaging is temporarily unavailable. Please try again.',
    );
  }

  private emitMessageError(
    client: Socket,
    clientMessageId: string | null,
    code: string,
    message: string,
  ): void {
    client.emit('message:error', { clientMessageId, code, message });
  }

  private async touchPresence(client: Socket, userId: string): Promise<void> {
    const key = RedisKeys.wsUserSockets(userId);
    const result = await this.redis.client
      .multi()
      .sadd(key, client.id)
      .expire(key, PRESENCE_TTL_SECONDS)
      .exec();
    if (!result || result.some(([error]) => error))
      throw new Error('Redis presence transaction failed.');
  }

  private userIdOrThrow(client: Socket): string {
    const userId = this.userId(client);
    if (!userId) throw new WsException('Socket authentication is required.');
    return userId;
  }

  private userId(client: Socket): string | undefined {
    const userId = (client.data as { userId?: unknown }).userId;
    return typeof userId === 'string' ? userId : undefined;
  }

  private userRoom(userId: string): string {
    return `user:${userId}`;
  }

  private conversationRoom(conversationId: string): string {
    return `conv:${conversationId}`;
  }
}
