import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationsService } from './notifications.service';
import { PushDispatcherService } from './push-dispatcher.service';

interface DueSavedActivity {
  [key: string]: unknown;
  activityId: string;
  activityTitle: string;
  userId: string;
}

@Injectable()
export class SavedActivityNotifierService {
  private readonly logger = new Logger(SavedActivityNotifierService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsService,
    private readonly push: PushDispatcherService,
  ) {}

  @Cron('*/10 * * * *')
  async dispatchSavedActivityReminders(): Promise<void> {
    try {
      const due = await this.claimDueSavedActivities();
      await Promise.all(
        due.map(async (item) => {
          await this.notifications.createAndDispatch(
            {
              recipientUserId: item.userId,
              category: 'ACTIVITIES',
              type: 'SAVED_ACTIVITY_REMINDER',
              title: 'Saved plan starts soon',
              body: `${item.activityTitle} starts in about 24 hours.`,
              targetType: 'ACTIVITY',
              targetId: item.activityId,
              deepLinkPath: `/activities/${item.activityId}`,
            },
            { category: 'REMINDER' },
          );
        }),
      );
    } catch (error) {
      this.logger.error({ err: error }, 'Saved activity reminders could not be processed');
    }
  }

  private async claimDueSavedActivities(): Promise<DueSavedActivity[]> {
    const result = await this.database.db.execute<DueSavedActivity>(sql`
      WITH due AS (
        SELECT sa.user_id AS "userId", sa.activity_id AS "activityId", a.title AS "activityTitle"
        FROM saved_activities sa
        INNER JOIN activities a ON a.id = sa.activity_id
          AND a.status IN ('PUBLISHED', 'FULL')
          AND a.deleted_at IS NULL
        WHERE a.start_time > NOW() + INTERVAL '2 hours'
          AND a.start_time <= NOW() + INTERVAL '24 hours'
          AND NOT EXISTS (
            SELECT 1 FROM notifications n
            WHERE n.recipient_user_id = sa.user_id
              AND n.target_type = 'ACTIVITY'
              AND n.target_id = sa.activity_id
              AND n.type = 'SAVED_ACTIVITY_REMINDER'
              AND n.created_at >= NOW() - INTERVAL '23 hours'
          )
        LIMIT 100
      )
      SELECT * FROM due`);
    return result.rows;
  }
}
