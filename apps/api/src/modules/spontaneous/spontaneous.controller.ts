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
import {
  CreateSpontaneousSchema,
  type CreateSpontaneousInput,
  SPONTANEOUS_MOOD_TAGS,
  UuidSchema,
} from '@extroly/contracts';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SpontaneousService } from './spontaneous.service';

const SpontaneousListQuerySchema = z.object({
  neighborhoodId: UuidSchema.optional(),
  moodTag: z.enum(SPONTANEOUS_MOOD_TAGS).optional(),
});
type SpontaneousListQuery = z.infer<typeof SpontaneousListQuerySchema>;

@Controller('spontaneous')
export class SpontaneousController {
  constructor(private readonly service: SpontaneousService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  activate(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: CreateSpontaneousSchema }) input: CreateSpontaneousInput,
  ) {
    return this.service.activate(user.id, input);
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: SpontaneousListQuerySchema }) query: SpontaneousListQuery,
  ) {
    return this.service.listLive(user.id, query);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  deactivate(@CurrentUser() user: AuthenticatedUser) {
    return this.service.deactivate(user.id);
  }

  @Post(':id/connect')
  @HttpCode(HttpStatus.OK)
  connect(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) availabilityId: string,
  ) {
    return this.service.connect(user.id, availabilityId);
  }
}
