import { Inject, Injectable } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import {
  type ConfirmExperienceBookingInput,
  type BookingRefundStatus,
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
  providerRefundStatus?: BookingRefundStatus;
  createdAt: Date | string;
}

interface RazorpayPaymentSnapshot {
  id?: unknown;
  order_id?: unknown;
  amount?: unknown;
  currency?: unknown;
  status?: unknown;
  captured?: unknown;
}

interface RazorpayRefundSnapshot {
  id?: unknown;
  payment_id?: unknown;
  amount?: unknown;
  currency?: unknown;
  status?: unknown;
  receipt?: unknown;
}

interface RazorpayPaymentsClient {
  payments: {
    fetch(paymentId: string): Promise<RazorpayPaymentSnapshot>;
    fetchMultipleRefund(
      paymentId: string,
      options: { count: number },
    ): Promise<{ items: RazorpayRefundSnapshot[] }>;
    refund(
      paymentId: string,
      options: { amount: number; receipt: string; notes: Record<string, string> },
    ): Promise<RazorpayRefundSnapshot>;
  };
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
    providerRefundStatus: row.providerRefundStatus ?? 'NONE',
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

      if (
        totalAmountInr > 0 &&
        this.config.NODE_ENV === 'production' &&
        this.config.PAID_BOOKINGS_ENABLED !== 'true'
      ) {
        throw new DomainException(
          ERROR_CODES.SERVICE_UNAVAILABLE,
          'Paid bookings are not enabled for this deployment.',
        );
      }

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
    const result = await this.database.pool.query<{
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
       WHERE id = $1 AND user_id = $2`,
      [bookingId, userId],
    );
    const booking = result.rows[0];
    if (!booking) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Booking not found.');
    if (booking.status === 'CONFIRMED') return this.getBooking(userId, bookingId);
    if (booking.status !== 'PENDING_PAYMENT') {
      throw new DomainException(ERROR_CODES.CONFLICT, 'This booking cannot be confirmed.');
    }

    if (input.simulateFailure) {
      if (
        this.config.NODE_ENV === 'production' ||
        (booking.total_amount_inr > 0 && !booking.provider_order_id?.startsWith('order_sbx_'))
      ) {
        throw new DomainException(
          ERROR_CODES.BAD_REQUEST,
          'Simulated failures are only available for development sandbox bookings.',
        );
      }
      await this.database.pool.query(
        `UPDATE experience_bookings SET status = 'FAILED', updated_at = NOW()
         WHERE id = $1 AND user_id = $2 AND status = 'PENDING_PAYMENT'`,
        [bookingId, userId],
      );
      return this.getBooking(userId, bookingId);
    }

    let paymentId: string | null = null;
    let verifiedSignature: string | null = null;
    const orderId = booking.provider_order_id;
    if (booking.total_amount_inr > 0) {
      if (!orderId) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'This booking has no payment order.');
      }

      const hasLiveKeys = Boolean(this.config.RAZORPAY_KEY_ID && this.config.RAZORPAY_KEY_SECRET);
      if (!hasLiveKeys) {
        if (this.config.NODE_ENV === 'production' || !orderId.startsWith('order_sbx_')) {
          throw new DomainException(
            ERROR_CODES.SERVICE_UNAVAILABLE,
            'Live payment verification is not configured.',
          );
        }
        paymentId = input.providerPaymentId ?? `pay_sbx_${randomBytes(6).toString('hex')}`;
      } else {
        paymentId = input.providerPaymentId ?? null;
        if (!paymentId || !input.providerSignature || input.providerOrderId !== orderId) {
          throw new DomainException(
            ERROR_CODES.UNAUTHORIZED,
            'Razorpay order ID, payment ID, and signature are required.',
          );
        }
        const expected = createHmac('sha256', this.config.RAZORPAY_KEY_SECRET as string)
          .update(`${orderId}|${paymentId}`)
          .digest();
        const provided = /^[a-f0-9]{64}$/i.test(input.providerSignature)
          ? Buffer.from(input.providerSignature, 'hex')
          : Buffer.alloc(0);
        if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
          throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Invalid Razorpay payment signature.');
        }
        verifiedSignature = input.providerSignature;
        await this.assertCapturedRazorpayPayment(orderId, paymentId, booking.total_amount_inr);
      }
    }

    return this.confirmCapturedBooking(
      userId,
      bookingId,
      orderId,
      paymentId,
      verifiedSignature,
    );
  }

  private async assertCapturedRazorpayPayment(
    orderId: string,
    paymentId: string,
    expectedAmountInr: number,
  ): Promise<void> {
    const keyId = this.config.RAZORPAY_KEY_ID;
    const keySecret = this.config.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new DomainException(ERROR_CODES.SERVICE_UNAVAILABLE, 'Razorpay verification is unavailable.');
    }

    try {
      const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret }) as unknown as
        RazorpayPaymentsClient;
      const payment = await razorpay.payments.fetch(paymentId);
      if (
        payment.id !== paymentId ||
        payment.order_id !== orderId ||
        Number(payment.amount) !== expectedAmountInr * 100 ||
        payment.currency !== 'INR' ||
        payment.status !== 'captured' ||
        payment.captured !== true
      ) {
        throw new DomainException(
          ERROR_CODES.UNAUTHORIZED,
          'Razorpay payment does not match this booking or is not captured.',
        );
      }
    } catch (error) {
      if (error instanceof DomainException) throw error;
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Could not verify payment status with Razorpay.',
      );
    }
  }

  private async confirmCapturedBooking(
    userId: string,
    bookingId: string,
    orderId: string | null,
    paymentId: string | null,
    signature: string | null,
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
      if (booking.status !== 'PENDING_PAYMENT' || booking.provider_order_id !== orderId) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'This payment order cannot confirm the booking.');
      }

      const act = await client.query<{
        id: string;
        joined_count: number;
        max_participants: number;
        status: string;
      }>(
        `SELECT id, joined_count, max_participants, status FROM activities WHERE id = $1 FOR UPDATE`,
        [booking.activity_id],
      );
      const activity = act.rows[0];
      if (
        !activity ||
        ['CANCELLED', 'COMPLETED'].includes(activity.status) ||
        activity.max_participants - activity.joined_count < booking.seats
      ) {
        throw new DomainException(ERROR_CODES.ACTIVITY_FULL, 'Spots filled before payment settled.');
      }

      if (booking.session_id) {
        const sessionRes = await client.query<{
          capacity: number;
          booked_count: number;
          status: string;
        }>(
          `SELECT capacity, booked_count, status FROM experience_sessions WHERE id = $1 FOR UPDATE`,
          [booking.session_id],
        );
        const session = sessionRes.rows[0];
        if (
          !session ||
          session.status !== 'SCHEDULED' ||
          session.capacity - session.booked_count < booking.seats
        ) {
          throw new DomainException(ERROR_CODES.ACTIVITY_FULL, 'Spots filled before payment settled.');
        }
      }

      await client.query(
        `UPDATE experience_bookings
         SET status = 'CONFIRMED', provider_payment_id = $2, provider_signature = $3,
             paid_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND status = 'PENDING_PAYMENT'`,
        [bookingId, paymentId, signature],
      );

      if (booking.session_id) {
        await client.query(
          `UPDATE experience_sessions
           SET booked_count = booked_count + $2,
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
         SET joined_count = joined_count + $2,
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

  async handleRazorpayWebhook(
    payload: Record<string, unknown>,
    signature: string | undefined,
    rawBody: Buffer | undefined,
  ) {
    const webhookSecret = this.config.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new DomainException(ERROR_CODES.SERVICE_UNAVAILABLE, 'Razorpay webhooks are not configured.');
    }
    if (!signature || !rawBody) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Missing Razorpay webhook signature or raw body.');
    }
    const expected = createHmac('sha256', webhookSecret).update(rawBody).digest();
    const provided = /^[a-f0-9]{64}$/i.test(signature) ? Buffer.from(signature, 'hex') : Buffer.alloc(0);
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Invalid Razorpay signature.');
    }

    const nestedPayment = (
      payload.payload as { payment?: { entity?: { order_id?: unknown; id?: unknown } } } | undefined
    )?.payment?.entity;
    const orderId = typeof nestedPayment?.order_id === 'string' ? nestedPayment.order_id : undefined;
    const paymentId = typeof nestedPayment?.id === 'string' ? nestedPayment.id : undefined;

    if (payload.event === 'payment.captured' && orderId && paymentId) {
      const bookingRes = await this.database.pool.query<{
        id: string;
        user_id: string;
        total_amount_inr: number;
      }>(
        `SELECT id, user_id, total_amount_inr
         FROM experience_bookings WHERE provider_order_id = $1 LIMIT 1`,
        [orderId],
      );
      const booking = bookingRes.rows[0];
      if (booking) {
        await this.assertCapturedRazorpayPayment(orderId, paymentId, booking.total_amount_inr);
        await this.confirmCapturedBooking(booking.user_id, booking.id, orderId, paymentId, null);
      }
    }

    const nestedRefund = (
      payload.payload as {
        refund?: {
          entity?: {
            id?: unknown;
            payment_id?: unknown;
            status?: unknown;
            amount?: unknown;
            currency?: unknown;
          };
        };
      } | undefined
    )?.refund?.entity;
    const refundId = typeof nestedRefund?.id === 'string' ? nestedRefund.id : undefined;
    const refundPaymentId =
      typeof nestedRefund?.payment_id === 'string' ? nestedRefund.payment_id : undefined;
    const refundAmountPaise = Number(nestedRefund?.amount);
    if (
      (payload.event === 'refund.processed' || payload.event === 'refund.failed') &&
      refundId &&
      refundPaymentId &&
      nestedRefund?.currency === 'INR' &&
      Number.isSafeInteger(refundAmountPaise) &&
      refundAmountPaise > 0 &&
      refundAmountPaise % 100 === 0
    ) {
      const refundStatus = payload.event === 'refund.processed' ? 'PROCESSED' : 'FAILED';
      await this.database.pool.query(
        `UPDATE experience_bookings
         SET provider_refund_id = COALESCE(provider_refund_id, $1),
             provider_refund_status = $3,
             status = CASE
               WHEN $3 = 'PROCESSED' THEN 'REFUNDED'
               WHEN status = 'CONFIRMED' THEN 'REFUND_REQUESTED'
               ELSE status
             END,
             refunded_at = CASE WHEN $3 = 'PROCESSED' THEN COALESCE(refunded_at, NOW()) ELSE refunded_at END,
             updated_at = NOW()
         WHERE provider_payment_id = $2
           AND provider_refund_id = $1
           AND refund_amount_inr = $4
           AND status IN ('CONFIRMED', 'REFUND_REQUESTED')`,
        [refundId, refundPaymentId, refundStatus, refundAmountPaise / 100],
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
              eb.provider_refund_status AS "providerRefundStatus",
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
              eb.provider_refund_status AS "providerRefundStatus",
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
    return this.refundBooking(userId, bookingId, input.reason, false);
  }

  async requestSafetyRefund(
    userId: string,
    bookingId: string,
    reason: string,
  ): Promise<ExperienceBookingDto> {
    return this.refundBooking(userId, bookingId, reason, true);
  }

  private async refundBooking(
    userId: string,
    bookingId: string,
    reason: string,
    forceFullRefund: boolean,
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
        provider_refund_status: BookingRefundStatus | null;
        refund_policy: string;
        start_time: Date;
      }>(
        `SELECT eb.id, eb.activity_id, eb.seats, eb.status, eb.total_amount_inr, eb.subtotal_inr,
                eb.provider_refund_status,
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
      const retryingFailedRefund =
        booking.status === 'REFUND_REQUESTED' && booking.provider_refund_status === 'FAILED';
      if (booking.status === 'REFUND_REQUESTED' && !retryingFailedRefund) {
        await client.query('COMMIT');
        return this.getBooking(userId, bookingId);
      }
      if (booking.status !== 'CONFIRMED' && !retryingFailedRefund) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'Only confirmed bookings can be refunded.');
      }

      const refundAmount = forceFullRefund
        ? booking.total_amount_inr
        : booking.refund_policy === 'STRICT'
          ? Math.round(booking.subtotal_inr * 0.5)
          : booking.refund_policy === 'NONE'
            ? 0
            : booking.total_amount_inr;

      let providerRefundId: string | null = null;
      let providerRefundStatus: BookingRefundStatus = 'NONE';
      let bookingStatus: ExperienceBookingDto['status'] = 'REFUNDED';
      if (refundAmount > 0) {
        const paymentRes = await client.query<{
          payment_provider: string;
          provider_payment_id: string | null;
        }>(
          `SELECT payment_provider, provider_payment_id FROM experience_bookings WHERE id = $1`,
          [bookingId],
        );
        const payment = paymentRes.rows[0];
        if (
          !payment ||
          payment.payment_provider !== 'RAZORPAY' ||
          !payment.provider_payment_id ||
          !this.config.RAZORPAY_KEY_ID ||
          !this.config.RAZORPAY_KEY_SECRET
        ) {
          throw new DomainException(
            ERROR_CODES.SERVICE_UNAVAILABLE,
            'A provider-backed refund is not available for this payment.',
          );
        }

        const razorpay = new Razorpay({
          key_id: this.config.RAZORPAY_KEY_ID,
          key_secret: this.config.RAZORPAY_KEY_SECRET,
        }) as unknown as RazorpayPaymentsClient;
        const receiptBase = `ext_${bookingId.replace(/-/g, '')}`;
        const existingRefunds = await razorpay.payments.fetchMultipleRefund(payment.provider_payment_id, {
          count: 100,
        });
        const matchingRefunds = existingRefunds.items
          .filter(
            (item) =>
              typeof item.receipt === 'string' &&
              (item.receipt === receiptBase || item.receipt.startsWith(`${receiptBase}_`)),
          );
        const attemptNumber = (item: RazorpayRefundSnapshot) =>
          item.receipt === receiptBase
            ? 1
            : Number(String(item.receipt).slice(receiptBase.length + 1)) || 1;
        const latestRefund = matchingRefunds.reduce<RazorpayRefundSnapshot | undefined>(
          (latest, item) => (!latest || attemptNumber(item) > attemptNumber(latest) ? item : latest),
          undefined,
        );
        const refund = latestRefund && latestRefund.status !== 'failed'
          ? latestRefund
          : await razorpay.payments.refund(payment.provider_payment_id, {
              amount: refundAmount * 100,
              receipt: latestRefund ? `${receiptBase}_${attemptNumber(latestRefund) + 1}` : receiptBase,
              notes: { bookingId },
            });
        if (
          refund.payment_id !== payment.provider_payment_id ||
          Number(refund.amount) !== refundAmount * 100 ||
          refund.currency !== 'INR' ||
          typeof refund.id !== 'string'
        ) {
          throw new DomainException(ERROR_CODES.CONFLICT, 'Razorpay returned a mismatched refund.');
        }
        if (refund.status === 'failed') {
          throw new DomainException(ERROR_CODES.SERVICE_UNAVAILABLE, 'Razorpay could not process this refund.');
        }
        if (refund.status !== 'processed' && refund.status !== 'pending') {
          throw new DomainException(ERROR_CODES.SERVICE_UNAVAILABLE, 'Razorpay refund status is unavailable.');
        }
        providerRefundId = refund.id;
        providerRefundStatus = refund.status === 'processed' ? 'PROCESSED' : 'PENDING';
        bookingStatus = refund.status === 'processed' ? 'REFUNDED' : 'REFUND_REQUESTED';
      }

      await client.query(
        `UPDATE experience_bookings
         SET status = $4,
             refund_reason = $2,
             refund_amount_inr = $3,
             provider_refund_id = $5,
             provider_refund_status = $6,
             refunded_at = CASE WHEN $4 = 'REFUNDED' THEN NOW() ELSE NULL END,
             updated_at = NOW()
         WHERE id = $1`,
        [bookingId, reason, refundAmount, bookingStatus, providerRefundId, providerRefundStatus],
      );
      if (booking.status === 'CONFIRMED') {
        await client.query(
          `UPDATE activity_participants
           SET status = 'LEFT', leave_reason = 'Booking refunded', left_at = NOW()
           WHERE activity_id = $1 AND user_id = $2 AND status = 'CONFIRMED'`,
          [booking.activity_id, userId],
        );
        await client.query(
          `UPDATE activities
           SET joined_count = GREATEST(0, joined_count - $2),
               status = CASE WHEN status = 'FULL' THEN 'PUBLISHED' ELSE status END
           WHERE id = $1`,
          [booking.activity_id, booking.seats],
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

  async getHostDashboard(hostUserId: string): Promise<HostDashboardDto> {
    const [statsRes, earningsRes, profileRes, accountRes, payoutsRes, payoutTotalsRes, bookingsRes] =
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
        this.database.pool.query<{ settledInr: number; claimedInr: number }>(
          `SELECT COALESCE(SUM(net_amount_inr) FILTER (WHERE status = 'SETTLED'), 0)::int AS "settledInr",
                  COALESCE(SUM(net_amount_inr) FILTER (WHERE status <> 'FAILED'), 0)::int AS "claimedInr"
           FROM host_payouts
           WHERE host_user_id = $1`,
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
                  eb.provider_refund_status AS "providerRefundStatus",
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
    const settledPayoutInr = Number(payoutTotalsRes.rows[0]?.settledInr ?? 0);
    const claimedPayoutInr = Number(payoutTotalsRes.rows[0]?.claimedInr ?? 0);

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
       VALUES ($1, $2, $3, $4, $5, $6, FALSE, TRUE)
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
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const host = await client.query<{ id: string }>(
        `SELECT id FROM users WHERE id = $1 FOR UPDATE`,
        [hostUserId],
      );
      if (!host.rows[0]) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Host account not found.');

      const accountRes = await client.query<{
        id: string;
        method: string;
        is_verified: boolean;
      }>(
        `SELECT id, method, is_verified
         FROM host_payout_accounts
         WHERE host_user_id = $1 AND is_default = TRUE
         ORDER BY created_at DESC
         LIMIT 1`,
        [hostUserId],
      );
      const account = accountRes.rows[0];
      if (!account) {
        throw new DomainException(ERROR_CODES.BAD_REQUEST, 'Add a payout account before requesting settlement.');
      }
      if (!account.is_verified) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'An admin must verify this payout account first.');
      }
      if (account.method !== 'UPI') {
        throw new DomainException(
          ERROR_CODES.BAD_REQUEST,
          'Bank payouts are unavailable until secure full account details are supported.',
        );
      }

      const [earningsRes, claimedRes] = await Promise.all([
        client.query<{ gross_inr: number; fee_inr: number }>(
          `SELECT COALESCE(SUM(eb.subtotal_inr), 0)::int AS gross_inr,
                  COALESCE(SUM(eb.platform_fee_inr), 0)::int AS fee_inr
           FROM experience_bookings eb
           INNER JOIN activities a ON a.id = eb.activity_id
           WHERE a.host_user_id = $1 AND eb.status = 'CONFIRMED'`,
          [hostUserId],
        ),
        client.query<{ claimed_inr: number }>(
          `SELECT COALESCE(SUM(net_amount_inr) FILTER (WHERE status <> 'FAILED'), 0)::int AS claimed_inr
           FROM host_payouts WHERE host_user_id = $1`,
          [hostUserId],
        ),
      ]);
      const grossInr = Number(earningsRes.rows[0]?.gross_inr ?? 0);
      const feeInr = Number(earningsRes.rows[0]?.fee_inr ?? 0);
      const claimedInr = Number(claimedRes.rows[0]?.claimed_inr ?? 0);
      const amountInr = Math.max(0, grossInr - feeInr - claimedInr);
      if (amountInr <= 0) {
        throw new DomainException(ERROR_CODES.CONFLICT, 'No available earnings to settle.');
      }

      const res = await client.query<{ id: string }>(
        `INSERT INTO host_payouts (
           host_user_id, payout_account_id, gross_amount_inr, platform_fee_inr, net_amount_inr, status, reference_utr
         )
         VALUES ($1, $2, $3, 0, $3, 'PENDING', NULL)
         RETURNING id`,
        [hostUserId, account.id, amountInr],
      );
      await client.query('COMMIT');
      return { payoutId: res.rows[0]?.id, amountInr, status: 'PENDING' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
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
