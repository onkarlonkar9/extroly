import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  CreateSafetyCheckInSchema,
  type CreateSafetyCheckInInput,
  type SafetyCheckInResponse,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { SafetyCheckInDomainService } from './safety-checkin.service';

/** Safety check-in endpoints (`POST /safety/check-ins`, `POST /:id/confirm`). */
@Controller('safety/check-ins')
export class SafetyCheckInController {
  constructor(private readonly service: SafetyCheckInDomainService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ scope: 'safety:check-in', limit: 10, windowSec: 3600, by: 'user' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: CreateSafetyCheckInSchema }) input: CreateSafetyCheckInInput,
  ): Promise<SafetyCheckInResponse> {
    return this.service.createSafetyCheckIn(user.id, input);
  }

  @Get('pending/:activityId')
  @HttpCode(HttpStatus.OK)
  getPending(
    @CurrentUser() user: AuthenticatedUser,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
  ): Promise<SafetyCheckInResponse | null> {
    return this.service.getPendingCheckIn(user.id, activityId);
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ scope: 'safety:check-in-confirm', limit: 20, windowSec: 3600, by: 'user' })
  confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) checkInId: string,
  ): Promise<SafetyCheckInResponse> {
    return this.service.confirmSafetyCheckIn(user.id, { checkInId });
  }
}
