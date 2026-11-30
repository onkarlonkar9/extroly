import { Injectable, Logger } from '@nestjs/common';
import {
  ERROR_CODES,
  type ReportSeverityTier,
  type ReportTargetType,
  type ResolveModerationReportInput,
} from '@extroly/contracts';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { DomainException } from '../../common/exceptions/domain.exception';
import { MessagingGateway } from '../messaging/messaging.gateway';
import type { ModerationReportsQuery } from './dto/moderation.dto';

interface QueueCursor {
  priority: ReportSeverityTier;
  createdAt: string;
  id: string;
}
const priority = (tier: ReportSeverityTier) => ({ P0: 0, P1: 1, P2: 2 })[tier];

function decodeCursor(value: string): QueueCursor {
  try {
    const cursor: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (
      typeof cursor === 'object' &&
      cursor !== null &&
      'priority' in cursor &&
      ['P0', 'P1', 'P2'].includes(String(cursor.priority)) &&
      'createdAt' in cursor &&
      typeof cursor.createdAt === 'string' &&
      !Number.isNaN(Date.parse(cursor.createdAt)) &&
      'id' in cursor &&
      typeof cursor.id === 'string'
    )
      return cursor as QueueCursor;
  } catch {
    /* handled below */
  }
  throw new DomainException(ERROR_CODES.INVALID_CURSOR, 'This moderation queue cursor is invalid.');
}

@Injectable()
export class ModerationService {
  private readonly logger = new Logger(ModerationService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly messaging: MessagingGateway,
  ) {}

  async list(query: ModerationReportsQuery) {
    const cursor = query.cursor ? decodeCursor(query.cursor) : undefined;
    const result = await this.database.pool.query<{
      id: string;
      target_type: ReportTargetType;
      target_id: string;
      reported_user_id: string | null;
      reason: string;
      details: string | null;
      evidence_snapshot: Record<string, unknown>;
      severity_tier: ReportSeverityTier;
      status: string;
      created_at: Date;
      reporter_user_id: string | null;
      display_name: string | null;
    }>(
      `SELECT report.id, report.target_type, report.target_id, report.reported_user_id,
        report.reason, report.details, report.evidence_snapshot, report.severity_tier, report.status,
        report.created_at, report.reporter_user_id, reporter_profile.display_name
       FROM reports report LEFT JOIN user_profiles reporter_profile ON reporter_profile.user_id = report.reporter_user_id
       WHERE (($1::varchar IS NULL AND report.status IN ('SUBMITTED', 'UNDER_REVIEW')) OR report.status = $1)
       AND ($2::varchar IS NULL OR report.severity_tier = $2)
       AND ($3::int IS NULL OR (CASE report.severity_tier WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 ELSE 2 END, report.created_at, report.id) > ($3::int, $4::timestamptz, $5::uuid))
       ORDER BY CASE report.severity_tier WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 ELSE 2 END,
         report.created_at ASC, report.id ASC LIMIT $6`,
      [
        query.status ?? null,
        query.tier ?? null,
        cursor ? priority(cursor.priority) : null,
        cursor?.createdAt ?? null,
        cursor?.id ?? null,
        query.limit + 1,
      ],
    );
    const hasMore = result.rows.length > query.limit;
    const rows = result.rows.slice(0, query.limit);
    const last = rows.at(-1);
    return {
      items: rows.map((row) => ({
        reportId: row.id,
        targetType: row.target_type,
        targetId: row.target_id,
        reportedUserId: row.reported_user_id,
        reason: row.reason,
        details: row.details,
        evidenceSnapshot: row.evidence_snapshot,
        severityTier: row.severity_tier,
        status: row.status,
        createdAt: row.created_at,
        reporter: row.reporter_user_id
          ? { userId: row.reporter_user_id, displayName: row.display_name }
          : null,
      })),
      nextCursor:
        hasMore && last
          ? Buffer.from(
              JSON.stringify({
                priority: last.severity_tier,
                createdAt: last.created_at.toISOString(),
                id: last.id,
              }),
            ).toString('base64url')
          : null,
      hasMore,
    };
  }

  async resolve(moderatorId: string, reportId: string, input: ResolveModerationReportInput) {
    const client = await this.database.pool.connect();
    let disconnectedUserId: string | null = null;
    try {
      await client.query('BEGIN');
      const locked = await client.query<{
        id: string;
        target_type: ReportTargetType;
        target_id: string;
        reported_user_id: string | null;
        status: string;
      }>(
        `SELECT id, target_type, target_id, reported_user_id, status FROM reports WHERE id = $1 FOR UPDATE`,
        [reportId],
      );
      const report = locked.rows[0];
      if (!report) throw new DomainException(ERROR_CODES.NOT_FOUND, 'This report is unavailable.');
      if (!['SUBMITTED', 'UNDER_REVIEW'].includes(report.status))
        throw new DomainException(ERROR_CODES.CONFLICT, 'This report has already been resolved.');

      let actionTargetType: ReportTargetType = report.target_type;
      let actionTargetId = report.target_id;
      let expiresAt: Date | null = null;
      if (input.decision === 'HIDE_ACTIVITY' || input.decision === 'CANCEL_ACTIVITY') {
        if (report.target_type !== 'ACTIVITY')
          throw new DomainException(
            ERROR_CODES.BAD_REQUEST,
            'This action is only available for an activity report.',
          );
        actionTargetType = 'ACTIVITY';
        if (input.decision === 'HIDE_ACTIVITY') {
          await client.query(
            `UPDATE activities SET moderation_paused = TRUE, updated_at = NOW() WHERE id = $1`,
            [report.target_id],
          );
        } else {
          const changed = await client.query(
            `UPDATE activities SET status = 'CANCELLED', cancellation_reason = 'MODERATION_TAKEDOWN',
              cancelled_at = NOW(), moderation_paused = TRUE, updated_at = NOW()
             WHERE id = $1 AND status NOT IN ('CANCELLED', 'COMPLETED') RETURNING id`,
            [report.target_id],
          );
          if (!changed.rowCount)
            throw new DomainException(
              ERROR_CODES.CONFLICT,
              'This activity cannot be cancelled in its current state.',
            );
        }
      } else if (
        input.decision === 'WARNING' ||
        input.decision === 'SUSPEND_USER' ||
        input.decision === 'BAN_USER'
      ) {
        const userId = await this.reportedUserId(
          client,
          report.target_type,
          report.target_id,
          report.reported_user_id,
        );
        if (!userId)
          throw new DomainException(
            ERROR_CODES.CONFLICT,
            'This report has no available account to action.',
          );
        actionTargetType = 'USER';
        actionTargetId = userId;
        if (input.decision === 'SUSPEND_USER' || input.decision === 'BAN_USER')
          disconnectedUserId = userId;
        if (input.decision === 'SUSPEND_USER') {
          const hours = input.suspensionHours ?? 24;
          expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
          await client.query(
            `UPDATE users SET status = 'SUSPENDED', suspended_until = $2, status_reason = $3, updated_at = NOW() WHERE id = $1`,
            [userId, expiresAt, input.reason],
          );
          await client.query(
            `UPDATE user_sessions SET revoked_at = NOW(), revoke_reason = 'SUSPENDED' WHERE user_id = $1 AND revoked_at IS NULL`,
            [userId],
          );
        } else if (input.decision === 'BAN_USER') {
          await client.query(
            `UPDATE users SET status = 'BANNED', suspended_until = NULL, status_reason = $2, updated_at = NOW() WHERE id = $1`,
            [userId, input.reason],
          );
          await client.query(
            `UPDATE user_sessions SET revoked_at = NOW(), revoke_reason = 'SUSPENDED' WHERE user_id = $1 AND revoked_at IS NULL`,
            [userId],
          );
        }
      }

      const actionType = input.decision;
      const action = await client.query<{ id: string }>(
        `INSERT INTO moderation_actions (report_id, actor_moderator_id, target_type, target_id, action_type, reason, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          reportId,
          moderatorId,
          actionTargetType,
          actionTargetId,
          actionType,
          input.reason,
          expiresAt,
        ],
      );
      const actionRow = action.rows[0];
      if (!actionRow)
        throw new DomainException(
          ERROR_CODES.INTERNAL_ERROR,
          'The moderation action could not be recorded.',
        );
      const reportStatus = input.decision === 'DISMISS' ? 'CLOSED_NO_VIOLATION' : 'ACTION_TAKEN';
      await client.query(
        `UPDATE reports SET status = $2, assigned_moderator_id = $3, resolved_at = NOW(), reporter_resolution_note = $4 WHERE id = $1`,
        [reportId, reportStatus, moderatorId, input.resolutionNoteForReporter],
      );
      await client.query('COMMIT');
      if (disconnectedUserId) {
        try {
          this.messaging.disconnectUser(disconnectedUserId);
        } catch (error) {
          this.logger.error(
            { err: error, userId: disconnectedUserId },
            'Could not disconnect suspended account sockets; database auth revocation remains active',
          );
        }
      }
      return { reportStatus, actionId: actionRow.id };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async reportedUserId(
    client: PoolClient,
    type: ReportTargetType,
    targetId: string,
    recordedUserId: string | null,
  ): Promise<string | null> {
    if (recordedUserId) return recordedUserId;
    if (type === 'USER') return targetId;
    const tableAndField: Partial<Record<ReportTargetType, string>> = {
      ACTIVITY: 'SELECT host_user_id AS id FROM activities WHERE id = $1',
      MESSAGE: 'SELECT sender_id AS id FROM messages WHERE id = $1',
      COMMUNITY: 'SELECT creator_user_id AS id FROM communities WHERE id = $1',
    };
    const query = tableAndField[type];
    if (!query) return null;
    const result = await client.query<{ id: string | null }>(query, [targetId]);
    return result.rows[0]?.id ?? null;
  }
}
