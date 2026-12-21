import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  AddCommunityMembersSchema,
  type AddCommunityMembersInput,
  CreateCommunityCommentSchema,
  type CreateCommunityCommentInput,
  CreateCommunityInviteSchema,
  type CreateCommunityInviteInput,
  CreateCommunityJoinRequestSchema,
  type CreateCommunityJoinRequestInput,
  CreateCommunityPostSchema,
  type CreateCommunityPostInput,
  CreateCommunitySchema,
  type CreateCommunityInput,
  RespondInvitationSchema,
  type RespondInvitationInput,
  ReviewCommunityJoinRequestSchema,
  type ReviewCommunityJoinRequestInput,
  TransferCommunityOwnershipSchema,
  type TransferCommunityOwnershipInput,
  UpdateCommunityMemberRoleSchema,
  type UpdateCommunityMemberRoleInput,
  UpdateCommunitySchema,
  type UpdateCommunityInput,
  UuidSchema,
} from '@extroly/contracts';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CommunitySocialService } from './community-social.service';
import { CommunityAdminGuard } from './guards/community-admin.guard';

const InviteCodeParamSchema = z.string().trim().min(4).max(32);

@Controller('communities')
export class CommunitySocialController {
  constructor(private readonly social: CommunitySocialService) {}

  @Post()
  create(
    @CurrentUser() viewer: AuthenticatedUser,
    @Body({ schema: CreateCommunitySchema }) input: CreateCommunityInput,
  ) {
    return this.social.createCommunity(viewer.id, input);
  }

  @Get(':id/posts')
  listPosts(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
  ) {
    return this.social.listPosts(viewer.id, communityId);
  }

  @Post(':id/posts')
  createPost(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: CreateCommunityPostSchema }) input: CreateCommunityPostInput,
  ) {
    return this.social.createPost(viewer.id, communityId, input);
  }

  @Post(':id/posts/:postId/like')
  @HttpCode(HttpStatus.OK)
  toggleLike(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Param('postId', { schema: UuidSchema }) postId: string,
  ) {
    return this.social.toggleLike(viewer.id, communityId, postId);
  }

  @Get(':id/posts/:postId/comments')
  listComments(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Param('postId', { schema: UuidSchema }) postId: string,
  ) {
    return this.social.listComments(postId, viewer.id, communityId);
  }

  @Post(':id/posts/:postId/comments')
  addComment(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Param('postId', { schema: UuidSchema }) postId: string,
    @Body({ schema: CreateCommunityCommentSchema }) input: CreateCommunityCommentInput,
  ) {
    return this.social.addComment(viewer.id, communityId, postId, input);
  }

  @Post(':id/chat')
  @HttpCode(HttpStatus.OK)
  openChat(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
  ) {
    return this.social.openCommunityChat(viewer.id, communityId);
  }

  @Patch(':id')
  @UseGuards(CommunityAdminGuard)
  updateCommunity(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: UpdateCommunitySchema }) input: UpdateCommunityInput,
  ) {
    return this.social.updateCommunity(viewer.id, communityId, input);
  }

  @Patch(':id/admins')
  @UseGuards(CommunityAdminGuard)
  updateMemberRole(
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: UpdateCommunityMemberRoleSchema }) input: UpdateCommunityMemberRoleInput,
  ) {
    return this.social.updateMemberRole(communityId, input);
  }

  @Post(':id/requests')
  @HttpCode(HttpStatus.OK)
  submitJoinRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: CreateCommunityJoinRequestSchema }) input: CreateCommunityJoinRequestInput,
  ) {
    return this.social.submitJoinRequest(viewer.id, communityId, input);
  }

  @Get(':id/requests')
  @UseGuards(CommunityAdminGuard)
  listJoinRequests(@Param('id', { schema: UuidSchema }) communityId: string) {
    return this.social.listJoinRequests(communityId);
  }

  @Patch(':id/requests/:requestId')
  @UseGuards(CommunityAdminGuard)
  reviewJoinRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Param('requestId', { schema: UuidSchema }) requestId: string,
    @Body({ schema: ReviewCommunityJoinRequestSchema }) input: ReviewCommunityJoinRequestInput,
  ) {
    return this.social.reviewJoinRequest(viewer.id, communityId, requestId, input);
  }

  @Post(':id/invites')
  createInvite(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: CreateCommunityInviteSchema }) input: CreateCommunityInviteInput,
  ) {
    return this.social.createCommunityInvite(viewer.id, communityId, input);
  }

  @Post(':id/members')
  @UseGuards(CommunityAdminGuard)
  addMembers(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: AddCommunityMembersSchema }) input: AddCommunityMembersInput,
  ) {
    return this.social.addMembers(viewer.id, communityId, input);
  }

  @Post(':id/transfer-ownership')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CommunityAdminGuard)
  transferOwnership(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Body({ schema: TransferCommunityOwnershipSchema }) input: TransferCommunityOwnershipInput,
  ) {
    return this.social.transferOwnership(viewer.id, communityId, input);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CommunityAdminGuard)
  archiveOrDelete(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Query('mode') mode?: string,
  ) {
    return this.social.archiveOrDeleteCommunity(
      viewer.id,
      communityId,
      mode === 'delete' ? 'delete' : 'archive',
    );
  }

  @Post('invitations/:inviteId/respond')
  @HttpCode(HttpStatus.OK)
  respondToInvite(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('inviteId', { schema: UuidSchema }) inviteId: string,
    @Body({ schema: RespondInvitationSchema }) input: RespondInvitationInput,
  ) {
    return this.social.respondToInvite(viewer.id, inviteId, input);
  }

  @Post('invites/:code/redeem')
  @HttpCode(HttpStatus.OK)
  redeemInviteCode(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('code', { schema: InviteCodeParamSchema }) code: string,
  ) {
    return this.social.redeemInviteCode(viewer.id, code);
  }
}
