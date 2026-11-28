import { Inject, Injectable } from '@nestjs/common';
import { type ClientPlatform, ERROR_CODES, type TokenPairResponse } from '@extroly/contracts';
import { randomUUID } from 'node:crypto';
import { signAccessToken } from '../../common/auth/access-token';
import { accountStandingError } from '../../common/auth/account-standing';
import { DomainException } from '../../common/exceptions/domain.exception';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { hashRefreshToken, newRefreshToken } from './auth-helpers';
import { AuthRepository, type DbExecutor } from './auth.repository';

export interface SessionContext {
  deviceName?: string | null;
  platform: ClientPlatform;
  ipPrefix: string | null;
}

type RotationOutcome =
  | { kind: 'rotated'; tokens: TokenPairResponse }
  | { kind: 'reuse' }
  | { kind: 'invalid' }
  | { kind: 'refused'; error: DomainException };

/**
 * Access JWT + rotating opaque refresh token (TRD §9.2). Each login is a token family; each
 * refresh replaces the session row with a new one in the same family. Presenting a refresh
 * token that was already rotated means it was copied, so the whole family is revoked.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly repository: AuthRepository,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private refreshExpiry(): Date {
    return new Date(Date.now() + this.config.JWT_REFRESH_TTL_DAYS * 86_400_000);
  }

  private async issuePair(
    userId: string,
    tokenFamilyId: string,
    context: SessionContext,
    db: DbExecutor,
  ): Promise<TokenPairResponse> {
    const refreshToken = newRefreshToken();
    await this.repository.insertSession(
      {
        userId,
        tokenFamilyId,
        refreshTokenHash: hashRefreshToken(refreshToken),
        deviceName: context.deviceName ?? null,
        platform: context.platform,
        ipPrefix: context.ipPrefix,
        expiresAt: this.refreshExpiry(),
      },
      db,
    );
    const accessToken = await signAccessToken({
      userId,
      sessionFamilyId: tokenFamilyId,
      secret: this.config.JWT_ACCESS_SECRET,
      ttlSec: this.config.JWT_ACCESS_TTL_SEC,
    });
    return { accessToken, refreshToken, expiresIn: this.config.JWT_ACCESS_TTL_SEC };
  }

  /** Start a new login (token family) for a user. */
  startSession(
    userId: string,
    context: SessionContext,
    db: DbExecutor = this.repository.db,
  ): Promise<TokenPairResponse> {
    return this.issuePair(userId, randomUUID(), context, db);
  }

  /** `POST /auth/refresh`: rotate, or revoke the whole family on reuse. */
  async rotate(refreshToken: string, ipPrefix: string | null): Promise<TokenPairResponse> {
    const outcome = await this.repository.transaction(async (tx): Promise<RotationOutcome> => {
      const session = await this.repository.findSessionForUpdate(
        hashRefreshToken(refreshToken),
        tx,
      );
      if (!session) {
        return { kind: 'invalid' };
      }
      if (session.revokedAt) {
        if (session.revokeReason !== 'ROTATED') {
          return { kind: 'invalid' };
        }
        // Committed before the error is returned, so the revocation sticks.
        await this.repository.revokeFamily(
          session.userId,
          session.tokenFamilyId,
          'TOKEN_REUSE',
          tx,
        );
        return { kind: 'reuse' };
      }
      if (session.expiresAt <= new Date()) {
        return { kind: 'invalid' };
      }

      const account = await this.repository.findById(session.userId, tx);
      const refusal = account ? accountStandingError(account) : invalidToken();
      if (refusal) {
        return { kind: 'refused', error: refusal };
      }

      await this.repository.revokeSession(session.id, 'ROTATED', tx);
      const tokens = await this.issuePair(
        session.userId,
        session.tokenFamilyId,
        { deviceName: session.deviceName, platform: session.platform, ipPrefix },
        tx,
      );
      return { kind: 'rotated', tokens };
    });

    switch (outcome.kind) {
      case 'rotated':
        return outcome.tokens;
      case 'reuse':
        throw new DomainException(
          ERROR_CODES.TOKEN_REUSE_DETECTED,
          'This session was used from another device and has been signed out for your safety.',
        );
      case 'refused':
        throw outcome.error;
      case 'invalid':
        throw invalidToken();
    }
  }
}

function invalidToken(): DomainException {
  return new DomainException(ERROR_CODES.TOKEN_INVALID, 'Your session is invalid or has expired.');
}
