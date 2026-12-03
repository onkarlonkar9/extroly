import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  GoogleOAuthLoginSchema,
  type GoogleOAuthLoginInput,
  UuidSchema,
} from '@extroly/contracts';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ipPrefix } from './auth-helpers';
import { AuthService } from './auth.service';

/** Additional Auth routes for Google OAuth sign-in and active device session management. */
@Controller('auth')
export class AuthExtensionsController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('oauth/google')
  @HttpCode(HttpStatus.OK)
  oauthGoogle(@Body({ schema: GoogleOAuthLoginSchema }) input: GoogleOAuthLoginInput, @Req() req: Request) {
    return this.auth.oauthGoogle(input, ipPrefix(req.ip));
  }

  @Get('sessions')
  listSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.listSessions(user);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.OK)
  revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', { schema: UuidSchema }) sessionId: string,
  ) {
    return this.auth.revokeSessionById(user, sessionId);
  }
}
