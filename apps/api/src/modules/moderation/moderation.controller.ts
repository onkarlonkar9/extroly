import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { UuidSchema } from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ModerationService } from './moderation.service';
import {
  ModerationReportsQuerySchema,
  ResolveModerationReportSchema,
  type ModerationReportsQuery,
  type ResolveModerationReportInput,
} from './dto/moderation.dto';

@Controller('moderation/reports')
@Roles(['MODERATOR', 'ADMIN'])
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get()
  list(@Query({ schema: ModerationReportsQuerySchema }) query: ModerationReportsQuery) {
    return this.moderation.list(query);
  }

  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  resolve(
    @CurrentUser() moderator: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) id: string,
    @Body({ schema: ResolveModerationReportSchema }) input: ResolveModerationReportInput,
  ) {
    return this.moderation.resolve(moderator.id, id, input);
  }
}
