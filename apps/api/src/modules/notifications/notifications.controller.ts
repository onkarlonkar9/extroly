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
  Query,
} from '@nestjs/common';
import { UuidSchema } from '@extroly/contracts';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import {
  NotificationsQuerySchema,
  type NotificationsQuery,
  ReadAllNotificationsQuerySchema,
  type ReadAllNotificationsQuery,
} from './dto/notifications-query.dto';
import {
  PatchNotificationPreferencesSchema,
  type PatchNotificationPreferencesInput,
} from './dto/notification-preferences.dto';
import {
  RegisterDeviceTokenSchema,
  type RegisterDeviceTokenInput,
} from './dto/register-device-token.dto';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: NotificationsQuerySchema }) query: NotificationsQuery,
  ) {
    return this.notifications.list(viewer.id, query);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  markRead(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
  ) {
    return this.notifications.markRead(viewer.id, id);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  markAllRead(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: ReadAllNotificationsQuerySchema }) query: ReadAllNotificationsQuery,
  ) {
    return this.notifications.markAllRead(viewer.id, query.category);
  }

  @Get('preferences')
  getPreferences(@CurrentUser() viewer: AuthenticatedUser) {
    return this.notifications.getPreferences(viewer.id);
  }

  @Patch('preferences')
  updatePreferences(
    @CurrentUser() viewer: AuthenticatedUser,
    @Body({ schema: PatchNotificationPreferencesSchema }) input: PatchNotificationPreferencesInput,
  ) {
    return this.notifications.updatePreferences(viewer.id, input);
  }

  @Post('device-tokens')
  @HttpCode(HttpStatus.OK)
  registerDeviceToken(
    @CurrentUser() viewer: AuthenticatedUser,
    @Body({ schema: RegisterDeviceTokenSchema }) input: RegisterDeviceTokenInput,
  ) {
    return this.notifications.registerDeviceToken(viewer.id, input);
  }

  @Delete('device-tokens/:token')
  unregisterDeviceToken(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('token', { schema: z.string().trim().min(1).max(255) }) token: string,
  ) {
    return this.notifications.unregisterDeviceToken(viewer.id, token);
  }
}
