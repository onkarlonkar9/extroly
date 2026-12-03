import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  CheckInActivitySchema,
  type CheckInActivityInput,
  UpdateActivityVisibilitySchema,
  type UpdateActivityVisibilityInput,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CheckInWaitlistService } from './checkin-waitlist.service';

@Controller('activities')
export class ActivityPhase2Controller {
  constructor(private readonly service: CheckInWaitlistService) {}

  @Post(':id/waitlist')
  @HttpCode(HttpStatus.OK)
  joinWaitlist(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
  ) {
    return this.service.joinWaitlist(viewer.id, activityId);
  }

  @Delete(':id/waitlist')
  @HttpCode(HttpStatus.OK)
  leaveWaitlist(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
  ) {
    return this.service.leaveWaitlist(viewer.id, activityId);
  }

  @Get(':id/check-in')
  getCheckInPass(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
  ) {
    return this.service.getCheckInPass(viewer.id, activityId);
  }

  @Post(':id/check-in')
  @HttpCode(HttpStatus.OK)
  checkIn(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
    @Body({ schema: CheckInActivitySchema }) input: CheckInActivityInput,
  ) {
    return this.service.checkIn(viewer.id, activityId, input);
  }

  @Patch(':id/visibility')
  updateVisibility(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) activityId: string,
    @Body({ schema: UpdateActivityVisibilitySchema }) input: UpdateActivityVisibilityInput,
  ) {
    return this.service.updateVisibility(viewer.id, activityId, input);
  }
}
