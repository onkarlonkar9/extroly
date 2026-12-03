import { Inject, Injectable } from '@nestjs/common';
import { createHmac, randomBytes } from 'node:crypto';
import {
  type ConfirmExperienceBookingInput,
  type CreateExperienceBookingInput,
  ERROR_CODES,
  type ExperienceBookingDto,
  type HostDashboardDto,
  type HostPayoutAccountDto,
  type RequestBookingRefundInput,
  type UpsertPayoutAccountInput,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  mapActivitySummary,
  type ActivitySummaryRow,
} from '../discovery/mappers/activity-summary.mapper';

interface BookingJoinRow {
  id: string;
  activityId: string;
  activityTitle: string;
  venueName: string;
  startTime: Date | string;
  seats: number;
  unitAmountInr: number;
  subtotalInr: number;
  platformFeeInr: number;
  totalAmountInr: number;
  currency: string;
  paymentProvider: string;
  paymentMethod: ExperienceBookingDto['paymentMethod'];
  providerOrderId: string | null;
  providerPaymentId: string | null;
  status: ExperienceBookingDto['status'];
  bookingCode: string;
  refundPolicy: ExperienceBookingDto['refundPolicy'];
  refundReason: string | null;
  refundAmountInr: number | null;
  paidAt: Date | string | null;
  refundedAt: Date | string | null;
  createdAt: Date | string;
}

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapBooking(row: BookingJoinRow): ExperienceBookingDto {
  return {
    id: row.id,
    activityId: row.activityId,
    activityTitle: row.activityTitle,
    venueName: row.venueName,
    startTime: toIso(row.startTime) ?? new Date().toISOString(),
    seats: row.seats,
    unitAmountInr: row.unitAmountInr,
    subtotalInr: row.subtotalInr,
    platformFeeInr: row.platformFeeInr,
    totalAmountInr: row.totalAmountInr,
    currency: row.currency,
    paymentProvider: row.paymentProvider,
    paymentMethod: row.paymentMethod,
    providerOrderId: row.providerOrderId,
    providerPaymentId: row.providerPaymentId,
    status: row.status,
    bookingCode: row.bookingCode,
    refundPolicy: row.refundPolicy,
    refundReason: row.refundReason,
    refundAmountInr: row.refundAmountInr,
    paidAt: toIso(row.paidAt),
    refundedAt: toIso(row.refundedAt),
    createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
  };
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly database: DatabaseService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async listExperiences(viewerId: string) {
    const res = await this.database.pool.query<
      ActivitySummaryRow & {
        isPaidExperience: boolean;
        refundPolicy: string;
        ratingAvg: string | number | null;
        reviewCount: number;
      }
    >(
      `SELECT a.id,
              a.title,
              a.status,
              a.join_rule AS "joinRule",
              a.cost_type AS "costType",
              a.cost_amount_inr AS "costAmountInr",
              a.vibe_tags AS "vibeTags",
              a.start_time AS "startTime",
              a.end_time AS "endTime",
              a.venue_name AS "venueName",
              a.joined_count AS "joinedCount",
              a.max_participants AS "maxParticipants",
              a.is_paid_experience AS "isPaidExperience",
              a.refund_policy AS "refundPolicy",
              a.rating_avg AS "ratingAvg",
              a.review_count AS "reviewCount",
              c.id AS "categoryId",
              c.slug AS "categorySlug",
              c.name AS "categoryName",
              c.icon_name AS "categoryIconName",
              c.color_token AS "categoryColorToken",
              c.default_cover_key AS "defaultCoverKey",
              n.id AS "neighborhoodId",
              n.name AS "neighborhoodName",
              ma.public_url AS "coverUrl",
              hp.display_name AS "hostDisplayName",
              hma.public_url AS "hostAvatarUrl",
              (hu.email_verified_at IS NOT NULL) AS "hostEmailVerified",
              ap.status AS "viewerParticipantStatus",
              ap.role AS "viewerParticipantRole",
              ajr.status AS "viewerRequestStatus",
              EXISTS (SELECT 1 FROM saved_activities sa WHERE sa.activity_id = a.id AND sa.user_id = $1) AS "isSaved",
              NULL::double precision AS "distanceMeters"
       FROM activities a
       INNER JOIN activity_categories c ON c.id = a.category_id
       INNER JOIN neighborhoods n ON n.id = a.neighborhood_id
       INNER JOIN users hu ON hu.id = a.host_user_id
       INNER JOIN user_profiles hp ON hp.user_id = a.host_user_id
       LEFT JOIN media_assets ma ON ma.id = a.cover_asset_id AND ma.status = 'ACTIVE'
       LEFT JOIN media_assets hma ON hma.id = hp.avatar_asset_id AND hma.status = 'ACTIVE'
       LEFT JOIN activity_participants ap ON ap.activity_id = a.id AND ap.user_id = $1 AND ap.status = 'CONFIRMED'
       LEFT JOIN activity_join_requests ajr ON ajr.activity_id = a.id AND ajr.requester_user_id = $1 AND ajr.status = 'PENDING'
       WHERE a.deleted_at IS NULL
         AND a.moderation_paused = FALSE
         AND a.status IN ('PUBLISHED', 'FULL')
         AND a.start_time > NOW()
         AND (a.cost_type = 'PAID_EXPERIENCE' OR a.is_paid_experience = TRUE OR a.cost_amount_inr IS NOT NULL)
       ORDER BY (a.is_paid_experience OR a.cost_type = 'PAID_EXPERIENCE') DESC, a.start_time ASC
       LIMIT 30`,
      [viewerId],
    );
    return res.rows.map((row) => ({
      ...mapActivitySummary(row),
      isPaidExperience: Boolean(row.isPaidExperience),
      refundPolicy: row.refundPolicy,
      ratingAvg: row.ratingAvg !== null ? Number(row.ratingAvg) : null,
      reviewCount: Number(row.reviewCount ?? 0),
    }));
  }

  async createOrder(userId: string, input: CreateExperienceBookingInput) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const act = await client.query<{
        id: string;
        host_user_id: string;
        status: string;
        joined_count: number;
        max_participants: number;
        cost_amount_inr: number | null;
        platform_fee_bps: number;
        start_time: Date;
      }>(
        `SELECT id, host_user_id, status, joined_count, max_participants,
                cost_amount_inr, platform_fee_bps, start_time
         FROM activities
         WHERE id = $1 AND deleted_at IS NULL AND moderation_paused = FALSE
         FOR UPDATE`,
        [input.activityId],
      );
      const activity = act.rows[0];
      if (!activity || !['PUBLISHED', 'FULL'].includes(activity.status)) {
        throw new DomainException(ERROR_CODES.BOOKING_UNAVAILABLE, 'This experience is unavailable.');
      }
      if (activity.host_user_id === userId) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'Hosts cannot book their own experience.');
      }
      if (new Date(activity.start_time) <= new Date()) {
        throw new DomainException(ERROR_CODES.ALREADY_STARTED, 'This experience has already started.');
      }
      const spotsLeft = activity.max_participants - activity.joined_count;
      if (spotsLeft < input.seats) {
        throw new DomainException(ERROR_CODES.ACTIVITY_FULL, 'Not enough seats remain for this booking.');
      }

      const unitAmountInr = activity.cost_amount_inr ?? 0;
      const subtotalInr = unitAmountInr * input.seats;
      const platformFeeInr = Math.round((subtotalInr * (activity.platform_fee_bps ?? 500)) / 10000);
      const totalAmountInr = subtotalInr + platformFeeInr;
      const bookingCode = `EXB${randomBytes(3).toString('hex').toUpperCase()}`;
      const orderId =
        totalAmountInr === 0
          ? null
          : `order_${this.config.RAZORPAY_KEY_ID ? 'rzp' : 'sbx'}_${randomBytes(6).toString('hex')}`;

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO experience_bookings (
           activity_id, user_id, seats, unit_amount_inr, subtotal_inr, platform_fee_inr,
           total_amount_inr, currency, payment_provider, payment_method, provider_order_id,
           status, booking_code
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'INR', $8, $9, $10, 'PENDING_PAYMENT', $11)
         RETURNING id`,
        [
          input.activityId,
          userId,
          input.seats,
          unitAmountInr,
          subtotalInr,
          platformFeeInr,
          totalAmountInr,
          totalAmountInr === 0 ? 'FREE' : 'RAZORPAY',
          totalAmountInr === 0 ? 'FREE' : input.paymentMethod,
          orderId,
          bookingCode,
        ],
      );
      await client.query('COMMIT');
      const bookingId = inserted.rows[0]?.id;
      if (!bookingId) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create booking.');
      const booking = await this.getBooking(userId, bookingId);
      return {
        booking,
        razorpayOrder: {
          orderId,
          amountPaise: totalAmountInr * 100,
          currency: 'INR',
          keyId: this.config.RAZORPAY_KEY_ID ?? 'rzp_test_extroly',
          mode: this.config.RAZORPAY_KEY_ID ? 'razorpay' : 'sandbox',
        },
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async confirmPayment(
    userId: string,
    bookingId: string,
    input: ConfirmExperienceBookingInput,
  ): Promise<ExperienceBookingDto> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const bk = await client.query<{
        id: string;
        activity_id: string;
        user_id: string;
        seats: number;
        status: string;
      }>(
        `SELECT id, activity_id, user_id, seats, status
         FROM experience_bookings
         WHERE id = $1 AND user_id = $2
         FOR UPDATE`,
        [bookingId, userId],
      );
      const booking = bk.rows[0];
      if (!booking) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Booking not found.');
      if (booking.status === 'CONFIRMED') {
        await client.query('COMMIT');
        return this.getBooking(userId, bookingId);
      }

      if (input.simulateFailure) {
        await client.query(
          `UPDATE experience_bookings SET status = 'FAILED', updated_at = NOW() WHERE id = $1`,
          [bookingId],
        );
        await client.query('COMMIT');
        return this.getBooking(userId, bookingId);
      }

      const act = await client.query<{
        id: string;
        joined_count: number;
        max_participants: number;
      }>(
        `SELECT id, joined_count, max_participants FROM activities WHERE id = $1 FOR UPDATE`,
        [booking.activity_id],
      );
      const activity = act.rows[0];
      if (!activity || activity.max_participants - activity.joined_count < booking.seats) {
        await client.query(
          `UPDATE experience_bookings SET status = 'FAILED', updated_at = NOW() WHERE id = $1`,
          [bookingId],
        );
        await client.query('COMMIT');
        throw new DomainException(ERROR_CODES.ACTIVITY_FULL, 'Spots filled before payment settled.');
      }

      const paymentId =
        input.providerPaymentId ?? `pay_sbx_${randomBytes(6).toString('hex')}`;
      await client.query(
        `UPDATE experience_bookings
         SET status = 'CONFIRMED', provider_payment_id = $2, paid_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [bookingId, paymentId],
      );

      await client.query(
        `INSERT INTO activity_participants (activity_id, user_id, role, status)
         VALUES ($1, $2, 'PARTICIPANT', 'CONFIRMED')
         ON CONFLICT (activity_id, user_id) DO UPDATE
         SET status = 'CONFIRMED', left_at = NULL, leave_reason = NULL, removal_reason = NULL, joined_at = NOW()`,
        [booking.activity_id, userId],
      );
      await client.query(
        `UPDATE activities
         SET joined_count = LEAST(max_participants, joined_count + $2),
             status = CASE WHEN joined_count + $2 >= max_participants THEN 'FULL' ELSE status END
         WHERE id = $1`,
        [booking.activity_id, booking.seats],
      );
      const conv = await client.query<{ id: string }>(
        `SELECT id FROM conversations WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP' LIMIT 1`,
        [booking.activity_id],
      );
      if (conv.rows[0]?.id) {
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
           VALUES ($1, $2, 'MEMBER', 'ACTIVE')
           ON CONFLICT (conversation_id, user_id) DO UPDATE SET membership_status = 'ACTIVE', left_at = NULL`,
          [conv.rows[0].id, userId],
        );
      }

      await client.query('COMMIT');
      return this.getBooking(userId, bookingId);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async handleRazorpayWebhook(payload: Record<string, unknown>, signature?: string) {
    if (this.config.RAZORPAY_WEBHOOK_SECRET) {
      if (!signature) {
        throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Missing Razorpay webhook signature.');
      }
      const expected = createHmac('sha256', this.config.RAZORPAY_WEBHOOK_SECRET)
        .update(JSON.stringify(payload))
        .digest('hex');
      if (expected !== signature) {
        throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Invalid Razorpay signature.');
      }
    }
    const orderId =
      typeof payload.orderId === 'string'
        ? payload.orderId
        : undefined;
    if (orderId && payload.event === 'payment.captured') {
      await this.database.pool.query(
        `UPDATE experience_bookings
         SET status = 'CONFIRMED', paid_at = COALESCE(paid_at, NOW()), updated_at = NOW()
         WHERE provider_order_id = $1 AND status = 'PENDING_PAYMENT'`,
        [orderId],
      );
    }
    return { received: true };
  }

  async listMyBookings(userId: string): Promise<ExperienceBookingDto[]> {
    const res = await this.database.pool.query<BookingJoinRow>(
      `SELECT eb.id,
              eb.activity_id AS "activityId",
              a.title AS "activityTitle",
              a.venue_name AS "venueName",
              a.start_time AS "startTime",
              eb.seats,
              eb.unit_amount_inr AS "unitAmountInr",
              eb.subtotal_inr AS "subtotalInr",
              eb.platform_fee_inr AS "platformFeeInr",
              eb.total_amount_inr AS "totalAmountInr",
              eb.currency,
              eb.payment_provider AS "paymentProvider",
              eb.payment_method AS "paymentMethod",
              eb.provider_order_id AS "providerOrderId",
              eb.provider_payment_id AS "providerPaymentId",
              eb.status,
              eb.booking_code AS "bookingCode",
              a.refund_policy AS "refundPolicy",
              eb.refund_reason AS "refundReason",
              eb.refund_amount_inr AS "refundAmountInr",
              eb.paid_at AS "paidAt",
              eb.refunded_at AS "refundedAt",
              eb.created_at AS "createdAt"
       FROM experience_bookings eb
       INNER JOIN activities a ON a.id = eb.activity_id
       WHERE eb.user_id = $1
       ORDER BY eb.created_at DESC
       LIMIT 50`,
      [userId],
    );
    return res.rows.map(mapBooking);
  }

  async getBooking(userId: string, bookingId: string): Promise<ExperienceBookingDto> {
    const res = await this.database.pool.query<BookingJoinRow>(
      `SELECT eb.id,
              eb.activity_id AS "activityId",
              a.title AS "activityTitle",
              a.venue_name AS "venueName",
              a.start_time AS "startTime",
              eb.seats,
              eb.unit_amount_inr AS "unitAmountInr",
              eb.subtotal_inr AS "subtotalInr",
              eb.platform_fee_inr AS "platformFeeInr",
              eb.total_amount_inr AS "totalAmountInr",
              eb.currency,
              eb.payment_provider AS "paymentProvider",
              eb.payment_method AS "paymentMethod",
              eb.provider_order_id AS "providerOrderId",
              eb.provider_payment_id AS "providerPaymentId",
              eb.status,
              eb.booking_code AS "bookingCode",
              a.refund_policy AS "refundPolicy",
              eb.refund_reason AS "refundReason",
              eb.refund_amount_inr AS "refundAmountInr",
              eb.paid_at AS "paidAt",
              eb.refunded_at AS "refundedAt",
              eb.created_at AS "createdAt"
       FROM experience_bookings eb
       INNER JOIN activities a ON a.id = eb.activity_id
       WHERE eb.id = $1 AND eb.user_id = $2
       LIMIT 1`,
      [bookingId, userId],
    );
    const row = res.rows[0];
    if (!row) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Booking not found.');
    return mapBooking(row);
  }

  async requestRefund(
    userId: string,
    bookingId: string,
    input: RequestBookingRefundInput,
  ): Promise<ExperienceBookingDto> {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const bk = await client.query<{
        id: string;
        activity_id: string;
        seats: number;
        status: string;
        total_amount_inr: number;
        subtotal_inr: number;
        refund_policy: string;
        start_time: Date;
      }>(
        `SELECT eb.id, eb.activity_id, eb.seats, eb.status, eb.total_amount_inr, eb.subtotal_inr,
                a.refund_policy, a.start_time
         FROM experience_bookings eb
         INNER JOIN activities a ON a.id = eb.activity_id
         WHERE eb.id = $1 AND eb.user_id = $2
         FOR UPDATE`,
        [bookingId, userId],
      );
      const booking = bk.rows[0];
      if (!booking) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Booking not found.');
      if (booking.status === 'REFUNDED') {
        throw new DomainException(ERROR_CODES.BOOKING_ALREADY_REFUNDED, 'Booking already refunded.');
      }
      if (booking.status !== 'CONFIRMED') {
        throw new DomainException(ERROR_CODES.CONFLICT, 'Only confirmed bookings can be refunded.');
      }

      const refundAmount =
        booking.refund_policy === 'STRICT'
          ? Math.round(booking.subtotal_inr * 0.5)
          : booking.refund_policy === 'NONE'
            ? 0
            : booking.total_amount_inr;

      await client.query(
        `UPDATE experience_bookings
         SET status = 'REFUNDED',
             refund_reason = $2,
             refund_amount_inr = $3,
             refunded_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [bookingId, input.reason, refundAmount],
      );
      await client.query(
        `UPDATE activity_participants
         SET status = 'LEFT', leave_reason = 'Booking refunded', left_at = NOW()
         WHERE activity_id = $1 AND user_id = $2 AND status = 'CONFIRMED'`,
        [booking.activity_id, userId],
      );
      await client.query(
        `UPDATE activities
         SET joined_count = GREATEST(1, joined_count - $2),
             status = CASE WHEN status = 'FULL' THEN 'PUBLISHED' ELSE status END
         WHERE id = $1`,
        [booking.activity_id, booking.seats],
      );
      await client.query('COMMIT');
      return this.getBooking(userId, bookingId);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getHostDashboard(hostUserId: string): Promise<HostDashboardDto> {
    const [statsRes, earningsRes, profileRes, accountRes, payoutsRes, bookingsRes] =
      await Promise.all([
        this.database.pool.query<{
          totalHostedPlans: number;
          upcomingPlans: number;
          totalAttendees: number;
        }>(
          `SELECT COUNT(*)::int AS "totalHostedPlans",
                  COUNT(*) FILTER (WHERE status IN ('PUBLISHED','FULL') AND start_time > NOW())::int AS "upcomingPlans",
                  COALESCE(SUM(joined_count), 0)::int AS "totalAttendees"
           FROM activities
           WHERE host_user_id = $1 AND deleted_at IS NULL`,
          [hostUserId],
        ),
        this.database.pool.query<{
          grossInr: number;
          feeInr: number;
        }>(
          `SELECT COALESCE(SUM(eb.subtotal_inr), 0)::int AS "grossInr",
                  COALESCE(SUM(eb.platform_fee_inr), 0)::int AS "feeInr"
           FROM experience_bookings eb
           INNER JOIN activities a ON a.id = eb.activity_id
           WHERE a.host_user_id = $1 AND eb.status = 'CONFIRMED'`,
          [hostUserId],
        ),
        this.database.pool.query<{
          ratingAvg: string | number | null;
          reviewCount: number;
          verifiedHostBadge: boolean;
        }>(
          `SELECT rating_avg AS "ratingAvg", review_count AS "reviewCount", verified_host_badge AS "verifiedHostBadge"
           FROM user_profiles WHERE user_id = $1 LIMIT 1`,
          [hostUserId],
        ),
        this.database.pool.query<HostPayoutAccountDto>(
          `SELECT id,
                  method,
                  upi_id AS "upiId",
                  bank_account_last4 AS "bankAccountLast4",
                  bank_ifsc AS "bankIfsc",
                  account_holder_name AS "accountHolderName",
                  is_verified AS "isVerified",
                  is_default AS "isDefault",
                  created_at AS "createdAt"
           FROM host_payout_accounts
           WHERE host_user_id = $1
           ORDER BY is_default DESC, created_at DESC
           LIMIT 1`,
          [hostUserId],
        ),
        this.database.pool.query<{
          id: string;
          grossAmountInr: number;
          platformFeeInr: number;
          netAmountInr: number;
          status: HostDashboardDto['recentPayouts'][number]['status'];
          referenceUtr: string | null;
          settledAt: Date | string | null;
          createdAt: Date | string;
        }>(
          `SELECT id,
                  gross_amount_inr AS "grossAmountInr",
                  platform_fee_inr AS "platformFeeInr",
                  net_amount_inr AS "netAmountInr",
                  status,
                  reference_utr AS "referenceUtr",
                  settled_at AS "settledAt",
                  created_at AS "createdAt"
           FROM host_payouts
           WHERE host_user_id = $1
           ORDER BY created_at DESC
           LIMIT 10`,
          [hostUserId],
        ),
        this.database.pool.query<BookingJoinRow>(
          `SELECT eb.id,
                  eb.activity_id AS "activityId",
                  a.title AS "activityTitle",
                  a.venue_name AS "venueName",
                  a.start_time AS "startTime",
                  eb.seats,
                  eb.unit_amount_inr AS "unitAmountInr",
                  eb.subtotal_inr AS "subtotalInr",
                  eb.platform_fee_inr AS "platformFeeInr",
                  eb.total_amount_inr AS "totalAmountInr",
                  eb.currency,
                  eb.payment_provider AS "paymentProvider",
                  eb.payment_method AS "paymentMethod",
                  eb.provider_order_id AS "providerOrderId",
                  eb.provider_payment_id AS "providerPaymentId",
                  eb.status,
                  eb.booking_code AS "bookingCode",
                  a.refund_policy AS "refundPolicy",
                  eb.refund_reason AS "refundReason",
                  eb.refund_amount_inr AS "refundAmountInr",
                  eb.paid_at AS "paidAt",
                  eb.refunded_at AS "refundedAt",
                  eb.created_at AS "createdAt"
           FROM experience_bookings eb
           INNER JOIN activities a ON a.id = eb.activity_id
           WHERE a.host_user_id = $1
           ORDER BY eb.created_at DESC
           LIMIT 12`,
          [hostUserId],
        ),
      ]);

    const stats = statsRes.rows[0] ?? {
      totalHostedPlans: 0,
      upcomingPlans: 0,
      totalAttendees: 0,
    };
    const grossEarningsInr = Number(earningsRes.rows[0]?.grossInr ?? 0);
    const platformFeesInr = Number(earningsRes.rows[0]?.feeInr ?? 0);
    const netEarningsInr = Math.max(0, grossEarningsInr - platformFeesInr);
    const settledPayoutInr = payoutsRes.rows
      .filter((p) => p.status === 'SETTLED')
      .reduce((sum, p) => sum + p.netAmountInr, 0);
    const claimedPayoutInr = payoutsRes.rows
      .filter((p) => p.status !== 'FAILED')
      .reduce((sum, p) => sum + p.netAmountInr, 0);

    const prof = profileRes.rows[0];
    return {
      totalHostedPlans: stats.totalHostedPlans,
      upcomingPlans: stats.upcomingPlans,
      totalAttendees: stats.totalAttendees,
      grossEarningsInr,
      platformFeesInr,
      netEarningsInr,
      pendingPayoutInr: Math.max(0, netEarningsInr - claimedPayoutInr),
      settledPayoutInr,
      ratingAvg: prof?.ratingAvg !== null && prof?.ratingAvg !== undefined ? Number(prof.ratingAvg) : null,
      reviewCount: Number(prof?.reviewCount ?? 0),
      verifiedHostBadge: Boolean(prof?.verifiedHostBadge),
      payoutAccount: accountRes.rows[0]
        ? {
            ...accountRes.rows[0],
            createdAt: toIso(accountRes.rows[0].createdAt) ?? new Date().toISOString(),
          }
        : null,
      recentPayouts: payoutsRes.rows.map((p) => ({
        ...p,
        settledAt: toIso(p.settledAt),
        createdAt: toIso(p.createdAt) ?? new Date().toISOString(),
      })),
      recentBookings: bookingsRes.rows.map(mapBooking),
    };
  }

  async upsertPayoutAccount(
    hostUserId: string,
    input: UpsertPayoutAccountInput,
  ): Promise<HostPayoutAccountDto> {
    await this.database.pool.query(
      `UPDATE host_payout_accounts SET is_default = FALSE WHERE host_user_id = $1`,
      [hostUserId],
    );
    const res = await this.database.pool.query<HostPayoutAccountDto>(
      `INSERT INTO host_payout_accounts (
         host_user_id, method, upi_id, bank_account_last4, bank_ifsc, account_holder_name, is_verified, is_default
       )
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, TRUE)
       RETURNING id,
                 method,
                 upi_id AS "upiId",
                 bank_account_last4 AS "bankAccountLast4",
                 bank_ifsc AS "bankIfsc",
                 account_holder_name AS "accountHolderName",
                 is_verified AS "isVerified",
                 is_default AS "isDefault",
                 created_at AS "createdAt"`,
      [
        hostUserId,
        input.method,
        input.method === 'UPI' ? input.upiId ?? null : null,
        input.method === 'BANK_ACCOUNT' ? input.bankAccountLast4 ?? null : null,
        input.method === 'BANK_ACCOUNT' ? input.bankIfsc?.toUpperCase() ?? null : null,
        input.accountHolderName,
      ],
    );
    const row = res.rows[0];
    if (!row) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not save payout account.');
    return {
      ...row,
      createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
    };
  }

  async requestPayout(hostUserId: string) {
    const dashboard = await this.getHostDashboard(hostUserId);
    if (!dashboard.payoutAccount) {
      throw new DomainException(ERROR_CODES.BAD_REQUEST, 'Add a UPI or bank payout account first.');
    }
    if (dashboard.pendingPayoutInr <= 0) {
      throw new DomainException(ERROR_CODES.CONFLICT, 'No available earnings to settle.');
    }
    const res = await this.database.pool.query<{ id: string }>(
      `INSERT INTO host_payouts (
         host_user_id, payout_account_id, gross_amount_inr, platform_fee_inr, net_amount_inr, status, reference_utr
       )
       VALUES ($1, $2, $3, $4, $5, 'PROCESSING', $6)
       RETURNING id`,
      [
        hostUserId,
        dashboard.payoutAccount.id,
        dashboard.pendingPayoutInr,
        0,
        dashboard.pendingPayoutInr,
        `UTR${randomBytes(5).toString('hex').toUpperCase()}`,
      ],
    );
    return { payoutId: res.rows[0]?.id, amountInr: dashboard.pendingPayoutInr, status: 'PROCESSING' };
  }
}
