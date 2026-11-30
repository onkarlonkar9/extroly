import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERROR_CODES } from '@extroly/contracts';
import { sql } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import type { ActivityFeedbackInput } from './dto/activity-feedback.dto';

@Injectable()
export class FeedbackService {
  private readonly logger = new Logger(FeedbackService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly events: EventEmitter2,
  ) {}

  async submit(viewerId: string, activityId: string, input: ActivityFeedbackInput) {
    const result = await this.database.db.execute<{ id: string; activityId: string }>(sql`
      INSERT INTO activity_feedback (
        activity_id, user_id, did_happen, matched_description,
        group_welcoming, private_comment, safety_flagged
      )
      SELECT
        activity.id,
        ${viewerId}::uuid,
        ${input.didHappen},
        ${input.matchedDescription ?? null},
        ${input.groupWelcoming ?? null},
        NULLIF(${input.privateComment?.trim() ?? ''}, ''),
        ${input.safetyFlagged}
      FROM activities AS activity
      INNER JOIN activity_participants AS participant
        ON participant.activity_id = activity.id
        AND participant.user_id = ${viewerId}::uuid
        AND participant.status = 'CONFIRMED'
      WHERE activity.id = ${activityId}::uuid
        AND activity.status = 'COMPLETED'
        AND activity.deleted_at IS NULL
        AND activity.moderation_paused = FALSE
      ON CONFLICT (activity_id, user_id) DO NOTHING
      RETURNING id, activity_id AS "activityId"`);

    if (result.rows[0]) {
      if (input.safetyFlagged) {
        try {
          this.events.emit('activity.feedback_safety_flagged', {
            activityId,
            userId: viewerId,
          });
        } catch (error) {
          // The persisted private feedback remains valid if a downstream listener fails.
          this.logger.error({ err: error, activityId }, 'Safety feedback event subscriber failed');
        }
      }
      return { submitted: true as const };
    }

    const eligibility = await this.database.db.execute<{ eligible: boolean; exists: boolean }>(sql`
      SELECT
        EXISTS (
          SELECT 1 FROM activities AS activity
          INNER JOIN activity_participants AS participant
            ON participant.activity_id = activity.id AND participant.user_id = ${viewerId}::uuid
            AND participant.status = 'CONFIRMED'
          WHERE activity.id = ${activityId}::uuid AND activity.status = 'COMPLETED'
            AND activity.deleted_at IS NULL AND activity.moderation_paused = FALSE
        ) AS eligible,
        EXISTS (
          SELECT 1 FROM activity_feedback AS feedback
          WHERE feedback.activity_id = ${activityId}::uuid AND feedback.user_id = ${viewerId}::uuid
        ) AS exists`);
    const state = eligibility.rows[0];
    if (state?.exists) {
      throw new DomainException(
        ERROR_CODES.ALREADY_SUBMITTED,
        'You have already shared feedback for this activity.',
      );
    }
    if (!state?.eligible) {
      throw new DomainException(
        ERROR_CODES.NOT_ATTENDEE,
        'Only confirmed participants can share feedback after an activity is complete.',
      );
    }
    throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not save activity feedback.');
  }
}
