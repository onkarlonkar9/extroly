import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  RawBody,
} from '@nestjs/common';
import {
  ConfirmExperienceBookingSchema,
  type ConfirmExperienceBookingInput,
  CreateExperienceBookingSchema,
  type CreateExperienceBookingInput,
  CreateExperienceSessionSchema,
  type CreateExperienceSessionInput,
  HostGuestCheckInSchema,
  type HostGuestCheckInInput,
  RequestBookingRefundSchema,
  type RequestBookingRefundInput,
  UpsertPayoutAccountSchema,
  type UpsertPayoutAccountInput,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { BookingsService } from './bookings.service';

@Controller('experiences')
export class ExperiencesController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.bookings.listExperiences(user.id);
  }

  @Get(':id')
  getDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
  ) {
    return this.bookings.getExperienceDetail(user.id, activityId);
  }

  @Get(':id/sessions')
  listSessions(@Param('id', { schema: UuidSchema }) activityId: string) {
    return this.bookings.listExperienceSessions(activityId);
  }

  @Post(':id/sessions')
  createSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
    @Body({ schema: CreateExperienceSessionSchema }) input: CreateExperienceSessionInput,
  ) {
    return this.bookings.createExperienceSession(user.id, activityId, input);
  }
}

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  createOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: CreateExperienceBookingSchema }) input: CreateExperienceBookingInput,
  ) {
    return this.bookings.createOrder(user.id, input);
  }

  @Get('me')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.bookings.listMyBookings(user.id);
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) bookingId: string,
  ) {
    return this.bookings.getBooking(user.id, bookingId);
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) bookingId: string,
    @Body({ schema: ConfirmExperienceBookingSchema }) input: ConfirmExperienceBookingInput,
  ) {
    return this.bookings.confirmPayment(user.id, bookingId, input);
  }

  @Post(':id/refund')
  @HttpCode(HttpStatus.OK)
  refund(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) bookingId: string,
    @Body({ schema: RequestBookingRefundSchema }) input: RequestBookingRefundInput,
  ) {
    return this.bookings.requestRefund(user.id, bookingId, input);
  }

  @Public()
  @Post('webhook/razorpay')
  @HttpCode(HttpStatus.OK)
  razorpayWebhook(
    @Body() payload: Record<string, unknown>,
    @Headers('x-razorpay-signature') signature?: string,
    @RawBody() rawBody?: Buffer,
  ) {
    return this.bookings.handleRazorpayWebhook(payload, signature, rawBody);
  }
}

@Controller('host')
export class HostEarningsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('dashboard')
  getDashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.bookings.getHostDashboard(user.id);
  }

  @Put('payout-account')
  upsertPayoutAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: UpsertPayoutAccountSchema }) input: UpsertPayoutAccountInput,
  ) {
    return this.bookings.upsertPayoutAccount(user.id, input);
  }

  @Post('payouts/request')
  @HttpCode(HttpStatus.OK)
  requestPayout(@CurrentUser() user: AuthenticatedUser) {
    return this.bookings.requestPayout(user.id);
  }

  @Get('profile/:hostId')
  getHostProfile(@Param('hostId', { schema: UuidSchema }) hostId: string) {
    return this.bookings.getHostPublicProfile(hostId);
  }

  @Get('guests/:activityId')
  listHostGuests(
    @CurrentUser() user: AuthenticatedUser,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
  ) {
    return this.bookings.listHostGuests(user.id, activityId);
  }

  @Post('guests/:activityId/check-in')
  @HttpCode(HttpStatus.OK)
  checkInGuest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
    @Body({ schema: HostGuestCheckInSchema }) input: HostGuestCheckInInput,
  ) {
    return this.bookings.checkInGuestByHost(user.id, activityId, input.guestUserId);
  }
}
