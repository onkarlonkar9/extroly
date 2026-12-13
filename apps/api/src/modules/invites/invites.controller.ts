import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { CreateFriendInviteSchema, type CreateFriendInviteInput } from '@extroly/contracts';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { InvitesService } from './invites.service';

const InviteCodeSchema = z.string().trim().min(4).max(32);

@Controller('invites')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: CreateFriendInviteSchema }) input: CreateFriendInviteInput,
  ) {
    return this.invites.createInvite(user.id, input);
  }

  @Get('mine')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.invites.listMine(user.id);
  }

  @Get('rewards')
  getRewards(@CurrentUser() user: AuthenticatedUser) {
    return this.invites.getRewards(user.id);
  }

  @Public()
  @Get(':code')
  getByCode(@Param('code', { schema: InviteCodeSchema }) code: string) {
    return this.invites.getByCode(code);
  }

  @Post(':code/redeem')
  @HttpCode(HttpStatus.OK)
  redeem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('code', { schema: InviteCodeSchema }) code: string,
  ) {
    return this.invites.redeem(user.id, code);
  }
}
