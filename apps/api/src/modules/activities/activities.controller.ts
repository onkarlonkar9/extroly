import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AddActivityMembersSchema,
  type AddActivityMembersInput,
  CreateActivityInviteLinkSchema,
  type CreateActivityInviteLinkInput,
  RespondInvitationSchema,
  type RespondInvitationInput,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ActivitiesService } from './activities.service';
import { ActivityInvitationsService } from './activity-invitations.service';
import { ActivitiesMeQuerySchema, type ActivitiesMeQuery } from './dto/activities-me-query.dto';
import { JoinActivitySchema, type JoinActivityInput } from './dto/join-activity.dto';
import { ParticipantsQuerySchema, type ParticipantsQuery } from './dto/participants-query.dto';
import { LeaveActivitySchema, type LeaveActivityInput } from './dto/leave-activity.dto';
import { HostOwnershipGuard } from './guards/host-ownership.guard';
import { ParticipationReadService } from './participation-read.service';
import { ParticipationService } from './participation.service';
import { CompleteActivitySchema, type CompleteActivityInput } from './dto/complete-activity.dto';
import { RemoveParticipantSchema, type RemoveParticipantInput } from './dto/remove-participant.dto';
import { ActivityFeedbackSchema, type ActivityFeedbackInput } from './dto/activity-feedback.dto';
import { FeedbackService } from './feedback.service';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { CreateActivitySchema, type CreateActivityInput } from './dto/create-activity.dto';
import { UpdateActivitySchema, type UpdateActivityInput } from './dto/update-activity.dto';
import { CancelActivitySchema, type CancelActivityInput } from './dto/cancel-activity.dto';
import { VerifiedEmailGuard } from './guards/verified-email.guard';

/** Activity detail, personal plans, and participation (`BACKEND_SCHEMA_API` §11.3). */
@Controller('activities')
export class ActivitiesController {
  constructor(
    private readonly activities: ActivitiesService,
    private readonly participationRead: ParticipationReadService,
    private readonly participation: ParticipationService,
    private readonly feedback: FeedbackService,
    private readonly invitations: ActivityInvitationsService,
  ) {}

  @Post()
  @RateLimit({ scope: 'activities:create', limit: 5, windowSec: 24 * 60 * 60, by: 'user' })
  @UseGuards(VerifiedEmailGuard)
  create(
    @CurrentUser() viewer: AuthenticatedUser,
    @Body({ schema: CreateActivitySchema }) input: CreateActivityInput,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.activities.create(viewer.id, input, idempotencyKey);
  }

  @Get('me')
  getMine(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: ActivitiesMeQuerySchema }) query: ActivitiesMeQuery,
  ) {
    return this.activities.getMine(viewer.id, query);
  }

  @Get('communities/hostable')
  getHostableCommunities(@CurrentUser() viewer: AuthenticatedUser) {
    return this.activities.getHostableCommunities(viewer.id);
  }

  @Get('invitations/mine')
  listMyInvitations(@CurrentUser() viewer: AuthenticatedUser) {
    return this.invitations.listMyInvitations(viewer.id);
  }

  @Post('invitations/:invitationId/respond')
  @HttpCode(HttpStatus.OK)
  respondToInvitation(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('invitationId', { schema: UuidSchema }) invitationId: string,
    @Body({ schema: RespondInvitationSchema }) input: RespondInvitationInput,
  ) {
    return this.invitations.respondToInvitation(viewer.id, invitationId, input);
  }

  @Patch(':id')
  @UseGuards(HostOwnershipGuard)
  update(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: UpdateActivitySchema }) input: UpdateActivityInput,
  ) {
    return this.activities.update(viewer.id, id, input);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @UseGuards(HostOwnershipGuard)
  cancel(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: CancelActivitySchema }) input: CancelActivityInput,
  ) {
    return this.activities.cancel(viewer.id, id, input);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(HostOwnershipGuard)
  deleteDraft(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
  ) {
    return this.activities.deleteDraft(viewer.id, id);
  }

  @Get(':id')
  getDetail(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
  ) {
    return this.participationRead.getActivityDetail(viewer.id, id);
  }

  @Get(':id/connection-suggestions')
  getConnectionSuggestions(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
  ) {
    return this.activities.getConnectionSuggestions(viewer.id, id);
  }

  @Get(':id/participants')
  getParticipants(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Query({ schema: ParticipantsQuerySchema }) query: ParticipantsQuery,
  ) {
    return this.participationRead.getParticipants(viewer.id, id, query);
  }

  @Post(':id/join')
  join(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: JoinActivitySchema }) input: JoinActivityInput,
  ) {
    return this.participation.join(viewer.id, id, input);
  }

  @Delete(':id/requests/me')
  @HttpCode(HttpStatus.OK)
  withdrawRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
  ) {
    return this.participation.withdrawRequest(viewer.id, id);
  }

  @Delete(':id/leave')
  @HttpCode(HttpStatus.OK)
  leave(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: LeaveActivitySchema }) input: LeaveActivityInput,
  ) {
    return this.participation.leave(viewer.id, id, input);
  }

  @Post(':id/requests/:requestId/approve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(HostOwnershipGuard)
  approveRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Param('requestId', { schema: UuidSchema }) requestId: string,
  ) {
    return this.participation.approveRequest(viewer.id, id, requestId);
  }

  @Post(':id/requests/:requestId/reject')
  @HttpCode(HttpStatus.OK)
  @UseGuards(HostOwnershipGuard)
  rejectRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Param('requestId', { schema: UuidSchema }) requestId: string,
  ) {
    return this.participation.rejectRequest(viewer.id, id, requestId);
  }

  @Delete(':id/participants/:userId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(HostOwnershipGuard)
  removeParticipant(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Param('userId', { schema: UuidSchema }) userId: string,
    @Body({ schema: RemoveParticipantSchema }) input: RemoveParticipantInput,
  ) {
    return this.participation.removeParticipant(viewer.id, id, userId, input);
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @UseGuards(HostOwnershipGuard)
  complete(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: CompleteActivitySchema }) input: CompleteActivityInput,
  ) {
    return this.participation.complete(viewer.id, id, input);
  }

  @Post(':id/feedback')
  @HttpCode(HttpStatus.OK)
  submitFeedback(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: ActivityFeedbackSchema }) input: ActivityFeedbackInput,
  ) {
    return this.feedback.submit(viewer.id, id, input);
  }

  @Get(':id/invitations')
  @UseGuards(HostOwnershipGuard)
  getInvitations(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
  ) {
    return this.invitations.getActivityInvitationsAndLinks(viewer.id, id);
  }

  @Post(':id/invitations')
  @UseGuards(HostOwnershipGuard)
  addOrInviteMembers(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: AddActivityMembersSchema }) input: AddActivityMembersInput,
  ) {
    return this.invitations.addOrInviteMembers(viewer.id, id, input);
  }

  @Post(':id/invite-links')
  @UseGuards(HostOwnershipGuard)
  createInviteLink(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: CreateActivityInviteLinkSchema }) input: CreateActivityInviteLinkInput,
  ) {
    return this.invitations.createInviteLink(viewer.id, id, input);
  }

  @Delete(':id/invite-links/:inviteId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(HostOwnershipGuard)
  revokeInviteLink(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Param('inviteId', { schema: UuidSchema }) inviteId: string,
  ) {
    return this.invitations.revokeInviteLink(viewer.id, id, inviteId);
  }
}
