import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import {
  AdminAnnouncementSchema,
  type AdminAnnouncementInput,
  AdminReviewModerationSchema,
  type AdminReviewModerationInput,
  AdminUpdateSettingSchema,
  type AdminUpdateSettingInput,
  AdminUserActionSchema,
  type AdminUserActionInput,
  ReviewVerificationDecisionSchema,
  type ReviewVerificationDecisionInput,
  UuidSchema,
} from '@extroly/contracts';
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
}
