import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import {
  CreateSeedCommunitySchema,
  type CreateSeedCommunityInput,
} from '../communities/dto/create-seed-community.dto';
import { AdminService } from './admin.service';

@Controller('admin/communities')
@Roles(['ADMIN'])
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createSeedCommunity(
    @CurrentUser() actor: AuthenticatedUser,
    @Body({ schema: CreateSeedCommunitySchema }) input: CreateSeedCommunityInput,
  ) {
    return this.admin.createSeedCommunity(actor.id, input);
  }
}
