import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationsService } from './notifications.service';

interface OverdueCheckIn {
  userId: string;
  activityId: string;
  activityTitle: string;
}

@Injectable()
export class SafetyCheckInService {
  private readonly logger = new Logger(SafetyCheckInService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  // Check every 5 minutes for overdue safety check-ins
  @Cron('*/5 * * * *')
  async processOverdueCheckIns(): Promise<void> {
    try {
      const overdue = await this.claimOverdueCheckIns();
      await Promise.all(
        overdue.map(async (item) => {
          await this.notifications.createAndDispatch(
            {
              recipientUserId: item.userId,
              category: 'SAFETY',
              type: 'SAFETY_CHECKIN_OVERDUE',
              title: 'Safety check-in overdue',
              body: `Your check-in for ${item.activityTitle} is overdue. Tap to confirm you're safe.`,
              targetType: 'ACTIVITY',
              targetId: item.activityId,
              deepLinkPath: `/activities/${item.activityId}/check-in`,
            },
            { category: 'SAFETY', urgent: true },
          );
        }),
      );
    } catch (error) {
      this.logger.error({ err: error }, 'Safety check-in processing failed');
    }
  }

  private async claimOverdueCheckIns(): Promise<OverdueCheckIn[]> {
    const result = await this.database.db.execute<OverdueCheckIn & { [key: string]: unknown }>(sql`
      SELECT sc.user_id AS "userId",
             sc.activity_id AS "activityId",
             a.title AS "activityTitle"
      FROM safety_checkins sc
      INNER JOIN activities a ON a.id = sc.activity_id
        AND a.deleted_at IS NULL
      WHERE sc.status = 'PENDING'
        AND sc.deadline_at <= NOW()
        AND sc.escalated_at IS NULL
      LIMIT 50`);
    // Mark as escalated
    if (result.rows.length > 0) {
      const ids = result.rows.map((r) => r.userId + ':' + r.activityId);
      await this.database.db.execute(sql`
        UPDATE safety_checkins
        SET status = 'ESCALATED', escalated_at = NOW()
        WHERE (user_id || ':' || activity_id) = ANY(${ids}::text[])`);
    }
    return result.rows.map((row) => ({
      userId: row.userId,
      activityId: row.activityId,
      activityTitle: row.activityTitle,
    }));
  }
}
