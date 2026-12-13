import { Injectable } from '@nestjs/common';
import { ERROR_CODES, type ReportTargetType } from '@extroly/contracts';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { DomainException } from '../../common/exceptions/domain.exception';
import { apiPage } from '../../common/pagination/api-page';
import { BlockService } from './block.service';
import { decodeSafetyCursor, encodeSafetyCursor } from './safety-cursor';
import type { CreateReportInput, SafetyReportsQuery } from './dto/safety.dto';

interface TargetEvidence {
  reportedUserId: string | null;
  snapshot: Record<string, unknown>;
}

@Injectable()
export class ReportService {
  constructor(
    private readonly database: DatabaseService,
    private readonly blocks: BlockService,
  ) {}

  async create(reporterId: string, input: CreateReportInput) {
    const targetId = input.targetId.toLowerCase();
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const evidence = await this.captureEvidence(client, reporterId, input.targetType, targetId);
      if (evidence.reportedUserId?.toLowerCase() === reporterId.toLowerCase()) {
        throw new DomainException(
          ERROR_CODES.SELF_REPORT,
          'You cannot report your own content or account.',
        );
      }
      const severityTier =
        input.priorityOverride === 'P0' ||
        ['OFFLINE_INCIDENT', 'SUSPECTED_UNDERAGE'].includes(input.reason)
          ? 'P0'
          : 'P1';
      const attachmentAssetIds = [...new Set(input.attachmentAssetIds ?? [])];
      if (attachmentAssetIds.length > 0) {
        const assets = await client.query<{ id: string }>(
          `SELECT id FROM media_assets
           WHERE id = ANY($1::uuid[])
             AND owner_user_id = $2
             AND status = 'ACTIVE'
             AND purpose = 'REPORT_EVIDENCE'`,
          [attachmentAssetIds, reporterId],
        );
        if (assets.rows.length !== attachmentAssetIds.length) {
          throw new DomainException(
            ERROR_CODES.VALIDATION_ERROR,
            'One or more report evidence photos are invalid or not uploaded.',
          );
        }
      }
      const report = await client.query<{ id: string; created_at: Date }>(
        `INSERT INTO reports (reporter_user_id, target_type, target_id, reported_user_id, reason,
          details, evidence_snapshot, severity_tier)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
         ON CONFLICT (reporter_user_id, target_type, target_id) DO NOTHING
         RETURNING id, created_at`,
        [
          reporterId,
          input.targetType,
          targetId,
          evidence.reportedUserId,
          input.reason,
          input.details ?? null,
          JSON.stringify(evidence.snapshot),
          severityTier,
        ],
      );
      const createdReport = report.rows[0];
      if (!createdReport)
        throw new DomainException(
          ERROR_CODES.ALREADY_REPORTED,
          'You have already reported this item.',
        );

      for (const assetId of attachmentAssetIds) {
        await client.query(
          `INSERT INTO report_attachments (report_id, media_asset_id)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [createdReport.id, assetId],
        );
      }

      let autoBlocked = false;
      if (input.alsoBlockUser && evidence.reportedUserId) {
        autoBlocked = await this.blocks.blockWithin(client, reporterId, evidence.reportedUserId);
      }

      let autoHiddenForReporter = false;
      let autoPaused = false;
      if (input.targetType === 'ACTIVITY') {
        autoHiddenForReporter = true;
        // Serialize the threshold evaluation per activity so concurrent reporters cannot miss
        // the transition or append duplicate automatic pause actions.
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `ACTIVITY:${targetId}`,
        ]);
        const count = await client.query<{ count: number }>(
          `SELECT COUNT(DISTINCT report.reporter_user_id)::int AS count
           FROM reports AS report JOIN users AS reporter ON reporter.id = report.reporter_user_id
           WHERE report.target_type = 'ACTIVITY' AND report.target_id = $1
             AND reporter.deleted_at IS NULL AND reporter.status <> 'DELETED'`,
          [targetId],
        );
        if ((count.rows[0]?.count ?? 0) >= 3) {
          const paused = await client.query(
            `UPDATE activities SET moderation_paused = TRUE, updated_at = NOW()
             WHERE id = $1 AND moderation_paused = FALSE RETURNING id`,
            [targetId],
          );
          autoPaused = paused.rowCount === 1;
          if (autoPaused)
            await client.query(
              `INSERT INTO moderation_actions (report_id, target_type, target_id, action_type, reason)
             VALUES ($1, 'ACTIVITY', $2, 'AUTO_PAUSE_VISIBILITY', 'Three unique non-deleted users reported this activity.')`,
              [createdReport.id, targetId],
            );
        }
      }
      await client.query('COMMIT');
      return {
        reportId: createdReport.id,
        status: 'SUBMITTED' as const,
        severityTier,
        autoBlocked,
        autoHiddenForReporter,
        autoPaused,
        message: 'Your report was submitted for review.',
      };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async listMine(reporterId: string, query: SafetyReportsQuery) {
    const cursor = query.cursor ? decodeSafetyCursor(query.cursor) : undefined;
    const result = await this.database.pool.query<{
      id: string;
      target_type: ReportTargetType;
      target_id: string;
      reason: string;
      status: string;
      reporter_resolution_note: string | null;
      created_at: Date;
    }>(
      `SELECT id, target_type, target_id, reason, status, reporter_resolution_note, created_at
       FROM reports WHERE reporter_user_id = $1
       AND ($2::timestamptz IS NULL OR (created_at, id) < ($2::timestamptz, $3::uuid))
       ORDER BY created_at DESC, id DESC LIMIT $4`,
      [reporterId, cursor?.createdAt ?? null, cursor?.id ?? null, query.limit + 1],
    );
    const hasMore = result.rows.length > query.limit;
    const rows = result.rows.slice(0, query.limit);
    const last = rows.at(-1);
    const items = rows.map((row) => ({
      reportId: row.id,
      targetType: row.target_type,
      targetId: row.target_id,
      reason: row.reason,
      status: row.status,
      reporterResolutionNote: row.reporter_resolution_note,
      createdAt: row.created_at,
    }));
    const nextCursor =
      hasMore && last
        ? encodeSafetyCursor({ createdAt: last.created_at.toISOString(), id: last.id })
        : null;
    return apiPage(items, nextCursor, hasMore);
  }

  private async captureEvidence(
    client: PoolClient,
    reporterId: string,
    type: ReportTargetType,
    id: string,
  ): Promise<TargetEvidence> {
    if (type === 'USER') {
      const result = await client.query(
        `SELECT u.id, p.display_name AS "displayName", p.bio, p.neighborhood_id AS "neighborhoodId"
         FROM users u JOIN user_profiles p ON p.user_id = u.id WHERE u.id = $1 AND u.deleted_at IS NULL`,
        [id],
      );
      const row = result.rows[0];
      if (!row) throw this.targetNotFound();
      return { reportedUserId: row.id, snapshot: { type, ...row } };
    }
    if (type === 'ACTIVITY') {
      const result = await client.query(
        `SELECT a.id, a.host_user_id AS "hostUserId", a.title, a.description, a.venue_name AS "venueName",
          a.venue_address AS "venueAddress", a.meeting_point_instructions AS "meetingPointInstructions",
          a.start_time AS "startTime", a.end_time AS "endTime", a.status
         FROM activities a WHERE a.id = $1 AND a.deleted_at IS NULL`,
        [id],
      );
      const row = result.rows[0];
      if (!row) throw this.targetNotFound();
      const { hostUserId, ...snapshot } = row;
      return { reportedUserId: hostUserId, snapshot: { type, ...snapshot } };
    }
    if (type === 'COMMUNITY') {
      const result = await client.query(
        `SELECT id, creator_user_id AS "creatorUserId", name, description, rules_text AS "rulesText", status
         FROM communities WHERE id = $1 AND deleted_at IS NULL`,
        [id],
      );
      const row = result.rows[0];
      if (!row) throw this.targetNotFound();
      const { creatorUserId, ...snapshot } = row;
      return { reportedUserId: creatorUserId, snapshot: { type, ...snapshot } };
    }
    const target = await client.query<{
      conversation_id: string;
      sender_id: string | null;
      body: string;
      created_at: Date;
    }>(
      `SELECT message.conversation_id, message.sender_id, message.body, message.created_at
       FROM messages message JOIN conversation_members member ON member.conversation_id = message.conversation_id
       WHERE message.id = $1 AND message.deleted_at IS NULL AND member.user_id = $2
         AND member.membership_status = 'ACTIVE'`,
      [id, reporterId],
    );
    const message = target.rows[0];
    if (!message) throw this.targetNotFound();
    const surrounding = await client.query(
      `WITH nearby AS (
         SELECT id, sender_id AS "senderId", body, kind, created_at AS "createdAt",
           ROW_NUMBER() OVER (ORDER BY ABS(EXTRACT(EPOCH FROM (created_at - $2::timestamptz))), created_at) AS distance_rank
         FROM messages WHERE conversation_id = $1 AND deleted_at IS NULL
       ) SELECT id, "senderId", body, kind, "createdAt" FROM nearby
         WHERE distance_rank <= 11 ORDER BY "createdAt"`,
      [message.conversation_id, message.created_at],
    );
    return {
      reportedUserId: message.sender_id,
      snapshot: {
        type,
        messageId: id,
        conversationId: message.conversation_id,
        reportedMessage: { body: message.body, createdAt: message.created_at },
        surroundingMessages: surrounding.rows,
      },
    };
  }

  private targetNotFound() {
    return new DomainException(
      ERROR_CODES.NOT_FOUND,
      'The item you selected is no longer available.',
    );
  }
}
