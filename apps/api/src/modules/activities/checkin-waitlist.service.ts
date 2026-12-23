import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  type ActivityCheckInPassDto,
  type CheckInActivityInput,
  ERROR_CODES,
  type UpdateActivityVisibilityInput,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';

function generateStableCode(activityId: string, userId: string): string {
  const hash = createHash('sha256').update(`${activityId}:${userId}`).digest();
  const num = (((hash[0] ?? 0) << 16) | ((hash[1] ?? 0) << 8) | (hash[2] ?? 0)) % 9000 + 1000;
  return String(num);
}

@Injectable()
export class CheckInWaitlistService {
  constructor(private readonly database: DatabaseService) {}

  async joinWaitlist(viewerId: string, activityId: string): Promise<{
    outcome: 'WAITLISTED';
    waitlistPosition: number;
  }> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const act = await client.query<{
        id: string;
        status: string;
        waitlist_enabled: boolean;
        host_user_id: string;
      }>(
        `SELECT id, status, waitlist_enabled, host_user_id
         FROM activities WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [activityId],
      );
      const activity = act.rows[0];
      if (!activity || !['PUBLISHED', 'FULL'].includes(activity.status)) {
        throw new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This plan is unavailable.');
      }
      if (!activity.waitlist_enabled) {
        throw new DomainException(ERROR_CODES.WAITLIST_DISABLED, 'Waitlist is not enabled for this plan.');
      }
      if (activity.host_user_id === viewerId) {
        throw new DomainException(ERROR_CODES.ALREADY_JOINED, 'You are hosting this plan.');
      }

      const existing = await client.query<{ status: string; waitlist_position: number | null }>(
        `SELECT status, waitlist_position FROM activity_participants
         WHERE activity_id = $1 AND user_id = $2`,
        [activityId, viewerId],
      );
      const row = existing.rows[0];
      if (row?.status === 'CONFIRMED') {
        throw new DomainException(ERROR_CODES.ALREADY_JOINED, 'You already have a spot.');
      }
      if (row?.status === 'REMOVED') {
        throw new DomainException(ERROR_CODES.HOST_REMOVED_CANNOT_REJOIN, 'You cannot join this waitlist.');
      }
      if (row?.status === 'WAITLISTED' && row.waitlist_position !== null) {
        await client.query('COMMIT');
        return { outcome: 'WAITLISTED', waitlistPosition: row.waitlist_position };
      }

      const posRes = await client.query<{ next_pos: number }>(
        `SELECT COALESCE(MAX(waitlist_position), 0) + 1 AS next_pos
         FROM activity_participants WHERE activity_id = $1 AND status = 'WAITLISTED'`,
        [activityId],
      );
      const pos = Number(posRes.rows[0]?.next_pos ?? 1);

      await client.query(
        `INSERT INTO activity_participants (activity_id, user_id, role, status, waitlist_position)
         VALUES ($1, $2, 'PARTICIPANT', 'WAITLISTED', $3)
         ON CONFLICT (activity_id, user_id) DO UPDATE
         SET status = 'WAITLISTED', waitlist_position = $3, left_at = NULL`,
        [activityId, viewerId, pos],
      );
      await client.query(
        `UPDATE activities SET waitlist_count = waitlist_count + 1 WHERE id = $1`,
        [activityId],
      );
      await client.query('COMMIT');
      return { outcome: 'WAITLISTED', waitlistPosition: pos };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async leaveWaitlist(viewerId: string, activityId: string): Promise<{ leftWaitlist: boolean }> {
    const res = await this.database.pool.query(
      `UPDATE activity_participants
       SET status = 'LEFT', waitlist_position = NULL, left_at = NOW()
       WHERE activity_id = $1 AND user_id = $2 AND status = 'WAITLISTED'`,
      [activityId, viewerId],
    );
    if ((res.rowCount ?? 0) > 0) {
      await this.database.pool.query(
        `UPDATE activities SET waitlist_count = GREATEST(0, waitlist_count - 1) WHERE id = $1`,
        [activityId],
      );
      return { leftWaitlist: true };
    }
    return { leftWaitlist: false };
  }

  async getCheckInPass(viewerId: string, activityId: string): Promise<ActivityCheckInPassDto> {
    const res = await this.database.pool.query<{
      title: string;
      startTime: Date | string;
      venueName: string;
      status: ActivityCheckInPassDto['status'];
      waitlistPosition: number | null;
      checkinCode: string | null;
      checkedInAt: Date | string | null;
      checkInMethod: ActivityCheckInPassDto['checkInMethod'];
    }>(
      `SELECT a.title,
              a.start_time AS "startTime",
              a.venue_name AS "venueName",
              ap.status,
              ap.waitlist_position AS "waitlistPosition",
              ap.checkin_code AS "checkinCode",
              ap.checked_in_at AS "checkedInAt",
              ap.check_in_method AS "checkInMethod"
       FROM activities a
       INNER JOIN activity_participants ap ON ap.activity_id = a.id AND ap.user_id = $2
       WHERE a.id = $1 AND a.deleted_at IS NULL
       LIMIT 1`,
      [activityId, viewerId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_ATTENDEE, 'Join this plan to view your check-in pass.');
    }
    let code = row.checkinCode;
    if (!code) {
      code = generateStableCode(activityId, viewerId);
      await this.database.pool.query(
        `UPDATE activity_participants SET checkin_code = $3
         WHERE activity_id = $1 AND user_id = $2`,
        [activityId, viewerId, code],
      );
    }
    return {
      activityId,
      title: row.title,
      startTime:
        row.startTime instanceof Date ? row.startTime.toISOString() : new Date(row.startTime).toISOString(),
      venueName: row.venueName,
      status: row.status,
      waitlistPosition: row.waitlistPosition,
      checkinCode: code,
      qrPayload: `extroly://check-in/${activityId}/${code}`,
      checkedInAt: row.checkedInAt
        ? row.checkedInAt instanceof Date
          ? row.checkedInAt.toISOString()
          : new Date(row.checkedInAt).toISOString()
        : null,
      checkInMethod: row.checkInMethod,
    };
  }

  async checkIn(
    viewerId: string,
    activityId: string,
    input: CheckInActivityInput,
  ): Promise<ActivityCheckInPassDto> {
    const pass = await this.getCheckInPass(viewerId, activityId);
    if (pass.status !== 'CONFIRMED') {
      throw new DomainException(ERROR_CODES.NOT_ATTENDEE, 'Only confirmed participants can check in.');
    }
    if (input.code && input.code.trim().toUpperCase() !== pass.checkinCode.toUpperCase()) {
      throw new DomainException(ERROR_CODES.INVALID_CHECKIN_CODE, 'Invalid meetup check-in code.');
    }
    await this.database.pool.query(
      `UPDATE activity_participants
       SET checked_in_at = COALESCE(checked_in_at, NOW()),
           check_in_method = $3,
           attendance_status = 'ATTENDED'
       WHERE activity_id = $1 AND user_id = $2`,
      [activityId, viewerId, input.method],
    );
    return this.getCheckInPass(viewerId, activityId);
  }

  async updateVisibility(
    hostUserId: string,
    activityId: string,
    input: UpdateActivityVisibilityInput,
  ) {
    const res = await this.database.pool.query<{ id: string; visibility: string; waitlistEnabled: boolean }>(
      `UPDATE activities
       SET visibility = $3,
           waitlist_enabled = COALESCE($4, waitlist_enabled),
           updated_at = NOW()
       WHERE id = $1 AND host_user_id = $2 AND deleted_at IS NULL
       RETURNING id, visibility, waitlist_enabled AS "waitlistEnabled"`,
      [activityId, hostUserId, input.visibility, input.waitlistEnabled ?? null],
    );
    const updated = res.rows[0];
    if (!updated) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the host can update visibility settings.');
    }
    return updated;
  }
}
