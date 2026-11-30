import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface TransitionedActivity extends Record<string, unknown> {
  id: string;
  hostUserId: string;
  title: string;
}

interface LifecycleEvents {
  started: TransitionedActivity[];
  expired: TransitionedActivity[];
  completed: TransitionedActivity[];
  chatsArchived: number;
}

/** Idempotent one-minute lifecycle transitions and delayed group-chat read-only archival. */
@Injectable()
export class ActivityLifecycleService {
  private readonly logger = new Logger(ActivityLifecycleService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly events: EventEmitter2,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async tick(): Promise<void> {
    try {
      const transitioned = await this.database.db.transaction(
        async (tx): Promise<LifecycleEvents> => {
          const startedResult = await tx.execute<TransitionedActivity>(sql`
          UPDATE activities
          SET status = 'IN_PROGRESS'
          WHERE status IN ('PUBLISHED', 'FULL')
            AND joined_count >= 2
            AND start_time <= NOW()
            AND deleted_at IS NULL
          RETURNING id, host_user_id AS "hostUserId", title`);
          const started = startedResult.rows;
          for (const activity of started) {
            await tx.execute(sql`
            UPDATE activity_join_requests
            SET status = 'EXPIRED_TIME', reviewed_at = NOW(), updated_at = NOW()
            WHERE activity_id = ${activity.id}::uuid AND status = 'PENDING'`);
          }

          const expiredResult = await tx.execute<TransitionedActivity>(sql`
          UPDATE activities
          SET status = 'EXPIRED', archived_at = NOW()
          WHERE status = 'PUBLISHED'
            AND joined_count = 1
            AND start_time <= NOW() - INTERVAL '30 minutes'
            AND deleted_at IS NULL
          RETURNING id, host_user_id AS "hostUserId", title`);
          const expired = expiredResult.rows;
          for (const activity of expired) {
            await tx.execute(sql`
            UPDATE activity_join_requests
            SET status = 'EXPIRED_TIME', reviewed_at = NOW(), updated_at = NOW()
            WHERE activity_id = ${activity.id}::uuid AND status = 'PENDING'`);
          }

          const completedResult = await tx.execute<TransitionedActivity>(sql`
          UPDATE activities
          SET status = 'COMPLETED', completed_at = NOW(), archived_at = NOW() + INTERVAL '7 days'
          WHERE status = 'IN_PROGRESS'
            AND end_time <= NOW()
            AND deleted_at IS NULL
          RETURNING id, host_user_id AS "hostUserId", title`);
          const completed = completedResult.rows;
          for (const activity of completed) {
            await tx.execute(sql`
            UPDATE user_profiles
            SET hosted_completed_count = hosted_completed_count + 1,
                attended_count = attended_count + CASE WHEN EXISTS (
                  SELECT 1 FROM activity_participants AS host_participant
                  WHERE host_participant.activity_id = ${activity.id}::uuid
                    AND host_participant.user_id = user_profiles.user_id
                    AND host_participant.status = 'CONFIRMED'
                    AND host_participant.attendance_status <> 'NO_SHOW'
                ) THEN 1 ELSE 0 END,
                updated_at = NOW()
            WHERE user_id = ${activity.hostUserId}::uuid`);
            await tx.execute(sql`
            UPDATE user_profiles AS profile
            SET attended_count = attended_count + 1, updated_at = NOW()
            FROM activity_participants AS participant
            WHERE participant.activity_id = ${activity.id}::uuid
              AND participant.user_id = profile.user_id
              AND participant.role = 'PARTICIPANT'
              AND participant.status = 'CONFIRMED'
              AND participant.attendance_status <> 'NO_SHOW'`);
          }

          const archived = await tx.execute<{ count: number }>(sql`
          WITH archived AS (
            UPDATE conversations AS conversation
            SET status = 'READ_ONLY', updated_at = NOW()
            FROM activities AS activity
            WHERE conversation.activity_id = activity.id
              AND conversation.type = 'ACTIVITY_GROUP'
              AND conversation.status = 'ACTIVE'
              AND activity.archived_at IS NOT NULL
              AND activity.archived_at <= NOW()
            RETURNING conversation.id
          )
          SELECT COUNT(*)::integer AS count FROM archived`);

          return {
            started,
            expired,
            completed,
            chatsArchived: Number(archived.rows[0]?.count ?? 0),
          };
        },
      );

      // Publish only after the transaction commits; transition predicates prevent duplicate
      // events when another scheduler instance or overlapping tick wins the same row.
      for (const activity of transitioned.started) {
        this.emitAfterCommit('activity.started', activity);
      }
      for (const activity of transitioned.expired) {
        this.emitAfterCommit('activity.expired', activity);
      }
      for (const activity of transitioned.completed) {
        this.emitAfterCommit('activity.completed', activity);
      }
      if (
        transitioned.started.length ||
        transitioned.expired.length ||
        transitioned.completed.length ||
        transitioned.chatsArchived
      ) {
        this.logger.log(
          {
            started: transitioned.started.length,
            expired: transitioned.expired.length,
            completed: transitioned.completed.length,
            chatsArchived: transitioned.chatsArchived,
          },
          'Activity lifecycle tick completed',
        );
      }
    } catch (error) {
      this.logger.error({ err: error }, 'Activity lifecycle tick failed');
    }
  }

  /** Keep the denormalized reliability score aligned with the rolling 30-day history. */
  @Cron('0 0 2 * * *')
  async refreshLateCancellationCounts(): Promise<void> {
    try {
      await this.database.db.execute(sql`
        UPDATE user_profiles AS profile
        SET late_cancel_count_30d = (
              SELECT COUNT(*)::smallint
              FROM activity_host_cancellations AS cancellation
              WHERE cancellation.host_user_id = profile.user_id
                AND cancellation.created_at >= NOW() - INTERVAL '30 days'
            ),
            updated_at = NOW()
        WHERE profile.late_cancel_count_30d <> (
          SELECT COUNT(*)::smallint
          FROM activity_host_cancellations AS cancellation
          WHERE cancellation.host_user_id = profile.user_id
            AND cancellation.created_at >= NOW() - INTERVAL '30 days'
        )`);
    } catch (error) {
      this.logger.error({ err: error }, 'Late-cancellation counters could not be refreshed');
    }
  }

  private emitAfterCommit(eventName: string, payload: TransitionedActivity): void {
    try {
      this.events.emit(eventName, payload);
    } catch (error) {
      // The lifecycle transaction has committed; subscriber errors must not retry side effects.
      this.logger.error(
        { err: error, event: eventName, activityId: payload.id },
        'Activity lifecycle event subscriber failed',
      );
    }
  }
}
