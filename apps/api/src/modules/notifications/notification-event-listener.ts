import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import type {
  ActivityJoinedEvent,
  ActivityJoinRequestedEvent,
  ActivityLeftEvent,
} from '../activities/activity-events';
import type {
  ConnectionAcceptedEvent,
  ConnectionRequestedEvent,
} from '../connections/connection-events';
import { NotificationsService } from './notifications.service';

interface ActivityJoinApprovedEvent extends ActivityJoinedEvent {
  requestId: string;
}

interface ActivityRejectedEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  requesterUserId?: string;
  requestId: string;
}

interface ParticipantRemovedEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  userId: string;
}

interface ActivityUpdatedEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  participantUserIds: string[];
  changedFields: string[];
}

interface ActivityCancelledEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  participantUserIds: string[];
  note: string | null;
  criticalEmail: boolean;
}

interface ActivityPublishedEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  communityId: string | null;
}

interface OfflineMessageEvent {
  conversationId: string;
  messageId: string;
  senderId: string;
  recipientUserIds: string[];
}

interface CriticalSafetyNotificationEvent {
  recipientUserIds: string[];
  reportId: string;
  title: string;
  body: string;
}

@Injectable()
export class NotificationEventListener {
  private readonly logger = new Logger(NotificationEventListener.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  @OnEvent('activity.join_requested', { suppressErrors: true })
  async onActivityJoinRequested(event: ActivityJoinRequestedEvent): Promise<void> {
    await this.safely('activity.join_requested', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.hostUserId,
          actorUserId: event.requesterUserId,
          category: 'REQUESTS',
          type: 'JOIN_REQUEST',
          title: 'New request to join',
          body: `Someone requested to join ${event.activityTitle}.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}/participants?tab=requests`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.joined', { suppressErrors: true })
  async onActivityJoined(event: ActivityJoinedEvent): Promise<void> {
    if (event.userId === event.hostUserId) return;
    await this.safely('activity.joined', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.hostUserId,
          actorUserId: event.userId,
          category: 'ACTIVITIES',
          type: 'NEW_PARTICIPANT',
          title: 'Someone joined your plan',
          body: `A new person joined ${event.activityTitle}.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}/participants`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.left', { suppressErrors: true })
  async onActivityLeft(event: ActivityLeftEvent): Promise<void> {
    const promotedUserId = event.promotedUserId;
    if (!promotedUserId) return;
    await this.safely('activity.waitlist_promoted', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: promotedUserId,
          category: 'ACTIVITIES',
          type: 'WAITLIST_PROMOTED',
          title: 'You’re off the waitlist',
          body: `A spot opened in ${event.activityTitle}. You’re now confirmed.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.join_approved', { suppressErrors: true })
  async onActivityJoinApproved(event: ActivityJoinApprovedEvent): Promise<void> {
    await this.safely('activity.join_approved', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.userId,
          actorUserId: event.hostUserId,
          category: 'REQUESTS',
          type: 'JOIN_APPROVED',
          title: 'Your request was approved',
          body: `You’re in for ${event.activityTitle}.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.join_rejected', { suppressErrors: true })
  async onActivityJoinRejected(event: ActivityRejectedEvent): Promise<void> {
    if (!event.requesterUserId) return;
    await this.safely('activity.join_rejected', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.requesterUserId as string,
          actorUserId: event.hostUserId,
          category: 'REQUESTS',
          type: 'JOIN_DECLINED',
          title: 'Your request was declined',
          body: `The host couldn’t add you to ${event.activityTitle}.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.participant_removed', { suppressErrors: true })
  async onParticipantRemoved(event: ParticipantRemovedEvent): Promise<void> {
    await this.safely('activity.participant_removed', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.userId,
          actorUserId: event.hostUserId,
          category: 'ACTIVITIES',
          type: 'PARTICIPANT_REMOVED',
          title: 'Plan participation updated',
          body: `You’re no longer on ${event.activityTitle}.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.updated', { suppressErrors: true })
  async onActivityUpdated(event: ActivityUpdatedEvent): Promise<void> {
    if (!event.changedFields.some((field) => /start|end|date|time|venue/i.test(field))) return;
    await this.safely('activity.updated', async () => {
      const recipients = [...new Set(event.participantUserIds)].filter(
        (userId) => userId !== event.hostUserId,
      );
      const scheduleChanged = event.changedFields.some((field) =>
        /start|end|date|time/i.test(field),
      );
      const type = scheduleChanged ? 'SCHEDULE_UPDATED' : 'VENUE_UPDATED';
      await Promise.all(
        recipients.map((recipientUserId) =>
          this.notifications.createAndDispatch(
            {
              recipientUserId,
              actorUserId: event.hostUserId,
              category: 'ACTIVITIES',
              type,
              title: scheduleChanged ? 'Plan time updated' : 'Plan details updated',
              body: `${event.activityTitle} has new ${scheduleChanged ? 'time' : 'venue'} details.`,
              targetType: 'ACTIVITY',
              targetId: event.activityId,
              deepLinkPath: `/activities/${event.activityId}`,
            },
            { category: 'JOIN_UPDATE', urgent: scheduleChanged },
          ),
        ),
      );
    });
  }

  @OnEvent('activity.cancelled', { suppressErrors: true })
  async onActivityCancelled(event: ActivityCancelledEvent): Promise<void> {
    await this.safely('activity.cancelled', async () => {
      const recipients = [...new Set(event.participantUserIds)].filter(
        (userId) => userId !== event.hostUserId,
      );
      await Promise.all(
        recipients.map((recipientUserId) =>
          this.notifications.createAndDispatch(
            {
              recipientUserId,
              actorUserId: event.hostUserId,
              category: 'ACTIVITIES',
              type: 'ACTIVITY_CANCELLED',
              title: 'Plan cancelled',
              body: `${event.activityTitle} has been cancelled${event.note ? `: ${event.note}` : '.'}`,
              targetType: 'ACTIVITY',
              targetId: event.activityId,
              deepLinkPath: `/activities/${event.activityId}`,
            },
            { category: 'JOIN_UPDATE', urgent: true },
          ),
        ),
      );
      if (event.criticalEmail) {
        await this.notifications.sendCancellationEmails(
          recipients,
          event.activityTitle,
          event.activityId,
          event.note,
        );
      }
    });
  }

  @OnEvent('activity.invited', { suppressErrors: true })
  async onActivityInvited(event: {
    activityId: string;
    activityTitle: string;
    hostUserId: string;
    inviteeUserId: string;
  }): Promise<void> {
    await this.safely('activity.invited', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.inviteeUserId,
          actorUserId: event.hostUserId,
          category: 'REQUESTS',
          type: 'ACTIVITY_INVITATION',
          title: 'Private plan invitation',
          body: `You’re invited to ${event.activityTitle}.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.participant_added', { suppressErrors: true })
  async onParticipantAdded(event: {
    activityId: string;
    activityTitle: string;
    hostUserId: string;
    userId: string;
  }): Promise<void> {
    await this.safely('activity.participant_added', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.userId,
          actorUserId: event.hostUserId,
          category: 'ACTIVITIES',
          type: 'PARTICIPANT_ADDED',
          title: 'Added to plan group',
          body: `The host added you to ${event.activityTitle}.`,
          targetType: 'ACTIVITY',
          targetId: event.activityId,
          deepLinkPath: `/activities/${event.activityId}`,
        },
        { category: 'JOIN_UPDATE' },
      );
    });
  }

  @OnEvent('activity.published', { suppressErrors: true })
  async onActivityPublished(event: ActivityPublishedEvent): Promise<void> {
    if (!event.communityId) return;
    await this.safely('activity.published', async () => {
      const members = await this.database.db.execute<{ userId: string }>(sql`
        SELECT member.user_id AS "userId"
        FROM community_members AS member
        INNER JOIN communities AS community ON community.id = member.community_id
          AND community.status = 'ACTIVE' AND community.deleted_at IS NULL
        INNER JOIN users AS account ON account.id = member.user_id
          AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
        WHERE member.community_id = ${event.communityId}::uuid
          AND member.user_id <> ${event.hostUserId}::uuid
          AND member.notify_new_activities = TRUE
          AND NOT EXISTS (
            SELECT 1 FROM user_blocks AS block
            WHERE (block.blocker_id = member.user_id AND block.blocked_id = ${event.hostUserId}::uuid)
               OR (block.blocker_id = ${event.hostUserId}::uuid AND block.blocked_id = member.user_id)
          )
      `);
      await Promise.all(
        members.rows.map((member) =>
          this.notifications.createAndDispatch(
            {
              recipientUserId: member.userId,
              actorUserId: event.hostUserId,
              category: 'COMMUNITIES',
              type: 'COMMUNITY_ACTIVITY',
              title: 'New plan in your community',
              body: `${event.activityTitle} was added to your community.`,
              targetType: 'ACTIVITY',
              targetId: event.activityId,
              deepLinkPath: `/activities/${event.activityId}`,
            },
            { category: 'COMMUNITY' },
          ),
        ),
      );
    });
  }

  @OnEvent('connection.requested', { suppressErrors: true })
  async onConnectionRequested(event: ConnectionRequestedEvent): Promise<void> {
    await this.safely('connection.requested', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId: event.recipientUserId,
          actorUserId: event.requesterUserId,
          category: 'SOCIAL',
          type: 'CONNECTION_REQUEST',
          title: 'New connection request',
          body: 'Someone you met through a plan wants to connect.',
          targetType: 'PROFILE',
          targetId: event.requesterUserId,
          deepLinkPath: '/connections?tab=received',
        },
        { category: 'CONNECTION' },
      );
    });
  }

  @OnEvent('connection.accepted', { suppressErrors: true })
  async onConnectionAccepted(event: ConnectionAcceptedEvent): Promise<void> {
    const recipientUserId =
      event.acceptedByUserId === event.userAId ? event.userBId : event.userAId;
    await this.safely('connection.accepted', async () => {
      await this.notifications.createAndDispatch(
        {
          recipientUserId,
          actorUserId: event.acceptedByUserId,
          category: 'SOCIAL',
          type: 'CONNECTION_ACCEPTED',
          title: 'Connection accepted',
          body: 'Your connection request was accepted.',
          targetType: 'PROFILE',
          targetId: event.acceptedByUserId,
          deepLinkPath: '/connections',
        },
        { category: 'CONNECTION' },
      );
    });
  }

  @OnEvent('message.sent_for_offline_push', { suppressErrors: true })
  async onOfflineMessage(event: OfflineMessageEvent): Promise<void> {
    if (event.recipientUserIds.length === 0) return;
    await this.safely('message.sent_for_offline_push', async () => {
      const recipients = await this.database.db.execute<{
        userId: string;
        senderName: string | null;
        body: string | null;
      }>(sql`
        SELECT member.user_id AS "userId", sender_profile.display_name AS "senderName", message.body AS body
        FROM messages AS message
        INNER JOIN conversations AS conversation ON conversation.id = message.conversation_id
        INNER JOIN conversation_members AS member ON member.conversation_id = conversation.id
        LEFT JOIN user_profiles AS sender_profile ON sender_profile.user_id = ${event.senderId}::uuid
        WHERE message.id = ${event.messageId}::uuid
          AND message.conversation_id = ${event.conversationId}::uuid
          AND message.sender_id = ${event.senderId}::uuid
          AND message.kind = 'TEXT' AND message.body IS NOT NULL
          AND member.user_id = ANY(${event.recipientUserIds}::uuid[])
          AND member.membership_status = 'ACTIVE'
          AND member.unread_count > 0
          AND (member.muted_until IS NULL OR member.muted_until <= NOW())
      `);
      await Promise.all(
        recipients.rows.map((recipient) =>
          this.notifications.createAndDispatch(
            {
              recipientUserId: recipient.userId,
              actorUserId: event.senderId,
              category: 'SOCIAL',
              type: 'CHAT_MESSAGE',
              title: recipient.senderName ?? 'New message',
              body: recipient.body ?? 'You have a new message.',
              targetType: 'CONVERSATION',
              targetId: event.conversationId,
              deepLinkPath: `/chat/${event.conversationId}`,
            },
            { category: 'CHAT' },
          ),
        ),
      );
    });
  }

  @OnEvent('safety.critical_alert', { suppressErrors: true })
  async onCriticalSafetyAlert(event: CriticalSafetyNotificationEvent): Promise<void> {
    await this.safely('safety.critical_alert', async () => {
      await Promise.all(
        [...new Set(event.recipientUserIds)].map((recipientUserId) =>
          this.notifications.createAndDispatch(
            {
              recipientUserId,
              category: 'SAFETY',
              type: 'SAFETY_ALERT',
              title: event.title,
              body: event.body,
              targetType: 'REPORT',
              targetId: event.reportId,
              deepLinkPath: '/safety',
            },
            { category: 'SAFETY', urgent: true },
          ),
        ),
      );
    });
  }

  private async safely(eventName: string, action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.logger.warn({ err: error, event: eventName }, 'Notification event could not be handled');
    }
  }
}
