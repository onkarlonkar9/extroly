import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES } from '@extroly/contracts';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { verifyAccessToken } from '../auth/access-token';
import { accountStandingError } from '../auth/account-standing';
import { type AuthState, AccountStateRepository } from '../auth/account-state.repository';
import type { RequestWithUser } from '../auth/authenticated-user';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { DomainException } from '../exceptions/domain.exception';

const invalidToken = () =>
  new DomainException(ERROR_CODES.TOKEN_INVALID, 'Your session is invalid or has expired.');

function extractBearerToken(header: string | undefined): string | undefined {
  const match = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)\s*$/.exec(
    header ?? '',
  );
  return match?.[1];
}

/**
 * Global guard: every route needs `Authorization: Bearer <access JWT>` unless marked
 * `@Public()`. On each request it verifies the token, rejects `jti`s on the Redis denylist,
 * and loads the account plus the token's login session from PostgreSQL in one query. So
 * logout, password reset, refresh-token reuse, bans, and suspensions all apply immediately,
 * not when the 15-minute token expires, and even while Redis is down.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly redis: RedisService,
    private readonly accounts: AccountStateRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true; // WebSocket auth gets its own WsJwtGuard (TASK-032).
    }
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Authentication is required.');
    }

    const claims = await verifyAccessToken(token, this.config.JWT_ACCESS_SECRET).catch(() => {
      throw invalidToken();
    });
    if (await this.isJtiRevoked(claims.jti)) {
      throw invalidToken();
    }

    const account = await this.loadAuthState(claims.userId, claims.sessionFamilyId);
    if (!account || !account.sessionActive) {
      throw invalidToken();
    }
    const refusal = accountStandingError(account);
    if (refusal) {
      throw refusal;
    }

    request.user = {
      id: account.id,
      role: account.role,
      jti: claims.jti,
      sessionFamilyId: claims.sessionFamilyId,
      tokenExpiresAt: claims.expiresAt,
    };
    return true;
  }

  /**
   * Redis denylist (BACKEND_SCHEMA_API §9). If Redis is unreachable this returns false: the
   * session-family check in PostgreSQL still blocks revoked logins, so access never fails open.
   */
  private async isJtiRevoked(jti: string): Promise<boolean> {
    try {
      return (await this.redis.client.exists(RedisKeys.revokedJti(jti))) === 1;
    } catch (error) {
      this.logger.warn({ err: error }, 'Redis unavailable for jti check; relying on session table');
      return false;
    }
  }

  private async loadAuthState(
    userId: string,
    sessionFamilyId: string,
  ): Promise<AuthState | undefined> {
    try {
      return await this.accounts.findAuthState(userId, sessionFamilyId);
    } catch (error) {
      this.logger.error({ err: error }, 'Database unavailable during authentication');
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Sign-in is temporarily unavailable. Please try again shortly.',
      );
    }
  }
}
