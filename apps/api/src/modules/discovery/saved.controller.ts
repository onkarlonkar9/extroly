import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { UuidSchema } from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SavedActivitiesService } from './saved-activities.service';
import { SavedActivitiesQuerySchema, type SavedActivitiesQuery } from './dto/saved-query.dto';

@Controller('saved')
export class SavedController {
  constructor(private readonly saved: SavedActivitiesService) {}

  @Post(':activityId')
  @HttpCode(HttpStatus.OK)
  save(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
  ) {
    return this.saved.save(viewer.id, activityId);
  }

  @Delete(':activityId')
  @HttpCode(HttpStatus.OK)
  unsave(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
  ) {
    return this.saved.unsave(viewer.id, activityId);
  }

  @Get()
  list(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: SavedActivitiesQuerySchema }) query: SavedActivitiesQuery,
  ) {
    return this.saved.list(viewer.id, query);
  }
}
