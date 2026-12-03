import { Injectable } from '@nestjs/common';
import {
  type AdminAnnouncementDto,
  type AdminAnnouncementInput,
  type AdminAuditLogDto,
  type AdminDashboardSummaryDto,
  type AdminReviewModerationInput,
  type AdminUpdateSettingInput,
  type AdminUserActionInput,
  type AdminUserListItemDto,
  ERROR_CODES,
  type PlatformSystemSettingDto,
  type ReviewVerificationDecisionInput,
  type UserVerificationDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

@Injectable()
export class AdminOpsService {
  constructor(private readonly database: DatabaseService) {}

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
      metrics: kpiRes.rows[0]!,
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
    const [usersList, recentActivities, verifications, reportStats] = await Promise.all([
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
    ]);
    const user = usersList[0];
    if (!user) throw new DomainException(ERROR_CODES.NOT_FOUND, 'User not found.');
    return {
      user,
      hostedActivities: recentActivities.rows,
      verifications: verifications.rows,
      reportStats: reportStats.rows[0] ?? { filed: 0, received: 0 },
    };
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
              uv.notes,
              uv.rejection_reason AS "rejectionReason",
              uv.submitted_at AS "submittedAt",
              uv.reviewed_at AS "reviewedAt"
       FROM user_verifications uv
       INNER JOIN users u ON u.id = uv.user_id
       INNER JOIN user_profiles p ON p.user_id = uv.user_id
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
      const row = inserted.rows[0]!;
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
    const row = res.rows[0]!;
    return {
      ...row,
      updatedAt: toIso(row.updatedAt) ?? new Date().toISOString(),
    };
  }
}
