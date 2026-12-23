import { Injectable } from '@nestjs/common';
import {
  type AdminAnalyticsActivitiesDto,
  type AdminAnalyticsBookingsDto,
  type AdminAnalyticsGrowthDto,
  type AdminAnalyticsOverviewDto,
  type AdminAnalyticsRevenueDto,
  type AdminAnnouncementDto,
  type AdminAnnouncementInput,
  type AdminAuditLogDto,
  type AdminDashboardSummaryDto,
  type AdminPayoutItemDto,
  type AdminReportDetailDto,
  type AdminReportListItemDto,
  type AdminReviewModerationInput,
  type AdminSupportTicketDto,
  type AdminUpdateSettingInput,
  type AdminUserActionInput,
  type AdminUserListItemDto,
  ERROR_CODES,
  type ModerationCaseNoteDto,
  type PlatformSystemSettingDto,
  type ReviewVerificationDecisionInput,
  type SupportTicketStatus,
  type UserVerificationDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { BookingsService } from '../bookings/bookings.service';

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  const raw = String(value).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const safe = /^[=+\-@\t]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

@Injectable()
export class AdminOpsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly bookings: BookingsService,
  ) {}

  async getDashboard(): Promise<AdminDashboardSummaryDto> {
    const [kpiRes, signupsRes, activitiesRes, revRes, hoodsRes] = await Promise.all([
      this.database.pool.query<{
        totalUsers: number;
        activeUsers30d: number;
        verifiedHosts: number;
        totalActivities: number;
        liveActivities: number;
        totalCommunities: number;
        openReports: number;
        p0Reports: number;
        pendingVerifications: number;
        totalBookings: number;
        grossBookingVolumeInr: number;
        platformRevenueInr: number;
        suspendedUsers: number;
        bannedUsers: number;
      }>(`
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL) AS "totalUsers",
          (SELECT COUNT(*)::int FROM users WHERE status = 'ACTIVE' AND deleted_at IS NULL) AS "activeUsers30d",
          (SELECT COUNT(*)::int FROM user_profiles WHERE verified_host_badge = TRUE) AS "verifiedHosts",
          (SELECT COUNT(*)::int FROM activities WHERE deleted_at IS NULL) AS "totalActivities",
          (SELECT COUNT(*)::int FROM activities WHERE deleted_at IS NULL AND status IN ('PUBLISHED','FULL','IN_PROGRESS')) AS "liveActivities",
          (SELECT COUNT(*)::int FROM communities WHERE deleted_at IS NULL) AS "totalCommunities",
          (SELECT COUNT(*)::int FROM reports WHERE status IN ('SUBMITTED','UNDER_REVIEW')) AS "openReports",
          (SELECT COUNT(*)::int FROM reports WHERE status IN ('SUBMITTED','UNDER_REVIEW') AND severity_tier = 'P0') AS "p0Reports",
          (SELECT COUNT(*)::int FROM user_verifications WHERE status IN ('PENDING','UNDER_REVIEW')) AS "pendingVerifications",
          (SELECT COUNT(*)::int FROM experience_bookings WHERE status = 'CONFIRMED') AS "totalBookings",
          (SELECT COALESCE(SUM(total_amount_inr),0)::int FROM experience_bookings WHERE status = 'CONFIRMED') AS "grossBookingVolumeInr",
          (SELECT COALESCE(SUM(platform_fee_inr),0)::int FROM experience_bookings WHERE status = 'CONFIRMED') AS "platformRevenueInr",
          (SELECT COUNT(*)::int FROM users WHERE status = 'SUSPENDED' AND deleted_at IS NULL) AS "suspendedUsers",
          (SELECT COUNT(*)::int FROM users WHERE status = 'BANNED' AND deleted_at IS NULL) AS "bannedUsers"
      `),
      this.database.pool.query<{ date: string; count: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS date,
               COUNT(u.id)::int AS count
        FROM generate_series(NOW() - INTERVAL '13 days', NOW(), INTERVAL '1 day') d
        LEFT JOIN users u ON DATE(u.created_at) = d::date
        GROUP BY d::date ORDER BY d::date ASC
      `),
      this.database.pool.query<{ date: string; count: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS date,
               COUNT(a.id)::int AS count
        FROM generate_series(NOW() - INTERVAL '13 days', NOW(), INTERVAL '1 day') d
        LEFT JOIN activities a ON DATE(a.created_at) = d::date
        GROUP BY d::date ORDER BY d::date ASC
      `),
      this.database.pool.query<{ date: string; amountInr: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS date,
               COALESCE(SUM(eb.total_amount_inr), 0)::int AS "amountInr"
        FROM generate_series(NOW() - INTERVAL '13 days', NOW(), INTERVAL '1 day') d
        LEFT JOIN experience_bookings eb ON DATE(eb.created_at) = d::date AND eb.status = 'CONFIRMED'
        GROUP BY d::date ORDER BY d::date ASC
      `),
      this.database.pool.query<{ name: string; count: number }>(`
        SELECT n.name, COUNT(a.id)::int AS count
        FROM neighborhoods n
        LEFT JOIN activities a ON a.neighborhood_id = n.id AND a.deleted_at IS NULL
        WHERE n.is_active = TRUE
        GROUP BY n.id, n.name
        ORDER BY count DESC, n.name ASC
        LIMIT 8
      `),
    ]);

    return {
      metrics: kpiRes.rows[0] as (typeof kpiRes.rows)[0],
      trends: {
        dailySignups: signupsRes.rows,
        dailyActivities: activitiesRes.rows,
        dailyRevenueInr: revRes.rows,
        topNeighborhoods: hoodsRes.rows,
      },
    };
  }

  async listUsers(query: {
    q?: string;
    status?: string;
    role?: string;
    onlyHosts?: boolean;
  }): Promise<AdminUserListItemDto[]> {
    const params: unknown[] = [];
    const clauses = [`u.deleted_at IS NULL`];
    if (query.q && query.q.trim()) {
      params.push(`%${query.q.trim().toLowerCase()}%`);
      clauses.push(
        `(LOWER(u.email) LIKE $${params.length} OR LOWER(p.display_name) LIKE $${params.length})`,
      );
    }
    if (query.status) {
      params.push(query.status);
      clauses.push(`u.status = $${params.length}`);
    }
    if (query.role) {
      params.push(query.role);
      clauses.push(`u.role = $${params.length}`);
    }
    if (query.onlyHosts) {
      clauses.push(`(p.hosted_completed_count > 0 OR p.verified_host_badge = TRUE)`);
    }

    const res = await this.database.pool.query<{
      id: string;
      email: string;
      displayName: string;
      neighborhoodName: string | null;
      role: AdminUserListItemDto['role'];
      status: AdminUserListItemDto['status'];
      suspendedUntil: Date | string | null;
      statusReason: string | null;
      emailVerified: boolean;
      isVerifiedIdentity: boolean;
      verifiedHostBadge: boolean;
      hostedCompletedCount: number;
      attendedCount: number;
      ratingAvg: string | number | null;
      createdAt: Date | string;
    }>(
      `SELECT u.id,
              u.email,
              p.display_name AS "displayName",
              n.name AS "neighborhoodName",
              u.role,
              u.status,
              u.suspended_until AS "suspendedUntil",
              u.status_reason AS "statusReason",
              (u.email_verified_at IS NOT NULL) AS "emailVerified",
              p.is_verified_identity AS "isVerifiedIdentity",
              p.verified_host_badge AS "verifiedHostBadge",
              p.hosted_completed_count AS "hostedCompletedCount",
              p.attended_count AS "attendedCount",
              p.rating_avg AS "ratingAvg",
              u.created_at AS "createdAt"
       FROM users u
       INNER JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY u.created_at DESC
       LIMIT 100`,
      params,
    );

    return res.rows.map((r) => ({
      ...r,
      suspendedUntil: toIso(r.suspendedUntil),
      ratingAvg: r.ratingAvg !== null ? Number(r.ratingAvg) : null,
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
    }));
  }

  async inspectUser(userId: string) {
    const [usersList, recentActivities, verifications, reportStats, actionsRes] = await Promise.all([
      this.listUsers({}).then((rows) => rows.filter((r) => r.id === userId)),
      this.database.pool.query(
        `SELECT id, title, status, start_time AS "startTime", joined_count AS "joinedCount", max_participants AS "maxParticipants"
         FROM activities WHERE host_user_id = $1 AND deleted_at IS NULL
         ORDER BY created_at DESC LIMIT 12`,
        [userId],
      ),
      this.database.pool.query(
        `SELECT id, verification_type AS "verificationType", status, document_type AS "documentType",
                document_last4 AS "documentLast4", submitted_at AS "submittedAt", reviewed_at AS "reviewedAt"
         FROM user_verifications WHERE user_id = $1 ORDER BY submitted_at DESC LIMIT 5`,
        [userId],
      ),
      this.database.pool.query<{ filed: number; received: number }>(
        `SELECT
           (SELECT COUNT(*)::int FROM reports WHERE reporter_user_id = $1) AS filed,
           (SELECT COUNT(*)::int FROM reports WHERE reported_user_id = $1) AS received`,
        [userId],
      ),
      this.database.pool.query(
        `SELECT ma.id,
                ma.action_type AS "actionType",
                ma.reason,
                ma.expires_at AS "expiresAt",
                ma.created_at AS "createdAt",
                p.display_name AS "actorName"
         FROM moderation_actions ma
         LEFT JOIN user_profiles p ON p.user_id = ma.actor_moderator_id
         WHERE ma.target_id = $1
            OR ma.report_id IN (SELECT id FROM reports WHERE reported_user_id = $1)
         ORDER BY ma.created_at DESC
         LIMIT 20`,
        [userId],
      ),
    ]);
    const user = usersList[0];
    if (!user) throw new DomainException(ERROR_CODES.NOT_FOUND, 'User not found.');
    return {
      user,
      hostedActivities: recentActivities.rows,
      verifications: verifications.rows,
      reportStats: reportStats.rows[0] ?? { filed: 0, received: 0 },
      moderationActions: actionsRes.rows,
    };
  }

  async exportUsersCsv(query: {
    q?: string;
    status?: string;
    role?: string;
    onlyHosts?: boolean;
  }): Promise<string> {
    const rows = await this.listUsers(query);
    const header = [
      'id',
      'email',
      'displayName',
      'neighborhoodName',
      'role',
      'status',
      'emailVerified',
      'isVerifiedIdentity',
      'verifiedHostBadge',
      'hostedCompletedCount',
      'attendedCount',
      'ratingAvg',
      'createdAt',
    ].join(',');
    const lines = rows.map((u) =>
      [
        escapeCsvCell(u.id),
        escapeCsvCell(u.email),
        escapeCsvCell(u.displayName),
        escapeCsvCell(u.neighborhoodName ?? ''),
        escapeCsvCell(u.role),
        escapeCsvCell(u.status),
        escapeCsvCell(u.emailVerified),
        escapeCsvCell(u.isVerifiedIdentity),
        escapeCsvCell(u.verifiedHostBadge),
        escapeCsvCell(u.hostedCompletedCount),
        escapeCsvCell(u.attendedCount),
        escapeCsvCell(u.ratingAvg ?? ''),
        escapeCsvCell(u.createdAt),
      ].join(','),
    );
    return [header, ...lines].join('\r\n');
  }

  async actOnUser(adminUserId: string, targetUserId: string, input: AdminUserActionInput) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query<{ status: string; role: string }>(
        `SELECT status, role FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [targetUserId],
      );
      if (existing.rows.length === 0) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'User not found.');
      }

      const suspendedUntil =
        input.status === 'SUSPENDED'
          ? new Date(Date.now() + (input.suspendHours ?? 72) * 3_600_000)
          : null;

      await client.query(
        `UPDATE users
         SET status = COALESCE($2, status),
             role = COALESCE($3, role),
             status_reason = $4,
             suspended_until = CASE
               WHEN $2 = 'SUSPENDED' THEN $5::timestamptz
               WHEN $2 = 'ACTIVE' THEN NULL
               ELSE suspended_until
             END,
             updated_at = NOW()
         WHERE id = $1`,
        [targetUserId, input.status ?? null, input.role ?? null, input.reason, suspendedUntil],
      );

      if (input.status === 'SUSPENDED' || input.status === 'BANNED') {
        await client.query(
          `UPDATE user_sessions
           SET revoked_at = NOW(), revoke_reason = 'SUSPENDED'
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [targetUserId],
        );
      }

      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'USER', $3, $4::jsonb)`,
        [
          adminUserId,
          input.status ? `USER_SET_${input.status}` : `USER_ROLE_${input.role ?? 'UPDATED'}`,
          targetUserId,
          JSON.stringify({
            status: input.status ?? null,
            role: input.role ?? null,
            reason: input.reason,
          }),
        ],
      );

      await client.query('COMMIT');
      return { updated: true };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listVerifications(query: { status?: string; type?: string }): Promise<UserVerificationDto[]> {
    const params: unknown[] = [];
    const clauses = ['TRUE'];
    if (query.status) {
      params.push(query.status);
      clauses.push(`uv.status = $${params.length}`);
    }
    if (query.type) {
      params.push(query.type);
      clauses.push(`uv.verification_type = $${params.length}`);
    }
    const res = await this.database.pool.query<{
      id: string;
      userId: string;
      userDisplayName: string;
      userEmail: string;
      verificationType: UserVerificationDto['verificationType'];
      status: UserVerificationDto['status'];
      documentType: UserVerificationDto['documentType'];
      documentLast4: string;
      documentUrl: string | null;
      selfieUrl: string | null;
      notes: string | null;
      rejectionReason: string | null;
      submittedAt: Date | string;
      reviewedAt: Date | string | null;
    }>(
      `SELECT uv.id,
              uv.user_id AS "userId",
              p.display_name AS "userDisplayName",
              u.email AS "userEmail",
              uv.verification_type AS "verificationType",
              uv.status,
              uv.document_type AS "documentType",
              uv.document_last4 AS "documentLast4",
              ma_doc.public_url AS "documentUrl",
              ma_selfie.public_url AS "selfieUrl",
              uv.notes,
              uv.rejection_reason AS "rejectionReason",
              uv.submitted_at AS "submittedAt",
              uv.reviewed_at AS "reviewedAt"
       FROM user_verifications uv
       INNER JOIN users u ON u.id = uv.user_id
       INNER JOIN user_profiles p ON p.user_id = uv.user_id
       LEFT JOIN media_assets ma_doc ON ma_doc.id = uv.document_asset_id AND ma_doc.status = 'ACTIVE'
       LEFT JOIN media_assets ma_selfie ON ma_selfie.id = uv.selfie_asset_id AND ma_selfie.status = 'ACTIVE'
       WHERE ${clauses.join(' AND ')}
       ORDER BY (uv.status = 'PENDING') DESC, uv.submitted_at DESC
       LIMIT 100`,
      params,
    );
    return res.rows.map((r) => ({
      ...r,
      submittedAt: toIso(r.submittedAt) ?? new Date().toISOString(),
      reviewedAt: toIso(r.reviewedAt),
    }));
  }

  async decideVerification(
    adminUserId: string,
    verificationId: string,
    input: ReviewVerificationDecisionInput,
  ) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query<{
        id: string;
        user_id: string;
        verification_type: string;
      }>(`SELECT id, user_id, verification_type FROM user_verifications WHERE id = $1 FOR UPDATE`, [
        verificationId,
      ]);
      const row = existing.rows[0];
      if (!row) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Verification request not found.');

      await client.query(
        `UPDATE user_verifications
         SET status = $2,
             rejection_reason = $3,
             reviewed_by_admin_id = $4,
             reviewed_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [verificationId, input.decision, input.rejectionReason ?? null, adminUserId],
      );

      if (input.decision === 'APPROVED') {
        if (row.verification_type === 'IDENTITY_KYC') {
          await client.query(
            `UPDATE user_profiles SET is_verified_identity = TRUE WHERE user_id = $1`,
            [row.user_id],
          );
        } else {
          await client.query(
            `UPDATE user_profiles
             SET is_verified_identity = TRUE, verified_host_badge = TRUE
             WHERE user_id = $1`,
            [row.user_id],
          );
        }
      }

      await client.query(
        `INSERT INTO notifications (recipient_user_id, actor_user_id, category, type, title, body, target_type, deep_link_path)
         VALUES ($1, $2, 'SAFETY', 'VERIFICATION_DECISION', $3, $4, 'PROFILE', '/verification')`,
        [
          row.user_id,
          adminUserId,
          input.decision === 'APPROVED' ? 'Verification Approved' : 'Verification Update',
          input.decision === 'APPROVED'
            ? 'Your verified trust badge is now active on your profile.'
            : input.rejectionReason || 'Please re-submit clear document details.',
        ],
      );

      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'VERIFICATION', $3, $4::jsonb)`,
        [
          adminUserId,
          `VERIFICATION_${input.decision}`,
          verificationId,
          JSON.stringify({ userId: row.user_id, type: row.verification_type }),
        ],
      );

      await client.query('COMMIT');
      return { decided: true, status: input.decision };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listActivities(query: { q?: string; status?: string; paidOnly?: boolean }) {
    const params: unknown[] = [];
    const clauses = [`a.deleted_at IS NULL`];
    if (query.q && query.q.trim()) {
      params.push(`%${query.q.trim().toLowerCase()}%`);
      clauses.push(`(LOWER(a.title) LIKE $${params.length} OR LOWER(a.venue_name) LIKE $${params.length})`);
    }
    if (query.status) {
      params.push(query.status);
      clauses.push(`a.status = $${params.length}`);
    }
    if (query.paidOnly) {
      clauses.push(`(a.cost_type = 'PAID_EXPERIENCE' OR a.is_paid_experience = TRUE)`);
    }
    const res = await this.database.pool.query(
      `SELECT a.id,
              a.title,
              a.status,
              a.cost_type AS "costType",
              a.cost_amount_inr AS "costAmountInr",
              a.moderation_paused AS "moderationPaused",
              a.joined_count AS "joinedCount",
              a.max_participants AS "maxParticipants",
              a.start_time AS "startTime",
              a.venue_name AS "venueName",
              n.name AS "neighborhoodName",
              c.name AS "categoryName",
              p.display_name AS "hostName",
              a.host_user_id AS "hostUserId",
              a.created_at AS "createdAt"
       FROM activities a
       INNER JOIN neighborhoods n ON n.id = a.neighborhood_id
       INNER JOIN activity_categories c ON c.id = a.category_id
       INNER JOIN user_profiles p ON p.user_id = a.host_user_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY a.created_at DESC
       LIMIT 100`,
      params,
    );
    return res.rows;
  }

  async moderateActivity(
    adminUserId: string,
    activityId: string,
    input: { action: 'PAUSE' | 'RESTORE' | 'CANCEL'; reason: string },
  ) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      if (input.action === 'PAUSE') {
        await client.query(
          `UPDATE activities SET moderation_paused = TRUE, updated_at = NOW() WHERE id = $1`,
          [activityId],
        );
      } else if (input.action === 'RESTORE') {
        await client.query(
          `UPDATE activities SET moderation_paused = FALSE, updated_at = NOW() WHERE id = $1`,
          [activityId],
        );
      } else {
        await client.query(
          `UPDATE activities
           SET status = 'CANCELLED',
               cancellation_reason = 'MODERATION_TAKEDOWN',
               cancellation_note = $2,
               cancelled_at = NOW(),
               moderation_paused = TRUE,
               updated_at = NOW()
           WHERE id = $1`,
          [activityId, input.reason.slice(0, 240)],
        );
      }
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'ACTIVITY', $3, $4::jsonb)`,
        [adminUserId, `ACTIVITY_${input.action}`, activityId, JSON.stringify({ reason: input.reason })],
      );
      await client.query('COMMIT');
      return { updated: true };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listBookings() {
    const res = await this.database.pool.query(
      `SELECT eb.id,
              eb.booking_code AS "bookingCode",
              eb.status,
              eb.seats,
              eb.total_amount_inr AS "totalAmountInr",
              eb.platform_fee_inr AS "platformFeeInr",
              eb.payment_method AS "paymentMethod",
              eb.created_at AS "createdAt",
              a.title AS "activityTitle",
              u_guest.email AS "guestEmail",
              p_guest.display_name AS "guestName",
              p_host.display_name AS "hostName"
       FROM experience_bookings eb
       INNER JOIN activities a ON a.id = eb.activity_id
       INNER JOIN users u_guest ON u_guest.id = eb.user_id
       INNER JOIN user_profiles p_guest ON p_guest.user_id = eb.user_id
       INNER JOIN user_profiles p_host ON p_host.user_id = a.host_user_id
       ORDER BY eb.created_at DESC
       LIMIT 100`,
    );
    return res.rows;
  }

  async listCommunities() {
    const res = await this.database.pool.query(
      `SELECT cm.id,
              cm.slug,
              cm.name,
              cm.status,
              cm.join_policy AS "joinPolicy",
              cm.is_seed_curated AS "isSeedCurated",
              cm.member_count AS "memberCount",
              c.name AS "categoryName",
              n.name AS "neighborhoodName",
              cm.created_at AS "createdAt"
       FROM communities cm
       INNER JOIN activity_categories c ON c.id = cm.category_id
       LEFT JOIN neighborhoods n ON n.id = cm.neighborhood_id
       WHERE cm.deleted_at IS NULL
       ORDER BY cm.member_count DESC, cm.created_at DESC
       LIMIT 100`,
    );
    return res.rows;
  }

  async updateCommunityStatus(
    adminUserId: string,
    communityId: string,
    status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED',
  ) {
    await this.database.pool.query(
      `UPDATE communities SET status = $2, updated_at = NOW() WHERE id = $1`,
      [communityId, status],
    );
    await this.database.pool.query(
      `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
       VALUES ($1, $2, 'COMMUNITY', $3, $4::jsonb)`,
      [adminUserId, `COMMUNITY_${status}`, communityId, JSON.stringify({ status })],
    );
    return { updated: true, status };
  }

  async listReviews() {
    const res = await this.database.pool.query(
      `SELECT r.id,
              r.activity_id AS "activityId",
              a.title AS "activityTitle",
              r.rating,
              r.comment,
              r.moderation_status AS "moderationStatus",
              r.created_at AS "createdAt",
              p_rev.display_name AS "reviewerName",
              p_host.display_name AS "hostName"
       FROM activity_reviews r
       INNER JOIN activities a ON a.id = r.activity_id
       INNER JOIN user_profiles p_rev ON p_rev.user_id = r.reviewer_user_id
       INNER JOIN user_profiles p_host ON p_host.user_id = r.host_user_id
       ORDER BY (r.moderation_status = 'FLAGGED') DESC, r.created_at DESC
       LIMIT 100`,
    );
    return res.rows;
  }

  async moderateReview(
    adminUserId: string,
    reviewId: string,
    input: AdminReviewModerationInput,
  ) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const updated = await client.query<{ activity_id: string; host_user_id: string }>(
        `UPDATE activity_reviews
         SET moderation_status = $2, updated_at = NOW()
         WHERE id = $1
         RETURNING activity_id, host_user_id`,
        [reviewId, input.moderationStatus],
      );
      const row = updated.rows[0];
      if (!row) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Review not found.');

      await client.query(
        `UPDATE activities a
         SET rating_avg = agg.avg_rating, review_count = agg.cnt
         FROM (
           SELECT ROUND(AVG(rating)::numeric, 2) AS avg_rating, COUNT(*)::int AS cnt
           FROM activity_reviews WHERE activity_id = $1 AND moderation_status = 'VISIBLE'
         ) agg WHERE a.id = $1`,
        [row.activity_id],
      );
      await client.query(
        `UPDATE user_profiles p
         SET rating_avg = agg.avg_rating, review_count = agg.cnt
         FROM (
           SELECT ROUND(AVG(rating)::numeric, 2) AS avg_rating, COUNT(*)::int AS cnt
           FROM activity_reviews WHERE host_user_id = $1 AND moderation_status = 'VISIBLE'
         ) agg WHERE p.user_id = $1`,
        [row.host_user_id],
      );
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'REVIEW', $3, $4::jsonb)`,
        [
          adminUserId,
          `REVIEW_${input.moderationStatus}`,
          reviewId,
          JSON.stringify({ reason: input.reason ?? null }),
        ],
      );
      await client.query('COMMIT');
      return { updated: true };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listAnnouncements(): Promise<AdminAnnouncementDto[]> {
    const res = await this.database.pool.query<{
      id: string;
      title: string;
      body: string;
      targetAudience: AdminAnnouncementDto['targetAudience'];
      deepLinkPath: string | null;
      recipientsCount: number;
      sentAt: Date | string;
    }>(
      `SELECT id,
              title,
              body,
              target_audience AS "targetAudience",
              deep_link_path AS "deepLinkPath",
              recipients_count AS "recipientsCount",
              sent_at AS "sentAt"
       FROM platform_announcements
       ORDER BY sent_at DESC
       LIMIT 40`,
    );
    return res.rows.map((r) => ({
      ...r,
      sentAt: toIso(r.sentAt) ?? new Date().toISOString(),
    }));
  }

  async broadcastAnnouncement(
    adminUserId: string,
    input: AdminAnnouncementInput,
  ): Promise<AdminAnnouncementDto> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      let audienceWhere = `u.status = 'ACTIVE' AND u.deleted_at IS NULL`;
      if (input.targetAudience === 'HOSTS') {
        audienceWhere += ` AND EXISTS (SELECT 1 FROM activities a WHERE a.host_user_id = u.id)`;
      } else if (input.targetAudience === 'NEW_USERS') {
        audienceWhere += ` AND u.created_at >= NOW() - INTERVAL '14 days'`;
      }

      const usersRes = await client.query<{ id: string }>(
        `SELECT u.id FROM users u WHERE ${audienceWhere} LIMIT 1000`,
      );
      const count = usersRes.rows.length;
      if (count > 0) {
        await client.query(
          `INSERT INTO notifications (recipient_user_id, actor_user_id, category, type, title, body, deep_link_path)
           SELECT uid, $1, 'ACTIVITIES', 'PLATFORM_ANNOUNCEMENT', $2, $3, $4
           FROM unnest($5::uuid[]) AS uid`,
          [
            adminUserId,
            input.title.slice(0, 100),
            input.body.slice(0, 240),
            input.deepLinkPath?.startsWith('/') ? input.deepLinkPath.slice(0, 160) : '/(tabs)',
            usersRes.rows.map((r) => r.id),
          ],
        );
      }

      const inserted = await client.query<{
        id: string;
        title: string;
        body: string;
        targetAudience: AdminAnnouncementDto['targetAudience'];
        deepLinkPath: string | null;
        recipientsCount: number;
        sentAt: Date | string;
      }>(
        `INSERT INTO platform_announcements (
           admin_user_id, title, body, target_audience, deep_link_path, recipients_count
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, title, body, target_audience AS "targetAudience",
                   deep_link_path AS "deepLinkPath", recipients_count AS "recipientsCount", sent_at AS "sentAt"`,
        [adminUserId, input.title, input.body, input.targetAudience, input.deepLinkPath ?? null, count],
      );

      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, 'ANNOUNCEMENT_BROADCAST', 'ANNOUNCEMENT', $2, $3::jsonb)`,
        [
          adminUserId,
          inserted.rows[0]?.id ?? null,
          JSON.stringify({ targetAudience: input.targetAudience, recipientsCount: count }),
        ],
      );
      await client.query('COMMIT');
      const row = inserted.rows[0];
      if (!row) {
        throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not save moderation note.');
      }
      return {
        ...row,
        sentAt: toIso(row.sentAt) ?? new Date().toISOString(),
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listAuditLogs(q?: string): Promise<AdminAuditLogDto[]> {
    const params: unknown[] = [];
    let where = 'TRUE';
    if (q && q.trim()) {
      params.push(`%${q.trim().toLowerCase()}%`);
      where = `(LOWER(l.action) LIKE $1 OR LOWER(l.resource_type) LIKE $1 OR LOWER(p.display_name) LIKE $1)`;
    }
    const res = await this.database.pool.query<{
      id: string;
      adminUserId: string;
      adminName: string;
      action: string;
      resourceType: string;
      resourceId: string | null;
      metadata: Record<string, unknown>;
      createdAt: Date | string;
    }>(
      `SELECT l.id,
              l.admin_user_id AS "adminUserId",
              p.display_name AS "adminName",
              l.action,
              l.resource_type AS "resourceType",
              l.resource_id AS "resourceId",
              l.metadata,
              l.created_at AS "createdAt"
       FROM admin_audit_logs l
       INNER JOIN user_profiles p ON p.user_id = l.admin_user_id
       WHERE ${where}
       ORDER BY l.created_at DESC
       LIMIT 100`,
      params,
    );
    return res.rows.map((r) => ({
      ...r,
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
    }));
  }

  async listSettings(): Promise<PlatformSystemSettingDto[]> {
    const res = await this.database.pool.query<{
      key: string;
      valueJson: unknown;
      description: string | null;
      updatedAt: Date | string;
    }>(
      `SELECT key, value_json AS "valueJson", description, updated_at AS "updatedAt"
       FROM platform_system_settings
       ORDER BY key ASC`,
    );
    return res.rows.map((r) => ({
      ...r,
      updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
    }));
  }

  async updateSetting(adminUserId: string, input: AdminUpdateSettingInput): Promise<PlatformSystemSettingDto> {
    const res = await this.database.pool.query<{
      key: string;
      valueJson: unknown;
      description: string | null;
      updatedAt: Date | string;
    }>(
      `INSERT INTO platform_system_settings (key, value_json, updated_by_admin_id, updated_at)
       VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (key) DO UPDATE
       SET value_json = EXCLUDED.value_json,
           updated_by_admin_id = EXCLUDED.updated_by_admin_id,
           updated_at = NOW()
       RETURNING key, value_json AS "valueJson", description, updated_at AS "updatedAt"`,
      [input.key, JSON.stringify(input.valueJson), adminUserId],
    );
    await this.database.pool.query(
      `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, metadata)
       VALUES ($1, 'SETTING_UPDATED', 'SYSTEM_SETTING', $2::jsonb)`,
      [adminUserId, JSON.stringify({ key: input.key, value: input.valueJson })],
    );
    const row = res.rows[0];
    if (!row) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Setting update failed.');
    return {
      ...row,
      updatedAt: toIso(row.updatedAt) ?? new Date().toISOString(),
    };
  }

  async listReports(query: {
    status?: string;
    tier?: string;
    targetType?: string;
  }): Promise<AdminReportListItemDto[]> {
    const params: unknown[] = [];
    const clauses = ['TRUE'];
    if (query.status) {
      params.push(query.status);
      clauses.push(`r.status = $${params.length}`);
    }
    if (query.tier) {
      params.push(query.tier);
      clauses.push(`r.severity_tier = $${params.length}`);
    }
    if (query.targetType) {
      params.push(query.targetType);
      clauses.push(`r.target_type = $${params.length}`);
    }

    const res = await this.database.pool.query<{
      id: string;
      targetType: AdminReportListItemDto['targetType'];
      targetId: string;
      reportedUserId: string | null;
      reportedUserName: string | null;
      reporterUserId: string | null;
      reporterName: string | null;
      reason: string;
      details: string | null;
      severityTier: AdminReportListItemDto['severityTier'];
      status: AdminReportListItemDto['status'];
      attachmentsCount: number;
      notesCount: number;
      createdAt: Date | string;
      resolvedAt: Date | string | null;
    }>(
      `SELECT r.id,
              r.target_type AS "targetType",
              r.target_id AS "targetId",
              r.reported_user_id AS "reportedUserId",
              p_repd.display_name AS "reportedUserName",
              r.reporter_user_id AS "reporterUserId",
              p_rep.display_name AS "reporterName",
              r.reason,
              r.details,
              r.severity_tier AS "severityTier",
              r.status,
              (SELECT COUNT(*)::int FROM report_attachments ra WHERE ra.report_id = r.id) AS "attachmentsCount",
              (SELECT COUNT(*)::int FROM moderation_case_notes mcn WHERE mcn.report_id = r.id) AS "notesCount",
              r.created_at AS "createdAt",
              r.resolved_at AS "resolvedAt"
       FROM reports r
       LEFT JOIN user_profiles p_rep ON p_rep.user_id = r.reporter_user_id
       LEFT JOIN user_profiles p_repd ON p_repd.user_id = r.reported_user_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY CASE r.severity_tier WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 ELSE 2 END,
                (r.status IN ('SUBMITTED', 'UNDER_REVIEW')) DESC,
                r.created_at DESC
       LIMIT 120`,
      params,
    );

    return res.rows.map((r) => ({
      ...r,
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
      resolvedAt: toIso(r.resolvedAt),
    }));
  }

  async getReportDetail(reportId: string): Promise<AdminReportDetailDto> {
    const [reportRes, attachmentsRes, actionsRes, notesRes] = await Promise.all([
      this.database.pool.query<{
        id: string;
        targetType: AdminReportDetailDto['targetType'];
        targetId: string;
        reportedUserId: string | null;
        reportedUserName: string | null;
        reporterUserId: string | null;
        reporterName: string | null;
        reason: string;
        details: string | null;
        severityTier: AdminReportDetailDto['severityTier'];
        status: AdminReportDetailDto['status'];
        evidenceSnapshot: Record<string, unknown>;
        reporterResolutionNote: string | null;
        assignedModeratorId: string | null;
        createdAt: Date | string;
        resolvedAt: Date | string | null;
      }>(
        `SELECT r.id,
                r.target_type AS "targetType",
                r.target_id AS "targetId",
                r.reported_user_id AS "reportedUserId",
                p_repd.display_name AS "reportedUserName",
                r.reporter_user_id AS "reporterUserId",
                p_rep.display_name AS "reporterName",
                r.reason,
                r.details,
                r.severity_tier AS "severityTier",
                r.status,
                r.evidence_snapshot AS "evidenceSnapshot",
                r.reporter_resolution_note AS "reporterResolutionNote",
                r.assigned_moderator_id AS "assignedModeratorId",
                r.created_at AS "createdAt",
                r.resolved_at AS "resolvedAt"
         FROM reports r
         LEFT JOIN user_profiles p_rep ON p_rep.user_id = r.reporter_user_id
         LEFT JOIN user_profiles p_repd ON p_repd.user_id = r.reported_user_id
         WHERE r.id = $1
         LIMIT 1`,
        [reportId],
      ),
      this.database.pool.query<{
        id: string;
        mediaAssetId: string;
        url: string;
        mimeType: string;
      }>(
        `SELECT ra.id,
                ra.media_asset_id AS "mediaAssetId",
                ma.public_url AS url,
                ma.mime_type AS "mimeType"
         FROM report_attachments ra
         INNER JOIN media_assets ma ON ma.id = ra.media_asset_id
         WHERE ra.report_id = $1
         ORDER BY ra.created_at ASC`,
        [reportId],
      ),
      this.database.pool.query<{
        id: string;
        actionType: string;
        reason: string;
        actorName: string | null;
        expiresAt: Date | string | null;
        createdAt: Date | string;
      }>(
        `SELECT ma.id,
                ma.action_type AS "actionType",
                ma.reason,
                p.display_name AS "actorName",
                ma.expires_at AS "expiresAt",
                ma.created_at AS "createdAt"
         FROM moderation_actions ma
         LEFT JOIN user_profiles p ON p.user_id = ma.actor_moderator_id
         WHERE ma.report_id = $1
         ORDER BY ma.created_at DESC`,
        [reportId],
      ),
      this.database.pool.query<{
        id: string;
        reportId: string;
        authorModeratorId: string;
        authorName: string | null;
        note: string;
        createdAt: Date | string;
      }>(
        `SELECT mcn.id,
                mcn.report_id AS "reportId",
                mcn.author_moderator_id AS "authorModeratorId",
                p.display_name AS "authorName",
                mcn.note,
                mcn.created_at AS "createdAt"
         FROM moderation_case_notes mcn
         LEFT JOIN user_profiles p ON p.user_id = mcn.author_moderator_id
         WHERE mcn.report_id = $1
         ORDER BY mcn.created_at ASC`,
        [reportId],
      ),
    ]);

    const row = reportRes.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Report case not found.');
    }

    return {
      ...row,
      attachmentsCount: attachmentsRes.rows.length,
      notesCount: notesRes.rows.length,
      createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
      resolvedAt: toIso(row.resolvedAt),
      attachments: attachmentsRes.rows,
      actions: actionsRes.rows.map((a) => ({
        ...a,
        expiresAt: toIso(a.expiresAt),
        createdAt: toIso(a.createdAt) ?? new Date().toISOString(),
      })),
      notes: notesRes.rows.map((n) => ({
        id: n.id,
        reportId: n.reportId,
        authorModeratorId: n.authorModeratorId,
        authorName: n.authorName ?? undefined,
        note: n.note,
        createdAt: toIso(n.createdAt) ?? new Date().toISOString(),
      })),
    };
  }

  async addReportNote(
    adminUserId: string,
    reportId: string,
    note: string,
  ): Promise<ModerationCaseNoteDto> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM reports WHERE id = $1 LIMIT 1`,
        [reportId],
      );
      if (existing.rows.length === 0) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Report case not found.');
      }

      const inserted = await client.query<{
        id: string;
        reportId: string;
        authorModeratorId: string;
        note: string;
        createdAt: Date | string;
      }>(
        `INSERT INTO moderation_case_notes (report_id, author_moderator_id, note)
         VALUES ($1, $2, $3)
         RETURNING id, report_id AS "reportId", author_moderator_id AS "authorModeratorId",
                   note, created_at AS "createdAt"`,
        [reportId, adminUserId, note],
      );
      const prof = await client.query<{ displayName: string }>(
        `SELECT display_name AS "displayName" FROM user_profiles WHERE user_id = $1 LIMIT 1`,
        [adminUserId],
      );

      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, 'REPORT_NOTE_ADDED', 'REPORT', $2, $3::jsonb)`,
        [adminUserId, reportId, JSON.stringify({ noteId: inserted.rows[0]?.id })],
      );
      await client.query('COMMIT');
      const row = inserted.rows[0];
      if (!row) {
        throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not save moderation note.');
      }
      return {
        id: row.id,
        reportId: row.reportId,
        authorModeratorId: row.authorModeratorId,
        authorName: prof.rows[0]?.displayName,
        note: row.note,
        createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async bulkRefundSafetyIncident(
    adminUserId: string,
    reportId: string,
    input: { reason: string; activityId?: string },
  ) {
    const client = await this.database.pool.connect();
    let targetActivityId: string | null;
    let refundTargets: Array<{ id: string; user_id: string }> = [];
    try {
      await client.query('BEGIN');
      const reportRes = await client.query<{
        id: string;
        target_type: string;
        target_id: string;
        status: string;
      }>(
        `SELECT id, target_type, target_id, status FROM reports WHERE id = $1 FOR UPDATE`,
        [reportId],
      );
      const report = reportRes.rows[0];
      if (!report) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Incident report not found.');
      }

      targetActivityId =
        input.activityId ?? (report.target_type === 'ACTIVITY' ? report.target_id : null);

      if (targetActivityId) {
        const bookingsRes = await client.query<{ id: string; user_id: string }>(
          `SELECT id, user_id
           FROM experience_bookings
           WHERE activity_id = $1
             AND (status = 'CONFIRMED' OR (status = 'REFUND_REQUESTED' AND provider_refund_status = 'FAILED'))
           ORDER BY id
           FOR UPDATE`,
          [targetActivityId],
        );
        refundTargets = bookingsRes.rows;

        await client.query(
          `UPDATE activities
           SET status = CASE WHEN status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS') THEN 'CANCELLED' ELSE status END,
               cancellation_reason = CASE WHEN status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS') THEN 'MODERATION_TAKEDOWN' ELSE cancellation_reason END,
               cancellation_note = CASE WHEN status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS') THEN $2 ELSE cancellation_note END,
               cancelled_at = CASE WHEN status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS') THEN NOW() ELSE cancelled_at END,
               moderation_paused = TRUE,
               updated_at = NOW()
           WHERE id = $1`,
          [targetActivityId, input.reason.slice(0, 240)],
        );
      }

      await client.query(
        `INSERT INTO moderation_actions (report_id, actor_moderator_id, target_type, target_id, action_type, reason)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          reportId,
          adminUserId,
          targetActivityId ? 'ACTIVITY' : report.target_type,
          targetActivityId ?? report.target_id,
          targetActivityId ? 'CANCEL_ACTIVITY' : 'WARNING',
          `Emergency bulk refund: ${input.reason}`.slice(0, 300),
        ],
      );

      if (['SUBMITTED', 'UNDER_REVIEW'].includes(report.status)) {
        await client.query(
          `UPDATE reports
           SET status = 'ACTION_TAKEN',
               assigned_moderator_id = $2,
               resolved_at = NOW(),
               reporter_resolution_note = $3
           WHERE id = $1`,
          [reportId, adminUserId, 'Activity takedown applied; refund outcomes are recorded in the incident audit log.'],
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    let refundProcessedCount = 0;
    let refundPendingCount = 0;
    let refundFailedCount = 0;
    let refundAmountInr = 0;
    const refundFailures: Array<{ bookingId: string; message: string }> = [];
    for (const booking of refundTargets) {
      try {
        const refunded = await this.bookings.requestSafetyRefund(
          booking.user_id,
          booking.id,
          input.reason.slice(0, 300),
        );
        refundAmountInr += refunded.refundAmountInr ?? 0;
        if (refunded.status === 'REFUNDED') refundProcessedCount += 1;
        else if (refunded.status === 'REFUND_REQUESTED') refundPendingCount += 1;
      } catch (error) {
        refundFailedCount += 1;
        refundFailures.push({
          bookingId: booking.id,
          message: error instanceof Error ? error.message : 'Refund request failed.',
        });
      }
    }

    await this.database.pool.query(
      `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
       VALUES ($1, 'INCIDENT_BULK_REFUND', 'REPORT', $2, $3::jsonb)`,
      [
        adminUserId,
        reportId,
        JSON.stringify({
          activityId: targetActivityId,
          refundProcessedCount,
          refundPendingCount,
          refundFailedCount,
          refundAmountInr,
          refundFailures,
          reason: input.reason,
        }),
      ],
    );

    return {
      reportId,
      activityId: targetActivityId,
      refundProcessedCount,
      refundPendingCount,
      refundFailedCount,
      refundAmountInr,
    };
  }

  async listPayouts(status?: string): Promise<AdminPayoutItemDto[]> {
    const params: unknown[] = [];
    let where = 'TRUE';
    if (status) {
      params.push(status);
      where = `hp.status = $1`;
    }
    const res = await this.database.pool.query<{
      id: string;
      hostUserId: string;
      hostName: string;
      hostEmail: string;
      payoutAccountId: string | null;
      method: AdminPayoutItemDto['method'];
      upiId: string | null;
      bankAccountLast4: string | null;
      bankIfsc: string | null;
      payoutAccountVerified: boolean | null;
      grossAmountInr: number;
      platformFeeInr: number;
      netAmountInr: number;
      status: AdminPayoutItemDto['status'];
      referenceUtr: string | null;
      settledAt: Date | string | null;
      createdAt: Date | string;
    }>(
      `SELECT hp.id,
              hp.host_user_id AS "hostUserId",
              p.display_name AS "hostName",
              u.email AS "hostEmail",
              hpa.id AS "payoutAccountId",
              hpa.method,
              hpa.upi_id AS "upiId",
              hpa.bank_account_last4 AS "bankAccountLast4",
              hpa.bank_ifsc AS "bankIfsc",
              hpa.is_verified AS "payoutAccountVerified",
              hp.gross_amount_inr AS "grossAmountInr",
              hp.platform_fee_inr AS "platformFeeInr",
              hp.net_amount_inr AS "netAmountInr",
              hp.status,
              hp.reference_utr AS "referenceUtr",
              hp.settled_at AS "settledAt",
              hp.created_at AS "createdAt"
       FROM host_payouts hp
       INNER JOIN users u ON u.id = hp.host_user_id
       INNER JOIN user_profiles p ON p.user_id = hp.host_user_id
       LEFT JOIN host_payout_accounts hpa ON hpa.id = hp.payout_account_id
       WHERE ${where}
       ORDER BY (hp.status = 'PENDING') DESC, hp.created_at DESC
       LIMIT 100`,
      params,
    );
    return res.rows.map((r) => ({
      ...r,
      payoutAccountVerified: Boolean(r.payoutAccountVerified),
      settledAt: toIso(r.settledAt),
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
    }));
  }

  async settlePayout(adminUserId: string, payoutId: string, referenceUtr: string) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query<{
        id: string;
        status: string;
        net_amount_inr: number;
        method: string | null;
        is_verified: boolean | null;
      }>(
        `SELECT hp.id, hp.status, hp.net_amount_inr, hpa.method, hpa.is_verified
         FROM host_payouts hp
         LEFT JOIN host_payout_accounts hpa ON hpa.id = hp.payout_account_id
         WHERE hp.id = $1
         FOR UPDATE OF hp`,
        [payoutId],
      );
      const row = existing.rows[0];
      if (!row) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Host payout request not found.');
      }
      if (row.status === 'SETTLED') {
        throw new DomainException(ERROR_CODES.CONFLICT, 'This payout is already settled.');
      }
      if (!['PENDING', 'PROCESSING'].includes(row.status)) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'This payout is not available for settlement.');
      }
      if (row.method !== 'UPI' || row.is_verified !== true) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'Verify an available UPI destination before settlement.');
      }
      if (!referenceUtr.trim()) {
        throw new DomainException(ERROR_CODES.BAD_REQUEST, 'Enter the actual transfer reference before settlement.');
      }

      const updated = await client.query<{ settled_at: Date | string }>(
        `UPDATE host_payouts
         SET status = 'SETTLED',
             reference_utr = $2,
             settled_at = NOW()
         WHERE id = $1
         RETURNING settled_at`,
        [payoutId, referenceUtr.trim()],
      );

      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, 'PAYOUT_SETTLED', 'HOST_PAYOUT', $2, $3::jsonb)`,
        [
          adminUserId,
          payoutId,
          JSON.stringify({ referenceUtr: referenceUtr.trim(), netAmountInr: row.net_amount_inr }),
        ],
      );
      await client.query('COMMIT');
      return {
        id: payoutId,
        status: 'SETTLED' as const,
        referenceUtr: referenceUtr.trim(),
        settledAt: toIso(updated.rows[0]?.settled_at) ?? new Date().toISOString(),
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async verifyPayoutAccount(adminUserId: string, payoutAccountId: string) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const accountRes = await client.query<{ id: string; method: string; is_verified: boolean }>(
        `SELECT id, method, is_verified FROM host_payout_accounts WHERE id = $1 FOR UPDATE`,
        [payoutAccountId],
      );
      const account = accountRes.rows[0];
      if (!account) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Payout account not found.');
      }
      if (account.method !== 'UPI') {
        throw new DomainException(
          ERROR_CODES.BAD_REQUEST,
          'Only UPI destinations can be manually verified with the current payout flow.',
        );
      }
      if (account.is_verified) {
        await client.query('COMMIT');
        return { payoutAccountId, isVerified: true };
      }

      await client.query(`UPDATE host_payout_accounts SET is_verified = TRUE WHERE id = $1`, [payoutAccountId]);
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, 'PAYOUT_ACCOUNT_VERIFIED', 'HOST_PAYOUT_ACCOUNT', $2, '{}'::jsonb)`,
        [adminUserId, payoutAccountId],
      );
      await client.query('COMMIT');
      return { payoutAccountId, isVerified: true };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listSupportTickets(status?: string): Promise<AdminSupportTicketDto[]> {
    const params: unknown[] = [];
    let where = 'TRUE';
    if (status) {
      params.push(status);
      where = `st.status = $1`;
    }
    const res = await this.database.pool.query<{
      id: string;
      userId: string;
      userDisplayName: string;
      userEmail: string;
      category: AdminSupportTicketDto['category'];
      subject: string;
      message: string;
      contactEmail: string | null;
      status: AdminSupportTicketDto['status'];
      resolutionNote: string | null;
      resolvedAt: Date | string | null;
      createdAt: Date | string;
    }>(
      `SELECT st.id,
              st.user_id AS "userId",
              p.display_name AS "userDisplayName",
              u.email AS "userEmail",
              st.category,
              st.subject,
              st.message,
              st.contact_email AS "contactEmail",
              st.status,
              st.resolution_note AS "resolutionNote",
              st.resolved_at AS "resolvedAt",
              st.created_at AS "createdAt"
       FROM support_tickets st
       INNER JOIN users u ON u.id = st.user_id
       INNER JOIN user_profiles p ON p.user_id = st.user_id
       WHERE ${where}
       ORDER BY (st.status = 'OPEN') DESC, st.created_at DESC
       LIMIT 100`,
      params,
    );
    return res.rows.map((r) => ({
      ...r,
      resolvedAt: toIso(r.resolvedAt),
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
    }));
  }

  async updateSupportTicket(
    adminUserId: string,
    ticketId: string,
    input: { status: SupportTicketStatus; resolutionNote?: string },
  ) {
    const res = await this.database.pool.query<{ id: string }>(
      `UPDATE support_tickets
       SET status = $2,
           resolution_note = COALESCE($3, resolution_note),
           resolved_at = CASE WHEN $2 IN ('RESOLVED', 'CLOSED') THEN NOW() ELSE resolved_at END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [ticketId, input.status, input.resolutionNote?.trim() ?? null],
    );
    if (res.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Support ticket not found.');
    }
    await this.database.pool.query(
      `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
       VALUES ($1, 'SUPPORT_TICKET_UPDATED', 'SUPPORT_TICKET', $2, $3::jsonb)`,
      [adminUserId, ticketId, JSON.stringify({ status: input.status })],
    );
    return { updated: true, status: input.status };
  }

  async getAnalyticsOverview(): Promise<AdminAnalyticsOverviewDto> {
    const [summaryRes, zoneRes, dailyRes] = await Promise.all([
      this.database.pool.query<{
        weeklyActiveMeetups: number;
        avgRsvpFillPct: number;
        connections30d: number;
        activeCities: number;
      }>(`
        SELECT
          (SELECT COUNT(*)::int FROM activities WHERE deleted_at IS NULL AND start_time >= NOW() - INTERVAL '7 days' AND start_time <= NOW() AND status IN ('IN_PROGRESS', 'COMPLETED')) AS "weeklyActiveMeetups",
          (SELECT COALESCE(ROUND((SUM(joined_count)::numeric / NULLIF(SUM(max_participants), 0)) * 100), 0)::int FROM activities WHERE deleted_at IS NULL AND status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')) AS "avgRsvpFillPct",
          (SELECT COUNT(*)::int FROM user_connections WHERE connected_at >= NOW() - INTERVAL '30 days') AS "connections30d",
          (SELECT COUNT(DISTINCT city_code)::int FROM neighborhoods WHERE is_active = TRUE) AS "activeCities"
      `),
      this.database.pool.query<{ zone: string; activitiesCount: number; joinedTotal: number }>(`
        SELECT n.zone,
               COUNT(a.id)::int AS "activitiesCount",
               COALESCE(SUM(a.joined_count), 0)::int AS "joinedTotal"
        FROM neighborhoods n
        LEFT JOIN activities a ON a.neighborhood_id = n.id AND a.deleted_at IS NULL
        WHERE n.is_active = TRUE
        GROUP BY n.zone
        ORDER BY "activitiesCount" DESC
      `),
      this.database.pool.query<{ date: string; count: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS date,
               COUNT(a.id)::int AS count
        FROM generate_series(NOW() - INTERVAL '13 days', NOW(), INTERVAL '1 day') d
        LEFT JOIN activities a ON DATE(a.start_time) = d::date
          AND a.deleted_at IS NULL AND a.start_time <= NOW()
          AND a.status IN ('IN_PROGRESS', 'COMPLETED')
        GROUP BY d::date ORDER BY d::date ASC
      `),
    ]);
    const metrics = summaryRes.rows[0] ?? {
      weeklyActiveMeetups: 0,
      avgRsvpFillPct: 0,
      connections30d: 0,
      activeCities: 1,
    };
    return {
      metrics,
      zoneBreakdown: zoneRes.rows,
      dailyMeetups: dailyRes.rows,
    };
  }

  async getAnalyticsActivities(): Promise<AdminAnalyticsActivitiesDto> {
    const [summaryRes, catRes, cancelRes] = await Promise.all([
      this.database.pool.query<{
        totalActivities: number;
        completedActivities: number;
        cancelledActivities: number;
        avgFillRatePct: number;
      }>(`
        SELECT
          COUNT(*)::int AS "totalActivities",
          COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS "completedActivities",
          COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS "cancelledActivities",
          COALESCE(ROUND((SUM(joined_count) FILTER (WHERE status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED'))::numeric / NULLIF(SUM(max_participants) FILTER (WHERE status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')), 0)) * 100), 0)::int AS "avgFillRatePct"
        FROM activities
        WHERE deleted_at IS NULL
      `),
      this.database.pool.query<{
        categoryName: string;
        totalPlans: number;
        avgFillPct: number;
        cancelledCount: number;
      }>(`
        SELECT c.name AS "categoryName",
               COUNT(a.id)::int AS "totalPlans",
               COALESCE(ROUND((SUM(a.joined_count) FILTER (WHERE a.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED'))::numeric / NULLIF(SUM(a.max_participants) FILTER (WHERE a.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')), 0)) * 100), 0)::int AS "avgFillPct",
               COUNT(*) FILTER (WHERE a.status = 'CANCELLED')::int AS "cancelledCount"
        FROM activity_categories c
        LEFT JOIN activities a ON a.category_id = c.id AND a.deleted_at IS NULL
        GROUP BY c.id, c.name
        ORDER BY "totalPlans" DESC
      `),
      this.database.pool.query<{ reason: string; count: number }>(`
        SELECT COALESCE(cancellation_reason, 'OTHER') AS reason, COUNT(*)::int AS count
        FROM activities
        WHERE status = 'CANCELLED' AND deleted_at IS NULL
        GROUP BY COALESCE(cancellation_reason, 'OTHER')
        ORDER BY count DESC
      `),
    ]);
    const summary = summaryRes.rows[0] ?? {
      totalActivities: 0,
      completedActivities: 0,
      cancelledActivities: 0,
      avgFillRatePct: 0,
    };
    return {
      summary,
      categoryBreakdown: catRes.rows,
      cancellationReasons: cancelRes.rows,
    };
  }

  async getAnalyticsGrowth(): Promise<AdminAnalyticsGrowthDto> {
    const [funnelRes, signupsRes, attendanceRes, activityInvitesRes] = await Promise.all([
      this.database.pool.query<{
        totalUsers: number;
        emailVerifiedUsers: number;
        onboardingCompletedUsers: number;
        membersJoinedMeetupCount: number;
        verifiedHosts: number;
        activeSessionsCount: number;
      }>(`
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL) AS "totalUsers",
          (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND email_verified_at IS NOT NULL) AS "emailVerifiedUsers",
          (SELECT COUNT(*)::int
           FROM user_profiles profile
           INNER JOIN users account ON account.id = profile.user_id
           WHERE profile.onboarding_completed_at IS NOT NULL AND account.deleted_at IS NULL) AS "onboardingCompletedUsers",
          (SELECT COUNT(DISTINCT participant.user_id)::int
           FROM activity_participants participant
           INNER JOIN activities activity ON activity.id = participant.activity_id
           INNER JOIN users account ON account.id = participant.user_id AND account.deleted_at IS NULL
           WHERE participant.role = 'PARTICIPANT' AND participant.status = 'CONFIRMED'
             AND activity.deleted_at IS NULL
             AND activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS', 'COMPLETED')) AS "membersJoinedMeetupCount",
          (SELECT COUNT(*)::int
           FROM user_profiles profile
           INNER JOIN users account ON account.id = profile.user_id
           WHERE profile.verified_host_badge = TRUE AND account.deleted_at IS NULL) AS "verifiedHosts",
          (SELECT COUNT(*)::int FROM user_sessions WHERE revoked_at IS NULL AND expires_at > NOW()) AS "activeSessionsCount"
      `),
      this.database.pool.query<{ date: string; count: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS date,
               COUNT(u.id)::int AS count
        FROM generate_series(NOW() - INTERVAL '13 days', NOW(), INTERVAL '1 day') d
        LEFT JOIN users u ON DATE(u.created_at) = d::date
        GROUP BY d::date ORDER BY d::date ASC
      `),
      this.database.pool.query<{
        completedPlans30d: number;
        trackedParticipantSlots30d: number;
        participantSlots30d: number;
        attendanceCoveragePct30d: number;
        attendedMembers30d: number;
        repeatAttendees30d: number;
        repeatAttendanceRatePct30d: number;
      }>(`
        WITH completed_activities AS (
          SELECT id
          FROM activities
          WHERE deleted_at IS NULL
            AND status = 'COMPLETED'
            AND completed_at >= NOW() - INTERVAL '30 days'
            AND completed_at <= NOW()
        ),
        participant_attendance AS (
          SELECT participant.activity_id, participant.user_id, participant.attendance_status
          FROM activity_participants participant
          INNER JOIN completed_activities activity ON activity.id = participant.activity_id
          INNER JOIN users account ON account.id = participant.user_id AND account.deleted_at IS NULL
          WHERE participant.role = 'PARTICIPANT' AND participant.status = 'CONFIRMED'
        ),
        member_attendance AS (
          SELECT user_id, COUNT(DISTINCT activity_id)::int AS attended_plan_count
          FROM participant_attendance
          WHERE attendance_status = 'ATTENDED'
          GROUP BY user_id
        ),
        activity_stats AS (
          SELECT COUNT(*)::int AS completed_plans FROM completed_activities
        ),
        participant_stats AS (
          SELECT
            COUNT(*)::int AS participant_slots,
            COUNT(*) FILTER (WHERE attendance_status IN ('ATTENDED', 'NO_SHOW'))::int AS tracked_slots
          FROM participant_attendance
        ),
        member_stats AS (
          SELECT
            COUNT(*)::int AS attended_members,
            COUNT(*) FILTER (WHERE attended_plan_count >= 2)::int AS repeat_attendees
          FROM member_attendance
        )
        SELECT activity_stats.completed_plans AS "completedPlans30d",
               participant_stats.tracked_slots AS "trackedParticipantSlots30d",
               participant_stats.participant_slots AS "participantSlots30d",
               COALESCE(ROUND(100.0 * participant_stats.tracked_slots / NULLIF(participant_stats.participant_slots, 0)), 0)::int AS "attendanceCoveragePct30d",
               member_stats.attended_members AS "attendedMembers30d",
               member_stats.repeat_attendees AS "repeatAttendees30d",
               COALESCE(ROUND(100.0 * member_stats.repeat_attendees / NULLIF(member_stats.attended_members, 0)), 0)::int AS "repeatAttendanceRatePct30d"
        FROM activity_stats CROSS JOIN participant_stats CROSS JOIN member_stats
      `),
      this.database.pool.query<{
        codesCreated30d: number;
        codesRedeemedAtLeastOnce30d: number;
        codeRedemptionRatePct30d: number | null;
        redemptions30d: number;
        uniqueRedeemers30d: number;
        confirmedJoinRedeemers30d: number;
        redemptionToJoinRatePct30d: number | null;
        referralCreditsAwardedInr30d: number;
      }>(`
        WITH activity_invite_cohort AS (
          SELECT id
          FROM friend_invites
          WHERE invite_type = 'ACTIVITY_INVITE'
            AND target_activity_id IS NOT NULL
            AND created_at >= NOW() - INTERVAL '30 days'
            AND created_at <= NOW()
        ),
        redeemed_activity_invites AS (
          SELECT DISTINCT invite.id
          FROM activity_invite_cohort invite
          INNER JOIN friend_invite_redemptions redemption ON redemption.invite_id = invite.id
        ),
        recent_activity_redemptions AS (
          SELECT redemption.id,
                 redemption.redeemed_by_user_id,
                 redemption.activity_joined_at
          FROM friend_invites invite
          INNER JOIN friend_invite_redemptions redemption ON redemption.invite_id = invite.id
          WHERE invite.invite_type = 'ACTIVITY_INVITE'
            AND invite.target_activity_id IS NOT NULL
            AND redemption.created_at >= NOW() - INTERVAL '30 days'
            AND redemption.created_at >= (
              SELECT applied_at FROM schema_migrations WHERE version = '0019'
            )
            AND redemption.created_at <= NOW()
        ),
        recent_activity_redemption_summary AS (
          SELECT
            COUNT(*)::int AS redemption_count,
            COUNT(DISTINCT redeemed_by_user_id)::int AS unique_redeemers,
            COUNT(DISTINCT redeemed_by_user_id) FILTER (WHERE activity_joined_at IS NOT NULL)::int AS confirmed_join_redeemers
          FROM recent_activity_redemptions
        ),
        recent_activity_invite_credits AS (
          SELECT COALESCE(SUM(reward.amount_inr), 0)::int AS awarded_inr
          FROM referral_rewards reward
          INNER JOIN friend_invite_redemptions redemption ON redemption.id = reward.invite_redemption_id
          INNER JOIN friend_invites invite ON invite.id = redemption.invite_id
          WHERE invite.invite_type = 'ACTIVITY_INVITE'
            AND invite.target_activity_id IS NOT NULL
            AND reward.reward_type = 'CREDIT_INR'
            AND reward.status IN ('EARNED', 'REDEEMED')
            AND reward.created_at >= NOW() - INTERVAL '30 days'
            AND reward.created_at <= NOW()
        )
        SELECT
          (SELECT COUNT(*)::int FROM activity_invite_cohort) AS "codesCreated30d",
          (SELECT COUNT(*)::int FROM redeemed_activity_invites) AS "codesRedeemedAtLeastOnce30d",
          ROUND(100.0 *
            (SELECT COUNT(*) FROM redeemed_activity_invites) /
            NULLIF((SELECT COUNT(*) FROM activity_invite_cohort), 0))::int AS "codeRedemptionRatePct30d",
          (SELECT redemption_count FROM recent_activity_redemption_summary) AS "redemptions30d",
          (SELECT unique_redeemers FROM recent_activity_redemption_summary) AS "uniqueRedeemers30d",
          (SELECT confirmed_join_redeemers FROM recent_activity_redemption_summary) AS "confirmedJoinRedeemers30d",
          ROUND(100.0 *
            (SELECT confirmed_join_redeemers FROM recent_activity_redemption_summary) /
            NULLIF((SELECT unique_redeemers FROM recent_activity_redemption_summary), 0))::int AS "redemptionToJoinRatePct30d",
          (SELECT awarded_inr FROM recent_activity_invite_credits) AS "referralCreditsAwardedInr30d"
      `),
    ]);
    const f = funnelRes.rows[0] ?? {
      totalUsers: 0,
      emailVerifiedUsers: 0,
      onboardingCompletedUsers: 0,
      membersJoinedMeetupCount: 0,
      verifiedHosts: 0,
      activeSessionsCount: 0,
    };
    const attendance = attendanceRes.rows[0] ?? {
      completedPlans30d: 0,
      trackedParticipantSlots30d: 0,
      participantSlots30d: 0,
      attendanceCoveragePct30d: 0,
      attendedMembers30d: 0,
      repeatAttendees30d: 0,
      repeatAttendanceRatePct30d: 0,
    };
    const activityInvites = activityInvitesRes.rows[0] ?? {
      codesCreated30d: 0,
      codesRedeemedAtLeastOnce30d: 0,
      codeRedemptionRatePct30d: null,
      redemptions30d: 0,
      uniqueRedeemers30d: 0,
      confirmedJoinRedeemers30d: 0,
      redemptionToJoinRatePct30d: null,
      referralCreditsAwardedInr30d: 0,
    };
    return {
      funnel: {
        totalUsers: f.totalUsers,
        emailVerifiedUsers: f.emailVerifiedUsers,
        onboardingCompletedUsers: f.onboardingCompletedUsers,
        membersJoinedMeetupCount: f.membersJoinedMeetupCount,
        verifiedHosts: f.verifiedHosts,
      },
      dailySignups: signupsRes.rows,
      activeSessionsCount: f.activeSessionsCount,
      attendance,
      activityInvites,
    };
  }

  async getAnalyticsBookings(): Promise<AdminAnalyticsBookingsDto> {
    const [sumRes, policyRes, topRes] = await Promise.all([
      this.database.pool.query<{
        totalBookings: number;
        confirmedBookings: number;
        refundedBookings: number;
        failedBookings: number;
        checkedInPaid: number;
      }>(`
        SELECT
          COUNT(*)::int AS "totalBookings",
          COUNT(*) FILTER (WHERE eb.status = 'CONFIRMED')::int AS "confirmedBookings",
          COUNT(*) FILTER (WHERE eb.status = 'REFUNDED')::int AS "refundedBookings",
          COUNT(*) FILTER (WHERE eb.status = 'FAILED')::int AS "failedBookings",
          COUNT(*) FILTER (
            WHERE eb.status = 'CONFIRMED'
              AND EXISTS (
                SELECT 1 FROM activity_participants ap
                WHERE ap.activity_id = eb.activity_id AND ap.user_id = eb.user_id AND ap.checked_in_at IS NOT NULL
              )
          )::int AS "checkedInPaid"
        FROM experience_bookings eb
      `),
      this.database.pool.query<{ policy: string; count: number }>(`
        SELECT a.refund_policy AS policy, COUNT(eb.id)::int AS count
        FROM experience_bookings eb
        INNER JOIN activities a ON a.id = eb.activity_id
        GROUP BY a.refund_policy
        ORDER BY count DESC
      `),
      this.database.pool.query<{
        activityId: string;
        title: string;
        bookingsCount: number;
        revenueInr: number;
      }>(`
        SELECT a.id AS "activityId",
               a.title,
               COUNT(eb.id)::int AS "bookingsCount",
               COALESCE(SUM(eb.total_amount_inr), 0)::int AS "revenueInr"
        FROM experience_bookings eb
        INNER JOIN activities a ON a.id = eb.activity_id
        WHERE eb.status = 'CONFIRMED'
        GROUP BY a.id, a.title
        ORDER BY "revenueInr" DESC
        LIMIT 8
      `),
    ]);
    const s = sumRes.rows[0] ?? {
      totalBookings: 0,
      confirmedBookings: 0,
      refundedBookings: 0,
      failedBookings: 0,
      checkedInPaid: 0,
    };
    const refundRatePct = s.totalBookings > 0 ? Math.round((s.refundedBookings / s.totalBookings) * 100) : 0;
    const checkInRatePct =
      s.confirmedBookings > 0 ? Math.round((s.checkedInPaid / s.confirmedBookings) * 100) : 0;
    return {
      summary: {
        totalBookings: s.totalBookings,
        confirmedBookings: s.confirmedBookings,
        refundedBookings: s.refundedBookings,
        failedBookings: s.failedBookings,
        refundRatePct,
        checkInRatePct,
      },
      refundPolicyMix: policyRes.rows,
      topExperiences: topRes.rows,
    };
  }

  async getAnalyticsRevenue(): Promise<AdminAnalyticsRevenueDto> {
    const [sumRes, dailyRes, hostsRes] = await Promise.all([
      this.database.pool.query<{
        grossVolumeInr: number;
        platformFeeRevenueInr: number;
        pendingPayoutsInr: number;
        settledPayoutsInr: number;
      }>(`
        SELECT
          (SELECT COALESCE(SUM(total_amount_inr), 0)::int FROM experience_bookings WHERE status = 'CONFIRMED') AS "grossVolumeInr",
          (SELECT COALESCE(SUM(platform_fee_inr), 0)::int FROM experience_bookings WHERE status = 'CONFIRMED') AS "platformFeeRevenueInr",
          (SELECT COALESCE(SUM(net_amount_inr), 0)::int FROM host_payouts WHERE status IN ('PENDING', 'PROCESSING')) AS "pendingPayoutsInr",
          (SELECT COALESCE(SUM(net_amount_inr), 0)::int FROM host_payouts WHERE status = 'SETTLED') AS "settledPayoutsInr"
      `),
      this.database.pool.query<{ date: string; grossInr: number; platformFeeInr: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS date,
               COALESCE(SUM(eb.total_amount_inr), 0)::int AS "grossInr",
               COALESCE(SUM(eb.platform_fee_inr), 0)::int AS "platformFeeInr"
        FROM generate_series(NOW() - INTERVAL '13 days', NOW(), INTERVAL '1 day') d
        LEFT JOIN experience_bookings eb ON DATE(eb.created_at) = d::date AND eb.status = 'CONFIRMED'
        GROUP BY d::date ORDER BY d::date ASC
      `),
      this.database.pool.query<{
        hostUserId: string;
        hostName: string;
        bookingsCount: number;
        grossInr: number;
      }>(`
        SELECT a.host_user_id AS "hostUserId",
               p.display_name AS "hostName",
               COUNT(eb.id)::int AS "bookingsCount",
               COALESCE(SUM(eb.total_amount_inr), 0)::int AS "grossInr"
        FROM experience_bookings eb
        INNER JOIN activities a ON a.id = eb.activity_id
        INNER JOIN user_profiles p ON p.user_id = a.host_user_id
        WHERE eb.status = 'CONFIRMED'
        GROUP BY a.host_user_id, p.display_name
        ORDER BY "grossInr" DESC
        LIMIT 8
      `),
    ]);
    const s = sumRes.rows[0] ?? {
      grossVolumeInr: 0,
      platformFeeRevenueInr: 0,
      pendingPayoutsInr: 0,
      settledPayoutsInr: 0,
    };
    return {
      summary: {
        grossVolumeInr: s.grossVolumeInr,
        platformFeeRevenueInr: s.platformFeeRevenueInr,
        netHostEarningsInr: Math.max(0, s.grossVolumeInr - s.platformFeeRevenueInr),
        pendingPayoutsInr: s.pendingPayoutsInr,
        settledPayoutsInr: s.settledPayoutsInr,
      },
      dailyRevenue: dailyRes.rows,
      topHosts: hostsRes.rows,
    };
  }
}
