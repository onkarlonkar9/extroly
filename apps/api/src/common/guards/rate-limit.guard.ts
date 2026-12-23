import {
  Inject,
  type CanActivate,
  type ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES } from '@extroly/contracts';
import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import type { ServerResponse } from 'node:http';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { RateLimiterService } from '../../infrastructure/redis/rate-limiter.service';
import type { RequestWithUser } from '../auth/authenticated-user';
import { RateLimit, type RateLimitOptions } from '../decorators/rate-limit.decorator';
import { DomainException } from '../exceptions/domain.exception';

/** Hash identifiers so raw IPs and user IDs never sit in Redis keys. */
function hashIdentifier(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32);
}

function identifierFor(
  request: RequestWithUser,
  options: RateLimitOptions,
  clientIpSource: AppConfig['RATE_LIMIT_CLIENT_IP_SOURCE'],
): string {
  if (options.by === 'user' && request.user) {
    return `user:${hashIdentifier(request.user.id)}`;
  }

  const clientIp = resolveClientIp(request, clientIpSource);
  return `ip:${hashIdentifier(clientIp ?? 'unknown')}`;
}

/**
 * Resolve the real client IP from the request, honoring trusted proxies.
 * Precedence: cf-connecting-ip (Cloudflare) > x-real-ip > x-forwarded-for (first hop)
 * > request.ip (NestJS/Express, respects `trust proxy`) > socket.remoteAddress.
 */
function resolveClientIp(
  request: RequestWithUser,
  clientIpSource: AppConfig['RATE_LIMIT_CLIENT_IP_SOURCE'],
): string | undefined {
  const rawCfIp = request.headers['cf-connecting-ip'];
  const cfIp = Array.isArray(rawCfIp)
    ? (rawCfIp.length > 0 ? rawCfIp[0] : undefined)
    : rawCfIp;
  const normalizedCfIp = typeof cfIp === 'string' ? cfIp.trim() : '';
  if (clientIpSource === 'cloudflare' && isIP(normalizedCfIp)) {
    return normalizedCfIp;
  }

  const realIpRaw = request.headers['x-real-ip'];
  const realIp = Array.isArray(realIpRaw)
    ? (realIpRaw.length > 0 ? realIpRaw[0] : undefined)
    : realIpRaw;
  if (typeof realIp === 'string' && isIP(realIp.trim())) {
    return realIp.trim();
  }

  const forwardedFor = request.headers['x-forwarded-for'];
  let forwardedForStr: string | undefined;
  if (Array.isArray(forwardedFor)) {
    forwardedForStr = forwardedFor.length > 0 ? forwardedFor[0] : undefined;
  } else {
    forwardedForStr = forwardedFor;
  }
  if (typeof forwardedForStr === 'string') {
    const firstHop = (forwardedForStr.split(',')[0] ?? '').trim();
    if (isIP(firstHop)) {
      return firstHop;
    }
  }

  return request.ip ?? request.socket.remoteAddress ?? undefined;
}

/** Enforces `@RateLimit(...)`; routes without it are not limited. Runs after JwtAuthGuard. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RateLimiterService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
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
        identifierFor(request, options, this.config.RATE_LIMIT_CLIENT_IP_SOURCE),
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
