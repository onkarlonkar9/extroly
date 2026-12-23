import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import {
  type ActiveSessionDto,
  ageIsAtLeast18InIst,
  AUTH_NEXT_ROUTES,
  type AuthMe,
  type AuthRegisterRequestInput,
  type AuthSessionResponse,
  type ChangePasswordInput,
  ERROR_CODES,
  type ForgotPasswordInput,
  type ForgotPasswordResponse,
  type GoogleOAuthLoginInput,
  type LegalConsentDto,
  type LoginInput,
  type LogoutInput,
  OTP_RESEND_COOLDOWN_SEC,
  OTP_TTL_SEC,
  type OtpPurpose,
  type OtpSentResponse,
  type RecordLegalConsentInput,
  type RegisterResponse,
  type ResendOtpInput,
  type ResetPasswordInput,
  type TokenPairResponse,
  type VerifyOtpInput,
} from '@extroly/contracts';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { accountStandingError } from '../../common/auth/account-standing';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { hashPassword, verifyPassword } from '../../common/auth/password-hasher';
import { DomainException } from '../../common/exceptions/domain.exception';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { translatePgError } from '../../infrastructure/database/pg-errors';
import { RateLimiterService } from '../../infrastructure/redis/rate-limiter.service';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { emailDigest, hashRefreshToken, maskEmail } from './auth-helpers';
import { type AuthAccount, type OAuthSignupDetails, AuthRepository } from './auth.repository';
import { EMAIL_SENDER, type EmailSender } from './email/email-sender';
import { OtpService } from './otp.service';
import { type SessionContext, TokenService } from './token.service';

/** Login attempts per email + IP pair (BACKEND_SCHEMA_API §16). */
const LOGIN_LIMIT = { limit: 10, windowMs: 15 * 60_000 };

const invalidCredentials = () =>
  new DomainException(ERROR_CODES.INVALID_CREDENTIALS, 'Email or password is incorrect.');

const emailExists = () =>
  new DomainException(ERROR_CODES.EMAIL_EXISTS, 'An account with this email already exists.', [
    { field: 'email', message: 'This email is already registered. Try signing in instead.' },
  ]);

/** Who may receive a code for each purpose. Anyone else silently gets no email. */
function canReceiveOtp(purpose: OtpPurpose, account: AuthAccount | undefined): boolean {
  if (!account || account.deletedAt) return false;
  return purpose === 'VERIFY_EMAIL'
    ? account.status === 'UNVERIFIED'
    : account.status === 'ACTIVE' || account.status === 'SUSPENDED';
}

export function toAuthMe(account: AuthAccount): AuthMe {
  return {
    id: account.id,
    email: account.email,
    displayName: account.displayName,
    role: account.role,
    status: account.status,
    emailVerified: account.emailVerifiedAt !== null,
    onboardingCompleted: account.onboardingCompletedAt !== null,
    neighborhoodId: account.neighborhoodId,
    lifetimeJoinsCount: account.lifetimeJoinsCount,
  };
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  /** Verified against when no account matches, so login timing does not reveal emails. */
  private timingDummyHash = '';

  constructor(
    private readonly repository: AuthRepository,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly limiter: RateLimiterService,
    private readonly redis: RedisService,
    @Inject(EMAIL_SENDER) private readonly email: EmailSender,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    this.timingDummyHash = await hashPassword('extroly-timing-equalizer');
  }

  /**
   * The 18+ rule runs first, before any write, so an under-18 sign-up stores nothing
   * (DPDP Act 2023, BACKEND_SCHEMA_API §12 Example 1).
   */
  async register(input: AuthRegisterRequestInput, now = new Date()): Promise<RegisterResponse> {
    if (!ageIsAtLeast18InIst(input.dob, now)) {
      throw new DomainException(
        ERROR_CODES.AGE_UNDER_18,
        "Extroly is available to members aged 18 and above under India's data protection guidelines.",
        [{ field: 'dob', message: 'Minimum age requirement is 18 years.' }],
      );
    }
    if (!(await this.repository.isActiveNeighborhood(input.neighborhoodId))) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Choose a neighborhood from the list.',
        [{ field: 'neighborhoodId', message: 'Unknown neighborhood.' }],
      );
    }
    if (await this.repository.findByEmail(input.email)) {
      throw emailExists();
    }

    const passwordHash = await hashPassword(input.password);
    // The code is issued and sent inside the transaction: if Redis or email fails, the
    // account is rolled back instead of being left unverifiable.
    const userId = await this.repository
      .transaction(async (tx) => {
        const id = await this.repository.createUnverifiedAccount(tx, {
          email: input.email,
          passwordHash,
          dob: input.dob,
          displayName: input.fullName,
          neighborhoodId: input.neighborhoodId,
          acceptedAt: now,
          safetyGuidelinesAccepted: input.safetyGuidelinesAccepted ?? true,
          weeklyDigestOptIn: input.weeklyDigestOptIn ?? false,
        });
        await this.otp.resetCooldown('VERIFY_EMAIL', input.email);
        await this.sendCode('VERIFY_EMAIL', input.email, { awaitDelivery: true });
        return id;
      })
      .catch((error: unknown) => {
        throw translatePgError(error, { unique: { uq_users_email_active: emailExists } });
      });

    return {
      userId,
      emailMasked: maskEmail(input.email),
      verificationRequired: true,
      resendCooldownSec: OTP_RESEND_COOLDOWN_SEC,
    };
  }

  /** Verify the sign-up code, activate the account, and start the first session. */
  async verifyEmail(input: VerifyOtpInput, ipPrefix: string | null): Promise<AuthSessionResponse> {
    await this.otp.verify('VERIFY_EMAIL', input.email, input.otp);

    const account = await this.repository.findByEmail(input.email);
    if (!account) {
      throw new DomainException(
        ERROR_CODES.OTP_EXPIRED,
        'This code has expired. Request a new one.',
      );
    }
    await this.repository.markEmailVerified(account.id);
    return this.openSession(account.id, { ...input, ipPrefix });
  }

  /** Always answers the same way so it cannot be used to discover registered emails. */
  async resendOtp(input: ResendOtpInput): Promise<OtpSentResponse> {
    await this.otp.startCooldown(input.purpose, input.email);
    const account = await this.repository.findByEmail(input.email);
    if (canReceiveOtp(input.purpose, account)) {
      await this.sendCode(input.purpose, input.email, { awaitDelivery: false });
    }
    return { sent: true, cooldownSec: OTP_RESEND_COOLDOWN_SEC };
  }

  async forgotPassword(input: ForgotPasswordInput): Promise<ForgotPasswordResponse> {
    await this.resendOtp({ email: input.email, purpose: 'RESET_PASSWORD' });
    return {
      message: 'If an account matches this email, we have sent a reset code.',
      cooldownSec: OTP_RESEND_COOLDOWN_SEC,
    };
  }

  recordConsent(user: AuthenticatedUser, input: RecordLegalConsentInput): Promise<LegalConsentDto> {
    return this.repository.recordLegalConsent(user.id, input);
  }

  /** Set a new password with a reset code and sign out every device. */
  async resetPassword(input: ResetPasswordInput): Promise<{ passwordUpdated: true }> {
    await this.otp.verify('RESET_PASSWORD', input.email, input.otp);

    const account = await this.repository.findByEmail(input.email);
    if (!canReceiveOtp('RESET_PASSWORD', account) || !account) {
      throw new DomainException(
        ERROR_CODES.OTP_EXPIRED,
        'This code has expired. Request a new one.',
      );
    }
    const passwordHash = await hashPassword(input.newPassword);
    await this.repository.transaction(async (tx) => {
      await this.repository.updatePassword(account.id, passwordHash, tx);
      await this.repository.revokeAllSessions(account.id, 'PASSWORD_RESET', tx);
    });
    return { passwordUpdated: true };
  }

  async login(
    input: LoginInput,
    ip: string | undefined,
    ipPrefix: string | null,
  ): Promise<AuthSessionResponse> {
    await this.consumeLoginAttempt(input.email, ip);

    const account = await this.repository.findByEmail(input.email);
    const passwordOk = await verifyPassword(
      account?.passwordHash ?? this.timingDummyHash,
      input.password,
    );
    if (!account || !account.passwordHash || !passwordOk) {
      throw invalidCredentials();
    }
    // Standing is checked in openSession, i.e. only after the password is proven, so a
    // suspension or unverified status never leaks for someone else's email.
    return this.openSession(account.id, { ...input, ipPrefix });
  }

  refresh(refreshToken: string, ipPrefix: string | null): Promise<TokenPairResponse> {
    return this.tokens.rotate(refreshToken, ipPrefix);
  }

  /** Revoke this login, the refresh token's login if it is the caller's, and the access JWT. */
  async logout(user: AuthenticatedUser, input: LogoutInput): Promise<{ loggedOut: true }> {
    const session = await this.repository.findSessionByHash(hashRefreshToken(input.refreshToken));
    const families = new Set([user.sessionFamilyId]);
    if (session && session.userId === user.id) {
      families.add(session.tokenFamilyId);
    }
    for (const family of families) {
      await this.repository.revokeFamily(user.id, family, 'LOGOUT');
    }
    if (input.pushToken) {
      await this.repository.deactivatePushToken(user.id, input.pushToken);
    }
    await this.denylistAccessToken(user);
    return { loggedOut: true };
  }

  /** Rotate the password and sign out every other device; this one stays signed in. */
  async changePassword(
    user: AuthenticatedUser,
    input: ChangePasswordInput,
  ): Promise<{ updated: true }> {
    const account = await this.repository.findById(user.id);
    if (
      !account ||
      !account.passwordHash ||
      !(await verifyPassword(account.passwordHash, input.currentPassword))
    ) {
      throw new DomainException(ERROR_CODES.WRONG_PASSWORD, 'Your current password is incorrect.', [
        { field: 'currentPassword', message: 'Incorrect password.' },
      ]);
    }
    const passwordHash = await hashPassword(input.newPassword);
    await this.repository.transaction(async (tx) => {
      await this.repository.updatePassword(user.id, passwordHash, tx);
      await this.repository.revokeAllSessions(user.id, 'PASSWORD_RESET', tx, user.sessionFamilyId);
    });
    return { updated: true };
  }

  async me(user: AuthenticatedUser): Promise<AuthMe> {
    const account = await this.repository.findById(user.id);
    if (!account) {
      throw new DomainException(
        ERROR_CODES.TOKEN_INVALID,
        'Your session is invalid or has expired.',
      );
    }
    return toAuthMe(account);
  }

  /** Sign in or register via verified Google ID token (or guarded dev mode outside production). */
  async oauthGoogle(
    input: GoogleOAuthLoginInput,
    ipPrefix: string | null,
  ): Promise<AuthSessionResponse> {
    let verifiedEmail: string;
    let subject: string;
    let displayName: string;
    const googleAudiences = [
      this.config.GOOGLE_OAUTH_CLIENT_ID,
      ...(this.config.GOOGLE_OAUTH_CLIENT_IDS?.split(',') ?? []),
    ].reduce<string[]>((clientIds, clientId) => {
      const normalized = clientId?.trim();
      if (normalized && !clientIds.includes(normalized)) clientIds.push(normalized);
      return clientIds;
    }, []);

    if (input.idToken) {
      if (googleAudiences.length === 0) {
        throw new DomainException(
          ERROR_CODES.GOOGLE_OAUTH_NOT_CONFIGURED,
          'Google sign-in is not configured on this server.',
        );
      }
      try {
        const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
        const { payload } = await jwtVerify(input.idToken, jwks, {
          issuer: ['https://accounts.google.com', 'accounts.google.com'],
          audience: googleAudiences,
        });
        if (!payload.sub || typeof payload.email !== 'string' || payload.email_verified !== true) {
          throw new DomainException(
            ERROR_CODES.GOOGLE_OAUTH_FAILED,
            'Google account email verification is required.',
          );
        }
        verifiedEmail = payload.email.trim().toLowerCase();
        subject = payload.sub;
        displayName =
          (typeof payload.name === 'string' && payload.name.trim()) ||
          input.fullName ||
          verifiedEmail.split('@')[0] ||
          'Pune Member';
      } catch (error) {
        if (error instanceof DomainException) throw error;
        throw new DomainException(
          ERROR_CODES.GOOGLE_OAUTH_FAILED,
          'Could not verify Google sign-in token.',
        );
      }
    } else if (
      this.config.NODE_ENV !== 'production' &&
      this.config.GOOGLE_OAUTH_DEV_MODE === 'true' &&
      input.email
    ) {
      verifiedEmail = input.email.trim().toLowerCase();
      subject = `dev-google:${verifiedEmail}`;
      displayName = (input.fullName?.trim() || verifiedEmail.split('@')[0] || 'Pune Member').slice(
        0,
        40,
      );
    } else if (googleAudiences.length === 0) {
      throw new DomainException(
        ERROR_CODES.GOOGLE_OAUTH_NOT_CONFIGURED,
        'Google sign-in is not configured on this server.',
      );
    } else {
      throw new DomainException(
        ERROR_CODES.GOOGLE_OAUTH_FAILED,
        'Provide a valid Google ID token.',
      );
    }

    const userId = await this.repository.transaction(async (tx) => {
      const oauthMatch = await this.repository.findOAuthAccount('GOOGLE', subject, tx);
      if (oauthMatch) {
        if (
          input.idToken &&
          !(await this.repository.hasCompleteOAuthSignup(oauthMatch.userId, tx))
        ) {
          await this.repository.completeOAuthSignup(
            tx,
            oauthMatch.userId,
            this.googleSignupDetails(input),
          );
        }
        return oauthMatch.userId;
      }

      const existing = await this.repository.findByEmail(verifiedEmail, tx);
      if (existing) {
        if (input.idToken && !(await this.repository.hasCompleteOAuthSignup(existing.id, tx))) {
          await this.repository.completeOAuthSignup(
            tx,
            existing.id,
            this.googleSignupDetails(input),
          );
        }
        await this.repository.linkOAuthAccount(tx, {
          userId: existing.id,
          provider: 'GOOGLE',
          providerSubject: subject,
          email: verifiedEmail,
        });
        return existing.id;
      }

      const defaultNeighborhoodId = await this.repository.findDefaultNeighborhoodId(tx);
      return this.repository.createOAuthUser(tx, {
        email: verifiedEmail,
        displayName: displayName.length >= 2 ? displayName.slice(0, 40) : 'Pune Member',
        neighborhoodId: defaultNeighborhoodId,
        provider: 'GOOGLE',
        providerSubject: subject,
        signup: this.googleSignupDetails(input),
      });
    });

    return this.openSession(userId, {
      platform: input.platform,
      deviceName: input.deviceName ?? 'Google OAuth',
      ipPrefix,
    });
  }

  private googleSignupDetails(input: GoogleOAuthLoginInput): OAuthSignupDetails {
    const missingFields = [
      ...(!input.dob ? [{ field: 'dob', message: 'Select your date of birth.' }] : []),
      ...(input.acceptedTerms !== true
        ? [{ field: 'acceptedTerms', message: 'Accept the Terms of Service and Privacy Policy.' }]
        : []),
      ...(input.safetyGuidelinesAccepted !== true
        ? [
            {
              field: 'safetyGuidelinesAccepted',
              message: 'Accept the Community Safety Guidelines.',
            },
          ]
        : []),
    ];
    if (missingFields.length > 0 || !input.dob) {
      throw new DomainException(
        ERROR_CODES.GOOGLE_OAUTH_SIGNUP_REQUIRED,
        'Complete the age and consent details on the signup screen to continue with Google.',
        missingFields,
      );
    }

    const acceptedAt = new Date();
    if (!ageIsAtLeast18InIst(input.dob, acceptedAt)) {
      throw new DomainException(
        ERROR_CODES.AGE_UNDER_18,
        'Extroly is available to members aged 18 and above.',
        [{ field: 'dob', message: 'Minimum age requirement is 18 years.' }],
      );
    }

    return {
      dob: input.dob,
      acceptedAt,
      safetyGuidelinesAccepted: true,
      weeklyDigestOptIn: input.weeklyDigestOptIn ?? false,
    };
  }

  async listSessions(user: AuthenticatedUser): Promise<ActiveSessionDto[]> {
    const rows = await this.repository.listActiveSessions(user.id);
    return rows.map((row) => ({
      id: row.id,
      platform: row.platform,
      deviceName: row.deviceName,
      lastActiveAt: row.lastActiveAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      isCurrent: row.tokenFamilyId === user.sessionFamilyId,
    }));
  }

  async revokeSessionById(
    user: AuthenticatedUser,
    sessionId: string,
  ): Promise<{ revoked: boolean }> {
    const revoked = await this.repository.revokeOwnedSession(user.id, sessionId);
    if (!revoked) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Active session was not found.');
    }
    return { revoked: true };
  }

  /** Refuse non-active accounts (with the safe status_reason if set), then start a login. */
  private async openSession(
    userId: string,
    context: Omit<SessionContext, 'deviceName'> & { deviceName?: string },
  ): Promise<AuthSessionResponse> {
    const account = await this.repository.findById(userId);
    if (!account) {
      throw invalidCredentials();
    }
    const refusal = accountStandingError(account);
    if (refusal) {
      throw account.statusReason
        ? new DomainException(refusal.code, refusal.message, [
            { field: 'status', message: account.statusReason },
          ])
        : refusal;
    }

    const tokens = await this.tokens.startSession(userId, context);
    const user = toAuthMe(account);
    return {
      ...tokens,
      user,
      onboardingCompleted: user.onboardingCompleted,
      nextRoute: user.onboardingCompleted ? AUTH_NEXT_ROUTES.HOME : AUTH_NEXT_ROUTES.ONBOARDING,
    };
  }

  /**
   * Issue and email a code. `awaitDelivery: false` sends in the background so responses take
   * the same time whether or not an account exists.
   */
  private async sendCode(
    purpose: OtpPurpose,
    email: string,
    { awaitDelivery }: { awaitDelivery: boolean },
  ): Promise<void> {
    const code = await this.otp.issue(purpose, email);
    const delivery = this.email.sendOtp({
      to: email,
      purpose,
      code,
      expiresInMinutes: OTP_TTL_SEC / 60,
    });

    if (awaitDelivery) {
      try {
        await delivery;
      } catch (error) {
        this.logger.error({ err: error, purpose }, 'Failed to send OTP email');
        await this.otp.discard(purpose, email).catch(() => undefined);
        throw new DomainException(
          ERROR_CODES.SERVICE_UNAVAILABLE,
          'We could not send the verification email. Please try again shortly.',
        );
      }
      return;
    }
    delivery.catch((error: unknown) => {
      this.logger.error({ err: error, purpose }, 'Failed to send OTP email');
    });
  }

  private async consumeLoginAttempt(email: string, ip: string | undefined): Promise<void> {
    let decision;
    try {
      decision = await this.limiter.consume(
        'auth:login',
        emailDigest(`${email}|${ip ?? 'unknown'}`).slice(0, 32),
        LOGIN_LIMIT.limit,
        LOGIN_LIMIT.windowMs,
      );
    } catch {
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Sign-in is temporarily unavailable. Please try again shortly.',
      );
    }
    if (!decision.allowed) {
      throw new DomainException(
        ERROR_CODES.RATE_LIMITED,
        'Too many sign-in attempts. Please try again later.',
        [],
        {
          retryAfterSec: decision.retryAfterMs / 1000,
        },
      );
    }
  }

  /** Best effort: if Redis is down, the revoked session family still blocks the token. */
  private async denylistAccessToken(user: AuthenticatedUser): Promise<void> {
    const ttlSec = Math.ceil((user.tokenExpiresAt.getTime() - Date.now()) / 1000);
    if (ttlSec <= 0) return;
    try {
      await this.redis.client.set(RedisKeys.revokedJti(user.jti), '1', 'EX', ttlSec);
    } catch (error) {
      this.logger.warn(
        { err: error },
        'Could not denylist access token; session revocation applies',
      );
    }
  }
}
