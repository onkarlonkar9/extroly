import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UuidSchema } from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CommunityAdminGuard } from './guards/community-admin.guard';
import {
  CommunitiesQuerySchema,
  CommunityPageQuerySchema,
  type CommunitiesQuery,
  type CommunityPageQuery,
} from './dto/communities-query.dto';
import { CommunitiesService } from './communities.service';
import { CommunitySocialService } from './community-social.service';

@Controller('communities')
export class CommunitiesController {
  constructor(
    private readonly communities: CommunitiesService,
    private readonly social: CommunitySocialService,
  ) {}

  @Get()
  list(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: CommunitiesQuerySchema }) query: CommunitiesQuery,
  ) {
    return this.communities.listCommunities(viewer.id, query);
  }

  @Get('activity-groups')
  listActivityGroups(@CurrentUser() viewer: AuthenticatedUser) {
    return this.communities.listActivityGroups(viewer.id);
  }

  @Get('invitations/mine')
  listMyInvites(@CurrentUser() viewer: AuthenticatedUser) {
    return this.social.listMyInvites(viewer.id);
  }

  @Get('requests/mine')
  listViewerRequests(@CurrentUser() viewer: AuthenticatedUser) {
    return this.social.listViewerRequestsSummary(viewer.id);
  }

  @Get(':id')
  getDetail(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
  ) {
    return this.communities.getCommunityDetail(viewer.id, communityId);
  }

  @Get(':id/activities')
  getActivities(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Query({ schema: CommunityPageQuerySchema }) query: CommunityPageQuery,
  ) {
    return this.communities.getCommunityActivities(viewer.id, communityId, query);
  }

  @Get(':id/members')
  getMembers(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Query({ schema: CommunityPageQuerySchema }) query: CommunityPageQuery,
  ) {
    return this.communities.getCommunityMembers(viewer.id, communityId, query);
  }

  @Post(':id/join')
  @HttpCode(HttpStatus.OK)
  join(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
  ) {
    return this.communities.joinCommunity(viewer.id, communityId);
  }

  @Delete(':id/leave')
  @HttpCode(HttpStatus.OK)
  leave(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
  ) {
    return this.communities.leaveCommunity(viewer.id, communityId);
  }

  @Delete(':id/members/:userId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CommunityAdminGuard)
  removeMember(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) communityId: string,
    @Param('userId', { schema: UuidSchema }) targetUserId: string,
  ) {
    return this.communities.removeMember(viewer.id, communityId, targetUserId);
  }
}
