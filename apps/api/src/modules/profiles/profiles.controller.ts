import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  CreateSupportTicketSchema,
  UuidSchema,
  UpdateProfilePreferencesSchema,
  UpdateProfileSchema,
  type CreateSupportTicketInput,
  type UpdateProfileInput,
  type UpdateProfilePreferencesInput,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  ReplaceProfileInterestsSchema,
  type ReplaceProfileInterestsInput,
} from './dto/replace-profile-interests.dto';
import { ProfilesService } from './profiles.service';

@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.getOwnProfile(user.id);
  }

  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: UpdateProfileSchema }) input: UpdateProfileInput,
  ) {
    return this.profiles.updateOwnProfile(user.id, input);
  }

  @Patch('me/preferences')
  updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: UpdateProfilePreferencesSchema }) input: UpdateProfilePreferencesInput,
  ) {
    return this.profiles.updatePreferences(user.id, input);
  }

  @Put('me/interests')
  replaceInterests(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: ReplaceProfileInterestsSchema }) input: ReplaceProfileInterestsInput,
  ) {
    return this.profiles.replaceInterests(user.id, input.interestIds);
  }

  @Post('me/complete')
  @HttpCode(HttpStatus.OK)
  completeOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.completeOnboarding(user.id);
  }

  @Post('me/support-tickets')
  @HttpCode(HttpStatus.CREATED)
  createSupportTicket(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: CreateSupportTicketSchema }) input: CreateSupportTicketInput,
  ) {
    return this.profiles.createSupportTicket(user.id, input);
  }

  @Get('me/support-tickets')
  listSupportTickets(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.listSupportTickets(user.id);
  }

  @Get(':userId')
  getPublicProfile(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('userId', { schema: UuidSchema }) userId: string,
  ) {
    return this.profiles.getPublicProfile(viewer.id, userId);
  }
}
