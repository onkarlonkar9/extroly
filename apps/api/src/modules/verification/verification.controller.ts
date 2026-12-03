import { Body, Controller, Get, Post } from '@nestjs/common';
import { SubmitVerificationSchema, type SubmitVerificationInput } from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { VerificationService } from './verification.service';

@Controller('verification')
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  @Get('me')
  getMyStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.verification.getMyStatus(user.id);
  }

  @Post()
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: SubmitVerificationSchema }) input: SubmitVerificationInput,
  ) {
    return this.verification.submitRequest(user.id, input);
  }
}
