import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { UuidSchema } from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { BlockService } from './block.service';
import { ReportService } from './report.service';
import {
  BlockUserSchema,
  CreateReportSchema,
  SafetyBlocksQuerySchema,
  SafetyReportsQuerySchema,
  type BlockUserInput,
  type CreateReportInput,
  type SafetyBlocksQuery,
  type SafetyReportsQuery,
} from './dto/safety.dto';

@Controller('safety')
export class SafetyController {
  constructor(
    private readonly blocks: BlockService,
    private readonly reports: ReportService,
  ) {}

  @Post('blocks')
  @HttpCode(HttpStatus.OK)
  block(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: BlockUserSchema }) input: BlockUserInput,
  ) {
    return this.blocks.block(user.id, input.blockedUserId);
  }

  @Delete('blocks/:userId')
  unblock(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', { schema: UuidSchema }) userId: string,
  ) {
    return this.blocks.unblock(user.id, userId);
  }

  @Get('blocks')
  listBlocks(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: SafetyBlocksQuerySchema }) query: SafetyBlocksQuery,
  ) {
    return this.blocks.list(user.id, query);
  }

  @Post('reports')
  @RateLimit({ scope: 'safety:report', limit: 5, windowSec: 3600, by: 'user' })
  @HttpCode(HttpStatus.CREATED)
  createReport(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: CreateReportSchema }) input: CreateReportInput,
  ) {
    return this.reports.create(user.id, input);
  }

  @Get('reports/me')
  listMyReports(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: SafetyReportsQuerySchema }) query: SafetyReportsQuery,
  ) {
    return this.reports.listMine(user.id, query);
  }
}
