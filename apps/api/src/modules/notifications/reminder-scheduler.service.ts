import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { notifications } from '../../infrastructure/database/schema';
import { PushDispatcherService } from './push-dispatcher.service';

type ReminderKind = 'REMINDER_24H' | 'REMINDER_2H' | 'FEEDBACK_PROMPT';

interface DueActivity {
  [key: string]: unknown;
  id: string;
  title: string;
}

interface PushAfterCommit {
  recipientUserId: string;
  title: string;
  body: string;
  deepLinkPath: string;
  type: ReminderKind;
}

@Injectable()
export class ReminderSchedulerService {
  private readonly logger = new Logger(ReminderSchedulerService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly push: PushDispatcherService,
  ) {}

  @Cron('*/5 * * * *')
  async dispatchDueReminders(): Promise<void> {
    try {
      const batches = await Promise.all([
        this.claimAndCreateNotifications('REMINDER_24H'),
        this.claimAndCreateNotifications('REMINDER_2H'),
        this.claimAndCreateNotifications('FEEDBACK_PROMPT'),
      ]);
      await Promise.all(
        batches.flat().map((notification) =>
          this.push.dispatch(notification.recipientUserId, {
            category: 'REMINDER',
            title: notification.title,
            body: notification.body,
            data: {
              type: notification.type,
              deepLinkPath: notification.deepLinkPath,
            },
          }),
        ),
      );
    } catch (error) {
      this.logger.error({ err: error }, 'Scheduled activity notifications could not be processed');
    }
  }

  private async claimAndCreateNotifications(kind: ReminderKind): Promise<PushAfterCommit[]> {
    return this.database.db.transaction(async (tx) => {
      const due = await this.claimActivities(tx, kind);
      const pushAfterCommit: PushAfterCommit[] = [];
      for (const activity of due) {
        const participants = await tx.execute<{ userId: string }>(sql`
          SELECT participant.user_id AS "userId"
          FROM activity_participants AS participant
          INNER JOIN users AS account ON account.id = participant.user_id
            AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
          WHERE participant.activity_id = ${activity.id}::uuid
            AND participant.status = 'CONFIRMED'
          ORDER BY participant.role ASC, participant.joined_at ASC
        `);
        if (participants.rows.length === 0) continue;
        const title = this.title(kind);
        const body = this.body(kind, activity.title);
        const deepLinkPath = `/notifications/reminder/${activity.id}`;
        const rows = await tx
          .insert(notifications)
          .values(
            participants.rows.map((participant) => ({
              recipientUserId: participant.userId,
              category: 'ACTIVITIES' as const,
              type: kind,
              title,
              body,
              targetType: 'ACTIVITY' as const,
              targetId: activity.id,
              deepLinkPath,
            })),
          )
          .returning({ recipientUserId: notifications.recipientUserId });
        pushAfterCommit.push(
          ...rows.map((row) => ({
            recipientUserId: row.recipientUserId,
            title,
            body,
            deepLinkPath,
            type: kind,
          })),
        );
      }
      return pushAfterCommit;
    });
  }

  private async claimActivities(
    tx: Parameters<Parameters<DatabaseService['db']['transaction']>[0]>[0],
    kind: ReminderKind,
  ): Promise<DueActivity[]> {
    if (kind === 'REMINDER_24H') {
      const result = await tx.execute<DueActivity>(sql`
        WITH due AS (
          SELECT id FROM activities
          WHERE status IN ('PUBLISHED', 'FULL')
            AND deleted_at IS NULL AND moderation_paused = FALSE
            AND start_time > NOW() + INTERVAL '2 hours'
            AND start_time <= NOW() + INTERVAL '24 hours'
            AND reminder_24h_sent_at IS NULL
          ORDER BY start_time ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 50
        )
        UPDATE activities AS activity
        SET reminder_24h_sent_at = NOW()
        FROM due
        WHERE activity.id = due.id
        RETURNING activity.id AS id, activity.title AS title
      `);
      return result.rows;
    }
    if (kind === 'REMINDER_2H') {
      const result = await tx.execute<DueActivity>(sql`
        WITH due AS (
          SELECT id FROM activities
          WHERE status IN ('PUBLISHED', 'FULL')
            AND deleted_at IS NULL AND moderation_paused = FALSE
            AND start_time > NOW()
            AND start_time <= NOW() + INTERVAL '2 hours'
            AND reminder_2h_sent_at IS NULL
          ORDER BY start_time ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 50
        )
        UPDATE activities AS activity
        SET reminder_2h_sent_at = NOW()
        FROM due
        WHERE activity.id = due.id
        RETURNING activity.id AS id, activity.title AS title
      `);
      return result.rows;
    }

    const result = await tx.execute<DueActivity>(sql`
      WITH due AS (
        SELECT id FROM activities
        WHERE status = 'COMPLETED'
          AND deleted_at IS NULL
          AND completed_at <= NOW() - INTERVAL '2 hours'
          AND feedback_prompt_sent_at IS NULL
        ORDER BY completed_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 50
      )
      UPDATE activities AS activity
      SET feedback_prompt_sent_at = NOW()
      FROM due
      WHERE activity.id = due.id
      RETURNING activity.id AS id, activity.title AS title
    `);
    return result.rows;
  }

  private title(kind: ReminderKind): string {
    switch (kind) {
      case 'REMINDER_24H':
        return 'Your plan is tomorrow';
      case 'REMINDER_2H':
        return 'Your plan starts soon';
      case 'FEEDBACK_PROMPT':
        return 'How did your plan go?';
    }
  }

  private body(kind: ReminderKind, activityTitle: string): string {
    switch (kind) {
      case 'REMINDER_24H':
        return `${activityTitle} is coming up in about 24 hours.`;
      case 'REMINDER_2H':
        return `${activityTitle} starts in about two hours.`;
      case 'FEEDBACK_PROMPT':
        return `Share private feedback about ${activityTitle}.`;
    }
  }
}
