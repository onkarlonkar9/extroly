import { Inject, Injectable } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import {
  type ConfirmExperienceBookingInput,
  type CreateExperienceBookingInput,
  type CreateExperienceSessionInput,
  ERROR_CODES,
  type ExperienceBookingDto,
  type ExperienceSessionDto,
  type HostDashboardDto,
  type HostGuestItemDto,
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

  async listExperiences(viewerId: string, hostUserId?: string) {
    const res = await this.database.pool.query<
      ActivitySummaryRow & {
        hostUserId: string;
        isPaidExperience: boolean;
        refundPolicy: string;
        ratingAvg: string | number | null;
        reviewCount: number;
      }
    >(
      `SELECT a.id,
              a.host_user_id AS "hostUserId",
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
         AND ($2::uuid IS NULL OR a.host_user_id = $2::uuid)
         AND (a.cost_type = 'PAID_EXPERIENCE' OR a.is_paid_experience = TRUE OR a.cost_amount_inr IS NOT NULL)
       ORDER BY (a.is_paid_experience OR a.cost_type = 'PAID_EXPERIENCE') DESC, a.start_time ASC
       LIMIT 30`,
      [viewerId, hostUserId ?? null],
    );
    return res.rows.map((row) => ({
      ...mapActivitySummary(row),
      hostUserId: row.hostUserId,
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

      let unitAmountInr = activity.cost_amount_inr ?? 0;
      if (input.sessionId) {
        const sessRes = await client.query<{
          id: string;
          capacity: number;
          booked_count: number;
          price_inr: number;
          status: string;
        }>(
          `SELECT id, capacity, booked_count, price_inr, status
           FROM experience_sessions
           WHERE id = $1 AND activity_id = $2
           FOR UPDATE`,
          [input.sessionId, input.activityId],
        );
        const session = sessRes.rows[0];
        if (!session || session.status !== 'SCHEDULED') {
          throw new DomainException(
            ERROR_CODES.BOOKING_UNAVAILABLE,
            'Selected experience session is unavailable.',
          );
        }
        if (session.capacity - session.booked_count < input.seats) {
          throw new DomainException(
            ERROR_CODES.ACTIVITY_FULL,
            'Not enough seats left for this session.',
          );
        }
        unitAmountInr = session.price_inr;
      }

      const subtotalInr = unitAmountInr * input.seats;
      const platformFeeInr = Math.round((subtotalInr * (activity.platform_fee_bps ?? 500)) / 10000);
      const totalAmountInr = subtotalInr + platformFeeInr;
      const bookingCode = `EXB${randomBytes(3).toString('hex').toUpperCase()}`;

      let orderId: string | null = null;
      const hasLiveKeys = Boolean(this.config.RAZORPAY_KEY_ID && this.config.RAZORPAY_KEY_SECRET);
      if (totalAmountInr > 0) {
        if (hasLiveKeys) {
          try {
            const clientRzp = new Razorpay({
              key_id: this.config.RAZORPAY_KEY_ID,
              key_secret: this.config.RAZORPAY_KEY_SECRET,
            });
            const order = await clientRzp.orders.create({
              amount: totalAmountInr * 100,
              currency: 'INR',
              receipt: bookingCode,
              notes: {
                activityId: input.activityId,
                userId,
              },
            });
            orderId = order.id;
          } catch {
            throw new DomainException(
              ERROR_CODES.SERVICE_UNAVAILABLE,
              'Payment order could not be initialized with Razorpay.',
            );
          }
        } else if (this.config.NODE_ENV === 'production') {
          throw new DomainException(
            ERROR_CODES.SERVICE_UNAVAILABLE,
            'Razorpay credentials are missing in production.',
          );
        } else {
          orderId = `order_sbx_${randomBytes(6).toString('hex')}`;
        }
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO experience_bookings (
           activity_id, session_id, user_id, seats, unit_amount_inr, subtotal_inr, platform_fee_inr,
           total_amount_inr, currency, payment_provider, payment_method, provider_order_id,
           status, booking_code
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'INR', $9, $10, $11, 'PENDING_PAYMENT', $12)
         RETURNING id`,
        [
          input.activityId,
          input.sessionId ?? null,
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
          mode: hasLiveKeys ? 'razorpay' : 'sandbox',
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
        session_id: string | null;
        user_id: string;
        seats: number;
        total_amount_inr: number;
        provider_order_id: string | null;
        status: string;
      }>(
        `SELECT id, activity_id, session_id, user_id, seats, total_amount_inr, provider_order_id, status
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
        if (this.config.NODE_ENV === 'production') {
          throw new DomainException(
            ERROR_CODES.BAD_REQUEST,
            'Simulated failures are disabled in production.',
          );
        }
        await client.query(
          `UPDATE experience_bookings SET status = 'FAILED', updated_at = NOW() WHERE id = $1`,
          [bookingId],
        );
        await client.query('COMMIT');
        return this.getBooking(userId, bookingId);
      }

      const secret = this.config.RAZORPAY_KEY_SECRET;
      let paymentId = input.providerPaymentId;
      if (booking.total_amount_inr > 0 && secret) {
        const orderId = input.providerOrderId ?? booking.provider_order_id;
        if (!orderId || !paymentId || !input.providerSignature) {
          throw new DomainException(
            ERROR_CODES.UNAUTHORIZED,
            'Razorpay order ID, payment ID, and signature are required.',
          );
        }
        const expected = createHmac('sha256', secret)
          .update(`${orderId}|${paymentId}`)
          .digest('hex');
        const sigBuf = Buffer.from(input.providerSignature, 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
          await client.query(
            `UPDATE experience_bookings SET status = 'FAILED', updated_at = NOW() WHERE id = $1`,
            [bookingId],
          );
          await client.query('COMMIT');
          throw new DomainException(
            ERROR_CODES.UNAUTHORIZED,
            'Invalid Razorpay payment signature.',
          );
        }
      } else {
        paymentId = paymentId ?? `pay_sbx_${randomBytes(6).toString('hex')}`;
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

      await client.query(
        `UPDATE experience_bookings
         SET status = 'CONFIRMED',
             provider_payment_id = $2,
             provider_signature = $3,
             paid_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [bookingId, paymentId ?? null, input.providerSignature ?? null],
      );

      if (booking.session_id) {
        await client.query(
          `UPDATE experience_sessions
           SET booked_count = LEAST(capacity, booked_count + $2),
               status = CASE WHEN booked_count + $2 >= capacity THEN 'FULL' ELSE status END,
               updated_at = NOW()
           WHERE id = $1`,
          [booking.session_id, booking.seats],
        );
      }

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
      const sigBuf = Buffer.from(signature, 'utf8');
      const expBuf = Buffer.from(expected, 'utf8');
      if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
        throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Invalid Razorpay signature.');
      }
    }

    const nestedPayment = (
      payload.payload as { payment?: { entity?: { order_id?: unknown; id?: unknown } } } | undefined
    )?.payment?.entity;
    const orderId =
      typeof nestedPayment?.order_id === 'string'
        ? nestedPayment.order_id
        : typeof payload.orderId === 'string'
          ? payload.orderId
          : undefined;
    const paymentId =
      typeof nestedPayment?.id === 'string'
        ? nestedPayment.id
        : typeof payload.paymentId === 'string'
          ? payload.paymentId
          : undefined;

    if (orderId && payload.event === 'payment.captured') {
      const bookingRes = await this.database.pool.query<{ id: string; user_id: string }>(
        `SELECT id, user_id FROM experience_bookings WHERE provider_order_id = $1 LIMIT 1`,
        [orderId],
      );
      const bk = bookingRes.rows[0];
      if (bk) {
        await this.database.pool.query(
          `UPDATE experience_bookings
           SET status = 'CONFIRMED',
               provider_payment_id = COALESCE($2, provider_payment_id),
               paid_at = COALESCE(paid_at, NOW()),
               updated_at = NOW()
           WHERE id = $1 AND status = 'PENDING_PAYMENT'`,
          [bk.id, paymentId ?? null],
        );
      }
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

  async listExperienceSessions(activityId: string): Promise<ExperienceSessionDto[]> {
    const res = await this.database.pool.query<{
      id: string;
      activityId: string;
      title: string;
      startTime: Date | string;
      endTime: Date | string;
      capacity: number;
      bookedCount: number;
      priceInr: number;
      status: ExperienceSessionDto['status'];
      createdAt: Date | string;
    }>(
      `SELECT id,
              activity_id AS "activityId",
              title,
              start_time AS "startTime",
              end_time AS "endTime",
              capacity,
              booked_count AS "bookedCount",
              price_inr AS "priceInr",
              status,
              created_at AS "createdAt"
       FROM experience_sessions
       WHERE activity_id = $1
       ORDER BY start_time ASC
       LIMIT 30`,
      [activityId],
    );
    return res.rows.map((row) => ({
      id: row.id,
      activityId: row.activityId,
      title: row.title,
      startTime: toIso(row.startTime) ?? new Date().toISOString(),
      endTime: toIso(row.endTime) ?? new Date().toISOString(),
      capacity: Number(row.capacity),
      bookedCount: Number(row.bookedCount),
      priceInr: Number(row.priceInr),
      status: row.status,
      createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
    }));
  }

  async createExperienceSession(
    hostUserId: string,
    activityId: string,
    input: CreateExperienceSessionInput,
  ): Promise<ExperienceSessionDto> {
    const act = await this.database.pool.query<{ host_user_id: string }>(
      `SELECT host_user_id FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [activityId],
    );
    if (!act.rows[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Experience not found.');
    }
    if (act.rows[0].host_user_id !== hostUserId) {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Only the host can add sessions for this experience.',
      );
    }
    if (new Date(input.endTime) <= new Date(input.startTime)) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Session end time must be after start time.',
      );
    }
    const res = await this.database.pool.query<{ id: string }>(
      `INSERT INTO experience_sessions (activity_id, title, start_time, end_time, capacity, price_inr)
       VALUES ($1, $2, $3::timestamptz, $4::timestamptz, $5, $6)
       RETURNING id`,
      [activityId, input.title, input.startTime, input.endTime, input.capacity, input.priceInr],
    );
    const sessions = await this.listExperienceSessions(activityId);
    const created = sessions.find((s) => s.id === res.rows[0]?.id);
    if (!created) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not load session.');
    return created;
  }

  async getExperienceDetail(viewerId: string, activityId: string) {
    const experiences = await this.listExperiences(viewerId);
    const matched = experiences.find((item) => item.id === activityId);
    if (!matched) {
      const fallback = await this.database.pool.query<{
        id: string;
        title: string;
        description: string;
        refundPolicy: string;
        ratingAvg: string | number | null;
        reviewCount: number;
      }>(
        `SELECT id, title, description, refund_policy AS "refundPolicy",
                rating_avg AS "ratingAvg", review_count AS "reviewCount"
         FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
        [activityId],
      );
      if (!fallback.rows[0]) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Experience not found.');
      }
    }
    const [sessions, reviewsRes] = await Promise.all([
      this.listExperienceSessions(activityId),
      this.database.pool.query<{
        id: string;
        rating: number;
        comment: string | null;
        reviewerName: string;
        createdAt: Date | string;
      }>(
        `SELECT r.id, r.rating, r.comment, p.display_name AS "reviewerName", r.created_at AS "createdAt"
         FROM activity_reviews r
         INNER JOIN user_profiles p ON p.user_id = r.reviewer_user_id
         WHERE r.activity_id = $1 AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC
         LIMIT 20`,
        [activityId],
      ),
    ]);
    return {
      experience: matched ?? null,
      sessions,
      reviews: reviewsRes.rows.map((row) => ({
        id: row.id,
        rating: Number(row.rating),
        comment: row.comment,
        reviewerName: row.reviewerName,
        createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
      })),
    };
  }

  async getHostPublicProfile(hostUserId: string) {
    const [profRes, expRes, revRes] = await Promise.all([
      this.database.pool.query<{
        userId: string;
        displayName: string;
        bio: string | null;
        avatarUrl: string | null;
        neighborhoodName: string | null;
        isVerifiedIdentity: boolean;
        verifiedHostBadge: boolean;
        hostedCompletedCount: number;
        ratingAvg: string | number | null;
        reviewCount: number;
      }>(
        `SELECT u.id AS "userId",
                p.display_name AS "displayName",
                p.bio,
                ma.public_url AS "avatarUrl",
                n.name AS "neighborhoodName",
                p.is_verified_identity AS "isVerifiedIdentity",
                p.verified_host_badge AS "verifiedHostBadge",
                p.hosted_completed_count AS "hostedCompletedCount",
                p.rating_avg AS "ratingAvg",
                p.review_count AS "reviewCount"
         FROM users u
         INNER JOIN user_profiles p ON p.user_id = u.id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         LEFT JOIN neighborhoods n ON n.id = p.neighborhood_id
         WHERE u.id = $1 AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
         LIMIT 1`,
        [hostUserId],
      ),
      this.listExperiences(hostUserId, hostUserId),
      this.database.pool.query<{
        id: string;
        activityTitle: string;
        reviewerName: string;
        rating: number;
        comment: string | null;
        createdAt: Date | string;
      }>(
        `SELECT r.id,
                a.title AS "activityTitle",
                p.display_name AS "reviewerName",
                r.rating,
                r.comment,
                r.created_at AS "createdAt"
         FROM activity_reviews r
         INNER JOIN activities a ON a.id = r.activity_id
         INNER JOIN user_profiles p ON p.user_id = r.reviewer_user_id
         WHERE r.host_user_id = $1 AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC
         LIMIT 20`,
        [hostUserId],
      ),
    ]);
    const prof = profRes.rows[0];
    if (!prof) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Host profile not found.');
    }
    return {
      host: {
        userId: prof.userId,
        displayName: prof.displayName,
        bio: prof.bio,
        avatarUrl: prof.avatarUrl,
        neighborhoodName: prof.neighborhoodName,
        isVerifiedIdentity: Boolean(prof.isVerifiedIdentity),
        verifiedHostBadge: Boolean(prof.verifiedHostBadge),
        hostedCompletedCount: Number(prof.hostedCompletedCount ?? 0),
        ratingAvg: prof.ratingAvg !== null ? Number(prof.ratingAvg) : null,
        reviewCount: Number(prof.reviewCount ?? 0),
      },
      experiences: expRes,
      reviews: revRes.rows.map((r) => ({
        id: r.id,
        activityTitle: r.activityTitle,
        reviewerName: r.reviewerName,
        rating: Number(r.rating),
        comment: r.comment,
        createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
      })),
    };
  }

  async listHostGuests(hostUserId: string, activityId: string): Promise<HostGuestItemDto[]> {
    const act = await this.database.pool.query<{ host_user_id: string }>(
      `SELECT host_user_id FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [activityId],
    );
    if (!act.rows[0]) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Activity not found.');
    if (act.rows[0].host_user_id !== hostUserId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the host can view guest rosters.');
    }

    const res = await this.database.pool.query<{
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      participantStatus: string;
      checkedInAt: Date | string | null;
      bookingId: string | null;
      bookingCode: string | null;
      bookingStatus: HostGuestItemDto['bookingStatus'];
      seats: number | null;
      totalAmountInr: number | null;
    }>(
      `SELECT ap.user_id AS "userId",
              p.display_name AS "displayName",
              ma.public_url AS "avatarUrl",
              ap.status AS "participantStatus",
              ap.checked_in_at AS "checkedInAt",
              eb.id AS "bookingId",
              eb.booking_code AS "bookingCode",
              eb.status AS "bookingStatus",
              eb.seats,
              eb.total_amount_inr AS "totalAmountInr"
       FROM activity_participants ap
       INNER JOIN user_profiles p ON p.user_id = ap.user_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       LEFT JOIN LATERAL (
         SELECT id, booking_code, status, seats, total_amount_inr
         FROM experience_bookings
         WHERE activity_id = ap.activity_id AND user_id = ap.user_id
         ORDER BY created_at DESC
         LIMIT 1
       ) eb ON TRUE
       WHERE ap.activity_id = $1 AND ap.role = 'PARTICIPANT'
       ORDER BY ap.joined_at ASC`,
      [activityId],
    );
    return res.rows.map((row) => ({
      userId: row.userId,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      participantStatus: row.participantStatus,
      checkedInAt: toIso(row.checkedInAt),
      checkinCode: `EXT${row.userId.replace(/-/g, '').slice(0, 6).toUpperCase()}`,
      bookingId: row.bookingId,
      bookingCode: row.bookingCode,
      bookingStatus: row.bookingStatus,
      seats: Number(row.seats ?? 1),
      totalAmountInr: Number(row.totalAmountInr ?? 0),
    }));
  }

  async checkInGuestByHost(hostUserId: string, activityId: string, guestUserId: string) {
    const act = await this.database.pool.query<{ host_user_id: string }>(
      `SELECT host_user_id FROM activities WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [activityId],
    );
    if (!act.rows[0]) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Activity not found.');
    if (act.rows[0].host_user_id !== hostUserId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the host can check in guests.');
    }
    await this.database.pool.query(
      `UPDATE activity_participants
       SET checked_in_at = NOW(), check_in_method = 'HOST'
       WHERE activity_id = $1 AND user_id = $2 AND status = 'CONFIRMED'`,
      [activityId, guestUserId],
    );
    return { checkedIn: true, guestUserId };
  }
}
