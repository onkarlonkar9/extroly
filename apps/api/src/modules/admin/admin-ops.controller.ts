import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Res } from '@nestjs/common';
import {
  AdminAnnouncementSchema,
  type AdminAnnouncementInput,
  AdminReviewModerationSchema,
  type AdminReviewModerationInput,
  AdminUpdateSettingSchema,
  type AdminUpdateSettingInput,
  AdminUserActionSchema,
  type AdminUserActionInput,
  CreateModerationCaseNoteSchema,
  type CreateModerationCaseNoteInput,
  ReviewVerificationDecisionSchema,
  type ReviewVerificationDecisionInput,
  SUPPORT_TICKET_STATUSES,
  UuidSchema,
} from '@extroly/contracts';
import type { Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminOpsService } from './admin-ops.service';

const UsersQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.string().trim().optional(),
  role: z.string().trim().optional(),
  onlyHosts: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const VerificationsQuerySchema = z.object({
  status: z.string().trim().optional(),
  type: z.string().trim().optional(),
});

const ActivitiesQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.string().trim().optional(),
  paidOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const ModerateActivitySchema = z.object({
  action: z.enum(['PAUSE', 'RESTORE', 'CANCEL']),
  reason: z.string().trim().min(3).max(240),
});

const CommunityStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'PAUSED', 'ARCHIVED']),
});

const SearchQuerySchema = z.object({ q: z.string().trim().max(80).optional() });

const ReportsQuerySchema = z.object({
  status: z.string().trim().optional(),
  tier: z.string().trim().optional(),
  targetType: z.string().trim().optional(),
});

const BulkRefundSchema = z.object({
  reason: z.string().trim().min(3).max(300),
  activityId: UuidSchema.optional(),
});

const StatusFilterSchema = z.object({ status: z.string().trim().optional() });

const SettlePayoutSchema = z.object({
  referenceUtr: z.string().trim().min(4).max(80),
});

const UpdateSupportTicketSchema = z.object({
  status: z.enum(SUPPORT_TICKET_STATUSES),
  resolutionNote: z.string().trim().max(500).optional(),
});

/** Group-16 Internal Operations Admin Console REST endpoints. */
@Controller('admin')
@Roles(['ADMIN', 'MODERATOR'])
export class AdminOpsController {
  constructor(private readonly ops: AdminOpsService) {}

  @Get('dashboard')
  getDashboard() {
    return this.ops.getDashboard();
  }

  @Get('users')
  listUsers(@Query({ schema: UsersQuerySchema }) query: z.infer<typeof UsersQuerySchema>) {
    return this.ops.listUsers(query);
  }

  @Get('users/export.csv')
  @Roles(['ADMIN'])
  async exportUsersCsv(
    @Query({ schema: UsersQuerySchema }) query: z.infer<typeof UsersQuerySchema>,
    @Res() res: Response,
  ) {
    const csv = await this.ops.exportUsersCsv(query);
    res
      .status(HttpStatus.OK)
      .setHeader('Content-Type', 'text/csv; charset=utf-8')
      .setHeader('Content-Disposition', 'attachment; filename="extroly-users.csv"')
      .send(csv);
  }

  @Get('users/:userId')
  inspectUser(@Param('userId', { schema: UuidSchema }) userId: string) {
    return this.ops.inspectUser(userId);
  }

  @Patch('users/:userId/action')
  @Roles(['ADMIN'])
  actOnUser(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('userId', { schema: UuidSchema }) userId: string,
    @Body({ schema: AdminUserActionSchema }) input: AdminUserActionInput,
  ) {
    return this.ops.actOnUser(admin.id, userId, input);
  }

  @Get('verifications')
  listVerifications(
    @Query({ schema: VerificationsQuerySchema }) query: z.infer<typeof VerificationsQuerySchema>,
  ) {
    return this.ops.listVerifications(query);
  }

  @Post('verifications/:id/decision')
  @Roles(['ADMIN'])
  @HttpCode(HttpStatus.OK)
  decideVerification(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: ReviewVerificationDecisionSchema }) input: ReviewVerificationDecisionInput,
  ) {
    return this.ops.decideVerification(admin.id, id, input);
  }

  @Get('activities')
  listActivities(
    @Query({ schema: ActivitiesQuerySchema }) query: z.infer<typeof ActivitiesQuerySchema>,
  ) {
    return this.ops.listActivities(query);
  }

  @Post('activities/:id/moderate')
  @HttpCode(HttpStatus.OK)
  moderateActivity(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
    @Body({ schema: ModerateActivitySchema }) input: z.infer<typeof ModerateActivitySchema>,
  ) {
    return this.ops.moderateActivity(admin.id, activityId, input);
  }

  @Get('bookings')
  listBookings() {
    return this.ops.listBookings();
  }

  @Get('communities')
  listCommunities() {
    return this.ops.listCommunities();
  }

  @Patch('communities/:id/status')
  @Roles(['ADMIN'])
  updateCommunityStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: CommunityStatusSchema }) input: z.infer<typeof CommunityStatusSchema>,
  ) {
    return this.ops.updateCommunityStatus(admin.id, communityId, input.status);
  }

  @Get('reviews')
  listReviews() {
    return this.ops.listReviews();
  }

  @Patch('reviews/:id/moderate')
  moderateReview(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) reviewId: string,
    @Body({ schema: AdminReviewModerationSchema }) input: AdminReviewModerationInput,
  ) {
    return this.ops.moderateReview(admin.id, reviewId, input);
  }

  @Get('announcements')
  listAnnouncements() {
    return this.ops.listAnnouncements();
  }

  @Post('announcements')
  @Roles(['ADMIN'])
  broadcastAnnouncement(
    @CurrentUser() admin: AuthenticatedUser,
    @Body({ schema: AdminAnnouncementSchema }) input: AdminAnnouncementInput,
  ) {
    return this.ops.broadcastAnnouncement(admin.id, input);
  }

  @Get('audit-logs')
  listAuditLogs(@Query({ schema: SearchQuerySchema }) query: z.infer<typeof SearchQuerySchema>) {
    return this.ops.listAuditLogs(query.q);
  }

  @Get('settings')
  @Roles(['ADMIN'])
  listSettings() {
    return this.ops.listSettings();
  }

  @Patch('settings')
  @Roles(['ADMIN'])
  updateSetting(
    @CurrentUser() admin: AuthenticatedUser,
    @Body({ schema: AdminUpdateSettingSchema }) input: AdminUpdateSettingInput,
  ) {
    return this.ops.updateSetting(admin.id, input);
  }

  @Get('reports')
  listReports(@Query({ schema: ReportsQuerySchema }) query: z.infer<typeof ReportsQuerySchema>) {
    return this.ops.listReports(query);
  }

  @Get('reports/:id')
  getReportDetail(@Param('id', { schema: UuidSchema }) reportId: string) {
    return this.ops.getReportDetail(reportId);
  }

  @Post('reports/:id/notes')
  @HttpCode(HttpStatus.CREATED)
  addReportNote(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) reportId: string,
    @Body({ schema: CreateModerationCaseNoteSchema }) input: CreateModerationCaseNoteInput,
  ) {
    return this.ops.addReportNote(admin.id, reportId, input.note);
  }

  @Post('safety-incidents/:id/bulk-refund')
  @Roles(['ADMIN'])
  @HttpCode(HttpStatus.OK)
  bulkRefundSafetyIncident(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) reportId: string,
    @Body({ schema: BulkRefundSchema }) input: z.infer<typeof BulkRefundSchema>,
  ) {
    return this.ops.bulkRefundSafetyIncident(admin.id, reportId, input);
  }

  @Get('payouts')
  listPayouts(@Query({ schema: StatusFilterSchema }) query: z.infer<typeof StatusFilterSchema>) {
    return this.ops.listPayouts(query.status);
  }

  @Post('payout-accounts/:id/verify')
  @Roles(['ADMIN'])
  @HttpCode(HttpStatus.OK)
  verifyPayoutAccount(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) payoutAccountId: string,
  ) {
    return this.ops.verifyPayoutAccount(admin.id, payoutAccountId);
  }

  @Post('payouts/:id/settle')
  @Roles(['ADMIN'])
  @HttpCode(HttpStatus.OK)
  settlePayout(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) payoutId: string,
    @Body({ schema: SettlePayoutSchema }) input: z.infer<typeof SettlePayoutSchema>,
  ) {
    return this.ops.settlePayout(admin.id, payoutId, input.referenceUtr);
  }

  @Get('support-tickets')
  listSupportTickets(
    @Query({ schema: StatusFilterSchema }) query: z.infer<typeof StatusFilterSchema>,
  ) {
    return this.ops.listSupportTickets(query.status);
  }

  @Patch('support-tickets/:id')
  @Roles(['ADMIN'])
  updateSupportTicket(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) ticketId: string,
    @Body({ schema: UpdateSupportTicketSchema }) input: z.infer<typeof UpdateSupportTicketSchema>,
  ) {
    return this.ops.updateSupportTicket(admin.id, ticketId, input);
  }

  @Get('analytics/overview')
  getAnalyticsOverview() {
    return this.ops.getAnalyticsOverview();
  }

  @Get('analytics/activities')
  getAnalyticsActivities() {
    return this.ops.getAnalyticsActivities();
  }

  @Get('analytics/growth')
  getAnalyticsGrowth() {
    return this.ops.getAnalyticsGrowth();
  }

  @Get('analytics/bookings')
  getAnalyticsBookings() {
    return this.ops.getAnalyticsBookings();
  }

  @Get('analytics/revenue')
  getAnalyticsRevenue() {
    return this.ops.getAnalyticsRevenue();
  }
}
