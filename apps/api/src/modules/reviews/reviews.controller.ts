import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  CreateActivityReviewSchema,
  type CreateActivityReviewInput,
  CreateGroupKudosSchema,
  type CreateGroupKudosInput,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReviewsService } from './reviews.service';

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post('activities/:id/reviews')
  @HttpCode(HttpStatus.OK)
  submitReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
    @Body({ schema: CreateActivityReviewSchema }) input: CreateActivityReviewInput,
  ) {
    return this.reviews.submitReview(user.id, activityId, input);
  }

  @Get('activities/:id/reviews')
  listActivityReviews(@Param('id', { schema: UuidSchema }) activityId: string) {
    return this.reviews.listActivityReviews(activityId);
  }

  @Get('reviews/me')
  getMyReviews(@CurrentUser() user: AuthenticatedUser) {
    return this.reviews.getMyReviews(user.id);
  }

  @Get('reviews/host/:hostUserId')
  listHostReviews(@Param('hostUserId', { schema: UuidSchema }) hostUserId: string) {
    return this.reviews.listHostReviews(hostUserId);
  }

  @Post('activities/:id/kudos')
  @HttpCode(HttpStatus.OK)
  giveKudos(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
    @Body({ schema: CreateGroupKudosSchema }) input: CreateGroupKudosInput,
  ) {
    return this.reviews.giveKudos(user.id, activityId, input);
  }
}
