import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ERROR_CODES,
  type NotificationCategory,
  type NotificationTargetType,
} from '@extroly/contracts';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  expoPushReceipts,
  notificationPreferences,
  notifications,
  pushTokens,
} from '../../infrastructure/database/schema';
import { EMAIL_SENDER, type EmailSender } from '../auth/email/email-sender';
import { decodeNotificationCursor, encodeNotificationCursor } from './notifications-cursor';
import { PushDispatcherService, type PushCategory } from './push-dispatcher.service';
import type { NotificationsQuery } from './dto/notifications-query.dto';
import type { PatchNotificationPreferencesInput } from './dto/notification-preferences.dto';
import type { RegisterDeviceTokenInput } from './dto/register-device-token.dto';

interface NotificationRow extends Record<string, unknown> {
  id: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  actorName: string | null;
  targetType: NotificationTargetType | null;
  targetId: string | null;
  deepLinkPath: string | null;
  readAt: Date | string | null;
  createdAt: Date | string;
  cursorCreatedAt: string;
}

export interface NewNotification {
  recipientUserId: string;
  actorUserId?: string | null;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  targetType?: NotificationTargetType | null;
  targetId?: string | null;
  deepLinkPath?: string | null;
}

export interface NotificationPushOptions {
  category: PushCategory;
  urgent?: boolean;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function categoryPredicate(category: NotificationsQuery['category'], alias = 'notification') {
  switch (category) {
    case 'activities':
      return sql`AND ${sql.raw(`${alias}.category`)} = 'ACTIVITIES'`;
    case 'requests':
      return sql`AND ${sql.raw(`${alias}.category`)} IN ('REQUESTS', 'SOCIAL')`;
    case 'communities':
      return sql`AND ${sql.raw(`${alias}.category`)} = 'COMMUNITIES'`;
    default:
      return sql``;
  }
}

function mapPreferenceRow(row: typeof notificationPreferences.$inferSelect) {
  return {
    pushReminders: row.pushReminders,
    pushJoinUpdates: row.pushJoinUpdates,
    pushChatMessages: row.pushChatMessages,
    pushConnections: row.pushConnections,
    pushCommunities: row.pushCommunities,
    emailCancellationsAlerts: row.emailCancellationsAlerts,
    quietHoursEnabled: row.quietHoursEnabled,
    quietStartIst: row.quietStartIst,
    quietEndIst: row.quietEndIst,
    updatedAt: iso(row.updatedAt),
  };
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly push: PushDispatcherService,
    @Inject(EMAIL_SENDER) private readonly emailSender: EmailSender,
  ) {}

  async list(recipientUserId: string, query: NotificationsQuery) {
    const cursor = query.cursor ? decodeNotificationCursor(query.cursor) : undefined;
    const cursorFilter = cursor
      ? sql`AND (notification.created_at, notification.id) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`
      : sql``;
    const filter = categoryPredicate(query.category);
    const result = await this.database.db.execute<NotificationRow>(sql`
      SELECT
        notification.id AS id,
        notification.category AS category,
        notification.type AS type,
        notification.title AS title,
        notification.body AS body,
        actor_profile.display_name AS "actorName",
        notification.target_type AS "targetType",
        notification.target_id AS "targetId",
        notification.deep_link_path AS "deepLinkPath",
        notification.read_at AS "readAt",
        notification.created_at AS "createdAt",
        to_char(notification.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "cursorCreatedAt"
      FROM notifications AS notification
      LEFT JOIN user_profiles AS actor_profile ON actor_profile.user_id = notification.actor_user_id
      WHERE notification.recipient_user_id = ${recipientUserId}::uuid
        ${filter}
        ${cursorFilter}
      ORDER BY notification.created_at DESC, notification.id DESC
      LIMIT ${query.limit + 1}
    `);
    const hasMore = result.rows.length > query.limit;
    const rows = hasMore ? result.rows.slice(0, query.limit) : result.rows;
    const unread = await this.database.db
      .select({ count: sql<number>`COUNT(*)::integer` })
      .from(notifications)
      .where(and(eq(notifications.recipientUserId, recipientUserId), isNull(notifications.readAt)));
    const last = rows.at(-1);

    return {
      items: rows.map((row) => ({
        id: row.id,
        category: row.category,
        type: row.type,
        title: row.title,
        body: row.body,
        actorName: row.actorName ?? null,
        target: row.targetType && row.targetId ? { type: row.targetType, id: row.targetId } : null,
        deepLinkPath: row.deepLinkPath,
        readAt: row.readAt ? iso(row.readAt) : null,
        createdAt: iso(row.createdAt),
      })),
      unreadCount: Number(unread[0]?.count ?? 0),
      cursor:
        hasMore && last
          ? encodeNotificationCursor({ id: last.id, createdAt: last.cursorCreatedAt })
          : null,
      hasMore,
    };
  }

  async markRead(recipientUserId: string, notificationId: string) {
    const [row] = await this.database.db
      .update(notifications)
      .set({ readAt: sql`COALESCE(${notifications.readAt}, NOW())` })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.recipientUserId, recipientUserId),
        ),
      )
      .returning({ readAt: notifications.readAt });
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This notification is unavailable.');
    }
    return { readAt: row.readAt ? iso(row.readAt) : null };
  }

  async markAllRead(recipientUserId: string, category: NotificationsQuery['category'] = 'all') {
    const filter = categoryPredicate(category);
    const result = await this.database.db.execute<{ id: string }>(sql`
      UPDATE notifications AS notification
      SET read_at = NOW()
      WHERE notification.recipient_user_id = ${recipientUserId}::uuid
        AND notification.read_at IS NULL
        ${filter}
      RETURNING notification.id
    `);
    return { updatedCount: result.rows.length };
  }

  async getPreferences(userId: string) {
    await this.ensurePreferences(userId);
    const [row] = await this.database.db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1);
    if (!row)
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Notification settings are unavailable.');
    return mapPreferenceRow(row);
  }

  async updatePreferences(userId: string, input: PatchNotificationPreferencesInput) {
    await this.ensurePreferences(userId);
    const values = {
      ...(input.pushReminders !== undefined ? { pushReminders: input.pushReminders } : {}),
      ...(input.pushJoinUpdates !== undefined ? { pushJoinUpdates: input.pushJoinUpdates } : {}),
      ...(input.pushChatMessages !== undefined ? { pushChatMessages: input.pushChatMessages } : {}),
      ...(input.pushConnections !== undefined ? { pushConnections: input.pushConnections } : {}),
      ...(input.pushCommunities !== undefined ? { pushCommunities: input.pushCommunities } : {}),
      ...(input.emailCancellationsAlerts !== undefined
        ? { emailCancellationsAlerts: input.emailCancellationsAlerts }
        : {}),
      ...(input.quietHoursEnabled !== undefined
        ? { quietHoursEnabled: input.quietHoursEnabled }
        : {}),
    };
    await this.database.db
      .update(notificationPreferences)
      .set(values)
      .where(eq(notificationPreferences.userId, userId));
    return this.getPreferences(userId);
  }

  async registerDeviceToken(userId: string, input: RegisterDeviceTokenInput) {
    await this.database.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${input.token}, 0))`);
      const [existing] = await tx
        .select({ id: pushTokens.id, userId: pushTokens.userId })
        .from(pushTokens)
        .where(eq(pushTokens.token, input.token))
        .limit(1)
        .for('update');
      if (existing && existing.userId !== userId) {
        await tx.delete(expoPushReceipts).where(eq(expoPushReceipts.pushTokenId, existing.id));
      }
      await tx
        .insert(pushTokens)
        .values({ userId, token: input.token, platform: input.platform, isActive: true })
        .onConflictDoUpdate({
          target: pushTokens.token,
          set: {
            userId,
            platform: input.platform,
            isActive: true,
            lastUsedAt: new Date(),
          },
        });
    });
    return { registered: true as const };
  }

  async unregisterDeviceToken(userId: string, token: string) {
    const [removed] = await this.database.db
      .delete(pushTokens)
      .where(and(eq(pushTokens.userId, userId), eq(pushTokens.token, token)))
      .returning({ id: pushTokens.id });
    if (!removed) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This device token is unavailable.');
    }
    return { unregistered: true as const };
  }

  async createAndDispatch(input: NewNotification, push: NotificationPushOptions): Promise<void> {
    const [created] = await this.database.db
      .insert(notifications)
      .values({
        recipientUserId: input.recipientUserId,
        actorUserId: input.actorUserId ?? null,
        category: input.category,
        type: input.type,
        title: input.title.slice(0, 100),
        body: input.body.slice(0, 240),
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        deepLinkPath: input.deepLinkPath?.slice(0, 160) ?? null,
      })
      .returning({ id: notifications.id });
    if (!created) return;
    await this.push.dispatch(input.recipientUserId, {
      category: push.category,
      urgent: push.urgent,
      title: input.title.slice(0, 100),
      body: input.body.slice(0, 240),
      data: {
        notificationId: created.id,
        type: input.type,
        deepLinkPath: input.deepLinkPath ?? undefined,
      },
    });
  }

  async sendCancellationEmails(
    recipientUserIds: readonly string[],
    activityTitle: string,
    activityId: string,
    note?: string | null,
  ): Promise<void> {
    if (recipientUserIds.length === 0 || !this.emailSender.sendActivityCancellationAlert) return;
    const result = await this.database.db.execute<{
      userId: string;
      email: string;
      enabled: boolean;
    }>(sql`
      SELECT account.id AS "userId", account.email,
        COALESCE(preference.email_cancellations_alerts, TRUE) AS enabled
      FROM users AS account
      LEFT JOIN notification_preferences AS preference ON preference.user_id = account.id
      WHERE account.id = ANY(${recipientUserIds}::uuid[])
        AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
    `);
    await Promise.all(
      result.rows
        .filter((recipient) => recipient.enabled)
        .map(async (recipient) => {
          try {
            await this.emailSender.sendActivityCancellationAlert?.({
              to: recipient.email,
              activityTitle,
              activityId,
              note: note ?? null,
            });
          } catch (error) {
            this.logger.warn(
              { err: error, recipientId: recipient.userId, activityId },
              'Activity cancellation email could not be sent',
            );
          }
        }),
    );
  }

  private async ensurePreferences(userId: string): Promise<void> {
    await this.database.db.insert(notificationPreferences).values({ userId }).onConflictDoNothing();
  }
}
