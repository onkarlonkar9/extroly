import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  type AuthMe,
  AuthRegisterRequestSchema,
  type AuthRegisterRequestInput,
  type AuthSessionResponse,
  ChangePasswordSchema,
  type ChangePasswordInput,
  ForgotPasswordSchema,
  type ForgotPasswordInput,
  type ForgotPasswordResponse,
  type LegalConsentDto,
  LoginSchema,
  type LoginInput,
  LogoutSchema,
  type LogoutInput,
  type OtpSentResponse,
  RecordLegalConsentSchema,
  type RecordLegalConsentInput,
  RefreshSessionSchema,
  type RefreshSessionInput,
  type RegisterResponse,
  ResendOtpSchema,
  type ResendOtpInput,
  ResetPasswordSchema,
  type ResetPasswordInput,
  type TokenPairResponse,
  VerifyOtpSchema,
  type VerifyOtpInput,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { ipPrefix } from './auth-helpers';
import { AuthService } from './auth.service';

/** `/api/v1/auth/*` (BACKEND_SCHEMA_API §11.1). Limits follow §16. */
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @RateLimit({ scope: 'auth:register', limit: 5, windowSec: 3600 })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  register(
    @Body({ schema: AuthRegisterRequestSchema }) body: AuthRegisterRequestInput,
  ): Promise<RegisterResponse> {
    return this.auth.register(body);
  }

  @Public()
  @RateLimit({ scope: 'auth:verify-otp', limit: 20, windowSec: 900 })
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  verifyOtp(
    @Body({ schema: VerifyOtpSchema }) body: VerifyOtpInput,
    @Ip() ip: string,
  ): Promise<AuthSessionResponse> {
    return this.auth.verifyEmail(body, ipPrefix(ip));
  }

  @Public()
  @RateLimit({ scope: 'auth:resend-otp', limit: 10, windowSec: 900 })
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  resendOtp(@Body({ schema: ResendOtpSchema }) body: ResendOtpInput): Promise<OtpSentResponse> {
    return this.auth.resendOtp(body);
  }

  @Public()
  @RateLimit({ scope: 'auth:login', limit: 5, windowSec: 900 })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body({ schema: LoginSchema }) body: LoginInput,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponse> {
    const session = await this.auth.login(body, ip, ipPrefix(ip));
    setAuthCookies(res, session.accessToken, session.refreshToken, session.expiresIn);
    return session;
  }

  @Public()
  @RateLimit({ scope: 'auth:refresh', limit: 30, windowSec: 900 })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body({ schema: RefreshSessionSchema }) body: RefreshSessionInput,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TokenPairResponse> {
    const tokens = await this.auth.refresh(body.refreshToken, ipPrefix(ip));
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken, tokens.expiresIn);
    return tokens;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: LogoutSchema }) body: LogoutInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ loggedOut: true }> {
    res.clearCookie('extroly_admin_access_token');
    res.clearCookie('extroly_admin_refresh_token');
    return this.auth.logout(user, body);
  }

  @Public()
  @RateLimit({ scope: 'auth:forgot-password', limit: 3, windowSec: 900 })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(
    @Body({ schema: ForgotPasswordSchema }) body: ForgotPasswordInput,
  ): Promise<ForgotPasswordResponse> {
    return this.auth.forgotPassword(body);
  }

  @Public()
  @RateLimit({ scope: 'auth:reset-password', limit: 10, windowSec: 900 })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(
    @Body({ schema: ResetPasswordSchema }) body: ResetPasswordInput,
  ): Promise<{ passwordUpdated: true }> {
    return this.auth.resetPassword(body);
  }

  @RateLimit({ scope: 'auth:change-password', limit: 5, windowSec: 900, by: 'user' })
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: ChangePasswordSchema }) body: ChangePasswordInput,
  ): Promise<{ updated: true }> {
    return this.auth.changePassword(user, body);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): Promise<AuthMe> {
    return this.auth.me(user);
  }

  @Post('consent')
  @HttpCode(HttpStatus.CREATED)
  recordConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: RecordLegalConsentSchema }) body: RecordLegalConsentInput,
  ): Promise<LegalConsentDto> {
    return this.auth.recordConsent(user, body);
  }
}

/**
 * Set httpOnly, Secure, SameSite=Strict cookies for admin/web clients.
 * Mobile clients ignore cookies and use the JSON body (secure store).
 */
function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  expiresIn: number,
): void {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: expiresIn * 1000,
  };
  res.cookie('extroly_admin_access_token', accessToken, cookieOptions);
  res.cookie('extroly_admin_refresh_token', refreshToken, {
    ...cookieOptions,
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  });
}
