import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  CreateCommunityCommentSchema,
  type CreateCommunityCommentInput,
  CreateCommunityPostSchema,
  type CreateCommunityPostInput,
  CreateCommunitySchema,
  type CreateCommunityInput,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CommunitySocialService } from './community-social.service';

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
  listComments(@Param('postId', { schema: UuidSchema }) postId: string) {
    return this.social.listComments(postId);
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
}
