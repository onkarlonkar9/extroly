import { type CanActivate, type ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES } from '@extroly/contracts';
import { createHash } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { RateLimiterService } from '../../infrastructure/redis/rate-limiter.service';
import type { RequestWithUser } from '../auth/authenticated-user';
import { RateLimit, type RateLimitOptions } from '../decorators/rate-limit.decorator';
import { DomainException } from '../exceptions/domain.exception';

/** Hash identifiers so raw IPs and user IDs never sit in Redis keys. */
function hashIdentifier(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32);
}

function identifierFor(request: RequestWithUser, options: RateLimitOptions): string {
  if (options.by === 'user' && request.user) {
    return `user:${hashIdentifier(request.user.id)}`;
  }
  const ip = request.ip ?? request.socket.remoteAddress ?? 'unknown';
  return `ip:${hashIdentifier(ip)}`;
}

/** Enforces `@RateLimit(...)`; routes without it are not limited. Runs after JwtAuthGuard. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RateLimiterService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride(RateLimit, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!options || context.getType() !== 'http') {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithUser>();

    let decision;
    try {
      decision = await this.limiter.consume(
        options.scope,
        identifierFor(request, options),
        options.limit,
        options.windowSec * 1000,
      );
    } catch (error) {
      this.logger.warn({ err: error, scope: options.scope }, 'Rate limiter unavailable');
      if (options.failOpen) {
        return true;
      }
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'This action is temporarily unavailable. Please try again shortly.',
      );
    }

    if (!decision.allowed) {
      const retryAfterSec = Math.max(1, Math.ceil(decision.retryAfterMs / 1000));
      http.getResponse<ServerResponse>().setHeader('Retry-After', String(retryAfterSec));
      throw new DomainException(
        ERROR_CODES.RATE_LIMITED,
        'Too many requests. Please try again later.',
      );
    }
    return true;
  }
}
