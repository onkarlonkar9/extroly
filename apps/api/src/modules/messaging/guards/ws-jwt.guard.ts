import {
  Inject,
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { APP_CONFIG } from '../../../config/app-config.module';
import type { AppConfig } from '../../../config/env.config';
import { accountStandingError } from '../../../common/auth/account-standing';
import { AccountStateRepository } from '../../../common/auth/account-state.repository';
import { InvalidAccessTokenError, verifyAccessToken } from '../../../common/auth/access-token';
import { RedisKeys } from '../../../infrastructure/redis/redis-keys';
import { RedisService } from '../../../infrastructure/redis/redis.service';
import type { Socket } from 'socket.io';

interface AuthenticatedSocketData {
  userId?: string;
  jti?: string;
  sessionFamilyId?: string;
  authenticated?: boolean;
}

type ChatSocket = Socket & { data: AuthenticatedSocketData };

@Injectable()
export class WsJwtGuard implements CanActivate {
  private readonly logger = new Logger(WsJwtGuard.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly redis: RedisService,
    private readonly accounts: AccountStateRepository,
  ) {}

  async authenticate(socket: ChatSocket): Promise<void> {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || token.length > 8192) throw this.unauthorized();

    let claims;
    try {
      claims = await verifyAccessToken(token, this.config.JWT_ACCESS_SECRET);
    } catch (error) {
      if (!(error instanceof InvalidAccessTokenError)) {
        this.logger.warn({ err: error }, 'Socket access token could not be verified');
      }
      throw this.unauthorized();
    }

    try {
      if (await this.redis.client.exists(RedisKeys.revokedJti(claims.jti))) {
        throw this.unauthorized();
      }
    } catch (error) {
      if (error instanceof WsException) throw error;
      // The account/session lookup below is authoritative if Redis is unavailable, matching
      // the HTTP guard's revocation fallback policy.
      this.logger.warn({ err: error }, 'Redis jti check failed during socket authentication');
    }

    const account = await this.accounts.findAuthState(claims.userId, claims.sessionFamilyId);
    if (!account?.sessionActive || account.status !== 'ACTIVE' || accountStandingError(account)) {
      throw this.unauthorized();
    }

    socket.data.userId = account.id;
    socket.data.jti = claims.jti;
    socket.data.sessionFamilyId = claims.sessionFamilyId;
    socket.data.authenticated = true;
  }

  canActivate(context: ExecutionContext): boolean {
    const socket = context.switchToWs().getClient<ChatSocket>();
    if (!socket.data.authenticated || !socket.data.userId) throw this.unauthorized();
    return true;
  }

  private unauthorized(): WsException {
    return new WsException({ code: 'UNAUTHORIZED', message: 'Socket authentication failed.' });
  }
}
